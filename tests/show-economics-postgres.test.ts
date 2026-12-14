import {previewEventFinances} from "../src/domain/event-financial-preview.js";
import {distributorNetPpvRevenue,PPV_TIER_BASE_BUYS,projectShowAudience} from "../src/domain/show-audience.js";
import assert from "node:assert/strict";
import test from "node:test";
import {randomUUID} from "node:crypto";
import {postgresPool} from "../src/db/postgres.js";
import {withWorldTransaction,type TransactionPool} from "../src/db/transaction.js";
import {MeasuredQuerySession} from "../src/db/query-meter.js";
import {createWorld,addPromotion} from "../src/db/world-operations.js";
import {recordCompletedShow,recordCompletedShowInTransaction} from "../src/db/completed-show-results.js";
import {joinWorld} from "../src/db/membership-operations.js";
import {submitPromotionClaim} from "../src/db/promotion-commands.js";
import {readBusinessWorkspace} from "../src/db/business-workspace.js";
import type {CompletedShowReceipt} from "../src/domain/completed-show-receipt.js";
import {settleCompletedShowEconomics} from "../src/db/show-economics.js";
import {settleWeeklyPromotionHealth} from "../src/db/weekly-finance-health.js";
import {settleRecurringWorldFinances} from "../src/db/weekly-recurring-finances.js";
import {merchandiseSale} from "../src/domain/merchandise.js";
import {settleWeekLocalMarkets} from "../src/db/market-response.js";
import {balancedMarketAfterEvent} from "../src/domain/legacy-market-drift.js";
import {originalShowSettlement,originalExpectedDemand,originalCompetitionFactor,
 originalAiTicketStrategy,originalTicketYield,ticketStrategies,type EventType,type ShowTier} from "../src/domain/legacy-show-economics.js";
const url=process.env.PPW_NEON_TEST_URL;

