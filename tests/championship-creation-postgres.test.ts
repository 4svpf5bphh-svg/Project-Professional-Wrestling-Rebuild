import test from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {postgresPool} from "../src/db/postgres.js";
import {withWorldTransaction} from "../src/db/transaction.js";
import {createWorld,addPromotion} from "../src/db/world-operations.js";
import {createPromotionChampionship} from "../src/db/championship-management.js";
import {settleDepartedChampions,vacatePromotionChampionship} from "../src/db/championship-vacancies.js";
import {readChampionshipDirectory,readChampionshipHistory} from "../src/db/championship-history.js";
const url=process.env.PPW_NEON_TEST_URL;
test("owner can create vacant secondary and women's titles without changing the World champions",{
 skip:!url?"No disposable PostgreSQL":false
},async()=>{
 const db=postgresPool(url!,3),id=randomUUID();
 const worldId="extra-titles-"+id,promotionId="owner-promotion-"+id,playerId="player-"+id;
 const scope={worldId,promotionId,playerId};
 try{
  await withWorldTransaction(db.pool,async tx=>{
   await createWorld(tx,{id:worldId,name:"Championship additions",seed:24,rulesetVersion:"test"});
   await addPromotion(tx,worldId,{id:promotionId,name:"Chaotic",tier:"LOCAL"});
   await tx.query("INSERT INTO ppw_players(player_id) VALUES($1)",[playerId]);
   await tx.query("INSERT INTO ppw_memberships(world_id,player_id,status)"+
    " VALUES($1,$2,'ACTIVE')",[worldId,playerId]);
   await tx.query("INSERT INTO ppw_promotion_controls(world_id,player_id,promotion_id)"+
    " VALUES($1,$2,$3)",[worldId,playerId,promotionId]);
   for(const [suffix,name,division] of [
    ["world","World Championship","SINGLES"],
    ["tag","Tag Championship","TAG"]
   ]){
    await tx.query("INSERT INTO ppw_championships("+
     "world_id,promotion_id,championship_id,name,division,status,prestige)"+
     " VALUES($1,$2,$3,$4,$5,'ACTIVE',50)",
     [worldId,promotionId,suffix,name,division]);
   }
  });
  const secondary=await createPromotionChampionship(db.pool,{...scope,
   requestId:"create-secondary",expectedRevision:0,
   kind:"SECONDARY_MEN",name:"Chaotic Intercontinental Championship"});
  assert.equal(secondary.status,"APPLIED");
  if(secondary.status!=="APPLIED")throw Error("Secondary title was not created");
  assert.equal(secondary.result.titleRole,"SECONDARY");
  assert.equal(secondary.result.bookingDivision,"MEN");
  assert.equal((await createPromotionChampionship(db.pool,{...scope,
   requestId:"create-secondary",expectedRevision:0,
   kind:"SECONDARY_MEN",name:"Chaotic Intercontinental Championship"})).status,"REPLAYED");
  const womens=await createPromotionChampionship(db.pool,{...scope,
   requestId:"create-women",expectedRevision:1,
   kind:"WOMEN_SINGLES",name:"Chaotic Women's Championship"});
  assert.equal(womens.status,"APPLIED");
  if(womens.status!=="APPLIED")throw Error("Women's title was not created");
  assert.equal(womens.result.bookingDivision,"WOMEN");
  const directory=await readChampionshipDirectory(db.pool,worldId,playerId,promotionId);
  assert.equal(directory.worldRevision,2);
  assert.equal(directory.titles.length,4);
  assert.deepEqual(directory.titles.filter(t=>t.championshipId.startsWith("created:"))
   .map(t=>({name:t.name,gender:t.bookingDivision,role:t.titleRole,holder:t.holderId}))
   .sort((a,b)=>a.gender!.localeCompare(b.gender!)),[
    {name:"Chaotic Intercontinental Championship",gender:"MEN",role:"SECONDARY",holder:null},
    {name:"Chaotic Women's Championship",gender:"WOMEN",role:"PRIMARY",holder:null}
   ]);
  assert.equal(directory.titles.filter(t=>["world","tag"].includes(t.championshipId)).length,2);
  await assert.rejects(createPromotionChampionship(db.pool,{...scope,
   requestId:"bad-owner",expectedRevision:2,playerId:"stranger",
   kind:"WOMEN_SINGLES",name:"Should Fail Championship"}),/requires an open, controlled promotion/);
  await assert.rejects(createPromotionChampionship(db.pool,{...scope,
   requestId:"duplicate-women",expectedRevision:2,
   kind:"WOMEN_SINGLES",name:"Another Women's Title"}),/already have an active title/);
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query("INSERT INTO ppw_people(world_id,person_id,name) VALUES($1,'champ','Champion')",[worldId]);
   await tx.query(`INSERT INTO ppw_championship_reigns(world_id,promotion_id,championship_id,reign_id,
    holder_type,person_id,status,start_week_index) VALUES($1,$2,'world','reign','PERSON','champ','ACTIVE',0)`,
    [worldId,promotionId]);
   await tx.query(`UPDATE ppw_championships SET current_reign_id='reign'
    WHERE world_id=$1 AND promotion_id=$2 AND championship_id='world'`,[worldId,promotionId]);
  });
  const command={...scope,championshipId:"world",requestId:"record-a-vacancy",
   expectedRevision:2,reason:"VOLUNTARY" as const};
  await assert.rejects(vacatePromotionChampionship(db.pool,{...command,playerId:"stranger"}),/your promotion/);
  assert.equal((await vacatePromotionChampionship(db.pool,command)).status,"APPLIED");
  assert.equal((await vacatePromotionChampionship(db.pool,command)).status,"REPLAYED");
  const history=await readChampionshipHistory(db.pool,worldId,playerId,promotionId,promotionId,"world");
  assert.equal(history.championship.currentReignId,null);
  assert.equal(history.reigns[0]!.endReason,"VOLUNTARY");
  assert.equal(history.reigns[0]!.holderId,"champ");

  await withWorldTransaction(db.pool,async tx=>{
   await tx.query(`INSERT INTO ppw_championship_reigns(world_id,promotion_id,championship_id,reign_id,
    holder_type,person_id,status,start_week_index) VALUES($1,$2,'world','second','PERSON','champ','ACTIVE',0)`,
    [worldId,promotionId]);
   await tx.query(`UPDATE ppw_championships SET current_reign_id='second' WHERE world_id=$1
    AND promotion_id=$2 AND championship_id='world'`,[worldId,promotionId]);
   await tx.query("UPDATE ppw_people SET status='INJURED' WHERE world_id=$1 AND person_id='champ'",[worldId]);
   await settleDepartedChampions(tx,worldId,1,1);
  });
  assert.equal((await readChampionshipHistory(db.pool,worldId,playerId,promotionId,promotionId,"world"))
   .championship.currentReignId,"second");
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query("UPDATE ppw_people SET status='RETIRED' WHERE world_id=$1 AND person_id='champ'",[worldId]);
   await settleDepartedChampions(tx,worldId,1,2);
   await settleDepartedChampions(tx,worldId,1,2);
  });
  const retired=await readChampionshipHistory(db.pool,worldId,playerId,promotionId,promotionId,"world");
  assert.equal(retired.championship.currentReignId,null);
  assert.deepEqual(retired.reigns.map(reign=>reign.endReason).sort(),["RETIRED","VOLUNTARY"]);

  await withWorldTransaction(db.pool,async tx=>{
   await addPromotion(tx,worldId,{id:"rival",name:"Rival",tier:"LOCAL"});
   await tx.query(`INSERT INTO ppw_people(world_id,person_id,name) VALUES
    ($1,'visiting','Visiting Champion'),($1,'duo-a','Tag Partner A'),($1,'duo-b','Tag Partner B')`,[worldId]);
   await tx.query(`INSERT INTO ppw_contracts(world_id,contract_id,person_id,promotion_id,family,status,
    remaining_dates,start_week_index,expires_week_index)
    VALUES($1,'legal-dates','visiting',$2,'LIMITED_NON_EXCLUSIVE','SIGNED',2,0,10),
    ($1,'exclusive-elsewhere','visiting','rival','EXCLUSIVE','SIGNED',null,0,10)`,[worldId,promotionId]);
   await tx.query(`INSERT INTO ppw_tag_teams(world_id,team_id,name,status,formed_week_index)
    VALUES($1,'duo','The Duo','ACTIVE',0)`,[worldId]);
   await tx.query(`INSERT INTO ppw_tag_team_members(world_id,team_id,person_id)
    VALUES($1,'duo','duo-a'),($1,'duo','duo-b')`,[worldId]);
   await tx.query(`INSERT INTO ppw_championship_reigns(world_id,promotion_id,championship_id,reign_id,
    holder_type,person_id,team_id,status,start_week_index) VALUES
    ($1,$2,'world','visitor','PERSON','visiting',null,'ACTIVE',1),
    ($1,$2,'tag','team-reign','TEAM',null,'duo','ACTIVE',1)`,[worldId,promotionId]);
   await tx.query(`UPDATE ppw_championships SET current_reign_id=CASE
    WHEN championship_id='world' THEN 'visitor' ELSE 'team-reign' END
    WHERE world_id=$1 AND championship_id IN ('world','tag')`,[worldId]);
   await settleDepartedChampions(tx,worldId,1,3);
  });
  assert.equal((await readChampionshipHistory(db.pool,worldId,playerId,promotionId,promotionId,"world"))
   .championship.currentReignId,"visitor","The champion still has a legal home appearance");
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query("UPDATE ppw_contracts SET remaining_dates=0 WHERE world_id=$1 AND contract_id='legal-dates'",[worldId]);
   await tx.query("UPDATE ppw_tag_team_members SET active=false WHERE world_id=$1 AND person_id='duo-b'",[worldId]);
   await settleDepartedChampions(tx,worldId,1,4);
  });
  const departed=await readChampionshipHistory(db.pool,worldId,playerId,promotionId,promotionId,"world");
  assert.equal(departed.championship.currentReignId,null);
  assert.equal(departed.reigns.find(reign=>reign.reignId==="visitor")?.endReason,"EXCLUSIVE_DEPARTURE");
  const dissolved=await readChampionshipHistory(db.pool,worldId,playerId,promotionId,promotionId,"tag");
  assert.equal(dissolved.championship.currentReignId,null);
  assert.equal(dissolved.reigns[0]?.endReason,"TEAM_DISSOLVED");
 }finally{
  await withWorldTransaction(db.pool,async tx=>{
   for(const table of ["ppw_championship_reigns","ppw_championships","ppw_tag_team_members","ppw_tag_teams","ppw_contracts",
    "ppw_ledger_events","ppw_command_receipts","ppw_promotion_controls",
    "ppw_memberships","ppw_people","ppw_promotions"])
    await tx.query("DELETE FROM "+table+" WHERE world_id=$1",[worldId]);
   await tx.query("DELETE FROM ppw_players WHERE player_id=$1",[playerId]);
   await tx.query("DELETE FROM ppw_worlds WHERE world_id=$1",[worldId]);
  }).finally(()=>db.close());
 }
});
