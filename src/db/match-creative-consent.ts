import {foundingHomeActiveSql,otherExclusiveSql} from "./founding-guest-rights.js";
import {incidentRestrictedSql} from "./backstage-incident-availability.js";
import {verifyProposedTournamentFixture} from "./tournament-booking.js";
import {guestRightExistsSql} from "./talent-sharing.js";
import type {SqlRows} from "./world-operations.js";
import {standingCoveredConcerns} from "./standing-programme-review.js";
import {normalizeBookableMatch} from "../domain/bookable-match.js";
import {contractAvailability} from "../domain/contract-availability.js";
import {championshipRuleError,type HeritageRule} from "../domain/championship-heritage-rule.js";
export type CreativeReviewShow={reviewRules?:ReadonlyMap<string,HeritageRule|null>;showId:string;promotionId:string;weekIndex:number;slots:readonly {slot_id:string;kind:string;payload:unknown}[];reviewCast?:ReadonlySet<string>;checkStanding?:boolean};
import {buildCreativeConcerns,creativeApprovalRequired,creativeDiscussion,finishAlternatives,creativeMatchSignature,
 type CreativeConcern,type CreativeContract,type CreativeRight}
 from "../domain/match-creative-consent.js";
export {creativeApprovalRequired};
type Row={history?:string|null;person_id:string;contract_id:string;promotion_id:string;name:string;
 creative_control:CreativeRight;role_expectation:string;morale:number|null;
 fatigue:number|null;contract_priorities:CreativeContract["priorities"];
 start_week_index:number;expires_week_index:number;guest_borrowers:string[]|null;
 parent_borrowers:string[]|null};
