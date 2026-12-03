import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import test from "node:test";
import {changeInterimTitleCycle,settleInterimTitleCycles} from "../src/db/interim-championships.js";
import {readChampionshipDirectory,readChampionshipHistory} from "../src/db/championship-history.js";
import {readWrestlerCareer} from "../src/db/wrestler-career.js";
import {settleCanonicalSinglesTitleContests} from "../src/db/championship-settlement.js";
import {recordVerifiedMedicalAbsencesInTransaction,settleMedicalAvailabilityForNewWeek}
 from "../src/db/medical-availability.js";
import {postgresPool} from "../src/db/postgres.js";
import {withWorldTransaction} from "../src/db/transaction.js";
import {addPromotion,createWorld,type SqlRows} from "../src/db/world-operations.js";
import type {CompletedShowReceipt} from "../src/domain/completed-show-receipt.js";

const url=process.env.PPW_NEON_TEST_URL;

test("A certified absence supports one interim reign cycle with separate defences, a draw and decisive unification",{
 skip:!url?"No disposable PostgreSQL":false,
},async()=>{
 const world="interim-"+randomUUID(),owner=world+"-owner",rival=world+"-rival";
 const promotion="territory",belt="world-title";
 const pool=postgresPool(url!,3);
 const scope={worldId:world,promotionId:promotion,championshipId:belt,playerId:owner};
 const title=async()=> (await readChampionshipDirectory(pool.pool,world,owner,promotion)).titles[0]!;
 const insertReceipt=async(tx:SqlRows,week:number,show:string,
  actualWinnerSide:"A"|"B"|null,actualFinish:string):Promise<CompletedShowReceipt>=>{
  await tx.query(`INSERT INTO ppw_booking_drafts
   (world_id,draft_id,promotion_id,year,week,status) VALUES($1,$2,$3,1,$4,'SUBMITTED')`,
   [world,show,promotion,week]);
  await tx.query(`INSERT INTO ppw_completed_shows
   (world_id,show_id,promotion_id,year,week,resolution_id,crowd_response,receipt_json,receipt_digest)
   VALUES($1,$2,$3,1,$4,$2,85,'{}'::jsonb,repeat('a',64))`,[world,show,promotion,week]);
  await tx.query(`INSERT INTO ppw_completed_show_matches
   (world_id,show_id,match_id,position,crowd_response,actual_finish,actual_winner_side)
   VALUES($1,$2,'main',0,80,$3,$4)`,[world,show,actualFinish,actualWinnerSide]);
  return {worldId:world,promotionId:promotion,showId:show,year:1,week,
   resolutionId:show,crowdResponse:85,
   matches:[{matchId:"main",position:0,crowdResponse:80,actualFinish,actualWinnerSide}],segments:[]};
 };
 try{
  await withWorldTransaction(pool.pool,async tx=>{
   await createWorld(tx,{id:world,name:"Interim test territory",seed:7,rulesetVersion:"test"});
   await addPromotion(tx,world,{id:promotion,name:"Territory Wrestling",tier:"LOCAL"});
   await addPromotion(tx,world,{id:"rival",name:"Rival Wrestling",tier:"LOCAL"});
   await tx.query("INSERT INTO ppw_players(player_id) VALUES($1),($2)",[owner,rival]);
   await tx.query("INSERT INTO ppw_memberships(world_id,player_id,status) VALUES($1,$2,'ACTIVE'),($1,$3,'ACTIVE')",
    [world,owner,rival]);
   await tx.query(`INSERT INTO ppw_promotion_controls(world_id,promotion_id,player_id)
    VALUES($1,$2,$3),($1,'rival',$4)`,[world,promotion,owner,rival]);
   await tx.query(`INSERT INTO ppw_people(world_id,person_id,name)
    VALUES($1,'champ','Lineal Champ'),($1,'a','Challenger A'),($1,'b','Challenger B')`,[world]);
   await tx.query(`INSERT INTO ppw_contracts(world_id,contract_id,person_id,promotion_id,
    family,status,start_week_index,expires_week_index)
    SELECT $1,person_id,person_id,$2,'EXCLUSIVE','SIGNED',0,51
    FROM ppw_people WHERE world_id=$1`,[world,promotion]);
   await tx.query(`INSERT INTO ppw_championships (world_id,promotion_id,championship_id,
    name,status,division,prestige,current_reign_id)
    VALUES($1,$2,$3,'World Championship','ACTIVE','SINGLES',60,'lineal')`,[world,promotion,belt]);
   await tx.query(`INSERT INTO ppw_championship_reigns (world_id,promotion_id,championship_id,reign_id,
    status,holder_type,person_id,start_week_index) VALUES($1,$2,$3,'lineal','ACTIVE','PERSON','champ',0)`,
    [world,promotion,belt]);
   await tx.query(`UPDATE ppw_worlds SET phase='OPEN',week=2,
    next_lock_at=clock_timestamp()+interval '1 day' WHERE world_id=$1`,[world]);
  });
  const command={...scope,action:"OPEN" as const,expectedRevision:0,requestId:"open"};
  await assert.rejects(changeInterimTitleCycle(pool.pool,command),/certified absence/);
  await withWorldTransaction(pool.pool,async tx=>{
   await insertReceipt(tx,1,"injury","A","CLEAN_PIN");
   await recordVerifiedMedicalAbsencesInTransaction(tx,{worldId:world,showId:"injury",year:1,week:1,
    facts:[{matchId:"main",injuries:[{personId:"champ",severity:"MAJOR",weeksOut:5}]}]});
  });
  assert.equal((await title()).interimEligible,true);
  assert.equal((await readChampionshipDirectory(pool.pool,world,rival,"rival")).titles[0]!.interimEligible,undefined);
  await assert.rejects(changeInterimTitleCycle(pool.pool,{...command,playerId:rival}),/your promotion/);
  assert.equal((await changeInterimTitleCycle(pool.pool,command)).status,"APPLIED");
  assert.equal((await changeInterimTitleCycle(pool.pool,command)).status,"REPLAYED");
  assert.equal((await title()).holderName,"Lineal Champ");
  assert.equal((await title()).interim?.holderName,null);
  const settle=async(week:number,show:string,kind:"INTERIM"|"UNIFICATION",
   participants:string[],winner:"A"|"B"|null,finish:string)=>withWorldTransaction(pool.pool,async tx=>{
   const receipt=await insertReceipt(tx,week,show,winner,finish);
   return settleCanonicalSinglesTitleContests(tx,receipt,
    [{slotId:"main",championshipId:belt,participants,championshipContest:kind}]);
  });
  await assert.rejects(settle(2,"invalid","INTERIM",["champ","a"],"B","CLEAN_PIN"),/apart from the lineal champion/);
  assert.equal((await settle(2,"crowning","INTERIM",["a","b"],"A","CLEAN_PIN")).transfers,1);
  await settle(3,"defence","INTERIM",["a","b"],"A","SUBMISSION");
  assert.equal((await title()).interim?.defenses,1);
  await withWorldTransaction(pool.pool,tx=>tx.query("UPDATE ppw_worlds SET week=4 WHERE world_id=$1",[world]));
  const interimCareer=await readWrestlerCareer(pool.pool,{...scope,personId:"a"});
  assert.deepEqual(interimCareer.currentChampionships.map(t=>[t.name,t.reignKind,t.defenses]),[["Interim World Championship","INTERIM",1]]);
  assert.equal(interimCareer.singlesTitles[0]?.reignKind,"INTERIM");
  assert.ok(interimCareer.milestones?.some(m=>m.kind==="First singles title"&&m.detail==="Interim World Championship"));
  const linealCareer=await readWrestlerCareer(pool.pool,{...scope,personId:"champ"});
  assert.deepEqual(linealCareer.currentChampionships.map(t=>t.name),["World Championship"]);
  await assert.rejects(settle(4,"early","UNIFICATION",["champ","a"],"B","CLEAN_PIN"),/within the announced window/);
  await withWorldTransaction(pool.pool,async tx=>{
   await settleMedicalAvailabilityForNewWeek(tx,world,5,1,6);
   await settleInterimTitleCycles(tx,world,5);
  });
  assert.equal((await title()).interim?.unifyByWeekIndex,10);
  await settle(6,"draw","UNIFICATION",["champ","a"],null,"TIME_LIMIT_DRAW");
  assert.equal((await title()).interim?.holderName,"Challenger A");
  await settle(7,"unified","UNIFICATION",["champ","a"],"B","CLEAN_PIN");
  const result=await title();
  assert.equal(result.interim,undefined);
  assert.equal(result.holderName,"Challenger A");
  await withWorldTransaction(pool.pool,tx=>tx.query("UPDATE ppw_worlds SET week=8 WHERE world_id=$1",[world]));
  const unifiedCareer=await readWrestlerCareer(pool.pool,{...scope,personId:"a"});
  assert.deepEqual(unifiedCareer.currentChampionships.map(t=>t.name),["World Championship"]);
  assert.deepEqual(unifiedCareer.singlesTitles.map(t=>[t.name,t.endedWeekIndex===null]),[["World Championship",true],["Interim World Championship",false]]);
  const history=await readChampionshipHistory(pool.pool,world,owner,promotion,promotion,belt);
  assert.deepEqual(history.reigns.map(r=>[r.holderName,r.status,r.reignKind??"LINEAL",r.defenses]),
   [["Challenger A","ACTIVE","LINEAL",0],["Challenger A","ENDED","INTERIM",1],["Lineal Champ","ENDED","LINEAL",0]]);
  await withWorldTransaction(pool.pool,async tx=>{
   const contests=await tx.query<{contest_kind:string;title_changed:boolean}>(`
    SELECT contest_kind,title_changed FROM ppw_championship_contests WHERE world_id=$1
    ORDER BY CASE show_id WHEN 'crowning' THEN 0 WHEN 'defence' THEN 1 WHEN 'draw' THEN 2 ELSE 3 END`,[world]);
   assert.deepEqual(contests.map(c=>[c.contest_kind,c.title_changed]),
    [["INTERIM",true],["INTERIM",false],["UNIFICATION",false],["UNIFICATION",true]]);
  });
 }finally{await pool.close();}
});

