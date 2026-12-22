import {strongestWant} from "../domain/contract-talk.js";
import {rightHandColumn,rightHandView,type RightHandRow} from "./right-hand.js";
import type {RenewalStrategy} from "../domain/delegated-renewal.js";
import type {OfferTerms} from "../domain/contract-economics.js";
import {agreedNextTermSql,expiryInstructionSql} from "./contract-renewal-status-sql.js";
import {weekDateRangeSql} from "./week-date-sql.js";
import type {TransactionPool} from "./transaction.js";
import {withSqlClient} from "./postgres.js";
import {contractDeskEntry} from "../domain/contract-desk.js";
import {serviceCapacityDatesPerWeek,purchasedDateLimits,maxPurchasedDates,maxExclusiveTermWeeks,
 minimumExclusiveWeeklyGuarantee,unpackSignedCommitments,type CompactSignedCommitment,type Stage}
 from "../domain/contract-economics.js";
import {forecastTalentBudget} from "../domain/talent-budget.js";
import {worldStaff} from "../domain/world-staff.js";
import {sameTermsRenewal} from "../domain/renewal-terms.js";
import type {ContractAvailabilityInput} from "../domain/contract-availability.js";

/** One consistent World-clock snapshot, including pending negotiations.
 * No client-supplied week, and no second unguarded roster request. */
