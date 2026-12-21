import {storyRecordSql} from "./story-commitments.js";
import type {StoryRecord} from "../domain/story-commitment.js";
import {rivalryLoadAdvice} from "../domain/right-hand.js";
import {rightHandColumn,rightHandBrief,type RightHandRow} from "./right-hand.js";
import {weekDateRangeSql} from "./week-date-sql.js";
/** Canonical programme lifecycle from the original PPW, adapted to row-scoped
 * Neon access. A programme belongs to one promotion, not the whole roster.
 */
import {createHash,randomUUID} from "node:crypto";
import {applyWorldCommand} from "./world-commands.js";
import {withSqlClient} from "./postgres.js";
import type {TransactionPool} from "./transaction.js";
import type {SqlRows} from "./world-operations.js";
import {earnedProgrammeBuildSql} from "./programme-build-sql.js";
import {programmeIdentity,validateProgrammeSides,type ProgrammeRef,
 type ProgrammeSides,type ProgrammeFormat}
 from "../domain/programme-lifecycle.js";
import {eligibleProgrammePayoffs,PROGRAMME_PAYOFFS,type ProgrammePayoff}
 from "../domain/programme-finales.js";
import {parseProgrammeCreativeIntent,type ProgrammeCreativeIntent}
 from "../domain/programme-creative-intent.js";
import {STORY_BLUEPRINTS,storyBlueprint} from "../domain/story-blueprints.js";
import {blueprintBeatSpecs,blueprintMatchStakesSql,blueprintSlotMatchesSql} from "./programme-blueprint-sql.js";
import {factionWarTensionWeeks} from "../domain/faction-development.js";
import {recentFactionEvidenceSql} from "./faction-development.js";
import {readProgrammeBlueprintProgress}
 from "../domain/programme-blueprint-progress.js";
export type {ProgrammePayoff} from "../domain/programme-finales.js";
type Scope={worldId:string;promotionId:string;playerId:string};
export type ProgrammeCommandInput=Scope&{requestId:string;expectedRevision:number};
export type StartProgrammeInput=ProgrammeCommandInput&ProgrammeSides&{
 programmeFormat?:ProgrammeFormat;championshipId?:string|null;factionStableId?:string;civilWar?:boolean;followUpTo?:string};
export type EndProgrammeInput=ProgrammeCommandInput&{programmeId:string};
export type ProgrammeFinaleInput=ProgrammeCommandInput&{programmeId:string;
 showId:string|null;slotId:string|null;payoff:ProgrammePayoff|null};
export type ProgrammeCreativeIntentInput=ProgrammeCommandInput&{
 programmeId:string;creativeIntent:ProgrammeCreativeIntent|null};
