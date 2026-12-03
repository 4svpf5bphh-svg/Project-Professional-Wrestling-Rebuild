import {normalizeBookableMatch} from "../domain/bookable-match.js";
import {factionEvidenceWeeks} from "../domain/faction-development.js";
import type {SqlRows} from "./world-operations.js";
import type {BookableMatch} from "../domain/bookable-match.js";

export async function verifyFactionWarRosters(tx:SqlRows,scope:{worldId:string;promotionId:string},
 matches:readonly {payload:BookableMatch}[]){
 const wars=matches.filter(match=>match.payload.stipulation==="FACTION_WAR");
 if(!wars.length)return;
 const ids=wars.flatMap(match=>match.payload.participants.map(person=>person.personId));
 const rows=await tx.query<{person_id:string;stable_id:string}>(`
  SELECT member.person_id,member.stable_id
  FROM ppw_stable_memberships member JOIN ppw_stables stable USING(world_id,promotion_id,stable_id)
  WHERE member.world_id=$1 AND member.promotion_id=$2 AND member.active
   AND stable.status='ACTIVE' AND member.person_id=ANY($3::text[])`,
 [scope.worldId,scope.promotionId,ids]);
 const affiliations=new Map(rows.map(member=>[member.person_id,member.stable_id]));
 for(const {payload} of wars){
  const sides=payload.sides.map(side=>new Set(side.participants.map(person=>affiliations.get(person.personId))));
  if(sides.some(side=>side.size!==1||side.has(undefined))||sides[0]!.values().next().value===sides[1]!.values().next().value)
   throw new Error("Faction War needs a different active faction on each side of the match");
 }
}

export function recentFactionEvidenceSql(stable:string,week:string){
 return `SELECT round(avg(crowd_response)::numeric,1)::float8 AS heat,
  round(avg(tag_execution)::numeric,1)::float8 AS cohesion,
  count(*) FILTER(WHERE tension)::integer AS tension_weeks
 FROM ppw_faction_weekly_evidence evidence
 WHERE evidence.world_id=${stable}.world_id AND evidence.promotion_id=${stable}.promotion_id
  AND evidence.stable_id=${stable}.stable_id
  AND evidence.week_index BETWEEN greatest(0,${week}-${factionEvidenceWeeks}) AND ${week}-1`;
}

/** One weekly read per participating faction. More segments or shows from the
 * same week cannot stack heat or manufacture a second week of tensions.
 */
export async function settleFactionWeek(tx:SqlRows,worldId:string,year:number,week:number){
 const index=(year-1)*52+week-1;
 await tx.query(`
 WITH roster AS MATERIALIZED (
  SELECT m.promotion_id,m.stable_id,m.person_id
  FROM ppw_stable_memberships m JOIN ppw_stables stable USING(world_id,promotion_id,stable_id)
  WHERE m.world_id=$1 AND stable.status='ACTIVE' AND m.active AND m.joined_week_index<=$4
   AND EXISTS(SELECT 1 FROM ppw_contracts deal WHERE deal.world_id=m.world_id
    AND deal.person_id=m.person_id AND deal.promotion_id=m.promotion_id AND deal.status='SIGNED'
    AND $4 BETWEEN deal.start_week_index AND deal.expires_week_index)
 ), shows AS MATERIALIZED (
  SELECT sh.show_id,sh.promotion_id
  FROM ppw_completed_shows sh
  JOIN ppw_show_resolutions resolution ON resolution.world_id=sh.world_id
   AND resolution.show_id=sh.show_id AND resolution.promotion_id=sh.promotion_id
   AND resolution.resolved_week_index=$4
  WHERE sh.world_id=$1 AND sh.year=$2 AND sh.week=$3
   AND EXISTS(SELECT 1 FROM roster member WHERE member.promotion_id=sh.promotion_id)
 ), represented AS (
  SELECT match.show_id,match.match_id,sh.promotion_id,member.stable_id,
   match.crowd_response,report.execution_quality,slot.payload->>'intent' AS intent,
   side->>'sideId' AS match_side,count(*)::integer AS represented_members
  FROM shows sh JOIN ppw_completed_show_matches match ON match.world_id=$1 AND match.show_id=sh.show_id
  JOIN ppw_completed_match_report_facts report ON report.world_id=match.world_id
   AND report.show_id=match.show_id AND report.match_id=match.match_id
  JOIN ppw_card_slots slot ON slot.world_id=match.world_id AND slot.draft_id=match.show_id AND slot.slot_id=match.match_id
  CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(slot.payload->'sides')='array'
   THEN slot.payload->'sides' ELSE '[]'::jsonb END) side
  CROSS JOIN LATERAL jsonb_array_elements(side->'participants') performer
  JOIN roster member ON member.promotion_id=sh.promotion_id AND member.person_id=performer->>'personId'
  GROUP BY match.show_id,match.match_id,sh.promotion_id,member.stable_id,match.crowd_response,
   report.execution_quality,intent,match_side
 ), matches AS (
  SELECT promotion_id,stable_id,crowd_response,
   max(execution_quality) FILTER(WHERE represented_members>=2) AS tag_execution,
   count(*)>1 AND intent='STORY' AS tension
  FROM represented
  GROUP BY promotion_id,stable_id,show_id,match_id,crowd_response,intent
  HAVING sum(represented_members)>=2
 ), scenes AS (
  SELECT sh.promotion_id,member.stable_id,segment.crowd_response,
   NULL::double precision AS tag_execution,
   (segment.kind='STABLE_EXIT' OR slot.payload->'scene'->>'purpose'='EXPLOIT_TENSION') AS tension
  FROM shows sh JOIN ppw_completed_show_segments segment ON segment.world_id=$1 AND segment.show_id=sh.show_id
  JOIN ppw_card_slots slot ON slot.world_id=segment.world_id AND slot.draft_id=segment.show_id AND slot.slot_id=segment.slot_id
  JOIN roster member ON member.promotion_id=sh.promotion_id AND member.stable_id=slot.payload->>'stableId'
   AND slot.payload->'actorIds' ? member.person_id
  WHERE segment.authored_outcome='HAPPENS'
   AND segment.kind IN ('STABLE_INVITATION','STABLE_EXIT','STABLE_RECONCILIATION')
 ), evidence AS (
  SELECT * FROM matches UNION ALL SELECT * FROM scenes
 )
 INSERT INTO ppw_faction_weekly_evidence(world_id,promotion_id,stable_id,week_index,crowd_response,tag_execution,tension)
 SELECT $1,promotion_id,stable_id,$4,max(crowd_response),max(tag_execution),bool_or(tension)
 FROM evidence GROUP BY promotion_id,stable_id ON CONFLICT DO NOTHING`,[worldId,year,week,index]);
}

