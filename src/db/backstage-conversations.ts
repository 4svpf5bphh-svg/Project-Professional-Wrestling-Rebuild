import {settleStorySql} from "./story-commitments.js";
import {publishCareerAnnouncementOutcomes} from "./public-career-commitment.js";
import {promisedManagerSceneSql,titlePromiseTargetSql} from "./backstage-promise-sql.js";
import {weekDateRangeSql} from "./week-date-sql.js";
import {characterManagerRights} from "./character-managers.js";
import {crowdFollowingSql,sustainedFollowing} from "./crowd-following.js";
/** Private wrestler correspondence, generated only at World publication. */
import type {SqlRows} from "./world-operations.js";
import type {TransactionPool} from "./transaction.js";
import {applyWorldCommand,canonicalCommandFingerprint} from "./world-commands.js";
import {withSqlClient,withSqlEffect} from "./postgres.js";
import {backstageDecisionEffect,type BackstageKind,type BackstageDecision}
 from "../domain/backstage-conversations.js";
export interface BackstageDecisionInput {
 worldId:string;promotionId:string;playerId:string;requestId:string;
 expectedRevision:number;conversationId:string;decision:BackstageDecision;
}
export async function decideBackstageRequest(pool:TransactionPool,i:BackstageDecisionInput){
 if(![i.worldId,i.promotionId,i.playerId,i.requestId,i.conversationId]
  .every(x=>typeof x==="string"&&x.length>0&&x.length<=200))
  throw new Error("Invalid Backstage command");
 return applyWorldCommand(pool,{worldId:i.worldId,playerId:i.playerId,
  requestId:i.requestId,expectedRevision:i.expectedRevision,
  commandType:"BACKSTAGE_DECISION",requiresOpenWeek:true,
  execute:async tx=>{
   const found=await tx.query<{person_id:string;related_person_id:string|null;
    kind:BackstageKind;year:number;week:number;morale:number|null;
    source_contract_id:string|null;expires_week_index:number|null;promised_title:string|null;requested_manager:string|null}>([
    "SELECT r.person_id,r.related_person_id,r.kind,w.year,w.week,p.morale,",
    "r.source_contract_id,cdeal.expires_week_index,r.management_context->>'managerId' AS requested_manager,",
    `CASE WHEN $5='PROMISE_TITLE_MATCH' THEN (${titlePromiseTargetSql("r")}) END AS promised_title`,
    "FROM ppw_backstage_requests r JOIN ppw_worlds w ON w.world_id=r.world_id",
    "JOIN ppw_people p ON p.world_id=r.world_id AND p.person_id=r.person_id",
    "JOIN ppw_promotion_controls c ON c.world_id=r.world_id",
    "AND c.promotion_id=r.promotion_id AND c.player_id=$4 AND c.active",
    "JOIN ppw_memberships m ON m.world_id=c.world_id",
    "AND m.player_id=c.player_id AND m.status='ACTIVE'",
    "JOIN ppw_promotions promo ON promo.world_id=r.world_id",
    "AND promo.promotion_id=r.promotion_id AND promo.lifecycle='ACTIVE'",
    "LEFT JOIN ppw_contracts cdeal ON cdeal.world_id=r.world_id",
    "AND cdeal.contract_id=r.source_contract_id",
    "WHERE r.world_id=$1 AND r.request_id=$2 AND r.promotion_id=$3",
    "AND r.status='PENDING' AND (p.status='ACTIVE'",
    "OR (r.kind='MEDICAL_SUPPORT' AND p.status='INJURED'))",
    "AND EXISTS(SELECT 1 FROM ppw_contracts deal",
    "WHERE deal.world_id=r.world_id AND deal.promotion_id=r.promotion_id",
    "AND deal.person_id=r.person_id AND deal.status='SIGNED'",
    "AND deal.start_week_index<=(w.year-1)*52+w.week-1",
    "AND deal.expires_week_index>=(w.year-1)*52+w.week-1",
    "AND ($5::text <> 'EXPLORE_MENTORSHIP'",
    "OR deal.family='EXCLUSIVE' OR deal.remaining_dates IS NULL",
    "OR deal.remaining_dates>0))",
    "FOR UPDATE OF r"
   ].join(" "),[i.worldId,i.conversationId,i.promotionId,i.playerId,i.decision]);
   if(found.length!==1)throw new Error("Wrestler request unavailable or already answered");
   const r=found[0]!,effect=backstageDecisionEffect(r.kind,i.decision);
   const weekIndex=(r.year-1)*52+r.week-1;
   if(i.decision==="PROMISE_TITLE_MATCH"&&!r.promised_title)
    throw new Error("This championship opportunity is no longer available");
   let deadline:null|number=null;
   let promiseContract:string|null=null;
   if(effect.promise){
    // A promise is a choice with a real deliverable. Zero-date and expiring
    // contracts cannot be used to manufacture an impossible booking debt.
    // This narrow read runs only when the booker actually makes a promise.
    const eligible=await tx.query<{contract_id:string;expires_week_index:number}>([
     "SELECT contract_id,expires_week_index FROM ppw_contracts",
     "WHERE world_id=$1 AND promotion_id=$2 AND person_id=$3",
     "AND status='SIGNED' AND start_week_index<=$4",
     "AND expires_week_index>$4",
     "AND (family='EXCLUSIVE' OR remaining_dates>0)",
     "AND ($5::text IS NULL OR contract_id=$5)",
     "ORDER BY expires_week_index DESC,contract_id LIMIT 1"
    ].join(" "),[i.worldId,i.promotionId,r.person_id,weekIndex,r.source_contract_id]);
    if(eligible.length!==1)
     throw new Error("Cannot promise a booking without remaining contracted dates and a future week");
    deadline=Math.min(weekIndex+(i.decision==="PROMISE_FEATURED"||i.decision==="PROMISE_TITLE_MATCH"?4:2),
     eligible[0]!.expires_week_index);
    promiseContract=eligible[0]!.contract_id;
    if(i.decision==="PROMISE_SEGMENT"&&r.requested_manager){
     const [manager]=await tx.query<{end:number}>(`
      SELECT max(c.expires_week_index) AS end FROM ppw_contracts c JOIN ppw_people p USING(world_id,person_id)
      WHERE c.world_id=$1 AND c.promotion_id=$2 AND c.person_id=$3 AND p.status='ACTIVE'
       AND c.status='SIGNED' AND c.start_week_index<=$4 AND c.expires_week_index>$4
       AND (c.family='EXCLUSIVE' OR c.remaining_dates>0)`,[i.worldId,i.promotionId,r.requested_manager,weekIndex]);
     if(!manager?.end)throw new Error("The requested manager has no remaining contracted dates for that promise");
     deadline=Math.min(deadline,manager.end);
    }
   }
   if(i.decision==="EXPLORE_MENTORSHIP"&&!r.related_person_id)
    throw new Error("Mentorship requires a named prospect");
   if((i.decision==="EXPLORE_TEAM"||i.decision==="EXPLORE_RIVALRY"||
      i.decision==="EXPLORE_MENTORSHIP")&&
     r.related_person_id){
    const partner=await tx.query<{contract_id:string}>([
     "SELECT c.contract_id FROM ppw_contracts c",
     "JOIN ppw_people p ON p.world_id=c.world_id AND p.person_id=c.person_id",
     "WHERE c.world_id=$1 AND c.promotion_id=$2 AND c.person_id=$3",
     "AND c.status='SIGNED' AND p.status='ACTIVE'",
     "AND c.start_week_index<=$4 AND c.expires_week_index>=$4",
     "AND (c.family='EXCLUSIVE' OR c.remaining_dates IS NULL",
     "OR c.remaining_dates>0) LIMIT 1"
    ].join(" "),[i.worldId,i.promotionId,r.related_person_id,weekIndex]);
    if(!partner.length)throw new Error("Proposed wrestler is no longer contracted");
   }
   // A role-specific featured promise must be tied to the original active
   // contract, and must leave at least one World week to deliver.
   if(i.decision==="PROMISE_FEATURED"&&
     (!r.source_contract_id||r.expires_week_index===null||
      r.expires_week_index<=weekIndex))
    throw new Error("Featured booking promise requires a continuing contract");
   const changed=await tx.query<{request_id:string}>([
    "UPDATE ppw_backstage_requests SET status=$4,decision=$5,",
    "responded_week_index=$6,due_week_index=$7,",
    "source_contract_id=coalesce(source_contract_id,$8),promised_championship_id=$9",
    "WHERE world_id=$1 AND request_id=$2 AND promotion_id=$3 AND status='PENDING'",
    "RETURNING request_id"
   ].join(" "),[i.worldId,i.conversationId,i.promotionId,
    effect.status,i.decision,weekIndex,deadline,effect.promise?promiseContract:null,r.promised_title]);
   if(changed.length!==1)throw new Error("Backstage request changed");
   // A reply starts the commitment. Certified follow-through settles trust.
   await tx.query([
    "INSERT INTO ppw_ledger_events(world_id,year,week,event_type,payload)",
    "VALUES($1,$2,$3,'BACKSTAGE_RESPONSE',",
    "jsonb_build_object('promotionId',$4::text,'personId',$5::text,",
    "'conversationId',$6::text,'decision',$7::text))"
   ].join(" "),[i.worldId,r.year,r.week,i.promotionId,r.person_id,
    i.conversationId,i.decision]);
   return {conversationId:i.conversationId,personId:r.person_id,
    status:effect.status,decision:i.decision,
    dueWeekIndex:effect.promise?deadline:null,
    moraleDelta:0};
  }});
}
export interface BackstageRestProposalInput {
 worldId:string;promotionId:string;playerId:string;personId:string;
 requestId:string;expectedRevision:number;weeks:1|2;
}
/** Manager-initiated rest discussion reusing the authoritative AGREE_REST
 * promise, Head Booker exclusion, morale/omission protection and World Lock
 * settlement. No invented injury or morale arithmetic. */