export type ProgrammeDirectionChoice="PURSUE_REMATCH"|"PLAN_RETALIATION"|"LET_STAND";
export type ProgrammeDirectionInput=ProgrammeCommandInput&{
 programmeId:string;showId:string;slotId:string;choice:ProgrammeDirectionChoice;
};
type Auth={year:number;week:number;revision:string|number;phase:string;booking_open:boolean;tenure_id:string;right_hand?:RightHandRow|null};
const valid=(v:unknown):v is string=>typeof v==="string"&&v.trim().length>0&&v.length<=200;
async function assertPromotion(tx:SqlRows,scope:Scope,includeAssistant=false):Promise<Auth>{
 if(![scope.worldId,scope.playerId,scope.promotionId].every(valid))
  throw new Error("Invalid programme identity");
 const auth=await tx.query<Auth>([
  "SELECT w.year,w.week,w.revision,w.phase,c.tenure_id,",
  ...(includeAssistant?[`${rightHandColumn("w","p.promotion_id","$2","'PROGRAMME'")},`]:[]),
  "(w.phase='OPEN' AND w.next_lock_at>clock_timestamp()) AS booking_open",
  "FROM ppw_worlds w JOIN ppw_promotion_controls c ON c.world_id=w.world_id",
  "JOIN ppw_memberships m ON m.world_id=c.world_id AND m.player_id=c.player_id",
  "JOIN ppw_promotions p ON p.world_id=c.world_id AND p.promotion_id=c.promotion_id",
  "WHERE w.world_id=$1 AND c.player_id=$2 AND c.promotion_id=$3",
  "AND c.active AND m.status='ACTIVE' AND p.lifecycle='ACTIVE'"
 ].join(" "),[scope.worldId,scope.playerId,scope.promotionId]);
 if(auth.length!==1)throw new Error("Promotion programmes are not accessible");
 return auth[0]!;
}
export async function readProgrammeWorkspace(pool:TransactionPool,scope:Scope){
 return withSqlClient(pool,async tx=>{
  const auth=await assertPromotion(tx,scope,true),currentWeek=(auth.year-1)*52+auth.week-1;
  const rows=await tx.query<{story:StoryRecord|null;programme_id:string;status:string;
    programme_format:ProgrammeFormat;heat:number|null;payoff_build:{match:boolean;angle:boolean}|null;
   repetition:number;activity_count:number;match_count:number;segment_count:number;
   side_a_wins:number;side_b_wins:number;draws:number;
   blueprint_changes:{fromBlueprintId:string;toBlueprintId:string;weekIndex:number}[]|null;
   championship_id:string|null;creative_intent:unknown;started_week_index:number|null;follow_up_to_programme_id:string|null;
   ended_week_index:number|null;direction_choice:ProgrammeDirectionChoice|null;
   direction_show_id:string|null;direction_slot_id:string|null;
   direction_week_index:number|null;
   next_match_week_index:number|null;next_angle_week_index:number|null;
   origin_request_id:string|null;origin_person_id:string|null;
   origin_opponent_id:string|null;origin_accepted_week_index:number|null;
   origin_recorded_week_index:number|null;origin_previous_matches:number|null;
   wrestler_changes:{personId:string;name:string;beforePopularity:number|null;
    beforeMomentum:number|null;afterPopularity:number|null;afterMomentum:number|null}[]}>([
   "SELECT programme.programme_id,programme.status,programme.programme_format,programme.heat,programme.repetition,programme.championship_id,programme.creative_intent,",
   `CASE WHEN programme.status='ACTIVE' THEN jsonb_build_object(
    'match',${earnedProgrammeBuildSql("programme","$3-1","MATCH")},
    'angle',${earnedProgrammeBuildSql("programme","$3-1","SEGMENT")}) END AS payoff_build,`,
   `(SELECT ${storyRecordSql} FROM ppw_story_commitments a JOIN ppw_people challenger USING(world_id,person_id)
     WHERE a.world_id=programme.world_id AND a.promotion_id=programme.promotion_id
      AND (a.programme_id=programme.programme_id
       OR (a.programme_id IS NULL AND programme.championship_id IS NOT NULL
        AND a.championship_id=programme.championship_id AND a.status='PROMISED'))
     ORDER BY (a.programme_id IS NOT NULL) DESC,a.made DESC LIMIT 1) AS story,`,
   "started_week_index,ended_week_index,activity_count,match_count,programme.follow_up_to_programme_id,",
   "segment_count,side_a_wins,side_b_wins,draws,",
   "direction.choice AS direction_choice,direction.show_id AS direction_show_id,",
   "direction.slot_id AS direction_slot_id,direction.chosen_week_index AS direction_week_index,",
   "follow_up.match_week AS next_match_week_index,",
   "follow_up.angle_week AS next_angle_week_index,",
   "origin.request_id AS origin_request_id,origin.person_id AS origin_person_id,",
   "origin.related_person_id AS origin_opponent_id,",
   "origin.responded_week_index AS origin_accepted_week_index,",
   "origin.follow_through_week_index AS origin_recorded_week_index,",
   "origin.rival_verified_matches AS origin_previous_matches,",
   "coalesce((SELECT jsonb_agg(jsonb_build_object(",
   "'personId',base.person_id,'name',person.name,",
   "'beforePopularity',base.start_popularity,'beforeMomentum',base.start_momentum,",
   "'afterPopularity',base.end_popularity,'afterMomentum',base.end_momentum)",
   "ORDER BY person.name,base.person_id)",
   "FROM ppw_programme_talent_baselines base",
   "JOIN ppw_people person ON person.world_id=base.world_id",
   "AND person.person_id=base.person_id",
   "WHERE base.world_id=programme.world_id",
   "AND base.promotion_id=programme.promotion_id",
   "AND base.programme_id=programme.programme_id),'[]'::jsonb) AS wrestler_changes,",
   "(SELECT jsonb_agg(jsonb_build_object('fromBlueprintId',prior.from_blueprint_id,",
   "'toBlueprintId',prior.to_blueprint_id,'weekIndex',prior.week_index) ORDER BY prior.world_revision DESC)",
   "FROM (SELECT from_blueprint_id,to_blueprint_id,week_index,world_revision FROM ppw_programme_blueprint_changes",
   "WHERE (world_id,promotion_id,programme_id)=(programme.world_id,programme.promotion_id,programme.programme_id)",
   "AND tenure_id=$4 ORDER BY world_revision DESC LIMIT 8) prior) AS blueprint_changes",
   "FROM ppw_programmes programme",
   "LEFT JOIN LATERAL (SELECT d.choice,d.show_id,d.slot_id,d.chosen_week_index",
   "FROM ppw_programme_postshow_directions d",
   "WHERE d.world_id=programme.world_id AND d.promotion_id=programme.promotion_id AND NOT d.handover_private",
   "AND d.programme_id=programme.programme_id",
   "ORDER BY d.chosen_week_index DESC,d.chosen_at DESC LIMIT 1) direction ON TRUE",
   // Exact accepted two-person wrestler pitch; declined ideas or historical
   // programmes must never be represented as wrestler-led.
   // One existing bounded programme statement; no extra Neon roundtrip.
   "LEFT JOIN LATERAL (SELECT r.request_id,r.person_id,r.related_person_id,",
   "r.responded_week_index,r.follow_through_week_index,r.rival_verified_matches",
   "FROM ppw_backstage_requests r",
   "JOIN ppw_programme_side_refs a ON a.world_id=programme.world_id",
   "AND a.promotion_id=programme.promotion_id",
   "AND a.programme_id=programme.programme_id AND a.ref_kind='PERSON'",
   "AND a.ref_id=r.person_id",
   "JOIN ppw_programme_side_refs b ON b.world_id=a.world_id",
   "AND b.promotion_id=a.promotion_id AND b.programme_id=a.programme_id",
   "AND b.ref_kind='PERSON' AND b.ref_id=r.related_person_id AND b.side<>a.side",
   "WHERE r.world_id=programme.world_id AND r.promotion_id=programme.promotion_id",
   "AND NOT r.handover_private AND r.kind='RIVALRY_PITCH' AND r.decision='EXPLORE_RIVALRY'",
   "AND r.status='ANSWERED' AND r.responded_week_index IS NOT NULL",
   "AND programme.started_week_index BETWEEN r.responded_week_index",
   "AND r.responded_week_index+26",
   "AND (SELECT count(*) FROM ppw_programme_side_refs exact_pair",
   "WHERE exact_pair.world_id=programme.world_id",
   "AND exact_pair.promotion_id=programme.promotion_id",
   "AND exact_pair.programme_id=programme.programme_id)=2",
   "ORDER BY r.responded_week_index DESC,r.request_id LIMIT 1) origin ON TRUE",
   // Only independently certified programme beats, not planned show cards,
   // can fulfil a manager's creative direction. One indexed per-programme
   // range, computed in the already existing workspace query.
   "LEFT JOIN LATERAL (SELECT",
   "min(a.week_index) FILTER(WHERE a.kind='MATCH') AS match_week,",
   "min(a.week_index) FILTER(WHERE a.kind='SEGMENT') AS angle_week",
   "FROM ppw_programme_resolved_activities a",
   "WHERE a.world_id=programme.world_id AND a.promotion_id=programme.promotion_id",
   "AND a.programme_id=programme.programme_id",
   "AND a.week_index>direction.chosen_week_index AND a.week_index<=$3",
   ") follow_up ON direction.choice IS NOT NULL",
   "WHERE programme.world_id=$1 AND programme.promotion_id=$2 AND NOT programme.handover_private",
   "ORDER BY CASE WHEN programme.status='ACTIVE' THEN 0 ELSE 1 END,",
   "programme.started_week_index DESC NULLS LAST,programme.programme_id LIMIT 101"
  ].join(" "),[scope.worldId,scope.promotionId,currentWeek,auth.tenure_id]);
  if(rows.length>100)throw new Error("Programme capacity exceeded");
  const programmes=rows.map(p=>p.programme_id);
  const refs=programmes.length?await tx.query<{programme_id:string;side:"A"|"B";
   position:number;ref_kind:"PERSON"|"TEAM";ref_id:string;
   person_name:string|null;team_name:string|null;
   person_status:string|null;medical_clear_week:number|null}>([
   "SELECT r.programme_id,r.side,r.position,r.ref_kind,r.ref_id,",
   "p.name AS person_name,t.name AS team_name,",
   "p.status AS person_status,medical.cleared_week_index AS medical_clear_week",
   "FROM ppw_programme_side_refs r",
   "LEFT JOIN ppw_people p ON p.world_id=r.world_id",
   "AND p.person_id=r.ref_id AND r.ref_kind='PERSON'",
   // An actual medical record, not an imagined story injury, supplies the
   // clearance week. Share the existing bounded side-refs query.
   "LEFT JOIN ppw_medical_absences medical ON medical.world_id=r.world_id",
   "AND medical.person_id=r.ref_id AND r.ref_kind='PERSON'",
   "AND medical.status='ACTIVE' AND medical.cleared_week_index>$4",
   "LEFT JOIN ppw_tag_teams t ON t.world_id=r.world_id",
   "AND t.team_id=r.ref_id AND r.ref_kind='TEAM'",
   "WHERE r.world_id=$1 AND r.promotion_id=$2 AND r.programme_id=ANY($3::text[])",
   "ORDER BY r.programme_id,r.side,r.position LIMIT 601"
  ].join(" "),[scope.worldId,scope.promotionId,programmes,currentWeek]):[];
  if(refs.length>600)throw new Error("Programme refs exceed bounded capacity");
  // Distinct signed roster: no per-wrestler queries, and zero date balances
  // still count as on-roster if the agreement itself remains in force.
  const roster=await tx.query<{person_id:string;name:string;full_approval:boolean;division:string|null;alignment:string|null}>([
   "SELECT p.person_id,p.name,p.booking_division AS division,coalesce(a.alignment,p.default_alignment) AS alignment,",
   "bool_or(c.creative_control='FULL_APPROVAL') AS full_approval",
   "FROM ppw_people p JOIN ppw_contracts c",
   "ON c.world_id=p.world_id AND c.person_id=p.person_id",
   "LEFT JOIN ppw_promotion_wrestler_alignments a ON a.world_id=p.world_id",
   "AND a.person_id=p.person_id AND a.promotion_id=$2",
   "WHERE p.world_id=$1 AND c.promotion_id=$2 AND p.status='ACTIVE'",
   "AND c.status='SIGNED' AND c.start_week_index<=$3",
   "AND c.expires_week_index>=$3",
   "GROUP BY p.person_id,p.name,p.booking_division,p.default_alignment,a.alignment ORDER BY p.name,p.person_id LIMIT 501"
  ].join(" "),[scope.worldId,scope.promotionId,currentWeek]);
  if(roster.length>500)throw new Error("Roster too large for programme editor");
  const teams=await tx.query<{team_id:string;name:string;person_ids:string[]}>([
   "SELECT t.team_id,t.name,array_agg(m.person_id ORDER BY m.person_id) AS person_ids",
   "FROM ppw_tag_teams t JOIN ppw_tag_team_members m",
   "ON m.world_id=t.world_id AND m.team_id=t.team_id AND m.active",
   "WHERE t.world_id=$1 AND t.status='ACTIVE'",
   "AND m.person_id=ANY($2::text[])",
   "GROUP BY t.world_id,t.team_id,t.name HAVING count(*) BETWEEN 2 AND 5",
   "AND count(*)=(SELECT count(*) FROM ppw_tag_team_members whole",
   "WHERE whole.world_id=t.world_id AND whole.team_id=t.team_id",
   "AND whole.active)",
   "ORDER BY t.name,t.team_id LIMIT 151"
  ].join(" "),[scope.worldId,roster.map(x=>x.person_id)]);
  if(teams.length>150)throw new Error("Too many tag teams for programme editor");
  const championships=await tx.query<{championship_id:string;name:string;division:string}>([
   "SELECT championship_id,name,division FROM ppw_championships",
   "WHERE world_id=$1 AND promotion_id=$2 AND status='ACTIVE'",
   "ORDER BY name,championship_id LIMIT 101"
  ].join(" "),[scope.worldId,scope.promotionId]);
  if(championships.length>100)throw new Error("Too many championships");
  const names=new Map(roster.map(p=>[p.person_id,p.name]));
  const teamOptions=teams.filter(t=>t.person_ids.every(id=>names.has(id)));
  const teamNames=new Map(teamOptions.map(t=>[t.team_id,t.name]));
  // Resolve historical programme identity from World people, not just the
  // currently signed and medically active booking choices.
  const historicPeople=new Map(refs.filter(r=>r.ref_kind==="PERSON"&&r.person_name)
   .map(r=>[r.ref_id,r.person_name!]));
  const historicTeams=new Map(refs.filter(r=>r.ref_kind==="TEAM"&&r.team_name)
   .map(r=>[r.ref_id,r.team_name!]));
  // Both the completed beats and standing terms ride ONE existing bounded
  // workspace statement. No extra SQL read when opening a Programme.
  type Recent={programme_id:string;show_id:string;slot_id:string;
   kind:string;week_index:number;crowd_response:number;signature:string;scene_purpose:string|null;
   winner_side:"A"|"B"|null;segment_kind:string|null;scene_location:string|null;
   scene_intensity:string|null;scene_visual:string|null;angle_outcome:string|null;
   turn_alignment:string|null;stable_decision:string|null;story_continued:boolean;go_home_faceoff:boolean;
   certified_return?:boolean;certified_reveal?:boolean};
  type Planned={programme_id:string;draft_id:string;slot_id:string;kind:"MATCH"|"SEGMENT";
   segment_kind:string|null;scene_purpose:string|null;match_intent:string|null;match_stakes:string|null;
   title_match:boolean;stipulation_match:boolean;story_intent:string|null;
   year:number;week:number;show_name:string|null;status:"DRAFT"|"SUBMITTED";
   booking_class:"REGULAR"|"PREMIUM"};
  type Finale={programme_id:string;show_id:string;slot_id:string;
   kind:"MATCH"|"SEGMENT";payoff:ProgrammePayoff;planned_week_index:number;
   resolved_week_index:number|null;resolved_crowd_response:number|null;
   resolved_winner_side:"A"|"B"|null};
  type Agreement={programme_id:string;person_id:string;approved:boolean;
   score:number;decided_week_index:number;expires_week_index:number;
   match_type:string;permitted_outcome:string};
  // Only selected saved blueprints are transmitted. Custom storylines need
  // no extra SQL result rows, and no separate database read is introduced.
  const selectedBlueprints=new Set(rows.flatMap(p=>{
   const intent=parseProgrammeCreativeIntent(p.creative_intent);
   return intent&&intent.blueprintId!=="CUSTOM"?[intent.blueprintId]:[];
  }));
  const beatSpecs=STORY_BLUEPRINTS.filter(b=>selectedBlueprints.has(b.id))
   .flatMap(blueprintBeatSpecs);
  type BlueprintFact={programme_id:string;beat_id:string;
   week_index:number|null;crowd_response:number|null};
  const combined=programmes.length?await tx.query<{
   source:"ACTIVITY"|"AGREEMENT"|"PLANNED"|"FINALE"|"BLUEPRINT";
   details:Recent|Agreement|Planned|Finale|BlueprintFact
  }>([
   "SELECT 'ACTIVITY'::text AS source,to_jsonb(activity) AS details FROM (",
   "SELECT recent.programme_id,recent.show_id,recent.slot_id,recent.kind,",
   "recent.week_index,recent.crowd_response,recent.winner_side,recent.signature,recent.story_continued,recent.go_home_faceoff,",
   "CASE WHEN recent.kind='SEGMENT' THEN scene.payload->>'kind' ELSE NULL END AS segment_kind,",
   "CASE WHEN recent.kind='SEGMENT' THEN scene.payload->'scene'->>'purpose' ELSE NULL END AS scene_purpose,",
   "CASE WHEN recent.kind='SEGMENT' THEN scene.payload->'scene'->>'location' ELSE NULL END AS scene_location,",
   "CASE WHEN recent.kind='SEGMENT' THEN scene.payload->'scene'->>'intensity' ELSE NULL END AS scene_intensity,",
   "CASE WHEN recent.kind='SEGMENT' THEN scene.payload->'scene'->>'visual' ELSE NULL END AS scene_visual,",
   "CASE WHEN recent.kind='SEGMENT' THEN scene.payload->>'outcome' ELSE NULL END AS angle_outcome,",
   "CASE WHEN recent.kind='SEGMENT' THEN scene.payload->>'turnTargetAlignment' ELSE NULL END AS turn_alignment,",
   "CASE WHEN recent.kind='SEGMENT' THEN scene.payload->>'stableDecision' ELSE NULL END AS stable_decision,",
   "coalesce(recent.kind='SEGMENT' AND played.story_json ? 'certifiedReturn',false) AS certified_return,",
   "coalesce(recent.kind='SEGMENT' AND played.story_json ? 'certifiedReveal',false) AS certified_reveal",
   "FROM unnest($3::text[]) AS target(programme_id)",
   "CROSS JOIN LATERAL (SELECT programme_id,show_id,slot_id,kind,",
   "week_index,crowd_response,winner_side,signature,story_continued,go_home_faceoff",
   "FROM ppw_programme_resolved_activities",
   "WHERE world_id=$1 AND promotion_id=$2 AND programme_id=target.programme_id",
   "ORDER BY week_index DESC,show_id DESC,slot_id DESC LIMIT 5) recent",
   "LEFT JOIN ppw_card_slots scene ON scene.world_id=$1 AND scene.draft_id=recent.show_id",
   "AND scene.slot_id=recent.slot_id AND scene.kind='SEGMENT'",
   "LEFT JOIN ppw_completed_show_segments played ON played.world_id=$1 AND played.show_id=recent.show_id",
   "AND played.slot_id=recent.slot_id AND recent.kind='SEGMENT'",
   "ORDER BY recent.programme_id,recent.week_index DESC,",
   "recent.show_id DESC,recent.slot_id DESC LIMIT 501) activity",
   "UNION ALL",
   "SELECT 'AGREEMENT'::text AS source,to_jsonb(term) AS details FROM (",
   "SELECT programme_id,person_id,approved,score,decided_week_index,",
   "expires_week_index,match_type,permitted_outcome",
   "FROM ppw_programme_creative_agreements",
   "WHERE NOT handover_private AND world_id=$1 AND promotion_id=$2 AND programme_id=ANY($3::text[])",
   "ORDER BY programme_id,person_id LIMIT 301) term",
   "UNION ALL",
   "SELECT 'PLANNED'::text AS source,to_jsonb(upcoming) AS details FROM (",
   "SELECT a.programme_id,a.draft_id,a.slot_id,a.kind,d.year,d.week,",
   "CASE WHEN a.kind='SEGMENT' THEN s.payload->>'kind' ELSE NULL END AS segment_kind,",
   "CASE WHEN a.kind='SEGMENT' THEN s.payload->'scene'->>'purpose' ELSE NULL END AS scene_purpose,",
   "CASE WHEN a.kind='MATCH' THEN COALESCE(s.payload->>'intent','COMPETITIVE') END AS match_intent,",
   blueprintMatchStakesSql("s.payload")+" AS match_stakes,",
   "CASE WHEN a.kind='MATCH' THEN s.payload->>'storyIntent' END AS story_intent,",
   "CASE WHEN a.kind='MATCH' THEN",
   "NULLIF(s.payload->>'championshipId','') IS NOT NULL ELSE false END AS title_match,",
   "CASE WHEN a.kind='MATCH' THEN",
   "(COALESCE(s.payload->>'stipulation','STANDARD')<>'STANDARD' OR s.payload ? 'matchStakes')",
   "ELSE false END AS stipulation_match,",
   "d.show_name,d.status,d.booking_class FROM ppw_programme_match_activities a",
   "JOIN ppw_booking_drafts d ON d.world_id=a.world_id",
   "AND d.promotion_id=a.promotion_id AND d.draft_id=a.draft_id",
   "JOIN ppw_card_slots s ON s.world_id=a.world_id",
   "AND s.draft_id=a.draft_id AND s.slot_id=a.slot_id AND s.kind=a.kind",
   "WHERE a.world_id=$1 AND a.promotion_id=$2",
   "AND a.programme_id=ANY($3::text[])",
   `AND ${weekDateRangeSql("d","$4","$4+6")}`,
   "AND d.status IN ('DRAFT','SUBMITTED')",
   "ORDER BY d.year,d.week,a.programme_id,a.slot_id LIMIT 301) upcoming",
   "UNION ALL",
   "SELECT 'FINALE'::text AS source,to_jsonb(f) AS details FROM (",
   "SELECT programme_id,show_id,slot_id,kind,payoff,planned_week_index,",
   "resolved_week_index,resolved_crowd_response,resolved_winner_side",
   "FROM ppw_programme_finales",
   "WHERE world_id=$1 AND promotion_id=$2 AND programme_id=ANY($3::text[])",
   "ORDER BY programme_id LIMIT 101) f",
   "UNION ALL",
   // A proposed, interrupted or refused chapter cannot count: the settled
   // programme history only contains completed HAPPENS segments.
   "SELECT 'BLUEPRINT'::text AS source,to_jsonb(proof) AS details FROM (",
   "SELECT p.programme_id,spec.beat_id,seen.week_index,seen.crowd_response",
   "FROM ppw_programmes p",
   "JOIN LATERAL jsonb_to_recordset($5::jsonb) AS spec(",
   "blueprint_id text,beat_id text,options jsonb,match_intent text,match_stakes text,payoffs text[])",
   "ON p.creative_intent->>'blueprintId'=spec.blueprint_id",
   "JOIN LATERAL (",
   "SELECT a.week_index,a.crowd_response",
   "FROM ppw_programme_resolved_activities a",
   "JOIN ppw_card_slots slot ON slot.world_id=a.world_id",
   "AND slot.draft_id=a.show_id AND slot.slot_id=a.slot_id AND slot.kind=a.kind",
   "WHERE a.world_id=$1 AND a.promotion_id=$2 AND a.programme_id=p.programme_id",
   "AND "+blueprintSlotMatchesSql,
   "AND (spec.payoffs IS NULL OR EXISTS(SELECT 1 FROM ppw_programme_blueprint_rewards reward",
   "WHERE reward.world_id=a.world_id AND reward.promotion_id=a.promotion_id",
   "AND reward.programme_id=a.programme_id AND reward.blueprint_id=spec.blueprint_id",
   "AND reward.beat_id=spec.beat_id AND reward.show_id=a.show_id AND reward.slot_id=a.slot_id))",
   "ORDER BY a.week_index,a.show_id,a.slot_id LIMIT 1",
   ") seen ON true",
   "WHERE p.world_id=$1 AND p.promotion_id=$2",
   "AND p.programme_id=ANY($3::text[])",
   "ORDER BY p.programme_id,spec.beat_id LIMIT 601) proof"
  ].join(" "),[scope.worldId,scope.promotionId,programmes,currentWeek,
   JSON.stringify(beatSpecs)]):[];
  const recent=combined.filter(x=>x.source==="ACTIVITY")
   .map(x=>x.details as Recent);
  const agreements=combined.filter(x=>x.source==="AGREEMENT")
   .map(x=>x.details as Agreement);
  const planned=combined.filter(x=>x.source==="PLANNED")
   .map(x=>x.details as Planned);
  const finales=combined.filter(x=>x.source==="FINALE")
   .map(x=>x.details as Finale);
  const blueprintFacts=combined.filter(x=>x.source==="BLUEPRINT")
   .map(x=>x.details as BlueprintFact);
  if(blueprintFacts.length>600)throw new Error("Programme blueprint evidence exceeds bound");
  if(recent.length>500)throw new Error("Programme history view limit exceeded");
  if(agreements.length>300)throw new Error("Too many rivalry agreements");
  if(planned.length>300)throw new Error("Too many planned rivalry chapters");
  if(finales.length>100)throw new Error("Too many rivalry finales");
  // Roster projection includes the strongest active signed approval right,
  // so a second contract lookup is neither necessary nor permitted here.
  const fullPeople=new Set(roster.filter(x=>x.full_approval).map(x=>x.person_id));
  const programmesView=rows.map(p=>{
   const own=refs.filter(x=>x.programme_id===p.programme_id);
   const side=(which:"A"|"B")=>own.filter(x=>x.side===which).map(x=>({
    kind:x.ref_kind,refId:x.ref_id,
    name:x.ref_kind==="PERSON"?names.get(x.ref_id)??historicPeople.get(x.ref_id)??x.ref_id:
     teamNames.get(x.ref_id)??historicTeams.get(x.ref_id)??x.ref_id,
   }));
   return {programmeId:p.programme_id,programmeFormat:p.programme_format,
     status:p.status,heat:p.heat,payoffBuild:p.payoff_build,
    repetition:p.repetition,activityCount:p.activity_count,
    matchCount:p.match_count,segmentCount:p.segment_count,
    sideAWins:p.side_a_wins,sideBWins:p.side_b_wins,draws:p.draws,
    championshipId:p.championship_id,
    ...(p.follow_up_to_programme_id?{followUpTo:p.follow_up_to_programme_id}:{}),
    ...(p.blueprint_changes?.length?{blueprintChanges:p.blueprint_changes}:{}),
    ...(p.story?{story:p.story}:{}),creativeIntent:parseProgrammeCreativeIntent(p.creative_intent),
    blueprintProgress:(()=>{
     const intent=parseProgrammeCreativeIntent(p.creative_intent);
     const blueprint=STORY_BLUEPRINTS.find(b=>b.id===intent?.blueprintId);
     const f=finales.find(x=>x.programme_id===p.programme_id);
     return blueprint?readProgrammeBlueprintProgress(blueprint,
      blueprintFacts.filter(x=>x.programme_id===p.programme_id).map(x=>({
       beatId:x.beat_id,weekIndex:x.week_index,crowdResponse:x.crowd_response
      })),
      planned.filter(x=>x.programme_id===p.programme_id).map(x=>({
       showId:x.draft_id,slotId:x.slot_id,
       kind:x.kind,segmentKind:x.segment_kind,scenePurpose:x.scene_purpose,
       matchIntent:x.match_intent,matchStakes:x.match_stakes,payoff:f?.resolved_week_index===null&&f.show_id===x.draft_id&&f.slot_id===x.slot_id?f.payoff:null,
       year:x.year,week:x.week,showName:x.show_name??"Scheduled show",
       status:x.status
      }))):null;
    })(),
    startedWeekIndex:p.started_week_index,endedWeekIndex:p.ended_week_index,
    wrestlerChanges:p.status==="COMPLETED"?p.wrestler_changes:[],
    wrestlerOrigin:p.origin_request_id&&p.origin_person_id&&p.origin_opponent_id&&
     p.origin_accepted_week_index!==null?{
     requestId:p.origin_request_id,initiatorId:p.origin_person_id,
     opponentId:p.origin_opponent_id,acceptedWeekIndex:p.origin_accepted_week_index,
     recordedWeekIndex:p.origin_recorded_week_index,
     previousCertifiedMeetings:p.origin_previous_matches
    }:null,
    latestFollowUp:p.direction_choice===null?null:{
     choice:p.direction_choice,showId:p.direction_show_id!,
     slotId:p.direction_slot_id!,weekIndex:p.direction_week_index!,
     // These are verified later chapters, never a booking made on behalf
     // of the player. A match and an angle are tracked independently.
     nextMatchWeekIndex:p.next_match_week_index,
     nextAngleWeekIndex:p.next_angle_week_index
    },
    recentActivity:recent.filter(x=>x.programme_id===p.programme_id)
     .slice(0,5).map(x=>({showId:x.show_id,slotId:x.slot_id,
      kind:x.kind,weekIndex:x.week_index,crowdResponse:x.crowd_response,signature:x.signature,
      winnerSide:x.winner_side??null,segmentKind:x.segment_kind??null,
      sceneLocation:x.scene_location??null,
      scenePurpose:x.scene_purpose??null,sceneIntensity:x.scene_intensity??null,sceneVisual:x.scene_visual??null,
      angleOutcome:x.angle_outcome??null,turnAlignment:x.turn_alignment??null,
      stableDecision:x.stable_decision??null,
      ...(x.story_continued?{storyContinued:true}:{}),
      ...(x.go_home_faceoff?{goHome:true}:{}),
      ...(x.certified_return?{certifiedReturn:true}:{}),
      ...(x.certified_reveal?{certifiedReveal:true}:{})})),
    plannedActivity:(()=>{
     // A six-week arc often contains many more than six segments/matches.
     // Keep the genuine next premium event and the exact authored finale in
     // a bounded 16-activity view so a TV-heavy buildup never hides its PPV.
     const upcoming=planned.filter(x=>x.programme_id===p.programme_id);
     const selected=upcoming.slice(0,16);
     const finale=finales.find(x=>x.programme_id===p.programme_id);
     const selectedPayoff=finale&&upcoming.find(x=>
      x.draft_id===finale.show_id&&x.slot_id===finale.slot_id);
     const priority=[upcoming.find(x=>x.booking_class==="PREMIUM"),
      selectedPayoff].filter((x):x is Planned=>Boolean(x));
     for(const important of priority){
      if(selected.includes(important))continue;
      let replace=-1;
      for(let i=selected.length-1;i>=0;i--){
       if(!priority.includes(selected[i]!)){replace=i;break;}
      }
      if(replace>=0)selected[replace]=important;
     }
     selected.sort((a,b)=>a.year-b.year||a.week-b.week||
      a.draft_id.localeCompare(b.draft_id)||a.slot_id.localeCompare(b.slot_id));
     return selected.map(x=>({showId:x.draft_id,slotId:x.slot_id,
      kind:x.kind,segmentKind:x.segment_kind,scenePurpose:x.scene_purpose,
      titleMatch:x.title_match,stipulationMatch:x.stipulation_match,
      ...(x.story_intent==="KEEP_GOING"?{keepsRivalryGoing:true}:{}),
      ...(x.booking_class==="PREMIUM"?{premium:true}:{}),
      year:x.year,week:x.week,
      showName:x.show_name??"Scheduled show",status:x.status}));
    })(),
    finale:(()=>{
     const f=finales.find(x=>x.programme_id===p.programme_id);
     return f?{showId:f.show_id,slotId:f.slot_id,kind:f.kind,payoff:f.payoff,
      plannedWeekIndex:f.planned_week_index,
      resolvedWeekIndex:f.resolved_week_index,
      resolvedCrowdResponse:f.resolved_crowd_response,
      resolvedWinnerSide:f.resolved_winner_side}:null;
    })(),
    sideA:side("A"),sideB:side("B"),
    medicalHolds:own.filter(x=>x.ref_kind==="PERSON"&&
     x.person_status==="INJURED").map(x=>({
      personId:x.ref_id,
      name:x.person_name??x.ref_id,
      clearedWeekIndex:x.medical_clear_week
     })),
    eligibleCreativePeople:p.programme_format==="RIVALRY"?[...new Set(own.flatMap(x=>
     x.ref_kind==="PERSON"?[x.ref_id]:
     teamOptions.find(t=>t.team_id===x.ref_id)?.person_ids??[]))]
     .filter(id=>fullPeople.has(id)).map(id=>({personId:id,name:names.get(id)??id})):[],
    creativeAgreements:agreements.filter(a=>a.programme_id===p.programme_id)
     .map(a=>({personId:a.person_id,approved:a.approved,score:a.score,
      decidedWeekIndex:a.decided_week_index,expiresWeekIndex:a.expires_week_index,
      matchType:a.match_type,permittedOutcome:a.permitted_outcome}))
   };
  });
  const activeRivalries=programmesView.filter(p=>p.status==="ACTIVE"&&p.programmeFormat==="RIVALRY");
  const rightHand=auth.right_hand?rightHandBrief({...auth.right_hand,continuity:null}):null;
  if(rightHand&&activeRivalries.length){
   const target=rightHand.items.find(item=>activeRivalries.some(p=>p.programmeId===item.id))?.id??
    activeRivalries[0]!.programmeId;
   const advice=rivalryLoadAdvice(activeRivalries.length,target,rightHand.character);
   if(advice)rightHand.items=[advice,...rightHand.items.filter(item=>item.id!==target)];
  }
  return {...(rightHand?.items.length?{rightHand}:{}),year:auth.year,week:auth.week,worldRevision:Number(auth.revision),
   canEdit:auth.booking_open,programmes:programmesView,
   championships:championships.map(c=>({
    championshipId:c.championship_id,name:c.name,division:c.division})),
   people:roster.map(p=>({kind:"PERSON" as const,refId:p.person_id,name:p.name,
    ...(p.division?{division:p.division}:{}),...(p.alignment?{alignment:p.alignment}:{})})),
   teams:teamOptions.map(t=>({kind:"TEAM" as const,refId:t.team_id,name:t.name,
    memberIds:t.person_ids})),
  };
 });
}
/** This same bounded World command records story intention without an extra
 * storyline table, Groq call, or a fabricated match/relationship effect.
 */
