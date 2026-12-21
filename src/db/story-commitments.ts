// The current holder and source are verified again at confirmation and
// automatic preparation. A pre-booked card can predate a new restriction.
export function invalidStorySql(promotion:string,week:string){
 return `CASE WHEN s.kind='MATCH' AND s.payload ? 'championshipId' THEN
  EXISTS(SELECT FROM ppw_story_commitments a JOIN ppw_championships t USING(world_id,promotion_id,championship_id)
    WHERE a.world_id=s.world_id AND a.promotion_id=${promotion}
     AND a.championship_id=s.payload->>'championshipId' AND a.status='PROMISED'
     AND t.current_reign_id=a.reign_id AND ${week} BETWEEN a.made+1 AND a.due
     AND (s.payload ? 'storyClause' OR (a.kind='LAST_CHANCE' AND NOT s.payload ? 'championshipContest'
      AND s.payload->'participants' @> jsonb_build_array(jsonb_build_object('personId',a.person_id))
      AND s.payload->>'storyOverride' IS DISTINCT FROM a.commitment_id)))
  OR (s.payload ? 'storyClause' AND NOT EXISTS(
    SELECT FROM ppw_championships t JOIN ppw_championship_reigns h USING(world_id,promotion_id,championship_id)
    JOIN ppw_programme_match_activities link ON link.world_id=t.world_id AND link.promotion_id=t.promotion_id
     AND link.draft_id=s.draft_id AND link.slot_id=s.slot_id AND link.kind='MATCH'
    JOIN ppw_programmes story ON (story.world_id,story.promotion_id,story.programme_id)=
     (link.world_id,link.promotion_id,link.programme_id)
    WHERE t.world_id=s.world_id AND t.promotion_id=${promotion} AND t.championship_id=s.payload->>'championshipId'
     AND t.current_reign_id=h.reign_id AND h.person_id=s.payload->'storyClause'->>'championId'
     AND story.status='ACTIVE' AND story.programme_id=s.payload->'storyClause'->>'programmeId'
     AND (story.championship_id IS NULL OR story.championship_id=t.championship_id)))
  WHEN s.kind='MATCH' AND s.payload ? 'contenderStakes' THEN
  EXISTS(SELECT FROM ppw_story_commitments a JOIN ppw_championships t USING(world_id,promotion_id,championship_id)
    WHERE a.world_id=s.world_id AND a.promotion_id=${promotion}
     AND a.championship_id=s.payload->'contenderStakes'->>'championshipId' AND a.status='PROMISED'
     AND t.current_reign_id=a.reign_id AND ${week} BETWEEN a.made+1 AND a.due)
  OR NOT EXISTS(
    SELECT FROM ppw_championships t JOIN ppw_championship_reigns h USING(world_id,promotion_id,championship_id)
    WHERE t.world_id=s.world_id AND t.promotion_id=${promotion}
     AND t.championship_id=s.payload->'contenderStakes'->>'championshipId'
     AND t.status='ACTIVE' AND t.division='SINGLES' AND t.current_reign_id=h.reign_id
     AND h.status='ACTIVE' AND h.person_id IS NOT NULL
     AND NOT (s.payload->'participants' @> jsonb_build_array(jsonb_build_object('personId',h.person_id))))
  ELSE false END`;
}
export const storyRecordSql=`jsonb_build_object('id',a.commitment_id,'kind',a.kind,'personId',a.person_id,
 'name',challenger.name,'made',a.made,'due',a.due,'status',a.status,'delta',a.trust_delta)`;
export const openStorySql=`(SELECT ${storyRecordSql} FROM ppw_story_commitments a
 JOIN ppw_people challenger USING(world_id,person_id)
 WHERE (a.world_id,a.promotion_id,a.championship_id)=(c.world_id,c.promotion_id,c.championship_id)
  AND a.status='PROMISED' AND a.reign_id=c.current_reign_id)`;