/** Reject a manual membership edit which would invalidate a saved future/current
 * Faction War. The booker can revise that card first; no scripted winner or
 * unrelated booking is rewritten. Certified on-air changes remain authoritative. */
export async function guardBookedFactionWarMembership(tx:SqlRows,scope:{worldId:string;promotionId:string;stableId:string},weekIndex:number,personId?:string){
 const rows=await tx.query<{draft_id:string}>(`
 SELECT d.draft_id FROM ppw_booking_drafts d
 JOIN ppw_card_slots slot ON slot.world_id=d.world_id AND slot.draft_id=d.draft_id AND slot.kind='MATCH'
 WHERE d.world_id=$1 AND d.promotion_id=$2 AND d.status IN ('DRAFT','SUBMITTED')
 AND (d.year,d.week)>=((($4::integer/52)+1),($4::integer%52)+1)
 AND slot.payload->>'stipulation'='FACTION_WAR'
 AND EXISTS(SELECT 1 FROM ppw_stable_memberships member
  WHERE member.world_id=d.world_id AND member.promotion_id=d.promotion_id
   AND member.stable_id=$3 AND member.active AND ($5::text IS NULL OR member.person_id=$5)
   AND slot.payload->'participants' @> jsonb_build_array(jsonb_build_object('personId',member.person_id)))
 ORDER BY d.year,d.week,d.draft_id LIMIT 1`,
 [scope.worldId,scope.promotionId,scope.stableId,weekIndex,personId??null]);
 if(rows.length)throw new Error("Revise the booked Faction War before changing its membership");
}

/** Confirm live affiliations before lock, not after a certified same-week exit. */
export async function validateConfirmedFactionWars(tx:SqlRows,worldId:string,year:number,week:number){
 const rows=await tx.query<{promotion_id:string;draft_id:string;payload:unknown}>(`
 SELECT d.promotion_id,d.draft_id,slot.payload FROM ppw_booking_drafts d
 JOIN ppw_card_slots slot ON slot.world_id=d.world_id AND slot.draft_id=d.draft_id
 JOIN ppw_promotions p ON p.world_id=d.world_id AND p.promotion_id=d.promotion_id AND p.lifecycle='ACTIVE'
 WHERE d.world_id=$1 AND d.year=$2 AND d.week=$3 AND slot.kind='MATCH'
 AND slot.payload->>'stipulation'='FACTION_WAR'
 AND d.status IN ('DRAFT','SUBMITTED')
 AND NOT EXISTS(SELECT 1 FROM ppw_playtest_dark_weeks dark WHERE dark.world_id=d.world_id
  AND dark.promotion_id=d.promotion_id AND dark.year=d.year AND dark.week=d.week)
 ORDER BY d.promotion_id,d.draft_id,slot.position LIMIT 20001`,[worldId,year,week]);
 if(rows.length>20000)throw new Error("Too many faction war matches");
 const groups=new Map<string,{payload:BookableMatch}[]>();
 for(const row of rows){
  const group=groups.get(row.promotion_id)??[];
  group.push({payload:normalizeBookableMatch(row.payload)});groups.set(row.promotion_id,group);
 }
 for(const [promotionId,matches] of groups)await verifyFactionWarRosters(tx,{worldId,promotionId},matches);
}
export async function invalidateFutureFactionWars(tx:SqlRows,scope:{worldId:string;promotionId:string},weekIndex:number,personIds:readonly string[]){
 if(!personIds.length)return;
 await tx.query(`
 UPDATE ppw_booking_drafts d SET lock_ready_by_player_id=NULL,lock_ready_fingerprint=NULL,
  booking_expected_demand=NULL,booking_ticket_yield=NULL,booking_snapshot_fingerprint=NULL,revision=d.revision+1
 WHERE d.world_id=$1 AND d.promotion_id=$2 AND d.status='DRAFT' AND d.lock_ready_fingerprint IS NOT NULL
  AND (d.year,d.week)>((($3::integer/52)+1),($3::integer%52)+1)
  AND EXISTS(SELECT 1 FROM ppw_card_slots slot WHERE slot.world_id=d.world_id AND slot.draft_id=d.draft_id
   AND slot.kind='MATCH' AND slot.payload->>'stipulation'='FACTION_WAR'
   AND EXISTS(SELECT 1 FROM unnest($4::text[]) leaving(person_id)
    WHERE slot.payload->'participants' @> jsonb_build_array(jsonb_build_object('personId',leaving.person_id))))`,
 [scope.worldId,scope.promotionId,weekIndex,personIds]);
}