export async function saveProgrammeCreativeIntent(pool:TransactionPool,
 input:ProgrammeCreativeIntentInput){
 if(!valid(input.programmeId))throw new Error("Invalid programme ID");
 const intent=parseProgrammeCreativeIntent(input.creativeIntent);
 return applyWorldCommand(pool,{
  worldId:input.worldId,playerId:input.playerId,requestId:input.requestId,
  expectedRevision:input.expectedRevision,commandType:"PROGRAMME_CREATIVE_INTENT",
  requiresOpenWeek:true,
  execute:async tx=>{
   const auth=await assertPromotion(tx,input);
   if(!auth.booking_open)throw new Error("Programme creative window closed");
   // The client may author story text, but only the certified Backstage
   // reply command may create/change its evidence-bound follow-up. Preserve
   // that existing field through edits (including Clear story direction).
   const userText=intent===null?null:JSON.stringify({
    blueprintId:intent.blueprintId,motivation:intent.motivation,
    audienceGoal:intent.audienceGoal,destination:intent.destination});
   const changed=await tx.query<{programme_id:string;creative_intent:unknown;previous_blueprint_id:string|null}>([
    "WITH previous AS (SELECT candidate.programme_id,candidate.creative_intent->>'blueprintId' AS blueprint_id",
    "FROM ppw_programmes candidate WHERE (candidate.world_id,candidate.promotion_id,candidate.programme_id)=($1,$2,$3)",
    "AND candidate.status='ACTIVE' FOR UPDATE)",
    "UPDATE ppw_programmes p SET creative_intent=CASE",
    "WHEN p.creative_intent ? 'followUp' THEN",
    "COALESCE($4::jsonb,jsonb_build_object(",
    "'blueprintId','CUSTOM','motivation','','audienceGoal','','destination',''))",
    "||jsonb_build_object('followUp',p.creative_intent->'followUp')",
    "ELSE $4::jsonb END FROM previous",
    "WHERE p.world_id=$1 AND p.promotion_id=$2 AND p.programme_id=previous.programme_id",
    "RETURNING p.programme_id,p.creative_intent,previous.blueprint_id AS previous_blueprint_id"
   ].join(" "),[input.worldId,input.promotionId,input.programmeId,userText]);
   if(changed.length!==1)throw new Error("Choose an active Programme owned by your promotion");
   const previous=changed[0]!.previous_blueprint_id;
   const next=intent?.blueprintId;
   const original=previous&&storyBlueprint(previous);
   if(original&&next&&next!==original.id&&next!=="CUSTOM"){
    // Use performed card rows, including compatible archives from before awards existed.
    // The surrounding World command rolls back the edit if the branch can't be made.
    const currentWeek=(auth.year-1)*52+auth.week-1;
    const [evidence]=await tx.query<{aired:boolean;built:boolean}>(`
     SELECT count(*)>0 AS aired,coalesce(bool_or(EXISTS(
      SELECT 1 FROM jsonb_to_recordset($5::jsonb) AS spec(options jsonb,match_intent text,match_stakes text)
      WHERE ${blueprintSlotMatchesSql}
     )),false) AS built
     FROM ppw_programme_resolved_activities a
     JOIN ppw_card_slots slot ON (slot.world_id,slot.draft_id,slot.slot_id,slot.kind)=
      (a.world_id,a.show_id,a.slot_id,a.kind)
     WHERE (a.world_id,a.promotion_id,a.programme_id)=($1,$2,$3) AND a.week_index<=$4
    `,[input.worldId,input.promotionId,input.programmeId,currentWeek,
     JSON.stringify(blueprintBeatSpecs(original).filter(beat=>beat.act==="BUILD"))]);
    if(evidence?.aired&&!evidence.built)throw new Error("Air a Build beat before branching this rivalry");
    if(evidence?.built)await tx.query(`
     INSERT INTO ppw_programme_blueprint_changes
      (world_id,promotion_id,programme_id,tenure_id,world_revision,week_index,from_blueprint_id,to_blueprint_id)
     VALUES($1,$2,$3,$4,$5,$6,$7,$8)
    `,[input.worldId,input.promotionId,input.programmeId,auth.tenure_id,
     input.expectedRevision+1,currentWeek,original.id,next]);
   }
   await tx.query([
    "INSERT INTO ppw_ledger_events(world_id,year,week,event_type,payload)",
    "VALUES($1,$2,$3,'PROGRAMME_CREATIVE_INTENT_SAVED',",
    "jsonb_build_object('promotionId',$4::text,'programmeId',$5::text,",
    "'blueprintId',$6::text))"
   ].join(" "),[input.worldId,auth.year,auth.week,input.promotionId,
    input.programmeId,intent?.blueprintId??null]);
   return {programmeId:input.programmeId,
    creativeIntent:parseProgrammeCreativeIntent(changed[0]!.creative_intent)};
  }
 });
}
export async function startProgramme(pool:TransactionPool,input:StartProgrammeInput){
 const programmeFormat=input.programmeFormat??"RIVALRY";
 const sides=validateProgrammeSides(input,programmeFormat);
 if((input.factionStableId!==undefined&&(!valid(input.factionStableId)||programmeFormat!=="FACTION"))||
  (input.civilWar===true&&!input.factionStableId))throw new Error("Choose a faction for this programme");
 if(input.championshipId!==undefined&&input.championshipId!==null&&!valid(input.championshipId))
  throw new Error("Invalid programme championship");
 if(input.followUpTo!==undefined&&(!valid(input.followUpTo)||programmeFormat!=="RIVALRY"))
  throw new Error("Choose a completed rivalry as the starting point");
 const identity=programmeIdentity(sides,programmeFormat);
 return applyWorldCommand(pool,{
  worldId:input.worldId,playerId:input.playerId,requestId:input.requestId,
  expectedRevision:input.expectedRevision,commandType:"START_PROGRAMME",
  requestFingerprint:createHash("sha256").update(JSON.stringify({
   promotionId:input.promotionId,identity,sides,championshipId:input.championshipId??null,
   factionStableId:input.factionStableId??null,civilWar:input.civilWar===true,
   ...(input.followUpTo?{followUpTo:input.followUpTo}:{})
  })).digest("hex"),
  requiresOpenWeek:true,
  execute:async tx=>{
   const auth=await assertPromotion(tx,input);
   if(!auth.booking_open)throw new Error("Programme booking closed");
   const refs=[...sides.sideA.map((r,position)=>({...r,side:"A",position})),
    ...sides.sideB.map((r,position)=>({...r,side:"B",position}))];
   const teamIds=refs.filter(x=>x.kind==="TEAM").map(x=>x.refId);
   const members=teamIds.length?await tx.query<{team_id:string;person_id:string;status:string}>([
    "SELECT t.team_id,m.person_id,t.status FROM ppw_tag_teams t",
    "JOIN ppw_tag_team_members m ON m.world_id=t.world_id AND m.team_id=t.team_id",
    "WHERE t.world_id=$1 AND t.team_id=ANY($2::text[]) AND m.active LIMIT 31"
   ].join(" "),[input.worldId,teamIds]):[];
   if(members.length>30)throw new Error("Programme team size limit exceeded");
   const membersByTeam=new Map<string,string[]>();
   for(const m of members){
    const a=membersByTeam.get(m.team_id)??[];a.push(m.person_id);
    membersByTeam.set(m.team_id,a);
    if(m.status!=="ACTIVE")throw new Error("Disbanded tag team cannot feud");
   }
   for(const id of teamIds){
    const a=membersByTeam.get(id);
    if(!a||a.length<2||a.length>5)throw new Error("Programme team needs 2–5 active wrestlers");
   }
   const everyone=refs.flatMap(x=>x.kind==="PERSON"?[x.refId]:
    membersByTeam.get(x.refId)??[]);
   const unique=[...new Set(everyone)];
   if(everyone.length!==unique.length)
    throw new Error("Programme cannot select a wrestler through two participants");
   if(unique.length>20)throw new Error("Programme exceeds 20 wrestlers");
   const currentWeek=(auth.year-1)*52+auth.week-1;
   const roster=await tx.query<{person_id:string}>([
    "SELECT p.person_id FROM ppw_people p",
    "WHERE p.world_id=$1 AND p.person_id=ANY($3::text[]) AND p.status='ACTIVE'",
    "AND EXISTS(SELECT 1 FROM ppw_contracts c",
    "WHERE c.world_id=p.world_id AND c.person_id=p.person_id",
    "AND c.promotion_id=$2 AND c.status='SIGNED'",
    "AND c.start_week_index<=$4 AND c.expires_week_index>=$4)"
   ].join(" "),[input.worldId,input.promotionId,unique,currentWeek]);
   if(roster.length!==unique.length)
    throw new Error("Programme participants must be on the current roster");
   if(input.followUpTo){
    const [parent]=await tx.query<{programme_id:string}>(`
     SELECT p.programme_id FROM ppw_programmes p
     JOIN ppw_programme_finales f USING(world_id,promotion_id,programme_id)
     WHERE p.world_id=$1 AND p.promotion_id=$2 AND p.programme_id=$3
      AND p.programme_format='RIVALRY' AND p.status='COMPLETED'
      AND f.resolved_week_index IS NOT NULL AND f.resolved_week_index<=$4
      AND EXISTS (SELECT 1 FROM ppw_programme_participants cast_member
       WHERE (cast_member.world_id,cast_member.promotion_id,cast_member.programme_id)=
        (p.world_id,p.promotion_id,p.programme_id) AND cast_member.person_id=ANY($5::text[]))
    `,[input.worldId,input.promotionId,input.followUpTo,currentWeek,unique]);
    if(!parent)throw new Error("Choose a completed rivalry with a performer in your new cast");
   }
   if(input.factionStableId){
    const [faction]=await tx.query<{members:number;leader:boolean;tension_weeks:number}>(`
     SELECT count(*)::integer AS members,coalesce(bool_or(member.faction_role='LEADER'),false) AS leader,
      recent.tension_weeks
     FROM ppw_stables stable JOIN ppw_stable_memberships member USING(world_id,promotion_id,stable_id)
     CROSS JOIN LATERAL (${recentFactionEvidenceSql("stable","$4")}) recent
     WHERE stable.world_id=$1 AND stable.promotion_id=$2 AND stable.stable_id=$5
      AND stable.status='ACTIVE' AND member.active AND member.person_id=ANY($3::text[])
     GROUP BY recent.tension_weeks`,[input.worldId,input.promotionId,unique,currentWeek,input.factionStableId]);
    if(faction?.members!==unique.length)throw new Error("Use eligible members of your active faction");
    if(input.civilWar&&(!faction.leader||faction.tension_weeks<factionWarTensionWeeks))
     throw new Error("A civil war needs the faction leader and two recent weeks of tension");
   }
   if(input.championshipId){
    const titles=await tx.query<{championship_id:string}>([
     "SELECT championship_id FROM ppw_championships",
     "WHERE world_id=$1 AND promotion_id=$2 AND championship_id=$3",
     "AND status='ACTIVE'"
    ].join(" "),[input.worldId,input.promotionId,input.championshipId]);
    if(titles.length!==1)throw new Error("Programme championship must be active and promotion-owned");
   }
   const civilWarIntent=input.civilWar?JSON.stringify({blueprintId:"FACTION_CIVIL_WAR",
    motivation:"Challenge the faction leadership",audienceGoal:"Divided loyalties",
    destination:"Settle the leadership on screen"}):null;
   const duplicate=await tx.query<{programme_id:string;faction_stable_id:string|null}>([
    "SELECT programme_id,faction_stable_id FROM ppw_programmes",
    "WHERE world_id=$1 AND promotion_id=$2",
    "AND status='ACTIVE' AND programme_key=$3"
   ].join(" "),[input.worldId,input.promotionId,identity]);
   if(duplicate[0]&&civilWarIntent&&duplicate[0].faction_stable_id===input.factionStableId){
    await tx.query(`
     UPDATE ppw_programmes SET creative_intent=coalesce(creative_intent,'{}'::jsonb)||$4::jsonb
     WHERE world_id=$1 AND promotion_id=$2 AND programme_id=$3 AND status='ACTIVE'`,
    [input.worldId,input.promotionId,duplicate[0].programme_id,civilWarIntent]);
    return {programmeId:duplicate[0].programme_id,status:"ACTIVE" as const,
     programmeFormat,participants:unique.length};
   }
   if(duplicate.length)throw new Error("This active story already exists");
   const programmeId="programme-"+randomUUID();
   await tx.query([
    "INSERT INTO ppw_programmes(world_id,promotion_id,programme_id,status,",
    "heat,repetition,started_week_index,championship_id,programme_key,programme_format,faction_stable_id,creative_intent,follow_up_to_programme_id)",
    "VALUES($1,$2,$3,'ACTIVE',NULL,0,$4,$5,$6,$7,$8,$9::jsonb,$10)"
   ].join(" "),[input.worldId,input.promotionId,programmeId,currentWeek,
    input.championshipId??null,identity,programmeFormat,input.factionStableId??null,civilWarIntent,input.followUpTo??null]);
   const inserted=await tx.query<{ref_id:string}>([
    "INSERT INTO ppw_programme_side_refs(world_id,promotion_id,programme_id,",
    "side,position,ref_kind,ref_id)",
    "SELECT $1,$2,$3,x.side,x.position,x.kind,x.ref_id",
    "FROM jsonb_to_recordset($4::jsonb) AS x(",
    "side text,position smallint,kind text,ref_id text) RETURNING ref_id"
   ].join(" "),[input.worldId,input.promotionId,programmeId,
    JSON.stringify(refs.map(x=>({side:x.side,position:x.position,kind:x.kind,ref_id:x.refId})))]);
   if(inserted.length!==refs.length)throw new Error("Incomplete programme participants");
   const represented=[...sides.sideA.flatMap(x=>x.kind==="PERSON"?[x.refId]:membersByTeam.get(x.refId)??[])
    .map(person_id=>({person_id,side:"A"})),
    ...sides.sideB.flatMap(x=>x.kind==="PERSON"?[x.refId]:membersByTeam.get(x.refId)??[])
    .map(person_id=>({person_id,side:"B"}))];
   const attached=await tx.query<{person_id:string}>([
    "INSERT INTO ppw_programme_participants(world_id,promotion_id,programme_id,person_id,side)",
    "SELECT $1,$2,$3,x.person_id,x.side FROM",
    "jsonb_to_recordset($4::jsonb) AS x(person_id text,side text) RETURNING person_id"
   ].join(" "),[input.worldId,input.promotionId,programmeId,JSON.stringify(represented)]);
   if(attached.length!==unique.length)throw new Error("Incomplete programme wrestler sides");
   const snapshots=await tx.query<{person_id:string}>(`
    INSERT INTO ppw_programme_talent_baselines
     (world_id,promotion_id,programme_id,person_id,start_popularity,start_momentum)
    SELECT $1,$2,$3,p.person_id,p.popularity,p.momentum
    FROM ppw_people p WHERE p.world_id=$1 AND p.person_id=ANY($4::text[])
    RETURNING person_id
   `,[input.worldId,input.promotionId,programmeId,unique]);
   if(snapshots.length!==unique.length)throw new Error("Incomplete feud starting attributes");
   await tx.query([
    "INSERT INTO ppw_ledger_events(world_id,year,week,event_type,payload)",
    "VALUES($1,$2,$3,'PROGRAMME_STARTED',",
    "jsonb_build_object('promotionId',$4::text,'programmeId',$5::text,",
    "'participants',$6::int,'championshipId',$7::text,'format',$8::text))"
   ].join(" "),[input.worldId,auth.year,auth.week,input.promotionId,
    programmeId,unique.length,input.championshipId??null,programmeFormat]);
   return {programmeId,status:"ACTIVE" as const,
    programmeFormat,participants:unique.length};
  }
 });
}
export async function endProgramme(pool:TransactionPool,input:EndProgrammeInput){
 if(!valid(input.programmeId))throw new Error("Invalid programme ID");
 return applyWorldCommand(pool,{
  worldId:input.worldId,playerId:input.playerId,requestId:input.requestId,
  expectedRevision:input.expectedRevision,commandType:"END_PROGRAMME",
  requiresOpenWeek:true,
  execute:async tx=>{
   const auth=await assertPromotion(tx,input);
   if(!auth.booking_open)throw new Error("Programme booking closed");
   const week=(auth.year-1)*52+auth.week-1;
   const ended=await tx.query<{programme_id:string;heat:number|null;repetition:number}>([
    "UPDATE ppw_programmes SET status='COMPLETED',ended_week_index=$4",
    "WHERE world_id=$1 AND promotion_id=$2 AND programme_id=$3 AND status='ACTIVE'",
    "RETURNING programme_id,heat,repetition"
   ].join(" "),[input.worldId,input.promotionId,input.programmeId,week]);
   if(ended.length!==1)throw new Error("Only an active promotion rivalry may be ended");
   // Freeze the review when the feud actually ends. Future unrelated
   // matches must not rewrite historical wrestler development.
   await tx.query(`
    UPDATE ppw_programme_talent_baselines baseline
    SET end_popularity=person.popularity,end_momentum=person.momentum
    FROM ppw_people person
    WHERE baseline.world_id=$1 AND baseline.promotion_id=$2
     AND baseline.programme_id=$3 AND person.world_id=baseline.world_id
     AND person.person_id=baseline.person_id
     AND baseline.end_popularity IS NULL AND baseline.end_momentum IS NULL
   `,[input.worldId,input.promotionId,input.programmeId]);
   // Administrative retirement has no fictional on-air payoff. Remove any
   // outstanding plan rather than leaving a false promise in the archive.
   await tx.query("DELETE FROM ppw_programme_finales"+
    " WHERE world_id=$1 AND promotion_id=$2 AND programme_id=$3"+
    " AND resolved_week_index IS NULL",
    [input.worldId,input.promotionId,input.programmeId]);
   await tx.query([
    "INSERT INTO ppw_ledger_events(world_id,year,week,event_type,payload)",
    "VALUES($1,$2,$3,'PROGRAMME_ENDED',",
    "jsonb_build_object('promotionId',$4::text,'programmeId',$5::text,",
    "'heat',$6::float8,'repetition',$7::float8))"
   ].join(" "),[input.worldId,auth.year,auth.week,input.promotionId,
    input.programmeId,ended[0]!.heat,ended[0]!.repetition]);
   return {programmeId:input.programmeId,status:"COMPLETED" as const};
  },
 });
}

