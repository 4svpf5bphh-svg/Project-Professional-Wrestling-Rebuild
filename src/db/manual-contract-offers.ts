import {recordContestedRecruitment} from "./multiplayer-rivalry.js";
import {unreservedPromotionSql,unsuspendedSql} from "./world-access-authorization.js";
import {type Philosophy} from "../domain/promotion-house-style.js";
import type {SqlRows} from "./world-operations.js";
import {marketOfferScore} from "../domain/market-offer-score.js";
import {seededPromotionRank} from "../domain/resource-arbitration.js";
import type {TransactionPool} from "./transaction.js";
import {applyWorldCommand,canonicalCommandFingerprint} from "./world-commands.js";
import {withSqlClient} from "./postgres.js";
import {canAcceptTerms,expiringExclusiveStart,requireEconomics,validateOfferTerms,
 type OfferTerms,type PersonEconomics,type ExistingCommitment} from "../domain/contract-economics.js";
import {expiryInstructionSql} from "./contract-renewal-status-sql.js";
import {weekDateRangeSql} from "./week-date-sql.js";

type ProfileRow={
 person_id:string;status:string;recognition:number|null;popularity:number|null;
 in_ring_quality:number|null;match_craft:number|null;presentation:number|null;
 stamina:number|null;fatigue:number|null;weekly_service_capacity:number|null;career_stage:PersonEconomics["careerStage"]|null;
 morale:number|null;contract_priorities:PersonEconomics["priorities"]|null;
 merchandise_leverage:number|null;
};
type ContractRow={contract_id:string;person_id:string;promotion_id:string;family:ExistingCommitment["family"];
 status:string;remaining_dates:number|null;start_week_index:number;expires_week_index:number;is_renewal:boolean;
 let_expire:boolean;human_controller:boolean;home_market_id:string|null};
type PendingRow={booking_philosophy?:Philosophy|null;delegated:boolean;offer_id:string;person_id:string;promotion_id:string;source_contract_id:string|null;
 submitted_week_index:number;terms:OfferTerms;tier:string;media_reach:number|null;
 has_history:boolean;backstage_trust:number;cash:string;active:boolean;ai_bid:boolean;ai_eligible:boolean;ai_expense_room:number;final_week_index:number|null;
 home_market_id:string|null;};
function profile(row:ProfileRow):PersonEconomics{
 const p={recognition:row.recognition,popularity:row.popularity,inRingQuality:row.in_ring_quality,
 matchCraft:row.match_craft,presentation:row.presentation,stamina:row.stamina,
 fatigue:row.fatigue,weeklyServiceCapacity:row.weekly_service_capacity,careerStage:row.career_stage,morale:row.morale,
 merchandiseLeverage:row.merchandise_leverage,priorities:row.contract_priorities};
 requireEconomics(p as PersonEconomics);
 return p as PersonEconomics;
}
function commitment(row:ContractRow):ExistingCommitment{
 return {contractId:row.contract_id,family:row.family,status:row.status,remainingDates:row.remaining_dates,
 startWeekIndex:row.start_week_index,expiresWeekIndex:row.expires_week_index};
}
const controllerSql=`SELECT c.promotion_id,p.administration_since_week FROM ppw_promotion_controls c
 JOIN ppw_memberships m ON m.world_id=c.world_id AND m.player_id=c.player_id
 JOIN ppw_promotions p ON p.world_id=c.world_id AND p.promotion_id=c.promotion_id
 WHERE c.world_id=$1 AND c.player_id=$2 AND c.promotion_id=$3 AND c.active
 AND m.status='ACTIVE' AND p.lifecycle='ACTIVE'`;
const peopleSql=`SELECT person_id,status,recognition,popularity,in_ring_quality,match_craft,
 presentation,stamina,fatigue,weekly_service_capacity,career_stage,morale,contract_priorities,merchandise_leverage
 FROM ppw_people WHERE world_id=$1 AND person_id=$2`;
const contractsSql=`SELECT service.contract_id,service.person_id,service.promotion_id,service.family,service.status,service.remaining_dates,
 service.start_week_index,service.expires_week_index,service.is_renewal,p.home_market_id,
 (NOT service.is_renewal AND EXISTS(${expiryInstructionSql("service")})) AS let_expire,
 EXISTS(SELECT FROM ppw_promotion_controls c JOIN ppw_memberships m
  ON m.world_id=c.world_id AND m.player_id=c.player_id AND m.status='ACTIVE'
  WHERE c.world_id=service.world_id AND c.promotion_id=service.promotion_id AND c.active) AS human_controller
 FROM ppw_signed_service_windows service
 JOIN ppw_promotions p ON p.world_id=service.world_id AND p.promotion_id=service.promotion_id
 WHERE service.world_id=$1 AND service.person_id=$2 AND service.status='SIGNED'
 ORDER BY service.expires_week_index,service.contract_id LIMIT 100`;
