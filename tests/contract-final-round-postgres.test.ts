import assert from "node:assert/strict";
import test from "node:test";
import {randomUUID} from "node:crypto";
import {postgresPool} from "../src/db/postgres.js";
import {withWorldTransaction} from "../src/db/transaction.js";
import {createWorld,addPromotion} from "../src/db/world-operations.js";
import {joinWorld} from "../src/db/membership-operations.js";
import {submitPromotionClaim} from "../src/db/promotion-commands.js";
import {submitManualContractOffer,withdrawManualContractOffer} from "../src/db/manual-contract-offers.js";
import {readContractDesk} from "../src/db/contract-desk-workspace.js";
import {settlePendingWorldContracts} from "../src/db/world-contract-desk-resolution.js";
import type {OfferTerms} from "../src/domain/contract-economics.js";

const url=process.env.PPW_NEON_TEST_URL;
for(const reverse of [false,true]){
 test("A sealed final round resolves once after both owners can answer ("+
  (reverse?"reverse order":"forward order")+")",{skip:!url},async()=>{
  const world="final-round-"+randomUUID();
  const players=["promoter-a-"+world,"promoter-b-"+world];
  const promotions=["a","b"];
  const sharedTerms:OfferTerms={family:"EXCLUSIVE",termWeeks:13,dateEntitlement:13,
   roleExpectation:"MAIN_EVENT",creativeControl:"NONE",startWeekIndex:0,
   weeklyGuarantee:6500,appearanceFee:0,signingBonus:0};
  const db=postgresPool(url!,3);
  const setClock=(week:number,phase:"OPEN"|"RESOLVING")=>withWorldTransaction(db.pool,
   tx=>tx.query("UPDATE ppw_worlds SET week=$2,phase=$3,next_lock_at=clock_timestamp()+interval '1 minute' WHERE world_id=$1",
    [world,week,phase]));
  try{
   await withWorldTransaction(db.pool,async tx=>{
    await createWorld(tx,{id:world,name:"Sealed final round",seed:12,rulesetVersion:"test"});
    for(const id of promotions)await addPromotion(tx,world,{id,name:id,tier:"NATIONAL"});
    await tx.query("UPDATE ppw_promotions SET cash=200000,media_reach=80 WHERE world_id=$1",[world]);
    await tx.query(`INSERT INTO ppw_people(world_id,person_id,name,status,recognition,popularity,
     in_ring_quality,match_craft,presentation,stamina,fatigue,career_stage,morale,contract_priorities)
     VALUES($1,'star','Signed wrestling fixture','ACTIVE',80,80,80,80,80,90,0,'PRIME',70,
      '{"money":65,"role":20,"prestige":5,"schedule":5,"loyalty":0,"exposure":5}')`,[world]);
   });
   for(const i of [0,1]){
    await joinWorld(db.pool,{worldId:world,playerId:players[i]!,requestId:"join-"+i,expectedRevision:i*2});
    await submitPromotionClaim(db.pool,{worldId:world,playerId:players[i]!,promotionId:promotions[i]!,
     requestId:"claim-"+i,expectedRevision:i*2+1});
   }
   await setClock(1,"OPEN");
   for(const [position,i] of (reverse?[1,0]:[0,1]).entries()){
    const result=await submitManualContractOffer(db.pool,{worldId:world,playerId:players[i]!,
     promotionId:promotions[i]!,personId:"star",requestId:"opening-"+i,expectedRevision:4+position,
     terms:sharedTerms});
    assert.equal(result.status,"APPLIED");
   }
   await setClock(1,"RESOLVING");
   const settle=(week:number)=>settlePendingWorldContracts(db.pool,{worldId:world,year:1,week,resolutionId:"signed-week-"+week});
   assert.equal((await settle(1)).accepted,0);
   assert.equal((await settle(1)).answered,0,"The final round does not block publication");
   await setClock(2,"OPEN");
   const readFirst=()=>readContractDesk(db.pool,world,players[0]!,promotions[0]!);
   const before=await readFirst();
   assert.deepEqual(before.offers.map(o=>[o.offer_id,o.final_week_index,o.final_terms_revised]),
    [["opening-0",1,false]]);
   assert.ok(!JSON.stringify(before).includes("opening-1"));
   const final={worldId:world,playerId:players[0]!,promotionId:promotions[0]!,personId:"star",
    requestId:"final-submit",expectedRevision:7,finalOfferId:"opening-0",
    terms:{...sharedTerms,startWeekIndex:1,weeklyGuarantee:10500,signingBonus:4200}};
   await assert.rejects(submitManualContractOffer(db.pool,{...final,finalOfferId:"opening-1"}),
    /unavailable or already revised/);
   assert.equal((await submitManualContractOffer(db.pool,final)).status,"APPLIED");
   assert.equal((await submitManualContractOffer(db.pool,final)).status,"REPLAYED");
   await assert.rejects(submitManualContractOffer(db.pool,{...final,requestId:"final-again",expectedRevision:8}),
    /unavailable or already revised/);
   const other=await readContractDesk(db.pool,world,players[1]!,promotions[1]!);
   assert.deepEqual(other.offers.map(o=>[o.offer_id,(o.terms as OfferTerms).weeklyGuarantee,o.final_terms_revised]),
    [["opening-1",6500,false]]);
   if(reverse)await withdrawManualContractOffer(db.pool,{worldId:world,playerId:players[1]!,
    promotionId:promotions[1]!,offerId:"opening-1",requestId:"withdraw",expectedRevision:8});
   await setClock(2,"RESOLVING");
   const outcome=await settle(2);
   assert.equal(outcome.accepted,1);
   assert.equal(outcome.rejected,reverse?0:1);
   assert.equal((await settle(2)).answered,0);
   const records=await withWorldTransaction(db.pool,tx=>tx.query(`
    SELECT c.promotion_id,c.start_week_index,c.expires_week_index,c.weekly_guarantee::text,p.cash::text
    FROM ppw_contracts c JOIN ppw_promotions p USING(world_id,promotion_id)
    WHERE c.world_id=$1`,[world]));
   assert.deepEqual(records,[{promotion_id:"a",start_week_index:2,expires_week_index:14,
    weekly_guarantee:"10500",cash:"195800"}]);
  }finally{
   await withWorldTransaction(db.pool,async tx=>{
    for(const table of ["ppw_ledger_events","ppw_contract_offers","ppw_command_receipts",
     "ppw_contracts","ppw_people","ppw_promotion_controls","ppw_memberships","ppw_promotions","ppw_worlds"])
     await tx.query(`DELETE FROM ${table} WHERE world_id=$1`,[world]);
    await tx.query("DELETE FROM ppw_players WHERE player_id=ANY($1::text[])",[players]);
   }).finally(()=>db.close());
  }
 });
}

