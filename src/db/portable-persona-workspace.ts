import {careerEpisodesSql,type CareerEpisode} from "./career-episodes.js";
import {lossReply} from "../domain/career-episodes.js";
import {worldStaff,type StaffRole} from "../domain/world-staff.js";
import {staffAlumnusSql} from "../domain/alumni-staff-catalog.js";
import {careerAmbitionNotes,wrestlerCareerAmbition,wrestlerPersonality,wrestlerTraits,
 wrestlerTraitLabels} from "../domain/wrestler-personality.js";
import {plannedPromiseBookingSql,promisedTitleFocusSql,titlePromiseTargetSql} from "./backstage-promise-sql.js";
import {isBookingPromise,type PromiseBookingFocus} from "../domain/backstage-booking-commitment.js";
import {gimmickFreshness} from "../domain/gimmick-lab.js";
import {managementProgrammeSql} from "./backstage-management-programme.js";
import {weekDateRangeSql} from "./week-date-sql.js";
/** Roster-scoped, read-only wrestler-owned personas. The 643-roster guide is
 * static application content: never transferred from Neon or mistaken for a
 * wrestler's negotiated PPW career history.
 */
import {withSqlClient} from "./postgres.js";
import {readWorldMail,type WorldMail} from "./backstage-world-mail.js";
import type {TransactionPool} from "./transaction.js";
import type {BackstageDecision,BackstageKind} from "../domain/backstage-conversations.js";
import type {BackstageManagementContext} from "../domain/backstage-management-context.js";
import {originalPersonaBaseline,validatePortablePersona,wrestlerIdentityReference}
 from "../domain/portable-persona.js";