export async function readContractCandidate(tx:SqlRows,worldId:string,personId:string){
 const [row]=await tx.query<ProfileRow>(peopleSql,[worldId,personId]);
 if(!row||row.status==="RETIRED")throw Error("Wrestler unavailable");
 const signed=await tx.query<ContractRow>(contractsSql,[worldId,personId]);
 return {status:row.status,person:profile(row),signed,commitments:signed.map(commitment)};
}
export interface ManualContractOfferInput {
 worldId:string;playerId:string;promotionId:string;personId:string;sourceContractId?:string|null;
 requestId:string;expectedRevision:number;terms:OfferTerms;finalOfferId?:string;
}
/** Original human-contract offer semantics with a narrow person-scoped read.
 * Proposal creates no contract, no debit, and no employer power.
 */
export async function submitManualContractOffer(pool:TransactionPool,input:ManualContractOfferInput){
 if(!input.personId||input.personId.length>200||!input.promotionId||input.promotionId.length>200)
  throw new Error("Invalid offer identity");
 return applyWorldCommand(pool,{worldId:input.worldId,playerId:input.playerId,requestId:input.requestId,
 expectedRevision:input.expectedRevision,commandType:"SUBMIT_CONTRACT_OFFER",requiresOpenWeek:true,
 requestFingerprint:canonicalCommandFingerprint({promotionId:input.promotionId,personId:input.personId,
  finalOfferId:input.finalOfferId??null,sourceContractId:input.sourceContractId??null,terms:input.terms}),
 execute:async tx=>{
  const owner=await tx.query<{promotion_id:string;administration_since_week:number|null}>(controllerSql,[input.worldId,input.playerId,input.promotionId]);
  if(owner.length!==1)throw new Error("Promotion access denied");
  const world=await tx.query<{year:number;week:number;preparation_week:number|null}>(
   `SELECT year,week,preparation_week FROM ppw_worlds WHERE world_id=$1`,[input.worldId]);
  const preparing=world[0]!.preparation_week!==null;
  if(preparing&&(input.sourceContractId||input.finalOfferId))
   throw new Error("Existing contract negotiations reopen in competitive Week 1.");
  const current=(world[0]!.year-1)*52+world[0]!.week-1;
  const final= input.finalOfferId? (await tx.query<{
   offer_id:string;source_contract_id:string|null;terms:OfferTerms;
  }>(`SELECT offer_id,source_contract_id,terms FROM ppw_contract_offers
   WHERE world_id=$1 AND promotion_id=$2 AND person_id=$3 AND offer_id=$4
    AND status='PENDING' AND final_week_index=$5 AND NOT final_terms_revised
    AND NOT EXISTS(SELECT FROM ppw_delegated_contract_renewals
     WHERE world_id=$1 AND request_id=$4)`,
   [input.worldId,input.promotionId,input.personId,input.finalOfferId,current]))[0]:undefined;
  if(input.finalOfferId&&!final)throw new Error("Final offer is unavailable or already revised");
  // A final submission can improve the financial package once. Standing is
  // implicit, and the original offer stays available throughout the week.
  const terms=final?{...final.terms,weeklyGuarantee:input.terms.weeklyGuarantee,
   appearanceFee:input.terms.appearanceFee,signingBonus:input.terms.signingBonus}:input.terms;
  if(final&&(["weeklyGuarantee","appearanceFee","signingBonus"] as const)
   .some(key=>terms[key]<final.terms[key]))throw new Error("A final offer can only improve the existing terms");
  validateOfferTerms(terms,current);
  const earliestStart=preparing?current:current+1;
  if(owner[0]!.administration_since_week!==null&&terms.signingBonus>0&&
   (!final||terms.signingBonus>final.terms.signingBonus))
   throw new Error("Financial administration pauses new signing bonuses");
  const {person:p,signed,commitments}=await readContractCandidate(tx,input.worldId,input.personId);
  const source=final?final.source_contract_id:input.sourceContractId??null;
  if(signed.some(c=>c.promotion_id===input.promotionId&&c.let_expire&&
   c.start_week_index<=current&&current<=c.expires_week_index&&
   (source===c.contract_id||(!source&&terms.family!=="ONE_OFF"&&
    Math.max(terms.startWeekIndex,earliestStart)===c.expires_week_index+1))))
   throw new Error("Clear the let-expire instruction before renewing this contract");
  if(source){
   const sourceRow=signed.find(c=>c.contract_id===source&&!c.is_renewal);
   if(!sourceRow||sourceRow.promotion_id!==input.promotionId||sourceRow.family==="ONE_OFF"
    ||sourceRow.expires_week_index<current)throw new Error("Invalid renewal source contract");
   if(source.startsWith("favour:"))throw Error("The founding guest agreement cannot be renewed.");
   if(terms.startWeekIndex!==sourceRow.expires_week_index+1)
    throw new Error("Renewal must start after the current contract expires");
   // The original paid term is not overwritten before its final week.
   if(terms.family==="ONE_OFF")
    throw new Error("A renewal must be an exclusive or non-exclusive term agreement");
   const accepted=await tx.query<{proposal_id:string}>(`SELECT proposal_id FROM ppw_contract_renewal_proposals
    WHERE world_id=$1 AND contract_id=$2 AND status IN ('ACCEPTED','PENDING') LIMIT 1`,
    [input.worldId,source]);
   if(accepted.length)throw new Error("Renewal already arranged");
  }
  if(!source&&!final&&terms.startWeekIndex!==current&&
   (terms.family!=="EXCLUSIVE"||terms.startWeekIndex!==expiringExclusiveStart(commitments,current)))
   throw new Error("Recruitment offer must start in the current week or after an eligible expiring exclusive");
  const reason=canAcceptTerms(p,{...terms,startWeekIndex:Math.max(terms.startWeekIndex,earliestStart)},commitments,current);
  if(reason)throw new Error(reason);
  if(final){
   await tx.query(`UPDATE ppw_contract_offers SET terms=$3::jsonb,final_terms_revised=true
    WHERE world_id=$1 AND offer_id=$2`,[input.worldId,final.offer_id,JSON.stringify(terms)]);
   return {offerId:final.offer_id,personId:input.personId,sourceContractId:source,status:"PENDING" as const};
  }
  const pending=await tx.query<{offer_id:string}>(`SELECT offer_id FROM ppw_contract_offers
   WHERE world_id=$1 AND person_id=$2 AND
    ((promotion_id=$3 AND status='PENDING') OR
     (final_week_index=$5 AND ($6::text IS NULL OR response_contract_id IS DISTINCT FROM $6)))
   UNION ALL SELECT q.request_id FROM ppw_delegated_contract_renewals q
    JOIN ppw_contracts c USING(world_id,contract_id)
   WHERE q.world_id=$1 AND c.person_id=$2 AND q.promotion_id=$3 AND q.owner_player_id=$4
   AND q.status='QUEUED' LIMIT 1`,[input.worldId,input.personId,input.promotionId,input.playerId,current,source]);
  if(pending.length)throw new Error("An offer to this wrestler is already pending");
  await tx.query(`INSERT INTO ppw_contract_offers
   (world_id,offer_id,person_id,promotion_id,source_contract_id,submitted_week_index,terms)
   VALUES($1,$2,$3,$4,$5,$6,$7::jsonb)`,
   [input.worldId,input.requestId,input.personId,input.promotionId,source,current,JSON.stringify(input.terms)]);
  return {offerId:input.requestId,personId:input.personId,sourceContractId:source,status:"PENDING" as const};
 }});
}
export async function withdrawManualContractOffer(pool:TransactionPool,input:{
 worldId:string;playerId:string;promotionId:string;offerId:string;requestId:string;expectedRevision:number;
}){
 if(!input.promotionId||!input.offerId)throw new Error("Invalid offer withdrawal");
 return applyWorldCommand(pool,{worldId:input.worldId,playerId:input.playerId,requestId:input.requestId,
 expectedRevision:input.expectedRevision,commandType:"WITHDRAW_CONTRACT_OFFER",requiresOpenWeek:true,
 requestFingerprint:canonicalCommandFingerprint({promotionId:input.promotionId,offerId:input.offerId}),
 execute:async tx=>{
  const owner=await tx.query<{promotion_id:string}>(controllerSql,[input.worldId,input.playerId,input.promotionId]);
  if(owner.length!==1)throw new Error("Promotion access denied");
  const updated=await tx.query<{offer_id:string}>(`UPDATE ppw_contract_offers SET status='WITHDRAWN'
   WHERE world_id=$1 AND offer_id=$2 AND promotion_id=$3 AND status='PENDING' RETURNING offer_id`,
   [input.worldId,input.offerId,input.promotionId]);
  if(updated.length!==1)throw new Error("Pending offer not found");
  return {offerId:input.offerId,status:"WITHDRAWN" as const};
 }});
}
/** Player-private inbox: never returns other promotions' wages or offers. */
export async function readPendingContractOffers(pool:TransactionPool,worldId:string,playerId:string,promotionId:string){
 return withSqlClient(pool,async tx=>{
  if((await tx.query(controllerSql,[worldId,playerId,promotionId])).length!==1)
   throw new Error("Promotion access denied");
  return tx.query<{offer_id:string;person_id:string;source_contract_id:string|null;terms:OfferTerms;
    status:string;submitted_week_index:number;final_week_index:number|null;final_terms_revised:boolean}>(`SELECT offer_id,person_id,source_contract_id,
    terms,status,submitted_week_index,final_week_index,final_terms_revised FROM ppw_contract_offers WHERE world_id=$1 AND promotion_id=$2
    AND status='PENDING' ORDER BY submitted_week_index DESC,offer_id LIMIT 100`,[worldId,promotionId]);
 });
}
export interface ResolvePersonOffersInput {
 worldId:string;personId:string;requestId:string;expectedRevision:number;
}
/** One deterministic wrestler answer for all current-week competing bids.
 * Original PPW ranks viable exclusive offers, then non-exclusive offers.
 * Trusted World resolution only; no player decision parameter.
 */