test("Tag interim deadline and split end the provisional reign while preserving the lineal champions",{
 skip:!url?"No disposable PostgreSQL":false,
},async()=>{
 const world="tag-interim-"+randomUUID(),promotion="territory";
 const db=postgresPool(url!,3);
 try{
  await withWorldTransaction(db.pool,async tx=>{
   await createWorld(tx,{id:world,name:"Tag interim review",seed:7,rulesetVersion:"test"});
   await addPromotion(tx,world,{id:promotion,name:"Territory Wrestling",tier:"LOCAL"});
   await tx.query(`INSERT INTO ppw_people(world_id,person_id,name)
    SELECT $1,person,person FROM unnest(ARRAY['a','b','c','d','e','f']) ids(person)`,[world]);
   await tx.query(`INSERT INTO ppw_contracts(world_id,contract_id,person_id,promotion_id,
    family,status,start_week_index,expires_week_index)
    SELECT $1,person_id,person_id,$2,'EXCLUSIVE','SIGNED',0,51
    FROM ppw_people WHERE world_id=$1`,[world,promotion]);
   await tx.query(`INSERT INTO ppw_tag_teams(world_id,team_id,name,status)
    SELECT $1,team,team,'ACTIVE' FROM unnest(ARRAY['lineal-team','expiry-team','split-team']) ids(team)`,[world]);
   await tx.query(`INSERT INTO ppw_tag_team_members(world_id,team_id,person_id)
    VALUES($1,'lineal-team','a'),($1,'lineal-team','b'),($1,'expiry-team','c'),
     ($1,'expiry-team','d'),($1,'split-team','e'),($1,'split-team','f')`,[world]);
   await tx.query(`INSERT INTO ppw_championships(world_id,promotion_id,championship_id,name,
    division,status,prestige,current_reign_id)
    VALUES($1,$2,'expiry','Tag Title A','TAG','ACTIVE',70,'lineal'),
     ($1,$2,'split','Tag Title B','TAG','ACTIVE',70,'lineal')`,[world,promotion]);
   await tx.query(`INSERT INTO ppw_championship_reigns(world_id,promotion_id,championship_id,reign_id,
    holder_type,team_id,status,start_week_index,reign_kind)
    SELECT $1,$2,title,reign,'TEAM',team,'ACTIVE',started,kind
    FROM (VALUES ('expiry','lineal','lineal-team',0,'LINEAL'),
     ('expiry','interim','expiry-team',2,'INTERIM'),('split','lineal','lineal-team',0,'LINEAL'),
     ('split','interim','split-team',2,'INTERIM')) fixture(title,reign,team,started,kind)`,[world,promotion]);
   await tx.query(`INSERT INTO ppw_interim_title_cycles(world_id,promotion_id,championship_id,lineal_reign_id,
    injury_week_index,opened_week_index,interim_reign_id,unify_by_week_index)
    VALUES($1,$2,'expiry','lineal',0,1,'interim',9),($1,$2,'split','lineal',0,1,'interim',11)`,[world,promotion]);
   await settleInterimTitleCycles(tx,world,9);
   const open=await tx.query("SELECT championship_id FROM ppw_interim_title_cycles WHERE world_id=$1 AND closed_week_index IS NULL",[world]);
   assert.equal(open.length,2,"The final day of the unification window is still eligible");
   await tx.query("UPDATE ppw_tag_team_members SET active=false WHERE world_id=$1 AND person_id='f'",[world]);
   await settleInterimTitleCycles(tx,world,10);
   await settleInterimTitleCycles(tx,world,11);
   const ended=await tx.query(`SELECT t.championship_id,t.current_reign_id,lineal.status AS lineal_status,
     cycle.close_reason,interim.status AS interim_status,interim.ended_week_index
    FROM ppw_championships t JOIN ppw_interim_title_cycles cycle USING(world_id,promotion_id,championship_id)
    JOIN ppw_championship_reigns lineal USING(world_id,promotion_id,championship_id)
    JOIN ppw_championship_reigns interim USING(world_id,promotion_id,championship_id)
    WHERE t.world_id=$1 AND lineal.reign_id=t.current_reign_id AND interim.reign_id=cycle.interim_reign_id
    ORDER BY t.championship_id`,[world]);
   assert.deepEqual(ended,[
    {championship_id:"expiry",current_reign_id:"lineal",lineal_status:"ACTIVE",
     close_reason:"DEADLINE",interim_status:"ENDED",ended_week_index:10},
    {championship_id:"split",current_reign_id:"lineal",lineal_status:"ACTIVE",
     close_reason:"INTERIM_DEPARTURE",interim_status:"ENDED",ended_week_index:10},
   ]);
  });
 }finally{await db.close();}
});
