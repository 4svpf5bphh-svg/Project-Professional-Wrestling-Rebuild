import {publishedShowSql} from "./published-show-sql.js";
import {sharedShowShareSql} from "./shared-show-finance.js";

export interface WeeklyRecapShow {
 showId:string;name:string;crowd:number;attendance:number|null;gate:number|null;net:number|null;
 joint:boolean;premium:boolean;format:"TV"|"PPV"|null;rating:number|null;
 viewers:number|null;buys:number|null;opponents:number|null;ratingChange:number|null;
 match:{id:string;stars:number;crowd:number;names:string[]}|null;
 agent:{name:string;insight:string}|null;
}
export interface WeeklyRecap {
 year:number;week:number;shows:WeeklyRecapShow[];
}

/** A single published week from the existing Home query. Joint show income
 * is scoped to the viewer's signed share, and the road agent stays private. */
export const weeklyRecapSql=`
 SELECT jsonb_build_object('year',edition.year,'week',edition.week,'shows',
  COALESCE((SELECT jsonb_agg(event.card ORDER BY event.day NULLS LAST,event.id)
   FROM (
    SELECT done.show_id AS id,draft.show_day AS day,jsonb_build_object(
     'showId',done.show_id,'name',COALESCE(draft.show_name,
      CASE WHEN draft.booking_class='PREMIUM' THEN 'Premium event' ELSE 'Weekly show' END),
     'crowd',done.crowd_response,
     'attendance',economics.attendance,
     'gate',CASE WHEN joint.show_id IS NULL THEN economics.gate_revenue
      ELSE (share.payload->>'gateRevenue')::bigint END,
     'net',CASE WHEN joint.show_id IS NULL THEN economics.net_result
      ELSE (share.payload->>'eventNet')::bigint END,
     'joint',joint.show_id IS NOT NULL,'premium',draft.booking_class='PREMIUM',
     'format',economics.audience_format,'rating',economics.tv_household_rating,
     'viewers',economics.estimated_viewers,'buys',economics.ppv_buys,
     'opponents',economics.ratings_war_opponents,'ratingChange',
      economics.tv_household_rating-economics.ratings_war_base_rating,
     'match',CASE WHEN best.match_id IS NOT NULL THEN jsonb_build_object(
      'id',best.match_id,'stars',best.stars,'crowd',best.crowd,'names',cast_names.names) END,
     'agent',CASE WHEN report.show_id IS NOT NULL THEN jsonb_build_object(
      'name',report.reporter_name,'insight',left(report.analysis_json->>'recommendation',300)) END
    ) AS card
    FROM ppw_completed_shows done
    JOIN ppw_booking_drafts draft ON draft.world_id=done.world_id AND draft.draft_id=done.show_id
    LEFT JOIN ppw_shared_supershows joint ON joint.world_id=done.world_id
     AND joint.show_id=done.show_id AND joint.status='CERTIFIED'
    ${sharedShowShareSql("done","joint","owned.promotion_id")}
    LEFT JOIN ppw_show_economics economics ON economics.world_id=done.world_id
     AND economics.promotion_id=done.promotion_id AND economics.show_id=done.show_id
    LEFT JOIN ppw_staff_show_reports report ON report.world_id=done.world_id
     AND report.show_id=done.show_id AND report.promotion_id=owned.promotion_id
    LEFT JOIN LATERAL (
     SELECT match.match_id,match.crowd_response AS crowd,facts.rating_stars AS stars,
      evidence.evidence_json->'booking' AS booking
     FROM ppw_completed_show_matches match
     JOIN ppw_completed_match_report_facts facts USING(world_id,show_id,match_id)
     JOIN ppw_completed_match_evidence evidence USING(world_id,show_id,match_id)
     WHERE match.world_id=done.world_id AND match.show_id=done.show_id
     ORDER BY facts.rating_stars DESC,match.crowd_response DESC,match.position LIMIT 1
    ) best ON TRUE
    LEFT JOIN LATERAL (
     SELECT array_agg(left(p.name,100) ORDER BY cast_members.ordinality) AS names
     FROM (
      SELECT member.id,member.ordinality
      FROM jsonb_array_elements_text(COALESCE(best.booking->'participants','[]')) WITH ORDINALITY member(id,ordinality)
      UNION ALL
      SELECT member.id,side.ordinality*32+member.ordinality
      FROM jsonb_array_elements(COALESCE(best.booking->'sides','[]')) WITH ORDINALITY side(data,ordinality)
      CROSS JOIN LATERAL jsonb_array_elements_text(side.data->'participants') WITH ORDINALITY member(id,ordinality)
      ORDER BY ordinality LIMIT 4
     ) cast_members
     JOIN ppw_people p ON p.world_id=done.world_id AND p.person_id=cast_members.id
    ) cast_names ON TRUE
    WHERE done.world_id=w.world_id AND (done.year,done.week)=(edition.year,edition.week)
     AND (done.promotion_id=owned.promotion_id OR joint.promotion_b=owned.promotion_id)
    ORDER BY draft.show_day NULLS LAST,done.show_id LIMIT 4
   ) event),'[]'::jsonb)
 ) AS recap
 FROM ppw_world_news_weeks edition
 WHERE edition.world_id=w.world_id AND (edition.year,edition.week)=
  (CASE WHEN w.week=1 THEN w.year-1 ELSE w.year END,
   CASE WHEN w.week=1 THEN 52 ELSE w.week-1 END)
 AND ${publishedShowSql("edition","w")}
`;