export async function proposeBackstageRest(pool:TransactionPool,i:BackstageRestProposalInput){
 if(![i.worldId,i.promotionId,i.playerId,i.personId,i.requestId]
  .every(x=>typeof x==="string"&&x.length>0&&x.length<=200)||
  (i.weeks!==1&&i.weeks!==2))
  throw new Error("Invalid Backstage rest proposal");
 return applyWorldCommand(pool,{worldId:i.worldId,playerId:i.playerId,
  requestId:i.requestId,expectedRevision:i.expectedRevision,
  commandType:"BACKSTAGE_REST_PROPOSAL",requiresOpenWeek:true,
  requestFingerprint:canonicalCommandFingerprint({promotionId:i.promotionId,personId:i.personId,weeks:i.weeks}),
  execute:async tx=>{
   const found=await tx.query<{year:number;week:number;contract_id:string;
    expires_week_index:number;fatigue:number|null;
    career_stage:string|null;injured:boolean;active_rest_due:number|null;
    pending_rest:boolean;recent_rest_discussion:boolean}>([
    "SELECT w.year,w.week,deal.contract_id,deal.expires_week_index,",
    "p.fatigue,p.career_stage,",
    "EXISTS(SELECT 1 FROM ppw_medical_absences med WHERE med.world_id=w.world_id",
    "AND med.person_id=p.person_id AND med.status='ACTIVE'",
    "AND med.cleared_week_index>(w.year-1)*52+w.week-1) AS injured,",
    "(SELECT max(rest.due_week_index) FROM ppw_backstage_requests rest",
    "WHERE rest.world_id=w.world_id AND rest.promotion_id=promo.promotion_id",
    "AND rest.person_id=p.person_id AND rest.decision='AGREE_REST'",
    "AND rest.status='PROMISED' AND rest.due_week_index>=(w.year-1)*52+w.week-1) AS active_rest_due,",
    "EXISTS(SELECT 1 FROM ppw_backstage_requests pend WHERE pend.world_id=w.world_id",
    "AND pend.promotion_id=promo.promotion_id AND pend.person_id=p.person_id",
    "AND pend.kind='REST_REQUEST' AND pend.status='PENDING') AS pending_rest,",
    "EXISTS(SELECT 1 FROM ppw_backstage_requests prev WHERE prev.world_id=w.world_id",
    "AND prev.promotion_id=promo.promotion_id AND prev.person_id=p.person_id",
    "AND prev.kind='REST_REQUEST' AND NOT prev.handover_private",
    "AND prev.created_week_index>=(w.year-1)*52+w.week-9) AS recent_rest_discussion",
    "FROM ppw_worlds w JOIN ppw_promotion_controls c ON c.world_id=w.world_id",
    "AND c.promotion_id=$2 AND c.player_id=$3 AND c.active",
    "JOIN ppw_memberships m ON m.world_id=c.world_id AND m.player_id=c.player_id AND m.status='ACTIVE'",
    "JOIN ppw_promotions promo ON promo.world_id=w.world_id AND promo.promotion_id=$2 AND promo.lifecycle='ACTIVE'",
    "JOIN ppw_people p ON p.world_id=w.world_id AND p.person_id=$4 AND p.status='ACTIVE'",
    "JOIN LATERAL (SELECT contract_id,expires_week_index FROM ppw_contracts",
    "WHERE world_id=w.world_id AND promotion_id=promo.promotion_id AND person_id=p.person_id",
    "AND status='SIGNED' AND start_week_index<=(w.year-1)*52+w.week-1",
    "AND expires_week_index>(w.year-1)*52+w.week-1",
    "AND (family='EXCLUSIVE' OR remaining_dates>0)",
    "ORDER BY expires_week_index DESC,contract_id LIMIT 1) deal ON true",
    "WHERE w.world_id=$1"
   ].join(" "),[i.worldId,i.promotionId,i.playerId,i.personId]);
   if(found.length!==1)
    throw new Error("Rest discussions require an active contracted wrestler with a continuing deal");
   const r=found[0]!;
   const weekIndex=(r.year-1)*52+r.week-1;
   if(r.injured)throw new Error("This wrestler is already sidelined on medical clearance");
   if(r.active_rest_due!==null)throw new Error("An agreed rest period is already active for this wrestler");
   if(r.pending_rest)throw new Error("Reply to the wrestler's open rest request in this thread");
   if(r.recent_rest_discussion)throw new Error("You have already discussed rest with this wrestler recently");
   const veteran=r.career_stage==="VETERAN"||r.career_stage==="SPECIAL_ATTRACTION";
   // Match the workload thresholds used for wrestler-initiated rest.
   const declined=(r.fatigue??0)<(veteran?48:65);
   const endWeek=weekIndex+i.weeks;
   if(endWeek>r.expires_week_index)throw new Error("The contract ends before this rest period. Choose a shorter break.");
   const dueWeekIndex=declined?null:endWeek;
   const status=declined?"DECLINED" as const:"PROMISED" as const;
   const decision=declined?"DECLINE" as const:"AGREE_REST" as const;
   const reason=declined?"MANAGER_INITIATED_REST_DECLINED":"MANAGER_INITIATED_REST";
   const stage=r.career_stage&&["PROSPECT","PRIME","VETERAN","SPECIAL_ATTRACTION"].includes(r.career_stage)?r.career_stage:null;
   await tx.query([
    "INSERT INTO ppw_backstage_requests(",
    "world_id,request_id,promotion_id,person_id,kind,created_week_index,",
    "status,decision,responded_week_index,due_week_index,source_contract_id,",
    "assessment_reason,trust_delta,read_week_index,career_stage_at_request,personality_voice)",
    "VALUES($1,$2,$3,$4,'REST_REQUEST',$5,$6,$7,$5,$8,$9,$10,0,$5,$11,false)"
   ].join(" "),[i.worldId,i.requestId,i.promotionId,i.personId,weekIndex,
    status,decision,dueWeekIndex,r.contract_id,reason,stage]);
   await tx.query([
    "INSERT INTO ppw_ledger_events(world_id,year,week,event_type,payload)",
    "VALUES($1,$2,$3,'BACKSTAGE_REST_PROPOSAL',",
    "jsonb_build_object('promotionId',$4::text,'personId',$5::text,",
    "'conversationId',$6::text,'decision',$7::text,'status',$8::text,'dueWeekIndex',$9::integer))"
   ].join(" "),[i.worldId,r.year,r.week,i.promotionId,i.personId,
    i.requestId,decision,status,dueWeekIndex]);
   return {conversationId:i.requestId,personId:i.personId,status,decision,
    dueWeekIndex,agreed:!declined,moraleDelta:0};
  }});
}
/** Match/promo commitments only resolve against authoritative completed
 * results. Stat progression from the actual show already happened elsewhere.
 * Broken words affect promotion-specific trust. Kept words can reward it
 * once per eight weeks and raise morale at most once across all employers.
 */