/** Set or withdraw a concrete, already-booked on-screen finale.
 * A plan changes no heat, result, story history or wrestler relationship.
 * Only the certified resolution of this exact linked slot can finish the feud.
 */
export async function chooseProgrammeFinale(pool:TransactionPool,input:ProgrammeFinaleInput){
 if(!valid(input.programmeId))throw new Error("Invalid rivalry");
 const clear=input.showId===null&&input.slotId===null&&input.payoff===null;
 if(!clear&&(!valid(input.showId)||!valid(input.slotId)||
   !Object.hasOwn(PROGRAMME_PAYOFFS,input.payoff??"")))
  throw new Error("Select a valid booked finale");
 return applyWorldCommand(pool,{
  worldId:input.worldId,playerId:input.playerId,requestId:input.requestId,
  expectedRevision:input.expectedRevision,
  commandType:"PROGRAMME_FINALE_PLAN",requiresOpenWeek:true,
  execute:async tx=>{
   const auth=await assertPromotion(tx,input);
   if(!auth.booking_open)throw new Error("Programme booking closed");
   const currentWeek=(auth.year-1)*52+auth.week-1;
   const active=await tx.query<{programme_id:string}>(
    "SELECT programme_id FROM ppw_programmes WHERE world_id=$1 AND promotion_id=$2"+
    " AND programme_id=$3 AND status='ACTIVE' LIMIT 1",
    [input.worldId,input.promotionId,input.programmeId]);
   if(active.length!==1)throw new Error("Only active rivalries can have a planned payoff");
   if(clear){
    await tx.query(
     "DELETE FROM ppw_programme_finales WHERE world_id=$1 AND promotion_id=$2"+
     " AND programme_id=$3 AND resolved_week_index IS NULL",
     [input.worldId,input.promotionId,input.programmeId]);
   }else{
    const linked=await tx.query<{kind:"MATCH"|"SEGMENT";year:number;week:number;
     status:string;segment_kind:string|null;payload:unknown}>([
     "SELECT a.kind,d.year,d.week,d.status,",
     "CASE WHEN a.kind='SEGMENT' THEN s.payload->>'kind' ELSE NULL END AS segment_kind,",
     "s.payload",
     "FROM ppw_programme_match_activities a",
     "JOIN ppw_booking_drafts d ON d.world_id=a.world_id",
     "AND d.promotion_id=a.promotion_id AND d.draft_id=a.draft_id",
     "JOIN ppw_card_slots s ON s.world_id=a.world_id",
     "AND s.draft_id=a.draft_id AND s.slot_id=a.slot_id AND s.kind=a.kind",
     "WHERE a.world_id=$1 AND a.promotion_id=$2 AND a.programme_id=$3",
     "AND a.draft_id=$4 AND a.slot_id=$5",
     "AND d.status IN ('DRAFT','SUBMITTED') LIMIT 2"
    ].join(" "),[input.worldId,input.promotionId,input.programmeId,
     input.showId,input.slotId]);
    if(linked.length!==1)throw new Error("Book this match or angle on the card first");
    const slot=linked[0]!,scheduled=(slot.year-1)*52+slot.week-1;
    if(scheduled<currentWeek||scheduled>currentWeek+6)
     throw new Error("Choose a booked chapter in the current week or next six weeks");
    if(!eligibleProgrammePayoffs(slot.kind,slot.payload).includes(input.payoff!))
     throw new Error("The saved match or angle doesn't support this payoff");
    const saved=await tx.query<{programme_id:string}>([
     "INSERT INTO ppw_programme_finales(world_id,promotion_id,programme_id,",
     "show_id,slot_id,kind,payoff,planned_week_index)",
     "VALUES($1,$2,$3,$4,$5,$6,$7,$8)",
     "ON CONFLICT(world_id,promotion_id,programme_id) DO UPDATE SET",
     "show_id=excluded.show_id,slot_id=excluded.slot_id,kind=excluded.kind,",
     "payoff=excluded.payoff,planned_week_index=excluded.planned_week_index,",
     "planned_at=clock_timestamp()",
     "WHERE ppw_programme_finales.resolved_week_index IS NULL",
     "RETURNING programme_id"
    ].join(" "),[input.worldId,input.promotionId,input.programmeId,
     input.showId,input.slotId,slot.kind,input.payoff,scheduled]);
    if(saved.length!==1)throw new Error("The finale has already been delivered");
   }
   await tx.query([
    "INSERT INTO ppw_ledger_events(world_id,year,week,event_type,payload)",
    "VALUES($1,$2,$3,'PROGRAMME_FINALE_PLANNED',",
    "jsonb_build_object('promotionId',$4::text,'programmeId',$5::text,",
    "'showId',$6::text,'slotId',$7::text,'payoff',$8::text))"
   ].join(" "),[input.worldId,auth.year,auth.week,input.promotionId,
    input.programmeId,input.showId,input.slotId,input.payoff]);
   return {programmeId:input.programmeId,showId:input.showId,
    slotId:input.slotId,payoff:input.payoff,planned:!clear};
  }
 });
}

