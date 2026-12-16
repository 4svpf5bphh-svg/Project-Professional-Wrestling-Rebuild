import assert from "node:assert/strict";
import test from "node:test";
import { randomUUID } from "node:crypto";
import { postgresPool } from "../src/db/postgres.js";
import { withWorldTransaction,type TransactionPool } from "../src/db/transaction.js";
import {MeasuredQuerySession} from "../src/db/query-meter.js";
import { createWorld, addPromotion } from "../src/db/world-operations.js";
import { joinWorld } from "../src/db/membership-operations.js";
import { submitPromotionClaim } from "../src/db/promotion-commands.js";
import { readPlayerWorldOverview } from "../src/db/player-world-overview.js";
import {readPromoterAchievementWorkspace} from "../src/db/kayfabe-points.js";
import { listAvailablePromotions } from "../src/db/available-promotions.js";

const url=process.env.PPW_NEON_TEST_URL;
test("overview and promotion picker only expose relevant narrow records",{skip:!url?"No disposable PostgreSQL":false},async()=>{
  const db=postgresPool(url!,3),id=randomUUID(),worldId="overview-"+id,playerId="viewer-"+id;
  const first="a-"+id,second="b-"+id;
  try {
    await withWorldTransaction(db.pool,async tx=>{
      await createWorld(tx,{id:worldId,name:"Overview World",seed:5,rulesetVersion:"test"});
      await addPromotion(tx,worldId,{id:first,name:"First Promotion",tier:"LOCAL"});
      await tx.query(`UPDATE ppw_promotions SET last_weekly_net=-125,runway_weeks=9.5,
       financial_distress='WATCH' WHERE world_id=$1 AND promotion_id=$2`,[worldId,first]);
      await addPromotion(tx,worldId,{id:second,name:"Second Promotion",tier:"REGIONAL"});
    });
    const meter=new MeasuredQuerySession("home-overview-one-SQL");
    const measured:TransactionPool={async connect(){
     const client=await db.pool.connect();
     return {release(){client.release();},
      async query<T extends Record<string,unknown>>(sql:string,params:readonly unknown[]){
       return meter.execute(()=>client.query<T>(sql,params));
      }};
    }};
    const before=await readPlayerWorldOverview(measured,worldId,playerId);
    assert.equal(meter.assertBudget({maxQueries:1,maxResultBytes:1700}).queryCount,1);
    assert.ok(Number.isFinite(before?.world.nextLockEpoch));
    assert.ok(Number.isFinite(before?.world.serverEpoch));
    assert.ok(before!.world.nextLockEpoch>before!.world.serverEpoch);
    assert.equal(before?.membership,"NONE");
    assert.equal(before?.promotion,null);
    assert.deepEqual((await listAvailablePromotions(db.pool,worldId,null,1)).map(p=>p.id),[first]);
    assert.deepEqual((await listAvailablePromotions(db.pool,worldId,first,1)).map(p=>p.id),[second]);
    await joinWorld(db.pool,{worldId,playerId,requestId:"join-"+id,expectedRevision:0});
    await submitPromotionClaim(db.pool,{worldId,playerId,promotionId:first,requestId:"claim-"+id,expectedRevision:1});
    await withWorldTransaction(db.pool,tx=>tx.query(
     "INSERT INTO ppw_kp_broadcast_packages(player_id,style) VALUES($1,$2)",
     [playerId,"LUCHA_FIESTA"]));
    const after=await readPlayerWorldOverview(measured,worldId,playerId);
    assert.equal(meter.assertBudget({maxQueries:2,maxResultBytes:3600}).queryCount,2);
    assert.equal(after?.membership,"ACTIVE");
    assert.equal(after?.world.revision,2);
    assert.equal(after?.promotion?.id,first);
    assert.equal(after?.promotion?.broadcastPackageStyle,"LUCHA_FIESTA",
     "Home uses the same player KP broadcast selection as opening titles");
    assert.equal(after?.promotion?.promoterPrestige?.rank,"ROOKIE BOOKER");
    assert.equal(after?.promotion?.promoterPrestige?.earnedCount,0);
    assert.equal(after?.promotion?.promoterPrestige?.total,47);
    const trophy=await readPromoterAchievementWorkspace(db.pool,{
     worldId,promotionId:first,playerId});
    assert.equal(after?.promotion?.promoterPrestige?.rank,trophy.rank);
    assert.equal(after?.promotion?.promoterPrestige?.prestigeScore,trophy.prestigeScore);
    assert.equal(after?.promotion?.lastWeeklyNet,-125);
    assert.equal(after?.promotion?.runwayWeeks,9.5);
    assert.equal(after?.promotion?.financialDistress,"WATCH");
    assert.deepEqual(after?.promotion?.attention,{
     kpClaimAvailable:false,unseenLegends:0,
     unpreparedShow:false,pendingBackstage:false,expiringTalent:false,
     pendingContractOffers:false,plannedShows:0,
     backstageRequests:[],offerResults:[],dateDecisions:[],backstageResults:[],businessUpdates:[],
     contractAlerts:[],titleNews:[],injuryNews:[],medicalClearances:[],
     worldStories:[]});
    assert.equal(after?.membership,"ACTIVE");
    assert.ok(after!.world.nextLockEpoch>after!.world.serverEpoch);
    await withWorldTransaction(db.pool,async tx=>{
     await tx.query("INSERT INTO ppw_people(world_id,person_id,name) VALUES"+
      " ($1,'no-dates','Ada'),($1,'expiring','Bert'),"+
      " ($1,'future','Cora'),($1,'outsider','Dylan')",[worldId]);
     await tx.query(
      "INSERT INTO ppw_contracts(world_id,contract_id,person_id,promotion_id,"+
      "family,status,start_week_index,expires_week_index,remaining_dates) VALUES"+
      " ($1,'none','no-dates',$2,'LIMITED_NON_EXCLUSIVE','SIGNED',0,25,0),"+
      " ($1,'soon','expiring',$2,'LIMITED_NON_EXCLUSIVE','SIGNED',0,1,3),"+
      " ($1,'later','future',$2,'LIMITED_NON_EXCLUSIVE','SIGNED',5,25,0),"+
      " ($1,'private','outsider',$3,'LIMITED_NON_EXCLUSIVE','SIGNED',0,0,0)",
      [worldId,first,second]);
     await tx.query("INSERT INTO ppw_contract_date_requests("+
      "world_id,request_id,contract_id,promotion_id,person_id,"+
      "additional_dates,status,created_week_index)"+
      " VALUES($1,'date-request','none',$2,'no-dates',5,'PENDING',0)",
      [worldId,first]);
    });
    // Public Living World signals appear without a second Home query.
    // Private backstage events must never be published in the global wire.
    await withWorldTransaction(db.pool,tx=>tx.query(`
     INSERT INTO ppw_ledger_events(world_id,year,week,event_type,payload)
     VALUES
      ($1,1,1,'WRESTLER_RETIRED',
       jsonb_build_object('personId','outsider','name','Dylan',
        'significance','NOTABLE')),
      ($1,1,1,'BACKSTAGE_PROMISE_BROKEN',
       jsonb_build_object('personId','outsider','promotionId',$2::text,
        'secret','private rival problem'))
    `,[worldId,second]));
    const contractMeter=new MeasuredQuerySession("named-owner-contract-alerts");
    const contractPool:TransactionPool={async connect(){
     const client=await db.pool.connect();
     return {release(){client.release();},
      async query<T extends Record<string,unknown>>(sql:string,params:readonly unknown[]){
       return contractMeter.execute(()=>client.query<T>(sql,params));
      }};
    }};
    const named=await readPlayerWorldOverview(contractPool,worldId,playerId);
    assert.equal(contractMeter.assertBudget({maxQueries:1,maxResultBytes:4500}).queryCount,1);
    assert.deepEqual(named?.promotion?.attention.contractAlerts,[
     {contractId:"none",personId:"no-dates",name:"Ada",
      kind:"DATES_EXHAUSTED",weeksRemaining:26,waiting:true,nextTermStart:null},
     {contractId:"soon",personId:"expiring",name:"Bert",
      kind:"EXPIRING",weeksRemaining:2,waiting:false,nextTermStart:null}
    ]);
    assert.equal(named?.promotion?.attention.expiringTalent,true);
    assert.deepEqual(named?.promotion?.attention.worldStories,[
     {eventId:named!.promotion!.attention.worldStories![0]!.eventId,
      kind:"WRESTLER_RETIRED",year:1,week:1,
      personId:"outsider",personName:"Dylan",promotionName:null,toTier:null}
    ]);
    assert.equal(named!.promotion!.attention.worldStories!.length,1);
    assert.ok(!JSON.stringify(named).includes("private rival problem"));
    const outsider=await readPlayerWorldOverview(measured,worldId,"outsider-"+id);
    assert.equal(outsider?.promotion,null);
    assert.equal(outsider?.membership,"NONE");
    assert.equal(meter.assertBudget({maxQueries:3,maxResultBytes:5400}).queryCount,3);
    assert.deepEqual((await listAvailablePromotions(db.pool,worldId)).map(p=>p.id),[second]);
    await assert.rejects(listAvailablePromotions(db.pool,worldId,null,51),/page size/);
  } finally {
    await withWorldTransaction(db.pool,async tx=>{
      await tx.query("DELETE FROM ppw_ledger_events WHERE world_id=$1",[worldId]);
      await tx.query("DELETE FROM ppw_contract_date_requests WHERE world_id=$1",[worldId]);
      await tx.query("DELETE FROM ppw_contracts WHERE world_id=$1",[worldId]);
      await tx.query("DELETE FROM ppw_people WHERE world_id=$1",[worldId]);
      await tx.query("DELETE FROM ppw_command_receipts WHERE world_id=$1",[worldId]);
      await tx.query("DELETE FROM ppw_promotion_controls WHERE world_id=$1",[worldId]);
      await tx.query("DELETE FROM ppw_memberships WHERE world_id=$1",[worldId]);
      await tx.query("DELETE FROM ppw_promotions WHERE world_id=$1",[worldId]);
      await tx.query("DELETE FROM ppw_kp_broadcast_packages WHERE player_id=$1",[playerId]);
      await tx.query("DELETE FROM ppw_players WHERE player_id=$1",[playerId]);
      await tx.query("DELETE FROM ppw_worlds WHERE world_id=$1",[worldId]);
    }).finally(()=>db.close());
  }
});


