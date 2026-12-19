import test from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {postgresPool} from "../src/db/postgres.js";
import {withWorldTransaction} from "../src/db/transaction.js";
import {createWorld,addPromotion} from "../src/db/world-operations.js";
import {readCompletedShowView} from "../src/db/show-results-view.js";

const url=process.env.PPW_NEON_TEST_URL;
test("Head-to-Head Night pairs two human weekly shows on the same published broadcast day",{
 skip:!url?"No disposable PostgreSQL":false
},async()=>{
 const db=postgresPool(url!,3),id=randomUUID(),world="h2h-"+id;
 const viewer="viewer-"+id,rival="rival-"+id;
 const sides=[{sideId:"A",participants:[{personId:"joe",contractId:"joe-deal"}]},
  {sideId:"B",participants:[{personId:"riddle",contractId:"riddle-deal"}]}];
 const booked={matchType:"SINGLES",family:"INDIVIDUAL",
  participants:sides.flatMap(s=>s.participants),sides,
  scriptedWinnerSide:"A",plannedFinish:"CLEAN_PIN",
  intent:"COMPETITIVE",plannedLengthMinutes:14};
 const crowds:Record<string,number[]>={mine:[70,90],theirs:[85,72],other:[60,60]};
 const makeReceipt=(promotionId:string,showId:string)=>({
  worldId:world,promotionId,showId,year:1,week:1,resolutionId:"final-"+showId,crowdResponse:80,
  matches:crowds[showId]!.map((crowd,position)=>({matchId:"m"+position+"-"+showId,position,crowdResponse:crowd,
   actualFinish:"CLEAN_PIN",actualWinnerSide:"A"})),segments:[]
 });
 const scope={worldId:world,playerId:viewer,promotionId:"my-company",showId:"mine"};
 try{
  await withWorldTransaction(db.pool,async tx=>{
   await createWorld(tx,{id:world,name:"Head to Head CI",seed:12,rulesetVersion:"test"});
   await addPromotion(tx,world,{id:"my-company",name:"Mine",tier:"LOCAL"});
   await addPromotion(tx,world,{id:"their-company",name:"Theirs",tier:"LOCAL"});
   await addPromotion(tx,world,{id:"ai-company",name:"Computer",tier:"LOCAL"});
   for(const p of [viewer,rival]){
    await tx.query("INSERT INTO ppw_players(player_id) VALUES($1)",[p]);
    await tx.query("INSERT INTO ppw_memberships(world_id,player_id,status) VALUES($1,$2,'ACTIVE')",[world,p]);
   }
   await tx.query("INSERT INTO ppw_promotion_controls(world_id,player_id,promotion_id) VALUES($1,$2,'my-company'),($1,$3,'their-company')",
    [world,viewer,rival]);
   await tx.query("INSERT INTO ppw_markets(world_id,market_id,name,audience_potential,wrestling_interest,spending_index) VALUES($1,'home','Home',65,75,100)",[world]);
   await tx.query("INSERT INTO ppw_venues(world_id,venue_id,name,market_id) VALUES($1,'arena','Arena','home')",[world]);
   for(const name of ["Joe","Riddle"])
    await tx.query("INSERT INTO ppw_people(world_id,person_id,name,booking_division) VALUES($1,$2,$3,'MEN')",
     [world,name.toLowerCase(),name]);
   await tx.query(`INSERT INTO ppw_booking_drafts
    (world_id,draft_id,promotion_id,year,week,status,show_day,venue_id,market_id,show_name,booking_class,booking_origin)
    VALUES($1,'mine','my-company',1,1,'SUBMITTED',5,'arena','home','Friday Fury','REGULAR','PLAYER'),
     ($1,'theirs','their-company',1,1,'SUBMITTED',5,'arena','home','Rival Slam','REGULAR','PLAYER'),
     ($1,'other','ai-company',1,1,'SUBMITTED',5,'arena','home','Computer Hour','REGULAR','AI')`,[world]);
   for(const [showId,promotionId] of [["mine","my-company"],["theirs","their-company"],["other","ai-company"]] as const){
    await tx.query("INSERT INTO ppw_completed_shows(world_id,promotion_id,show_id,year,week,resolution_id,crowd_response,receipt_json,receipt_digest) VALUES($1,$2,$3,1,1,$4,80,$5::jsonb,repeat('a',64))",
     [world,promotionId,showId,"final-"+showId,JSON.stringify(makeReceipt(promotionId,showId))]);
    for(const [position,crowd] of crowds[showId]!.entries()){
     await tx.query("INSERT INTO ppw_card_slots(world_id,draft_id,slot_id,position,kind,payload) VALUES($1,$2,$3,$4,'MATCH',$5::jsonb)",
      [world,showId,"m"+position+"-"+showId,position,JSON.stringify(booked)]);
     await tx.query("INSERT INTO ppw_completed_show_matches(world_id,show_id,match_id,position,crowd_response,actual_finish,actual_winner_side) VALUES($1,$2,$3,$4,$5,'CLEAN_PIN','A')",
      [world,showId,"m"+position+"-"+showId,position,crowd]);
    }
   }
   await tx.query(`INSERT INTO ppw_show_economics
    (world_id,show_id,promotion_id,year,week,attendance,expected_demand,gate_revenue,
     venue_cost,production_cost,travel_cost,appearance_fees,total_cost,net_result,incremental_cash,
     audience_format,tv_household_rating,estimated_viewers,ppv_buys)
    VALUES($1,'mine','my-company',1,1,1200,1500,24000,3000,2000,1000,2000,8000,16000,16000,'TV',0.38,520000,NULL),
     ($1,'theirs','their-company',1,1,1200,1500,24000,3000,2000,1000,2000,8000,16000,16000,'TV',0.34,510000,NULL)`,[world]);
   await tx.query("INSERT INTO ppw_world_news_weeks(world_id,year,week) VALUES($1,1,1)",[world]);
   await tx.query("UPDATE ppw_worlds SET year=1,week=2,phase='OPEN' WHERE world_id=$1",[world]);
  });
  const view=await readCompletedShowView(db.pool,scope,true);
  const night=view.headToHead!;
  assert.ok(night,"Both human weekly shows aired on Friday");
  assert.equal(night.rival.promotionName,"Theirs");
  assert.equal(night.rival.showName,"Rival Slam");
  assert.deepEqual(night.rival.entries,[85,72]);
  assert.deepEqual(night.own.entries,[70,90]);
  assert.equal(night.measure,"TV");
  assert.equal(night.winner,"OWN");
  assert.equal(night.margin,0.04);
  assert.match(night.verdict,/^Mine won the night by 0\.04 in the ratings\. The lead changed hands once\.$/);
  assert.ok(!JSON.stringify(night).includes("24000"),"No rival finances");
  assert.equal((await readCompletedShowView(db.pool,scope,false)).headToHead,undefined,
   "Internal reads carry no comparison");

  await withWorldTransaction(db.pool,tx=>tx.query("UPDATE ppw_booking_drafts SET show_day=6 WHERE world_id=$1 AND draft_id='theirs'",[world]));
  assert.equal((await readCompletedShowView(db.pool,scope,true)).headToHead,undefined,"Different nights are not head to head");
  await withWorldTransaction(db.pool,tx=>tx.query("UPDATE ppw_booking_drafts SET show_day=5 WHERE world_id=$1 AND draft_id='theirs'",[world]));
  await withWorldTransaction(db.pool,tx=>tx.query("DELETE FROM ppw_world_news_weeks WHERE world_id=$1",[world]));
  assert.equal((await readCompletedShowView(db.pool,scope,true)).headToHead,undefined,"Unpublished rival edition stays hidden");
 }finally{await db.close();}
});