for(const [eventType,legacy] of [["REGULAR",false],["MAJOR",false],["MAJOR",true]] as const)test(
 "PostgreSQL: "+(legacy?"frozen ":"")+eventType+" gate and distribution settle atomically without charging appearance fees twice",{
 skip:!url?"No disposable PostgreSQL":false,
},async()=>{
 const id=randomUUID(),world="event-"+id,db=postgresPool(url!,3),
  show="show-a",rival="show-b",promoter="promotion-a",opponent="promotion-b";
 const eventReceipt:CompletedShowReceipt={worldId:world,promotionId:promoter,showId:show,year:1,week:1,
  resolutionId:"score-"+id,crowdResponse:78,
  matches:[{matchId:"match",position:0,crowdResponse:78,
   actualFinish:"CLEAN_PIN",actualWinnerSide:"A"}],segments:[]};
 const read=<T extends Record<string,unknown>>(sql:string,params:unknown[]=[]) =>
  withWorldTransaction(db.pool,tx=>tx.query<T>(sql,params));
 try{
  await withWorldTransaction(db.pool,async tx=>{
   await createWorld(tx,{id:world,name:"Event Economy",seed:42,rulesetVersion:"test"});
   await tx.query("UPDATE ppw_worlds SET show_economics_enabled=true WHERE world_id=$1",[world]);
   await tx.query(`INSERT INTO ppw_markets(world_id,market_id,name,audience_potential,
     wrestling_interest,spending_index)
     VALUES($1,'metro','Metro',85,70,100)`,[world]);
   for(const [p,reach] of [[promoter,65],[opponent,90]] as const){
    await addPromotion(tx,world,{id:p,name:p,tier:"LOCAL"});
    await tx.query(`UPDATE ppw_promotions SET cash=10000,media_reach=$3,home_market_id='metro',
     financial_distress='HEALTHY',weekly_media_income=0,
     weekly_sponsor_income=0,weekly_fixed_overhead=0
     WHERE world_id=$1 AND promotion_id=$2`,[world,p,reach]);
    await tx.query(`INSERT INTO ppw_promotion_market_states(world_id,promotion_id,market_id,
     awareness,live_strength,loyalty) VALUES($1,$2,'metro',70,60,55)`,[world,p]);
   }
  });
  const owner="finance-owner-"+id;
  await joinWorld(db.pool,{worldId:world,playerId:owner,
   requestId:"join-finance-"+id,expectedRevision:0});
  await submitPromotionClaim(db.pool,{worldId:world,playerId:owner,promotionId:promoter,
   requestId:"claim-finance-"+id,expectedRevision:1});
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query(`INSERT INTO ppw_venues(world_id,venue_id,name,market_id,
    capacity,weekly_hire_cost,status) VALUES($1,'arena','Arena','metro',1000,10000,'ACTIVE')`,[world]);
   await tx.query(`INSERT INTO ppw_booking_drafts(world_id,draft_id,promotion_id,year,week,
    status,show_day,venue_id,market_id,event_type,ticket_strategy,booking_class)
    VALUES($1,$2,$3,1,1,'SUBMITTED',2,'arena','metro',$6,'STANDARD',$7),
          ($1,$4,$5,1,1,'SUBMITTED',3,'arena','metro','REGULAR','PREMIUM','REGULAR')`,
    [world,show,promoter,rival,opponent,eventType,eventType==="MAJOR"?"PREMIUM":"REGULAR"]);
   await tx.query(`INSERT INTO ppw_people(world_id,person_id,name,recognition,popularity,
     presentation) VALUES($1,'a','A',70,80,85),($1,'b','B',60,75,80)`,[world]);
   await tx.query(`INSERT INTO ppw_contracts(world_id,contract_id,person_id,promotion_id,family,status,expires_week_index)
    VALUES($1,'c-a','a',$2,'EXCLUSIVE','SIGNED',10),($1,'c-b','b',$3,'EXCLUSIVE','SIGNED',10)`,[world,promoter,opponent]);
   await tx.query(`INSERT INTO ppw_card_slots(world_id,draft_id,slot_id,position,kind,payload)
    VALUES($1,$2,'match',0,'MATCH',$3::jsonb)`,
    [world,show,JSON.stringify({matchType:"SINGLES",participants:[
      {personId:"a",contractId:"c-a"},{personId:"b",contractId:"c-b"}],
     scriptedWinner:"a",plannedFinish:"CLEAN_PIN"})]);
   await tx.query(`INSERT INTO ppw_show_resolutions(world_id,show_id,promotion_id,
    resolved_week_index,command_request_id,performers_count,dates_charged)
    VALUES($1,$2,$3,0,'resolve-fixture',2,2)`,[world,show,promoter]);
   const market={audiencePotential:85,wrestlingInterest:70,spendingIndex:100};
   const local={awareness:70,liveStrength:60,loyalty:55};
   const people=[{recognition:70,popularity:80,presentation:85},
    {recognition:60,popularity:75,presentation:80}];
   const expectedDemand=originalExpectedDemand({promotionId:promoter,marketId:"metro",
    day:2,eventType,ticketStrategy:"STANDARD",mediaReach:65,
    market,local,people});
   await tx.query(`UPDATE ppw_booking_drafts
    SET booking_expected_demand=$3,booking_ticket_yield=$4,
    booking_snapshot_fingerprint=repeat('a',64)
    WHERE world_id=$1 AND draft_id=$2`,
    [world,show,expectedDemand,originalTicketYield("STANDARD",100)]);
   if(legacy)await tx.query("UPDATE ppw_booking_drafts SET current_broadcast_valuation=false WHERE world_id=$1",[world]);
   await tx.query(`UPDATE ppw_promotions SET cash=8000
     WHERE world_id=$1 AND promotion_id=$2`,[world,promoter]);
   await tx.query(`INSERT INTO ppw_ledger_events(world_id,year,week,event_type,payload)
    VALUES($1,1,1,'CONTRACT_APPEARANCE_FEES',
      jsonb_build_object('promotionId',$2::text,'showId',$3::text,'amount',2000))`,
    [world,promoter,show]);
   await tx.query("UPDATE ppw_worlds SET phase='RESOLVING' WHERE world_id=$1",[world]);
  });
  assert.equal(await recordCompletedShow(db.pool,eventReceipt),"RECORDED");
  const meter=new MeasuredQuerySession("original-show-economy");
  const measured:TransactionPool={async connect(){
   const client=await db.pool.connect();
   return {release(){client.release();},
    async query<T extends Record<string,unknown>>(sql:string,params:readonly unknown[]){
     return meter.execute(()=>client.query<T>(sql,params));
    }};
  }};
  const result=await withWorldTransaction(measured,tx=>settleCompletedShowEconomics(tx,{
   worldId:world,promotionId:promoter,showId:show,year:1,week:1,
   averageMatchRating:3.5,merchandiseAppearances:new Map([["a",.7],["b",1]])}));
  const sample=meter.assertBudget({maxQueries:9,maxResultBytes:12000});
  assert.equal(sample.queryCount,9);
  console.log("PPW original show economy PostgreSQL budget:",JSON.stringify(sample));
  const local={awareness:70,liveStrength:60,loyalty:55};
  const market={audiencePotential:85,wrestlingInterest:70,spendingIndex:100};
  const people=[{recognition:70,popularity:80,presentation:85},
   {recognition:60,popularity:75,presentation:80}];
  const expected=originalExpectedDemand({promotionId:promoter,marketId:"metro",day:2,
   eventType,ticketStrategy:"STANDARD",mediaReach:65,market,local,people});
  const factor=originalCompetitionFactor({showId:show,promotionId:promoter,
   marketId:"metro",day:2,mediaReach:65,local},[
    {showId:show,promotionId:promoter,marketId:"metro",day:2,mediaReach:65,local},
    {showId:rival,promotionId:opponent,marketId:"metro",day:3,mediaReach:90,local}]);
  const pure=originalShowSettlement({seed:42,showId:show,expectedDemand:expected,
   competitionFactor:factor,capacity:1000,ticketYield:originalTicketYield("STANDARD",100),
   venueCost:10000,tier:"LOCAL",eventType,participants:2,
   away:false,appearanceFees:2000});
  const modeled=projectShowAudience({tier:"LOCAL",eventType,mediaReach:65,
   ...local,wrestlingInterest:70,expectedDemand:expected,averageMatchRating:3.5});
  const ppv=distributorNetPpvRevenue("LOCAL",modeled.ppvBuys,legacy);
  const sale=merchandiseSale(pure.attendance,65,[{personId:"a",overness:66.5,recognition:70,
   gimmickReception:50,momentum:50,recentFollowing:0,spotlight:.7}],"LIVE");
  assert.ok(sale.gross>sale.cost&&sale.cost>0);
  assert.deepEqual(result,{...pure,netResult:pure.netResult+ppv+sale.gross-sale.cost,
   incrementalCash:pure.incrementalCash+ppv+sale.gross-sale.cost,totalCost:pure.totalCost+sale.cost,
   merchandiseGross:sale.gross,merchandiseCost:sale.cost,
   ...(eventType==="MAJOR"?{ppvRevenue:ppv}:{})});
  if(eventType==="MAJOR")assert.ok(ppv>0);
  assert.equal(result.totalCost-sale.cost,eventType==="MAJOR"?33000:24000);
  assert.equal(result.incrementalCash,result.netResult+2000);
  const after=await read<{cash:string;receipt_count:number;ledger_count:number;
   recorded_net:string;recorded_attendance:number}>(`
   SELECT p.cash,
    (SELECT count(*)::integer FROM ppw_show_economics WHERE world_id=$1) AS receipt_count,
    (SELECT count(*)::integer FROM ppw_ledger_events WHERE world_id=$1
       AND event_type='SHOW_EVENT_ECONOMICS') AS ledger_count,
    e.net_result AS recorded_net,e.attendance AS recorded_attendance
   FROM ppw_promotions p JOIN ppw_show_economics e ON e.world_id=p.world_id
    AND e.promotion_id=p.promotion_id
   WHERE p.world_id=$1 AND p.promotion_id=$2`,[world,promoter]);
  assert.equal(after[0]!.receipt_count,1);
  assert.equal(after[0]!.ledger_count,1);
  assert.equal(Number(after[0]!.cash),8000+result.incrementalCash);
  assert.equal(Number(after[0]!.recorded_net),result.netResult);
  assert.equal(after[0]!.recorded_attendance,result.attendance);
  const [posted]=await read<{payload:{merchandiseSellers:typeof sale.sellers;merchandiseGross:number;merchandiseCost:number}}>(`
   SELECT payload FROM ppw_ledger_events WHERE world_id=$1 AND event_type='SHOW_EVENT_ECONOMICS'`,[world]);
  assert.deepEqual(posted!.payload.merchandiseSellers,sale.sellers,"Guest rights do not imply merchandise attribution");
  assert.equal(posted!.payload.merchandiseGross,sale.gross);
  assert.equal(posted!.payload.merchandiseCost,sale.cost);
  await assert.rejects(
   withWorldTransaction(db.pool,tx=>settleCompletedShowEconomics(tx,{
    worldId:world,promotionId:promoter,showId:show,year:1,week:1,
    averageMatchRating:3.5})),/duplicate key/);
  const again=await read<{cash:string;entries:number}>(`
   SELECT p.cash,(SELECT count(*)::integer FROM ppw_ledger_events
    WHERE world_id=$1 AND event_type='SHOW_EVENT_ECONOMICS') AS entries
   FROM ppw_promotions p WHERE world_id=$1 AND promotion_id=$2`,[world,promoter]);
  assert.equal(Number(again[0]!.cash),Number(after[0]!.cash));
  assert.equal(again[0]!.entries,1);
  // Wages/appearance fees are part of WEEK P&L even though they were
  // already debited before event settlement. No double-counting.
  const health=await withWorldTransaction(db.pool,tx=>
   settleWeeklyPromotionHealth(tx,world,1,1));
  assert.equal(health.evaluated,2);
  const pAndL=await read<{last_weekly_net:string;cash:string}>(`
   SELECT last_weekly_net,cash FROM ppw_promotions
    WHERE world_id=$1 AND promotion_id=$2`,[world,promoter]);
  assert.equal(Number(pAndL[0]!.last_weekly_net),result.incrementalCash-2000);
  assert.equal(Number(pAndL[0]!.cash),8000+result.incrementalCash);
  const drift=await withWorldTransaction(db.pool,tx=>settleWeekLocalMarkets(tx,world,1,1));
  assert.deepEqual(drift,{affected:1});
  const state=await read<{awareness:number;live_strength:number;loyalty:number}>(`
   SELECT awareness,live_strength,loyalty FROM ppw_promotion_market_states
   WHERE world_id=$1 AND promotion_id=$2 AND market_id='metro'`,[world,promoter]);
  const expectedMarket=balancedMarketAfterEvent({awareness:70,liveStrength:60,loyalty:55},{
   eventType,isHomeMarket:true,expectedDemand:result.expectedDemand,
   attendance:result.attendance,capacity:1000,averageMatchRating:3.5,crowdResponse:78});
  assert.deepEqual(state[0],{awareness:expectedMarket.awareness,
   live_strength:expectedMarket.liveStrength,loyalty:expectedMarket.loyalty});
  const desk=await readBusinessWorkspace(db.pool,{worldId:world,
   promotionId:promoter,playerId:owner});
  assert.equal(desk.shows.length,1);
  assert.equal(desk.shows[0]!.showId,show);
  assert.equal(desk.shows[0]!.gateRevenue,result.gateRevenue);
  assert.equal(desk.shows[0]!.ppvRevenue,eventType==="MAJOR"?ppv:undefined);
  assert.equal(desk.shows[0]!.merchandiseGross,sale.gross);
  assert.equal(desk.shows[0]!.merchandiseCost,sale.cost);
  assert.deepEqual(desk.merchandise,{gross:sale.gross,cost:sale.cost,net:sale.gross-sale.cost,
   sellers:sale.sellers.map(s=>({...s,name:"A"}))});
  assert.equal(desk.shows[0]!.netResult,result.netResult);
  assert.equal(desk.shows[0]!.incrementalCash,result.incrementalCash);
  assert.equal(desk.lastWeeklyNet,result.incrementalCash-2000);
  assert.equal(desk.territories[0]!.awareness,expectedMarket.awareness);
  await withWorldTransaction(db.pool,tx=>tx.query(
   "UPDATE ppw_worlds SET phase='OPEN' WHERE world_id=$1",[world]));
  await assert.rejects(withWorldTransaction(db.pool,tx=>settleCompletedShowEconomics(tx,{
   worldId:world,promotionId:promoter,showId:show,year:1,week:1,
   averageMatchRating:3.5})),/requires a submitted show/);
  const [beforeRemote]=await read<{cash:string}>("SELECT cash FROM ppw_promotions WHERE world_id=$1 AND promotion_id=$2",[world,promoter]);
  await withWorldTransaction(db.pool,tx=>settleRecurringWorldFinances(tx,world,1,2));
  const [remote]=await read<{cash:string;gross:number;cost:number;net:number;sales:{personId:string;amount:number}[];shows:number}>(`
   SELECT p.cash,(entry.payload->>'merchandiseGross')::int AS gross,(entry.payload->>'merchandiseCost')::int AS cost,
    (entry.payload->>'net')::int AS net,entry.payload->'merchandiseSellers' AS sales,
    (SELECT count(*)::int FROM ppw_show_economics WHERE world_id=$1) AS shows
   FROM ppw_promotions p JOIN ppw_ledger_events entry ON entry.world_id=p.world_id
    AND entry.payload->>'promotionId'=p.promotion_id
   WHERE p.world_id=$1 AND p.promotion_id=$2 AND entry.year=1 AND entry.week=2
    AND entry.event_type='PROMOTION_RECURRING_FINANCES'`,[world,promoter]);
  assert.equal(remote!.shows,1,"The dark week keeps its remote receipts without a fictitious event");
  assert.ok(remote!.gross>remote!.cost&&remote!.gross<sale.gross);
  assert.equal(remote!.net,remote!.gross-remote!.cost);
  assert.equal(Number(remote!.cash)-Number(beforeRemote!.cash),remote!.net);
  assert.deepEqual(remote!.sales.map(s=>s.personId),["a"]);
  await withWorldTransaction(db.pool,tx=>settleRecurringWorldFinances(tx,world,1,6));
  const [decayed]=await read<{gross:string|null}>(`
   SELECT payload->>'merchandiseGross' AS gross FROM ppw_ledger_events WHERE world_id=$1 AND year=1
    AND week=6 AND event_type='PROMOTION_RECURRING_FINANCES' AND payload->>'promotionId'=$2`,[world,promoter]);
  assert.equal(decayed!.gross,null,"An old live show cannot support ongoing remote sales indefinitely");
 }finally{
  await withWorldTransaction(db.pool,async tx=>{
   for(const table of ["ppw_command_receipts","ppw_promotion_controls","ppw_memberships","ppw_ledger_events","ppw_show_economics","ppw_completed_show_matches",
    "ppw_completed_shows","ppw_show_resolutions","ppw_card_slots","ppw_booking_drafts",
    "ppw_contracts","ppw_people","ppw_venues","ppw_promotion_market_states","ppw_promotions","ppw_markets"])
    await tx.query(`DELETE FROM ${table} WHERE world_id=$1`,[world]);
   await tx.query("DELETE FROM ppw_players WHERE player_id=$1",["finance-owner-"+id]);
   await tx.query("DELETE FROM ppw_worlds WHERE world_id=$1",[world]);
  }).finally(()=>db.close());
 }
});