/** MPR11.9 3.6b: up to two locker-room friends of a wrestler who work for
 * the same promotion: close personal affinity, or a trusted, familiar
 * working partner. Used by the settlement ripple and the Right Hand note. */
export function lockerFriendsSql(world:string,promotion:string,person:string,weekIndex:string){
 return `SELECT friend.person_id,friend.name FROM ppw_wrestler_relationships rel
  JOIN ppw_people friend ON friend.world_id=rel.world_id
   AND friend.person_id=CASE WHEN rel.person_a_id=${person} THEN rel.person_b_id ELSE rel.person_a_id END
  WHERE rel.world_id=${world} AND (rel.person_a_id=${person} OR rel.person_b_id=${person})
   AND (rel.affinity>=35 OR (rel.professional_trust>=70 AND rel.familiarity>=40))
   AND friend.status<>'RETIRED'
   AND EXISTS(SELECT 1 FROM ppw_contracts deal WHERE deal.world_id=rel.world_id AND deal.promotion_id=${promotion}
    AND deal.person_id=friend.person_id AND deal.status='SIGNED'
    AND ${weekIndex} BETWEEN deal.start_week_index AND deal.expires_week_index)
  ORDER BY greatest(rel.affinity,rel.professional_trust-35) DESC,friend.person_id LIMIT 2`;
}
export async function settleBackstagePromises(tx:SqlRows,worldId:string,weekIndex:number){
 const rows=await tx.query<{request_id:string;promotion_id:string;person_id:string;
  status:string;assessment_reason:string;trust_delta:number;public_title?:boolean}>([
  "WITH promises AS (",
  "SELECT r.request_id,r.promotion_id,r.person_id,r.decision,r.responded_week_index,",
  "r.due_week_index,r.source_contract_id,r.promised_role,",
  "r.decision<>'PROMISE_TITLE_MATCH' OR EXISTS(SELECT 1 FROM ppw_championships title",
  "WHERE title.world_id=r.world_id AND title.promotion_id=r.promotion_id",
  "AND title.championship_id=r.promised_championship_id AND title.status='ACTIVE') AS title_available,",
  "CASE WHEN r.decision='AGREE_REST' THEN r.due_week_index<=$2 AND NOT EXISTS(",
  "SELECT FROM ppw_show_resolutions cert JOIN ppw_completed_shows done USING(world_id,show_id)",
  "WHERE cert.world_id=r.world_id AND cert.promotion_id=r.promotion_id",
  "AND cert.resolved_week_index BETWEEN r.responded_week_index+1 AND r.due_week_index",
  "AND cert.appearance_person_ids ? r.person_id) ELSE EXISTS(SELECT 1 FROM ppw_completed_shows sh",
  "JOIN ppw_card_slots s ON s.world_id=sh.world_id AND s.draft_id=sh.show_id",
  "LEFT JOIN ppw_completed_show_matches match ON match.world_id=sh.world_id",
  "AND match.show_id=sh.show_id AND match.match_id=s.slot_id",
  "LEFT JOIN ppw_completed_show_segments segment ON segment.world_id=sh.world_id",
  "AND segment.show_id=sh.show_id AND segment.slot_id=s.slot_id",
  "WHERE sh.world_id=r.world_id AND sh.promotion_id=r.promotion_id",
  `AND ${weekDateRangeSql("sh","r.responded_week_index","least($2,r.due_week_index)")}`,
  "AND s.payload->'participants' @> jsonb_build_array(",
  "CASE WHEN r.decision='PROMISE_FEATURED' THEN",
  "jsonb_build_object('personId',r.person_id,'contractId',r.source_contract_id)",
  "ELSE jsonb_build_object('personId',r.person_id) END)",
  "AND CASE WHEN r.decision='PROMISE_SEGMENT' THEN",
  "s.kind='SEGMENT' AND segment.slot_id IS NOT NULL",
  "AND segment.authored_outcome='HAPPENS'",
  `AND ${promisedManagerSceneSql("r","s")}`,
  "WHEN r.decision='PROMISE_FEATURED' THEN",
  "s.kind='MATCH' AND match.match_id IS NOT NULL AND",
  "(SELECT count(*) FROM ppw_completed_show_matches other",
  "WHERE other.world_id=sh.world_id AND other.show_id=sh.show_id",
  "AND other.position>match.position)",
  "<=CASE WHEN r.promised_role='MAIN_EVENT' THEN 0 ELSE 1 END",
  "WHEN r.decision='PROMISE_TITLE_MATCH' THEN s.kind='MATCH' AND EXISTS(",
  "SELECT 1 FROM ppw_championship_contests contest",
  "WHERE contest.world_id=r.world_id AND contest.promotion_id=r.promotion_id",
  "AND contest.championship_id=r.promised_championship_id",
  "AND contest.show_id=sh.show_id AND contest.slot_id=s.slot_id)",
  "ELSE s.kind='MATCH' AND match.match_id IS NOT NULL END",
  ") END AS fulfilled,",
  "windows.had_show,windows.had_deal,windows.had_nonmedical_slot,windows.external_date,",
  "coalesce(r.first_opportunity_week_index,windows.first_opportunity) AS first_opportunity",
  "FROM ppw_backstage_requests r",
  "CROSS JOIN LATERAL (",
  "SELECT count(*)>0 AS had_show,",
  "coalesce(bool_or(availability.has_deal),false) AS had_deal,",
  "coalesce(bool_or(NOT availability.injured AND rival.used_source_date),false) AS external_date,",
  "coalesce(bool_or(availability.has_deal AND NOT availability.injured),false) AS had_nonmedical_slot,",
  "min((sh.year-1)*52+sh.week-1) FILTER(WHERE availability.has_deal AND NOT availability.injured",
  "AND (r.person_id IN (SELECT jsonb_array_elements_text(own.appearance_person_ids))",
  "OR (NOT rival.same_day AND rival.used < coalesce(person.weekly_service_capacity,7)))) AS first_opportunity",
  "FROM ppw_completed_shows sh",
  "JOIN ppw_people person ON person.world_id=r.world_id AND person.person_id=r.person_id",
  "LEFT JOIN ppw_booking_drafts card ON card.world_id=sh.world_id AND card.draft_id=sh.show_id",
  "LEFT JOIN ppw_show_resolutions own ON own.world_id=sh.world_id AND own.show_id=sh.show_id",
  "CROSS JOIN LATERAL (SELECT count(*) AS used,",
  "coalesce(bool_or(other_card.show_day=card.show_day),false) AS same_day,",
  "coalesce(bool_or(EXISTS(SELECT 1 FROM ppw_card_slots charged",
  "WHERE charged.world_id=other.world_id AND charged.draft_id=other.show_id",
  "AND r.source_contract_id IS NOT NULL AND charged.payload->'participants' @>",
  "jsonb_build_array(jsonb_build_object('personId',r.person_id,'contractId',r.source_contract_id)))),false)",
  "AS used_source_date",
  "FROM ppw_show_resolutions other",
  "JOIN ppw_completed_shows receipt ON receipt.world_id=other.world_id AND receipt.show_id=other.show_id",
  "AND receipt.promotion_id=other.promotion_id AND (receipt.year,receipt.week)=(sh.year,sh.week)",
  "LEFT JOIN ppw_booking_drafts other_card ON other_card.world_id=other.world_id AND other_card.draft_id=other.show_id",
  "WHERE other.world_id=sh.world_id AND other.resolved_week_index=(sh.year-1)*52+sh.week-1",
  "AND other.promotion_id<>r.promotion_id AND other.appearance_person_ids ? r.person_id",
  ") rival",
  "CROSS JOIN LATERAL (SELECT",
  "EXISTS(SELECT 1 FROM ppw_contracts c",
  "WHERE c.world_id=r.world_id AND c.promotion_id=r.promotion_id",
  "AND c.person_id=r.person_id AND c.status IN ('SIGNED','EXPIRED')",
  "AND (r.source_contract_id IS NULL OR c.contract_id=r.source_contract_id)",
  "AND (sh.year-1)*52+sh.week-1 BETWEEN c.start_week_index AND c.expires_week_index",
  "AND ((c.family='EXCLUSIVE' AND c.remaining_dates IS NULL) OR c.remaining_dates>0",
  "OR EXISTS(SELECT 1 FROM ppw_completed_shows used",
  "JOIN ppw_card_slots slot ON slot.world_id=used.world_id AND slot.draft_id=used.show_id",
  "WHERE used.world_id=sh.world_id AND used.promotion_id=sh.promotion_id",
  `AND ${weekDateRangeSql("used","(sh.year-1)*52+sh.week-1","least($2,r.due_week_index)")}`,
  "AND slot.payload->'participants' @> jsonb_build_array(",
  "jsonb_build_object('personId',r.person_id,'contractId',c.contract_id)))))",
  "AND (r.management_context->>'managerId' IS NULL OR EXISTS(SELECT 1 FROM ppw_contracts guide_deal",
  "WHERE guide_deal.world_id=r.world_id AND guide_deal.promotion_id=r.promotion_id",
  "AND guide_deal.person_id=r.management_context->>'managerId' AND guide_deal.status IN ('SIGNED','EXPIRED')",
  "AND (sh.year-1)*52+sh.week-1 BETWEEN guide_deal.start_week_index AND guide_deal.expires_week_index",
  "AND (guide_deal.family='EXCLUSIVE' OR guide_deal.remaining_dates>0)",
  "AND NOT EXISTS(SELECT 1 FROM ppw_medical_absences injury WHERE injury.world_id=r.world_id",
  "AND injury.person_id=guide_deal.person_id AND injury.injured_week_index<(sh.year-1)*52+sh.week-1",
  "AND injury.cleared_week_index>(sh.year-1)*52+sh.week-1))) AS has_deal,",
  "r.decision IN ('PROMISE_APPEARANCE','PROMISE_FEATURED','PROMISE_TITLE_MATCH')",
  "AND EXISTS(SELECT 1 FROM ppw_medical_absences injury",
  "WHERE injury.world_id=r.world_id AND injury.person_id=r.person_id",
  "AND injury.injured_week_index<(sh.year-1)*52+sh.week-1",
  "AND injury.cleared_week_index>(sh.year-1)*52+sh.week-1) AS injured",
  ") availability",
  "WHERE sh.world_id=r.world_id AND sh.promotion_id=r.promotion_id",
  "AND r.first_opportunity_week_index IS NULL",
  `AND ${weekDateRangeSql("sh","r.responded_week_index","least($2,r.due_week_index)")}`,
  ") windows",
  "WHERE r.world_id=$1 AND r.status='PROMISED'",
  "AND r.responded_week_index<=$2",
  "), opportunity AS (",
  "UPDATE ppw_backstage_requests r SET first_opportunity_week_index=p.first_opportunity",
  "FROM promises p WHERE r.world_id=$1 AND r.request_id=p.request_id",
  "AND r.first_opportunity_week_index IS NULL AND p.first_opportunity IS NOT NULL",
  "AND NOT p.fulfilled AND r.due_week_index>$2",
  "), settled AS (",
  "UPDATE ppw_backstage_requests r SET",
  "status=CASE WHEN p.fulfilled THEN 'FULFILLED'",
  "WHEN p.decision='AGREE_REST' THEN 'BROKEN'",
  "WHEN NOT p.title_available OR p.first_opportunity IS NULL THEN 'EXCUSED' ELSE 'BROKEN' END,",
  "assessment_reason=CASE WHEN p.decision='AGREE_REST' THEN CASE WHEN p.fulfilled THEN 'REST_HONOURED' ELSE 'REST_INTERRUPTED' END",
  "WHEN p.fulfilled THEN 'VERIFIED_BOOKING'",
  "WHEN NOT p.title_available THEN 'TITLE_UNAVAILABLE'",
  "WHEN p.first_opportunity IS NOT NULL THEN 'UNFULFILLED_COMMITMENT'",
  "WHEN NOT p.had_show THEN 'NO_COMPLETED_SHOW'",
  "WHEN NOT p.had_deal AND p.external_date THEN 'EXTERNAL_BOOKING_UNAVAILABLE'",
  "WHEN NOT p.had_deal THEN 'CONTRACT_UNAVAILABLE'",
  "WHEN NOT p.had_nonmedical_slot THEN 'MEDICAL_UNAVAILABLE'",
  "ELSE 'EXTERNAL_BOOKING_UNAVAILABLE' END,",
  "trust_delta=CASE WHEN p.decision='AGREE_REST' THEN CASE WHEN p.fulfilled THEN 0 ELSE -3 END",
  "WHEN p.fulfilled THEN CASE WHEN EXISTS(",
  "SELECT 1 FROM ppw_backstage_requests kept WHERE kept.world_id=$1",
  "AND kept.person_id=p.person_id AND kept.promotion_id=p.promotion_id",
  "AND kept.status='FULFILLED' AND kept.trust_delta>0",
  "AND kept.settled_week_index BETWEEN greatest(0,$2-7) AND $2",
  ") OR EXISTS(SELECT FROM ppw_story_commitments kept WHERE kept.world_id=$1",
  "AND kept.person_id=p.person_id AND kept.promotion_id=p.promotion_id AND kept.trust_delta>0",
  "AND kept.settled BETWEEN $2-7 AND $2) THEN 0 ELSE 2 END",
  "WHEN p.title_available AND p.first_opportunity IS NOT NULL THEN -3 ELSE 0 END,",
  "settled_week_index=$2,first_opportunity_week_index=p.first_opportunity,read_week_index=NULL,",
  "editorial_reply_text=NULL,editorial_reply_model=NULL,editorial_reply_state=NULL,editorial_reply_week_index=NULL",
  "FROM promises p WHERE r.world_id=$1 AND r.request_id=p.request_id AND r.status='PROMISED'",
  "AND (p.fulfilled OR r.due_week_index<=$2)",
  "RETURNING r.request_id,r.promotion_id,r.person_id,r.status,",
  "r.assessment_reason,r.trust_delta,",
  "CASE WHEN r.title_announcement IS NOT NULL THEN true END AS public_title",
  `), ${settleStorySql} SELECT * FROM settled UNION ALL SELECT * FROM changed WHERE status<>'PROMISED' LIMIT 513`
 ].join(" "),[worldId,weekIndex]);
 if(rows.length>512)throw new Error("Backstage promise settlement overflow");
 if(!rows.length)return {settled:0,broken:0};
 const assessed=rows.filter(row=>row.trust_delta!==0);
 if(assessed.length){
  // One batched upsert keyed by promotion AND person. The same wrestler can
  // work in several feds without an unrelated promoter's trust suffering.
  await tx.query([
   "WITH outcomes AS (SELECT * FROM jsonb_to_recordset($2::jsonb) AS x(",
   "promotion_id text,person_id text,trust_delta integer)), rewarded AS (",
   "UPDATE ppw_people SET morale=least(100,morale+2)",
   "WHERE world_id=$1 AND morale IS NOT NULL AND status<>'RETIRED'",
   "AND person_id IN(SELECT person_id FROM outcomes WHERE trust_delta>0)",
   "AND NOT EXISTS(SELECT 1 FROM ppw_backstage_requests kept WHERE kept.world_id=$1",
   "AND kept.person_id=ppw_people.person_id AND kept.status='FULFILLED' AND kept.trust_delta>0",
   "AND kept.settled_week_index BETWEEN greatest(0,$3::integer-7) AND $3::integer-1)",
   "AND NOT EXISTS(SELECT FROM ppw_story_commitments kept WHERE kept.world_id=$1",
   "AND kept.person_id=ppw_people.person_id AND kept.trust_delta>0",
   "AND kept.settled BETWEEN $3::integer-7 AND $3::integer-1))",
   "INSERT INTO ppw_backstage_promotion_trust(world_id,promotion_id,person_id,trust)",
   "SELECT $1,x.promotion_id,x.person_id,",
   "50+greatest(-50,least(2,sum(x.trust_delta)))",
   "FROM outcomes x",
   "GROUP BY x.promotion_id,x.person_id",
   "ON CONFLICT(world_id,promotion_id,person_id) DO UPDATE",
   "SET trust=least(100,greatest(0,ppw_backstage_promotion_trust.trust+EXCLUDED.trust-50))"
  ].join(" "),[worldId,JSON.stringify(assessed),weekIndex]);
 }
 const broken=rows.filter(row=>row.status==="BROKEN"&&row.trust_delta<0);
 if(broken.length){
  // MPR11.9 3.6b: word gets round. Each close friend on the same roster
  // loses a little trust and morale with this promotion.
  await tx.query(`WITH outcomes AS (SELECT * FROM jsonb_to_recordset($2::jsonb) AS x(promotion_id text,person_id text,request_id text)),
   friends AS (SELECT DISTINCT o.promotion_id,f.person_id FROM outcomes o
    CROSS JOIN LATERAL (${lockerFriendsSql("$1","o.promotion_id","o.person_id","$3::integer")}) f
    WHERE f.person_id NOT IN (SELECT person_id FROM outcomes)),
   cooled AS (UPDATE ppw_people p SET morale=greatest(0,p.morale-1) FROM friends f
    WHERE p.world_id=$1 AND p.person_id=f.person_id AND p.morale IS NOT NULL RETURNING p.person_id)
   INSERT INTO ppw_backstage_promotion_trust(world_id,promotion_id,person_id,trust)
   SELECT $1,promotion_id,person_id,49 FROM friends
   ON CONFLICT(world_id,promotion_id,person_id) DO UPDATE
    SET trust=greatest(0,ppw_backstage_promotion_trust.trust-1)`,
   [worldId,JSON.stringify(broken),weekIndex]);
 }
 await tx.query([
  "INSERT INTO ppw_ledger_events(world_id,year,week,event_type,payload)",
  "SELECT $1,$2,$3,'BACKSTAGE_PROMISE_'||x.status,",
  "jsonb_build_object('promotionId',x.promotion_id,'personId',x.person_id,",
  "'conversationId',x.request_id,'reason',x.assessment_reason,",
  "'trustDelta',x.trust_delta)",
  "FROM jsonb_to_recordset($4::jsonb) AS x(",
  "person_id text,status text,promotion_id text,request_id text,",
  "assessment_reason text,trust_delta integer)"
 ].join(" "),[worldId,Math.floor(weekIndex/52)+1,weekIndex%52+1,JSON.stringify(rows)]);
 await publishCareerAnnouncementOutcomes(tx,worldId,weekIndex,rows.filter(r=>r.public_title).map(r=>r.request_id));
 return {settled:rows.length,broken:rows.filter(row=>row.trust_delta<0).length};
}
/** Original PPW cadence: one new private discussion per promotion/week,
 * at most three outstanding. Role grievances require four verified matches
 * under the same contract in the last 12 weeks with no promised featured slot.
 * Scan one bounded 12-week show window, never the entire World or N+1 history.
 */