test("a premium-only booking never conceals the mandatory weekly-show reminder",{
 skip:!url?"No disposable PostgreSQL":false
},async()=>{
 const id=randomUUID(),worldId="premium-home-"+id,playerId="premium-manager-"+id;
 const promotionId="company-"+id,rivalId="rival-"+id,db=postgresPool(url!,2);
 try{
  await withWorldTransaction(db.pool,async tx=>{
   await createWorld(tx,{id:worldId,name:"One weekly plus premium",seed:22,
    rulesetVersion:"test"});
   await addPromotion(tx,worldId,{id:promotionId,name:"Independent",tier:"LOCAL"});
   await addPromotion(tx,worldId,{id:rivalId,name:"Rival",tier:"LOCAL"});
  });
  await joinWorld(db.pool,{worldId,playerId,requestId:"join-"+id,expectedRevision:0});
  await submitPromotionClaim(db.pool,{worldId,playerId,promotionId,
   requestId:"claim-"+id,expectedRevision:1});
  await withWorldTransaction(db.pool,tx=>tx.query(
   "INSERT INTO ppw_booking_drafts(world_id,draft_id,promotion_id,year,week,booking_class)"+
   " VALUES($1,'premium-draft',$2,1,1,'PREMIUM')",[worldId,promotionId]));
  const onlyPremium=await readPlayerWorldOverview(db.pool,worldId,playerId);
  assert.deepEqual(onlyPremium?.promotion?.regularShowDue,{format:"LIVE"});
  assert.equal(onlyPremium?.promotion?.attention.plannedShows,0,
   "The Home screen must still offer to plan this week's regular show");
  assert.equal(onlyPremium?.promotion?.attention.unpreparedShow,true,
   "An unconfirmed premium show still needs to be completed");
  await withWorldTransaction(db.pool,tx=>tx.query(
   "INSERT INTO ppw_booking_drafts(world_id,draft_id,promotion_id,year,week,booking_class)"+
   " VALUES($1,'weekly-draft',$2,1,1,'REGULAR')",[worldId,promotionId]));
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query("UPDATE ppw_booking_drafts SET show_day=4 WHERE world_id=$1",[worldId]);
   await tx.query(`INSERT INTO ppw_commercial_deals(world_id,deal_id,promotion_id,kind,
    offer_code,baseline_income,agreed_income,start_week_index,end_week_index,source,airing_day,airing_hour)
    VALUES($1,'owner-tv',$2,'BROADCAST','owner-network',0,0,1,12,'HUMAN',4,20),
     ($1,'rival-tv',$3,'BROADCAST','rival-network',0,0,0,12,'HUMAN',4,20)`,
    [worldId,promotionId,rivalId]);
  });
  const together=await readPlayerWorldOverview(db.pool,worldId,playerId);
  assert.equal(together?.promotion?.attention.plannedShows,1,
   "The required normal show is now planned; optional premium must not count twice");
  assert.deepEqual(together?.promotion?.upcomingShows?.map(show=>[
   show.showId,show.bookingClass,show.hasVenue,show.broadcastFormat]),
   [["premium-draft","PREMIUM",false,"PPV"],["weekly-draft","REGULAR",false,undefined]]);
  await withWorldTransaction(db.pool,tx=>tx.query(
   "UPDATE ppw_commercial_deals SET start_week_index=0,airing_day=5"+
   " WHERE world_id=$1 AND deal_id='owner-tv'",[worldId]));
  const offSlot=await readPlayerWorldOverview(db.pool,worldId,playerId);
  assert.equal(offSlot?.promotion?.upcomingShows?.find(s=>s.showId==="weekly-draft")?.broadcastFormat,
   undefined);
  await withWorldTransaction(db.pool,tx=>tx.query(
   "UPDATE ppw_commercial_deals SET airing_day=4 WHERE world_id=$1 AND deal_id='owner-tv'",
   [worldId]));
  const withTelevision=await readPlayerWorldOverview(db.pool,worldId,playerId);
  assert.deepEqual(withTelevision?.promotion?.upcomingShows?.map(s=>s.broadcastFormat),["PPV","TV"]);
  assert.deepEqual(withTelevision?.promotion?.regularShowDue,{format:"TV"});
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query(`INSERT INTO ppw_show_series(world_id,promotion_id,series_id,name,role,event_type,cadence_weeks,anchor_week,importance)
    VALUES($1,$2,'fortnight','Fortnightly show','FLAGSHIP','REGULAR',2,0,50)`,[worldId,promotionId]);
   await tx.query("UPDATE ppw_worlds SET week=2 WHERE world_id=$1",[worldId]);
  });
  assert.equal((await readPlayerWorldOverview(db.pool,worldId,playerId))?.promotion?.regularShowDue,null);
  await withWorldTransaction(db.pool,tx=>tx.query("UPDATE ppw_worlds SET week=1 WHERE world_id=$1",[worldId]));
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query(`INSERT INTO ppw_booking_drafts(world_id,draft_id,promotion_id,year,week,
    booking_class,status,show_name,show_day)
    VALUES($1,'club-show',$2,1,1,'REGULAR','SUBMITTED','Club Show',2),
     ($1,'rival-show',$3,1,1,'REGULAR','SUBMITTED','Rival Show',6)`,[worldId,promotionId,rivalId]);
   await tx.query(`INSERT INTO ppw_completed_shows(world_id,promotion_id,show_id,year,week,
    resolution_id,crowd_response,receipt_json,receipt_digest)
    VALUES($1,$2,'club-show',1,1,'club-resolution',74,'{}',repeat('a',64)),
     ($1,$3,'rival-show',1,1,'rival-resolution',90,'{}',repeat('b',64))`,
    [worldId,promotionId,rivalId]);
  });
  const legacy=await readPlayerWorldOverview(db.pool,worldId,playerId);
  assert.deepEqual(legacy?.promotion?.latestShows?.map(s=>[s.showName,s.broadcastFormat]),
   [["Club Show",undefined]],"A completed show without an audience receipt stays neutral");
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query("UPDATE ppw_booking_drafts SET show_day=6 WHERE world_id=$1 AND draft_id='premium-draft'",
    [worldId]);
   await tx.query(`INSERT INTO ppw_completed_shows(world_id,promotion_id,show_id,year,week,
    resolution_id,crowd_response,receipt_json,receipt_digest)
    VALUES($1,$2,'weekly-draft',1,1,'weekly-resolution',82,'{}',repeat('c',64)),
     ($1,$2,'premium-draft',1,1,'premium-resolution',88,'{}',repeat('d',64))`,[worldId,promotionId]);
   await tx.query(`INSERT INTO ppw_show_economics(world_id,show_id,promotion_id,year,week,
    attendance,expected_demand,gate_revenue,venue_cost,production_cost,travel_cost,
    appearance_fees,total_cost,net_result,incremental_cash,audience_format,tv_household_rating,
    estimated_viewers,ppv_buys)
    VALUES($1,'weekly-draft',$2,1,1,200,300,2000,0,0,0,0,0,2000,2000,'TV',.1,100000,NULL),
     ($1,'premium-draft',$2,1,1,200,300,2000,0,0,0,0,0,2000,2000,'PPV',NULL,NULL,700)`,
    [worldId,promotionId]);
  });
  const certified=await readPlayerWorldOverview(db.pool,worldId,playerId);
  assert.deepEqual(certified?.promotion?.latestShows?.map(s=>[s.showId,s.broadcastFormat]),
   [["weekly-draft","TV"],["premium-draft","PPV"]]);
 }finally{
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query("DELETE FROM ppw_show_economics WHERE world_id=$1",[worldId]);
   await tx.query("DELETE FROM ppw_show_series WHERE world_id=$1",[worldId]);
   await tx.query("DELETE FROM ppw_completed_shows WHERE world_id=$1",[worldId]);
   await tx.query("DELETE FROM ppw_commercial_deals WHERE world_id=$1",[worldId]);
   await tx.query("DELETE FROM ppw_booking_drafts WHERE world_id=$1",[worldId]);
   await tx.query("DELETE FROM ppw_command_receipts WHERE world_id=$1",[worldId]);
   await tx.query("DELETE FROM ppw_promotion_controls WHERE world_id=$1",[worldId]);
   await tx.query("DELETE FROM ppw_memberships WHERE world_id=$1",[worldId]);
   await tx.query("DELETE FROM ppw_promotions WHERE world_id=$1",[worldId]);
   await tx.query("DELETE FROM ppw_players WHERE player_id=$1",[playerId]);
   await tx.query("DELETE FROM ppw_worlds WHERE world_id=$1",[worldId]);
  }).finally(()=>db.close());
 }
});
