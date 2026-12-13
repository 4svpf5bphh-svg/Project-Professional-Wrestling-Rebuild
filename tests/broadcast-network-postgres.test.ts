import test from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {postgresPool} from "../src/db/postgres.js";
import {withWorldTransaction} from "../src/db/transaction.js";
import {importOriginalGenesis} from "../src/db/import-original-genesis.js";
import {originalGenesisFixture} from "./fixtures/original-genesis.js";
import {joinWorld} from "../src/db/membership-operations.js";
import {submitPromotionClaim} from "../src/db/promotion-commands.js";
import {settleCommercialWorldWeek} from "../src/db/weekly-commercial-settlement.js";
import {readBusinessWorkspace} from "../src/db/business-workspace.js";
import {readIndustryWorldNews} from "../src/db/industry-news.js";
const url=process.env.PPW_NEON_TEST_URL;
test("Network warnings, missed slots, earned bonuses and recovery publish once in certified World rollover",{
 skip:!url?"No disposable PostgreSQL":false
},async()=>{
 const world="network-review-"+randomUUID(),player="reviewer-"+randomUUID();
 const db=postgresPool(url!,3),promotion="promotion-0",dealId="network-"+randomUUID();
 const insertShow=async(week:number,day:number,rating:number|null,crowd=90)=>{
  await withWorldTransaction(db.pool,async tx=>{
   const premium=rating===null;
   const showId=(premium?"network-ppv-":"network-tv-")+week;
   await tx.query(`INSERT INTO ppw_booking_drafts
    (world_id,draft_id,promotion_id,year,week,status,show_day,show_name,event_type,booking_class)
    VALUES($1,$2,$3,1,$4,'SUBMITTED',$5,'Network show',$6,$7)`,
    [world,showId,promotion,week,day,premium?"MAJOR":"REGULAR",premium?"PREMIUM":"REGULAR"]);
   await tx.query(`INSERT INTO ppw_completed_shows
    (world_id,promotion_id,show_id,year,week,resolution_id,crowd_response,receipt_json,receipt_digest)
    VALUES($1,$2,$3,1,$4,$5,$6,'{}'::jsonb,repeat('f',64))`,
    [world,promotion,showId,week,"review-"+week,crowd]);
   await tx.query(`INSERT INTO ppw_show_economics
    (world_id,show_id,promotion_id,year,week,attendance,expected_demand,
     gate_revenue,venue_cost,production_cost,travel_cost,appearance_fees,
     total_cost,net_result,incremental_cash,
     audience_format,tv_household_rating,estimated_viewers,ppv_buys)
    VALUES($1,$2,$3,1,$4,1000,1100,100000,20000,30000,10000,10000,
     70000,30000,40000,$6,$5,$7,$8)`,
    [world,showId,promotion,week,rating,premium?"PPV":"TV",
     premium?null:1000000,premium?20000:null]);
  });
 };
 const news=async()=>withWorldTransaction(db.pool,tx=>tx.query<{
  story_key:string;title:string;summary:string;source_kind:string}>(`
  SELECT story_key,title,summary,source_kind FROM ppw_world_news_items
  WHERE world_id=$1 ORDER BY year,week,story_key`,[world]));
 try{
  await importOriginalGenesis(db.pool,originalGenesisFixture(world));
  const joined=await joinWorld(db.pool,{worldId:world,playerId:player,
   requestId:"join-review",expectedRevision:0});
  assert.equal(joined.status,"APPLIED");
  const claimed=await submitPromotionClaim(db.pool,{worldId:world,
   playerId:player,promotionId:promotion,requestId:"claim-review",expectedRevision:1});
  assert.equal(claimed.status,"APPLIED");
  await withWorldTransaction(db.pool,tx=>tx.query(`
   INSERT INTO ppw_commercial_deals(world_id,deal_id,promotion_id,kind,offer_code,
    status,baseline_income,agreed_income,baseline_reach,agreed_reach,
    start_week_index,end_week_index,source,exclusive_rights,airing_day,airing_hour)
   VALUES($1,$2,$3,'BROADCAST','BROADCAST_TV','ACTIVE',
    300000,300000,80,90,0,52,'HUMAN',true,5,20)`,
   [world,dealId,promotion]));
  for(let week=1;week<=3;week++)await insertShow(week,5,.2);
  await withWorldTransaction(db.pool,tx=>tx.query(`
   INSERT INTO ppw_world_news_weeks(world_id,year,week) VALUES($1,1,3)`,[world]));
  const cashBefore=await withWorldTransaction(db.pool,tx=>tx.query<{cash:string}>(`
   SELECT cash::text FROM ppw_promotions WHERE world_id=$1 AND promotion_id=$2`,
   [world,promotion]));
  const first=await withWorldTransaction(db.pool,tx=>settleCommercialWorldWeek(tx,world,1,3));
  assert.equal(first.bonusPromotions,0,
   "Three below-target TV ratings cannot earn network performance money");
  const stories=await news();
  assert.equal(stories.filter(s=>s.story_key.includes("broadcast:network:")).length,1);
  assert.match(stories[0]!.title,/BBS Sports/);
  assert.equal(stories[0]!.source_kind,"EVENT");
  const after=await withWorldTransaction(db.pool,tx=>tx.query<{cash:string}>(`
   SELECT cash::text FROM ppw_promotions WHERE world_id=$1 AND promotion_id=$2`,
   [world,promotion]));
  assert.deepEqual(after,cashBefore,"A poor rating never invents penalties against guaranteed cash");
  await withWorldTransaction(db.pool,tx=>settleCommercialWorldWeek(tx,world,1,3));
  assert.deepEqual(await news(),stories,"World news is idempotent on replay");
  await withWorldTransaction(db.pool,tx=>tx.query(
   "UPDATE ppw_worlds SET week=4 WHERE world_id=$1",[world]));
  const business=await readBusinessWorkspace(db.pool,{worldId:world,
   promotionId:promotion,playerId:player});
  const review=business.commercialAgreements.find(x=>x.kind==="BROADCAST")?.networkReview;
  assert.equal(review?.missedConsecutively,3);
  assert.equal(review?.status,"BELOW_TARGET");
  assert.equal(review?.milestone,"WARNING");
  await insertShow(4,6,4.9);
  await withWorldTransaction(db.pool,tx=>tx.query(`
   INSERT INTO ppw_world_news_weeks(world_id,year,week) VALUES($1,1,4)`,[world]));
  const offSlot=await withWorldTransaction(db.pool,tx=>settleCommercialWorldWeek(tx,world,1,4));
  assert.equal(offSlot.bonusPromotions,0,
   "A strong card airing outside the signed day cannot claim network incentives");
  const offSlotRating=await withWorldTransaction(db.pool,tx=>tx.query<{
   ratings_war_opponents:number|null}>(`
   SELECT ratings_war_opponents FROM ppw_show_economics
   WHERE world_id=$1 AND show_id='network-tv-4'`,[world]));
  assert.equal(offSlotRating[0]!.ratings_war_opponents,0,
   "Off-slot broadcasts are excluded from real-time ratings battles");
  await insertShow(5,5,4.9,60);
  await insertShow(5,7,null);
  await withWorldTransaction(db.pool,tx=>tx.query(`
   INSERT INTO ppw_world_news_weeks(world_id,year,week) VALUES($1,1,5)`,[world]));
  const restored=await withWorldTransaction(db.pool,tx=>settleCommercialWorldWeek(tx,world,1,5));
  assert.equal(restored.bonusPromotions,1,
   "A recovered network programme earns the real performance bonus again");
  const bonus=await withWorldTransaction(db.pool,tx=>tx.query<{amount:string}>(`
   SELECT amount::text FROM ppw_commercial_bonus_receipts
   WHERE world_id=$1 AND deal_id=$2 AND year=1 AND week=5`,[world,dealId]));
  assert.deepEqual(bonus,[{amount:"5521"}],
   "Only the contracted TV episode earns its crowd incentive in a TV and PPV week");
  const latest=await news();
  assert.ok(latest.some(x=>x.story_key.includes("recovery:")));
  const published=await readIndustryWorldNews(db.pool,{
   worldId:world,promotionId:promotion,playerId:player});
  assert.ok(published.stories.some(x=>x.id.includes("broadcast:network:")));
 }finally{
  await withWorldTransaction(db.pool,async tx=>{
   for(const name of ["ppw_world_news_items","ppw_world_news_awards",
    "ppw_world_news_weeks","ppw_commercial_bonus_receipts","ppw_commercial_deals",
    "ppw_show_economics","ppw_completed_show_matches","ppw_completed_shows",
    "ppw_card_slots","ppw_booking_drafts","ppw_contract_offers",
    "ppw_contract_renewal_proposals","ppw_contract_date_requests",
    "ppw_ledger_events","ppw_command_receipts","ppw_promotion_controls",
    "ppw_memberships","ppw_contracts","ppw_championships","ppw_people",
    "ppw_venues","ppw_promotion_market_states","ppw_promotions","ppw_markets"])
    await tx.query("DELETE FROM "+name+" WHERE world_id=$1",[world]);
   await tx.query("DELETE FROM ppw_players WHERE player_id=$1",[player]);
   await tx.query("DELETE FROM ppw_worlds WHERE world_id=$1",[world]);
  }).finally(()=>db.close());
 }
});

