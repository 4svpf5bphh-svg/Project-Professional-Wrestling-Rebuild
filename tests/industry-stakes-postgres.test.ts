import assert from "node:assert/strict";
import test from "node:test";
import {randomUUID} from "node:crypto";
import {postgresPool} from "../src/db/postgres.js";
import {withWorldTransaction} from "../src/db/transaction.js";
import {createWorld,addPromotion} from "../src/db/world-operations.js";
import {joinWorld} from "../src/db/membership-operations.js";
import {submitPromotionClaim} from "../src/db/promotion-commands.js";
import {settleWeeklyPromotionHealth} from "../src/db/weekly-finance-health.js";
import {settleRecurringWorldFinances} from "../src/db/weekly-recurring-finances.js";
import {planShowWeek} from "../src/db/planner-workspace.js";
import {submitManualContractOffer} from "../src/db/manual-contract-offers.js";
import {settleCommercialWorldWeek} from "../src/db/weekly-commercial-settlement.js";
import {reviewBroadcasterMandate} from "../src/domain/broadcaster-mandates.js";

const url=process.env.PPW_NEON_TEST_URL;
test("A one-off cash shock leaves owners in control and sustained insolvency admits a recovery strategy",{
 skip:!url,
},async()=>{
 const world="industry-turnaround-"+randomUUID(),player="owner-"+world;
 const db=postgresPool(url!,3);
 try{
  await withWorldTransaction(db.pool,async tx=>{
   await createWorld(tx,{id:world,name:"Turnaround",seed:3,rulesetVersion:"test"});
   await addPromotion(tx,world,{id:"club",name:"Circuit Wrestling",tier:"LOCAL"});
   await tx.query(`UPDATE ppw_promotions SET cash=-100,weekly_fixed_overhead=5000,
    weekly_media_income=5000,weekly_sponsor_income=0,financial_distress='CRISIS',media_reach=30
    WHERE world_id=$1`,[world]);
   await tx.query(`UPDATE ppw_worlds SET show_economics_enabled=true,
    next_lock_at=clock_timestamp()+interval '1 hour' WHERE world_id=$1`,[world]);
   await tx.query(`INSERT INTO ppw_markets(world_id,market_id,name,audience_potential,wrestling_interest,spending_index) VALUES($1,'home','Home',60,70,100)`,[world]);
   await tx.query(`INSERT INTO ppw_promotion_market_states(world_id,promotion_id,market_id,
    awareness,live_strength,loyalty) VALUES($1,'club','home',50,50,50)`,[world]);
   await tx.query(`INSERT INTO ppw_venues(world_id,venue_id,name,market_id,capacity,weekly_hire_cost)
    VALUES($1,'hall','Hall','home',400,500),($1,'luxury','Luxury Pavilion','home',2500,8000)`,[world]);
  });
  await joinWorld(db.pool,{worldId:world,playerId:player,requestId:"join",expectedRevision:0});
  await submitPromotionClaim(db.pool,{worldId:world,playerId:player,promotionId:"club",requestId:"claim",expectedRevision:1});
  const assess=async(week:number)=>withWorldTransaction(db.pool,async tx=>{
   await settleRecurringWorldFinances(tx,world,1,week);
   await settleWeeklyPromotionHealth(tx,world,1,week);
   await settleWeeklyPromotionHealth(tx,world,1,week);
  });
  const state=async()=>(await withWorldTransaction(db.pool,tx=>tx.query(`
   SELECT cash::text,lifecycle,administration_since_week,administration_loss_weeks,administration_recovery_weeks
   FROM ppw_promotions WHERE world_id=$1`,[world])))[0];
  await withWorldTransaction(db.pool,tx=>tx.query(`
   INSERT INTO ppw_ledger_events(world_id,year,week,event_type,payload)
   VALUES($1,1,1,'CONTRACT_SIGNED',jsonb_build_object('promotionId','club','signingBonus',50000))`,[world]));
  for(let week=1;week<=7;week++)await assess(week);
  assert.equal((await state())!.administration_since_week,null);
  await withWorldTransaction(db.pool,tx=>tx.query(`UPDATE ppw_promotions SET weekly_media_income=4000 WHERE world_id=$1`,[world]));
  for(let week=8;week<=13;week++)await assess(week);
  assert.deepEqual(await state(),{cash:"-6100",lifecycle:"ACTIVE",administration_since_week:12,
   administration_loss_weeks:6,administration_recovery_weeks:0});
  await withWorldTransaction(db.pool,tx=>tx.query("UPDATE ppw_worlds SET week=14 WHERE world_id=$1",[world]));
  const command={worldId:world,playerId:player,promotionId:"club",expectedRevision:2};
  const plan={...command,requestId:"initial-recovery-card",year:1,week:14,day:6,eventType:"REGULAR" as const,
   marketId:"home",venueId:"luxury",ticketStrategy:"STANDARD" as const};
  await assert.rejects(planShowWeek(db.pool,plan),/requires an affordable venue/);
  await assert.rejects(submitManualContractOffer(db.pool,{...command,personId:"offer-target",requestId:"bonus",
   terms:{family:"EXCLUSIVE",termWeeks:13,dateEntitlement:13,roleExpectation:"REGULAR",creativeControl:"NONE",
    startWeekIndex:13,weeklyGuarantee:500,appearanceFee:0,signingBonus:500}}),/pauses new signing bonuses/);
  assert.equal((await planShowWeek(db.pool,{...plan,venueId:"hall"})).status,"APPLIED");
  // Positive certified event margin and ordinary operating income bring
  // the promotion back above zero without dismissing anyone.
  await withWorldTransaction(db.pool,tx=>tx.query(`UPDATE ppw_promotions SET weekly_media_income=9000 WHERE world_id=$1`,[world]));
  for(let week=14;week<=17;week++)await assess(week);
  assert.equal((await state())!.administration_since_week,null);
  const events=await withWorldTransaction(db.pool,tx=>tx.query(`
   SELECT event_type FROM ppw_ledger_events WHERE world_id=$1 AND event_type LIKE 'FINANCIAL_ADMINISTRATION_%'
    ORDER BY event_id`,[world]));
  assert.deepEqual(events.map(event=>event.event_type),[
   "FINANCIAL_ADMINISTRATION_WARNING","FINANCIAL_ADMINISTRATION_STARTED","FINANCIAL_ADMINISTRATION_RECOVERED"]);
 }finally{
  await withWorldTransaction(db.pool,async tx=>{
   for(const table of ["ppw_ledger_events","ppw_command_receipts","ppw_booking_drafts","ppw_promotion_controls",
    "ppw_memberships","ppw_promotion_market_states","ppw_venues","ppw_markets","ppw_promotions","ppw_worlds"])
    await tx.query(`DELETE FROM ${table} WHERE world_id=$1`,[world]);
   await tx.query("DELETE FROM ppw_players WHERE player_id=$1",[player]);
  }).finally(()=>db.close());
 }
});

