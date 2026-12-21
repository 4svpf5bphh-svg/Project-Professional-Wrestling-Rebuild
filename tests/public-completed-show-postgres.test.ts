import test from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {postgresPool} from "../src/db/postgres.js";
import {withWorldTransaction} from "../src/db/transaction.js";
import {createWorld,addPromotion} from "../src/db/world-operations.js";
import {readPublicCompletedShow} from "../src/db/public-completed-show.js";
import {readCompletedShowView} from "../src/db/show-results-view.js";

import {MeasuredQuerySession} from "../src/db/query-meter.js";
import type {TransactionPool} from "../src/db/transaction.js";
import {readIndustryWorldHub} from "../src/db/industry-world-hub.js";

const url=process.env.PPW_NEON_TEST_URL;
const FORBIDDEN_PUBLIC_FIELDS=[
 "staffReport","economics","gorillaLog","broadcastPackage","eventPosterStyle",
 "resultsSkin","customPoster","gateRevenue","ppvRevenue","totalCost","netResult",
 "venueCost","productionCost","travelCost","appearanceFees","incrementalCash","attendance"
];
test("real PostgreSQL permits only completed rival human results and never rival private ringside",{
 skip:!url?"No disposable PostgreSQL":false
},async()=>{
 const db=postgresPool(url!,3),id=randomUUID(),world="public-"+id;
 const viewer="viewer-"+id,rival="rival-"+id;
 const sides=[{sideId:"A",participants:[{personId:"joe",contractId:"joe-deal"}]},
  {sideId:"B",participants:[{personId:"riddle",contractId:"riddle-deal"}]}];
 const booked={matchType:"SINGLES",family:"INDIVIDUAL",
  participants:sides.flatMap(s=>s.participants),sides,
  scriptedWinnerSide:"A",plannedFinish:"CLEAN_PIN",
  intent:"COMPETITIVE",plannedLengthMinutes:14};
 const makeReceipt=(promotionId:string,showId:string,year=1,week=1)=>({
  worldId:world,promotionId,showId,year,week,resolutionId:"final-"+showId,crowdResponse:84,
  matches:[{matchId:"main-"+showId,position:0,crowdResponse:90,
   actualFinish:"SUBMISSION",actualWinnerSide:"B"}],segments:[]
 });
 const request={worldId:world,playerId:viewer,
  viewerPromotionId:"my-company",targetPromotionId:"their-company",showId:"completed"};
 try{
  await withWorldTransaction(db.pool,async tx=>{
   await createWorld(tx,{id:world,name:"Public Completed CI",seed:12,rulesetVersion:"test"});
   await addPromotion(tx,world,{id:"my-company",name:"Mine",tier:"LOCAL"});
   await addPromotion(tx,world,{id:"their-company",name:"Theirs",tier:"LOCAL"});
   await addPromotion(tx,world,{id:"stardom-ai",name:"STARDOM",tier:"NATIONAL"});
   for(const p of [viewer,rival]){
    await tx.query("INSERT INTO ppw_players(player_id) VALUES($1)",[p]);
    await tx.query("INSERT INTO ppw_memberships(world_id,player_id,status) VALUES($1,$2,'ACTIVE')",
     [world,p]);
   }
   await tx.query("INSERT INTO ppw_promotion_controls(world_id,player_id,promotion_id) VALUES($1,$2,'my-company'),($1,$3,'their-company')",
    [world,viewer,rival]);
   await tx.query("INSERT INTO ppw_markets(world_id,market_id,name,audience_potential,wrestling_interest,spending_index) VALUES($1,'home','Home',65,75,100)",[world]);
   await tx.query("INSERT INTO ppw_venues(world_id,venue_id,name,market_id) VALUES($1,'arena','Arena','home')",[world]);
   for(const name of ["Joe","Riddle"]){
    const pid=name.toLowerCase();
    await tx.query("INSERT INTO ppw_people(world_id,person_id,name,booking_division) VALUES($1,$2,$3,'MEN')",
     [world,pid,name]);
   }
   await tx.query(`INSERT INTO ppw_booking_drafts
    (world_id,draft_id,promotion_id,year,week,status,show_day,venue_id,market_id,show_name,booking_class,booking_origin)
    VALUES($1,'completed','their-company',1,1,'SUBMITTED',5,'arena','home','Rival Slam','REGULAR','PLAYER'),
     ($1,'rival-ppv-pos','their-company',1,1,'SUBMITTED',6,'arena','home','Crown Clash','PREMIUM','PLAYER'),
     ($1,'rival-ppv-zero','their-company',1,2,'SUBMITTED',6,'arena','home','Empty House PPV','PREMIUM','PLAYER'),
     ($1,'rival-ppv-missing','their-company',1,3,'SUBMITTED',6,'arena','home','Legacy Classic','PREMIUM','PLAYER'),
     ($1,'ai-ppv','stardom-ai',1,1,'SUBMITTED',7,'arena','home','Dream Queendom','PREMIUM','AI'),
     ($1,'upcoming','their-company',1,4,'DRAFT',5,'arena','home','SECRET FUTURE CARD','REGULAR','PLAYER')`,
    [world]);
   for(const [showId,promotionId,week] of [
    ["completed","their-company",1],
    ["rival-ppv-pos","their-company",1],
    ["rival-ppv-zero","their-company",2],
    ["rival-ppv-missing","their-company",3],
    ["ai-ppv","stardom-ai",1]
   ] as const){
    await tx.query("INSERT INTO ppw_card_slots(world_id,draft_id,slot_id,position,kind,payload) VALUES($1,$2,$3,0,'MATCH',$4::jsonb)",
     [world,showId,"main-"+showId,JSON.stringify(booked)]);
    await tx.query("INSERT INTO ppw_completed_shows(world_id,promotion_id,show_id,year,week,resolution_id,crowd_response,receipt_json,receipt_digest) VALUES($1,$2,$3,1,$4,$5,84,$6::jsonb,repeat('a',64))",
     [world,promotionId,showId,week,"final-"+showId,JSON.stringify(makeReceipt(promotionId,showId,1,week))]);
   }
   await tx.query(`INSERT INTO ppw_show_economics
    (world_id,show_id,promotion_id,year,week,attendance,expected_demand,gate_revenue,
     venue_cost,production_cost,travel_cost,appearance_fees,total_cost,net_result,incremental_cash,
     audience_format,tv_household_rating,estimated_viewers,ppv_buys)
    VALUES($1,'completed','their-company',1,1,1200,1500,24000,3000,2000,1000,2000,8000,16000,16000,'TV',0.34,510000,NULL),
     ($1,'rival-ppv-pos','their-company',1,1,6000,6500,180000,15000,20000,5000,10000,50000,130000,130000,'PPV',NULL,NULL,42500),
     ($1,'rival-ppv-zero','their-company',1,2,400,500,8000,2000,2000,500,1000,5500,2500,2500,'PPV',NULL,NULL,0),
     ($1,'ai-ppv','stardom-ai',1,1,8000,8500,260000,20000,25000,8000,12000,65000,195000,195000,'PPV',NULL,NULL,61400)`,
    [world]);
   await tx.query("INSERT INTO ppw_world_news_weeks(world_id,year,week) VALUES($1,1,1),($1,1,2),($1,1,3)",[world]);
   await tx.query("UPDATE ppw_worlds SET year=1,week=4,phase='OPEN' WHERE world_id=$1",[world]);
  });
  const meter=new MeasuredQuerySession("public-completed-show");
  const measured:TransactionPool={async connect(){
   const client=await db.pool.connect();
   return {release(){client.release();},
    async query<T extends Record<string,unknown>>(sql:string,params:readonly unknown[]){
     return meter.execute(()=>client.query<T>(sql,params));
    }};
  }};
  const published=await readPublicCompletedShow(measured,request);
  assert.equal(meter.assertBudget({maxQueries:3,maxResultBytes:8000}).queryCount,3);
  assert.equal(published.showName,"Rival Slam");
  assert.equal(published.bookingClass,"REGULAR");
  assert.equal(published.audienceFormat,"TV");
  assert.equal(published.householdRating,0.34);
  assert.equal(published.ppvBuys,null);
  assert.equal(published.entries[0]?.winner,"Riddle");
  assert.equal(published.entries[0]?.outcome,"SUBMISSION");
  assert.equal(published.entries[0]?.headline,"Joe vs Riddle");
  for(const forbidden of FORBIDDEN_PUBLIC_FIELDS)
   assert.equal(forbidden in published,false,`Public projection must not expose ${forbidden}`);

  const ppvPos=await readPublicCompletedShow(db.pool,{...request,showId:"rival-ppv-pos"});
  assert.equal(ppvPos.bookingClass,"PREMIUM");
  assert.equal(ppvPos.audienceFormat,"PPV");
  assert.equal(ppvPos.ppvBuys,42500);
  assert.equal(ppvPos.householdRating,null);
  for(const forbidden of FORBIDDEN_PUBLIC_FIELDS)
   assert.equal(forbidden in ppvPos,false,`Public PPV must not expose ${forbidden}`);

  const ppvZero=await readPublicCompletedShow(db.pool,{...request,showId:"rival-ppv-zero"});
  assert.equal(ppvZero.ppvBuys,0,"Genuine zero PPV buys must remain 0, not null");

  const ppvMissing=await readPublicCompletedShow(db.pool,{...request,showId:"rival-ppv-missing"});
  assert.equal(ppvMissing.bookingClass,"PREMIUM");
  assert.equal(ppvMissing.ppvBuys,null,"Historical missing buys must stay null, never guessed as 0");

  const aiPpv=await readPublicCompletedShow(db.pool,{
   ...request,targetPromotionId:"stardom-ai",showId:"ai-ppv"});
  assert.equal(aiPpv.promotionName,"STARDOM");
  assert.equal(aiPpv.showName,"Dream Queendom");
  assert.equal(aiPpv.ppvBuys,61400);

  const hub=await readIndustryWorldHub(db.pool,{worldId:world,playerId:viewer,promotionId:"my-company"});
  assert.equal(hub.broadcasts.find(b=>b.showId==="rival-ppv-pos")?.ppvBuys,42500);
  assert.equal(hub.broadcasts.find(b=>b.showId==="rival-ppv-zero")?.ppvBuys,0);
  assert.equal(hub.broadcasts.find(b=>b.showId==="rival-ppv-missing")?.ppvBuys,null);
  assert.equal(hub.broadcasts.find(b=>b.showId==="completed")?.householdRating,0.34);
  assert.equal(hub.broadcasts.find(b=>b.showId==="completed")?.ppvBuys,null);
  assert.equal(hub.broadcasts.find(b=>b.showId==="ai-ppv")?.ppvBuys,61400);
  assert.ok(!JSON.stringify(hub).includes("180000")&&!JSON.stringify(hub).includes("gate_revenue"));

  await assert.rejects(readPublicCompletedShow(db.pool,{...request,showId:"upcoming"}),/unavailable/);
  await assert.rejects(readPublicCompletedShow(db.pool,{...request,targetPromotionId:"my-company"}),/rival/);
  await assert.rejects(readCompletedShowView(db.pool,{worldId:world,playerId:viewer,
   promotionId:"their-company",showId:"completed"}),/unavailable|controller/);
  await withWorldTransaction(db.pool,tx=>tx.query("UPDATE ppw_promotion_controls SET active=false WHERE world_id=$1 AND player_id=$2",[world,rival]));
  // Signs are only for another player's show, so the offer goes when nobody runs the promotion.
  const {sign:_sign,...unattended}=published;
  assert.deepEqual(await readPublicCompletedShow(db.pool,request),unattended);
  const aiCustody=await readIndustryWorldHub(db.pool,{worldId:world,playerId:viewer,promotionId:"my-company"});
  assert.equal(aiCustody.broadcasts.find(b=>b.showId==="completed")?.publicResults,true);
  const successor="successor-"+id;
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query("INSERT INTO ppw_players(player_id) VALUES($1)",[successor]);
   await tx.query("INSERT INTO ppw_memberships(world_id,player_id,status) VALUES($1,$2,'ACTIVE')",[world,successor]);
   await tx.query("INSERT INTO ppw_promotion_controls(world_id,player_id,promotion_id) VALUES($1,$2,'their-company')",[world,successor]);
  });
  assert.deepEqual(await readPublicCompletedShow(db.pool,request),published);
  await withWorldTransaction(db.pool,tx=>tx.query("DELETE FROM ppw_world_news_weeks WHERE world_id=$1 AND year=1 AND week=1",[world]));
  await assert.rejects(readPublicCompletedShow(db.pool,request),/unavailable/);
 }finally{await db.close();}
});