export async function creativeReviewsInTransaction(tx:SqlRows,worldId:string,
 shows:readonly CreativeReviewShow[]):Promise<CreativeConcern[]>{
 const active=shows.filter(x=>x.slots.some(s=>s.kind==="MATCH"));
 if(!active.length)return [];
 const people=[...new Set(active.flatMap(show=>show.slots.flatMap(slot=>{
  if(slot.kind!=="MATCH")return [];
  const m=slot.payload as {participants?:{personId?:string}[]};
  return Array.isArray(m?.participants)?m.participants.flatMap(p=>
   typeof p?.personId==="string"?[p.personId]:[]):[];
 })))];
 if(people.length>3000)throw new Error("Too many booked wrestlers");
 const weeks=active.map(x=>x.weekIndex);
 const maxWeek=Math.max(...weeks),minWeek=Math.min(...weeks);
 const contracts=await tx.query<Row>([
  "SELECT c.person_id,c.contract_id,c.promotion_id,p.name,",
  "COALESCE(renewal.terms->>'creativeControl',c.creative_control) AS creative_control,",
  "COALESCE(renewal.terms->>'roleExpectation',c.role_expectation) AS role_expectation,",
  "p.morale,p.fatigue,p.contract_priorities,",
  active.some(s=>s.reviewCast)?`(SELECT CASE
    WHEN r.status='PROMISED' THEN 'There is still an open promise.'
    WHEN r.status='BROKEN' THEN 'Our last agreement fell through.'
    WHEN r.status='FULFILLED' THEN 'You kept our last agreement.'
    WHEN r.kind='LOSS_STREAK' AND r.decision='TALK' THEN 'We spoke about my losing run.'
    END FROM ppw_backstage_requests r JOIN ppw_worlds w USING(world_id)
    WHERE r.world_id=c.world_id AND r.person_id=c.person_id AND r.promotion_id=c.promotion_id
    AND r.responded_week_index BETWEEN (w.year-1)*52+w.week-13 AND (w.year-1)*52+w.week-1
    ORDER BY r.responded_week_index DESC,r.request_id LIMIT 1) AS history,`:"",
  "CASE WHEN renewal.terms IS NOT NULL THEN c.expires_week_index+1 ELSE c.start_week_index END AS start_week_index,",
  "CASE WHEN renewal.terms IS NOT NULL THEN c.expires_week_index+(renewal.terms->>'termWeeks')::integer ELSE c.expires_week_index END AS expires_week_index,",
  "guest.borrowers AS guest_borrowers,parent_aff.borrowers AS parent_borrowers FROM ppw_contracts c",
  "JOIN ppw_people p ON p.world_id=c.world_id AND p.person_id=c.person_id",
  "LEFT JOIN LATERAL (",
  " SELECT r.proposed_terms AS terms FROM ppw_contract_renewal_proposals r",
  " WHERE r.world_id=c.world_id AND r.contract_id=c.contract_id AND r.status='ACCEPTED'",
  " AND $4 BETWEEN c.expires_week_index+1 AND c.expires_week_index+(r.proposed_terms->>'termWeeks')::integer",
  " ORDER BY r.proposal_id LIMIT 1",
  ") renewal ON c.expires_week_index<$5",
  `LEFT JOIN LATERAL (
   SELECT array_agg(DISTINCT request.promotion_id) AS borrowers
   FROM unnest($2::text[],$6::integer[]) request(promotion_id,week_index)
   WHERE ${guestRightExistsSql("c","request.promotion_id","request.week_index")}
  ) guest ON true`,
  "LEFT JOIN LATERAL (",
  " SELECT array_agg(DISTINCT a.promotion_id) AS borrowers",
  " FROM ppw_wrestler_promotion_affiliations a",
  " JOIN ppw_promotions target ON target.world_id=a.world_id AND target.promotion_id=a.promotion_id",
  " WHERE a.world_id=c.world_id AND a.person_id=c.person_id",
  " AND a.promotion_id=ANY($2::text[]) AND a.basis='PARENT_COMPANY'",
  " AND target.parent_promotion_id=c.promotion_id",
  ") parent_aff ON c.promotion_id<>ALL($2::text[])",
  "WHERE c.world_id=$1 AND (c.promotion_id=ANY($2::text[]) OR guest.borrowers IS NOT NULL OR parent_aff.borrowers IS NOT NULL)",
  "AND c.person_id=ANY($3::text[]) AND c.status='SIGNED'",
  "AND COALESCE(renewal.terms->>'creativeControl',c.creative_control)<>'NONE'",
  "AND (CASE WHEN renewal.terms IS NOT NULL THEN c.expires_week_index+1 ELSE c.start_week_index END)<=$4",
  "AND (CASE WHEN renewal.terms IS NOT NULL THEN c.expires_week_index+(renewal.terms->>'termWeeks')::integer ELSE c.expires_week_index END)>=$5",
  "ORDER BY c.person_id,c.contract_id LIMIT 3001"
 ].join(" "),[worldId,active.map(x=>x.promotionId),
  people,maxWeek,minWeek,weeks]);
 if(contracts.length>3000)throw new Error("Creative contract limit exceeded");
 const scoped=(show:CreativeReviewShow):CreativeContract[]=>{
  const bookedContracts=new Set(show.slots.filter(s=>s.kind==="MATCH")
   .flatMap(s=>normalizeBookableMatch(s.payload).participants.map(p=>p.contractId)));
  return contracts.filter(c=>(c.promotion_id===show.promotionId||
   (c.guest_borrowers?.includes(show.promotionId)||c.parent_borrowers?.includes(show.promotionId))&&
    bookedContracts.has(c.contract_id))&&
   c.start_week_index<=show.weekIndex&&c.expires_week_index>=show.weekIndex)
   .map(c=>({promotionId:show.promotionId,personId:c.person_id,
    contractId:c.contract_id,name:c.name,creativeControl:c.creative_control,
    roleExpectation:c.role_expectation,morale:c.morale,fatigue:c.fatigue,
    priorities:c.contract_priorities}));
 };
 const concerns=active.flatMap(show=>buildCreativeConcerns(
  show.showId,show.promotionId,show.slots.filter(x=>x.kind==="MATCH")
   .map(x=>({slotId:x.slot_id,payload:x.payload})),scoped(show)));
 if(!concerns.some(x=>x.requiresConsent))return concerns;
 const proposals=new Map<CreativeConcern,{finish:"PROTECTED_FINISH"|"FLASH_PIN";signatures:string[]}[]>();
 for(const concern of concerns){
  const show=active.find(s=>s.showId===concern.showId)!;
  if(!show.reviewCast||!concern.requiresConsent)continue;
  const match=normalizeBookableMatch(show.slots.find(s=>s.slot_id===concern.slotId)!.payload);
  const terms=scoped(show).find(c=>c.contractId===concern.contractId)!;
  const own=contracts.find(c=>c.contract_id===terms.contractId&&c.promotion_id===show.promotionId);
  if(own)concern.discussion=creativeDiscussion(match,terms,own.history);
  if(match.participants.some(p=>!show.reviewCast!.has(p.contractId)))continue;
  proposals.set(concern,finishAlternatives(match,concern.personId).flatMap(finish=>{
   const next=normalizeBookableMatch({...match,plannedFinish:finish});
   if(next.championshipId&&(!show.reviewRules?.has(next.championshipId)||
    championshipRuleError(show.reviewRules.get(next.championshipId),next)))return [];
   const required=buildCreativeConcerns(show.showId,show.promotionId,[{slotId:concern.slotId,payload:next}],scoped(show));
   return {finish,signatures:required.filter(c=>c.requiresConsent).map(c=>
    creativeMatchSignature(show.showId,c.slotId,c.personId,c.contractId,next))};
  }));
 }
 const standing=await standingCoveredConcerns(tx,worldId,active,concerns);
 const decisions=await tx.query<{show_id:string;slot_id:string;
  person_id:string;contract_id:string;signature:string;
  decision:"APPROVED"|"DECLINED"}>([
  "SELECT show_id,slot_id,person_id,contract_id,signature,decision",
  "FROM ppw_match_creative_consents WHERE world_id=$1",
  "AND show_id=ANY($2::text[]) AND signature=ANY($3::text[])",
  "ORDER BY show_id,slot_id,person_id LIMIT 3001"
 ].join(" "),[worldId,[...new Set(active.map(x=>x.showId))],
  [...new Set([...concerns.filter(x=>x.requiresConsent).map(x=>x.signature),
    ...[...proposals.values()].flatMap(values=>values.flatMap(v=>v.signatures))])]]);
 if(decisions.length>3000)throw new Error("Creative decisions limit exceeded");
 const key=(x:{showId:string;slotId:string;personId:string;
  contractId:string;signature:string})=>[
   x.showId,x.slotId,x.personId,x.contractId,x.signature].join(":");
 const declined=new Set(decisions.filter(d=>d.decision==="DECLINED").map(d=>d.signature));
 const found=new Map(decisions.map(x=>[key({
  showId:x.show_id,slotId:x.slot_id,personId:x.person_id,
  contractId:x.contract_id,signature:x.signature}),x.decision]));
 return concerns.map(x=>{
  const standingKey=[x.showId,x.slotId,x.personId,x.contractId].join("\u0001");
  if(x.reason==="MATCH_APPROVAL"&&standing.has(standingKey))
   return {...x,decision:"APPROVED" as const,
    approvalSource:"STANDING_PROGRAMME" as const};
  const exact=found.get(key(x));
  return {...x,decision:exact??x.decision,
   ...(exact==="DECLINED"&&proposals.has(x)?{alternatives:proposals.get(x)!
    .filter(p=>!p.signatures.some(s=>declined.has(s))).map(p=>p.finish)}:{}),
   ...(exact?{approvalSource:"EXACT_MATCH" as const}:{})};
 });
}
import type {TransactionPool} from "./transaction.js";
import {applyWorldCommand} from "./world-commands.js";
import {creativeDecisionScore} from "../domain/match-creative-consent.js";
export async function requestMatchCreativeConsent(pool:TransactionPool,input:{
 worldId:string;promotionId:string;showId:string;slotId:string;personId:string;
 playerId:string;requestId:string;expectedRevision:number;proposedMatch?:unknown;
}){
 if(![input.worldId,input.promotionId,input.showId,input.slotId,
  input.personId,input.playerId,input.requestId].every(s=>
   typeof s==="string"&&s.trim().length>0&&s.length<=200))
  throw new Error("Invalid creative agreement request");
 return applyWorldCommand(pool,{
  worldId:input.worldId,playerId:input.playerId,requestId:input.requestId,
  expectedRevision:input.expectedRevision,requiresOpenWeek:true,
  commandType:"REQUEST_MATCH_CREATIVE_CONSENT",
  execute:async tx=>{
   const drafts=await tx.query<{year:number;week:number;is_current_week:boolean}>([
    "SELECT d.year,d.week,(d.year=w.year AND d.week=w.week) AS is_current_week",
    "FROM ppw_booking_drafts d",
    "JOIN ppw_worlds w ON w.world_id=d.world_id",
    "JOIN ppw_promotion_controls c ON c.world_id=d.world_id AND c.promotion_id=d.promotion_id",
    "AND c.player_id=$4 AND c.active",
    "JOIN ppw_memberships m ON m.world_id=c.world_id AND m.player_id=c.player_id",
    "AND m.status='ACTIVE'",
    "JOIN ppw_promotions p ON p.world_id=d.world_id AND p.promotion_id=d.promotion_id",
    "AND p.lifecycle='ACTIVE'",
    "WHERE d.world_id=$1 AND d.promotion_id=$2 AND d.draft_id=$3",
    "AND d.status='DRAFT' AND d.lock_ready_fingerprint IS NULL",
    "AND (d.year-1)*52+d.week-1 BETWEEN (w.year-1)*52+w.week-1 AND (w.year-1)*52+w.week+5",
    "AND w.phase IN ('OPEN','UPDATING') AND w.next_lock_at>clock_timestamp()"
   ].join(" "),[input.worldId,input.promotionId,input.showId,input.playerId]);
   if(drafts.length!==1)throw new Error("This show card is not open for wrestler agreements");
    const showWeek=(drafts[0]!.year-1)*52+drafts[0]!.week-1;
    const isCurrentWeek=drafts[0]!.is_current_week;
    // The unsaved script is validated but not booked; authorization is bound
    // to an exact slot/person/contract/script fingerprint at final confirmation.
    const proposed=input.proposedMatch===undefined?null:normalizeBookableMatch(input.proposedMatch);
    if(proposed){
     const people=proposed.participants;
     if(!people.some(p=>p.personId===input.personId))
      throw new Error("Wrestler is not part of the proposed match");
     const rights=await tx.query<{person_id:string;contract_id:string;family:string;
      remaining_dates:number|null;start_week_index:number;expires_week_index:number;
      status:string;booking_division:string|null;exclusive_elsewhere:boolean;injured:boolean}>([
      "SELECT c.person_id,c.contract_id,COALESCE(renewal.terms->>'family',c.family) AS family,",
      "CASE WHEN renewal.terms IS NOT NULL THEN CASE WHEN renewal.terms->>'family'='EXCLUSIVE' THEN NULL ELSE (renewal.terms->>'dateEntitlement')::integer END ELSE c.remaining_dates END AS remaining_dates,",
      "CASE WHEN renewal.terms IS NOT NULL THEN c.expires_week_index+1 ELSE c.start_week_index END AS start_week_index,",
      "CASE WHEN renewal.terms IS NOT NULL THEN c.expires_week_index+(renewal.terms->>'termWeeks')::integer ELSE c.expires_week_index END AS expires_week_index,",
      "p.status,p.booking_division,",
      `NOT ${foundingHomeActiveSql("c","$5")} OR EXISTS(SELECT 1 FROM ppw_contracts rival WHERE rival.world_id=c.world_id`,
      "AND rival.person_id=c.person_id AND rival.promotion_id<>c.promotion_id",
      "AND rival.status='SIGNED' AND rival.family='EXCLUSIVE'",
      `AND rival.expires_week_index>=$5 AND ${otherExclusiveSql("c","rival")}) AS exclusive_elsewhere,`,
      "EXISTS(SELECT 1 FROM ppw_medical_absences med WHERE med.world_id=c.world_id",
      "AND med.person_id=c.person_id AND med.status='ACTIVE'",
      "AND med.injured_week_index<$5 AND med.cleared_week_index>$5) AS injured",
      "FROM ppw_contracts c JOIN ppw_people p ON p.world_id=c.world_id",
      "AND p.person_id=c.person_id",
      "LEFT JOIN LATERAL (SELECT r.proposed_terms AS terms FROM ppw_contract_renewal_proposals r",
      " WHERE r.world_id=c.world_id AND r.contract_id=c.contract_id AND r.status='ACCEPTED'",
      " AND $5 BETWEEN c.expires_week_index+1 AND c.expires_week_index+(r.proposed_terms->>'termWeeks')::integer",
      " ORDER BY r.proposal_id LIMIT 1) renewal ON TRUE",
      `WHERE c.world_id=$1 AND (c.promotion_id=$2 OR ($7 AND ${guestRightExistsSql("c","$2","$5","$6")}) OR EXISTS (`,
      "SELECT 1 FROM ppw_wrestler_promotion_affiliations a",
      "JOIN ppw_promotions target ON target.world_id=a.world_id AND target.promotion_id=a.promotion_id",
      "WHERE a.world_id=c.world_id AND a.person_id=c.person_id",
      "AND a.promotion_id=$2 AND a.basis='PARENT_COMPANY' AND target.parent_promotion_id=c.promotion_id))",
      "AND c.status='SIGNED' AND c.contract_id=ANY($3::text[])",
      `AND NOT ${incidentRestrictedSql("c.world_id","c.person_id","$5")}`,
      "AND c.person_id=ANY($4::text[]) LIMIT 101"
     ].join(" "),[input.worldId,input.promotionId,people.map(p=>p.contractId),
      people.map(p=>p.personId),showWeek,input.showId,isCurrentWeek]);
     if(rights.length>100)throw new Error("Too many wrestler agreements");
     const divisions=new Set<string>();
     for(const p of people){
      const c=rights.find(c=>c.person_id===p.personId&&c.contract_id===p.contractId);
      if(!c||c.status!=="ACTIVE"||c.injured||c.exclusive_elsewhere||
       !contractAvailability({
        family:c.family as "ONE_OFF"|"LIMITED_NON_EXCLUSIVE"|"EXCLUSIVE",
        status:"SIGNED",startWeekIndex:c.start_week_index,
        expiresWeekIndex:c.expires_week_index,
        remainingDates:c.remaining_dates,currentWeekIndex:showWeek
       }).available)
       throw new Error("Proposed wrestler lacks eligible contract rights for this show");
      if(c.booking_division)divisions.add(c.booking_division);
     }
     if(divisions.size!==1)throw new Error("Proposed match divisions do not match");
     if(proposed.tournamentId)await verifyProposedTournamentFixture(tx,input,proposed);
    }
    const slots=proposed?[{slot_id:input.slotId,kind:"MATCH",payload:proposed}]:
     await tx.query<{slot_id:string;kind:string;payload:unknown}>(
    "SELECT slot_id,kind,payload FROM ppw_card_slots"+
    " WHERE world_id=$1 AND draft_id=$2 AND slot_id=$3 AND kind='MATCH'",
    [input.worldId,input.showId,input.slotId]);
   if(slots.length!==1)throw new Error("Save the complete match first");
   const concerns=await creativeReviewsInTransaction(tx,input.worldId,[{
    showId:input.showId,promotionId:input.promotionId,
    weekIndex:showWeek,slots
   }]);
   const issue=concerns.find(x=>x.personId===input.personId&&x.requiresConsent);
   if(!issue)throw new Error("No contractual approval is needed for this wrestler");
    if(proposed&&proposed.participants.find(p=>p.personId===input.personId)?.contractId!==
       issue.contractId)
     throw new Error("Use the currently signed creative-control contract for this wrestler");
   if(issue.decision!=="NOT_REQUESTED")return {slotId:input.slotId,
    personId:input.personId,decision:issue.decision,existing:true};
   const rows=await tx.query<{morale:number|null;fatigue:number|null;
    contract_priorities:{role:number;loyalty:number}|null;
    role_expectation:string}>([
    "SELECT p.morale,p.fatigue,p.contract_priorities,",
    "COALESCE(renewal.terms->>'roleExpectation',c.role_expectation) AS role_expectation",
    "FROM ppw_contracts c JOIN ppw_people p",
    "ON p.world_id=c.world_id AND p.person_id=c.person_id",
    "LEFT JOIN LATERAL (SELECT r.proposed_terms AS terms FROM ppw_contract_renewal_proposals r",
    " WHERE r.world_id=c.world_id AND r.contract_id=c.contract_id AND r.status='ACCEPTED'",
    " AND $5 BETWEEN c.expires_week_index+1 AND c.expires_week_index+(r.proposed_terms->>'termWeeks')::integer",
    " ORDER BY r.proposal_id LIMIT 1) renewal ON TRUE",
    "WHERE c.world_id=$1 AND c.contract_id=$2 AND c.person_id=$3",
    `AND (c.promotion_id=$4 OR ($7 AND ${guestRightExistsSql("c","$4","$5","$6")}) OR EXISTS (`,
    "SELECT 1 FROM ppw_wrestler_promotion_affiliations a",
    "JOIN ppw_promotions target ON target.world_id=a.world_id AND target.promotion_id=a.promotion_id",
    "WHERE a.world_id=c.world_id AND a.person_id=c.person_id",
    "AND a.promotion_id=$4 AND a.basis='PARENT_COMPANY' AND target.parent_promotion_id=c.promotion_id))",
    "AND c.status='SIGNED'"
   ].join(" "),[input.worldId,issue.contractId,input.personId,input.promotionId,showWeek,input.showId,isCurrentWeek]);
   if(rows.length!==1)throw new Error("Creative contract expired");
   const c=rows[0]!;
   const exactMatch=normalizeBookableMatch(slots[0]!.payload);
   const side=exactMatch.sides.find(side=>side.participants.some(person=>person.personId===input.personId));
   const cleanDefeat=!!side&&exactMatch.scriptedWinnerSide!==null&&side.sideId!==exactMatch.scriptedWinnerSide&&
    ["CLEAN_PIN","SUBMISSION"].includes(exactMatch.plannedFinish);
   const score=creativeDecisionScore({
    promotionId:input.promotionId,personId:input.personId,contractId:issue.contractId,
    name:issue.name,creativeControl:"FULL_APPROVAL",
    roleExpectation:c.role_expectation,morale:c.morale,fatigue:c.fatigue,
    priorities:c.contract_priorities
   },issue.reason,{cleanDefeat});
   const decision=score>=55?"APPROVED" as const:"DECLINED" as const;
   const wrote=await tx.query<{decision:string}>([
    "INSERT INTO ppw_match_creative_consents",
    "(world_id,show_id,slot_id,person_id,contract_id,signature,decision,score,decided_week_index)",
    "VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)",
    "ON CONFLICT DO NOTHING RETURNING decision"
   ].join(" "),[input.worldId,input.showId,input.slotId,input.personId,
    issue.contractId,issue.signature,decision,score,
    (drafts[0]!.year-1)*52+drafts[0]!.week-1]);
   if(wrote.length===0)throw new Error("Creative agreement already recorded");
   return {slotId:input.slotId,personId:input.personId,decision,existing:false};
  }
 });
}