export async function readContractDesk(
 pool:TransactionPool,worldId:string,playerId:string,promotionId:string,
){
 if(!worldId||!playerId||!promotionId)throw new Error("Invalid contract desk identity");
 return withSqlClient(pool,async tx=>{
  const auth=await tx.query<{year:number;week:number;preparation_week:number|null;
   revision:string|number;can_edit:boolean;cash:string;
   world_seed:string;manager_id:string|null;
    weekly_media_income:string|null;weekly_sponsor_income:string|null;
    weekly_fixed_overhead:string|null;staff_payroll:string;
    plan_weekly_wage_limit:string|null;
    plan_show_talent_limit:string|null;plan_cash_reserve:string|null;
    has_talent_manager:boolean;right_hand:RightHandRow|null}>(`
   SELECT w.year,w.week,w.preparation_week,w.revision,w.seed::text AS world_seed,p.cash::text,
    ${rightHandColumn("w","p.promotion_id","$2","'CONTRACT'")},
     (SELECT employee.staff_id FROM ppw_staff_employments employee
      WHERE employee.world_id=p.world_id AND employee.promotion_id=p.promotion_id
       AND employee.role='TALENT_MANAGER' AND employee.status='ACTIVE'
       AND employee.start_week_index<=(w.year-1)*52+w.week-1
       AND employee.expires_week_index>=(w.year-1)*52+w.week-1
      ORDER BY employee.staff_id LIMIT 1) AS manager_id,
     p.weekly_media_income::text,p.weekly_sponsor_income::text,
     p.weekly_fixed_overhead::text,
     plan.weekly_wage_limit::text AS plan_weekly_wage_limit,
     plan.show_talent_limit::text AS plan_show_talent_limit,
     plan.cash_reserve::text AS plan_cash_reserve,
     EXISTS(SELECT 1 FROM ppw_staff_employments manager
      WHERE manager.world_id=p.world_id AND manager.promotion_id=p.promotion_id
       AND manager.role='TALENT_MANAGER' AND manager.status='ACTIVE'
       AND manager.start_week_index<=(w.year-1)*52+w.week-1
       AND manager.expires_week_index>=(w.year-1)*52+w.week-1) AS has_talent_manager,
     COALESCE((SELECT sum(e.weekly_salary) FROM ppw_staff_employments e
      WHERE e.world_id=p.world_id AND e.promotion_id=p.promotion_id AND e.status='ACTIVE'
      AND e.start_week_index<=(w.year-1)*52+w.week-1
      AND e.expires_week_index>=(w.year-1)*52+w.week-1),0)::text AS staff_payroll,
    (w.phase IN ('OPEN','UPDATING') AND w.next_lock_at>clock_timestamp()) AS can_edit
   FROM ppw_worlds w
   JOIN ppw_promotion_controls c ON c.world_id=w.world_id
   JOIN ppw_memberships m ON m.world_id=c.world_id AND m.player_id=c.player_id
   JOIN ppw_promotions p ON p.world_id=c.world_id AND p.promotion_id=c.promotion_id
   LEFT JOIN ppw_promotion_spending_plans plan
    ON plan.world_id=p.world_id AND plan.promotion_id=p.promotion_id
   WHERE w.world_id=$1 AND c.player_id=$2 AND c.promotion_id=$3
     AND c.active AND m.status='ACTIVE' AND p.lifecycle='ACTIVE'`,
   [worldId,playerId,promotionId]);
  if(auth.length!==1)throw new Error("Promotion access denied");
  const currentWeekIndex=(auth[0]!.year-1)*52+auth[0]!.week-1;
  const managerId=auth[0]!.manager_id;
  const talentManager=managerId?
   worldStaff(auth[0]!.world_seed).find(m=>m.staffId===managerId)??{
    staffId:managerId,name:"Talent Manager",insight:55
   }:null;
  const contracts=await tx.query<{
   contract_id:string;person_id:string;name:string;
   family:ContractAvailabilityInput["family"];status:ContractAvailabilityInput["status"];
   remaining_dates:number|null;expires_week_index:number;start_week_index:number;
   date_entitlement:number|null;weekly_guarantee:string;appearance_fee:string;signing_bonus:string;
   creative_control:string;role_expectation:string;
   popularity:number|null;recognition:number|null;morale:number|null;
   career_stage:string|null;in_ring_quality:number|null;match_craft:number|null;
   presentation:number|null;stamina:number|null;fatigue:number|null;weekly_service_capacity:number|null;
   other_commitments:CompactSignedCommitment[]|null;
   backstage_contract_request_id:string|null;next_term_start:number|null;
   response_open:boolean;let_expire:boolean;priorities:unknown;last_promise:string|null;
  }>(`
   SELECT c.contract_id,c.person_id,p.name,c.family,c.status,
     c.remaining_dates,c.expires_week_index,c.start_week_index,c.date_entitlement,c.weekly_guarantee,
     c.appearance_fee,c.signing_bonus,c.creative_control,c.role_expectation,
     p.popularity,p.recognition,p.morale,p.career_stage,p.in_ring_quality,
     p.match_craft,p.presentation,p.stamina,p.fatigue,p.weekly_service_capacity,p.contract_priorities AS priorities,
     (SELECT m.kind FROM ppw_backstage_memories m WHERE m.world_id=c.world_id
       AND m.promotion_id=c.promotion_id AND m.person_id=c.person_id
       AND m.kind IN ('PROMISE_KEPT','PROMISE_BROKEN') AND m.occurred_week_index BETWEEN $3-26 AND $3
      ORDER BY m.occurred_week_index DESC,m.memory_id DESC LIMIT 1) AS last_promise,
     (SELECT jsonb_agg(jsonb_build_array(other.family='EXCLUSIVE',other.remaining_dates,other.start_week_index,other.expires_week_index))
      FROM ppw_signed_service_windows other WHERE other.world_id=c.world_id AND other.person_id=c.person_id
       AND other.contract_id<>c.contract_id AND other.status='SIGNED' AND other.expires_week_index>=$3) AS other_commitments,
     (${agreedNextTermSql("c")}) AS next_term_start,
     EXISTS(${expiryInstructionSql("c")}) AS let_expire,
     EXISTS(SELECT FROM ppw_contract_offers bid
      WHERE bid.world_id=c.world_id AND bid.response_contract_id=c.contract_id
       AND bid.status='PENDING' AND bid.final_week_index=$3
       AND bid.promotion_id<>c.promotion_id) AS response_open,
     (SELECT request_id FROM ppw_backstage_requests r
      WHERE r.world_id=c.world_id AND r.promotion_id=c.promotion_id
        AND r.person_id=c.person_id AND r.kind='CONTRACT'
        AND r.decision='EXPLORE_RENEWAL' AND r.status='ANSWERED'
        AND r.responded_week_index BETWEEN greatest(0,$3-12) AND $3
        AND r.created_week_index>=greatest(0,$3-26)
      ORDER BY r.created_week_index DESC,r.request_id DESC LIMIT 1)
       AS backstage_contract_request_id
   FROM ppw_contracts c JOIN ppw_people p
     ON p.world_id=c.world_id AND p.person_id=c.person_id
   WHERE c.world_id=$1 AND c.promotion_id=$2 AND c.status='SIGNED'
   ORDER BY c.expires_week_index,p.name,c.contract_id LIMIT 200`,
   [worldId,promotionId,currentWeekIndex]);
  const requests=await tx.query<{
   request_id:string;contract_id:string;person_id:string;
   additional_dates:number;additional_payment:string|number;
   status:string;created_week_index:number;
  }>(`
   SELECT request_id,contract_id,person_id,additional_dates,additional_payment,status,created_week_index
   FROM ppw_contract_date_requests
   WHERE world_id=$1 AND promotion_id=$2 AND status='PENDING'
   ORDER BY created_week_index,request_id LIMIT 200`,
   [worldId,promotionId]);
  type RenewalRow={proposal_id:string;contract_id:string;person_id:string;
   status:string;created_week_index:number;proposed_terms:unknown};
  type DateDecisionRow={event_id:string|number;year:number;week:number;
   contract_id:string;person_id:string;name:string;
   status:"ACCEPTED"|"REJECTED";additional_dates:number;
   additional_payment:string|number};
  // Both short histories share the fourth bounded read: no sixth Neon query.
  type DelegationRow={request_id:string;contract_id:string;person_name:string;strategy:RenewalStrategy;
   status:"QUEUED"|"UNABLE";created_week_index:number};
  const [deskHistory]=await tx.query<{renewals:RenewalRow[];delegations:DelegationRow[];
   date_decisions:DateDecisionRow[]}>(`
   SELECT coalesce((SELECT jsonb_agg(to_jsonb(r)
    ORDER BY r.created_week_index,r.proposal_id)
    FROM (SELECT proposal_id,contract_id,person_id,status,
      created_week_index,proposed_terms
     FROM ppw_contract_renewal_proposals
     WHERE world_id=$1 AND promotion_id=$2 AND status IN ('PENDING','ACCEPTED')
     ORDER BY created_week_index,proposal_id LIMIT 200) r),
    '[]'::jsonb) AS renewals,
    coalesce((SELECT jsonb_agg(to_jsonb(q) ORDER BY q.created_week_index DESC,q.request_id)
     FROM (SELECT d.request_id,d.contract_id,p.name AS person_name,d.strategy,d.status,d.created_week_index
      FROM ppw_delegated_contract_renewals d JOIN ppw_contracts c USING(world_id,contract_id)
      JOIN ppw_people p ON p.world_id=c.world_id AND p.person_id=c.person_id
      WHERE d.world_id=$1 AND d.promotion_id=$2 AND d.owner_player_id=$4
       AND (d.status='QUEUED' OR (d.status='UNABLE' AND d.created_week_index BETWEEN greatest(0,$3-12) AND $3))
      ORDER BY d.created_week_index DESC,d.request_id LIMIT 200) q),'[]'::jsonb) AS delegations,
    coalesce((SELECT jsonb_agg(to_jsonb(d) ORDER BY d.event_id DESC)
      FROM (SELECT e.event_id,e.year,e.week,
    e.payload->>'contractId' AS contract_id,
    e.payload->>'personId' AS person_id,person.name,
    e.payload->>'status' AS status,
    (e.payload->>'additionalDates')::integer AS additional_dates,
    (e.payload->>'additionalPayment')::bigint AS additional_payment
   FROM ppw_ledger_events e
   JOIN ppw_people person ON person.world_id=e.world_id
    AND person.person_id=e.payload->>'personId'
   WHERE e.world_id=$1 AND e.event_type='CONTRACT_EXTRA_DATES_DECIDED'
    AND e.payload->>'promotionId'=$2
    AND ${weekDateRangeSql("e","greatest(0,$3-25)","$3")}
   ORDER BY e.event_id DESC LIMIT 20) d),
      '[]'::jsonb) AS date_decisions`,
    [worldId,promotionId,currentWeekIndex,playerId]);
  const renewalRecords=deskHistory?.renewals??[];
  const delegations=deskHistory?.delegations??[];
  const queuedRenewals=new Set(delegations.filter(item=>item.status==="QUEUED").map(item=>item.contract_id));
   const renewals=renewalRecords.filter(r=>r.status==='PENDING');
   const arrangedIds=new Set(renewalRecords.filter(r=>r.status==='ACCEPTED').map(r=>r.contract_id));
  const dateDecisions=deskHistory?.date_decisions??[];
  // The very same fifth SQL read now includes recent decisions, allowing Home's
  // contract news to lead into a meaningful detail view without extra reads.
  const offers=await tx.query<{offer_id:string;person_id:string;person_name:string;
   source_contract_id:string|null;terms:unknown;submitted_week_index:number;final_week_index:number|null;final_terms_revised:boolean;
   status:"PENDING"|"ACCEPTED"|"REJECTED";rejection_reason:string|null;counter_terms:OfferTerms|null;strategy:RenewalStrategy|null}>(`
   SELECT o.offer_id,o.person_id,p.name AS person_name,o.source_contract_id,
    o.terms,o.submitted_week_index,o.final_week_index,o.final_terms_revised,
    o.status,o.rejection_reason,o.counter_terms,q.strategy
   FROM ppw_contract_offers o JOIN ppw_people p
    ON p.world_id=o.world_id AND p.person_id=o.person_id
   LEFT JOIN ppw_delegated_contract_renewals q ON q.world_id=o.world_id AND q.request_id=o.offer_id
   WHERE o.world_id=$1 AND o.promotion_id=$2 AND NOT o.handover_private
    AND (o.status='PENDING' OR
     (o.status IN ('ACCEPTED','REJECTED') AND coalesce(o.final_week_index,o.submitted_week_index)
       BETWEEN greatest(0,$3::integer-3) AND $3::integer))
   ORDER BY CASE WHEN o.status='PENDING' THEN 0 ELSE 1 END,
    o.submitted_week_index DESC,o.offer_id DESC LIMIT 200`,
   [worldId,promotionId,currentWeekIndex]);
  const pendingOffers=offers.filter(o=>o.status==="PENDING");
  const awaitingRenewalOfferIds=new Set(pendingOffers
   .map(o=>o.source_contract_id).filter((id):id is string=>id!==null));
  const decidedOffers=offers.filter(o=>o.status!=="PENDING").slice(0,8);
  const awaitingSameTermsIds=new Set(renewals.map(r=>r.contract_id));
  const byContract=new Map(contracts.map(c=>[c.contract_id,c]));
  const roster=contracts.map(c=>{
   const entry=contractDeskEntry({
    contractId:c.contract_id,personId:c.person_id,name:c.name,
    family:c.family,status:c.status,remainingDates:c.remaining_dates,
    expiresWeekIndex:c.expires_week_index,startWeekIndex:c.start_week_index,currentWeekIndex});
   // A signed next term removes expiry work; an outstanding offer removes
   // the duplicate "renew now" alarm but cannot pretend a contract is signed.
   const pendingTerms=awaitingRenewalOfferIds.has(c.contract_id)||
    awaitingSameTermsIds.has(c.contract_id)||queuedRenewals.has(c.contract_id);
   if(c.contract_id.startsWith("favour:"))return {...entry,renewalEligible:false};
   if(c.let_expire)return {...entry,needsAttention:entry.reason==="NO_DATES",renewalEligible:false};
   return c.next_term_start!==null?{...entry,expiringSoon:false,
    needsAttention:entry.reason==="NO_DATES",renewalEligible:false}:
    pendingTerms?{...entry,expiringSoon:false,
     needsAttention:entry.reason==="NO_DATES",renewalEligible:false}:entry;
  });
  const finance={
   cash:Number(auth[0]!.cash),staffPayroll:Number(auth[0]!.staff_payroll),
   weeklyMediaIncome:auth[0]!.weekly_media_income===null?null:Number(auth[0]!.weekly_media_income),
   weeklySponsorIncome:auth[0]!.weekly_sponsor_income===null?null:Number(auth[0]!.weekly_sponsor_income),
   weeklyFixedOverhead:auth[0]!.weekly_fixed_overhead===null?null:Number(auth[0]!.weekly_fixed_overhead)
  };
  const talentBudget=forecastTalentBudget(contracts.map(c=>({
    personId:c.person_id,contractId:c.contract_id,status:c.status,family:c.family,
    startWeekIndex:c.start_week_index,expiresWeekIndex:c.expires_week_index,
    remainingDates:c.remaining_dates,weeklyGuarantee:Number(c.weekly_guarantee),
    appearanceFee:Number(c.appearance_fee)
   })),currentWeekIndex,finance);
   const pendingIds=new Set(requests.map(q=>q.contract_id));
  const renewalIds=new Set(renewals.map(q=>q.contract_id));
  return {
   ...rightHandView(auth[0]!.right_hand),
   currentWeekIndex,year:auth[0]!.year,week:auth[0]!.week,
   ...(auth[0]!.preparation_week&&{preparationWeek:auth[0]!.preparation_week}),
    talentBudget,hasTalentManager:auth[0]!.has_talent_manager,
    talentManager,
    renewalBudget:talentManager?{
     cash:finance.cash,weeklyStaffPayroll:finance.staffPayroll,
     weeklyIncome:finance.weeklyMediaIncome===null||finance.weeklySponsorIncome===null?
      null:finance.weeklyMediaIncome+finance.weeklySponsorIncome,
     weeklyOverhead:finance.weeklyFixedOverhead,weeklyGuarantees:talentBudget.currentGuarantees,
     weeklyWageLimit:auth[0]!.plan_weekly_wage_limit===null?null:Number(auth[0]!.plan_weekly_wage_limit),
     cashReserve:auth[0]!.plan_cash_reserve===null?null:Number(auth[0]!.plan_cash_reserve),
     showTalentLimit:auth[0]!.plan_show_talent_limit===null?null:Number(auth[0]!.plan_show_talent_limit)
    }:null,
    spendingPlan:auth[0]!.plan_weekly_wage_limit===null?null:{
     weeklyWageLimit:Number(auth[0]!.plan_weekly_wage_limit),
     showTalentLimit:Number(auth[0]!.plan_show_talent_limit),
     cashReserve:Number(auth[0]!.plan_cash_reserve)},
   worldRevision:Number(auth[0]!.revision),canEdit:auth[0]!.can_edit,
   roster:roster.map(c=>{const cost=byContract.get(c.contractId)!;
    const commitments=unpackSignedCommitments(cost.other_commitments);
    const renewalStart=cost.expires_week_index+1;
    const exclusiveLimit=maxExclusiveTermWeeks(renewalStart,commitments);
    const service=cost.stamina!=null&&cost.fatigue!=null&&cost.career_stage?
     {careerStage:cost.career_stage as Stage,stamina:cost.stamina,fatigue:cost.fatigue,
      weeklyServiceCapacity:cost.weekly_service_capacity}:null;
    const renewalLimits=service?purchasedDateLimits(service,renewalStart,commitments,currentWeekIndex):null;
    const sameTerms=sameTermsRenewal({
     family:cost.family,status:cost.status,startWeekIndex:cost.start_week_index,
     expiresWeekIndex:cost.expires_week_index,dateEntitlement:cost.date_entitlement,
     weeklyGuarantee:Number(cost.weekly_guarantee),appearanceFee:Number(cost.appearance_fee),
     roleExpectation:cost.role_expectation,creativeControl:cost.creative_control
    });
    const estimatedWeeklyValue=Math.max(500,Math.round(
     (500+(cost.recognition??50)*50+(cost.popularity??50)*30+
      ((cost.in_ring_quality??50)+(cost.match_craft??50)+
       (cost.presentation??50))*25/3)*
      (cost.career_stage==="SPECIAL_ATTRACTION"?1.35:
       cost.career_stage==="VETERAN"?1.1:
       cost.career_stage==="PROSPECT"?.75:1)));
    const knownValue=cost.career_stage!==null&&[cost.recognition,cost.popularity,cost.in_ring_quality,
     cost.match_craft,cost.presentation].every(value=>value!==null);
    const sameTermsUnavailableReason=!sameTerms?"The current agreement needs a new negotiated package.":
     sameTerms.family==="EXCLUSIVE"&&sameTerms.termWeeks>exclusiveLimit?
      "Another signed commitment overlaps this renewal.":
     sameTerms.family==="EXCLUSIVE"&&knownValue&&
      sameTerms.weeklyGuarantee<minimumExclusiveWeeklyGuarantee(estimatedWeeklyValue)?
      "The current guarantee is below the minimum for a new exclusive agreement.":
     sameTerms.family!=="EXCLUSIVE"&&
      (renewalLimits?.[sameTerms.termWeeks-1]??Infinity)<sameTerms.dateEntitlement?
      "This renewal asks for more dates than the wrestler can deliver.":
     null;
    const density=commitments.filter(other=>other.startWeekIndex<=cost.expires_week_index+52&&
     other.expiresWeekIndex>=cost.expires_week_index+1).reduce((sum,other)=>sum+
      (other.family==="EXCLUSIVE"?1:Math.max(0,other.remainingDates??0)/
       Math.max(1,other.expiresWeekIndex-Math.max(currentWeekIndex,other.startWeekIndex)+1)),0);
    return {...c,
    startWeekIndex:cost.start_week_index,
    dateEntitlement:cost.date_entitlement,weeklyGuarantee:Number(cost.weekly_guarantee),
    appearanceFee:Number(cost.appearance_fee),signingBonus:Number(cost.signing_bonus),
    roleExpectation:cost.role_expectation,creativeControl:cost.creative_control,
    popularity:cost.popularity,recognition:cost.recognition,morale:cost.morale,
    careerStage:cost.career_stage,estimatedWeeklyValue,
    talk:{wants:strongestWant(cost.priorities),
     promise:cost.last_promise==="PROMISE_BROKEN"?"BROKEN" as const:
      cost.last_promise==="PROMISE_KEPT"?"KEPT" as const:null},
    nextTermServiceDensity:cost.stamina!==null&&cost.fatigue!==null&&
     ["PROSPECT","PRIME","VETERAN","SPECIAL_ATTRACTION"].includes(cost.career_stage??"")?
      Math.max(0,serviceCapacityDatesPerWeek({careerStage:cost.career_stage as Stage,
       stamina:cost.stamina,fatigue:cost.fatigue})-density):null,
    renewalDateLimits:renewalLimits,sameTermsUnavailableReason,
    maxAdditionalDates:cost.stamina!=null&&cost.fatigue!=null&&cost.career_stage?
     Math.max(0,maxPurchasedDates({careerStage:cost.career_stage as Stage,stamina:cost.stamina,fatigue:cost.fatigue,weeklyServiceCapacity:cost.weekly_service_capacity},currentWeekIndex,c.weeksRemaining,commitments,currentWeekIndex)-(c.remainingDates??0)):null,
    renewalExclusiveTermLimit:exclusiveLimit,
    nextTermHasOverlap:exclusiveLimit<52,
    ...(cost.let_expire&&{letExpire:true as const}),
    pendingNegotiation:pendingIds.has(c.contractId),
    pendingRenewal:renewalIds.has(c.contractId),
    pendingRenewalOffer:awaitingRenewalOfferIds.has(c.contractId),
    renewalArranged:arrangedIds.has(c.contractId)||cost.next_term_start!==null,
    nextTermStart:cost.next_term_start,delegatedRenewalQueued:queuedRenewals.has(c.contractId),
    ...(cost.response_open&&{rightToRespond:true}),
    backstageContractConversationId:cost.backstage_contract_request_id};}),
   requests:requests.map(q=>({...q,additional_payment:Number(q.additional_payment)})),
   renewals,offers:pendingOffers,delegations,
   dateDecisions:dateDecisions.map(d=>({id:"contract-dates:"+d.event_id,
    contractId:d.contract_id,personId:d.person_id,name:d.name,status:d.status,
    additionalDates:d.additional_dates,additionalPayment:Number(d.additional_payment),
    year:d.year,week:d.week})),
   resolvedOffers:decidedOffers.map(o=>({offerId:o.offer_id,
    personId:o.person_id,name:o.person_name,status:o.status,
    sourceContractId:o.source_contract_id,strategy:o.strategy,counterTerms:o.counter_terms,
    submittedWeekIndex:o.submitted_week_index,
    // Never surface database rejection codes as wrestler dialogue.
    reason:o.rejection_reason==="existing exclusive contract blocks outside work"||
     o.rejection_reason==="exclusive offer overlaps another signed contract"?
      "Another exclusive commitment prevents the deal.":
     o.rejection_reason==="service capacity exceeded"?
      "Their current schedule cannot accommodate the dates.":
      null})),
   summary:{
    signed:roster.length,expiringSoon:roster.filter(c=>c.expiringSoon).length,
    noDates:roster.filter(c=>c.reason==="NO_DATES").length,
    backstageContractDiscussions:contracts.filter(c=>c.backstage_contract_request_id!==null).length,
    pendingNegotiations:requests.length,
    pendingRenewals:renewals.length,pendingOffers:pendingOffers.length,
    weeklyGuarantees:talentBudget.currentGuarantees,
   },
  };
 });
}