export async function resolvePersonContractOffers(pool:TransactionPool,input:ResolvePersonOffersInput,
 authorization:{source:"WORLD_RESOLUTION";worldId:string}){
 if(authorization.source!=="WORLD_RESOLUTION"||authorization.worldId!==input.worldId)
  throw new Error("World resolution authority required");
 if(!input.personId||input.personId.length>200)throw new Error("Invalid wrestler");
 return applyWorldCommand(pool,{worldId:input.worldId,playerId:"system",requestId:input.requestId,
 expectedRevision:input.expectedRevision,commandType:"RESOLVE_PERSON_OFFERS",
 execute:tx=>resolvePersonOffers(tx,input.worldId,input.personId)});
}

/** Called inside the preparation rollover transaction, before Week 1 opens.
 * All founding bids settle in the same sealed recruitment window.
 */
export async function settleFoundingRecruitment(tx:SqlRows,worldId:string,ai=false){
 const people=await tx.query<{person_id:string}>(`
  SELECT DISTINCT bid.person_id FROM ppw_contract_offers bid
  WHERE bid.world_id=$1 AND bid.status='PENDING' AND bid.ai_bid=$2 AND bid.ai_bundle_id IS NULL
   AND bid.source_contract_id IS NULL AND bid.final_week_index IS NULL
   AND bid.submitted_week_index=0
  ORDER BY bid.person_id`,[worldId,ai]);
 for(const {person_id} of people)await resolvePersonOffers(tx,worldId,person_id,null,ai?"AI":"HUMAN");
}

