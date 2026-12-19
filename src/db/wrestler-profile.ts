import {portraitProvenanceSql} from "./private-portraits.js";
import {careerEpisodesSql,workingChangeSql,type CareerEpisode,type WorkingChange} from "./career-episodes.js";
import {bookingEvidenceCtes,bookingUsageSql,MEANINGFUL_BOOKING_WEEKS} from "./meaningful-booking-sql.js";
import {earnedBookingStanding,type BookingUsage} from "../domain/meaningful-booking.js";
import {bookersNotebookSql} from "./bookers-notebook-sql.js";
import {crowdFollowingSql} from "./crowd-following.js";
import {characterManagerRights} from "./character-managers.js";
import {incidentRestrictedSql} from "./backstage-incident-availability.js";
import {bookingObservation,type NotebookEvidence} from "../domain/bookers-notebook.js";
import {merchandiseAskingPremium,recordedMarketWeeklyValue} from "../domain/contract-economics.js";
/** One wrestler, on demand. Never called by directory or booking lists.
 * Uses indexed World + wrestler / promotion keys, bounded rows, no snapshots.
 */
import {withSqlClient} from "./postgres.js";
import {currentWrestlerTitlesJoin,normaliseCurrentTitles} from "./current-wrestler-titles.js";
import type {TransactionPool} from "./transaction.js";
import type {SqlRows} from "./world-operations.js";
import {effectiveWrestlerAlignment} from "../domain/original-alignment.js";
import {alignmentEvidenceSql,alignmentEvidence} from "./wrestler-alignment.js";
import {alignmentChangeTerms,alignmentChangeCopy} from "../domain/alignment-change.js";
import {applyWorldCommand} from "./world-commands.js";
import {careerProjectProfileFields,careerProjectProfileSql,type CareerProjectProfile} from "./career-projects.js";
import {livingWrestlerMotivation} from "../domain/living-character-motivation.js";
import {describeBookingCommitment,type UpcomingPromiseBooking} from "../domain/backstage-booking-commitment.js";
import {plannedPromiseBookingSql} from "./backstage-promise-sql.js";
import {weekDateRangeSql} from "./week-date-sql.js";
import {originalPersonaBaseline,validatePortablePersona,WRESTLING_STYLES}
 from "../domain/portable-persona.js";
import type {PortablePersona,PortableIdentityMove} from "../domain/portable-identity-types.js";

export interface ProfileScope {
 worldId:string;promotionId:string;playerId:string;personId:string;
}
export interface RepertoireEdit extends ProfileScope {
 requestId:string;expectedRevision:number;
 primaryStyle:string|null;secondaryStyle:string|null;
 signatureMoves:string[];finishingMoves:string[];
}
const validId=(x:unknown)=>typeof x==="string"&&!!x.trim()&&x.length<=200;
const week=(year:number,number:number)=>(year-1)*52+number-1;
type Person={
 championship_titles:string[]|null;
 person_id:string;name:string;status:string;booking_division:string|null;
 career_stage:string|null;biological_age:number|null;
 career_experience:number|null;development_aptitude:number|null;generated_talent:boolean;portrait_provenance:boolean;debut_week_index:number|null;
 popularity:number|null;recognition:number|null;
 momentum:number|null;overness:number;gimmick_reception:number;
 morale:number|null;in_ring_quality:number|null;
 match_craft:number|null;presentation:number|null;stamina:number|null;
 safety:number|null;fatigue:number|null;wear:number|null;
 portable_gimmick_id:string|null;default_alignment:string|null;
 alignment:string|null;persona_record:unknown;
 motivation_memories:unknown;motivation_request:unknown;
 shared_human:boolean;
 medical_severity:string|null;medical_clearance_week_index:number|null;
};
type ProgrammeContext={id:string;format:string;opposition:string[];title:string|null};
type BookingPromiseContext={id:string;decision:string;status:string;title:string|null;
 dueWeekIndex:number|null;planned:UpcomingPromiseBooking|null};
type RecentAchievement={showName:string;year:number;week:number;stars:number|null;
 title:string|null;titleChanged:boolean};
type ProfilePerson=Person&CareerProjectProfile&{
 manager_only:boolean;wrestling_manager_skill:number|null;
 match_following:number;segment_following:number;
 merchandise_leverage:number|null;merchandise_sales:string|null;
 character_manager:{personId:string;name:string;available:boolean}|null;
 notebook:NotebookEvidence[]|null;
 active_programmes:ProgrammeContext[];
 booking_promise:BookingPromiseContext|null;alignment_evidence:unknown;
 episodes:CareerEpisode[]|null;recent_achievement:RecentAchievement|null;
};
type Contract={promotion_id:string;promotion_name:string;family:string;
 remaining_dates:number|null;start_week_index:number;expires_week_index:number;
 role_expectation:string|null;weekly_guarantee:string|null;
 appearance_fee:string|null;creative_control:string|null;
 booking_usage:BookingUsage|null;working_trust:number|null;rest_through:number|null};
