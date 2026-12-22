import test from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {postgresPool} from "../src/db/postgres.js";
import {withWorldTransaction} from "../src/db/transaction.js";
import {originalGenesisFixture} from "./fixtures/original-genesis.js";
import {importOriginalGenesis} from "../src/db/import-original-genesis.js";
import {joinWorld} from "../src/db/membership-operations.js";
import {submitPromotionClaim} from "../src/db/promotion-commands.js";
import {readBusinessWorkspace} from "../src/db/business-workspace.js";
import {readPlayerWorldOverview} from "../src/db/player-world-overview.js";
import {readPromotionRecordBook} from "../src/db/promotion-record-book.js";
import {reviewWorldBroadcasters} from "../src/db/broadcast-network-audit.js";
import {signCommercialDeal} from "../src/db/commercial-deals.js";
import {settleCommercialWorldWeek} from "../src/db/weekly-commercial-settlement.js";
import {settleRecurringWorldFinances} from "../src/db/weekly-recurring-finances.js";
import {dispatchCardRpc} from "../src/web/card-rpc.js";

const url=process.env.PPW_NEON_TEST_URL;
test("regional rights replace inherited media in the actual weekly ledger on a fortnightly schedule",{
 skip:!url?"No disposable PostgreSQL":false,
},async()=>{
 const world="regional-rights-"+randomUUID(),playerId="manager-"+randomUUID(),promotionId="promotion-0";
 const db=postgresPool(url!,3);
 const scope={worldId:world,playerId,promotionId};
 try{
  await importOriginalGenesis(db.pool,originalGenesisFixture(world));
  await joinWorld(db.pool,{worldId:world,playerId,requestId:"join",expectedRevision:0});
  await submitPromotionClaim(db.pool,{...scope,requestId:"claim",expectedRevision:1});
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query(`UPDATE ppw_promotions SET tier='INDEPENDENT',media_reach=25,weekly_media_income=79014,
    weekly_sponsor_income=48571,event_cadence_weeks=2 WHERE world_id=$1 AND promotion_id=$2`,[world,promotionId]);
   await tx.query("UPDATE ppw_worlds SET week=10,next_lock_at=now()+interval '1 day' WHERE world_id=$1",[world]);
   await tx.query(`INSERT INTO ppw_booking_drafts(world_id,draft_id,promotion_id,year,week,status,show_day,show_name,event_type,booking_class)
    SELECT $1,'review-tv-'||w,$2,1,w,'SUBMITTED',7,'Circuit TV','REGULAR','REGULAR'
    FROM generate_series(1,9,2) w
    UNION ALL SELECT $1,'review-ppv',$2,1,7,'SUBMITTED',6,'Circuit PPV','MAJOR','PREMIUM'`,[world,promotionId]);
   await tx.query(`INSERT INTO ppw_completed_shows(world_id,promotion_id,show_id,year,week,resolution_id,crowd_response,receipt_json,receipt_digest)
    SELECT $1,$2,draft_id,year,week,draft_id,75,'{}',repeat('a',64) FROM ppw_booking_drafts
    WHERE world_id=$1 AND promotion_id=$2`,[world,promotionId]);
   await tx.query(`INSERT INTO ppw_show_economics(world_id,show_id,promotion_id,year,week,attendance,expected_demand,
    gate_revenue,venue_cost,production_cost,travel_cost,appearance_fees,total_cost,net_result,incremental_cash,
    audience_format,tv_household_rating,estimated_viewers)
    SELECT $1,draft_id,$2,year,week,950,1100,20000,4000,2000,0,2500,8500,11500,14000,
     CASE WHEN booking_class='REGULAR' THEN 'TV' END,
     CASE WHEN booking_class='REGULAR' THEN .09 END,
     CASE WHEN booking_class='REGULAR' THEN 90000 END
    FROM ppw_booking_drafts WHERE world_id=$1 AND promotion_id=$2`,[world,promotionId]);
   await settleRecurringWorldFinances(tx,world,1,9);
  });
  const office=await readBusinessWorkspace(db.pool,scope);
  assert.equal(office.weeklyMediaIncome,79014);
  const offer=office.commercialOffers.find(o=>o.code==="BROADCAST_PULSE_STREAM");
  assert.equal(offer?.weeklyIncome,83755);
  const sign=await signCommercialDeal(db.pool,{...scope,requestId:"network",
   expectedRevision:office.worldRevision,offerCode:"BROADCAST_PULSE_STREAM"});
  assert.equal(sign.status,"APPLIED");
  if(sign.status!=="APPLIED")throw new Error("Expected agreement");
  assert.equal(sign.result.weeklyIncome,offer.weeklyIncome);
  assert.equal(sign.result.airingDay,7);
  await withWorldTransaction(db.pool,async tx=>{
   await settleRecurringWorldFinances(tx,world,1,10);
   const rows=await tx.query(`SELECT week,(payload->>'mediaIncome')::int AS media,
    (payload->>'sponsorIncome')::int AS sponsor FROM ppw_ledger_events
    WHERE world_id=$1 AND event_type='PROMOTION_RECURRING_FINANCES' AND payload->>'promotionId'=$2
    ORDER BY week`,[world,promotionId]);
   assert.deepEqual(rows,[{week:9,media:79014,sponsor:48571},{week:10,media:83755,sponsor:48571}]);
  });
  assert.equal((await readBusinessWorkspace(db.pool,scope)).weeklyMediaIncome,83755);
 }finally{await db.close();}
});
test("a certified live schedule can win an available streaming slot after losing TV income",{
 skip:!url?"No disposable PostgreSQL":false,
},async()=>{
 const world="commercial-reentry-"+randomUUID(),db=postgresPool(url!,3);
 const company="promotion-2";
 try{
  await importOriginalGenesis(db.pool,originalGenesisFixture(world,32));
  const cash=await withWorldTransaction(db.pool,async tx=>{
   const [opening]=await tx.query<{cash:string}>(`UPDATE ppw_promotions
    SET weekly_media_income=0,weekly_sponsor_income=0,media_reach=30
    WHERE world_id=$1 AND promotion_id=$2 RETURNING cash::text`,[world,company]);
   return opening!.cash;
  });
  await withWorldTransaction(db.pool,async tx=>{
   const recordLiveShows=async(first:number,last:number)=>{
    const params=[world,company,first,last];
    await tx.query(`INSERT INTO ppw_booking_drafts(world_id,draft_id,promotion_id,year,week,status,show_day,event_type)
    SELECT $1,'live-'||week,$2,1,week,'SUBMITTED',7,'REGULAR' FROM generate_series($3::int,$4::int) week`,params);
   await tx.query(`INSERT INTO ppw_completed_shows(world_id,promotion_id,show_id,year,week,resolution_id,
     crowd_response,receipt_json,receipt_digest)
    SELECT $1,$2,'live-'||week,1,week,'live-receipt-'||week,70,'{}'::jsonb,repeat('a',63)||week
     FROM generate_series($3::int,$4::int) week`,params);
   await tx.query(`INSERT INTO ppw_show_economics(world_id,show_id,promotion_id,year,week,attendance,expected_demand,
     gate_revenue,venue_cost,production_cost,travel_cost,appearance_fees,total_cost,net_result,incremental_cash)
    SELECT $1,'live-'||week,$2,1,week,950,1100,18000,4000,2000,0,2500,8500,9500,12000
     FROM generate_series($3::int,$4::int) week`,params);
   };
   await recordLiveShows(1,5);
   assert.equal((await settleCommercialWorldWeek(tx,world,1,5)).aiDeals,0);
   await recordLiveShows(6,6);
   assert.equal((await settleCommercialWorldWeek(tx,world,1,6)).aiDeals,1);
   const [deal]=await tx.query(`SELECT offer_code,source,baseline_income::int,agreed_income::int,
     start_week_index,end_week_index,airing_day
    FROM ppw_commercial_deals WHERE world_id=$1 AND promotion_id=$2`,[world,company]);
   assert.deepEqual(deal,{offer_code:"BROADCAST_PULSE_STREAM",source:"AI",baseline_income:0,
    agreed_income:1749,start_week_index:6,end_week_index:18,airing_day:7});
   assert.equal((await settleCommercialWorldWeek(tx,world,1,6)).aiDeals,0);
   const [promotion]=await tx.query<{cash:string;weekly_media_income:number}>(`SELECT cash::text,weekly_media_income::int
    FROM ppw_promotions WHERE world_id=$1 AND promotion_id=$2`,[world,company]);
   assert.deepEqual(promotion,{cash,weekly_media_income:1749});
  });
 }finally{await db.close();}
});
test("Commercial negotiation is player-scoped, immutable per term and expires once without double-paying cash",{
 skip:!url?"No disposable PostgreSQL":false
},async()=>{
 const world="commercial-"+randomUUID(),owner="owner-"+randomUUID(),
  secondOwner="second-"+randomUUID();
 const db=postgresPool(url!,3),promotion="promotion-0";
 try{
  const fixture=originalGenesisFixture(world);
  // Both AI candidates must genuinely afford the lower broadcast guarantee.
  // The separate reserve regression below proves that unaffordable offers
  // remain unsigned. Keep the original audience competition assertions.
  for(const company of fixture.promotions)if(["promotion-1","promotion-3"].includes(company.id))
   company.cash=50_000_000;
  await importOriginalGenesis(db.pool,fixture);
  assert.equal((await joinWorld(db.pool,{worldId:world,playerId:owner,
   requestId:"commercial-join",expectedRevision:0})).status,"APPLIED");
  assert.equal((await submitPromotionClaim(db.pool,{worldId:world,playerId:owner,
   promotionId:promotion,requestId:"commercial-claim",expectedRevision:1})).status,"APPLIED");
  // Three distinct certified show weeks; no speculative drafts qualify.
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query(`UPDATE ppw_worlds SET week=4,
    next_lock_at=clock_timestamp()+interval '2 days'
    WHERE world_id=$1`,[world]);
   for(const company of [promotion,"promotion-1","promotion-3"]){
   for(let week=1;week<=3;week++){
    const show="commercial-show-"+company+"-"+week;
    await tx.query(`INSERT INTO ppw_booking_drafts
     (world_id,draft_id,promotion_id,year,week,status,show_day,show_name,event_type)
     VALUES($1,$2,$3,1,$4,'SUBMITTED',2,'Regional event','REGULAR')`,
     [world,show,company,week]);
    await tx.query(`INSERT INTO ppw_completed_shows
     (world_id,promotion_id,show_id,year,week,resolution_id,crowd_response,receipt_json,receipt_digest)
     VALUES($1,$2,$3,1,$4,$5,
      CASE WHEN $3='promotion-3' THEN 85 ELSE 75 END,'{}'::jsonb,$6)`,
     [world,company,show,week,"certified-"+company+"-"+week,"a".repeat(62)+(company==="promotion-1"?"b":company==="promotion-3"?"c":"a")+week]);
    await tx.query(`INSERT INTO ppw_show_economics
     (world_id,show_id,promotion_id,year,week,attendance,expected_demand,
      gate_revenue,venue_cost,production_cost,travel_cost,appearance_fees,
      total_cost,net_result,incremental_cash,audience_format,tv_household_rating,
      estimated_viewers)
     VALUES($1,$2,$3,1,$4,950,1100,160000,20000,30000,10000,20000,80000,80000,80000,
      CASE WHEN $3 IN ('promotion-1','promotion-3') THEN 'TV' ELSE NULL END,
      CASE WHEN $3='promotion-3' THEN 0.8
       WHEN $3='promotion-1' THEN 0.1 ELSE NULL END,
      CASE WHEN $3='promotion-3' THEN 800000
       WHEN $3='promotion-1' THEN 100000 ELSE NULL END)`,
     [world,show,company,week]);
   }
   }
  });
  const business=await readBusinessWorkspace(db.pool,{
   worldId:world,promotionId:promotion,playerId:owner});
  const records=await readPromotionRecordBook(db.pool,
   {worldId:world,promotionId:promotion,playerId:owner});
  assert.deepEqual(records.leaders,[],"Record Book reads only verified career matches");
  assert.equal(business.commercialOffers.length,4,
   "The fallback workwear sponsor is another scarce World-wide option");
  assert.equal(business.worldRevision,2);
  assert.equal(business.commercialAgreements.length,0);
  const command={worldId:world,promotionId:promotion,playerId:owner,
   requestId:"commercial-stream",expectedRevision:2,offerCode:"BROADCAST_GROWTH"};
  const first=await signCommercialDeal(db.pool,command);
  assert.equal(first.status,"APPLIED");
  if(first.status!=="APPLIED")throw new Error("Expected signed deal");
  assert.equal(first.result.weeklyIncome,312000);
  assert.equal(first.result.reachIncrease,10);
  assert.equal(first.result.airingDay,5,
   "The broadcaster's advertised Friday night, not last Tuesday, is the signed slot");
  const replay=await signCommercialDeal(db.pool,command);
  assert.equal(replay.status,"REPLAYED");
  const updated=await readBusinessWorkspace(db.pool,{
   worldId:world,promotionId:promotion,playerId:owner});
  assert.equal(updated.weeklyMediaIncome,312000);
  assert.equal(updated.mediaReach,100);
  assert.equal(updated.commercialAgreements.length,1);
  assert.equal(updated.commercialOffers.some(o=>o.kind==="BROADCAST"),false);
  const savedCash=updated.cash;
  await assert.rejects(signCommercialDeal(db.pool,{...command,
   expectedRevision:first.revision,requestId:"commercial-duplicate",offerCode:"BROADCAST_STABLE"}),
   /current agreement/);
  await assert.rejects(dispatchCardRpc({pool:db.pool,actor:{playerId:"intruder"}},
   "signCommercial",{worldId:world,promotionId:promotion,
    requestId:"intruder-sign",expectedRevision:first.revision,
    offerCode:"SPONSOR_LOCAL"}),/Only your promotion/);
  const sponsor=await signCommercialDeal(db.pool,{...command,
   expectedRevision:first.revision,requestId:"commercial-sponsor",offerCode:"SPONSOR_LOCAL"});
  assert.equal(sponsor.status,"APPLIED");
  const active=await readBusinessWorkspace(db.pool,{worldId:world,
   promotionId:promotion,playerId:owner});
  assert.equal(active.weeklySponsorIncome,27000);
  assert.equal(active.commercialAgreements.length,2);
  assert.equal(active.cash,savedCash,"Signing never creates an instant cash bonus");

  // A second human may manage a separate company but never see or sign
  // the first owner's private contracts. The former company stays AI-run.
  const secondJoin=await joinWorld(db.pool,{worldId:world,playerId:secondOwner,
   requestId:"second-human-join",expectedRevision:sponsor.revision});
  assert.equal(secondJoin.status,"APPLIED");
  if(secondJoin.status!=="APPLIED")throw new Error("Second human did not join");
  const secondClaim=await submitPromotionClaim(db.pool,{worldId:world,
   playerId:secondOwner,promotionId:"promotion-2",requestId:"second-human-claim",
   expectedRevision:secondJoin.revision});
  assert.equal(secondClaim.status,"APPLIED");
  // A second human also earns three real certified programmes. The World
  // market must not duplicate the first human's broadcaster or sponsor.
  await withWorldTransaction(db.pool,async tx=>{
   for(let week=1;week<=3;week++){
    const show="rival-offer-"+week;
    await tx.query(`INSERT INTO ppw_booking_drafts
     (world_id,draft_id,promotion_id,year,week,status,show_day,show_name,event_type)
     VALUES($1,$2,'promotion-2',1,$3,'SUBMITTED',4,'Rival Weekly','REGULAR')`,
     [world,show,week]);
    await tx.query(`INSERT INTO ppw_completed_shows
     (world_id,promotion_id,show_id,year,week,resolution_id,crowd_response,receipt_json,receipt_digest)
     VALUES($1,'promotion-2',$2,1,$3,$4,75,'{}'::jsonb,$5)`,
     [world,show,week,"rival-certified-"+week,"b".repeat(63)+week]);
    await tx.query(`INSERT INTO ppw_show_economics
     (world_id,show_id,promotion_id,year,week,attendance,expected_demand,
      gate_revenue,venue_cost,production_cost,travel_cost,appearance_fees,
      total_cost,net_result,incremental_cash)
     VALUES($1,$2,'promotion-2',1,$3,850,1000,150000,20000,30000,
      10000,20000,80000,70000,70000)`,[world,show,week]);
   }
  });
  const others=await readBusinessWorkspace(db.pool,{worldId:world,
   promotionId:"promotion-2",playerId:secondOwner});
  assert.deepEqual(others.commercialAgreements,[]);
  assert.ok(!others.commercialOffers.some(x=>x.code==="BROADCAST_GROWTH"));
  assert.ok(!others.commercialOffers.some(x=>x.code==="SPONSOR_LOCAL"));
  assert.ok(others.commercialOffers.some(x=>x.code==="BROADCAST_STABLE"));
  assert.ok(others.partnerInventory.some(x=>x.offerCode==="BROADCAST_GROWTH"));
  await assert.rejects(signCommercialDeal(db.pool,{
   worldId:world,promotionId:"promotion-2",playerId:secondOwner,
   requestId:"rival-vibeflix",expectedRevision:secondClaim.revision,
   offerCode:"BROADCAST_GROWTH"
  }),/already has an exclusive agreement/);
  await assert.rejects(readPromotionRecordBook(db.pool,{
   worldId:world,promotionId:promotion,playerId:secondOwner}),/access denied/);
  await assert.rejects(readBusinessWorkspace(db.pool,{worldId:world,
   promotionId:promotion,playerId:secondOwner}),/access denied/);
  // A well-received, certified show can raise awareness only where this
  // broadcaster has actually staged a show beyond its home market.
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query(`INSERT INTO ppw_booking_drafts
    (world_id,draft_id,promotion_id,year,week,status,show_day,
     show_name,event_type,market_id)
    VALUES($1,'regional-tour', $2,1,16,'SUBMITTED',5,
     'An Away-Market Event','REGULAR','market-1')`,[world,promotion]);
   await tx.query(`INSERT INTO ppw_completed_shows
    (world_id,promotion_id,show_id,year,week,resolution_id,
     crowd_response,receipt_json,receipt_digest)
    VALUES($1,$2,'regional-tour',1,16,'tour-receipt',
     83,'{}'::jsonb,repeat('f',64))`,[world,promotion]);
   await tx.query(`INSERT INTO ppw_show_economics
    (world_id,show_id,promotion_id,year,week,attendance,expected_demand,
     gate_revenue,venue_cost,production_cost,travel_cost,appearance_fees,
     total_cost,net_result,incremental_cash)
    VALUES($1,'regional-tour',$2,1,16,1200,1350,195000,
     25000,30000,10000,20000,85000,110000,110000)`,[world,promotion]);
   // A finished match AND its matching submitted card slot are both required.
   await tx.query(`INSERT INTO ppw_card_slots
    (world_id,draft_id,slot_id,position,kind,payload)
    VALUES($1,'regional-tour','tour-hardcore',0,'MATCH',
     '{"stipulation":"HARDCORE","plannedFinish":"CLEAN_PIN"}'::jsonb)`,[world]);
   await tx.query(`INSERT INTO ppw_completed_show_matches
    (world_id,show_id,match_id,position,crowd_response,actual_finish,actual_winner_side)
    VALUES($1,'regional-tour','tour-hardcore',0,83,'CLEAN_PIN','A')`,[world]);
  });
  const beforeTour=await withWorldTransaction(db.pool,tx=>tx.query<{
   awareness:number
  }>(`SELECT awareness FROM ppw_promotion_market_states
   WHERE world_id=$1 AND promotion_id=$2 AND market_id='market-1'`,
   [world,promotion]));
  // Test the existing locked-World settlement against disposable World data.
  const firstSettlement=await withWorldTransaction(db.pool,
   tx=>settleCommercialWorldWeek(tx,world,1,16));
  assert.equal(firstSettlement.earnedMarkets,1);
  assert.equal(firstSettlement.bonusPromotions,1,
   "A verified submitted show qualifies for one streaming reward");
  const afterTour=await withWorldTransaction(db.pool,tx=>tx.query<{
   awareness:number
  }>(`SELECT awareness FROM ppw_promotion_market_states
   WHERE world_id=$1 AND promotion_id=$2 AND market_id='market-1'`,
   [world,promotion]));
  assert.ok(afterTour[0]!.awareness>beforeTour[0]!.awareness);
  assert.equal(firstSettlement.aiDeals,2,
   "One AI broadcaster and one AI sponsor are signed from the same earned evidence");
  const awarded=await withWorldTransaction(db.pool,tx=>tx.query<{
   promotion_id:string;kind:string;source:string;offer_code:string
  }>(`SELECT promotion_id,kind,source,offer_code FROM ppw_commercial_deals
   WHERE world_id=$1 AND source='AI' AND status='ACTIVE'
    AND start_week_index=16
   ORDER BY kind,promotion_id`,[world]));
  assert.deepEqual(awarded.map(d=>d.kind),["BROADCAST","SPONSOR"],
   "The World awards exactly one network and one sponsor in a rollover");
  assert.equal(awarded[0]?.promotion_id,"promotion-3",
   "The stronger certified TV audience defeats the alphabetically earlier AI rival");
  assert.ok(["promotion-1","promotion-3"].includes(awarded[1]!.promotion_id),
   "The sponsor also goes only to a promotion with real recent shows");
  assert.equal(new Set(awarded.map(d=>d.offer_code)).size,2,
   "Each named partner has a single exclusive World contract");
  const afterSponsor=await readBusinessWorkspace(db.pool,{worldId:world,
   promotionId:promotion,playerId:owner});
  assert.equal(afterSponsor.weeklySponsorIncome,25000);
  assert.equal(afterSponsor.weeklyMediaIncome,312000);
  await withWorldTransaction(db.pool,tx=>settleCommercialWorldWeek(tx,world,1,29));
  const expired=await readBusinessWorkspace(db.pool,{worldId:world,
   promotionId:promotion,playerId:owner});
  assert.equal(expired.weeklyMediaIncome,300000);
  assert.equal(expired.mediaReach,90);
  assert.equal(expired.cash,savedCash+13830,
   "Only the certified show bonus is credited in this explicit settlement");
  const rewards=await withWorldTransaction(db.pool,tx=>tx.query<{amount:string}>(
   "SELECT amount::text FROM ppw_commercial_bonus_receipts WHERE world_id=$1 AND promotion_id=$2",
   [world,promotion]));
  assert.deepEqual(rewards.map(x=>Number(x.amount)).sort((a,b)=>a-b),[1350,12480],
   "A repeated World settlement never credits a bonus twice");
  assert.equal(expired.commercialAgreements.length,0);
  await withWorldTransaction(db.pool,tx=>settleCommercialWorldWeek(tx,world,1,29));
  const secondPass=await readBusinessWorkspace(db.pool,{worldId:world,
   promotionId:promotion,playerId:owner});
  assert.equal(secondPass.weeklyMediaIncome,300000);
  assert.equal(secondPass.weeklySponsorIncome,25000);
  await withWorldTransaction(db.pool,tx=>tx.query(
   "UPDATE ppw_worlds SET week=30 WHERE world_id=$1",[world]));
  const home=await readPlayerWorldOverview(db.pool,world,owner);
  assert.equal(home?.promotion?.attention.businessUpdates?.filter(
   notice=>notice.kind==="COMMERCIAL_EXPIRED").length,1,
   "A genuine ended human deal publishes one dismissible private Business update");
  const rivalHome=await readPlayerWorldOverview(db.pool,world,secondOwner);
  assert.equal(rivalHome?.promotion?.attention.businessUpdates?.filter(
   notice=>notice.kind==="COMMERCIAL_EXPIRED").length,0,
   "Business updates must never leak between human-controlled promotions");
  // Old ratings do not finance automatic renewals forever. After six
  // months without three current verified shows, the opportunity disappears.
  await withWorldTransaction(db.pool,tx=>tx.query(
   "UPDATE ppw_worlds SET week=40 WHERE world_id=$1",[world]));
  const stale=await readBusinessWorkspace(db.pool,{worldId:world,
   promotionId:promotion,playerId:owner});
  assert.equal(stale.commercialOffers.length,0);
  await assert.rejects(signCommercialDeal(db.pool,{
   ...command,expectedRevision:secondClaim.revision,
   requestId:"commercial-old-results",offerCode:"BROADCAST_STABLE"
  }),/no longer available/);
 }finally{
  await withWorldTransaction(db.pool,async tx=>{
   // Explicit child-first disposal; bonus receipts remain immutable while
   // a real commercial agreement exists in a saved World.
   for(const name of ["ppw_commercial_bonus_receipts","ppw_commercial_deals",
    "ppw_show_economics","ppw_completed_show_matches",
    "ppw_completed_shows","ppw_card_slots","ppw_booking_drafts",
    "ppw_contract_offers","ppw_contract_renewal_proposals",
    "ppw_contract_date_requests","ppw_ledger_events","ppw_command_receipts",
    "ppw_promotion_controls","ppw_memberships","ppw_contracts",
    "ppw_championships","ppw_people","ppw_venues",
    "ppw_promotion_market_states","ppw_promotions","ppw_markets"])
    await tx.query("DELETE FROM "+name+" WHERE world_id=$1",[world]);
   await tx.query("DELETE FROM ppw_players WHERE player_id=$1 OR player_id=$2",[owner,secondOwner]);
   await tx.query("DELETE FROM ppw_worlds WHERE world_id=$1",[world]);
  }).finally(()=>db.close());
 }
});