import {seedMilestone8World,promotionId,rivalPromotionId} from "./fixtures/milestone8-local-world.js";
import {settleRecurringWorldFinances} from "../src/db/weekly-recurring-finances.js";
import {assessShowDelivery,showProgramme} from "../src/domain/show-delivery.js";
import {projectShowAudience} from "../src/domain/show-audience.js";
import {originalExpectedDemand} from "../src/domain/legacy-show-economics.js";
import {balancedMarketAfterEvent} from "../src/domain/legacy-market-drift.js";
import {broadcasterRatingTarget} from "../src/domain/commercial-offers.js";

test("paired certified episodes separate earned money, guaranteed pay and future demand",{
 skip:!url?"No disposable PostgreSQL":false
},async()=>{
 const db=postgresPool(url!,3),world="paired-"+randomUUID();
 try{
  await seedMilestone8World(db.pool,world,{secondManager:true,commercial:true,benchmark:true,
   ownerIds:[randomUUID(),randomUUID()]});
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query("UPDATE ppw_contracts SET expires_week_index=51 WHERE world_id=$1",[world]);
   await tx.query("UPDATE ppw_promotions SET weekly_media_income=30000,weekly_sponsor_income=0 WHERE world_id=$1",[world]);
   for(const tier of ["LOCAL","RISING"] as const)
   for(const scenario of ["short","marginal","injury","recovery","alternate"]){
    await tx.query("SAVEPOINT paired",[]);
    const cadence=scenario==="alternate"?2:1;
    await tx.query("UPDATE ppw_promotions SET tier=$2 WHERE world_id=$1",[world,tier]);
    await tx.query("UPDATE ppw_show_series SET cadence_weeks=$2 WHERE world_id=$1",[world,cadence]);
    const offerCode="BROADCAST_GROWTH";
    await tx.query("UPDATE ppw_commercial_deals SET mandate_target=$2 WHERE world_id=$1",
     [world,broadcasterRatingTarget(offerCode,tier,76)*.75]);
    const programme={...showProgramme({bookingClass:"REGULAR",tier,offerCode}),contracted:true};
    const pair=[promotionId,rivalPromotionId].map((id,i)=>({id,day:i?5:3,
     local:{awareness:64,liveStrength:70,loyalty:59},episodes:0,satisfaction:0,rating:0,viewers:0,attendance:0,demand:0}));
    for(let week=1;week<=13;week++){
     await tx.query("INSERT INTO ppw_world_news_weeks(world_id,year,week) VALUES($1,1,$2)",[world,week]);
     if((week-1)%cadence===0)for(const p of pair){
      const {id,day,local}=p;
      const minutes=id===promotionId?67:scenario==="marginal"?64:
       scenario==="injury"&&week!==3||scenario==="recovery"&&week>5?67:13;
      const delivery=assessShowDelivery({programme,bookedMinutes:scenario==="injury"?67:minutes,
       matchMinutes:minutes,angleMinutes:0,afterBellMinutes:0,transitionMinutes:4,
       averageStars:4.75,crowd:85,variety:2,ticketStrategy:"STANDARD"});
      const demand=originalExpectedDemand({promotionId:id,marketId:"home",day,local,
       eventType:"REGULAR",ticketStrategy:"STANDARD",mediaReach:75,localShowPressure:Math.min(4,p.episodes),
       market:{audiencePotential:70,wrestlingInterest:78,spendingIndex:100},
       people:Array(6).fill({recognition:70,popularity:70,presentation:70})});
      const audience=projectShowAudience({tier,eventType:"REGULAR",mediaReach:75,...local,
       wrestlingInterest:78,expectedDemand:demand,averageMatchRating:4.75,
       audienceLossPercent:delivery.audienceLossPercent??0});
      const attendance=Math.min(2500,demand),gate=Math.round(attendance*53.76);
      p.episodes++;p.satisfaction+=delivery.satisfaction;p.attendance+=attendance;p.demand+=demand;
      p.rating+=audience.householdRating!;p.viewers+=audience.estimatedViewers!;
      p.local=balancedMarketAfterEvent(local,{eventType:"REGULAR",isHomeMarket:true,expectedDemand:demand,
       attendance,capacity:2500,averageMatchRating:4.75,crowdResponse:85,programmeDemandLoss:delivery.demandLoss});
      const show=(id===promotionId?"tv-":"atlas-")+week;
      if(week===1)await tx.query("UPDATE ppw_booking_drafts SET status='SUBMITTED' WHERE world_id=$1 AND draft_id=$2",[world,show]);
      else await tx.query(`INSERT INTO ppw_booking_drafts
       (world_id,draft_id,promotion_id,year,week,status,show_day,show_name,event_type,booking_class)
       VALUES($1,$2,$3,1,$4,'SUBMITTED',$5,'Paired','REGULAR','REGULAR')`,[world,show,id,week,day]);
      await tx.query(`INSERT INTO ppw_completed_shows
       (world_id,promotion_id,show_id,year,week,resolution_id,crowd_response,receipt_json,receipt_digest)
       VALUES($1,$2,$3,1,$4,$3,85,'{}',repeat('e',64))`,[world,id,show,week]);
      // Hold the event account constant. Only recurring and commercial SQL post to cash here.
      await tx.query(`INSERT INTO ppw_show_economics
       (world_id,show_id,promotion_id,year,week,attendance,expected_demand,gate_revenue,
        venue_cost,production_cost,travel_cost,appearance_fees,total_cost,net_result,incremental_cash,
        audience_format,tv_household_rating,estimated_viewers,programme_delivery)
       VALUES($1,$2,$3,1,$4,$5,$6,$7,8500,29550,0,3500,41550,$7::bigint-41550,$7::bigint-38050,
        'TV',$8,$9,$10)`,[world,show,id,week,attendance,demand,gate,audience.householdRating,
        audience.estimatedViewers,delivery]);
     }
     await settleRecurringWorldFinances(tx,world,1,week);
     await settleCommercialWorldWeek(tx,world,1,week);
     if(week===5||week===13)
      assert.equal((await settleCommercialWorldWeek(tx,world,1,week)).bonusPromotions,0);
    }
    const accounts=await tx.query<{cash:number;bonus:number;stage:string;status:string;notices:number[]}>(`
     SELECT p.cash::int,d.status,d.mandate_progress->>'stage' stage,
      coalesce((SELECT sum(amount) FROM ppw_commercial_bonus_receipts b WHERE b.world_id=p.world_id
       AND b.promotion_id=p.promotion_id),0)::int bonus,
      ARRAY(SELECT week FROM ppw_world_news_items n WHERE n.world_id=p.world_id
       AND n.story_key LIKE '%broadcast:network:%' ORDER BY week) notices
     FROM ppw_promotions p JOIN ppw_commercial_deals d USING(world_id,promotion_id)
     WHERE p.world_id=$1 ORDER BY promotion_id`,[world]);
    console.log("Paired TV",JSON.stringify({tier,scenario,pair,accounts}));
    for(const a of accounts){
     assert.equal(a.status,"ACTIVE");
     assert.equal(a.cash,2400000+13*(30000-5000-12*1250)+a.bonus);
    }
    const [control,other]=accounts;
    assert.ok(control!.bonus>other!.bonus);
    assert.equal(control!.stage,"ON_TRACK");
    if(scenario==="short"||scenario==="alternate"){
     assert.equal(other!.bonus,0);
     assert.equal(other!.stage,"WARNING");
     assert.deepEqual(other!.notices,[2*cadence+1,4*cadence+1]);
     assert.ok(pair[1]!.viewers<pair[0]!.viewers*.4&&pair[1]!.demand<pair[0]!.demand);
    }else if(scenario==="recovery"){
     assert.deepEqual(other!.notices,[3,5,6]);
     assert.ok(other!.bonus>0);
    }else assert.equal(other!.stage,"ON_TRACK");
    await tx.query("ROLLBACK TO SAVEPOINT paired",[]);
   }
  });
 }finally{await db.close();}
});