const authorised=async(tx:SqlRows,s:ProfileScope)=>{
 const row=await tx.query<{year:number;week:number;revision:string|number;seed:string|number;private_portrait:boolean;portrait_slots_used:number;can_edit:boolean}>(
  "SELECT w.year,w.week,w.revision,w.seed,EXISTS(SELECT FROM ppw_private_portraits image "+
  "WHERE image.world_id=w.world_id AND image.promotion_id=c.promotion_id AND image.person_id=$4 "+
  "AND image.tenure_id=c.tenure_id) AS private_portrait,"+
  "(SELECT count(*)::int FROM ppw_private_portraits image"+
  " JOIN ppw_people person USING(world_id,person_id) WHERE image.world_id=w.world_id"+
  ` AND ${portraitProvenanceSql("person")}`+
  " AND image.promotion_id=c.promotion_id AND image.tenure_id=c.tenure_id AND EXISTS"+
  " (SELECT FROM ppw_contracts rights WHERE rights.world_id=image.world_id AND rights.promotion_id=image.promotion_id"+
  " AND rights.person_id=image.person_id AND rights.status='SIGNED'"+
  " AND (w.year-1)*52+w.week-1 BETWEEN rights.start_week_index AND rights.expires_week_index)) AS portrait_slots_used,"+
  "(w.phase='OPEN' AND w.next_lock_at>clock_timestamp()) AS can_edit"+
  " FROM ppw_worlds w JOIN ppw_promotion_controls c ON c.world_id=w.world_id"+
  " AND c.promotion_id=$2 AND c.player_id=$3 AND c.active"+
  " JOIN ppw_memberships m ON m.world_id=c.world_id AND m.player_id=c.player_id"+
  " AND m.status='ACTIVE' JOIN ppw_promotions owner ON owner.world_id=c.world_id"+
  " AND owner.promotion_id=c.promotion_id AND owner.lifecycle='ACTIVE' WHERE w.world_id=$1",
  [s.worldId,s.promotionId,s.playerId,s.personId]);
 if(row.length!==1)throw new Error("Wrestler profile access denied");
 return {...row[0]!,currentWeekIndex:week(row[0]!.year,row[0]!.week)};
};
const personSql=(includeDossier=false)=>String.raw`
 SELECT p.person_id,p.name,p.status,p.booking_division,p.manager_only,p.wrestling_manager_skill,p.career_stage,
  p.biological_age,p.career_experience,p.development_aptitude,p.generated_talent,p.debut_week_index,
  ${portraitProvenanceSql("p")} AS portrait_provenance,
  p.popularity,p.recognition,p.momentum,
  COALESCE(p.overness,COALESCE(p.popularity,50)*0.55+
    COALESCE(p.momentum,50)*0.45) AS overness,
  COALESCE(p.gimmick_reception,50) AS gimmick_reception,
  p.morale,p.in_ring_quality,
  p.match_craft,p.presentation,p.stamina,p.safety,p.fatigue,p.wear,
  p.portable_gimmick_id,p.default_alignment,
  coalesce(aligned.alignment,p.default_alignment) AS alignment,
  current_titles.championship_titles,
  identity.persona AS persona_record,
  remembered.motivation_memories,expressed.motivation_request,
   medical.severity AS medical_severity,
   medical.cleared_week_index AS medical_clearance_week_index,
  EXISTS (
   SELECT 1 FROM ppw_contracts shared
   JOIN ppw_promotion_controls rival ON rival.world_id=shared.world_id
    AND rival.promotion_id=shared.promotion_id AND rival.active
   WHERE shared.world_id=p.world_id AND shared.person_id=p.person_id
    AND shared.promotion_id<>$2 AND shared.status='SIGNED'
    AND shared.start_week_index<=$4 AND shared.expires_week_index>=$4
   LIMIT 1
  ) AS shared_human
 ${includeDossier?`,${crowdFollowingSql("match_fans","$4")} AS match_following,
  ${crowdFollowingSql("segment_fans","$4")} AS segment_following,
  p.merchandise_leverage,retail.sales AS merchandise_sales,
  CASE WHEN guide.person_id IS NOT NULL THEN jsonb_build_object('personId',guide.person_id,'name',guide.name,
   'available',guide.status='ACTIVE' AND ${characterManagerRights("guide","$2","$4",true)}
    AND NOT ${incidentRestrictedSql("guide.world_id","guide.person_id","$4")}) END AS character_manager,
  programmes.active_programmes, promise.booking_promise,${alignmentEvidenceSql("p")} AS alignment_evidence,
  CASE WHEN (SELECT phase='OPEN' FROM ppw_worlds WHERE world_id=$1) THEN ${careerEpisodesSql("p.person_id","$4")} END AS episodes,achievement.recent_achievement,booker.notebook,${careerProjectProfileFields}`:``}
 FROM ppw_people p
 ${currentWrestlerTitlesJoin}
 LEFT JOIN ppw_medical_absences medical ON medical.world_id=p.world_id
   AND medical.person_id=p.person_id AND medical.status='ACTIVE'
   AND medical.injured_week_index<$4 AND medical.cleared_week_index>$4
  LEFT JOIN ppw_portable_personas identity ON identity.world_id=p.world_id
  AND identity.person_id=p.person_id
 LEFT JOIN ppw_promotion_wrestler_alignments aligned ON aligned.world_id=p.world_id
  AND aligned.person_id=p.person_id AND aligned.promotion_id=$2
 -- Bounded indexed lateral reads stay inside the existing one-person SELECT.
 -- No extra query or information from another human promotion.
 LEFT JOIN LATERAL (
  SELECT coalesce(jsonb_agg(jsonb_build_object(
   'kind',recent.kind,'weekIndex',recent.occurred_week_index)
   ORDER BY recent.occurred_week_index DESC),'[]'::jsonb) AS motivation_memories
  FROM (SELECT kind,occurred_week_index FROM ppw_backstage_memories
   WHERE world_id=p.world_id AND promotion_id=$2 AND person_id=p.person_id
    AND (NOT handover_private OR kind IN ('TITLE_WON','MEDICAL_ABSENCE'))
    AND occurred_week_index BETWEEN greatest(0,$4-26) AND $4
   ORDER BY occurred_week_index DESC,memory_id DESC LIMIT 12) recent
 ) remembered ON TRUE
 LEFT JOIN LATERAL (
  SELECT jsonb_build_object('kind',r.kind,'status',r.status,
   'createdWeekIndex',r.created_week_index,'dueWeekIndex',r.due_week_index,
   'relevantTitle',r.relevant_title,'decision',r.decision,
   'respondedWeekIndex',r.responded_week_index,
   'followThroughWeekIndex',r.follow_through_week_index,
   'relatedName',partner.name,
   'verifiedShows',coalesce(r.team_verified_matches,r.rival_verified_matches,
    r.working_verified_shows)) AS motivation_request
  FROM ppw_backstage_requests r
  LEFT JOIN ppw_people partner ON partner.world_id=r.world_id
   AND partner.person_id=r.related_person_id AND partner.status='ACTIVE'
   AND EXISTS(SELECT 1 FROM ppw_contracts partner_deal
    WHERE partner_deal.world_id=r.world_id
     AND partner_deal.promotion_id=r.promotion_id
     AND partner_deal.person_id=r.related_person_id
     AND partner_deal.status='SIGNED'
     AND partner_deal.start_week_index<=$4
     AND partner_deal.expires_week_index>=$4
     AND (partner_deal.family='EXCLUSIVE'
      OR partner_deal.remaining_dates IS NULL
      OR partner_deal.remaining_dates>0))
  WHERE r.world_id=p.world_id AND r.promotion_id=$2 AND r.person_id=p.person_id
   AND (NOT r.handover_private OR r.status='PROMISED')
   AND r.created_week_index BETWEEN greatest(0,$4-26) AND $4
   AND (r.status IN ('PENDING','PROMISED') OR
    (r.status='ANSWERED' AND r.follow_through_week_index IS NULL
     AND r.responded_week_index BETWEEN greatest(0,$4-8) AND $4
     AND ((r.kind='RIVALRY_PITCH' AND r.decision='EXPLORE_RIVALRY')
      OR (r.kind='TAG_TEAM_PITCH' AND r.decision='EXPLORE_TEAM')
      OR (r.kind='MENTORSHIP_PITCH' AND r.decision='EXPLORE_MENTORSHIP'))
     AND partner.person_id IS NOT NULL))
  ORDER BY CASE WHEN r.status IN ('PENDING','PROMISED') THEN 0 ELSE 1 END,
   r.created_week_index DESC,r.request_id DESC LIMIT 1
 ) expressed ON TRUE
 ${includeDossier?dossierContextSql+careerProjectProfileSql+
  ` LEFT JOIN LATERAL (${bookersNotebookSql}) booker ON TRUE`:``}
 WHERE p.world_id=$1 AND p.person_id=$3`;