export async function publishBackstageRequests(tx:SqlRows,worldId:string,weekIndex:number){
 if(!worldId||!Number.isSafeInteger(weekIndex)||weekIndex<0)
  throw new Error("Invalid Backstage request week");
 // Keep all evidence restricted to active human-managed companies before
 // expanding match participants. Index-compatible year/week bounds avoid
 // rescanning years of AI broadcasts on each World Lock.
 const first=Math.max(0,weekIndex-12),firstEight=Math.max(0,weekIndex-8);
 const last=weekIndex-1;
 const firstYear=Math.floor(first/52)+1,firstWeek=first%52+1;
 const eightYear=Math.floor(firstEight/52)+1,eightWeek=firstEight%52+1;
 // At World genesis there is no historical show; contract requests may
 // still be generated, but the show-window bounds must match no broadcasts.
 const lastYear=last>=0?Math.floor(last/52)+1:0;
 const lastWeek=last>=0?last%52+1:52;
 const rows=await tx.query<{request_id:string}>([
  "WITH human_promotions AS MATERIALIZED (",
  "SELECT DISTINCT owner.promotion_id FROM ppw_promotion_controls owner",
  "JOIN ppw_memberships member ON member.world_id=owner.world_id",
  "AND member.player_id=owner.player_id AND member.status='ACTIVE'",
  "WHERE owner.world_id=$1 AND owner.active",
  "), human_shows AS MATERIALIZED (",
  "SELECT sh.world_id,sh.promotion_id,sh.show_id,sh.year,sh.week",
  "FROM human_promotions human JOIN ppw_completed_shows sh ON sh.world_id=$1",
  "AND sh.promotion_id=human.promotion_id",
  "WHERE (sh.year,sh.week) BETWEEN ($3::integer,$4::integer) AND ($5::integer,$6::integer)",
  "), completed_slots AS (",
  "SELECT sh.promotion_id,sh.show_id,",
  "row_number() OVER (PARTITION BY sh.promotion_id,sh.show_id",
  "ORDER BY played.position DESC) AS main_event_rank,",
  "s.payload->'participants' AS participants,",
  "sh.year,sh.week,played.crowd_response,report.execution_quality",
  "FROM human_shows sh",
  "JOIN ppw_completed_show_matches played",
  "ON played.world_id=sh.world_id AND played.show_id=sh.show_id",
  "LEFT JOIN ppw_completed_match_report_facts report",
  "ON report.world_id=played.world_id AND report.show_id=played.show_id",
  "AND report.match_id=played.match_id",
  "JOIN ppw_card_slots s ON s.world_id=played.world_id",
  "AND s.draft_id=played.show_id AND s.slot_id=played.match_id",
  "AND s.kind='MATCH'",
  "), role_evidence AS (",
  "SELECT m.promotion_id,x.participant->>'personId' AS person_id,",
  "x.participant->>'contractId' AS contract_id,",
  "count(*)::integer AS match_shows,",
  "count(*) FILTER(WHERE m.main_event_rank=1)::integer AS main_shows,",
  "count(*) FILTER(WHERE m.main_event_rank<=2)::integer AS upper_shows,",
  "count(DISTINCT m.show_id) FILTER(WHERE (m.year,m.week)>=($7::integer,$8::integer)",
  "AND m.crowd_response>=70 AND m.execution_quality>=68)::integer AS strong_matches,",
  "bool_or((m.year,m.week)=($5::integer,$6::integer) AND",
  "m.crowd_response>=70 AND m.execution_quality>=68) AS recent_strong_match,",
  "round(avg(m.crowd_response)::numeric,1)::double precision AS average_response",
  "FROM completed_slots m CROSS JOIN LATERAL",
  "jsonb_array_elements(m.participants) AS x(participant)",
  "GROUP BY m.promotion_id,person_id,contract_id",
  // Reuse certified segments from the small human window. Materialize this
  // before expanding actors or checking omission across roster contracts.
  "), aired_segments AS MATERIALIZED (",
  "SELECT sh.world_id,sh.promotion_id,sh.year,sh.week,segment.kind,segment.crowd_response,slot.payload",
  "FROM human_shows sh",
  "JOIN ppw_completed_show_segments segment ON segment.world_id=sh.world_id AND segment.show_id=sh.show_id",
  "JOIN ppw_card_slots slot ON slot.world_id=segment.world_id AND slot.draft_id=segment.show_id AND slot.slot_id=segment.slot_id",
  "WHERE segment.authored_outcome='HAPPENS'",
  "), presentation_weeks AS (",
  "SELECT sh.promotion_id,actor.person_id,sh.year,sh.week,max(sh.crowd_response) AS response",
  "FROM aired_segments sh",
  "CROSS JOIN LATERAL jsonb_array_elements_text(CASE WHEN jsonb_typeof(sh.payload->'actorIds')='array' THEN sh.payload->'actorIds' ELSE '[]'::jsonb END) actor(person_id)",
  "LEFT JOIN ppw_portable_personas persona ON persona.world_id=sh.world_id AND persona.person_id=actor.person_id",
  "WHERE (sh.year,sh.week)>=($7::integer,$8::integer)",
  "AND sh.kind IN ('PROMO','INTERVIEW','VIDEO_PACKAGE','TURN','DEBUT')",
  "AND (sh.year,sh.week)>=((coalesce(persona.introduced_week_index,0)/52)+1,(coalesce(persona.introduced_week_index,0)%52)+1)",
  "GROUP BY sh.promotion_id,actor.person_id,sh.year,sh.week",
  "), presentation_evidence AS (",
  "SELECT promotion_id,person_id,count(*)::integer AS presented_weeks,round(avg(response)::numeric,1)::float8 AS average_crowd",
  "FROM presentation_weeks GROUP BY promotion_id,person_id",
  "), working_strains AS (",
  "SELECT DISTINCT ON (sh.promotion_id,x.person_id)",
  "sh.promotion_id,x.person_id,x.partner_id,ch.verified_shows,ch.trust_delta",
  "FROM ppw_wrestler_relationship_changes ch",
  "JOIN ppw_tag_working_pair_appearances a ON a.world_id=ch.world_id",
  "AND a.show_id=ch.show_id AND a.match_id=ch.match_id",
  "AND a.person_a_id=ch.person_a_id AND a.person_b_id=ch.person_b_id",
  "JOIN human_shows sh ON sh.world_id=ch.world_id",
  "AND sh.show_id=ch.show_id",
  "CROSS JOIN LATERAL (VALUES (ch.person_a_id,ch.person_b_id),",
  "(ch.person_b_id,ch.person_a_id)) AS x(person_id,partner_id)",
  "JOIN ppw_contracts partner ON partner.world_id=ch.world_id",
  "AND partner.promotion_id=sh.promotion_id",
  "AND partner.person_id=x.partner_id AND partner.status='SIGNED'",
  "AND partner.start_week_index<=$2 AND partner.expires_week_index>=$2",
  "AND (partner.remaining_dates IS NULL OR partner.remaining_dates>0)",
  "JOIN ppw_people coworker ON coworker.world_id=ch.world_id",
  "AND coworker.person_id=x.partner_id AND coworker.status='ACTIVE'",
  "WHERE ch.world_id=$1 AND ch.week_index=$2-1",
  "AND (sh.year,sh.week)=($5::integer,$6::integer)",
  "AND ch.change_type='STRAIN' AND ch.trust_delta<0",
  "AND ch.verified_shows>=3",
  "ORDER BY sh.promotion_id,x.person_id,ch.trust_delta,x.partner_id",
  "),",
  "career_matches AS (",
  "SELECT sh.promotion_id,e.person_id,e.won FROM human_shows sh",
  "JOIN ppw_individual_field_career_effects e",
  "ON e.world_id=sh.world_id AND e.show_id=sh.show_id",
  "WHERE (sh.year,sh.week) BETWEEN ($7::integer,$8::integer)",
  "AND ($5::integer,$6::integer)",
  "UNION ALL",
  "SELECT sh.promotion_id,e.person_id,e.won FROM human_shows sh",
  "JOIN ppw_tag_match_career_effects e",
  "ON e.world_id=sh.world_id AND e.show_id=sh.show_id",
  "WHERE (sh.year,sh.week) BETWEEN ($7::integer,$8::integer)",
  "AND ($5::integer,$6::integer)",
  "), loss_evidence AS (",
  "SELECT promotion_id,person_id,",
  "count(*) FILTER(WHERE NOT won)::integer AS losses,",
  "count(*) FILTER(WHERE won)::integer AS wins",
  "FROM career_matches GROUP BY promotion_id,person_id",
  "), recent_shows AS (",
  "SELECT sh.promotion_id,count(*)::integer AS show_count",
  "FROM human_shows sh GROUP BY sh.promotion_id",
  "),",
  " merchandise_evidence AS (",
  "SELECT e.payload->>'promotionId' AS promotion_id,item.seller->>'personId' AS person_id,",
  "sum((item.seller->>'amount')::bigint) AS gross,count(DISTINCT (e.year,e.week)) AS sales_weeks",
  "FROM human_promotions human JOIN ppw_ledger_events e ON e.world_id=$1",
  "AND human.promotion_id=e.payload->>'promotionId'",
  "CROSS JOIN LATERAL jsonb_array_elements(e.payload->'merchandiseSellers') item(seller)",
  "WHERE e.world_id=$1 AND e.event_type IN ('SHOW_EVENT_ECONOMICS','PROMOTION_RECURRING_FINANCES')",
  "AND (e.year,e.week) BETWEEN ($3::integer,$4::integer) AND ($5::integer,$6::integer)",
  "GROUP BY e.payload->>'promotionId',item.seller->>'personId'",
  "), eligible AS (",
  "SELECT DISTINCT ON (c.promotion_id,c.person_id)",
  "c.promotion_id,c.person_id,c.contract_id,c.role_expectation,",
  "c.start_week_index,c.remaining_dates,c.family,",
  "p.morale,p.momentum,p.recognition,p.fatigue,p.career_stage AS career_stage_at_request,",
  "p.status AS person_status,c.expires_week_index,",
  "CASE WHEN merchandise.sales_weeks>=2 AND merchandise.gross>=greatest(700,c.weekly_guarantee*.12)",
  "AND coalesce((p.contract_priorities->>'money')::float8,0)>=coalesce((p.contract_priorities->>'prestige')::float8,0)",
  "THEN merchandise.gross END AS merchandise_gross,",
  `${crowdFollowingSql("fans","$2+1")}>=${sustainedFollowing} AS organic_support,`,
  `${crowdFollowingSql("characters","$2+1")}<=-${sustainedFollowing} AS cooling_character,`,
  "guide.person_id AS manager_id,",
  "coalesce(ev.match_shows,0) AS observed_match_shows,",
  "coalesce(ev.strong_matches,0) AS strong_matches,",
  "coalesce(ev.recent_strong_match,false) AS recent_strong_match,",
  "coalesce(ev.average_response,100) AS average_response,",
  "coalesce(presentation.presented_weeks,0) AS presented_weeks,",
  "presentation.average_crowd AS presented_crowd,",
  "CASE WHEN c.role_expectation='MAIN_EVENT' THEN",
  "coalesce(ev.main_shows,0) ELSE coalesce(ev.upper_shows,0) END",
  "AS observed_featured_shows,",
  "strain.partner_id AS related_person_id,",
  "strain.verified_shows AS working_verified_shows,",
  "strain.trust_delta AS working_trust_delta,",
  "coalesce(losses.losses,0) AS recent_losses,",
  "coalesce(losses.wins,0) AS recent_wins,",
  "coalesce(shows.show_count,0) AS promotion_shows,",
  "EXISTS(SELECT 1 FROM ppw_medical_absences med",
  "WHERE med.world_id=c.world_id AND med.person_id=c.person_id",
  "AND med.status='ACTIVE' AND med.cleared_week_index>$2)",
  "AS medically_unavailable,",
  "EXISTS(SELECT 1 FROM ppw_backstage_memories remembered",
  "WHERE remembered.world_id=c.world_id",
  "AND remembered.promotion_id=c.promotion_id",
  "AND remembered.person_id=c.person_id AND remembered.kind='PROMISE_BROKEN'",
  "AND remembered.occurred_week_index>=$2-26",
  "AND NOT EXISTS(SELECT 1 FROM ppw_backstage_memories kept",
  "WHERE kept.world_id=remembered.world_id",
  "AND kept.promotion_id=remembered.promotion_id",
  "AND kept.person_id=remembered.person_id AND kept.kind='PROMISE_KEPT'",
  "AND kept.occurred_week_index>remembered.occurred_week_index))",
  "AS remembered_broken_promise,",
  "aspiration.title_name AS relevant_title",
  "FROM ppw_contracts c JOIN ppw_people p ON p.world_id=c.world_id",
  "AND p.person_id=c.person_id",
  "JOIN ppw_promotions promo ON promo.world_id=c.world_id",
  "AND promo.promotion_id=c.promotion_id AND promo.lifecycle='ACTIVE'",
  "JOIN ppw_promotion_controls owner ON owner.world_id=c.world_id",
  "AND owner.promotion_id=c.promotion_id AND owner.active",
  "JOIN ppw_memberships member ON member.world_id=owner.world_id",
  "AND member.player_id=owner.player_id AND member.status='ACTIVE'",
  "LEFT JOIN role_evidence ev ON ev.promotion_id=c.promotion_id",
  "AND ev.person_id=c.person_id AND ev.contract_id=c.contract_id",
  "LEFT JOIN presentation_evidence presentation ON presentation.promotion_id=c.promotion_id AND presentation.person_id=c.person_id",
  "LEFT JOIN loss_evidence losses ON losses.promotion_id=c.promotion_id",
  "AND losses.person_id=c.person_id",
  "LEFT JOIN recent_shows shows ON shows.promotion_id=c.promotion_id",
  "LEFT JOIN merchandise_evidence merchandise ON (merchandise.promotion_id,merchandise.person_id)=(c.promotion_id,c.person_id)",
  "LEFT JOIN ppw_crowd_following fans ON (fans.world_id,fans.promotion_id,fans.person_id,fans.context)=",
  "(c.world_id,c.promotion_id,c.person_id,'MATCH')",
  "LEFT JOIN ppw_crowd_following characters ON (characters.world_id,characters.promotion_id,characters.person_id,characters.context)=",
  "(c.world_id,c.promotion_id,c.person_id,'SEGMENT')",
  "LEFT JOIN ppw_character_managers pair ON (pair.world_id,pair.promotion_id,pair.client_id)=(c.world_id,c.promotion_id,c.person_id)",
  "LEFT JOIN ppw_people guide ON (guide.world_id,guide.person_id)=(pair.world_id,pair.manager_id)",
  `AND guide.status='ACTIVE' AND ${characterManagerRights("guide","c.promotion_id","$2+1",true)}`,
  "LEFT JOIN LATERAL (",
  "SELECT title.name AS title_name FROM ppw_backstage_memories memory",
  "JOIN ppw_championships title ON title.world_id=memory.world_id",
  "AND title.promotion_id=memory.promotion_id",
  "AND title.championship_id=memory.source_id",
  "WHERE memory.world_id=c.world_id AND memory.promotion_id=c.promotion_id",
  "AND memory.person_id=c.person_id AND memory.kind='TITLE_CHALLENGE'",
  "AND memory.occurred_week_index>=$2-26",
  "ORDER BY memory.occurred_week_index DESC,memory.memory_id DESC LIMIT 1",
  ") aspiration ON true",
  "LEFT JOIN working_strains strain ON strain.promotion_id=c.promotion_id",
  "AND strain.person_id=c.person_id",
  "WHERE c.world_id=$1 AND c.status='SIGNED'",
  "AND p.status IN ('ACTIVE','INJURED')",
  "AND c.start_week_index<=$2 AND c.expires_week_index>=$2",
  "AND NOT EXISTS(SELECT 1 FROM ppw_backstage_requests earlier",
  "WHERE earlier.world_id=c.world_id AND earlier.promotion_id=c.promotion_id",
  "AND earlier.person_id=c.person_id",
  "AND (earlier.status IN ('PENDING','PROMISED')",
  "OR earlier.created_week_index>=$2-8))",
  "ORDER BY c.promotion_id,c.person_id,c.expires_week_index,",
  "c.contract_id",
  "), candidates AS (SELECT e.*,k.kind,k.priority",
  "FROM eligible e CROSS JOIN LATERAL (VALUES",
  "('ROLE_USAGE',CASE WHEN e.role_expectation IN ('MAIN_EVENT','UPPER_CARD')",
  "AND e.observed_match_shows>=4 AND e.observed_featured_shows=0",
  "AND NOT EXISTS(SELECT 1 FROM ppw_backstage_requests prior",
  "WHERE prior.world_id=$1 AND prior.promotion_id=e.promotion_id",
  "AND prior.source_contract_id=e.contract_id AND prior.kind='ROLE_USAGE')",
  "THEN 98 ELSE 0 END),",
  "('CONTRACT',CASE WHEN e.family<>'ONE_OFF' AND (e.expires_week_index<=$2+3",
  "OR (e.merchandise_gross IS NOT NULL AND e.expires_week_index<=$2+12)",
  "OR (e.remaining_dates<=1 AND e.strong_matches>=2))",
  "AND NOT EXISTS(SELECT 1 FROM ppw_signed_service_windows successor",
  "WHERE successor.world_id=$1 AND successor.promotion_id=e.promotion_id",
  "AND successor.person_id=e.person_id AND successor.status='SIGNED'",
  "AND successor.contract_id<>e.contract_id",
  "AND successor.expires_week_index>e.expires_week_index",
  "AND successor.start_week_index<=e.expires_week_index+1",
  "AND (successor.family='EXCLUSIVE' OR successor.remaining_dates>0))",
  "THEN 96 ELSE 0 END),",
  "('MEDICAL_SUPPORT',CASE WHEN e.medically_unavailable THEN 92 ELSE 0 END),",
  "('REST_REQUEST',CASE WHEN NOT e.medically_unavailable AND e.expires_week_index>$2+1 AND e.observed_match_shows>=2",
  "AND (e.family='EXCLUSIVE' OR e.remaining_dates>0) AND (e.fatigue>=65 OR",
  "(e.career_stage_at_request IN ('VETERAN','SPECIAL_ATTRACTION') AND e.fatigue>=48)) THEN 90 ELSE 0 END),",
  "('TRUST_CHECK_IN',CASE WHEN e.remembered_broken_promise THEN 88 ELSE 0 END),",
  "('MOMENTUM_OPPORTUNITY',CASE WHEN ((e.strong_matches>=2 AND e.recent_strong_match AND e.momentum>=60)",
  "OR (e.organic_support AND e.observed_match_shows>=2 AND e.career_stage_at_request='PROSPECT'))",
  "AND (e.family='EXCLUSIVE' OR e.remaining_dates>0)",
  "THEN 84 ELSE 0 END),",
  "('TITLE_AMBITION',CASE WHEN e.relevant_title IS NOT NULL AND",
  "NOT EXISTS(SELECT 1 FROM ppw_championship_reigns reign",
  "WHERE reign.world_id=$1 AND reign.promotion_id=e.promotion_id",
  "AND reign.person_id=e.person_id AND reign.status='ACTIVE')",
  "THEN 80 ELSE 0 END),",
  "('LOSS_STREAK',CASE WHEN e.recent_losses>=3",
  "AND e.recent_wins<=1 THEN 78 ELSE 0 END),",
  "('BOOKING_OMISSION',CASE WHEN e.promotion_shows>=3",
  "AND e.observed_match_shows=0 AND e.start_week_index<=$2-8",
  "AND NOT e.medically_unavailable",
  "AND NOT EXISTS(SELECT 1 FROM aired_segments sh",
  "WHERE sh.promotion_id=e.promotion_id AND sh.payload->'participants' @>",
  "jsonb_build_array(jsonb_build_object('personId',e.person_id)))",
  "THEN 75 ELSE 0 END),",
  "('MORALE',CASE WHEN e.morale<35 THEN 70 ELSE 0 END),",
  "('MOMENTUM',CASE WHEN e.momentum<25 THEN 65 ELSE 0 END),",
  "('GIMMICK_PITCH',CASE WHEN ((e.presented_weeks>=3 AND e.presented_crowd<=54)",
  "OR (e.cooling_character AND e.presented_weeks>=2)",
  "OR (e.presented_weeks=0 AND e.observed_match_shows>=4 AND e.average_response<=55))",
  "AND e.start_week_index<=$2-6",
  "AND NOT EXISTS(SELECT 1 FROM ppw_persona_change_requests change",
  "WHERE change.world_id=$1 AND change.promotion_id=e.promotion_id",
  "AND change.person_id=e.person_id AND change.submitted_week_index>=$2-12)",
  "AND NOT EXISTS(SELECT 1 FROM ppw_gimmick_presentations launch",
  "WHERE launch.world_id=$1 AND launch.person_id=e.person_id AND launch.week_index>=$2-12)",
  "THEN 76 ELSE 0 END),",
  "('CREATIVE',CASE WHEN e.manager_id IS NOT NULL AND e.presented_weeks<2",
  "AND e.observed_match_shows>=2 AND e.person_status='ACTIVE' THEN 73",
  "WHEN e.recognition>=55 AND e.momentum<55 THEN 56 ELSE 0 END),",
  "('PARTNERSHIP',CASE WHEN e.related_person_id IS NOT NULL",
  "THEN 54 ELSE 0 END)",
  ") AS k(kind,priority) WHERE k.priority>0",
  // An injured wrestler can discuss recovery but cannot receive an
  // impossible fresh appearance demand from the normal candidate list.
  "AND (e.person_status='ACTIVE' OR k.kind='MEDICAL_SUPPORT')",
  "AND NOT EXISTS(SELECT 1 FROM ppw_backstage_requests same_kind",
  "WHERE same_kind.world_id=$1 AND same_kind.promotion_id=e.promotion_id",
  "AND same_kind.person_id=e.person_id AND same_kind.kind=k.kind",
  "AND same_kind.created_week_index>=$2-26)",
  "), ranked AS (SELECT *,row_number() OVER(PARTITION BY promotion_id",
  "ORDER BY priority DESC,observed_match_shows DESC,",
  "coalesce(morale,50),person_id,kind) AS rank",
  "FROM candidates c WHERE",
  "(SELECT count(*) FROM ppw_backstage_requests old",
  "WHERE old.world_id=$1 AND old.promotion_id=c.promotion_id",
  "AND old.status='PENDING')<3",
  "AND NOT EXISTS(SELECT 1 FROM ppw_backstage_requests old",
  "WHERE old.world_id=$1 AND old.promotion_id=c.promotion_id",
  "AND old.created_week_index=$2)",
  ") INSERT INTO ppw_backstage_requests(",
  "world_id,request_id,promotion_id,person_id,related_person_id,kind,",
  "created_week_index,source_contract_id,promised_role,",
  "observed_match_shows,observed_featured_shows,",
  "observed_average_crowd,working_verified_shows,working_trust_delta,",
  "observed_absent_weeks,observed_losses,relevant_title,career_stage_at_request,management_context)",
  "SELECT $1,CASE WHEN kind='ROLE_USAGE' THEN",
  "'backstage:role:'||contract_id ELSE",
  "'backstage:'||$2::text||':'||promotion_id||':'||person_id END,",
  "promotion_id,person_id,CASE WHEN kind='CREATIVE' THEN manager_id ELSE related_person_id END,kind,$2,contract_id,",
  "CASE WHEN kind='ROLE_USAGE' THEN role_expectation ELSE NULL END,",
  "CASE WHEN kind='GIMMICK_PITCH' AND presented_weeks>=3 THEN presented_weeks",
  "WHEN kind IN ('ROLE_USAGE','GIMMICK_PITCH') THEN observed_match_shows ELSE NULL END,",
  "CASE WHEN kind='ROLE_USAGE' THEN observed_featured_shows ELSE NULL END,",
  "CASE WHEN kind='GIMMICK_PITCH' THEN coalesce(presented_crowd,average_response) ELSE NULL END,",
  "CASE WHEN kind='PARTNERSHIP' THEN working_verified_shows ELSE NULL END,",
  "CASE WHEN kind='PARTNERSHIP' THEN working_trust_delta ELSE NULL END,",
  "CASE WHEN kind='BOOKING_OMISSION' THEN promotion_shows ELSE NULL END,",
  "CASE WHEN kind='LOSS_STREAK' THEN recent_losses ELSE NULL END,",
  "CASE WHEN kind='TITLE_AMBITION' THEN relevant_title ELSE NULL END,",
  "career_stage_at_request,",
  "CASE WHEN kind IN ('CONTRACT','MOMENTUM_OPPORTUNITY') OR (kind='CREATIVE' AND r.manager_id IS NOT NULL)",
  "THEN jsonb_build_object(",
  "'contractExpires',r.expires_week_index,'remainingDates',r.remaining_dates,",
  "'merchandiseGross',r.merchandise_gross,'organicSupport',r.organic_support,",
  "'managerId',CASE WHEN r.kind='CREATIVE' THEN r.manager_id END,",
  "'strongMatches',r.strong_matches,'programmeId',story.programme_id,",
  "'championshipId',story.championship_id,'lastChapterWeek',story.week_index) END",
  "FROM (SELECT * FROM ranked WHERE rank=1) r",
  "LEFT JOIN LATERAL (",
  "SELECT programme.programme_id,programme.championship_id,chapter.week_index",
  "FROM ppw_programme_participants cast_member",
  "JOIN ppw_programmes programme USING(world_id,promotion_id,programme_id)",
  "LEFT JOIN LATERAL (SELECT a.week_index FROM ppw_programme_resolved_activities a",
  "WHERE a.world_id=$1 AND a.promotion_id=r.promotion_id",
  "AND a.programme_id=programme.programme_id AND a.week_index BETWEEN $2-12 AND $2-1",
  "ORDER BY a.week_index DESC,a.show_id DESC,a.slot_id DESC LIMIT 1) chapter ON true",
  "WHERE cast_member.world_id=$1 AND cast_member.promotion_id=r.promotion_id",
  "AND cast_member.person_id=r.person_id AND programme.status='ACTIVE'",
  "AND r.kind IN ('CONTRACT','MOMENTUM_OPPORTUNITY')",
  "ORDER BY chapter.week_index DESC NULLS LAST,programme.heat DESC NULLS LAST,",
  "programme.programme_id LIMIT 1",
  ") story ON true",
  "ON CONFLICT DO NOTHING RETURNING request_id"
 ].join(" "),[worldId,weekIndex,firstYear,firstWeek,lastYear,lastWeek,eightYear,eightWeek]);
 if(rows.length>128)throw new Error("Backstage inbox generation exceeds promotion bound");
 return {newMessages:rows.length};
}