for(const employerFirst of [false,true]){
 test("A prospective exclusive gives the incumbent a sealed reply without a veto ("+
  (employerFirst?"employer submits first":"challenger submits first")+")",{skip:!url},async()=>{
  const world="outside-approach-"+randomUUID(),db=postgresPool(url!,3);
  const manager=world+"-manager",challenger=world+"-challenger";
  const query=<T extends Record<string,unknown>>(sql:string,params:unknown[]=[world])=>
   withWorldTransaction(db.pool,tx=>tx.query<T>(sql,params));
  const clock=async()=>Number((await query<{revision:string}>(`SELECT revision FROM ppw_worlds WHERE world_id=$1`))[0]!.revision);
  const setClock=(week:number,phase:"OPEN"|"RESOLVING")=>query(
   "UPDATE ppw_worlds SET week=$2,phase=$3,next_lock_at=clock_timestamp()+interval '1 day' WHERE world_id=$1",[world,week,phase]);
  const settle=(week:number)=>settlePendingWorldContracts(db.pool,{worldId:world,year:1,week,resolutionId:"approach-"+week});
  const terms:OfferTerms={family:"EXCLUSIVE",termWeeks:13,dateEntitlement:13,
   roleExpectation:"MAIN_EVENT",creativeControl:"PROTECTED_FINISHES",startWeekIndex:13,
   weeklyGuarantee:15321,appearanceFee:0,signingBonus:0};
  try{
   await withWorldTransaction(db.pool,async tx=>{
    await createWorld(tx,{id:world,name:"Prospective exclusive",seed:12,rulesetVersion:"test"});
    for(const id of ["home","rival"])await addPromotion(tx,world,{id,name:id,tier:"NATIONAL"});
    await tx.query("UPDATE ppw_promotions SET cash=200000,media_reach=80 WHERE world_id=$1",[world]);
    await tx.query(`INSERT INTO ppw_people(world_id,person_id,name,status,recognition,popularity,
     in_ring_quality,match_craft,presentation,stamina,fatigue,career_stage,morale,contract_priorities)
     VALUES($1,'star','Riley Stone','ACTIVE',80,80,80,80,80,90,0,'PRIME',70,
      '{"money":65,"role":20,"prestige":5,"schedule":5,"loyalty":0,"exposure":5}')`,[world]);
    await tx.query(`INSERT INTO ppw_contracts(world_id,contract_id,person_id,promotion_id,family,status,
     start_week_index,expires_week_index,date_entitlement,weekly_guarantee,creative_control,role_expectation)
     VALUES($1,'original','star','home','EXCLUSIVE','SIGNED',0,12,13,7000,'FULL_APPROVAL','REGULAR')`,[world]);
   });
   for(const [index,[owner,promotion]] of [[manager,"home"],[challenger,"rival"]].entries()){
    await joinWorld(db.pool,{worldId:world,playerId:owner!,requestId:"join-"+index,expectedRevision:index*2});
    await submitPromotionClaim(db.pool,{worldId:world,playerId:owner!,promotionId:promotion!,
     requestId:"claim-"+index,expectedRevision:index*2+1});
   }
   const respond=async()=>submitManualContractOffer(db.pool,{worldId:world,playerId:manager,
    promotionId:"home",personId:"star",sourceContractId:"original",requestId:"incumbent-private",
    expectedRevision:await clock(),terms:{...terms,weeklyGuarantee:7900,creativeControl:"FULL_APPROVAL"}});
   const approach=async(startWeekIndex:number,requestId:string)=>submitManualContractOffer(db.pool,{
    worldId:world,playerId:challenger,promotionId:"rival",personId:"star",requestId,
    expectedRevision:await clock(),terms:{...terms,startWeekIndex}});
   await setClock(9,"OPEN");
   await assert.rejects(approach(13,"outside-window"),/eligible expiring exclusive/);
   await setClock(10,"OPEN");
   await assert.rejects(approach(12,"overlap"),/eligible expiring exclusive/);
   if(employerFirst)assert.equal((await respond()).status,"APPLIED");
   assert.equal((await approach(13,"challenger-private")).status,"APPLIED");
   await setClock(10,"RESOLVING");
   assert.equal((await settle(10)).accepted,0);
   assert.equal((await settle(10)).answered,0);
   await setClock(11,"OPEN");
   const home=await readContractDesk(db.pool,world,manager,"home");
   assert.equal(home.roster.find(c=>c.contractId==="original")?.rightToRespond,true);
   assert.doesNotMatch(JSON.stringify(home),/challenger-private|15321/);
   if(!employerFirst)assert.equal((await respond()).status,"APPLIED");
   const rival=await readContractDesk(db.pool,world,challenger,"rival");
   assert.doesNotMatch(JSON.stringify(rival),/incumbent-private|7900/);
   await setClock(11,"RESOLVING");
   assert.equal((await settle(11)).accepted,1);
   assert.equal((await settle(11)).answered,0);
   assert.deepEqual(await query(`SELECT promotion_id,start_week_index,expires_week_index,
    weekly_guarantee::text,creative_control FROM ppw_contracts WHERE world_id=$1 ORDER BY start_week_index`),[
    {promotion_id:"home",start_week_index:0,expires_week_index:12,weekly_guarantee:"7000",creative_control:"FULL_APPROVAL"},
    {promotion_id:"rival",start_week_index:13,expires_week_index:25,weekly_guarantee:"15321",creative_control:"PROTECTED_FINISHES"}
   ]);
  }finally{
   await withWorldTransaction(db.pool,async tx=>{
    for(const table of ["ppw_contract_renewal_proposals","ppw_ledger_events","ppw_contract_offers","ppw_command_receipts",
     "ppw_contracts","ppw_people","ppw_promotion_controls","ppw_memberships","ppw_promotions","ppw_worlds"])
     await tx.query(`DELETE FROM ${table} WHERE world_id=$1`,[world]);
    await tx.query("DELETE FROM ppw_players WHERE player_id=ANY($1::text[])",[[manager,challenger]]);
   }).finally(()=>db.close());
  }
 });
}