/** Display-only context for one dossier. Existing owner, promotion/person,
 * and company/date indices bound these reads inside the profile statement.
 * The repertoire mutation uses the shorter identity projection. */
const dossierContextSql=String.raw`
 LEFT JOIN ppw_character_managers character_pair ON (character_pair.world_id,character_pair.promotion_id,character_pair.client_id)
  =(p.world_id,$2,p.person_id) AND ${characterManagerRights("p","$2","$4",false)}
 LEFT JOIN ppw_people guide ON (guide.world_id,guide.person_id)=(character_pair.world_id,character_pair.manager_id)
 LEFT JOIN ppw_crowd_following match_fans
  ON (match_fans.world_id,match_fans.promotion_id,match_fans.person_id,match_fans.context)
   =(p.world_id,$2,p.person_id,'MATCH')
 LEFT JOIN ppw_crowd_following segment_fans
  ON (segment_fans.world_id,segment_fans.promotion_id,segment_fans.person_id,segment_fans.context)
   =(p.world_id,$2,p.person_id,'SEGMENT')
 LEFT JOIN LATERAL (
  SELECT sum((item.seller->>'amount')::bigint)::text AS sales
  FROM ppw_ledger_events e CROSS JOIN LATERAL jsonb_array_elements(e.payload->'merchandiseSellers') item(seller)
  WHERE e.world_id=p.world_id AND e.payload->>'promotionId'=$2
   AND e.event_type IN ('SHOW_EVENT_ECONOMICS','PROMOTION_RECURRING_FINANCES')
   AND ${weekDateRangeSql("e","greatest(0,$4-4)","$4-1")}
   AND item.seller->>'personId'=p.person_id
 ) retail ON true
 LEFT JOIN LATERAL (
  SELECT coalesce(jsonb_agg(jsonb_build_object('id',active.programme_id,
   'format',active.programme_format,'title',title.name,'opposition',ARRAY(
    SELECT coalesce(person.name,team.name)
    FROM ppw_programme_side_refs r
    LEFT JOIN ppw_people person ON person.world_id=r.world_id
     AND person.person_id=r.ref_id AND r.ref_kind='PERSON'
    LEFT JOIN ppw_tag_teams team ON team.world_id=r.world_id
     AND team.team_id=r.ref_id AND r.ref_kind='TEAM'
    WHERE r.world_id=p.world_id AND r.promotion_id=$2
     AND r.programme_id=active.programme_id AND r.side<>active.side
     AND coalesce(person.name,team.name) IS NOT NULL
    ORDER BY r.position
   )) ORDER BY active.started_week_index DESC NULLS LAST,active.programme_id),
   '[]'::jsonb) AS active_programmes
  FROM (
   SELECT story.programme_id,story.programme_format,story.championship_id,
    story.started_week_index,part.side
   FROM ppw_programme_participants part
   JOIN ppw_programmes story ON story.world_id=part.world_id
    AND story.promotion_id=part.promotion_id AND story.programme_id=part.programme_id
   WHERE part.world_id=p.world_id AND part.promotion_id=$2 AND part.person_id=p.person_id
    AND story.status='ACTIVE'
   ORDER BY story.started_week_index DESC NULLS LAST,story.programme_id LIMIT 3
  ) active
  LEFT JOIN ppw_championships title ON title.world_id=p.world_id
   AND title.promotion_id=$2 AND title.championship_id=active.championship_id
 ) programmes ON true
 LEFT JOIN LATERAL (
  SELECT jsonb_build_object('id',r.request_id,'decision',r.decision,'status',r.status,
   'dueWeekIndex',r.due_week_index,'title',coalesce(title.name,r.relevant_title),
   'planned',CASE WHEN card.show_name IS NOT NULL THEN jsonb_build_object(
    'showName',card.show_name,'year',card.year,'week',card.week,
    'status',card.status,'kind',card.kind) END) AS booking_promise
  FROM ppw_backstage_requests r
  LEFT JOIN ppw_championships title ON title.world_id=r.world_id
   AND title.promotion_id=r.promotion_id AND title.championship_id=r.promised_championship_id
  LEFT JOIN LATERAL (${plannedPromiseBookingSql("r","$4")}) card ON true
  WHERE r.world_id=p.world_id AND r.promotion_id=$2 AND r.person_id=p.person_id
   AND r.status IN ('PENDING','PROMISED') AND r.status='PROMISED'
  LIMIT 1
 ) promise ON true
 LEFT JOIN LATERAL (
  SELECT jsonb_build_object('showName',coalesce(draft.show_name,'Weekly show'),
   'year',done.year,'week',done.week,'stars',report.rating_stars,
   'title',title.name,'titleChanged',coalesce(contest.title_changed,false)) AS recent_achievement
  FROM (
   SELECT s.world_id,s.promotion_id,s.show_id,s.year,s.week
   FROM ppw_completed_shows s
   JOIN ppw_week_resolution_seals seal ON seal.world_id=s.world_id
    AND seal.year=s.year AND seal.week=s.week
   WHERE s.world_id=p.world_id AND s.promotion_id=$2
    AND ${weekDateRangeSql("s","greatest(0,$4-4)","$4-1")}
   ORDER BY s.year DESC,s.week DESC,s.show_id DESC LIMIT 12
  ) done
  JOIN LATERAL (
   SELECT match_id FROM ppw_individual_field_career_effects
   WHERE world_id=done.world_id AND show_id=done.show_id AND person_id=p.person_id AND won
   UNION ALL
   SELECT match_id FROM ppw_tag_match_career_effects
   WHERE world_id=done.world_id AND show_id=done.show_id AND person_id=p.person_id AND won
  ) result ON true
  JOIN ppw_completed_show_matches match ON match.world_id=done.world_id
   AND match.show_id=done.show_id AND match.match_id=result.match_id
  LEFT JOIN ppw_booking_drafts draft ON draft.world_id=done.world_id AND draft.draft_id=done.show_id
  LEFT JOIN ppw_completed_match_report_facts report ON report.world_id=done.world_id
   AND report.show_id=done.show_id AND report.match_id=result.match_id
  LEFT JOIN ppw_championship_contests contest ON contest.world_id=done.world_id
   AND contest.promotion_id=done.promotion_id AND contest.show_id=done.show_id
   AND contest.slot_id=result.match_id
  LEFT JOIN ppw_championships title ON title.world_id=done.world_id
   AND title.promotion_id=done.promotion_id AND title.championship_id=contest.championship_id
  ORDER BY done.year DESC,done.week DESC,coalesce(contest.title_changed,false) DESC,
   done.show_id DESC,match.position DESC,contest.championship_id LIMIT 1
 ) achievement ON true
`;
function parsedPersona(p:Person):PortablePersona{
 return p.persona_record?
  validatePortablePersona(p.persona_record,p.name):
  originalPersonaBaseline(p.name,p.portable_gimmick_id);
}
export async function readWrestlerProfile(pool:TransactionPool,s:ProfileScope){
 if(![s.worldId,s.promotionId,s.playerId,s.personId].every(validId))
  throw new Error("Invalid wrestler profile scope");
 return withSqlClient(pool,async tx=>{
  const auth=await authorised(tx,s);
  const people=await tx.query<ProfilePerson>(personSql(true),
   [s.worldId,s.promotionId,s.personId,auth.currentWeekIndex]);
  if(people.length!==1)throw new Error("Wrestler not found");
  const p=people[0]!;
  // Private payments: fetch detailed terms only for the current controller.
  const contracts=await tx.query<Contract>(String.raw`
   WITH ${bookingEvidenceCtes("$1",`$4-${MEANINGFUL_BOOKING_WEEKS}`,"$4-1","$3")}
   SELECT c.promotion_id,p.name AS promotion_name,c.family,c.remaining_dates,
    CASE WHEN c.promotion_id=$3 THEN jsonb_build_object('opportunities',usage.opportunities,
     'meaningfulWeeks',usage.meaningful,'value',usage.value,'headlines',usage.headlines,'featured',usage.featured) END AS booking_usage,
    coalesce(trust.trust,annual.trust)::float8 AS working_trust,
    (SELECT max(rest.due_week_index) FROM ppw_backstage_requests rest WHERE c.promotion_id=$3
     AND (rest.world_id,rest.promotion_id,rest.person_id)=(c.world_id,c.promotion_id,c.person_id)
     AND rest.decision='AGREE_REST' AND rest.status='PROMISED' AND rest.due_week_index>=$4) AS rest_through,
    c.start_week_index,c.expires_week_index,
    CASE WHEN c.promotion_id=$3 THEN c.role_expectation ELSE NULL END AS role_expectation,
    CASE WHEN c.promotion_id=$3 THEN c.weekly_guarantee::text ELSE NULL END AS weekly_guarantee,
    CASE WHEN c.promotion_id=$3 THEN c.appearance_fee::text ELSE NULL END AS appearance_fee,
    CASE WHEN c.promotion_id=$3 THEN c.creative_control ELSE NULL END AS creative_control
   FROM ppw_contracts c JOIN ppw_promotions p ON p.world_id=c.world_id
    AND p.promotion_id=c.promotion_id
   LEFT JOIN ppw_backstage_promotion_trust trust ON (trust.world_id,trust.promotion_id,trust.person_id)
    =(c.world_id,$3,c.person_id) AND c.promotion_id=$3
   LEFT JOIN ppw_promotion_talent_trust annual ON (annual.world_id,annual.promotion_id,annual.person_id)
    =(c.world_id,$3,c.person_id) AND c.promotion_id=$3
   LEFT JOIN LATERAL (${bookingUsageSql("c","c.world_id","c.person_id")}) usage ON c.promotion_id=$3
   WHERE c.world_id=$1 AND c.person_id=$2 AND c.status='SIGNED'
    AND c.expires_week_index>=$4
   ORDER BY (c.promotion_id=$3) DESC,(c.start_week_index<=$4) DESC,
    c.expires_week_index DESC,c.contract_id LIMIT 9`,
   [s.worldId,s.personId,s.promotionId,auth.currentWeekIndex]);
  const own=contracts.find(c=>c.promotion_id===s.promotionId &&
   c.start_week_index<=auth.currentWeekIndex);
  const isMemory=(value:unknown):value is {kind:string;weekIndex:number}=>{
   if(!value||typeof value!=="object")return false;
   const m=value as {kind?:unknown;weekIndex?:unknown};
   return typeof m.kind==="string"&&typeof m.weekIndex==="number";
  };
  const memories=Array.isArray(p.motivation_memories)?
   p.motivation_memories.filter(isMemory):[];
  const value=p.motivation_request;
  const request=value&&typeof value==="object"&&
   typeof (value as {kind?:unknown}).kind==="string"&&
   typeof (value as {status?:unknown}).status==="string"&&
   typeof (value as {createdWeekIndex?:unknown}).createdWeekIndex==="number"?
   value as {kind:string;status:string;createdWeekIndex:number;
    dueWeekIndex:number|null;relevantTitle:string|null;
    relatedName:string|null;verifiedShows:number|null;
    decision:string|null;respondedWeekIndex:number|null;
    followThroughWeekIndex:number|null}:null;
  const motivation=livingWrestlerMotivation({
   onRoster:!!own,status:p.status,careerStage:p.career_stage,
   momentum:p.momentum,morale:p.morale,fatigue:p.fatigue,
   currentWeekIndex:auth.currentWeekIndex,
   championships:normaliseCurrentTitles(p.championship_titles),
   memories,requests:request?[request]:[]
  });
  const promise=p.booking_promise;
  const chapter=promise?describeBookingCommitment({
   decision:promise.decision,status:promise.status,dueWeekIndex:promise.dueWeekIndex,
   plannedBooking:promise.planned,relevantTitle:promise.title,
   assessmentReason:null,trustDelta:0
  },auth.currentWeekIndex):null;
  const commitment=chapter&&promise?{...chapter,conversationId:promise.id}:null;
  const teams=await tx.query<{name:string;team_id:string}>(String.raw`
   SELECT t.name,t.team_id FROM ppw_tag_team_members m
   JOIN ppw_tag_teams t ON t.world_id=m.world_id AND t.team_id=m.team_id
   WHERE m.world_id=$1 AND m.person_id=$2 AND m.active AND t.status='ACTIVE'
   ORDER BY t.name LIMIT 11`,[s.worldId,s.personId]);
  const stables=await tx.query<{name:string;stable_id:string}>(String.raw`
   SELECT s.name,s.stable_id FROM ppw_stable_memberships m
   JOIN ppw_stables s ON s.world_id=m.world_id AND s.promotion_id=m.promotion_id
    AND s.stable_id=m.stable_id
   WHERE m.world_id=$1 AND m.promotion_id=$2 AND m.person_id=$3
    AND m.active AND s.status='ACTIVE' ORDER BY s.name LIMIT 11`,
   [s.worldId,s.promotionId,s.personId]);
  const connections=await tx.query<{change:WorkingChange|null;name:string;professional_trust:number;
   familiarity:number;rivalry_heat:number;affinity:number;tags:unknown}>(String.raw`
   SELECT ${workingChangeSql("$3","$4")} AS change,other.name,r.professional_trust,r.familiarity,r.rivalry_heat,r.affinity,r.tags
   FROM ppw_wrestler_relationships r JOIN ppw_people other
    ON other.world_id=r.world_id
    AND other.person_id=CASE WHEN r.person_a_id=$2 THEN r.person_b_id ELSE r.person_a_id END
   WHERE r.world_id=$1 AND (r.person_a_id=$2 OR r.person_b_id=$2)
   ORDER BY r.familiarity DESC,r.professional_trust DESC LIMIT 9`,
   [s.worldId,s.personId,s.promotionId,auth.currentWeekIndex]);
  const history=await tx.query<{revision:number;previous_persona:unknown;
   started_week_index:number;ended_week_index:number}>(String.raw`
   SELECT revision,previous_persona,started_week_index,ended_week_index
   FROM ppw_portable_persona_history
   WHERE world_id=$1 AND person_id=$2 ORDER BY revision DESC LIMIT 11`,
   [s.worldId,s.personId]);
  return {personId:p.person_id,name:p.name,division:p.booking_division,
   ...(own&&p.portrait_provenance&&auth.can_edit?{canSetPortrait:true,privatePortraitSlotsUsed:auth.portrait_slots_used}:{}),
   ...(own&&p.portrait_provenance&&auth.private_portrait?{privatePortrait:true}:{}),
   ...(p.wrestling_manager_skill!==null?{managerOnly:p.manager_only,managerSkill:p.wrestling_manager_skill}:{}),
   championships:normaliseCurrentTitles(p.championship_titles),
   status:p.status,careerStage:p.career_stage,
   biologicalAge:p.biological_age,careerExperience:p.career_experience,
   generatedTalent:p.generated_talent,debutWeekIndex:p.debut_week_index,
   developmentAptitude:p.development_aptitude,careerProject:p.career_project,
   careerMentors:p.career_mentors,careerProjectCount:p.career_project_count,
   careerBreakthrough:p.career_breakthrough,
   canEditCareerProject:auth.can_edit,
    medicalSeverity:p.medical_clearance_week_index===null?null:p.medical_severity,
    medicalWeeksRemaining:p.medical_clearance_week_index===null?null:
     p.medical_clearance_week_index-auth.currentWeekIndex,
   marketWeeklyValue:recordedMarketWeeklyValue({popularity:p.popularity,recognition:p.recognition,
    inRingQuality:p.in_ring_quality,matchCraft:p.match_craft,presentation:p.presentation,careerStage:p.career_stage}),
   merchandiseSales:Number(p.merchandise_sales??0),
   merchandiseAskingPremium:merchandiseAskingPremium(p.merchandise_leverage),
   characterManager:p.character_manager,
   popularity:p.popularity,recognition:p.recognition,momentum:p.momentum,
   overness:p.overness,gimmickReception:p.gimmick_reception,
   crowdFollowing:{matches:p.match_following,segments:p.segment_following},
   morale:p.morale,inRingQuality:p.in_ring_quality,matchCraft:p.match_craft,
   presentation:p.presentation,stamina:p.stamina,safety:p.safety,
   fatigue:p.fatigue,wear:p.wear,alignment:effectiveWrestlerAlignment(auth.seed,p.person_id,p.default_alignment,p.alignment),
   persona:parsedPersona(p),motivation,
   ...(p.episodes?{episodes:p.episodes}:{}),activeProgrammes:p.active_programmes,commitment,recentAchievement:p.recent_achievement,
   canBookThisWeek:!!own&&auth.can_edit&&p.status==="ACTIVE",
   contracts:contracts.map(c=>({promotionId:c.promotion_id,promotion:c.promotion_name,
    isYours:c.promotion_id===s.promotionId,family:c.family,
    role:c.role_expectation,remainingDates:c.remaining_dates,
    startWeekIndex:c.start_week_index,expiresWeekIndex:c.expires_week_index,
    weeklyGuarantee:c.weekly_guarantee===null?null:Number(c.weekly_guarantee),
    appearanceFee:c.appearance_fee===null?null:Number(c.appearance_fee),
    creativeControl:c.creative_control})),
   teams:teams.slice(0,10).map(t=>({id:t.team_id,name:t.name})),
   stables:stables.slice(0,10).map(t=>({id:t.stable_id,name:t.name})),
   notebook:(p.notebook??[]).map(bookingObservation),
   connections:connections.slice(0,8).map(c=>({
    ...(c.change?{change:c.change}:{}),name:c.name,professionalTrust:c.professional_trust,familiarity:c.familiarity,
    rivalryHeat:c.rivalry_heat,affinity:c.affinity,
    tags:Array.isArray(c.tags)?c.tags.filter((t):t is string=>typeof t==="string"):[],
   })),
   history:history.slice(0,10).map(h=>({
    revision:h.revision,persona:validatePortablePersona(h.previous_persona,p.name),
    from:h.started_week_index,to:h.ended_week_index})),
   backstageWork:own?.booking_usage?{
    standing:earnedBookingStanding(own.booking_usage),usage:own.booking_usage,
    workingTrust:own.working_trust,restThrough:own.rest_through,
   }:null,
   onYourRoster:!!own,sharedHuman:p.shared_human,
   // MPR11.9: what a dossier alignment change would cost right now.
   alignmentChange:own&&auth.can_edit&&!p.shared_human&&p.status==="ACTIVE"&&!p.manager_only?(()=>{
    const terms=alignmentChangeTerms(alignmentEvidence(p.alignment_evidence,auth.currentWeekIndex));
    return {free:terms.free,reason:terms.reason,momentumCost:terms.momentumCost,
     popularityCost:terms.popularityCost,copy:alignmentChangeCopy(terms)};
   })():null,
   canEdit:!!own&&auth.can_edit&&!p.shared_human&&p.status==="ACTIVE",
   currentWeekIndex:auth.currentWeekIndex,worldRevision:Number(auth.revision)};
 });
}
function repertoireNames(value:unknown,label:string):string[]{
 if(!Array.isArray(value)||value.length>12||!value.every(x=>
  typeof x==="string"&&!!x.trim()&&x.length<=80))
  throw new Error("Invalid "+label+" repertoire");
 const trimmed=value.map((n:string)=>n.trim());
 if(new Set(trimmed.map((n:string)=>n.toLocaleLowerCase("en-GB"))).size!==trimmed.length)
  throw new Error("Duplicate "+label+" move names");
 return trimmed;
}
function moveList(previous:PortableIdentityMove[],names:string[]):PortableIdentityMove[]{
 return names.map(name=>{
  const known=previous.find(m=>m.name.toLowerCase()===name.toLowerCase());
  return known?{...known,name}: {name,category:"OTHER" as const,source:"PPW_AUTHORED" as const};
 });
}
/** An authorised human booker may correct moves and presentation style.
 * Repackaging/gimmick remains a separate wrestler-consent proposal.
 * Another human employer blocks unilateral edits of a shared identity.
 */
