import {weekDateRangeSql} from "./week-date-sql.js";

export const MEANINGFUL_BOOKING_WEEKS=4;

/** Window dimensions are caller-owned SQL expressions. Matches and angles
 * are read only from completed receipts. The source contract is part of the
 * evidence key, so one employer cannot borrow another employer's work. */
export function bookingEvidenceCtes(world:string,first:string,last:string,promotion?:string){
 return `booking_shows AS MATERIALIZED (
  SELECT sh.world_id,sh.promotion_id,sh.show_id,(sh.year-1)*52+sh.week-1 AS idx,
   draft.show_day,draft.booking_class
  FROM ppw_completed_shows sh
  JOIN ppw_show_resolutions r ON (r.world_id,r.show_id)=(sh.world_id,sh.show_id)
   AND r.appearance_person_ids IS NOT NULL
  LEFT JOIN ppw_booking_drafts draft ON (draft.world_id,draft.draft_id)=(sh.world_id,sh.show_id)
  WHERE sh.world_id=${world} AND ${weekDateRangeSql("sh",first,last)}
   ${promotion?`AND sh.promotion_id=${promotion}`:""}
   AND NOT EXISTS(SELECT FROM ppw_world_update_runs run WHERE
    (run.world_id,run.year,run.week)=(sh.world_id,sh.year,sh.week) AND run.state='ACTIVE')
 ), certified_roles AS (
  SELECT show.world_id,show.promotion_id,show.show_id,show.idx,match.match_id,
   row_number() OVER(PARTITION BY show.show_id ORDER BY match.position DESC) AS placement,
   match.crowd_response,fact.actual_minutes,fact.execution_quality,fact.rating_stars,fact.linked_programmes
  FROM booking_shows show JOIN ppw_completed_show_matches match USING(world_id,show_id)
  LEFT JOIN ppw_completed_match_report_facts fact USING(world_id,show_id,match_id)
 ), role_usage AS (
  SELECT m.promotion_id,m.idx,actor->>'personId' AS person_id,actor->>'contractId' AS contract_id,
   CASE WHEN m.actual_minutes IS NULL THEN .50
    WHEN m.actual_minutes<=5 AND coalesce(m.execution_quality,0)<60 THEN .24
    WHEN m.actual_minutes<=5 THEN .46
    WHEN m.crowd_response>=64 AND m.execution_quality>=58 THEN .78
    ELSE .57 END + CASE WHEN m.linked_programmes>0 THEN .12 ELSE 0 END AS value,
   (m.placement=1 AND m.actual_minutes>=6) AS headline,
   (m.placement<=2 AND m.actual_minutes>=6) AS featured
  FROM certified_roles m JOIN ppw_card_slots slot ON (slot.world_id,slot.draft_id,slot.slot_id)=(m.world_id,m.show_id,m.match_id)
  CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(slot.payload->'participants')='array'
   THEN slot.payload->'participants' ELSE '[]'::jsonb END) actor
  UNION ALL
  SELECT show.promotion_id,show.idx,actor->>'personId',actor->>'contractId',
   CASE WHEN angle.kind IN ('PROMO','INTERVIEW','CONFRONTATION','CHALLENGE','TURN','DEBUT','VIDEO_PACKAGE')
    AND coalesce((slot.payload->>'durationMinutes')::integer,5)>=3
    THEN CASE WHEN angle.crowd_response>=65 THEN .63 ELSE .44 END ELSE .12 END,false,false
  FROM booking_shows show
  JOIN ppw_completed_show_segments angle USING(world_id,show_id)
  JOIN ppw_card_slots slot ON (slot.world_id,slot.draft_id,slot.slot_id)=(angle.world_id,angle.show_id,angle.slot_id)
  CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(slot.payload->'participants')='array'
   THEN slot.payload->'participants' ELSE '[]'::jsonb END) actor
  WHERE angle.authored_outcome='HAPPENS'
 ), booking_units AS (
  SELECT promotion_id,person_id,contract_id,idx,least(1,sum(value)) AS value,
   bool_or(headline) AS headline,bool_or(featured) AS featured
  FROM role_usage GROUP BY promotion_id,person_id,contract_id,idx
 )`;
}

export function bookingUsageSql(contract:string,world:string,person:string){
 return `SELECT count(DISTINCT sh.idx)::integer AS opportunities,
  count(DISTINCT sh.idx) FILTER (WHERE stat.value>=.42)::integer AS meaningful,
  count(DISTINCT sh.idx) FILTER (WHERE stat.headline)::integer AS headlines,
  count(DISTINCT sh.idx) FILTER (WHERE stat.featured)::integer AS featured,
  coalesce(sum(stat.value/sh.show_count),0)::float8 AS value
 FROM (
  SELECT show.idx,count(*) OVER(PARTITION BY show.idx)::numeric AS show_count
  FROM booking_shows show WHERE show.promotion_id=${contract}.promotion_id
   AND show.idx BETWEEN ${contract}.start_week_index AND ${contract}.expires_week_index
   AND NOT EXISTS(SELECT FROM ppw_medical_absences absence WHERE absence.world_id=${world}
    AND absence.person_id=${person} AND absence.injured_week_index<show.idx AND absence.cleared_week_index>show.idx)
   AND NOT EXISTS(SELECT FROM ppw_backstage_requests rest WHERE rest.world_id=${world}
    AND rest.promotion_id=${contract}.promotion_id AND rest.person_id=${person} AND rest.decision='AGREE_REST'
    AND rest.status IN ('PROMISED','FULFILLED','BROKEN')
    AND show.idx BETWEEN rest.responded_week_index+1 AND rest.due_week_index)
 ) sh
 LEFT JOIN booking_units stat ON (stat.promotion_id,stat.person_id,stat.contract_id,stat.idx)=
  (${contract}.promotion_id,${person},${contract}.contract_id,sh.idx)`;
}
