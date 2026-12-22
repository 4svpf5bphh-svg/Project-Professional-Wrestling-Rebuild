import assert from "node:assert/strict";
import test from "node:test";
import {randomUUID} from "node:crypto";
import {postgresPool} from "../src/db/postgres.js";
import {withWorldTransaction} from "../src/db/transaction.js";
import {createWorld,addPromotion} from "../src/db/world-operations.js";
import {closeTerritorySeason,planRoadTrip,readTerritoryWar,settleTerritoryWeek,supershowWarRule,territoryWorkSql,type TerritoryWarView} from "../src/db/territory-war.js";
import {incidentRestrictedSql} from "../src/db/backstage-incident-availability.js";
import {changeSharedSupershow,readSharedSupershow} from "../src/db/shared-supershow.js";
import {seedMilestone8World,managerId,promotionId,rivalManagerId,rivalPromotionId} from "./fixtures/milestone8-local-world.js";
import {dispatchCardRpc} from "../src/web/card-rpc.js";

const url=process.env.PPW_NEON_TEST_URL;
test("road weeks win ground, hide the rival's choice and decide a season",{skip:!url?"Disposable PostgreSQL required":false},async()=>{
 const db=postgresPool(url!,3),worldId="territory-"+randomUUID();
 const player=(club:string)=>worldId+"-"+club;
 const rpc=(club:string,method:string,params:Record<string,unknown>={})=>
  dispatchCardRpc({pool:db.pool,actor:{playerId:player(club)}},method,{worldId,promotionId:club,...params});
 const war=(club:string)=>rpc(club,"territoryWar") as unknown as Promise<TerritoryWarView>;
 let requests=0;
 const command=async(club:string,method:string,params:Record<string,unknown>)=>
  rpc(club,method,{requestId:"r"+(++requests),expectedRevision:(await war(club)).worldRevision,...params}) as Promise<{status:string}>;
 const sql=(text:string,params:readonly unknown[]=[])=>withWorldTransaction(db.pool,tx=>tx.query(text,[worldId,...params]));
 const at=(index:number)=>sql("UPDATE ppw_worlds SET year=$2,week=$3,next_lock_at=clock_timestamp()+interval '1 day' WHERE world_id=$1",[Math.floor(index/52)+1,index%52+1]);
 const settle=async(index:number)=>withWorldTransaction(db.pool,async tx=>{
  const stories=await settleTerritoryWeek(tx,worldId,index);await closeTerritorySeason(tx,worldId,index);return stories;});
 try{
  await withWorldTransaction(db.pool,async tx=>{
   await createWorld(tx,{id:worldId,name:"Territory fixture",seed:43,rulesetVersion:"test"});
   for(const market of ["crown","river","iron"])await tx.query(`INSERT INTO ppw_markets(world_id,market_id,name,audience_potential,wrestling_interest,spending_index)
    VALUES($1,$2,initcap($2),50,50,100)`,[worldId,market]);
   for(const club of ["alpha","bravo","house"]){
    await addPromotion(tx,worldId,{id:club,name:club.toUpperCase(),tier:"INDEPENDENT"});
    await tx.query(`INSERT INTO ppw_promotion_market_states(world_id,promotion_id,market_id,awareness,live_strength,loyalty)
     SELECT $1,$2,market_id,$3,10,10 FROM ppw_markets WHERE world_id=$1`,[worldId,club,club==="bravo"?40:10]);
    if(club==="house")continue;
    await tx.query("INSERT INTO ppw_players(player_id) VALUES($1)",[player(club)]);
    await tx.query("INSERT INTO ppw_memberships(world_id,player_id,status) VALUES($1,$2,'ACTIVE')",[worldId,player(club)]);
    await tx.query("INSERT INTO ppw_promotion_controls(world_id,promotion_id,player_id,active) VALUES($1,$2,$3,true)",[worldId,club,player(club)]);
    await tx.query(`INSERT INTO ppw_show_series(world_id,series_id,promotion_id,name,role,event_type,anchor_week,cadence_weeks,importance)
     VALUES($1,$2||'-tv',$2,'TV','FLAGSHIP','REGULAR',0,2,60)`,[worldId,club]);
    for(const [n,popularity] of [["star",80],["mid",50],["hurt",60]] as const){
     await tx.query("INSERT INTO ppw_people(world_id,person_id,name,popularity,in_ring_quality,status) VALUES($1,$2,$2,$3,70,'ACTIVE')",[worldId,club+"-"+n,popularity]);
     await tx.query(`INSERT INTO ppw_contracts(world_id,contract_id,promotion_id,person_id,status,family,start_week_index,expires_week_index)
      VALUES($1,'c-'||$3,$2,$3,'SIGNED','EXCLUSIVE',0,200)`,[worldId,club,club+"-"+n]);
    }
   }
  });
  await at(0);
  const tv=await war("alpha");
  assert.equal(tv.roadWeek,false,"trips leave every other week");
  assert.deepEqual(tv.candidates,[]);
  await assert.rejects(command("alpha","planRoadTrip",{marketId:"river",personId:"alpha-star"}),/leave next week/);
  assert.deepEqual(await settle(0),[]);
  await at(1);
  const off=await war("alpha");
  assert.equal(off.roadWeek,true);assert.equal(off.hasShow,false);
  assert.deepEqual(off.candidates.map(c=>c.personId),["alpha-star","alpha-hurt","alpha-mid"]);
  await assert.rejects(command("alpha","planRoadTrip",{marketId:"river",personId:"bravo-star"}),/Choose someone available/);
  await assert.rejects(command("alpha","planRoadTrip",{marketId:"nowhere",personId:"alpha-star"}),/Choose someone available/);
  await command("alpha","planRoadTrip",{marketId:"iron",personId:"alpha-mid"});
  await command("alpha","planRoadTrip",{marketId:"river",personId:"alpha-star"});
  // Bravo has grown to weekly TV: the same road week, but nobody can be in two places.
  await sql("UPDATE ppw_show_series SET cadence_weeks=1 WHERE world_id=$1 AND promotion_id='bravo'");
  assert.deepEqual([(await war("bravo")).roadWeek,(await war("bravo")).hasShow],[true,true]);
  await sql("INSERT INTO ppw_booking_drafts(world_id,draft_id,promotion_id,year,week,status,booking_class) VALUES($1,'bravo-show','bravo',1,2,'DRAFT','REGULAR')");
  await sql(`INSERT INTO ppw_card_slots(world_id,draft_id,slot_id,position,kind,payload) VALUES($1,'bravo-show','s1',1,'MATCH',
   '{"kind":"MATCH","participants":[{"personId":"bravo-star"},{"personId":"bravo-hurt"}]}')`);
  assert.equal((await war("bravo")).candidates.find(c=>c.personId==="bravo-star")?.unavailable,"Booked on a show this week");
  await assert.rejects(command("bravo","planRoadTrip",{marketId:"river",personId:"bravo-star"}),/booked on a show this week/);
  await command("bravo","planRoadTrip",{marketId:"river",personId:"bravo-mid"});
  const away=async(person:string)=>(await sql(`SELECT ${incidentRestrictedSql("$1","$2","1")} AS away`,[person]))[0]!.away;
  assert.deepEqual([await away("bravo-mid"),await away("bravo-star")],[true,false],"whoever travels cannot be booked");
  await command("bravo","planRoadTrip",{marketId:null,personId:null});
  assert.equal(await away("bravo-mid"),false,"calling it off frees them");
  await sql("DELETE FROM ppw_card_slots WHERE world_id=$1");
  await command("bravo","planRoadTrip",{marketId:"river",personId:"bravo-star"});
  const seen=await war("bravo");
  assert.deepEqual(seen.rivals,[{id:"alpha",name:"ALPHA",decided:true}]);
  assert.doesNotMatch(JSON.stringify(seen),/alpha-star|alpha-mid/,"the rival's choice stays secret");
  const [due]=await sql(`SELECT ${territoryWorkSql("1")} AS due`);
  assert.equal(due!.due,true);
  const stories=await settle(1);
  assert.equal(stories.length,1,"a clash is one story");
  assert.match(stories[0]!.title,/win the night in River/);
  assert.deepEqual(await settle(1),[],"a repeat settles nothing");
  await at(2);
  const after=await war("alpha");
  assert.equal(after.stories.length,2);
  const river=after.territories.find(t=>t.marketId==="river")!;
  assert.equal(river.holder,stories[0]!.promotionId);
  // A booked show or an injury calls the trip off without a penalty.
  await at(3);
  await command("alpha","planRoadTrip",{marketId:"iron",personId:"alpha-hurt"});
  await sql("UPDATE ppw_people SET status='INJURED' WHERE world_id=$1 AND person_id='alpha-hurt'");
  assert.deepEqual(await settle(3),[]);
  assert.equal((await sql("SELECT status FROM ppw_road_trips WHERE world_id=$1 AND week_index=3"))[0]!.status,"CALLED_OFF");
  // Alpha finishes the season strongly although Bravo is still far better known.
  await sql("UPDATE ppw_promotion_market_states SET awareness=awareness+9 WHERE world_id=$1 AND promotion_id='alpha' AND market_id<>'river'");
  // World Lock opens the week's news edition before it settles the map.
  await sql("INSERT INTO ppw_world_news_weeks(world_id,year,week) VALUES($1,1,12)");
  await settle(11);await at(12);
  const next=await war("alpha");
  assert.equal(next.season,2);assert.equal(next.week,1);
  assert.equal(next.lastSeason?.youWon,true);
  assert.ok(next.lastSeason!.choices.length>5);
  assert.deepEqual(Object.values(next.held),[0,0],"a new season starts level");
  assert.deepEqual((await war("bravo")).lastSeason?.choices,[]);
  await assert.rejects(command("bravo","chooseWarStipulation",{stipulation:"STEEL_CAGE"}),/last season's winner/);
  await assert.rejects(command("alpha","chooseWarStipulation",{stipulation:"CASKET"}),/listed match rules/);
  await command("alpha","chooseWarStipulation",{stipulation:"STEEL_CAGE"});
  assert.deepEqual(await withWorldTransaction(db.pool,tx=>supershowWarRule(tx,worldId,["alpha","bravo"])),{stipulation:"STEEL_CAGE",label:"Steel Cage",winner:"ALPHA"});
  assert.equal(await withWorldTransaction(db.pool,tx=>supershowWarRule(tx,worldId,["bravo","house"])),null,"a supershow between two others is left alone");
  assert.equal((await sql("SELECT 1 FROM ppw_world_news_items WHERE world_id=$1 AND story_key='territory-war:0'")).length,1);
  await assert.rejects(rpc("house","territoryWar"),/denied/);
 }finally{await db.close();}
});

test("eight managers share one map, one clash and one season",{skip:!url?"Disposable PostgreSQL required":false},async()=>{
 const db=postgresPool(url!,3),worldId="territory-many-"+randomUUID(),clubs=["a","b","c","d","e","f","g","h"];
 const war=(club:string)=>dispatchCardRpc({pool:db.pool,actor:{playerId:worldId+"-"+club}},"territoryWar",{worldId,promotionId:club}) as unknown as Promise<TerritoryWarView>;
 const sql=(text:string,params:readonly unknown[]=[])=>withWorldTransaction(db.pool,tx=>tx.query(text,[worldId,...params]));
 try{
  await withWorldTransaction(db.pool,async tx=>{
   await createWorld(tx,{id:worldId,name:"Busy fixture",seed:43,rulesetVersion:"test"});
   for(const market of ["crown","river"])await tx.query(`INSERT INTO ppw_markets(world_id,market_id,name,audience_potential,wrestling_interest,spending_index)
    VALUES($1,$2,initcap($2),50,50,100)`,[worldId,market]);
   for(const club of clubs){
    await addPromotion(tx,worldId,{id:club,name:"Club "+club,tier:"INDEPENDENT"});
    await tx.query(`INSERT INTO ppw_promotion_market_states(world_id,promotion_id,market_id,awareness,live_strength,loyalty)
     SELECT $1,$2,market_id,10,10,10 FROM ppw_markets WHERE world_id=$1`,[worldId,club]);
    await tx.query("INSERT INTO ppw_players(player_id) VALUES($1)",[worldId+"-"+club]);
    await tx.query("INSERT INTO ppw_memberships(world_id,player_id,status) VALUES($1,$2,'ACTIVE')",[worldId,worldId+"-"+club]);
    await tx.query("INSERT INTO ppw_promotion_controls(world_id,promotion_id,player_id,active) VALUES($1,$2,$3,true)",[worldId,club,worldId+"-"+club]);
    await tx.query("INSERT INTO ppw_people(world_id,person_id,name,popularity,in_ring_quality,status) VALUES($1,$2,$2,60,70,'ACTIVE')",[worldId,club+"-star"]);
    await tx.query(`INSERT INTO ppw_contracts(world_id,contract_id,promotion_id,person_id,status,family,start_week_index,expires_week_index)
     VALUES($1,'c-'||$3,$2,$3,'SIGNED','EXCLUSIVE',0,200)`,[worldId,club,club+"-star"]);
    await tx.query(`INSERT INTO ppw_show_series(world_id,series_id,promotion_id,name,role,event_type,anchor_week,cadence_weeks,importance)
     VALUES($1,$2||'-tv',$2,'TV','FLAGSHIP','REGULAR',0,2,60)`,[worldId,club]);
   }
  });
  await sql("UPDATE ppw_worlds SET week=2,next_lock_at=clock_timestamp()+interval '1 day' WHERE world_id=$1");
  await sql(`INSERT INTO ppw_road_trips(world_id,promotion_id,week_index,player_id,market_id,person_id)
   SELECT world_id,promotion_id,1,player_id,'river',promotion_id||'-star' FROM ppw_promotion_controls WHERE world_id=$1`);
  const stories=await withWorldTransaction(db.pool,tx=>settleTerritoryWeek(tx,worldId,1));
  assert.equal(stories.length,1,"eight in one place is still one story");
  const settled=await sql("SELECT clash,ground FROM ppw_road_trips WHERE world_id=$1");
  assert.deepEqual([settled.filter(r=>r.clash==="WON").length,settled.filter(r=>r.clash==="LOST").length],[1,7]);
  // The last player in order sees the same map as the first.
  const [first,last]=[await war("a"),await war("h")];
  assert.equal(last.rivals.length,7);
  const river=(view:TerritoryWarView)=>view.territories.find(t=>t.marketId==="river")!;
  assert.equal(river(last).holder,stories[0]!.promotionId);assert.equal(river(first).holder,river(last).holder);
  assert.deepEqual(first.held,last.held);
 }finally{await db.close();}
});

test("the winner's rules are required on the last supershow match",{skip:!url?"Disposable PostgreSQL required":false},async()=>{
 const db=postgresPool(url!,3),worldId="war-rules-"+randomUUID();
 const crown={worldId,promotionId,playerId:managerId},atlas={worldId,promotionId:rivalPromotionId,playerId:rivalManagerId};
 const sql=(text:string)=>withWorldTransaction(db.pool,tx=>tx.query(text,[worldId]));
 const change=async(owner:typeof crown,action:Record<string,unknown>)=>{
  const [world]=await sql("SELECT revision::float8 AS revision FROM ppw_worlds WHERE world_id=$1");
  const result=await changeSharedSupershow(db.pool,{...owner,action,expectedRevision:Number(world!.revision),requestId:randomUUID()});
  assert.equal(result.status,"APPLIED");return result.result;
 };
 try{
  await seedMilestone8World(db.pool,worldId,{companies:2,secondManager:true,commercial:true});
  const {showId}=await change(crown,{kind:"PROPOSE",name:"Boundary City",year:1,week:1,day:7,venueId:"arena-0",budget:65000,ticketStrategy:"STANDARD"});
  const keys={showId,termsVersion:1};
  await change(atlas,{...keys,kind:"APPROVE_TERMS"});
  const match=(a:string,b:string,stipulation?:string)=>({participants:[{personId:a},{personId:b}],scriptedWinnerSide:"B",plannedFinish:"CLEAN_PIN",
   ...(stipulation?{stipulation}:{})});
  const script=(owner:typeof crown,cardVersion:number,booked:ReturnType<typeof match>)=>
   change(owner,{...keys,kind:"SCRIPT",cardVersion,allocation:1,share:true,match:booked});
  const caged=match("talent-1-3","talent-1-4","STEEL_CAGE");
  await assert.rejects(script(atlas,1,caged),/listed match rules/,"nobody has won these rules yet");
  await sql(`INSERT INTO ppw_territory_seasons(world_id,season,closed_week,held,winner_promotion_id,stipulation)
   VALUES($1,0,0,'{}','${promotionId}','STEEL_CAGE')`);
  assert.equal((await readSharedSupershow(db.pool,atlas)).event?.warRule?.stipulation,"STEEL_CAGE");
  await script(crown,1,match("alex-shelley","talent-1-2"));
  await script(atlas,2,match("talent-1-3","talent-1-4"));
  await change(atlas,{...keys,kind:"APPROVE_SLOT",cardVersion:3,slotId:"A1"});
  await change(crown,{...keys,kind:"APPROVE_SLOT",cardVersion:3,slotId:"B1"});
  await assert.rejects(change(crown,{...keys,kind:"CONFIRM",cardVersion:3}),/Territory War winner has set/);
  await script(atlas,3,caged);
  await change(crown,{...keys,kind:"APPROVE_SLOT",cardVersion:4,slotId:"B1"});
  await change(crown,{...keys,kind:"CONFIRM",cardVersion:4});
  await change(atlas,{...keys,kind:"CONFIRM",cardVersion:4});
  assert.equal((await readSharedSupershow(db.pool,crown)).event?.confirmedPartner,true);
  // Travelling would cancel the confirmed event, so its cast cannot be sent on the road.
  await sql("UPDATE ppw_worlds SET week=2,next_lock_at=clock_timestamp()+interval '1 day' WHERE world_id=$1");
  await sql("UPDATE ppw_shared_supershows SET week=2 WHERE world_id=$1");
  await sql(`INSERT INTO ppw_promotion_market_states(world_id,promotion_id,market_id,awareness,live_strength,loyalty)
   SELECT p.world_id,p.promotion_id,k.market_id,10,10,10 FROM ppw_promotions p JOIN ppw_markets k USING(world_id) WHERE p.world_id=$1 ON CONFLICT DO NOTHING`);
  const [ground]=await sql("SELECT market_id,(SELECT revision::float8 FROM ppw_worlds WHERE world_id=$1) AS revision FROM ppw_markets WHERE world_id=$1 LIMIT 1");
  const send=(personId:string)=>planRoadTrip(db.pool,{...crown,requestId:randomUUID(),expectedRevision:Number(ground!.revision),marketId:ground!.market_id,personId});
  assert.equal((await readTerritoryWar(db.pool,crown)).candidates.find(c=>c.personId==="alex-shelley")?.unavailable,"Booked on a show this week");
  await assert.rejects(send("alex-shelley"),/booked on a show this week/);
  await sql("UPDATE ppw_shared_supershows SET status='CANCELLED' WHERE world_id=$1");
  assert.equal((await send("alex-shelley")).status,"APPLIED","a cancelled supershow holds nobody back");
 }finally{await db.close();}
});