test("A prospective broadcaster gives a warning and cure period, and legacy signed guarantees stay intact",{
 skip:!url,
},async()=>{
 const world="network-cure-"+randomUUID(),db=postgresPool(url!,3);
 try{
  await withWorldTransaction(db.pool,async tx=>{
   await createWorld(tx,{id:world,name:"Network terms",seed:55,rulesetVersion:"test"});
   for(const id of ["new-deal","legacy-deal"])await addPromotion(tx,world,{id,name:id,tier:"RISING"});
   await tx.query(`UPDATE ppw_promotions SET weekly_media_income=12000,media_reach=40,
    management_mode='HUMAN' WHERE world_id=$1`,[world]);
   await tx.query(`INSERT INTO ppw_commercial_deals(world_id,promotion_id,deal_id,kind,offer_code,
    status,baseline_income,agreed_income,baseline_reach,agreed_reach,airing_day,airing_hour,
    start_week_index,end_week_index,source,mandate_target)
    VALUES($1,'new-deal','new','BROADCAST','BROADCAST_STABLE','ACTIVE',10000,12000,30,40,6,20,0,51,'HUMAN',.22),
     ($1,'legacy-deal','legacy','BROADCAST','BROADCAST_GROWTH','ACTIVE',10000,12000,30,40,6,20,0,51,'HUMAN',NULL)`,[world]);
  });
  const rows=()=>withWorldTransaction(db.pool,tx=>tx.query<{
   deal_id:string;status:string;weekly_media_income:string;agreed_income:string;stage:string|null;end_week_index:number;
  }>(`SELECT d.deal_id,d.status,p.weekly_media_income::text,d.agreed_income::text,
   d.mandate_progress->>'stage' AS stage,d.end_week_index
   FROM ppw_commercial_deals d JOIN ppw_promotions p USING(world_id,promotion_id)
   WHERE d.world_id=$1 ORDER BY d.deal_id`,[world]));
  for(let week=1;week<=43;week++){
   await withWorldTransaction(db.pool,tx=>settleCommercialWorldWeek(tx,world,1,week));
   if(week===13)assert.equal((await rows())[1]?.stage,"WARNING");
   if(week===26)assert.equal((await rows())[1]?.weekly_media_income,"11000");
   if(week===39)assert.equal((await rows())[1]?.stage,"NOTICE");
  }
  assert.deepEqual(await rows(),[
   {deal_id:"legacy",status:"ACTIVE",weekly_media_income:"12000",agreed_income:"12000",stage:null,end_week_index:51},
   {deal_id:"new",status:"EXPIRED",weekly_media_income:"0",agreed_income:"12000",stage:"CANCELLED",end_week_index:42},
  ]);
  await withWorldTransaction(db.pool,tx=>settleCommercialWorldWeek(tx,world,1,43));
  const statuses=await withWorldTransaction(db.pool,tx=>tx.query(`
   SELECT payload->>'stage' AS stage FROM ppw_ledger_events
   WHERE world_id=$1 AND event_type='BROADCAST_MANDATE_UPDATED' ORDER BY event_id`,[world]));
  assert.deepEqual(statuses.map(event=>event.stage),["WARNING","PROBATION","NOTICE","CANCELLED"]);
  await withWorldTransaction(db.pool,tx=>settleCommercialWorldWeek(tx,world,1,52));
  assert.deepEqual((await rows()).map(({weekly_media_income})=>weekly_media_income),["10000","0"],
   "Only an ordinary expiry returns the legacy income");

 }finally{
  await withWorldTransaction(db.pool,async tx=>{
   for(const table of ["ppw_ledger_events","ppw_commercial_deals","ppw_promotions","ppw_worlds"])
    await tx.query(`DELETE FROM ${table} WHERE world_id=$1`,[world]);
  }).finally(()=>db.close());
 }
});

test("A broadcaster credits schedule off-weeks and restores full terms for a successful cure",()=>{
 let progress=null;
 for(let week=0;week<43;week++){
  const scheduled=week%2===0;
  progress=reviewBroadcasterMandate({current:progress,week,start:0,end:51,
   scheduled,delivered:scheduled&&week>=39});
  if(week===38)assert.equal(progress?.stage,"NOTICE");
 }
 assert.equal(progress?.stage,"ON_TRACK");
 assert.equal(progress?.missedReviews,0);
});