test("real AI payroll and cash gate a lower broadcast guarantee without restricting sponsor awards",{
 skip:!url?"No disposable PostgreSQL":false,
},async()=>{
 const world="commercial-reserve-"+randomUUID(),db=postgresPool(url!,3),company="promotion-3";
 try{
  await importOriginalGenesis(db.pool,originalGenesisFixture(world));
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query(`INSERT INTO ppw_booking_drafts(world_id,draft_id,promotion_id,year,week,status,show_day,show_name,event_type,booking_class)
    SELECT $1,'reserve-'||w,$2,1,w,'SUBMITTED',5,'Reserve TV','REGULAR','REGULAR'
    FROM generate_series(1,3) w`,[world,company]);
   await tx.query(`INSERT INTO ppw_completed_shows(world_id,promotion_id,show_id,year,week,resolution_id,crowd_response,receipt_json,receipt_digest)
    SELECT $1,$2,draft_id,year,week,draft_id,85,'{}',repeat('a',64)
    FROM ppw_booking_drafts WHERE world_id=$1 AND promotion_id=$2`,[world,company]);
   await tx.query(`INSERT INTO ppw_show_economics(world_id,show_id,promotion_id,year,week,attendance,expected_demand,
    gate_revenue,venue_cost,production_cost,travel_cost,appearance_fees,total_cost,net_result,incremental_cash,
    audience_format,tv_household_rating,estimated_viewers)
    SELECT $1,draft_id,$2,year,week,950,1100,160000,20000,30000,10000,20000,80000,80000,80000,
     'TV',.8,800000 FROM ppw_booking_drafts WHERE world_id=$1 AND promotion_id=$2`,[world,company]);
   assert.equal((await settleCommercialWorldWeek(tx,world,1,3)).aiDeals,1);
   const [before]=await tx.query(`SELECT cash::int,weekly_media_income::int FROM ppw_promotions
    WHERE world_id=$1 AND promotion_id=$2`,[world,company]);
   assert.deepEqual(before,{cash:5003000,weekly_media_income:300000});
   const first=await tx.query(`SELECT kind FROM ppw_commercial_deals WHERE world_id=$1 AND promotion_id=$2 AND status='ACTIVE'`,[world,company]);
   assert.deepEqual(first,[{kind:"SPONSOR"}]);
   await tx.query(`UPDATE ppw_promotions SET cash=50000000 WHERE world_id=$1 AND promotion_id=$2`,[world,company]);
   assert.equal((await settleCommercialWorldWeek(tx,world,1,4)).aiDeals,1);
   const [signed]=await tx.query<{baseline:number;agreed:number}>(`SELECT baseline_income::int AS baseline,agreed_income::int AS agreed
    FROM ppw_commercial_deals WHERE world_id=$1 AND promotion_id=$2 AND kind='BROADCAST' AND status='ACTIVE'`,[world,company]);
   assert.equal(signed?.baseline,300000);
   assert.ok(signed&&signed.agreed<signed.baseline);
  });
 }finally{await db.close();}
});

