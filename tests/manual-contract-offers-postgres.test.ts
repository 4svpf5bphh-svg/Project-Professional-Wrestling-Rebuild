import {dispatchCardRpc} from "../src/web/card-rpc.js";
import assert from "node:assert/strict";
import test from "node:test";
import {randomUUID} from "node:crypto";
import {postgresPool} from "../src/db/postgres.js";
import {withWorldTransaction} from "../src/db/transaction.js";
import {createWorld,addPromotion} from "../src/db/world-operations.js";
import {joinWorld} from "../src/db/membership-operations.js";
import {submitPromotionClaim} from "../src/db/promotion-commands.js";
import {submitManualContractOffer,readPendingContractOffers,
 resolvePersonContractOffers} from "../src/db/manual-contract-offers.js";
import {requestAdditionalDates} from "../src/db/contract-date-requests.js";
import {resolveDateRequest} from "../src/db/contract-date-decisions.js";
import {readContractDesk} from "../src/db/contract-desk-workspace.js";
import {settlePendingWorldContracts} from "../src/db/world-contract-desk-resolution.js";
import {offerUtility,type OfferTerms} from "../src/domain/contract-economics.js";

import {wrestlerPersonality} from "../src/domain/wrestler-personality.js";

const url=process.env.PPW_NEON_TEST_URL;
test("PostgreSQL: two human promoters compete for one wrestler; addenda, renewal, secrecy and replay",{
 skip:!url?"No disposable PostgreSQL":false,
},async()=>{
 const id=randomUUID(),world="offers-"+id,pA="promo-a-"+id,pB="promo-b-"+id,
  playerA="player-a-"+id,playerB="player-b-"+id,person="worker-"+id,
  addendumPerson="worker2-"+id,source="source-"+id;
 const db=postgresPool(url!,3);
 const limited:OfferTerms={family:"LIMITED_NON_EXCLUSIVE",roleExpectation:"MAIN_EVENT",
  creativeControl:"CONSULTATION",startWeekIndex:0,termWeeks:13,dateEntitlement:5,
  weeklyGuarantee:8000,appearanceFee:5000,signingBonus:4000};
 const exclusive:OfferTerms={...limited,family:"EXCLUSIVE",creativeControl:"FULL_APPROVAL",
  weeklyGuarantee:16000,appearanceFee:0,signingBonus:5000,dateEntitlement:13};
 const system={source:"WORLD_RESOLUTION" as const,worldId:world};
 try{
  await withWorldTransaction(db.pool,async tx=>{
   await createWorld(tx,{id:world,name:"Human offers",seed:7,rulesetVersion:"test"});
   await addPromotion(tx,world,{id:pA,name:"Indie",tier:"INDEPENDENT"});
   await addPromotion(tx,world,{id:pB,name:"Global",tier:"GLOBAL"});
   await tx.query(`UPDATE ppw_promotions SET cash=200000,media_reach=
    CASE WHEN promotion_id=$2 THEN 40 ELSE 95 END WHERE world_id=$1`,[world,pA]);
   await tx.query(`INSERT INTO ppw_people(world_id,person_id,name,status,recognition,popularity,
    in_ring_quality,match_craft,presentation,stamina,fatigue,career_stage,morale,contract_priorities)
    VALUES($1,$2,'Wrestler A','ACTIVE',85,80,85,85,90,80,0,'PRIME',80,$4::jsonb),
      ($1,$3,'Wrestler B','ACTIVE',75,72,80,80,85,80,0,'PRIME',80,$4::jsonb)`,
      [world,person,addendumPerson,JSON.stringify({money:60,role:10,prestige:10,schedule:10,loyalty:5,exposure:5})]);
  });
  assert.equal((await joinWorld(db.pool,{worldId:world,playerId:playerA,requestId:"join-a-"+id,expectedRevision:0})).status,"APPLIED");
  assert.equal((await submitPromotionClaim(db.pool,{worldId:world,playerId:playerA,promotionId:pA,
   requestId:"claim-a-"+id,expectedRevision:1})).status,"APPLIED");
  assert.equal((await joinWorld(db.pool,{worldId:world,playerId:playerB,requestId:"join-b-"+id,expectedRevision:2})).status,"APPLIED");
  assert.equal((await submitPromotionClaim(db.pool,{worldId:world,playerId:playerB,promotionId:pB,
   requestId:"claim-b-"+id,expectedRevision:3})).status,"APPLIED");
  await assert.rejects(submitManualContractOffer(db.pool,{worldId:world,playerId:playerB,
   promotionId:pA,personId:person,requestId:"hijack-"+id,expectedRevision:4,terms:limited}),/access denied/);
  const offerA="offer-a-"+id,offerB="offer-b-"+id;
  assert.equal((await submitManualContractOffer(db.pool,{worldId:world,playerId:playerA,
   promotionId:pA,personId:person,requestId:offerA,expectedRevision:4,terms:limited})).status,"APPLIED");
  assert.equal((await submitManualContractOffer(db.pool,{worldId:world,playerId:playerB,
   promotionId:pB,personId:person,requestId:offerB,expectedRevision:5,terms:exclusive})).status,"APPLIED");
  const privateInbox=await readPendingContractOffers(db.pool,world,playerA,pA);
  assert.equal(privateInbox.length,1);
  assert.equal(privateInbox[0]!.offer_id,offerA);
  assert.equal((await readContractDesk(db.pool,world,playerA,pA)).summary.pendingOffers,1);
  await assert.rejects(readPendingContractOffers(db.pool,world,playerB,pA),/access denied/);
  await assert.rejects(resolvePersonContractOffers(db.pool,{worldId:world,personId:person,
   requestId:"forbidden-"+id,expectedRevision:6},{source:"WORLD_RESOLUTION",worldId:"wrong"}),/authority/);
  // Broken promises or a falling-out belong to this one promotion, not
  // to the wrestler globally. The existing bid resolver must price it in.
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query(
    "INSERT INTO ppw_backstage_promotion_trust(world_id,promotion_id,person_id,trust) VALUES($1,$2,$3,10)",
    [world,pA,person]);
   // Annual follow-through is independent of short-term locker-room trust;
   // both must affect real bidding without exposing private rival terms.
   await tx.query(
    "INSERT INTO ppw_promotion_talent_trust(world_id,promotion_id,person_id,trust,last_evaluated_year) VALUES($1,$2,$3,30,1)",
    [world,pA,person]);
  });
  const result=await resolvePersonContractOffers(db.pool,{worldId:world,personId:person,
   requestId:"resolve-"+id,expectedRevision:6},system);
  assert.equal(result.status,"APPLIED");
  assert.equal(result.result.accepted,1);
  assert.equal(result.result.rejected,1);
  assert.ok(result.result.decisions);
  assert.equal(result.result.decisions.find(d=>d.id===offerB)?.status,"ACCEPTED");
  assert.equal(result.result.decisions.find(d=>d.id===offerA)?.status,"REJECTED");
  const economicProfile={recognition:85,popularity:80,inRingQuality:85,
   matchCraft:85,presentation:90,stamina:80,fatigue:0,careerStage:"PRIME" as const,
   morale:80,priorities:{money:60,role:10,prestige:10,schedule:10,loyalty:5,exposure:5}};
  const lowTrustScore=offerUtility(economicProfile,limited,{
   tier:"INDEPENDENT",mediaReach:40,hasPriorRelationship:false,
   trust:20,seed:"7",offerId:JSON.stringify([person,pA,0]),personality:wrestlerPersonality(person),personId:person});
  const neutralScore=offerUtility(economicProfile,limited,{
   tier:"INDEPENDENT",mediaReach:40,hasPriorRelationship:false,
   trust:50,seed:"7",offerId:JSON.stringify([person,pA,0]),personality:wrestlerPersonality(person),personId:person});
  assert.ok(lowTrustScore<neutralScore,"Broken promises and annual trust reduce real offers");
  assert.equal(result.result.decisions.find(d=>d.id===offerA)?.score,lowTrustScore);
  assert.equal((await resolvePersonContractOffers(db.pool,{worldId:world,personId:person,
   requestId:"resolve-"+id,expectedRevision:6},system)).status,"REPLAYED");
  const exclusiveRows=await withWorldTransaction(db.pool,tx=>tx.query<{promotion_id:string;family:string;
   appearance_fee:string;creative_control:string}>(`SELECT promotion_id,family,appearance_fee,creative_control
    FROM ppw_contracts WHERE world_id=$1 AND person_id=$2`,[world,person]));
  assert.deepEqual(exclusiveRows.map(r=>r.promotion_id),[pB]);
  assert.equal(exclusiveRows[0]!.family,"EXCLUSIVE");
  assert.equal(exclusiveRows[0]!.creative_control,"FULL_APPROVAL");
  assert.equal(Number(exclusiveRows[0]!.appearance_fee),0);
  await withWorldTransaction(db.pool,tx=>tx.query(`INSERT INTO ppw_contracts(
   world_id,contract_id,person_id,promotion_id,family,status,remaining_dates,
   start_week_index,expires_week_index,date_entitlement,weekly_guarantee,appearance_fee,role_expectation,creative_control)
   VALUES($1,$2,$3,$4,'LIMITED_NON_EXCLUSIVE','SIGNED',0,0,12,5,100,12000,'MAIN_EVENT','NONE')`,
   [world,source,addendumPerson,pA]));
  const add="dates-"+id;
  assert.equal((await requestAdditionalDates(db.pool,{worldId:world,playerId:playerA,
   promotionId:pA,contractId:source,requestId:add,expectedRevision:7,
   additionalDates:2,additionalPayment:1000})).status,"APPLIED");
  const answered=await resolveDateRequest(db.pool,{worldId:world,playerId:"system",
   promotionId:pA,dateRequestId:add,requestId:"dates-resolve-"+id,
   expectedRevision:8,decision:"ACCEPTED"},system);
  assert.equal(answered.status,"APPLIED");
  assert.equal(answered.result.datesGranted,2);
  assert.equal(answered.result.additionalPayment,1000);
  const row=await withWorldTransaction(db.pool,tx=>tx.query<{remaining_dates:number;date_entitlement:number}>(`
   SELECT remaining_dates,date_entitlement FROM ppw_contracts WHERE world_id=$1 AND contract_id=$2`,
   [world,source]));
  assert.equal(row[0]!.remaining_dates,2);
  assert.equal(row[0]!.date_entitlement,7);
  await assert.rejects(requestAdditionalDates(db.pool,{
   worldId:world,playerId:playerA,promotionId:pA,contractId:source,
   requestId:"overcapacity-"+id,expectedRevision:9,
   additionalDates:25,additionalPayment:0}),/extra appearances fit/);

  // Convert the signed limited contract to EXCLUSIVE on its NEXT paid term.
  // It must remain limited while this World is still in Week 1.
  const renewalTerms:OfferTerms={...limited,family:"EXCLUSIVE",
   startWeekIndex:13,termWeeks:13,dateEntitlement:13,
   weeklyGuarantee:12000,appearanceFee:0,signingBonus:2000};
  const renew="renegotiate-"+id;
  // Exercise the authenticated HTTP routing layer as well as contract SQL:
  // a missing sourceContractId used to turn this valid renewal into a
  // rejected new recruitment offer.
  const routed=await dispatchCardRpc({pool:db.pool,actor:{playerId:playerA}},
   "submitContractOffer",{worldId:world,promotionId:pA,showId:"",
    personId:addendumPerson,sourceContractId:source,requestId:renew,
    expectedRevision:9,terms:renewalTerms}) as {status:string};
  assert.equal(routed.status,"APPLIED");
  const renewed=await resolvePersonContractOffers(db.pool,{worldId:world,personId:addendumPerson,
   requestId:"renegotiate-resolve-"+id,expectedRevision:10},system);
  assert.equal(renewed.status,"APPLIED");
  assert.equal(renewed.result.accepted,1);
  const reservation=await withWorldTransaction(db.pool,tx=>tx.query<{status:string;proposed_terms:{
    creativeControl:string;weeklyGuarantee:number;termWeeks:number;family:string}}>(`SELECT status,proposed_terms
    FROM ppw_contract_renewal_proposals WHERE world_id=$1 AND contract_id=$2`,[world,source]));
  assert.equal(reservation[0]!.status,"ACCEPTED");
  assert.equal(reservation[0]!.proposed_terms.weeklyGuarantee,12000);
  assert.equal(reservation[0]!.proposed_terms.termWeeks,13);
  assert.equal(reservation[0]!.proposed_terms.family,"EXCLUSIVE");
  const beforeExpiry=await withWorldTransaction(db.pool,tx=>tx.query<{
   family:string;weekly_guarantee:string;remaining_dates:number|null}>(
   "SELECT family,weekly_guarantee,remaining_dates FROM ppw_contracts WHERE world_id=$1 AND contract_id=$2",
   [world,source]));
  assert.equal(beforeExpiry[0]!.family,"LIMITED_NON_EXCLUSIVE");
  assert.equal(Number(beforeExpiry[0]!.weekly_guarantee),100);
  assert.equal(beforeExpiry[0]!.remaining_dates,2);
  const final=await readContractDesk(db.pool,world,playerA,pA);
  assert.equal(final.summary.pendingOffers,0);
  assert.equal(final.roster[0]!.weeklyGuarantee,100);
  assert.equal(final.roster[0]!.remainingDates,2);
  const cash=await withWorldTransaction(db.pool,tx=>tx.query<{promotion_id:string;cash:string}>(`
    SELECT promotion_id,cash FROM ppw_promotions WHERE world_id=$1 ORDER BY promotion_id`,[world]));
  assert.equal(Number(cash.find(c=>c.promotion_id===pA)!.cash),200000-1000-2000);
  assert.equal(Number(cash.find(c=>c.promotion_id===pB)!.cash),200000-5000);
  // No player or second cron needs to answer the next pending negotiation:
  // the trusted World RESOLVING stage reuses exactly the same acceptance rule.
  const autoId="auto-dates-"+id;
  const requested=await requestAdditionalDates(db.pool,{worldId:world,playerId:playerA,
   promotionId:pA,contractId:source,requestId:autoId,expectedRevision:11,
   additionalDates:1,additionalPayment:1500});
  assert.equal(requested.status,"APPLIED");
  await withWorldTransaction(db.pool,tx=>tx.query(
   "UPDATE ppw_worlds SET phase='RESOLVING' WHERE world_id=$1",[world]));
  const settled=await settlePendingWorldContracts(db.pool,{
   worldId:world,year:1,week:1,resolutionId:"contract-stage-"+id});
  assert.equal(settled.answered,1);
  assert.equal(settled.accepted,1);
  const autoRows=await withWorldTransaction(db.pool,tx=>tx.query<{
   status:string;remaining_dates:number;date_entitlement:number;cash:string}>(`
   SELECT q.status,c.remaining_dates,c.date_entitlement,p.cash
   FROM ppw_contract_date_requests q JOIN ppw_contracts c
    ON c.world_id=q.world_id AND c.contract_id=q.contract_id
   JOIN ppw_promotions p ON p.world_id=c.world_id AND p.promotion_id=c.promotion_id
   WHERE q.world_id=$1 AND q.request_id=$2`,[world,autoId]));
  assert.equal(autoRows[0]!.status,"ACCEPTED");
  assert.equal(autoRows[0]!.remaining_dates,3);
  assert.equal(autoRows[0]!.date_entitlement,8);
  assert.equal(Number(autoRows[0]!.cash),200000-1000-2000-1500);
  const again=await settlePendingWorldContracts(db.pool,{
   worldId:world,year:1,week:1,resolutionId:"contract-stage-"+id});
  assert.equal(again.answered,0);

 }finally{
  await withWorldTransaction(db.pool,async tx=>{
   for(const table of ["ppw_promotion_talent_trust","ppw_backstage_promotion_trust","ppw_contract_offers","ppw_contract_renewal_proposals","ppw_contract_date_requests",
    "ppw_ledger_events","ppw_command_receipts","ppw_promotion_controls","ppw_memberships",
    "ppw_contracts","ppw_people","ppw_promotions"]){
     await tx.query(`DELETE FROM ${table} WHERE world_id=$1`,[world]);
   }
   await tx.query("DELETE FROM ppw_players WHERE player_id=ANY($1::text[])",[[playerA,playerB]]);
   await tx.query("DELETE FROM ppw_worlds WHERE world_id=$1",[world]);
  }).finally(()=>db.close());
 }
});