for(const scenario of ["ai-wins","delegation-retains","manual-retains","delegation-beats-human"] as const){
 test("The sealed response resolves a real recruiter and "+scenario,{skip:!url},async()=>{
  const {queueAiMarketBids}=await import("../src/db/ai-market-bids.js");
  const {proposeSameTermsRenewal}=await import("../src/db/contract-renewals.js");
  const {prepareDelegatedContractRenewals}=await import("../src/db/delegated-contract-renewals.js");
  const {readPlayerWorldOverview}=await import("../src/db/player-world-overview.js");
  const world="pc3-response-"+randomUUID(),owner=world+"-owner",rival=world+"-rival";
  const db=postgresPool(url!,3);
  const ownsRival=scenario==="delegation-beats-human";
  const initialWage=scenario.startsWith("delegation")?15_000:7_000;
  const query=<T extends Record<string,unknown>>(sql:string,params:unknown[]=[world])=>
   withWorldTransaction(db.pool,tx=>tx.query<T>(sql,params));
  const clock=async()=>Number((await query<{revision:string}>(
   "SELECT revision FROM ppw_worlds WHERE world_id=$1"))[0]!.revision);
  const setState=(week:number,phase:"OPEN"|"RESOLVING")=>query(
   "UPDATE ppw_worlds SET week=$2,phase=$3,next_lock_at=clock_timestamp()+interval '1 day' WHERE world_id=$1",
   [world,week,phase]);
  const settle=(week:number)=>settlePendingWorldContracts(db.pool,{worldId:world,year:1,week,resolutionId:"pc3-week-"+week});
  const terms:OfferTerms={family:"EXCLUSIVE",termWeeks:13,dateEntitlement:13,startWeekIndex:15,
   weeklyGuarantee:7200,appearanceFee:0,signingBonus:0,roleExpectation:"MAIN_EVENT",creativeControl:"NONE"};
  try{
   await withWorldTransaction(db.pool,async tx=>{
    await createWorld(tx,{id:world,name:"Sealed response fixture",seed:237,rulesetVersion:"test"});
    for(const id of ["home","recruiter","overextended"]){
     await addPromotion(tx,world,{id,name:id,tier:"NATIONAL"});
    }
    await tx.query(`UPDATE ppw_promotions SET cash=3500000,media_reach=80,management_mode='AI',
     last_weekly_net=CASE WHEN promotion_id='recruiter' THEN -20000 ELSE 20000 END,
     runway_weeks=CASE WHEN promotion_id='overextended' THEN 19 ELSE NULL END,
     ai_risk_tolerance=55,ai_match_quality_preference=55,ai_star_preference=85,
     financial_distress='HEALTHY',weekly_fixed_overhead=160000,weekly_sponsor_income=30000,
     weekly_media_income=CASE WHEN promotion_id='overextended' THEN 142000 ELSE 325000 END
     WHERE world_id=$1`,[world]);
    await tx.query(`INSERT INTO ppw_people(world_id,person_id,name,status,recognition,popularity,
     in_ring_quality,match_craft,presentation,stamina,fatigue,career_stage,morale,booking_division,contract_priorities)
     VALUES($1,'star','Riley Stone','ACTIVE',82,80,80,80,80,90,0,'PRIME',80,'MEN',
      '{"money":70,"role":18,"prestige":2,"schedule":3,"loyalty":0,"exposure":7}')`,[world]);
    await tx.query(`INSERT INTO ppw_contracts(world_id,contract_id,person_id,promotion_id,family,status,
     start_week_index,expires_week_index,date_entitlement,weekly_guarantee,creative_control,role_expectation)
     VALUES($1,'original','star','home','EXCLUSIVE','SIGNED',2,14,13,$2,'FULL_APPROVAL','MAIN_EVENT')`,[world,initialWage]);
    await tx.query(`INSERT INTO ppw_staff_employments(world_id,employment_id,staff_id,promotion_id,role,status,
     weekly_salary,start_week_index,expires_week_index,term_weeks)
     VALUES($1,'fixture-manager','scout-fixture','home','TALENT_MANAGER','ACTIVE',2100,0,51,52)`,[world]);
   });
   await joinWorld(db.pool,{worldId:world,playerId:owner,requestId:"join",expectedRevision:await clock()});
   await submitPromotionClaim(db.pool,{worldId:world,playerId:owner,promotionId:"home",requestId:"claim",expectedRevision:await clock()});
   if(ownsRival){
    await joinWorld(db.pool,{worldId:world,playerId:rival,requestId:"rival-join",expectedRevision:await clock()});
    await submitPromotionClaim(db.pool,{worldId:world,playerId:rival,promotionId:"recruiter",requestId:"rival-claim",expectedRevision:await clock()});
   }
   await setState(13,"OPEN");
   if(ownsRival){
    assert.equal((await submitManualContractOffer(db.pool,{worldId:world,playerId:rival,promotionId:"recruiter",
     personId:"star",requestId:"private-challenger",expectedRevision:await clock(),terms})).status,"APPLIED");
   }
   const scouting=()=>withWorldTransaction(db.pool,tx=>queueAiMarketBids(tx,world,11,"237"));
   assert.equal(await scouting(),ownsRival?0:1);
   assert.equal(await scouting(),0);
   const [bid]=await query<{promotion_id:string;start:number;wage:number;ai_bid:boolean}>(`
    SELECT promotion_id,(terms->>'startWeekIndex')::int AS start,(terms->>'weeklyGuarantee')::int AS wage,ai_bid
    FROM ppw_contract_offers WHERE world_id=$1 AND person_id='star'`);
   assert.equal(bid?.promotion_id,"recruiter");
   assert.equal(bid?.start,15);
   assert.equal(bid?.ai_bid,!ownsRival);
   assert.ok(bid!.wage>0&&bid!.wage<12_000);
   await setState(13,"RESOLVING");
   assert.equal((await settle(13)).accepted,0);
   await setState(14,"OPEN");
   const alerts=(await readPlayerWorldOverview(db.pool,world,owner))?.promotion?.attention.contractAlerts;
   assert.deepEqual(alerts?.find(alert=>alert.kind==="OUTSIDE_APPROACH"),{
    contractId:"original",personId:"star",name:"Riley Stone",kind:"OUTSIDE_APPROACH",weeksRemaining:2,
    responseWeek:13,waiting:false,nextTermStart:null
   });
   if(ownsRival){
    const other=await readPlayerWorldOverview(db.pool,world,rival);
    assert.ok(!other?.promotion?.attention.contractAlerts?.some(alert=>alert.kind==="OUTSIDE_APPROACH"));
   }
   const desk=await readContractDesk(db.pool,world,owner,"home");
   assert.equal(desk.roster[0]?.rightToRespond,true);
   assert.equal(desk.offers.length,0);
   const delegated=scenario!=="manual-retains";
   if(delegated){
    assert.equal((await proposeSameTermsRenewal(db.pool,{worldId:world,playerId:owner,promotionId:"home",
     contractId:"original",requestId:"staff-response",expectedRevision:await clock(),delegation:{
      strategy:"EXISTING_TERMS",maxWeeklyGuarantee:scenario==="ai-wins"?1000:15000,maxAppearanceFee:0
     }})).status,"APPLIED");
   }else{
    assert.equal((await submitManualContractOffer(db.pool,{worldId:world,playerId:owner,promotionId:"home",
     personId:"star",sourceContractId:"original",requestId:"owner-response",expectedRevision:await clock(),
     terms:{...terms,weeklyGuarantee:15000,creativeControl:"FULL_APPROVAL"}})).status,"APPLIED");
   }
   if(ownsRival){
    const other=await readContractDesk(db.pool,world,rival,"recruiter");
    assert.doesNotMatch(JSON.stringify(other),/staff-response|15000/);
   }
   await setState(14,"RESOLVING");
   if(delegated){
    const prepare=()=>withWorldTransaction(db.pool,tx=>prepareDelegatedContractRenewals(tx,world,13));
    assert.deepEqual(await prepare(),{queued:1,submitted:Number(scenario!=="ai-wins")});
    assert.deepEqual(await prepare(),{queued:0,submitted:0});
   }
   assert.equal((await settle(14)).accepted,1);
   assert.equal((await settle(14)).answered,0);
   const original=await query(`SELECT promotion_id,start_week_index,expires_week_index,weekly_guarantee::int AS guarantee,
    creative_control FROM ppw_contracts WHERE world_id=$1 AND contract_id='original'`);
   assert.deepEqual(original,[{promotion_id:"home",start_week_index:2,expires_week_index:14,
    guarantee:initialWage,creative_control:"FULL_APPROVAL"}]);
   const decision=await query<{promotion_id:string;status:string}>(`
    SELECT promotion_id,status FROM ppw_contract_offers WHERE world_id=$1 ORDER BY promotion_id`);
   assert.equal(decision.find(x=>x.promotion_id==="recruiter")?.status,scenario==="ai-wins"?"ACCEPTED":"REJECTED");
   const start=await query(`SELECT promotion_id,start_week_index,expires_week_index FROM ppw_contracts
    WHERE world_id=$1 AND contract_id<>'original'`);
   if(scenario==="ai-wins")assert.deepEqual(start,[{promotion_id:"recruiter",start_week_index:15,expires_week_index:40}]);
   else {
    const [renewal]=await query<{start:number;expiration:number}>(`SELECT start_week_index AS start,
     expires_week_index AS expiration FROM ppw_signed_service_windows
     WHERE world_id=$1 AND promotion_id='home' AND person_id='star' AND is_renewal`);
    assert.deepEqual(renewal,{start:15,expiration:27});
   }
  }finally{
   await withWorldTransaction(db.pool,async tx=>{
    for(const table of ["ppw_delegated_contract_renewals","ppw_contract_renewal_proposals","ppw_ledger_events",
     "ppw_contract_offers","ppw_staff_employments","ppw_command_receipts","ppw_contracts","ppw_people",
     "ppw_promotion_controls","ppw_memberships","ppw_promotions","ppw_worlds"])
     await tx.query("DELETE FROM "+table+" WHERE world_id=$1",[world]);
    await tx.query("DELETE FROM ppw_players WHERE player_id=ANY($1::text[])",[[owner,rival]]);
   }).finally(()=>db.close());
  }
 });
}