/** Private read receipt. Idempotent display state; no World revision or game power. */
export async function markBackstageThreadRead(pool:TransactionPool,s:{
 worldId:string;promotionId:string;playerId:string;personId:string;
}){
 if(![s.worldId,s.promotionId,s.playerId,s.personId]
  .every(x=>typeof x==="string"&&!!x&&x.length<=200))
  throw new Error("Invalid Backstage read scope");
 return withSqlEffect(pool,async tx=>{
  const marked=await tx.query<{request_id:string}>([
   "UPDATE ppw_backstage_requests r SET read_week_index=(w.year-1)*52+w.week-1",
   "FROM ppw_worlds w JOIN ppw_promotion_controls c",
   "ON c.world_id=w.world_id AND c.promotion_id=$2 AND c.player_id=$3",
   "AND c.active JOIN ppw_memberships m ON m.world_id=c.world_id",
   "AND m.player_id=c.player_id AND m.status='ACTIVE'",
   "JOIN ppw_promotions promo ON promo.world_id=c.world_id",
   "AND promo.promotion_id=c.promotion_id AND promo.lifecycle='ACTIVE'",
   "WHERE r.world_id=$1 AND r.promotion_id=$2 AND r.person_id=$4",
   "AND w.world_id=r.world_id AND r.read_week_index IS NULL AND w.phase='OPEN'",
   "AND r.created_week_index>=greatest(0,(w.year-1)*52+w.week-105)",
   "AND EXISTS(SELECT 1 FROM ppw_contracts deal",
   "WHERE deal.world_id=r.world_id AND deal.promotion_id=r.promotion_id",
   "AND deal.person_id=r.person_id AND deal.status='SIGNED'",
   "AND deal.start_week_index<=(w.year-1)*52+w.week-1",
   "AND deal.expires_week_index>=(w.year-1)*52+w.week-1)",
   "RETURNING r.request_id"
  ].join(" "),[s.worldId,s.promotionId,s.playerId,s.personId]);
  return {readCount:marked.length};
 });
}