test("PostgreSQL: a signed one-night guest is bookable only in the next World week",{
 skip:!url?"No disposable PostgreSQL":false,
},async()=>{
 const id=randomUUID(),world="guest-"+id,promotion="promo-"+id,
  player="owner-"+id,person="guest-"+id;
 const db=postgresPool(url!,2);
 try{
  await withWorldTransaction(db.pool,async tx=>{
   await createWorld(tx,{id:world,name:"One night",seed:45,rulesetVersion:"test"});
   await addPromotion(tx,world,{id:promotion,name:"Chaotic Wrestling Alliance",
    tier:"INDEPENDENT"});
   await tx.query("UPDATE ppw_promotions SET media_reach=90 WHERE world_id=$1",
    [world]);
   await tx.query("UPDATE ppw_worlds SET offer_acceptance_threshold=0 WHERE world_id=$1",
    [world]);
   await tx.query(`INSERT INTO ppw_people(world_id,person_id,name,status,recognition,popularity,
    in_ring_quality,match_craft,presentation,stamina,fatigue,career_stage,morale,contract_priorities)
    VALUES($1,$2,'Guest Star','ACTIVE',85,82,84,83,82,85,0,'PRIME',80,$3::jsonb)`,
    [world,person,JSON.stringify({money:60,role:10,prestige:10,schedule:10,
     loyalty:5,exposure:5})]);
  });
  assert.equal((await joinWorld(db.pool,{worldId:world,playerId:player,
   requestId:"join-"+id,expectedRevision:0})).status,"APPLIED");
  assert.equal((await submitPromotionClaim(db.pool,{worldId:world,playerId:player,
   promotionId:promotion,requestId:"claim-"+id,expectedRevision:1})).status,"APPLIED");
  const terms:OfferTerms={
   family:"ONE_OFF",roleExpectation:"SPECIAL_ATTRACTION",creativeControl:"NONE",
   startWeekIndex:0,termWeeks:1,dateEntitlement:1,
   weeklyGuarantee:0,appearanceFee:18000,signingBonus:0
  };
  assert.equal((await submitManualContractOffer(db.pool,{worldId:world,
   playerId:player,promotionId:promotion,personId:person,
   requestId:"offer-"+id,expectedRevision:2,terms})).status,"APPLIED");
  const resolved=await resolvePersonContractOffers(db.pool,{worldId:world,
   personId:person,requestId:"resolve-"+id,expectedRevision:3},
   {source:"WORLD_RESOLUTION",worldId:world});
  assert.equal(resolved.status,"APPLIED");
  assert.equal(resolved.result.accepted,1);
  const rows=await withWorldTransaction(db.pool,tx=>tx.query<{
   family:"ONE_OFF";status:"SIGNED";start_week_index:number;
   expires_week_index:number;remaining_dates:number;
   weekly_guarantee:string;appearance_fee:string
  }>(`SELECT family,status,start_week_index,expires_week_index,
    remaining_dates,weekly_guarantee,appearance_fee FROM ppw_contracts
    WHERE world_id=$1 AND person_id=$2`,[world,person]));
  assert.equal(rows.length,1);
  const agreement=rows[0]!;
  assert.equal(agreement.start_week_index,1);
  assert.equal(agreement.expires_week_index,1);
  assert.equal(agreement.remaining_dates,1);
  assert.equal(Number(agreement.weekly_guarantee),0);
  assert.equal(Number(agreement.appearance_fee),18000);
  const {contractAvailability}=await import("../src/domain/contract-availability.js");
  const check=(week:number)=>contractAvailability({
   family:agreement.family,status:agreement.status,
   startWeekIndex:agreement.start_week_index,
   expiresWeekIndex:agreement.expires_week_index,
   remainingDates:agreement.remaining_dates,currentWeekIndex:week
  });
  assert.deepEqual(check(0),{available:false,reason:"NOT_STARTED"});
  assert.deepEqual(check(1),{available:true,reason:"AVAILABLE"});
  assert.deepEqual(check(2),{available:false,reason:"EXPIRED"});
 }finally{
  await withWorldTransaction(db.pool,async tx=>{
   for(const table of ["ppw_contract_offers","ppw_ledger_events","ppw_command_receipts",
    "ppw_contracts","ppw_promotion_controls","ppw_memberships",
    "ppw_people","ppw_promotions"]){
    await tx.query(`DELETE FROM ${table} WHERE world_id=$1`,[world]);
   }
   await tx.query("DELETE FROM ppw_players WHERE player_id=$1",[player]);
   await tx.query("DELETE FROM ppw_worlds WHERE world_id=$1",[world]);
  }).finally(()=>db.close());
 }
});