export interface PersonaScope{
 worldId:string;promotionId:string;playerId:string;personId?:string;
 inboxOnly?:boolean;
}
export async function readPortablePersonaWorkspace(pool:TransactionPool,s:PersonaScope){
 return withSqlClient(pool,async tx=>{
  const owns=await tx.query<{year:number;week:number;revision:string|number;
   phase:string;booking_open:boolean;seed:string;
   staff_contacts:{staffId:string;role:StaffRole;name:string|null;legacy:boolean}[]}>([
   "SELECT w.year,w.week,w.revision,w.phase,(w.phase='OPEN' AND",
   "w.next_lock_at>clock_timestamp()) AS booking_open,w.seed::text AS seed,",
   `CASE WHEN $4::boolean THEN COALESCE((SELECT jsonb_agg(jsonb_build_object(
    'staffId',e.staff_id,'role',e.role,'name',coalesce(alias.alias,
     ${staffAlumnusSql("e")}->>'name'),'legacy',legacy.staff_id IS NOT NULL) ORDER BY e.role)
    FROM ppw_staff_employments e
    LEFT JOIN ppw_staff_legacy_identities legacy ON legacy.world_id=e.world_id AND legacy.staff_id=e.staff_id
    LEFT JOIN ppw_kp_staff_aliases alias ON alias.world_id=e.world_id AND alias.promotion_id=e.promotion_id
     AND alias.staff_id=e.staff_id AND alias.player_id=$3
    WHERE e.world_id=w.world_id AND e.promotion_id=$2 AND e.status='ACTIVE'
     AND (w.year-1)*52+w.week-1 BETWEEN e.start_week_index AND e.expires_week_index
   ),'[]'::jsonb) ELSE '[]'::jsonb END AS staff_contacts`,
   "FROM ppw_worlds w JOIN ppw_promotion_controls c ON c.world_id=w.world_id",
   "JOIN ppw_memberships m ON m.world_id=c.world_id AND m.player_id=c.player_id",
   "JOIN ppw_promotions p ON p.world_id=c.world_id AND p.promotion_id=c.promotion_id",
   "WHERE w.world_id=$1 AND c.promotion_id=$2 AND c.player_id=$3",
   "AND c.active AND m.status='ACTIVE' AND p.lifecycle='ACTIVE'"
  ].join(" "),[s.worldId,s.promotionId,s.playerId,s.inboxOnly===true]);
  if(owns.length!==1)throw new Error("Portable identity access denied");
  const now=(owns[0]!.year-1)*52+owns[0]!.week-1;
  const updating=owns[0]!.phase==="UPDATING";
  // Company mail is a bounded inbox-only read. Opening a specific wrestler
  // should not repeat it or inflate the existing private-thread SQL budget.
  const worldMessages=s.inboxOnly?await readWorldMail(tx,s):[];
  const staff=owns[0]!.staff_contacts;
  const staffNames=staff.length?new Map(worldStaff(owns[0]!.seed,
   staff.filter(entry=>entry.legacy).map(entry=>entry.staffId)).map(entry=>[entry.staffId,entry.name])):null;
  const staffContacts=staff.flatMap(entry=>{
   const name=entry.name??staffNames?.get(entry.staffId);
   return name?[{staffId:entry.staffId,role:entry.role,name}]:[];
  });
  const mailPayload:{worldMessages?:WorldMail[];staffContacts?:typeof staffContacts}=
   s.inboxOnly?{worldMessages,staffContacts}:{};
  // One bounded roster read: currently signed wrestlers and a private,
  // read-only history for the latest 50 departed conversation contacts.
  const roster=await tx.query<{person_id:string;name:string;
   portable_gimmick_id:string|null;morale:number|null;
   momentum:number|null;career_stage:string|null;status:string;
   fatigue:number|null;recognition:number|null;contact_type:"ROSTER"|"MANAGER"|"FORMER"}>([
   "WITH current_roster AS (",
   "SELECT DISTINCT p.person_id,p.name,p.portable_gimmick_id,p.morale,",
   "p.momentum,p.career_stage,p.status,p.fatigue,p.recognition,",
   "CASE WHEN p.manager_only THEN 'MANAGER' ELSE 'ROSTER' END AS contact_type,true AS is_current",
   "FROM ppw_people p JOIN ppw_contracts c",
   "ON c.world_id=p.world_id AND c.person_id=p.person_id",
   // An injured signed wrestler is still on the manager's roster and must
   // retain their private recovery conversation and reply controls.
   "WHERE p.world_id=$1 AND c.promotion_id=$2",
   "AND p.status IN ('ACTIVE','INJURED')",
   "AND c.status='SIGNED' AND c.start_week_index<=$3",
   "AND c.expires_week_index>=$3 ORDER BY p.name,p.person_id LIMIT 501",
   "), former_ids AS (",
   "SELECT r.person_id,max(r.created_week_index) AS last_contact",
   "FROM ppw_backstage_requests r",
   "WHERE r.world_id=$1 AND r.promotion_id=$2",
   "AND (NOT r.handover_private OR r.status='PROMISED')",
   "AND NOT EXISTS(SELECT 1 FROM current_roster live",
   "WHERE live.person_id=r.person_id)",
   "GROUP BY r.person_id ORDER BY last_contact DESC,r.person_id LIMIT 51",
   "), former_roster AS (",
   "SELECT p.person_id,p.name,p.portable_gimmick_id,p.morale,p.momentum,",
   "p.career_stage,p.status,p.fatigue,p.recognition,'FORMER' AS contact_type,false AS is_current FROM former_ids old JOIN ppw_people p",
   "ON p.world_id=$1 AND p.person_id=old.person_id",
   "), combined AS (SELECT * FROM current_roster UNION ALL",
   "SELECT * FROM former_roster)",
   "SELECT person_id,name,portable_gimmick_id,morale,momentum,career_stage,status,fatigue,recognition,contact_type",
   "FROM combined ORDER BY is_current DESC,name,person_id LIMIT 552"
  ].join(" "),[s.worldId,s.promotionId,now]);
  if(roster.length>550)throw new Error("Too many Backstage contacts");
  // One bounded inbox read for the whole controlled roster, not a query per contact.
  const inbox=roster.length?await tx.query<{person_id:string;
   requested_gimmick_id:string;status:string;reason:string;
   submitted_week_index:number}>([
   "SELECT DISTINCT ON (r.person_id) r.person_id,r.requested_gimmick_id,",
   "r.status,r.reason,r.submitted_week_index",
   "FROM ppw_persona_change_requests r",
   "WHERE r.world_id=$1 AND r.promotion_id=$2 AND NOT r.handover_private",
   "AND r.person_id=ANY($3::text[])",
   "ORDER BY r.person_id,r.submitted_week_index DESC,r.request_id DESC",
   "LIMIT 551"
  ].join(" "),[s.worldId,s.promotionId,roster.map(x=>x.person_id)]):[];
  const latestByPerson=new Map(inbox.map(x=>[x.person_id,x]));
  // Inbox-only renders the contact list without silently opening the first
  // wrestler. Detail reads happen only when that conversation is selected.
  if(s.inboxOnly&&s.personId!==undefined)
   throw new Error("Inbox request cannot select a wrestler");
  const selected=s.inboxOnly?undefined:s.personId??roster[0]?.person_id;
  if(selected!==undefined&&!roster.some(x=>x.person_id===selected))
   throw new Error("Only a current or historical promotion contact may be inspected");
  // One bounded read of the newest private message per roster member.
  const incoming=roster.length?await tx.query<{
   person_id:string;request_id:string;kind:string;status:string;
   read_week_index:number|null;created_week_index:number;
   career_stage_at_request:string|null;personality_voice:boolean;archived_through_week_index:number;
   last_activity_week_index:number}>([
   "SELECT DISTINCT ON (r.person_id) r.person_id,r.request_id,r.kind,r.status,",
   "r.read_week_index,r.created_week_index,r.career_stage_at_request,r.personality_voice,",
   "greatest(r.created_week_index,r.settled_week_index,",
   "CASE WHEN r.personality_voice AND r.responded_week_index+1<=($6-CASE WHEN $5::boolean THEN 1 ELSE 0 END)",
   "THEN r.responded_week_index+1 END) AS last_activity_week_index,",
   "coalesce(a.archived_through_week_index,-1) AS archived_through_week_index",
   "FROM ppw_backstage_requests r LEFT JOIN ppw_backstage_thread_archives a",
   "ON a.world_id=r.world_id AND a.promotion_id=r.promotion_id",
   "AND a.person_id=r.person_id AND a.player_id=$4",
   "WHERE r.world_id=$1 AND r.promotion_id=$2",
   "AND (NOT r.handover_private OR r.status='PROMISED')",
   "AND r.person_id=ANY($3::text[])",
   "AND (NOT $5::boolean OR r.created_week_index<$6)",
   "ORDER BY r.person_id,last_activity_week_index DESC,r.created_week_index DESC,r.request_id DESC LIMIT 551"
  ].join(" "),[s.worldId,s.promotionId,roster.map(x=>x.person_id),
   s.playerId,updating,now]):[];
  const incomingById=new Map(incoming.map(x=>[x.person_id,x]));
  const listed=roster.map(x=>({personId:x.person_id,name:x.name,
   latestIncoming:incomingById.get(x.person_id)?{
    ...incomingById.get(x.person_id)!,
    archived:incomingById.get(x.person_id)!.last_activity_week_index<=
     incomingById.get(x.person_id)!.archived_through_week_index,
   }:null,
   isCurrent:x.contact_type!=="FORMER",morale:x.morale,momentum:x.momentum,
   ...(x.contact_type==="MANAGER"?{managerOnly:true}:{}),
   careerStage:x.career_stage,status:x.status,fatigue:x.fatigue,
   lastMessage:latestByPerson.get(x.person_id)??null}));
  if(!selected)return {roster:listed,...mailPayload,personId:null,
   persona:null,backstageProfile:undefined,gimmickLab:undefined,history:[],recentRequests:[],conversations:[],memories:[],archetypes:[],
   documentedAlternates:[],worldYear:owns[0]!.year,
   worldWeek:owns[0]!.week,worldRevision:Number(owns[0]!.revision),
   canEdit:false,nextPitchWeek:0};
  const wrestler=roster.find(x=>x.person_id===selected)!;
  const currentContact=wrestler.contact_type!=="FORMER";
  const [current]=await tx.query<{episodes:CareerEpisode[]|null;persona:unknown;revision:number|null;
   introduced_week_index:number|null;negotiated:boolean|null;reception:number|null;
   presented_weeks:number;average_crowd:number|null;
   last_launch:{kind:"REPACKAGE"|"TURN";outcome:"CONNECTED"|"MIXED"|"COOL";weekIndex:number}|null;
   circle:{person_id:string;team_weeks:number;opponent_weeks:number}[]}>(`
   WITH recent AS (
    SELECT a.show_id,a.week_index,
     CASE WHEN a.person_a_id=$3 THEN a.person_b_id ELSE a.person_a_id END AS person_id,
     true AS teammate
    FROM ppw_tag_working_pair_appearances a
    WHERE $6::boolean AND a.world_id=$1 AND (a.person_a_id=$3 OR a.person_b_id=$3)
     AND a.week_index BETWEEN greatest(0,$4-12) AND $4-1 AND a.execution_quality>=68
    UNION ALL
    SELECT a.show_id,a.week_index,
     CASE WHEN a.person_a_id=$3 THEN a.person_b_id ELSE a.person_a_id END,
     false
    FROM ppw_singles_working_pair_appearances a
    WHERE $6::boolean AND a.world_id=$1 AND (a.person_a_id=$3 OR a.person_b_id=$3)
     AND a.week_index BETWEEN greatest(0,$4-12) AND $4-1 AND a.execution_quality>=68
   )
   , top_circle AS (SELECT recent.person_id,
    count(DISTINCT recent.week_index) FILTER(WHERE teammate)::integer AS team_weeks,
    count(DISTINCT recent.week_index) FILTER(WHERE NOT teammate)::integer AS opponent_weeks
   FROM recent JOIN ppw_completed_shows sh ON sh.world_id=$1 AND sh.show_id=recent.show_id
    AND sh.promotion_id=$2
   JOIN ppw_wrestler_relationships r ON r.world_id=$1
    AND r.person_a_id=least($3,recent.person_id) AND r.person_b_id=greatest($3,recent.person_id)
    AND r.professional_trust>=51 AND r.last_change_type='IMPROVEMENT'
   WHERE recent.person_id=ANY($5::text[])
   GROUP BY recent.person_id
   HAVING count(DISTINCT recent.week_index)>=2
   ORDER BY team_weeks DESC,opponent_weeks DESC,recent.person_id LIMIT 3)
   SELECT CASE WHEN $7 THEN ${careerEpisodesSql("$3","$4")} END AS episodes,stored.persona,stored.revision,stored.introduced_week_index,
    stored.provenance='NEGOTIATED' AS negotiated,person.gimmick_reception AS reception,
    exposure.presented_weeks,exposure.average_crowd,
    (SELECT jsonb_build_object('kind',launch.kind,'outcome',launch.outcome,'weekIndex',launch.week_index)
     FROM ppw_gimmick_presentations launch
     WHERE $6 AND launch.world_id=$1 AND launch.person_id=$3 AND launch.promotion_id=$2
      AND launch.week_index BETWEEN greatest(0,$4-12,coalesce(stored.introduced_week_index,0)) AND $4-1
     ORDER BY launch.week_index DESC,launch.presentation_id LIMIT 1) AS last_launch,
    coalesce((SELECT jsonb_agg(top_circle ORDER BY team_weeks DESC,opponent_weeks DESC,person_id)
     FROM top_circle),'[]'::jsonb) AS circle
   FROM ppw_people person LEFT JOIN ppw_portable_personas stored
    ON stored.world_id=person.world_id AND stored.person_id=person.person_id
   CROSS JOIN LATERAL (
    SELECT count(*)::integer AS presented_weeks,round(avg(weekly.response)::numeric,1)::float8 AS average_crowd
    FROM (
     SELECT max(segment.crowd_response) AS response
     FROM ppw_completed_shows show
     JOIN ppw_completed_show_segments segment ON segment.world_id=show.world_id AND segment.show_id=show.show_id
     JOIN ppw_card_slots slot ON slot.world_id=segment.world_id AND slot.draft_id=segment.show_id AND slot.slot_id=segment.slot_id
     WHERE $6 AND show.world_id=$1 AND show.promotion_id=$2
      AND ${weekDateRangeSql("show","greatest(0,$4-8,coalesce(stored.introduced_week_index,0))","$4-1")}
      AND segment.authored_outcome='HAPPENS' AND segment.kind IN ('PROMO','INTERVIEW','VIDEO_PACKAGE','TURN','DEBUT')
      AND slot.payload->'actorIds' ? $3::text
     GROUP BY show.year,show.week
    ) weekly
   ) exposure
   WHERE person.world_id=$1 AND person.person_id=$3`,
  [s.worldId,s.promotionId,selected,now,roster.filter(person=>person.contact_type!=="FORMER").map(person=>person.person_id),currentContact,!updating]);
  if(!current)throw new Error("Missing wrestler identity projection");
  const persona=current.revision!==null?
   validatePortablePersona(current.persona,wrestler.name):
   originalPersonaBaseline(wrestler.name,wrestler.portable_gimmick_id);
  const history=await tx.query<{revision:number;previous_persona:unknown;
   started_week_index:number;ended_week_index:number;
   changed_by_promotion_id:string|null}>([
   "SELECT revision,previous_persona,started_week_index,ended_week_index,",
   "changed_by_promotion_id FROM ppw_portable_persona_history",
   "WHERE world_id=$1 AND person_id=$2",
   "ORDER BY revision DESC LIMIT 51"
  ].join(" "),[s.worldId,selected]);
  if(history.length>50)throw new Error("Persona history exceeds bounded limit");
  const recentRequests=await tx.query<{requested_gimmick_id:string;
   status:string;reason:string;submitted_week_index:number;
   assessed_resistance:number}>([
   "SELECT requested_gimmick_id,status,reason,submitted_week_index,",
   "assessed_resistance FROM ppw_persona_change_requests",
   "WHERE world_id=$1 AND person_id=$2 AND promotion_id=$3",
   "ORDER BY submitted_week_index DESC,request_id DESC LIMIT 5"
  ].join(" "),[s.worldId,selected,s.promotionId]);
  const conversations=await tx.query<{
   request_id:string;kind:BackstageKind;
   related_person_id:string|null;status:string;
   decision:BackstageDecision|null;
   created_week_index:number;responded_week_index:number|null;
   due_week_index:number|null;promised_role:string|null;
   observed_match_shows:number|null;observed_featured_shows:number|null;
   assessment_reason:string|null;trust_delta:number;
   working_verified_shows:number|null;working_trust_delta:number|null;
   observed_average_crowd:number|string|null;
   team_verified_matches:number|null;observed_execution_quality:number|string|null;
   rival_verified_matches:number|null;rival_professional_trust:number|string|null;
   follow_through_week_index:number|null;follow_through_kind:string|null;
   observed_absent_weeks:number|null;observed_losses:number|null;
   relevant_title:string|null;career_stage_at_request:string|null;personality_voice:boolean;personality_bank:boolean;
   active_programme_id:string|null;settled_week_index:number|null;management_context:BackstageManagementContext|null;
   promise_available_through:number|null;partner_available:boolean;title_promise_available:boolean;
   planned_show_name:string|null;planned_show_year:number|null;
   planned_show_id:string|null;title_focus:PromiseBookingFocus["title"];
   planned_show_week:number|null;planned_show_status:string|null;
   planned_slot_kind:string|null;editorial_reply_tone:number|null;
   editorial_message_text:string|null;editorial_reply_text:string|null;
   editorial_reply_week_index:number|null}>([
   "SELECT r.request_id,r.kind,r.related_person_id,r.status,r.decision,",
   "created_week_index,responded_week_index,due_week_index,",
   "promised_role,observed_match_shows,observed_featured_shows,",
   "assessment_reason,trust_delta,working_verified_shows,working_trust_delta,",
   "observed_average_crowd,",
   "team_verified_matches,observed_execution_quality,",
   "rival_verified_matches,rival_professional_trust,",
   "follow_through_week_index,follow_through_kind,",
   "observed_absent_weeks,observed_losses,relevant_title,career_stage_at_request,r.personality_voice,r.personality_bank,",
   "r.settled_week_index,CASE WHEN NOT r.handover_private THEN r.management_context END AS management_context,",
   "CASE WHEN NOT r.handover_private THEN r.editorial_reply_tone END AS editorial_reply_tone,",
   "CASE WHEN NOT r.handover_private AND (NOT $5::boolean OR r.created_week_index<$4) THEN r.editorial_message_text END AS editorial_message_text,",
   "CASE WHEN NOT r.handover_private AND (NOT $5::boolean OR r.editorial_reply_week_index IS NULL OR r.editorial_reply_week_index<$4) THEN r.editorial_reply_text END AS editorial_reply_text,",
   "CASE WHEN NOT r.handover_private AND (NOT $5::boolean OR r.editorial_reply_week_index IS NULL OR r.editorial_reply_week_index<$4) THEN r.editorial_reply_week_index END AS editorial_reply_week_index,",
   `CASE WHEN r.management_context IS NOT NULL AND NOT r.handover_private THEN
    (SELECT live.programme_id FROM (${managementProgrammeSql("r.world_id","r.promotion_id","r.person_id","$4")}) live)
    END AS active_programme_id,`,
   "CASE WHEN r.status='PENDING' THEN (SELECT max(deal.expires_week_index)",
   "FROM ppw_contracts deal WHERE deal.world_id=r.world_id",
   "AND deal.promotion_id=r.promotion_id AND deal.person_id=r.person_id",
   "AND deal.status='SIGNED' AND deal.start_week_index<=$4 AND deal.expires_week_index>$4",
   "AND (r.source_contract_id IS NULL OR deal.contract_id=r.source_contract_id)",
   "AND (deal.family='EXCLUSIVE' OR deal.remaining_dates>0)) END AS promise_available_through,",
   "CASE WHEN r.status='PENDING' AND r.related_person_id IS NOT NULL THEN EXISTS(",
   "SELECT 1 FROM ppw_contracts partner JOIN ppw_people person",
   "ON person.world_id=partner.world_id AND person.person_id=partner.person_id",
   "WHERE partner.world_id=r.world_id AND partner.promotion_id=r.promotion_id",
   "AND partner.person_id=r.related_person_id AND partner.status='SIGNED'",
   "AND person.status='ACTIVE' AND partner.start_week_index<=$4 AND partner.expires_week_index>=$4",
   "AND (partner.family='EXCLUSIVE' OR partner.remaining_dates IS NULL OR partner.remaining_dates>0))",
   "ELSE false END AS partner_available,",
   `CASE WHEN r.kind='TITLE_AMBITION' AND r.status='PENDING'
    THEN EXISTS(${titlePromiseTargetSql("r")}) ELSE false END AS title_promise_available,`,
   "booked.show_name AS planned_show_name,booked.year AS planned_show_year,",
   "CASE WHEN (booked.year-1)*52+booked.week-1=$4 THEN booked.draft_id END AS planned_show_id,",
   `CASE WHEN r.status='PROMISED' AND r.decision='PROMISE_TITLE_MATCH'
    THEN (${promisedTitleFocusSql("r")}) END AS title_focus,`,
   "booked.week AS planned_show_week,booked.status AS planned_show_status,",
   "booked.kind AS planned_slot_kind",
   "FROM ppw_backstage_requests r",
   // Only this selected wrestler's open private commitments, not an inbox
   // query per contact. A draft card never counts as a kept promise.
   `LEFT JOIN LATERAL (${plannedPromiseBookingSql("r","$4")}) booked ON TRUE`,
   "WHERE r.world_id=$1 AND r.promotion_id=$2",
   "AND (NOT r.handover_private OR r.status='PROMISED')",
   "AND r.person_id=$3 AND (NOT $5::boolean OR r.created_week_index<$4)",
   "ORDER BY r.created_week_index DESC,r.request_id DESC LIMIT 30"
  ].join(" "),[s.worldId,s.promotionId,selected,now,updating]);
  // Only the selected wrestler thread reads memory. Never inflate inbox
  // reads or pull rival-promoter conversations into this person's history.
  const memories=await tx.query<{kind:string;source_id:string;
   occurred_week_index:number;importance:number;
   related_name:string|null;own_side:"A"|"B"|null;
   winner_side:"A"|"B"|null}>([
   // One existing selected-contact read carries both private conversation
   // memories and up to four certified feud chapters. This never runs for
   // the inbox and never opens a second promotion's history.
   "SELECT old.kind,old.source_id,old.occurred_week_index,old.importance,",
   "NULL::text AS related_name,NULL::text AS own_side,",
   "NULL::text AS winner_side FROM (",
   "SELECT kind,source_id,occurred_week_index,importance,memory_id",
   "FROM ppw_backstage_memories WHERE world_id=$1 AND promotion_id=$2 AND NOT handover_private",
   "AND person_id=$3 AND occurred_week_index>=greatest(0,$4-104)",
   "ORDER BY importance DESC,occurred_week_index DESC,memory_id DESC LIMIT 9",
   ") old",
   "UNION ALL",
   "SELECT recent.kind,recent.source_id,recent.occurred_week_index,",
   "recent.importance,recent.related_name,recent.own_side,recent.winner_side",
   "FROM (SELECT CASE WHEN beat.kind='MATCH' THEN 'RIVALRY_MATCH'",
   "ELSE 'RIVALRY_ANGLE' END AS kind,",
   "beat.programme_id||':'||beat.show_id||':'||beat.slot_id AS source_id,",
   "beat.week_index AS occurred_week_index,2 AS importance,",
   "coalesce(opposition.names,'their rivals') AS related_name,",
   "member.side AS own_side,beat.winner_side",
   "FROM ppw_programme_participants member",
   "JOIN ppw_programme_resolved_activities beat",
   "ON beat.world_id=member.world_id",
   "AND beat.promotion_id=member.promotion_id",
   "AND beat.programme_id=member.programme_id",
   // A wrestler can belong to a multi-person feud without participating in
   // every chapter. Only their actual card appearances become their memories.
   "JOIN ppw_card_slots card ON card.world_id=beat.world_id",
   "AND card.draft_id=beat.show_id AND card.slot_id=beat.slot_id",
   "AND card.kind=beat.kind",
   "LEFT JOIN LATERAL (SELECT string_agg(",
   "coalesce(p.name,t.name,ref.ref_id),' & ' ORDER BY ref.position) AS names",
   "FROM ppw_programme_side_refs ref",
   "LEFT JOIN ppw_people p ON p.world_id=ref.world_id",
   "AND ref.ref_kind='PERSON' AND p.person_id=ref.ref_id",
   "LEFT JOIN ppw_tag_teams t ON t.world_id=ref.world_id",
   "AND ref.ref_kind='TEAM' AND t.team_id=ref.ref_id",
   "WHERE ref.world_id=beat.world_id",
   "AND ref.promotion_id=beat.promotion_id",
   "AND ref.programme_id=beat.programme_id",
   "AND ref.side<>member.side) opposition ON TRUE",
   "WHERE member.world_id=$1 AND member.promotion_id=$2",
   "AND member.person_id=$3",
   "AND EXISTS (SELECT 1 FROM jsonb_array_elements(",
   "CASE WHEN jsonb_typeof(card.payload->'participants')='array'",
   "THEN card.payload->'participants' ELSE '[]'::jsonb END) cast_member",
   "WHERE cast_member.value->>'personId'=$3)",
   "AND beat.week_index BETWEEN greatest(0,$4-12) AND $4-1",
   "ORDER BY beat.week_index DESC,beat.show_id DESC,beat.slot_id DESC LIMIT 4",
   ") recent ORDER BY occurred_week_index DESC,source_id DESC LIMIT 13"
  ].join(" "),[s.worldId,s.promotionId,selected,now]);
  const reference=wrestlerIdentityReference(wrestler.name);
  const traits=wrestlerTraits(selected);
  const ambition=wrestlerCareerAmbition(traits,{
   stage:wrestler.career_stage,recognition:wrestler.recognition,fatigue:wrestler.fatigue,
  });
  return {roster:listed,...mailPayload,...(current.episodes?{episodes:current.episodes}:{}),personId:selected,personName:wrestler.name,
   gimmickLab:currentContact?{
    freshness:gimmickFreshness({currentWeek:now,introducedWeek:current.negotiated?current.introduced_week_index:null,
     presentations:current.presented_weeks,averageCrowd:current.average_crowd}),
    reception:current.reception,presentedWeeks:current.presented_weeks,
    averageCrowd:current.average_crowd,lastLaunch:current.last_launch,
   }:undefined,
   backstageProfile:currentContact?{
    traits:traits.map(trait=>wrestlerTraitLabels[trait]),
    ambition:ambition?careerAmbitionNotes[ambition]:null,
    circle:current.circle.map(person=>({personId:person.person_id,
     name:roster.find(contact=>contact.person_id===person.person_id)!.name,
     teamWeeks:person.team_weeks,opponentWeeks:person.opponent_weeks})),
   }:undefined,
   persona,revision:current.revision??0,
   memories:memories.map(m=>({kind:m.kind,sourceId:m.source_id,
    weekIndex:m.occurred_week_index,importance:m.importance,
    relatedName:m.related_name,ownSide:m.own_side,winnerSide:m.winner_side})),
   conversations:[...conversations].reverse().map(x=>({
    conversationId:x.request_id,kind:x.kind,relatedPersonId:x.related_person_id,
    status:x.status,decision:x.decision,createdWeekIndex:x.created_week_index,
    respondedWeekIndex:x.responded_week_index,dueWeekIndex:x.due_week_index,
    promisedRole:x.promised_role,observedMatchShows:x.observed_match_shows,
    observedFeaturedShows:x.observed_featured_shows,
    assessmentReason:x.assessment_reason,trustDelta:x.trust_delta,
    workingVerifiedShows:x.working_verified_shows,
    workingTrustDelta:x.working_trust_delta,
    averageCrowd:x.observed_average_crowd===null?
     null:Number(x.observed_average_crowd),
    verifiedSinglesShows:x.rival_verified_matches,
    professionalTrust:x.rival_professional_trust===null?
     null:Number(x.rival_professional_trust),
    verifiedTagShows:x.team_verified_matches,
    averageExecution:x.observed_execution_quality===null?null:Number(x.observed_execution_quality),
    followThroughWeekIndex:x.follow_through_week_index,
    followThroughKind:x.follow_through_kind,
    bookingFocus:x.status==="PROMISED"&&isBookingPromise(x.decision)?{
     personId:selected,name:wrestler.name,decision:x.decision,title:x.title_focus,
     showId:x.planned_show_id??undefined,
    } satisfies PromiseBookingFocus:undefined,
    plannedBooking:x.planned_show_name&&x.planned_show_year!==null&&
     x.planned_show_week!==null&&x.planned_show_status&&x.planned_slot_kind?{
      showName:x.planned_show_name,year:x.planned_show_year,
      week:x.planned_show_week,status:x.planned_show_status,
      kind:x.planned_slot_kind
     }:null,
    observedAbsentWeeks:x.observed_absent_weeks,
    observedLosses:x.observed_losses,relevantTitle:x.relevant_title,
    careerStageAtRequest:x.career_stage_at_request,
    personality:x.personality_voice?wrestlerPersonality(wrestler.person_id):undefined,
    ...(x.personality_voice&&x.personality_bank?{personalityBank:true as const}:{}),
    ...(x.editorial_reply_tone!==null&&x.editorial_reply_tone>=0?{editorialTone:x.editorial_reply_tone}:{}),
    ...(typeof x.editorial_message_text==="string"?{editorialMessage:x.editorial_message_text}:{}),
    ...(typeof x.editorial_reply_text==="string"?{editorialReply:x.editorial_reply_text}:
     x.kind==="LOSS_STREAK"&&x.decision==="TALK"&&x.responded_week_index!==null&&x.responded_week_index<now&&!updating?
      {editorialReply:lossReply(current.episodes??[],x.responded_week_index,x.decision,ambition)}:{}),
    ...(x.personality_voice&&x.responded_week_index!==null&&
     x.responded_week_index>=now-(updating?1:0)?{awaitingWeeklyReply:true}:{}),
    ...(x.editorial_reply_week_index!==null?{editorialReplyWeekIndex:x.editorial_reply_week_index}:{}),
    managementContext:x.management_context,activeProgrammeId:x.active_programme_id,settledWeekIndex:x.settled_week_index,
    promiseAvailableThrough:x.promise_available_through,partnerAvailable:x.partner_available,
    titlePromiseAvailable:x.title_promise_available,
   })),
   history:history.slice(0,50).map(x=>({
    revision:x.revision,persona:validatePortablePersona(x.previous_persona,wrestler.name),
    startedWeekIndex:x.started_week_index,endedWeekIndex:x.ended_week_index,
    changedByPromotionId:x.changed_by_promotion_id,
   })),recentRequests,archetypes:reference.archetypes,
   documentedAlternates:reference.documentedAlternates,
   worldYear:owns[0]!.year,worldWeek:owns[0]!.week,worldRevision:Number(owns[0]!.revision),
   canEdit:owns[0]!.booking_open&&currentContact,
   nextPitchWeek:recentRequests.length?recentRequests[0]!.submitted_week_index+12:0};
 });
}
