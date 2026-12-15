import test from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {postgresPool} from "../src/db/postgres.js";
import {createWorld,addPromotion} from "../src/db/world-operations.js";
import {withWorldTransaction,type TransactionPool} from "../src/db/transaction.js";
import {saveAnnualPremiumPlan,renameBookedPremiumEdition}
 from "../src/db/annual-premium-calendar.js";
import {readPromotionCalendar,archivePromotionSeries}
 from "../src/db/calendar-workspace.js";
import {readSixWeekPlanner,planShowWeek} from "../src/db/planner-workspace.js";
import {MeasuredQuerySession} from "../src/db/query-meter.js";
import {dispatchCardRpc} from "../src/web/card-rpc.js";
const url=process.env.PPW_NEON_TEST_URL;
test("one 52-week PPV confirmation creates playable booked events, protects them, rolls years and isolates human managers",{
 skip:!url?"Disposable PostgreSQL required":false
},async()=>{
 const db=postgresPool(url!,3),u=randomUUID();
 const worldId="annual-"+u,promotionId="indie",playerId="owner-"+u,
  other="rival-"+u;
 const scope={worldId,promotionId,playerId};
 const measure=(name:string)=>{
  const meter=new MeasuredQuerySession(name);
  const pool:TransactionPool={async connect(){
   const connection=await db.pool.connect();
   return {query:<T extends Record<string,unknown>>(sql:string,args:readonly unknown[])=>
    meter.execute(()=>connection.query<T>(sql,args)),
    release:()=>connection.release()};
  }};
  return {meter,pool};
 };
 try{
  await withWorldTransaction(db.pool,async tx=>{
   await createWorld(tx,{id:worldId,name:"PPW Year Planner",seed:29,rulesetVersion:"test"});
   await tx.query(`INSERT INTO ppw_markets(world_id,market_id,name,
     audience_potential,wrestling_interest,spending_index)
     VALUES($1,'home','Home',80,70,90)`,[worldId]);
   await addPromotion(tx,worldId,{id:promotionId,name:"CWA",tier:"LOCAL"});
   await addPromotion(tx,worldId,{id:"rival",name:"WWE",tier:"GLOBAL"});
   await tx.query(`UPDATE ppw_promotions SET home_market_id='home'
     WHERE world_id=$1`,[worldId]);
   await tx.query(`INSERT INTO ppw_promotion_market_states(
    world_id,promotion_id,market_id,awareness,live_strength,loyalty)
    VALUES($1,'indie','home',55,52,41),($1,'rival','home',75,78,68)`,[worldId]);
   await tx.query(`INSERT INTO ppw_venues(world_id,venue_id,name,market_id,
    capacity,weekly_hire_cost,status)
    VALUES($1,'cwa-arena','CWA Arena','home',2000,9000,'ACTIVE')`,[worldId]);
   await tx.query("INSERT INTO ppw_players(player_id) VALUES($1),($2)",[playerId,other]);
   await tx.query(`INSERT INTO ppw_memberships(world_id,player_id,status)
    VALUES($1,$2,'ACTIVE'),($1,$3,'ACTIVE')`,[worldId,playerId,other]);
   // The other human is a World member without rights to the player's
   // CWA company. WWE is unclaimed, therefore AI-scheduled and public.
   await tx.query(`INSERT INTO ppw_promotion_controls(world_id,player_id,promotion_id)
    VALUES($1,$2,'indie')`,[worldId,playerId]);
  });
  const firstMeasure=measure("year-owner-calendar");
  const before=await readPromotionCalendar(firstMeasure.pool,scope);
  assert.equal(firstMeasure.meter.assertBudget({maxQueries:3,maxResultBytes:18000}).queryCount,3);
  assert.equal(before.annual?.tier,"LOCAL");
  assert.equal(before.annual?.policyStartYear,1);
  await withWorldTransaction(db.pool,tx=>tx.query(
   "UPDATE ppw_worlds SET premium_plan_start_year=2 WHERE world_id=$1",[worldId]));
  await assert.rejects(saveAnnualPremiumPlan(db.pool,{...scope,
   requestId:"do-not-touch-live-year",expectedRevision:0,year:1,
   events:before.annual!.years[0]!.suggested}),
   /grandfathered and cannot be rewritten/);
  await withWorldTransaction(db.pool,tx=>tx.query(
   "UPDATE ppw_worlds SET premium_plan_start_year=1 WHERE world_id=$1",[worldId]));
  assert.equal(before.annual?.years[0]?.confirmed,false);
  assert.deepEqual(before.annual?.years[0]?.events,[]);
  assert.equal(before.annual?.years[0]?.suggested.length,0);
  assert.equal(before.weeks[3]?.shows.filter(x=>x.eventType==="MAJOR").length,0,
   "New Worlds must not automatically book 13 local-company PPVs");
  assert.ok(before.worldWeeks.some(w=>w.events.some(e=>
   e.promotionId==="rival"&&e.name==="Royal Rumble")),
   "AI rivals use recognizable real-life premium dates even before the owner visits");
  const seriesId=before.series.find(s=>s.eventType==="MAJOR")!.seriesId;
  const suggested=[{seriesId,week:12,name:"CWA Spring Riot"},{seriesId,week:32}];
  const accepted=await dispatchCardRpc({pool:db.pool,actor:{playerId}},
   "saveAnnualPremium",{worldId,promotionId,
    requestId:"confirm-year-1",expectedRevision:0,year:1,events:suggested});
  assert.equal((accepted as {status:string}).status,"APPLIED");
  const replay=await dispatchCardRpc({pool:db.pool,actor:{playerId}},
   "saveAnnualPremium",{worldId,promotionId,
    requestId:"confirm-year-1",expectedRevision:0,year:1,events:suggested});
  assert.equal((replay as {status:string}).status,"REPLAYED");
  const saved=await readPromotionCalendar(db.pool,scope);
  assert.equal(saved.annual?.years[0]?.confirmed,true);
  assert.deepEqual(saved.annual?.years[0]?.events,suggested);
  assert.equal(saved.worldRevision,1);
  assert.ok(saved.weeks[11]!.shows.some(s=>s.name==="CWA Spring Riot"));
  assert.equal(saved.weeks[7]!.shows.filter(x=>x.eventType==="MAJOR").length,0);
  const badEvents=Array.from({length:5},(_,i)=>({
   seriesId:suggested[0]!.seriesId,week:3+i*10}));
  await assert.rejects(saveAnnualPremiumPlan(db.pool,{...scope,
   requestId:"over-cap",expectedRevision:1,year:1,events:badEvents}),
   /cannot schedule more/);
  await assert.rejects(saveAnnualPremiumPlan(db.pool,{...scope,
   playerId:other,requestId:"not-owner",expectedRevision:1,year:1,
   events:suggested}),/owner|permission|denied|controlled/i);
  const plannerMeasure=measure("year-owner-planner");
  const planner=await readSixWeekPlanner(plannerMeasure.pool,scope);
  assert.equal(plannerMeasure.meter.assertBudget({maxQueries:4,maxResultBytes:26000}).queryCount,4);
  assert.equal(planner.weeks[0]?.scheduled.some(s=>s.eventType==="MAJOR"),false);
  await withWorldTransaction(db.pool,tx=>tx.query(
   "UPDATE ppw_worlds SET week=12 WHERE world_id=$1",[worldId]));
  const atEvent=await readSixWeekPlanner(db.pool,scope);
  assert.ok(atEvent.weeks[0]!.scheduled.some(s=>s.name==="CWA Spring Riot"));
  await assert.rejects(planShowWeek(db.pool,{...scope,
   requestId:"off-date",expectedRevision:1,year:1,week:13,
   day:6,venueId:"cwa-arena",marketId:"home",
   eventType:"MAJOR",ticketStrategy:"STANDARD",
   showSeriesId:suggested[0]!.seriesId}),/confirmed annual calendar/);
  const booked=await planShowWeek(db.pool,{...scope,requestId:"book-ppv",
   expectedRevision:1,year:1,week:12,day:6,
   venueId:"cwa-arena",marketId:"home",ticketStrategy:"STANDARD",
   eventType:"MAJOR",showSeriesId:suggested[0]!.seriesId});
  assert.equal(booked.status,"APPLIED");
  const event=await readSixWeekPlanner(db.pool,scope);
  assert.equal(event.weeks[0]?.shows[0]?.bookingClass,"PREMIUM");
  assert.equal(event.weeks[0]?.shows[0]?.showName,"CWA Spring Riot");
  assert.equal(event.weeks[0]?.shows[0]?.day,6);
  const draftId=booked.status==="APPLIED"?booked.result.draftId:"";
  assert.ok(draftId);
  const protectedBefore=await readPromotionCalendar(db.pool,scope);
  assert.equal(protectedBefore.premiumEditions[0]?.showName,"CWA Spring Riot");
  assert.equal(protectedBefore.premiumEditions[0]?.showSeriesId,
   suggested[0]!.seriesId);
  // An annual rename is NOT a rename of the already booked show.
  await assert.rejects(saveAnnualPremiumPlan(db.pool,{...scope,
   requestId:"silently-rename",expectedRevision:2,year:1,
   events:suggested.map((e,i)=>i===0?{...e,name:"The Lottery"}:e)}),
   /cannot be cancelled, renamed or moved/);
  // Explicit owner consent changes the draft and annual edition together.
  const renamed=await renameBookedPremiumEdition(db.pool,{...scope,
   requestId:"rename-booked",expectedRevision:2,draftId,
   year:1,week:12,name:"The Lottery"});
  assert.equal(renamed.status,"APPLIED");
  assert.equal((await renameBookedPremiumEdition(db.pool,{...scope,
   requestId:"rename-booked",expectedRevision:2,draftId,
   year:1,week:12,name:"The Lottery"})).status,"REPLAYED");
  const afterRename=await readPromotionCalendar(db.pool,scope);
  assert.equal(afterRename.premiumEditions[0]?.showName,"The Lottery");
  assert.equal(afterRename.annual?.years[0]?.events[0]?.name,"The Lottery");
  assert.equal((await readSixWeekPlanner(db.pool,scope))
   .weeks[0]?.shows[0]?.showName,"The Lottery");
  await assert.rejects(saveAnnualPremiumPlan(db.pool,{...scope,
   requestId:"move-booked",expectedRevision:3,year:1,
   events:suggested.filter(x=>x.week!==12)}),/cannot be cancelled|weeks between/);
  await assert.rejects(archivePromotionSeries(db.pool,{...scope,
   requestId:"archive-booked",expectedRevision:3,
   seriesId:suggested[0]!.seriesId}),/confirmed annual PPV plan/);
  const future=await saveAnnualPremiumPlan(db.pool,{...scope,
   requestId:"year-two",expectedRevision:3,year:2,
   events:before.annual!.years[1]!.suggested});
  assert.equal(future.status,"APPLIED");
  // Submitted bookings are immutable even if someone attempts an explicit
  // rename with the latest valid World revision.
  await withWorldTransaction(db.pool,tx=>tx.query(
   "UPDATE ppw_booking_drafts SET status='SUBMITTED' "+
   "WHERE world_id=$1 AND draft_id=$2",[worldId,draftId]));
  await assert.rejects(renameBookedPremiumEdition(db.pool,{...scope,
   requestId:"submitted-rename",expectedRevision:4,draftId,
   year:1,week:12,name:"Another Name"}),/cannot be renamed/);
  assert.equal((await readSixWeekPlanner(db.pool,scope))
   .weeks[0]?.shows[0]?.showName,"The Lottery");
  const count=await withWorldTransaction(db.pool,tx=>tx.query<{year:number;size:number}>(`
   SELECT year,jsonb_array_length(events) AS size FROM ppw_annual_premium_plans
   WHERE world_id=$1 AND promotion_id=$2 ORDER BY year`,[worldId,promotionId]));
  assert.deepEqual(count,[{year:1,size:2},{year:2,size:0}],
   "Only two compact year rows, never 104 generated show rows");
  // Existing live Worlds may have NO annual plan in their protected current
  // year. Their booked draft must still be editable explicitly and must
  // remain correctly named on Calendar even if the legacy series differs.
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query("DELETE FROM ppw_annual_premium_plans "+
    "WHERE world_id=$1 AND promotion_id=$2 AND year=1",
    [worldId,promotionId]);
   await tx.query("UPDATE ppw_worlds SET premium_plan_start_year=2 "+
    "WHERE world_id=$1",[worldId]);
   await tx.query("UPDATE ppw_booking_drafts SET status='DRAFT' "+
    "WHERE world_id=$1 AND draft_id=$2",[worldId,draftId]);
  });
  const legacy=await renameBookedPremiumEdition(db.pool,{...scope,
   requestId:"legacy-name",expectedRevision:4,draftId,
   year:1,week:12,name:"Legacy Lottery"});
  assert.equal(legacy.status,"APPLIED");
  const legacyCalendar=await readPromotionCalendar(db.pool,scope);
  assert.equal(legacyCalendar.annual?.years[0]?.confirmed,false);
  assert.equal(legacyCalendar.premiumEditions[0]?.showName,"Legacy Lottery");
  assert.equal((await readSixWeekPlanner(db.pool,scope))
   .weeks[0]?.shows[0]?.showName,"Legacy Lottery");
  const oldAnnual=await withWorldTransaction(db.pool,tx=>tx.query(
   "SELECT year FROM ppw_annual_premium_plans "+
   "WHERE world_id=$1 AND promotion_id=$2 ORDER BY year",[worldId,promotionId]));
  assert.deepEqual(oldAnnual,[{year:2}],
   "A grandfathered year's renamed draft must not create an annual plan");
 }finally{
  await withWorldTransaction(db.pool,async tx=>{
   for(const table of ["ppw_annual_premium_plans","ppw_booking_drafts",
    "ppw_command_receipts","ppw_show_series","ppw_promotion_controls",
    "ppw_memberships","ppw_venues","ppw_promotion_market_states",
    "ppw_promotions","ppw_markets"])
    await tx.query("DELETE FROM "+table+" WHERE world_id=$1",[worldId]);
   await tx.query("DELETE FROM ppw_players WHERE player_id=ANY($1::text[])",[[playerId,other]]);
   await tx.query("DELETE FROM ppw_worlds WHERE world_id=$1",[worldId]);
  }).finally(()=>db.close());
 }
});