test("founding commercial references survive actual import and normal expiry without crediting unearned income",{
 skip:!url?"No disposable PostgreSQL":false,
},async()=>{
 const world="founder-commercial-"+randomUUID(),db=postgresPool(url!,3),
  playerId="founder-"+randomUUID(),promotionId="promotion-5";
 const scope={worldId:world,playerId,promotionId};
 try{
  const source:import("../src/domain/original-genesis-projection.js").OriginalGenesisSource=originalGenesisFixture(world,32);
  for(const p of source.promotions)if(["promotion-5","promotion-6"].includes(p.id)){
   p.weeklyMediaIncome=0;p.weeklySponsorIncome=0;p.eventCadenceWeeks=2;
   p.foundingCommercialReference={weeklyMediaReference:72612,weeklySponsorReference:43316};
  }
  await importOriginalGenesis(db.pool,source);
  await joinWorld(db.pool,{worldId:world,playerId,requestId:"founder-join",expectedRevision:0});
  await submitPromotionClaim(db.pool,{...scope,requestId:"founder-claim",expectedRevision:1});
  const empty=await readBusinessWorkspace(db.pool,scope);
  assert.equal(empty.weeklyMediaIncome,0);assert.equal(empty.weeklySponsorIncome,0);
  assert.deepEqual(empty.commercialOffers,[]);
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query("UPDATE ppw_worlds SET week=7,next_lock_at=now()+interval '1 day' WHERE world_id=$1",[world]);
   await tx.query(`INSERT INTO ppw_booking_drafts(world_id,draft_id,promotion_id,year,week,status,show_day,show_name,event_type,booking_class)
    SELECT $1,'founder-show-'||w,$2,1,w,'SUBMITTED',5,'Founding show','REGULAR','REGULAR'
    FROM generate_series(1,5,2) w`,[world,promotionId]);
   await tx.query(`INSERT INTO ppw_completed_shows(world_id,promotion_id,show_id,year,week,resolution_id,crowd_response,receipt_json,receipt_digest)
    SELECT $1,$2,draft_id,year,week,draft_id,70,'{}',repeat('a',64)
    FROM ppw_booking_drafts WHERE world_id=$1 AND promotion_id=$2`,[world,promotionId]);
   await tx.query(`INSERT INTO ppw_show_economics(world_id,show_id,promotion_id,year,week,attendance,expected_demand,
    gate_revenue,venue_cost,production_cost,travel_cost,appearance_fees,total_cost,net_result,incremental_cash)
    SELECT $1,draft_id,$2,year,week,950,1100,18000,4000,2000,0,2500,8500,9500,12000
    FROM ppw_booking_drafts WHERE world_id=$1 AND promotion_id=$2`,[world,promotionId]);
  });
  const earned=await readBusinessWorkspace(db.pool,scope);
  const expected=Math.round(43316*1.08);
  assert.equal(earned.commercialOffers.find(o=>o.code==="SPONSOR_LOCAL")?.weeklyIncome,expected);
  assert.equal(earned.weeklySponsorIncome,0);
  const first=await signCommercialDeal(db.pool,{...scope,requestId:"first-sponsor",expectedRevision:earned.worldRevision,offerCode:"SPONSOR_LOCAL"});
  assert.equal(first.status,"APPLIED");if(first.status!=="APPLIED")throw Error("missing signed sponsor");
  assert.equal(first.result.weeklyIncome,expected);
  const signed=await readBusinessWorkspace(db.pool,scope);
  assert.equal(signed.weeklySponsorIncome,expected);assert.equal(signed.cash,earned.cash);
  await withWorldTransaction(db.pool,async tx=>{
   const [agreement]=await tx.query<{baseline:number}>(`SELECT baseline_income::int AS baseline FROM ppw_commercial_deals
    WHERE world_id=$1 AND promotion_id=$2 AND kind='SPONSOR'`,[world,promotionId]);
   assert.equal(agreement?.baseline,0);
   await settleCommercialWorldWeek(tx,world,1,19);
   await tx.query("UPDATE ppw_worlds SET week=20 WHERE world_id=$1",[world]);
  });
  const expired=await readBusinessWorkspace(db.pool,scope);
  assert.equal(expired.weeklySponsorIncome,0);
  assert.equal(expired.commercialAgreements.length,0);
  assert.equal(expired.commercialOffers.find(o=>o.code==="SPONSOR_LOCAL")?.weeklyIncome,expected);
  assert.equal(expired.cash,earned.cash);
 }finally{await db.close();}
});