/** A booker records a next-story intention against the latest completed match.
 * Editing this reminder neither books a show nor alters a resolved finish.
 * Revision, actor ownership, World Lock and retry receipts are all enforced.
 */
export async function chooseProgrammeDirection(pool:TransactionPool,input:ProgrammeDirectionInput){
 if(![input.programmeId,input.showId,input.slotId].every(valid)||
  !["PURSUE_REMATCH","PLAN_RETALIATION","LET_STAND"].includes(input.choice))
  throw new Error("Choose a valid completed match and direction");
 return applyWorldCommand(pool,{
  worldId:input.worldId,playerId:input.playerId,
  requestId:input.requestId,expectedRevision:input.expectedRevision,
  commandType:"PROGRAMME_POSTSHOW_DIRECTION",requiresOpenWeek:true,
  execute:async tx=>{
   const auth=await assertPromotion(tx,input);
   if(!auth.booking_open)throw new Error("Creative decisions reopen after the deadline");
   const active=await tx.query<{programme_id:string}>([
    "SELECT programme_id FROM ppw_programmes WHERE world_id=$1",
    "AND promotion_id=$2 AND programme_id=$3 AND status='ACTIVE' LIMIT 1"
   ].join(" "),[input.worldId,input.promotionId,input.programmeId]);
   if(active.length!==1)throw new Error("The rivalry is no longer active");
   const latest=await tx.query<{show_id:string;slot_id:string;week_index:number}>([
    "SELECT show_id,slot_id,week_index FROM ppw_programme_resolved_activities",
    "WHERE world_id=$1 AND promotion_id=$2 AND programme_id=$3 AND kind='MATCH'",
    "ORDER BY week_index DESC,show_id DESC,slot_id DESC LIMIT 1"
   ].join(" "),[input.worldId,input.promotionId,input.programmeId]);
   if(latest.length!==1||latest[0]!.show_id!==input.showId||
    latest[0]!.slot_id!==input.slotId)
    throw new Error("Choose the latest completed rivalry match");
   await tx.query([
    "INSERT INTO ppw_programme_postshow_directions(world_id,promotion_id,programme_id,",
    "show_id,slot_id,chosen_week_index,choice) VALUES($1,$2,$3,$4,$5,$6,$7)",
    "ON CONFLICT(world_id,promotion_id,programme_id,show_id,slot_id)",
    "DO UPDATE SET choice=excluded.choice,chosen_week_index=excluded.chosen_week_index,",
    "chosen_at=clock_timestamp()"
   ].join(" "),[input.worldId,input.promotionId,input.programmeId,
    input.showId,input.slotId,latest[0]!.week_index,input.choice]);
   await tx.query([
    "INSERT INTO ppw_ledger_events(world_id,year,week,event_type,payload)",
    "VALUES($1,$2,$3,'PROGRAMME_DIRECTION_CHOSEN',",
    "jsonb_build_object('promotionId',$4::text,'programmeId',$5::text,",
    "'showId',$6::text,'slotId',$7::text,'choice',$8::text))"
   ].join(" "),[input.worldId,auth.year,auth.week,input.promotionId,
    input.programmeId,input.showId,input.slotId,input.choice]);
   return {programmeId:input.programmeId,showId:input.showId,
    slotId:input.slotId,choice:input.choice};
  }
 });
}