// Data-changing CTEs share the existing weekly promise statement. Its
// starting snapshot excludes clauses made this week. The unique source
// and status transition make retries harmless.
export const settleStorySql=`story_cards AS MATERIALIZED (
 SELECT sh.world_id,sh.promotion_id,sh.show_id
 FROM ppw_completed_shows sh WHERE sh.world_id=$1 AND (sh.year,sh.week)=($2::integer/52+1,$2::integer%52+1)
), bouts AS MATERIALIZED (
 SELECT c.*,s.payload->'storyClause' AS terms,s.payload->'participants' AS cast_list,m.actual_finish
 FROM story_cards sh JOIN ppw_championship_contests c USING(world_id,promotion_id,show_id)
 JOIN ppw_completed_show_matches m ON m.world_id=c.world_id AND m.show_id=c.show_id AND m.match_id=c.slot_id
 JOIN ppw_card_slots s ON s.world_id=c.world_id AND s.draft_id=c.show_id AND s.slot_id=c.slot_id
 WHERE c.contest_kind='LINEAL'
), contender_bouts AS MATERIALIZED (
 SELECT sh.world_id,sh.promotion_id,sh.show_id,s.slot_id,
  s.payload->'contenderStakes'->>'championshipId' AS championship_id,
  (s.payload->'contenderStakes'->>'weeks')::integer AS weeks,
  t.current_reign_id AS reign_id,h.person_id AS champion_id,
  coalesce(
   (SELECT side->'participants'->0->>'personId' FROM jsonb_array_elements(s.payload->'sides') side
    WHERE side->>'sideId'=m.actual_winner_side LIMIT 1),
   CASE m.actual_winner_side WHEN 'A' THEN s.payload->'participants'->0->>'personId'
    WHEN 'B' THEN s.payload->'participants'->1->>'personId' END
  ) AS winner_id,
  (SELECT l.programme_id FROM ppw_programme_match_activities l
   WHERE l.world_id=sh.world_id AND l.promotion_id=sh.promotion_id
    AND l.draft_id=sh.show_id AND l.slot_id=s.slot_id AND l.kind='MATCH'
   ORDER BY l.programme_id LIMIT 1) AS programme_id
 FROM story_cards sh
 JOIN ppw_completed_show_matches m ON m.world_id=sh.world_id AND m.show_id=sh.show_id
 JOIN ppw_card_slots s ON s.world_id=m.world_id AND s.draft_id=m.show_id AND s.slot_id=m.match_id
 JOIN ppw_championships t ON t.world_id=sh.world_id AND t.promotion_id=sh.promotion_id
  AND t.championship_id=s.payload->'contenderStakes'->>'championshipId'
  AND t.status='ACTIVE' AND t.division='SINGLES' AND t.current_reign_id IS NOT NULL
 JOIN ppw_championship_reigns h ON h.world_id=t.world_id AND h.promotion_id=t.promotion_id
  AND h.championship_id=t.championship_id AND h.reign_id=t.current_reign_id
  AND h.status='ACTIVE' AND h.person_id IS NOT NULL
 WHERE s.kind='MATCH' AND s.payload ? 'contenderStakes'
  AND m.actual_winner_side IS NOT NULL
  AND m.actual_finish NOT IN ('TIME_LIMIT_DRAW','DOUBLE_COUNT_OUT','DOUBLE_DISQUALIFICATION','NO_CONTEST','INJURY_STOPPAGE')
), opened AS (
 INSERT INTO ppw_story_commitments(world_id,promotion_id,commitment_id,championship_id,reign_id,
  programme_id,champion_id,person_id,show_id,slot_id,kind,made,due)
 SELECT world_id,promotion_id,commitment_id,championship_id,reign_id,
  programme_id,champion_id,person_id,show_id,slot_id,kind,made,due
 FROM (
  SELECT b.world_id,b.promotion_id,md5(jsonb_build_array(b.show_id,b.slot_id)::text) AS commitment_id,b.championship_id,
   b.prior_reign_id AS reign_id,b.terms->>'programmeId' AS programme_id,b.winner_person_id AS champion_id,
   b.terms->>'challengerId' AS person_id,b.show_id,b.slot_id,b.terms->>'kind' AS kind,
   $2::integer AS made,$2::integer+(b.terms->>'weeks')::integer AS due
  FROM bouts b JOIN ppw_championships t USING(world_id,promotion_id,championship_id)
  WHERE b.terms IS NOT NULL AND b.winner_person_id=b.terms->>'championId'
   AND b.actual_finish IN ('CLEAN_PIN','SUBMISSION') AND NOT b.title_changed AND b.prior_reign_id=t.current_reign_id
   AND EXISTS(SELECT FROM ppw_programme_match_activities l WHERE l.world_id=b.world_id AND l.promotion_id=b.promotion_id
    AND l.programme_id=b.terms->>'programmeId' AND l.draft_id=b.show_id AND l.slot_id=b.slot_id AND l.kind='MATCH')
  UNION ALL
  SELECT cb.world_id,cb.promotion_id,md5(jsonb_build_array(cb.show_id,cb.slot_id)::text) AS commitment_id,
   cb.championship_id,cb.reign_id,cb.programme_id,cb.champion_id,cb.winner_id AS person_id,
   cb.show_id,cb.slot_id,'NUMBER_ONE_CONTENDER'::text AS kind,$2::integer AS made,$2::integer+cb.weeks AS due
  FROM contender_bouts cb
  WHERE cb.winner_id IS NOT NULL AND cb.winner_id<>cb.champion_id AND cb.weeks IN (4,8)
 ) pending
 ORDER BY show_id,slot_id ON CONFLICT DO NOTHING
), progress AS (
 SELECT a.*,t.status='ACTIVE' AND t.current_reign_id IS NOT DISTINCT FROM a.reign_id AS same_reign,
  EXISTS(SELECT FROM bouts b WHERE b.promotion_id=a.promotion_id AND b.championship_id=a.championship_id
   AND b.prior_reign_id=a.reign_id AND b.cast_list @> jsonb_build_array(jsonb_build_object('personId',a.person_id))
   AND b.actual_finish NOT IN ('NO_CONTEST','INJURY_STOPPAGE')) AS appeared,
  a.had_opportunity OR (EXISTS(SELECT FROM story_cards sh WHERE sh.promotion_id=a.promotion_id)
   AND NOT EXISTS(SELECT FROM bouts b WHERE b.promotion_id=a.promotion_id AND b.championship_id=a.championship_id
    AND b.cast_list @> jsonb_build_array(jsonb_build_object('personId',a.person_id))
    AND b.actual_finish IN ('NO_CONTEST','INJURY_STOPPAGE'))
   AND NOT EXISTS(SELECT FROM unnest(ARRAY[a.person_id,a.champion_id]) member
    WHERE NOT EXISTS(SELECT FROM ppw_contracts c WHERE c.world_id=a.world_id AND c.promotion_id=a.promotion_id
      AND c.person_id=member AND c.status='SIGNED' AND $2 BETWEEN c.start_week_index AND c.expires_week_index
      AND (c.remaining_dates IS NULL OR c.remaining_dates>0))
     OR EXISTS(SELECT FROM ppw_medical_absences med WHERE med.world_id=a.world_id AND med.person_id=member
       AND med.injured_week_index<=$2 AND med.cleared_week_index>$2)
     OR EXISTS(SELECT FROM ppw_show_resolutions ext WHERE ext.world_id=a.world_id AND ext.promotion_id<>a.promotion_id
       AND ext.resolved_week_index=$2 AND ext.appearance_person_ids ? member))) AS available
 FROM ppw_story_commitments a JOIN ppw_championships t USING(world_id,promotion_id,championship_id)
 WHERE a.world_id=$1 AND a.status='PROMISED' AND a.made<$2
), assessed AS (
 SELECT p.*,CASE WHEN appeared THEN CASE WHEN kind='LAST_CHANCE' THEN 'BROKEN' ELSE 'FULFILLED' END
  WHEN NOT same_reign THEN 'EXCUSED' WHEN due>$2 THEN 'PROMISED'
  WHEN kind='LAST_CHANCE' THEN 'FULFILLED' WHEN available THEN 'BROKEN' ELSE 'EXCUSED' END AS outcome
 FROM progress p
), changed AS (
 UPDATE ppw_story_commitments a SET status=p.outcome,had_opportunity=p.available,
  settled=CASE WHEN p.outcome<>'PROMISED' THEN $2 END,
  reason=CASE WHEN p.appeared THEN CASE WHEN p.kind='NUMBER_ONE_CONTENDER' THEN 'CERTIFIED_TITLE_SHOT' ELSE 'CERTIFIED_REMATCH' END
   WHEN NOT p.same_reign THEN 'REIGN_ENDED'
   WHEN p.outcome='EXCUSED' THEN 'NO_ELIGIBLE_SHOW' WHEN p.outcome<>'PROMISED' THEN 'DEADLINE' END,
  trust_delta=CASE WHEN p.outcome='BROKEN' THEN CASE WHEN p.kind='LAST_CHANCE' THEN -1 ELSE -3 END
   WHEN p.outcome='FULFILLED' AND p.kind IN ('RETURN_MATCH','NUMBER_ONE_CONTENDER') AND NOT EXISTS(
    SELECT FROM ppw_backstage_requests r WHERE r.world_id=$1 AND r.promotion_id=p.promotion_id
     AND r.person_id=p.person_id AND r.trust_delta>0 AND r.settled_week_index BETWEEN $2-7 AND $2)
    AND NOT EXISTS(SELECT FROM ppw_story_commitments kept WHERE kept.world_id=$1 AND kept.promotion_id=p.promotion_id
     AND kept.person_id=p.person_id AND kept.trust_delta>0 AND kept.settled BETWEEN $2-7 AND $2)
    AND NOT EXISTS(SELECT FROM settled r WHERE r.promotion_id=p.promotion_id AND r.person_id=p.person_id AND r.trust_delta>0)
    AND NOT EXISTS(SELECT FROM assessed other WHERE other.promotion_id=p.promotion_id AND other.person_id=p.person_id
     AND other.outcome='FULFILLED' AND other.kind IN ('RETURN_MATCH','NUMBER_ONE_CONTENDER') AND other.commitment_id<p.commitment_id) THEN 2 ELSE 0 END
 FROM assessed p WHERE (a.world_id,a.promotion_id,a.commitment_id)=(p.world_id,p.promotion_id,p.commitment_id)
  AND a.status='PROMISED' AND (p.outcome<>'PROMISED' OR a.had_opportunity<>p.available)
 RETURNING 'story:'||a.commitment_id AS request_id,a.promotion_id,a.person_id,a.status,
  a.reason AS assessment_reason,a.trust_delta,NULL::boolean AS public_title
)`;
