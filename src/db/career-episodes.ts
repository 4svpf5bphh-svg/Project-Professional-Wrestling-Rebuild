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
   SELECT sh.show_id,(sh.year-1)*52+sh.week-1 AS idx,coalesce(d.show_day,0) AS day
   FROM ppw_completed_shows sh JOIN ppw_week_resolution_seals seal USING(world_id,year,week)
   LEFT JOIN ppw_booking_drafts d ON d.world_id=sh.world_id AND d.draft_id=sh.show_id
   WHERE sh.world_id=$1 AND sh.promotion_id=$2
    AND ${weekDateRangeSql("sh","greatest(0,"+now+"-12)",now+"-1")}
   ORDER BY sh.year DESC,sh.week DESC,day DESC,sh.show_id DESC LIMIT 24
  ), requests AS MATERIALIZED (
   SELECT r.* FROM ppw_backstage_requests r WHERE r.world_id=$1 AND r.promotion_id=$2
    AND r.person_id=${person} AND (NOT r.handover_private OR r.status='PROMISED')
    AND r.created_week_index BETWEEN greatest(0,${now}-12) AND ${now}
   ORDER BY created_week_index DESC,request_id DESC LIMIT 2
  ), recent_matches AS (
   SELECT sh.idx AS week,2 AS seq,sh.day*1000+m.position AS pos,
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
    ORDER BY sh.idx DESC,sh.day DESC,m.show_id DESC,m.position DESC LIMIT 5
  ), episodes AS (
   SELECT * FROM recent_matches
   UNION ALL SELECT r.responded_week_index,2,0,'NO_MATCH',NULL,NULL,0
    FROM requests r WHERE r.kind='LOSS_STREAK' AND r.decision='TALK'
     AND r.responded_week_index=${now}-1 AND EXISTS(SELECT FROM shows sh WHERE sh.idx=r.responded_week_index)
     AND NOT EXISTS(SELECT FROM recent_matches m WHERE m.week=r.responded_week_index)
     AND NOT EXISTS(SELECT FROM shows sh JOIN ppw_completed_show_matches m ON m.world_id=$1 AND m.show_id=sh.show_id
      JOIN ppw_card_slots s ON s.world_id=m.world_id AND s.draft_id=m.show_id AND s.slot_id=m.match_id
      WHERE sh.idx=r.responded_week_index AND s.payload->'participants' @> jsonb_build_array(jsonb_build_object('personId',${person})))
   UNION ALL SELECT created_week_index,0,0,'REQUEST',kind,null,0 FROM requests
   UNION ALL SELECT responded_week_index,1,0,'ANSWER',decision,due_week_index,0 FROM requests WHERE decision IS NOT NULL
   UNION ALL SELECT settled_week_index,3,0,status,assessment_reason,null,trust_delta FROM requests
    WHERE settled_week_index<${now} AND status IN ('FULFILLED','BROKEN','EXCUSED')
   UNION ALL SELECT memory.occurred_week_index,3,0,memory.kind,title.name,null,0
    FROM ppw_backstage_memories memory JOIN ppw_championships title ON
     (title.world_id,title.promotion_id,title.championship_id)=(memory.world_id,memory.promotion_id,memory.source_id)
    WHERE memory.world_id=$1 AND memory.promotion_id=$2 AND memory.person_id=${person}
     AND memory.kind='TITLE_WON' AND memory.occurred_week_index BETWEEN greatest(0,${now}-12) AND ${now}-1
   UNION ALL SELECT event.idx,4,0,event.kind,title.name,event.due,event.delta
    FROM ppw_story_commitments a JOIN ppw_championships title USING(world_id,promotion_id,championship_id)
    CROSS JOIN LATERAL (VALUES(a.made,a.kind,a.due,0),(a.settled,a.kind||'_'||a.status,NULL,a.trust_delta)) event(idx,kind,due,delta)
    WHERE a.world_id=$1 AND a.promotion_id=$2 AND a.person_id=${person} AND a.made>=greatest(0,${now}-16)
     AND event.idx BETWEEN greatest(0,${now}-12) AND ${now}-1
   UNION ALL SELECT occurred_week_index,3,0,kind,null,null,0 FROM ppw_backstage_memories
    WHERE world_id=$1 AND promotion_id=$2 AND person_id=${person} AND kind='MEDICAL_ABSENCE'
    AND occurred_week_index BETWEEN greatest(0,${now}-12) AND ${now}-1
  )
  SELECT jsonb_agg(jsonb_strip_nulls(jsonb_build_object('week',week,'kind',kind,'detail',detail,
    'due',due,'delta',nullif(delta,0))) ORDER BY week,seq,pos,kind,detail)
  FROM (SELECT * FROM episodes WHERE week IS NOT NULL ORDER BY week DESC,seq DESC,pos DESC,kind DESC,detail DESC LIMIT 14) latest)`;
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