async function resolvePersonOffers(tx:SqlRows,worldId:string,personId:string,bundleId:string|null=null,preparing:false|"AI"|"HUMAN"=false){
  const clock=await tx.query<{year:number;week:number;seed:string|number;offer_acceptance_threshold:number}>(`SELECT year,week,seed,offer_acceptance_threshold FROM ppw_worlds WHERE world_id=$1`,[worldId]);
  const current=(clock[0]!.year-1)*52+clock[0]!.week-1;
  const bids=await tx.query<PendingRow>(`SELECT o.offer_id,o.person_id,o.promotion_id,o.source_contract_id,
   o.submitted_week_index,o.terms,o.final_week_index,p.tier,p.media_reach,p.cash::text,p.booking_philosophy,p.home_market_id,
   (p.lifecycle='ACTIVE' ${preparing==="HUMAN"?`AND EXISTS(
    SELECT FROM ppw_founding_promotions f JOIN ppw_promotion_controls c USING(world_id,promotion_id,player_id,tenure_id)
    JOIN ppw_memberships m USING(world_id,player_id)
    WHERE f.world_id=o.world_id AND f.promotion_id=o.promotion_id AND c.active
     AND m.status='ACTIVE' AND ${unsuspendedSql("c.world_id","c.player_id")})`:""}) AS active,o.ai_bid,
   CASE WHEN o.ai_bid THEN p.management_mode='AI' AND p.financial_distress='HEALTHY'
    AND NOT EXISTS(SELECT 1 FROM ppw_promotion_controls c
     WHERE c.world_id=o.world_id AND c.promotion_id=o.promotion_id AND c.active)
    ELSE true END AS ai_eligible,
   CASE WHEN o.ai_bid THEN (coalesce(p.weekly_media_income,0)+coalesce(p.weekly_sponsor_income,0)-
    coalesce(p.weekly_fixed_overhead,0)-coalesce((SELECT sum(c.weekly_guarantee+
     c.appearance_fee::numeric*coalesce(c.remaining_dates,0)/greatest(1,c.expires_week_index-$3))
     FROM ppw_contracts c WHERE c.world_id=o.world_id AND c.promotion_id=o.promotion_id
      AND c.status='SIGNED' AND ($3+${preparing?0:1}) BETWEEN c.start_week_index AND c.expires_week_index),0)-
    coalesce((SELECT sum(e.weekly_salary) FROM ppw_staff_employments e
     WHERE e.world_id=o.world_id AND e.promotion_id=o.promotion_id
      AND e.status='ACTIVE' AND ($3+${preparing?0:1}) BETWEEN e.start_week_index AND e.expires_week_index),0)+
    coalesce((SELECT CASE WHEN sum(ev.incremental_cash)>0 THEN sum(ev.incremental_cash)/4.0*.55
      ELSE sum(ev.incremental_cash)/4.0*.8 END
     FROM ppw_show_economics ev WHERE ev.world_id=o.world_id AND ev.promotion_id=o.promotion_id
      AND ${weekDateRangeSql("ev","$3-3","$3")}),0))::float8
    ELSE 0 END AS ai_expense_room,
   q.request_id IS NOT NULL AS delegated,
   CASE WHEN annual.trust IS NULL THEN coalesce(backstage.trust,50)
    ELSE round(((coalesce(backstage.trust,50)+annual.trust)/2)::numeric,1)::double precision
   END AS backstage_trust,
   EXISTS(SELECT 1 FROM ppw_contracts h WHERE h.world_id=o.world_id
    AND h.person_id=o.person_id AND h.promotion_id=o.promotion_id) AS has_history
   FROM ppw_contract_offers o JOIN ppw_promotions p ON p.world_id=o.world_id
    AND p.promotion_id=o.promotion_id
   LEFT JOIN ppw_delegated_contract_renewals q ON q.world_id=o.world_id AND q.request_id=o.offer_id
   LEFT JOIN ppw_backstage_promotion_trust backstage ON
    backstage.world_id=o.world_id AND backstage.promotion_id=o.promotion_id
    AND backstage.person_id=o.person_id
   LEFT JOIN ppw_promotion_talent_trust annual ON
    annual.world_id=o.world_id AND annual.promotion_id=o.promotion_id
    AND annual.person_id=o.person_id
   WHERE o.world_id=$1 AND o.person_id=$2 AND o.status='PENDING'
     ${preparing?"":"AND "+unreservedPromotionSql("o.world_id","o.promotion_id")}
     AND coalesce(o.final_week_index,o.submitted_week_index)<=$3
     AND o.ai_bundle_id IS NOT DISTINCT FROM $4::text
     ${preparing?`AND o.ai_bid=${preparing==="AI"} AND o.source_contract_id IS NULL AND o.final_week_index IS NULL AND o.submitted_week_index=0`:""}
   ORDER BY o.offer_id`,[worldId,personId,current,bundleId]);
  if(!bids.length)return {personId:personId,accepted:0,rejected:0};
  const people=await tx.query<ProfileRow>(peopleSql,[worldId,personId]);
  if(people.length!==1)throw new Error("Wrestler not found");
  const p=profile(people[0]!);
  const existing=await tx.query<ContractRow>(contractsSql,[worldId,personId]);
  const signed=existing.map(commitment);
  const activeHome=existing.find(c=>c.family==="EXCLUSIVE"&&c.start_week_index<=current&&c.expires_week_index>=current);
  const seed=String(clock[0]!.seed);
  const negotiation={worldId,worldSeed:seed,year:clock[0]!.year,week:clock[0]!.week};
  const rated=bids.map(b=>{
   validateOfferTerms(b.terms,b.submitted_week_index);
   if(b.media_reach===null)throw new Error("Original promotion media reach not imported");
   const mediaReach=b.media_reach;
   const scoreTerms=(terms:OfferTerms)=>marketOfferScore(p,terms,{
    personId,promotionId:b.promotion_id,decisionWeek:current,aiBidId:b.ai_bid?b.offer_id:undefined,
    seed,tier:b.tier,mediaReach,
    prior:b.has_history,trust:b.backstage_trust,renewal:!!b.source_contract_id,delegated:b.delegated,
    philosophy:b.booking_philosophy??null,activeExclusive:!!activeHome,
    sameCircuit:activeHome?.home_market_id!=null&&activeHome.home_market_id===b.home_market_id,
   });
   const tie=seededPromotionRank("ppw-contract-market",negotiation,"CONTRACT",personId,b.promotion_id);
   return {...b,score:scoreTerms(b.terms),scoreTerms,tie};
  }).sort((a,b)=>b.score-a.score||a.tie.localeCompare(b.tie)||a.offer_id.localeCompare(b.offer_id));
  const threshold=clock[0]!.offer_acceptance_threshold;
  const decisions:{id:string;status:"ACCEPTED"|"REJECTED";score:number;reason:string|null;counter?:OfferTerms}[]=[];
  const contractsToSign:{id:string;promotion:string;person:string;terms:OfferTerms}[]=[];
  const renewals:{source:string;promotion:string;person:string;offerId:string;terms:OfferTerms}[]=[];
  const charges=new Map<string,number>();
  const startAt=(t:OfferTerms,week:number)=>Math.max(t.startWeekIndex,week+(preparing?0:1));
  const validBid=(b:typeof rated[number],decisionWeek:number,commitments:ExistingCommitment[])=>{
   const t=b.terms,start=startAt(t,decisionWeek);
   if(!b.active||!b.ai_eligible)return "promotion unavailable";
   const weeklyCost=t.weeklyGuarantee+t.appearanceFee*t.dateEntitlement/t.termWeeks;
   if(b.ai_bid&&(weeklyCost>b.ai_expense_room*.24||4*weeklyCost+t.signingBonus>Number(b.cash)*.15))
    return "AI recruitment exceeds its budget";
   if(t.signingBonus>Math.max(0,Number(b.cash)))return "signing bonus exceeds current cash";
   if(b.score<threshold)return "offer utility below acceptance threshold";
   if(people[0]!.status==="RETIRED")return "wrestler retired";
   if(b.final_week_index===null&&t.startWeekIndex<current)return "offer start has passed";
   const source=b.source_contract_id?existing.find(c=>c.contract_id===b.source_contract_id&&!c.is_renewal):null;
   if(existing.some(c=>c.promotion_id===b.promotion_id&&c.let_expire&&
    c.start_week_index<=decisionWeek&&decisionWeek<=c.expires_week_index&&
    (c===source||(!b.source_contract_id&&t.family!=="ONE_OFF"&&start===c.expires_week_index+1))))
    return "promotion instructed the contract to expire";
   if(b.source_contract_id&&(!source||source.contract_id.startsWith("favour:")||source.status!=="SIGNED"||source.expires_week_index<decisionWeek
    ||t.startWeekIndex!==source.expires_week_index+1||t.family==="ONE_OFF"))
    return "renewal source is no longer available";
   return canAcceptTerms(p,{...t,startWeekIndex:start},commitments,decisionWeek);
  };
  // Keep the same acceptance order as settlement. Offers that can coexist
  // do not trigger a bidding war. Offers that lapse by the final lock cannot
  // enter it. Delegated offers retain their existing one-instruction scope.
  const competition=rated.filter(b=>!validBid(b,current,signed)).sort((a,b)=>
   Number(b.terms.family==="EXCLUSIVE")-Number(a.terms.family==="EXCLUSIVE"));
  const [leader,challenger]=competition;
  const window=(b:typeof rated[number],week:number):ExistingCommitment=>{
   const t=b.terms,start=startAt(t,week);
   return {contractId:b.offer_id,family:t.family,status:"SIGNED",
    remainingDates:t.family==="EXCLUSIVE"?null:t.dateEntitlement,
    startWeekIndex:start,expiresWeekIndex:start+t.termWeeks-1};
  };
  const finalists=preparing?[]:competition.filter(b=>!b.delegated&&b.final_week_index===null&&!validBid(b,current+1,signed));
  const closeFinal=leader&&challenger&&finalists.length===competition.length&&finalists.length>=2&&
   Math.abs(leader.score-challenger.score)<=3&&
   validBid(challenger,current,[...signed,window(leader,current)])&&
   validBid(challenger,current+1,[...signed,window(leader,current+1)]);
  const approachStart=expiringExclusiveStart(signed,current);
  const incumbent=bundleId===null&&approachStart!==null&&bids.every(b=>b.final_week_index===null)?
   existing.find(c=>!c.is_renewal&&c.human_controller&&c.family==="EXCLUSIVE"&&
    c.start_week_index<=current&&c.expires_week_index===approachStart-1&&
    finalists.some(b=>b.promotion_id!==c.promotion_id&&b.terms.family==="EXCLUSIVE"&&
     b.terms.startWeekIndex===approachStart)):undefined;
  if(incumbent||closeFinal){
   const finalIds=new Set((incumbent?competition:finalists).map(b=>b.offer_id));
   const declined=rated.filter(b=>!finalIds.has(b.offer_id)).map(b=>({
    id:b.offer_id,score:b.score,reason:validBid(b,current,signed),
   }));
   await tx.query(`UPDATE ppw_contract_offers SET final_week_index=$3,response_contract_id=$5,
    terms=jsonb_set(terms,'{startWeekIndex}',to_jsonb(greatest((terms->>'startWeekIndex')::integer,$3::integer)))
    WHERE world_id=$1 AND person_id=$2 AND offer_id=ANY($4::text[]) AND status='PENDING'`,
    [worldId,personId,current+1,[...finalIds],incumbent?.contract_id??null]);
   if(declined.length)await tx.query(`UPDATE ppw_contract_offers o SET status='REJECTED',
    resolved_utility=d.score,rejection_reason=d.reason
    FROM jsonb_to_recordset($2::jsonb) AS d(id text,score double precision,reason text)
    WHERE o.world_id=$1 AND o.offer_id=d.id AND o.status='PENDING'`,
    [worldId,JSON.stringify(declined)]);
   return {personId:personId,accepted:0,rejected:declined.length,decisions:[],finalWeekIndex:current+1};
  }
  const tryBid=(b:typeof rated[number])=>{
   const reason=validBid(b,current,signed);
   const t=b.terms;
   if(!reason){
    if(b.source_contract_id)renewals.push({source:b.source_contract_id,promotion:b.promotion_id,person:b.person_id,offerId:b.offer_id,terms:t});
    else contractsToSign.push({id:"offer:"+b.offer_id,promotion:b.promotion_id,person:b.person_id,terms:t});
    charges.set(b.promotion_id,(charges.get(b.promotion_id)??0)+t.signingBonus);
    signed.push(window(b,current));
   }
   decisions.push({id:b.offer_id,status:reason?"REJECTED":"ACCEPTED",score:b.score,reason});
  };
  // Prefer strongest acceptable exclusives before any overlapping limited bids,
  // as in original resolveContractOffers.
  for(const b of rated.filter(x=>x.terms.family==="EXCLUSIVE"))tryBid(b);
  for(const b of rated.filter(x=>x.terms.family!=="EXCLUSIVE"))tryBid(b);
  // Counter terms are presented for manual review. They never extend the
  // delegation or reserve a slot over a competing accepted offer.
  const ratedById=new Map(rated.map(b=>[b.offer_id,b]));
  for(const decision of decisions){
   const bid=ratedById.get(decision.id)!;
   if(!bid.delegated||decision.reason!=="offer utility below acceptance threshold")continue;
   const source=existing.find(c=>c.contract_id===bid.source_contract_id&&!c.is_renewal);
   if(!source||source.status!=="SIGNED"||source.expires_week_index<current||
    bid.terms.startWeekIndex!==source.expires_week_index+1||people[0]!.status==="RETIRED")continue;
   const counter={...bid.terms};
   if(counter.family==="EXCLUSIVE")counter.weeklyGuarantee=Math.min(1_000_000_000,Math.ceil(Math.max(1,counter.weeklyGuarantee)*1.18));
   else counter.appearanceFee=Math.min(1_000_000_000,Math.ceil(Math.max(1,counter.appearanceFee)*1.18));
   if(!canAcceptTerms(p,counter,signed,current)&&bid.scoreTerms(counter)>=threshold)decision.counter=counter;
  }
  // One batched mutation per table, independent of historical roster size.
  await tx.query(`UPDATE ppw_contract_offers o SET status=d.status,resolved_utility=d.score,
    rejection_reason=d.reason,counter_terms=d.counter FROM jsonb_to_recordset($2::jsonb)
    AS d(id text,status text,score double precision,reason text,counter jsonb)
    WHERE o.world_id=$1 AND o.offer_id=d.id AND o.status='PENDING'`,
    [worldId,JSON.stringify(decisions)]);
  if(contractsToSign.length)await tx.query(`INSERT INTO ppw_contracts
    (world_id,contract_id,person_id,promotion_id,family,status,remaining_dates,
      start_week_index,expires_week_index,date_entitlement,weekly_guarantee,appearance_fee,
      signing_bonus,role_expectation,creative_control)
    SELECT $1,v.id,v.person,v.promotion,v.family,'SIGNED',
      CASE WHEN v.family='EXCLUSIVE' THEN NULL ELSE v.entitlement END,
      v.start_week,v.start_week+v.term_weeks-1,v.entitlement,v.weekly,v.appearance,
      v.bonus,v.role,v.creative
    FROM jsonb_to_recordset($2::jsonb) AS v(id text,person text,promotion text,
     family text,start_week integer,term_weeks integer,entitlement integer,weekly bigint,
     appearance bigint,bonus bigint,role text,creative text)`,[worldId,JSON.stringify(contractsToSign.map(c=>({
      id:c.id,person:c.person,promotion:c.promotion,family:c.terms.family,
      start_week:startAt(c.terms,current),term_weeks:c.terms.termWeeks,
      entitlement:c.terms.dateEntitlement,weekly:c.terms.weeklyGuarantee,
      appearance:c.terms.appearanceFee,bonus:c.terms.signingBonus,
      role:c.terms.roleExpectation,creative:c.terms.creativeControl})))]);
  if(renewals.length) {
   const reserved=await tx.query<{contract_id:string}>(`SELECT contract_id FROM ppw_contract_renewal_proposals
     WHERE world_id=$1 AND contract_id=ANY($2::text[]) AND status IN ('ACCEPTED','PENDING') LIMIT 1`,
     [worldId,renewals.map(r=>r.source)]);
   if(reserved.length)throw new Error("Renewal already reserved");
   await tx.query(`INSERT INTO ppw_contract_renewal_proposals
     (world_id,proposal_id,contract_id,promotion_id,person_id,status,created_week_index,proposed_terms)
     SELECT $1,v.id,v.source,v.promotion,v.person,'ACCEPTED',$3,v.terms::jsonb
     FROM jsonb_to_recordset($2::jsonb) AS v(id text,source text,promotion text,person text,terms text)`,
     [worldId,JSON.stringify(renewals.map(r=>({id:"accepted:"+r.offerId,source:r.source,
       promotion:r.promotion,person:r.person,terms:JSON.stringify({
       family:r.terms.family,termWeeks:r.terms.termWeeks,dateEntitlement:r.terms.dateEntitlement,
       weeklyGuarantee:r.terms.weeklyGuarantee,appearanceFee:r.terms.appearanceFee,
       roleExpectation:r.terms.roleExpectation,creativeControl:r.terms.creativeControl,
       signingBonus:0})}))),current]);
  }
  if(charges.size)await tx.query(`UPDATE ppw_promotions p SET cash=p.cash-v.amount
   FROM jsonb_to_recordset($2::jsonb) AS v(promotion text,amount bigint)
   WHERE p.world_id=$1 AND p.promotion_id=v.promotion`,
   [worldId,JSON.stringify([...charges].map(([promotion,amount])=>({promotion,amount})))]);
  const accepted=decisions.filter(d=>d.status==="ACCEPTED");
  if(accepted.length)await tx.query(`INSERT INTO ppw_ledger_events(world_id,year,week,event_type,payload)
    SELECT $1,$2,$3,'CONTRACT_SIGNED',v.payload::jsonb
    FROM jsonb_to_recordset($4::jsonb) AS v(payload text)`,
    [worldId,clock[0]!.year,clock[0]!.week,JSON.stringify(accepted.map(d=>({
      payload:JSON.stringify({offerId:d.id,personId:personId,
      promotionId:rated.find(b=>b.offer_id===d.id)!.promotion_id,
      signingBonus:rated.find(b=>b.offer_id===d.id)!.terms.signingBonus})})))]);
  const contested=accepted.flatMap(result=>{
   const winner=rated.find(b=>b.offer_id===result.id)!;
   if(winner.ai_bid||winner.terms.family!=="EXCLUSIVE"||winner.source_contract_id)return [];
   return competition.filter(other=>!other.ai_bid&&other.promotion_id!==winner.promotion_id&&
    other.terms.family==="EXCLUSIVE"&&!other.source_contract_id&&
    decisions.some(decision=>decision.id===other.offer_id&&decision.status==="REJECTED")&&
    !!canAcceptTerms(p,{...other.terms,startWeekIndex:startAt(other.terms,current)},[...existing.map(commitment),window(winner,current)],current))
    .map(rival=>({offer:result.id,winner:winner.promotion_id,rival:rival.promotion_id}));
  });
  await recordContestedRecruitment(tx,worldId,current,contested);
  return {personId:personId,accepted:accepted.length,rejected:decisions.length-accepted.length,
   decisions};
}

