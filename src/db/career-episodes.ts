import {weekDateRangeSql} from "./week-date-sql.js";
import type {CareerEpisode,WorkingChange} from "../domain/career-episodes.js";
export type {CareerEpisode,WorkingChange};

// Canonical sides carry the side ID. The flat contract list generally
// does not. Earlier two-person cards used A/B in participant order.
export function matchCastSql(alias:string){
 return `SELECT member->>'personId' AS person,unit->>'sideId' AS side
  FROM jsonb_array_elements(${alias}.payload->'sides') unit
  CROSS JOIN LATERAL jsonb_array_elements(unit->'participants') member
  UNION ALL
  SELECT member->>'personId',coalesce(member->>'side',CASE ord WHEN 1 THEN 'A' ELSE 'B' END)
  FROM jsonb_array_elements(${alias}.payload->'participants') WITH ORDINALITY legacy(member,ord)
  WHERE ${alias}.payload->'sides' IS NULL AND (member ? 'side' OR jsonb_array_length(${alias}.payload->'participants')=2)`;
}

// Only embed in a single authorised contact or dossier. Bound the input
// shows before expanding results. A saved card is never evidence of work.
export function careerEpisodesSql(person:string,now:string){
 return `(WITH shows AS MATERIALIZED (
   SELECT sh.show_id,(sh.year-1)*52+sh.week-1 AS idx
   FROM ppw_completed_shows sh JOIN ppw_week_resolution_seals seal USING(world_id,year,week)
   WHERE sh.world_id=$1 AND sh.promotion_id=$2
    AND ${weekDateRangeSql("sh","greatest(0,"+now+"-12)",now+"-1")}
   ORDER BY sh.year DESC,sh.week DESC,sh.show_id DESC LIMIT 24
  ), requests AS MATERIALIZED (
   SELECT r.* FROM ppw_backstage_requests r WHERE r.world_id=$1 AND r.promotion_id=$2
    AND r.person_id=${person} AND r.created_week_index BETWEEN greatest(0,${now}-12) AND ${now}
   ORDER BY created_week_index DESC,request_id DESC LIMIT 2
  ), episodes AS (
   (SELECT sh.idx AS week,2 AS seq,m.position AS pos,
     CASE WHEN m.actual_winner_side IS NULL THEN 'NO_WINNER'
      WHEN own.side=m.actual_winner_side THEN 'WIN' ELSE 'LOSS' END AS kind,
     (SELECT string_agg(p.name,' & ' ORDER BY p.name) FROM (${matchCastSql('s')}) a
      JOIN ppw_people p ON p.world_id=$1 AND p.person_id=a.person
      WHERE a.side<>own.side AND jsonb_array_length(s.payload->'participants')<=4) AS detail,
     null::integer AS due,0 AS delta
    FROM shows sh JOIN ppw_completed_show_matches m ON m.world_id=$1 AND m.show_id=sh.show_id
    JOIN ppw_card_slots s ON s.world_id=m.world_id AND s.draft_id=m.show_id AND s.slot_id=m.match_id
    CROSS JOIN LATERAL (${matchCastSql('s')}) own
    WHERE own.person=${person} AND own.side IS NOT NULL
    ORDER BY sh.idx DESC,m.show_id DESC,m.position DESC LIMIT 5)
   UNION ALL SELECT created_week_index,0,0,'REQUEST',kind,null,0 FROM requests
   UNION ALL SELECT responded_week_index,1,0,'ANSWER',decision,due_week_index,0 FROM requests WHERE decision IS NOT NULL
   UNION ALL SELECT settled_week_index,3,0,status,assessment_reason,null,trust_delta FROM requests
    WHERE settled_week_index<${now} AND status IN ('FULFILLED','BROKEN','EXCUSED')
   UNION ALL SELECT occurred_week_index,3,0,kind,null,null,0 FROM ppw_backstage_memories
    WHERE world_id=$1 AND promotion_id=$2 AND person_id=${person} AND kind='MEDICAL_ABSENCE'
    AND occurred_week_index BETWEEN greatest(0,${now}-12) AND ${now}-1
  )
  SELECT jsonb_agg(jsonb_strip_nulls(jsonb_build_object('week',week,'kind',kind,'detail',detail,
    'due',due,'delta',nullif(delta,0))) ORDER BY week,seq,pos,kind,detail)
  FROM episodes WHERE week IS NOT NULL)`;
}

// Pair IDs are canonical. Never explain a change using another company's show.
export function workingChangeSql(promotion:string,now:string){
 return `(SELECT jsonb_build_object('week',ch.week_index,'delta',ch.trust_delta,'shows',ch.verified_shows,
   'strain',ch.change_type='STRAIN','team',EXISTS(SELECT 1 FROM ppw_tag_working_pair_appearances a
    WHERE a.world_id=ch.world_id AND a.person_a_id=ch.person_a_id AND a.person_b_id=ch.person_b_id
     AND a.show_id=ch.show_id AND a.match_id=ch.match_id))
  FROM ppw_wrestler_relationship_changes ch JOIN ppw_completed_shows sh
   ON sh.world_id=ch.world_id AND sh.show_id=ch.show_id AND sh.promotion_id=${promotion}
  WHERE ch.world_id=r.world_id AND ch.person_a_id=r.person_a_id AND ch.person_b_id=r.person_b_id
   AND ch.week_index BETWEEN greatest(0,${now}-26) AND ${now}-1
  ORDER BY ch.week_index DESC,ch.show_id DESC LIMIT 1)`;
}