test("a network expects weekly TV once a promotion is national, and only in agreements signed from then on",{
 skip:!url?"No disposable PostgreSQL":false,
},async()=>{
 const world="weekly-tv-"+randomUUID(),playerId="manager-"+randomUUID(),promotionId="promotion-0";
 const db=postgresPool(url!,3),scope={worldId:world,playerId,promotionId};
 const sql=(text:string,params:readonly unknown[]=[])=>withWorldTransaction(db.pool,tx=>tx.query(text,[world,...params]));
 try{
  await importOriginalGenesis(db.pool,originalGenesisFixture(world));
  await joinWorld(db.pool,{worldId:world,playerId,requestId:"join",expectedRevision:0});
  await submitPromotionClaim(db.pool,{...scope,requestId:"claim",expectedRevision:1});
  await sql(`UPDATE ppw_promotions SET tier='INDEPENDENT',media_reach=60,weekly_media_income=79014,event_cadence_weeks=2
   WHERE world_id=$1 AND promotion_id=$2`,[promotionId]);
  await sql("UPDATE ppw_show_series SET active=false WHERE world_id=$1 AND promotion_id=$2",[promotionId]);
  await sql(`INSERT INTO ppw_show_series(world_id,series_id,promotion_id,name,role,event_type,anchor_week,cadence_weeks,importance)
   VALUES($1,'fortnightly-tv',$2,'Fortnight','FLAGSHIP','REGULAR',0,2,60)`,[promotionId]);
  await sql("UPDATE ppw_worlds SET week=10,next_lock_at=now()+interval '1 day' WHERE world_id=$1");
  await sql(`INSERT INTO ppw_booking_drafts(world_id,draft_id,promotion_id,year,week,status,show_day,show_name,event_type,booking_class)
   SELECT $1,'weekly-tv-'||w,$2,1,w,'SUBMITTED',6,'Fortnight','REGULAR','REGULAR' FROM generate_series(1,9,2) w`,[promotionId]);
  await sql(`INSERT INTO ppw_completed_shows(world_id,promotion_id,show_id,year,week,resolution_id,crowd_response,receipt_json,receipt_digest)
   SELECT $1,$2,draft_id,year,week,draft_id,75,'{}',repeat('a',64) FROM ppw_booking_drafts WHERE world_id=$1 AND promotion_id=$2`,[promotionId]);
  await sql(`INSERT INTO ppw_show_economics(world_id,show_id,promotion_id,year,week,attendance,expected_demand,gate_revenue,venue_cost,
   production_cost,travel_cost,appearance_fees,total_cost,net_result,incremental_cash,audience_format,tv_household_rating,estimated_viewers)
   SELECT $1,draft_id,$2,year,week,950,1100,20000,4000,2000,0,2500,8500,11500,14000,'TV',1.4,90000
   FROM ppw_booking_drafts WHERE world_id=$1 AND promotion_id=$2`,[promotionId]);
  const sign=async()=>{
   const office=await readBusinessWorkspace(db.pool,scope),offer=office.commercialOffers.find(o=>o.kind==="BROADCAST");
   assert.ok(offer);
   assert.equal((await signCommercialDeal(db.pool,{...scope,requestId:randomUUID(),expectedRevision:office.worldRevision,offerCode:offer.code})).status,"APPLIED");
   return (await readBusinessWorkspace(db.pool,scope)).commercialAgreements.find(d=>d.kind==="BROADCAST")!;
  };
  // Week 10 is a fortnightly promotion's week off.
  const quietWeek=async()=>(await withWorldTransaction(db.pool,tx=>reviewWorldBroadcasters(tx,world,1,10))).find(a=>a.promotionId===promotionId)!.review.status;
  const small=await sign();
  assert.deepEqual([small.weeklyTv,small.regularSchedule],[false,[{cadenceWeeks:2,anchorWeek:0}]]);
  assert.equal(await quietWeek(),"OFF_WEEK");
  await sql("UPDATE ppw_promotions SET tier='NATIONAL' WHERE world_id=$1 AND promotion_id=$2",[promotionId]);
  assert.equal(await quietWeek(),"OFF_WEEK","growing never rewrites the current deal");
  await sql("DELETE FROM ppw_commercial_deals WHERE world_id=$1 AND promotion_id=$2",[promotionId]);
  const big=await sign();
  assert.deepEqual([big.weeklyTv,big.regularSchedule],[true,[{cadenceWeeks:1,anchorWeek:0}]]);
  assert.equal(await quietWeek(),"NO_TV","a week without a show now counts as missed");
 }finally{await db.close();}
});