test("PostgreSQL: adjacent exclusive agreements coexist while overlaps and accepted next terms are protected",{
 skip:!url?"No disposable PostgreSQL":false,
},async()=>{
 const id=randomUUID(),world="exclusive-window-"+id,pA="a",pB="b",person="worker",player="owner-"+id;
 const db=postgresPool(url!,3),system={source:"WORLD_RESOLUTION" as const,worldId:world};
 const terms:OfferTerms={family:"EXCLUSIVE",roleExpectation:"MAIN_EVENT",creativeControl:"FULL_APPROVAL",
  startWeekIndex:0,termWeeks:13,dateEntitlement:13,weeklyGuarantee:50000,appearanceFee:0,signingBonus:0};
 try{
  await withWorldTransaction(db.pool,async tx=>{
   await createWorld(tx,{id:world,name:"Exclusive windows",seed:7,rulesetVersion:"test"});
   await addPromotion(tx,world,{id:pA,name:"First",tier:"GLOBAL"});
   await addPromotion(tx,world,{id:pB,name:"Second",tier:"GLOBAL"});
   await tx.query("UPDATE ppw_promotions SET cash=1000000,media_reach=95 WHERE world_id=$1",[world]);
   await tx.query(`INSERT INTO ppw_people(world_id,person_id,name,status,recognition,popularity,in_ring_quality,
    match_craft,presentation,stamina,fatigue,career_stage,morale,contract_priorities)
    VALUES($1,$2,'Worker','ACTIVE',85,80,85,85,90,80,0,'PRIME',80,$3::jsonb)`,
    [world,person,JSON.stringify({money:60,role:10,prestige:10,schedule:10,loyalty:5,exposure:5})]);
   await tx.query(`INSERT INTO ppw_contracts(world_id,contract_id,person_id,promotion_id,family,status,
    start_week_index,expires_week_index,remaining_dates,date_entitlement,weekly_guarantee,appearance_fee,
    role_expectation,creative_control) VALUES($1,'old',$2,$3,'EXCLUSIVE','SIGNED',0,0,NULL,1,10000,0,'MAIN_EVENT','NONE')`,
    [world,person,pA]);
  });
  await joinWorld(db.pool,{worldId:world,playerId:player,requestId:"join",expectedRevision:0});
  await submitPromotionClaim(db.pool,{worldId:world,playerId:player,promotionId:pB,requestId:"claim",expectedRevision:1});
  await withWorldTransaction(db.pool,tx=>tx.query(`INSERT INTO ppw_contract_renewal_proposals
   (world_id,proposal_id,contract_id,promotion_id,person_id,status,created_week_index,proposed_terms)
   VALUES($1,'reserved','old',$2,$3,'ACCEPTED',0,$4::jsonb)`,[world,pA,person,JSON.stringify(terms)]));
  await assert.rejects(submitManualContractOffer(db.pool,{worldId:world,playerId:player,promotionId:pB,
   personId:person,requestId:"blocked",expectedRevision:2,terms}),/overlap/);
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query("UPDATE ppw_contract_renewal_proposals SET status='REJECTED' WHERE world_id=$1",[world]);
   await tx.query("UPDATE ppw_worlds SET phase='UPDATING' WHERE world_id=$1",[world]);
  });
  assert.equal((await submitManualContractOffer(db.pool,{worldId:world,playerId:player,promotionId:pB,
   personId:person,requestId:"new",expectedRevision:2,terms})).status,"APPLIED");
  // Pending offers are writable during editorial preparation; no signature
  // or charge happens until the next authorised contract settlement.
  await withWorldTransaction(db.pool,tx=>tx.query("UPDATE ppw_worlds SET phase='RESOLVING' WHERE world_id=$1",[world]));
  const answer=await resolvePersonContractOffers(db.pool,{worldId:world,personId:person,requestId:"settle",expectedRevision:3},system);
  assert.equal(answer.status,"APPLIED");
  if(answer.status==="APPLIED")assert.equal(answer.result.accepted,1);
  const windows=await withWorldTransaction(db.pool,tx=>tx.query(`SELECT promotion_id,start_week_index,expires_week_index
    FROM ppw_contracts WHERE world_id=$1 AND status='SIGNED' ORDER BY start_week_index`,[world]));
  assert.deepEqual(windows,[{promotion_id:pA,start_week_index:0,expires_week_index:0},{promotion_id:pB,start_week_index:1,expires_week_index:13}]);
  await assert.rejects(withWorldTransaction(db.pool,tx=>tx.query(
   "UPDATE ppw_contracts SET expires_week_index=1 WHERE world_id=$1 AND contract_id='old'",[world])),
   /exclusion constraint|conflicting key/);
 }finally{
  await withWorldTransaction(db.pool,async tx=>{
   for(const table of ["ppw_contract_offers","ppw_contract_renewal_proposals","ppw_ledger_events","ppw_command_receipts","ppw_promotion_controls","ppw_memberships","ppw_contracts","ppw_people","ppw_promotions"])await tx.query("DELETE FROM "+table+" WHERE world_id=$1",[world]);
   await tx.query("DELETE FROM ppw_players WHERE player_id=$1",[player]);
   await tx.query("DELETE FROM ppw_worlds WHERE world_id=$1",[world]);
  }).finally(()=>db.close());
 }
});