test("matched booking and payroll choices put all five promotion tiers on different cash paths",{
 skip:!url?"No disposable PostgreSQL":false,
},async t=>{
 const db=postgresPool(url!,2);
 const promotion="company",seed=427,quarter=13;
 const scenarios=["competent","wages","venue","weakPPV","poor"] as const;
 const profiles=[
  {tier:"LOCAL",reach:18,market:[27,60,86],audience:[28,26,40],
   venue:[1500,11000],oversize:[12000,95000],regularGap:3,ppvWeeks:[10],
   media:9000,sponsor:4000,overhead:12000,guarantees:5000,excess:11000,start:140000},
  {tier:"INDEPENDENT",reach:32,market:[43,65,92],audience:[40,40,52],
   venue:[3400,24500],oversize:[14500,125000],regularGap:2,ppvWeeks:[11],
   media:50000,sponsor:15000,overhead:50000,guarantees:23000,excess:55000,start:450000},
  {tier:"RISING",reach:53,market:[53,70,96],audience:[47,52,60],
   venue:[4700,35000],oversize:[16500,140000],regularGap:2,ppvWeeks:[5,13],
   media:174000,sponsor:52000,overhead:170000,guarantees:90000,excess:165000,start:820000},
  {tier:"NATIONAL",reach:74,market:[62,75,100],audience:[61,60,65],
   venue:[5500,44500],oversize:[18400,156000],regularGap:1,ppvWeeks:[3,8,13],
   media:540000,sponsor:145000,overhead:385000,guarantees:313000,excess:440000,start:1550000},
  {tier:"GLOBAL",reach:89,market:[72,80,104],audience:[72,68,74],
   venue:[8000,63000],oversize:[18600,157000],regularGap:1,ppvWeeks:[4,8,12],
   media:1740000,sponsor:380000,overhead:710000,guarantees:1450000,excess:1700000,start:3600000}
 ] satisfies {tier:ShowTier;reach:number;market:[number,number,number];audience:[number,number,number];
  venue:[number,number];oversize:[number,number];regularGap:number;ppvWeeks:number[];
  media:number;sponsor:number;overhead:number;guarantees:number;excess:number;start:number}[];
 const people=[{recognition:65,popularity:63,presentation:70},{recognition:72,popularity:70,presentation:65}];
 try{
  for(const p of profiles){
   const results=[];
   const baseBuys=PPV_TIER_BASE_BUYS[p.tier];
   const single=distributorNetPpvRevenue(p.tier,baseBuys);
   const double=distributorNetPpvRevenue(p.tier,baseBuys*2);
   assert.ok(distributorNetPpvRevenue(p.tier,0)===0&&double>single&&double<single*2);
   for(const scenario of scenarios){
    const world="decision-budget-"+randomUUID(),poor=scenario==="poor";
    const [capacity,hire]=poor||scenario==="venue"?p.oversize:p.venue;
    const wages=poor||scenario==="wages"?p.excess:p.guarantees;
    const weak=poor||scenario==="weakPPV";
    const [audiencePotential,wrestlingInterest,spendingIndex]=p.market;
    const [awareness,liveStrength,loyalty]=p.audience;
    const market={audiencePotential,wrestlingInterest,spendingIndex};
    const local={awareness,liveStrength,loyalty};
    // The same seed and show IDs couple attendance randomness across choices.
    // Keep market and talent fixed to isolate each decision's accounting.
    // Roll back each disposable scenario after observing the certified result.
    const tx=await db.pool.connect();
    try{
     await tx.query("BEGIN",[]);
     await createWorld(tx,{id:world,name:"Quarterly decision rehearsal",seed,rulesetVersion:"test"});
     await addPromotion(tx,world,{id:promotion,name:"Home Wrestling",tier:p.tier});
     await tx.query("UPDATE ppw_worlds SET phase='RESOLVING',show_economics_enabled=true WHERE world_id=$1",[world]);
     await tx.query(`INSERT INTO ppw_markets(world_id,market_id,name,audience_potential,wrestling_interest,spending_index)
      VALUES($1,'home','Home',$2,$3,$4)`,[world,...p.market]);
     await tx.query(`INSERT INTO ppw_promotion_market_states(world_id,promotion_id,market_id,awareness,live_strength,loyalty)
      VALUES($1,$2,'home',$3,$4,$5)`,[world,promotion,...p.audience]);
     await tx.query(`UPDATE ppw_promotions SET cash=$3,media_reach=$4,home_market_id='home',
      weekly_media_income=$5,weekly_sponsor_income=$6,weekly_fixed_overhead=$7,financial_distress='HEALTHY'
      WHERE world_id=$1 AND promotion_id=$2`,[world,promotion,p.start,p.reach,p.media,p.sponsor,p.overhead]);
     await tx.query(`INSERT INTO ppw_venues(world_id,venue_id,name,market_id,capacity,weekly_hire_cost,status)
      VALUES($1,'hall','Hall','home',$2,$3,'ACTIVE')`,[world,capacity,hire]);
     await tx.query(`INSERT INTO ppw_people(world_id,person_id,name)
      SELECT $1,'worker-'||n,'Worker '||n FROM generate_series(1,10) n`,[world]);
     await tx.query(`INSERT INTO ppw_contracts(world_id,contract_id,person_id,promotion_id,family,status,
      expires_week_index,weekly_guarantee)
      SELECT $1,'deal-'||n,'worker-'||n,$2,'EXCLUSIVE','SIGNED',12,$3::bigint/10
      FROM generate_series(1,10) n`,[world,promotion,wages]);

     let eventCount=0, eventMargin=0, ppvReceipts=0, crisisWeeks=0, lowestCash=p.start;
     let premiumExample:{buys:number;net:number;cost:number;gate:number;distribution:number}|undefined;
     for(let week=1;week<=quarter;week++){
      await tx.query("UPDATE ppw_worlds SET week=$2 WHERE world_id=$1",[world,week]);
      const programme:EventType[]=[];
      if((week-1)%p.regularGap===0)programme.push("REGULAR");
      if(p.ppvWeeks.includes(week))programme.push("MAJOR");
      for(const eventType of programme){
       const premium=eventType==="MAJOR",showId=eventType+"-"+week,day=premium?6:2;
       // Use the same reasonable price across spending policies. Compare
       // prices in the practical venue before testing the cost of an upgrade.
       const base={tier:p.tier,capacity:p.venue[0],weeklyHireCost:p.venue[1],
        marketId:"home",market,local,away:false,eventType,mediaReach:p.reach,premium,
        commercialSupport:p.media+p.sponsor};
       const ticketStrategy=ticketStrategies.map(strategy=>({strategy,value:
        previewEventFinances({...base,ticketStrategy:strategy},{
         people,participants:2,appearanceFees:0,gateDemandFactor:.94,
        }).net})).sort((a,b)=>b.value-a.value)[0]!.strategy;
       const demand=originalExpectedDemand({promotionId:promotion,marketId:"home",day,eventType,
        ticketStrategy,mediaReach:p.reach,market,local,people});
       const yieldPerTicket=originalTicketYield(ticketStrategy,spendingIndex);
       await tx.query(`INSERT INTO ppw_booking_drafts(world_id,draft_id,promotion_id,year,week,status,show_day,
        venue_id,market_id,event_type,ticket_strategy,booking_class,booking_expected_demand,booking_ticket_yield,booking_snapshot_fingerprint)
        VALUES($1,$2,$3,1,$4,'SUBMITTED',$5,'hall','home',$6,$7,$8,$9,$10,repeat('a',64))`,
       [world,showId,promotion,week,day,eventType,ticketStrategy,premium?"PREMIUM":"REGULAR",demand,yieldPerTicket]);
       await tx.query(`INSERT INTO ppw_card_slots(world_id,draft_id,slot_id,position,kind,payload)
        VALUES($1,$2,'main',0,'MATCH',$3::jsonb)`,[world,showId,JSON.stringify({
        participants:[1,2].map(n=>({personId:"worker-"+n,contractId:"deal-"+n})),
        matchType:"SINGLES",scriptedWinner:"worker-1",plannedFinish:"CLEAN_PIN"
       })]);
       await tx.query(`INSERT INTO ppw_show_resolutions(world_id,show_id,promotion_id,resolved_week_index,
        command_request_id,performers_count,dates_charged) VALUES($1,$2,$3,$4,$2,2,0)`,[world,showId,promotion,week-1]);
       const crowd=premium?(weak?49:84):72;
       assert.equal(await recordCompletedShowInTransaction(tx,{worldId:world,promotionId:promotion,
        showId,year:1,week,resolutionId:showId,crowdResponse:crowd,segments:[],
        matches:[{matchId:"main",position:0,crowdResponse:crowd,actualFinish:"CLEAN_PIN",actualWinnerSide:"A"}]}),"RECORDED");
       const quote=await settleCompletedShowEconomics(tx,{worldId:world,promotionId:promotion,
        showId,year:1,week,averageMatchRating:premium?(weak?2:4.5):3.65});
       assert.equal(quote.netResult,quote.gateRevenue+(quote.ppvRevenue??0)-quote.totalCost);
       eventMargin+=quote.netResult;
       eventCount++;
       if(premium){
        const [saved]=await tx.query<{ppv_buys:string}>(`
         SELECT ppv_buys::text FROM ppw_show_economics WHERE world_id=$1 AND show_id=$2`,[world,showId]);
        ppvReceipts+=quote.ppvRevenue!;
        premiumExample??={buys:Number(saved?.ppv_buys),net:quote.netResult,
         cost:quote.totalCost,gate:quote.gateRevenue,distribution:quote.ppvRevenue!};
       }
      }
      await settleRecurringWorldFinances(tx,world,1,week);
      await settleWeeklyPromotionHealth(tx,world,1,week);
      const [health]=await tx.query<{cash:string;financial_distress:string}>(`
       SELECT cash::text,financial_distress FROM ppw_promotions WHERE world_id=$1 AND promotion_id=$2`,[world,promotion]);
      if(health!.financial_distress==="CRISIS")crisisWeeks++;
      const cash=Number(health!.cash);
      lowestCash=Math.min(lowestCash,cash);
      if(week===quarter){
       assert.equal(cash,p.start+eventMargin+quarter*(p.media+p.sponsor-p.overhead-wages));
       results.push({scenario,cash,distress:health!.financial_distress,crisisWeeks,lowestCash,
        eventCount,ppvReceipts,premiumExample:premiumExample!});
      }
     }
    }finally{
     await tx.query("ROLLBACK",[]);
     tx.release();
    }
   }
   const [good,wages,venue,weak,bad]=results;
   assert.ok(good!.cash>p.start&&good!.crisisWeeks===0,JSON.stringify(good));
   assert.ok(wages!.cash<good!.cash&&venue!.cash<good!.cash);
   assert.ok(weak!.cash<good!.cash&&weak!.ppvReceipts<good!.ppvReceipts);
   assert.ok(good!.premiumExample.distribution>0&&good!.premiumExample.distribution<good!.premiumExample.cost);
   assert.equal(bad!.distress,"CRISIS");
   assert.ok(bad!.cash<0&&bad!.crisisWeeks>=2);
   t.diagnostic(JSON.stringify({tier:p.tier,initialCash:p.start,weeklyWages:[p.guarantees,p.excess],results}));
  }
 }finally{await db.close();}
});