export async function editWrestlerRepertoire(pool:TransactionPool,s:RepertoireEdit){
 if(![s.worldId,s.promotionId,s.playerId,s.personId].every(validId)||
  ![s.primaryStyle,s.secondaryStyle].every(v=>v===null||
   WRESTLING_STYLES.some(style=>style===v))||
  s.primaryStyle!==null&&s.primaryStyle===s.secondaryStyle)
  throw new Error("Invalid wrestler style");
 const signatures=repertoireNames(s.signatureMoves,"signature");
 const finishes=repertoireNames(s.finishingMoves,"finisher");
 return applyWorldCommand(pool,{worldId:s.worldId,playerId:s.playerId,
  requestId:s.requestId,expectedRevision:s.expectedRevision,
  commandType:"EDIT_WRESTLER_REPERTOIRE",requiresOpenWeek:true,
  execute:async tx=>{
   const auth=await authorised(tx,s);
   const person=await tx.query<Person>(personSql(),
    [s.worldId,s.promotionId,s.personId,auth.currentWeekIndex]);
   if(person.length!==1||person[0]!.shared_human||person[0]!.status!=="ACTIVE")
    throw new Error("Wrestler is not available for shared identity editing");
   const rights=await tx.query<{contract_id:string}>(String.raw`
    SELECT c.contract_id FROM ppw_contracts c
    WHERE c.world_id=$1 AND c.promotion_id=$2 AND c.person_id=$3
     AND c.status='SIGNED' AND c.start_week_index<=$4
     AND c.expires_week_index>=$4 LIMIT 1`,
    [s.worldId,s.promotionId,s.personId,auth.currentWeekIndex]);
   if(rights.length!==1)throw new Error("Only your current roster is editable");
   const before=person[0]!,previous=parsedPersona(before);
   const next=validatePortablePersona({...previous,
    primaryStyle:s.primaryStyle,secondaryStyle:s.secondaryStyle,
    signatureMoves:moveList(previous.signatureMoves,signatures),
    finishingMoves:moveList(previous.finishingMoves,finishes),
    source:"GAME_AUTHORED"},before.name);
   const current=await tx.query<{revision:number;introduced_week_index:number}>(String.raw`
    SELECT revision,introduced_week_index FROM ppw_portable_personas
    WHERE world_id=$1 AND person_id=$2 FOR UPDATE`,[s.worldId,s.personId]);
   if(current.length){
    await tx.query(String.raw`
     UPDATE ppw_portable_personas SET revision=revision+1,persona=$3::jsonb,
      provenance='GAME_AUTHORED',introduced_week_index=$4,changed_by_promotion_id=$5
     WHERE world_id=$1 AND person_id=$2`,
     [s.worldId,s.personId,JSON.stringify(next),auth.currentWeekIndex,s.promotionId]);
    await tx.query(String.raw`
     INSERT INTO ppw_portable_persona_history(world_id,person_id,revision,
      previous_persona,started_week_index,ended_week_index,changed_by_promotion_id)
     VALUES($1,$2,$3,$4::jsonb,$5,$6,$7)`,
     [s.worldId,s.personId,current[0]!.revision,JSON.stringify(previous),
      current[0]!.introduced_week_index,auth.currentWeekIndex,s.promotionId]);
   }else{
    await tx.query(String.raw`
     INSERT INTO ppw_portable_personas(world_id,person_id,revision,persona,
      provenance,introduced_week_index,changed_by_promotion_id)
     VALUES($1,$2,1,$3::jsonb,'GAME_AUTHORED',$4,$5)`,
     [s.worldId,s.personId,JSON.stringify(next),auth.currentWeekIndex,s.promotionId]);
   }
   return {personId:s.personId,persona:next};
  }});
}