export function resolveAiBundleOffers(pool:TransactionPool,input:{
 worldId:string;bundleId:string;requestId:string;expectedRevision:number;weekIndex:number;
}){
 return applyWorldCommand(pool,{...input,playerId:"system",commandType:"RESOLVE_AI_BUNDLE",
  execute:async tx=>{
   const pending=await tx.query<{person_id:string;competing:boolean}>(`
    SELECT o.person_id,EXISTS(SELECT 1 FROM ppw_contract_offers other
     WHERE other.world_id=o.world_id AND other.person_id=o.person_id AND other.status='PENDING'
      AND other.ai_bundle_id IS DISTINCT FROM o.ai_bundle_id
      AND coalesce(other.final_week_index,other.submitted_week_index)<=$3) AS competing
    FROM ppw_contract_offers o WHERE o.world_id=$1 AND o.ai_bundle_id=$2 AND o.ai_bid
     AND o.status='PENDING' AND o.submitted_week_index=$3
    ORDER BY o.person_id LIMIT 3`,[input.worldId,input.bundleId,input.weekIndex]);
   if(!pending.length)return {accepted:0,rejected:0};
   if(pending.length===2&&!pending.some(x=>x.competing)){
    await tx.query("SAVEPOINT ai_team_offer",[]);
    const a=await resolvePersonOffers(tx,input.worldId,pending[0]!.person_id,input.bundleId);
    const b=await resolvePersonOffers(tx,input.worldId,pending[1]!.person_id,input.bundleId);
    if(a.accepted===1&&b.accepted===1){
     await tx.query("RELEASE SAVEPOINT ai_team_offer",[]);
     return {accepted:2,rejected:0};
    }
    await tx.query("ROLLBACK TO SAVEPOINT ai_team_offer",[]);
    await tx.query("RELEASE SAVEPOINT ai_team_offer",[]);
   }
   await tx.query(`UPDATE ppw_contract_offers SET status='WITHDRAWN',
    rejection_reason='team agreement could not be completed together'
    WHERE world_id=$1 AND ai_bundle_id=$2 AND status='PENDING'`,[input.worldId,input.bundleId]);
   return {accepted:0,rejected:pending.length};
  }});
}
