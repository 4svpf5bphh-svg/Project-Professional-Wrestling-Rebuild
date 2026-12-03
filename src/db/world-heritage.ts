
/** Canonical championship and event prestige, once per certified World week.
 * Sources: completed shows, true recorded title contests and immutable match
 * report facts. Nothing is inferred from booked-but-unplayed cards, future
 * brand importance, audience popularity or Groq commentary.
 */
import {reignPeopleSql} from "./interim-championships.js";
import type {SqlRows} from "./world-operations.js";
export async function settleWorldHeritage(tx:SqlRows,worldId:string,
 year:number,week:number):Promise<{applied:boolean}>{
 if(!worldId||worldId.length>200||!Number.isSafeInteger(year)||year<1||
  !Number.isSafeInteger(week)||week<1||week>52)
  throw new Error("Invalid certified heritage week");
 const index=(year-1)*52+week-1;
 const inserted=await tx.query<{world_id:string}>(`
  INSERT INTO ppw_heritage_week_settlements(world_id,year,week)
  VALUES($1,$2,$3) ON CONFLICT DO NOTHING RETURNING world_id
 `,[worldId,year,week]);
 if(!inserted.length)return {applied:false};
 // Title credit is capped per certified week, not one credit for every
 // contestant. The winning side and finish come from canonical settlement.
 // Protected finishes still count as bouts, never false transfers.
 await tx.query(`
  WITH certified AS (
   SELECT x.promotion_id,x.championship_id,
    SUM(0.45+
      CASE WHEN facts.rating_stars>=3.5 THEN 0.65 ELSE 0 END+
      CASE WHEN x.title_changed THEN 0.4 ELSE 0 END+
      CASE WHEN x.unification_defences IS NOT NULL AND facts.rating_stars>=3.5 THEN
       least(0.80,0.25*x.unification_defences+
        CASE WHEN facts.programme_signal='HOT_PROGRAMME' THEN 0.35 ELSE 0 END)
       ELSE 0 END+
      CASE WHEN bout.position=(SELECT max(other.position)
        FROM ppw_completed_show_matches other
        WHERE other.world_id=bout.world_id AND other.show_id=bout.show_id)
        THEN 0.25 ELSE 0 END)::numeric AS merit
   FROM ppw_completed_shows done
   JOIN ppw_championship_contests x ON x.world_id=done.world_id
    AND x.show_id=done.show_id
   JOIN ppw_completed_show_matches bout ON bout.world_id=x.world_id
    AND bout.show_id=x.show_id AND bout.match_id=x.slot_id
   LEFT JOIN ppw_completed_match_report_facts facts ON facts.world_id=x.world_id
    AND facts.show_id=x.show_id AND facts.match_id=x.slot_id
   WHERE done.world_id=$1 AND done.year=$2 AND done.week=$3
   GROUP BY x.promotion_id,x.championship_id
  ), merits AS (
   SELECT c.world_id,c.promotion_id,c.championship_id,
    CASE WHEN activity.merit IS NOT NULL THEN
      least(2.2,activity.merit)::double precision
     WHEN c.last_contest_week_index IS NOT NULL
      AND NOT exempt.active AND $4-c.last_contest_week_index-c.defence_exempt_weeks>8 THEN -0.18::double precision
     ELSE 0::double precision END AS delta,
    (activity.merit IS NOT NULL) AS competed,
    CASE WHEN activity.merit IS NOT NULL THEN 0
     WHEN exempt.active AND c.last_contest_week_index IS NOT NULL THEN c.defence_exempt_weeks+1
     ELSE c.defence_exempt_weeks END AS exempt_weeks
   FROM ppw_championships c
   LEFT JOIN certified activity ON activity.promotion_id=c.promotion_id
    AND activity.championship_id=c.championship_id
   LEFT JOIN ppw_championship_reigns r ON (r.world_id,r.promotion_id,r.championship_id,r.reign_id)=
    (c.world_id,c.promotion_id,c.championship_id,c.current_reign_id)
   CROSS JOIN LATERAL (SELECT c.current_reign_id IS NOT NULL AND (
    EXISTS(SELECT FROM ppw_playtest_dark_weeks off WHERE
     (off.world_id,off.promotion_id,off.year,off.week)=(c.world_id,c.promotion_id,$2,$3))
    OR EXISTS(SELECT FROM ppw_medical_absences med WHERE med.world_id=c.world_id
     AND med.person_id=ANY(${reignPeopleSql("r")}) AND med.injured_week_index<$4 AND med.cleared_week_index>$4)
   ) AS active) exempt
   WHERE c.world_id=$1 AND c.status='ACTIVE'
  )
  UPDATE ppw_championships c SET
   prestige=round(greatest(0::numeric,least(100::numeric,
    (c.prestige+m.delta)::numeric)),2)::double precision,
   last_prestige_change=m.delta,defence_exempt_weeks=m.exempt_weeks,
   last_contest_week_index=CASE WHEN m.competed THEN $4
    ELSE c.last_contest_week_index END
  FROM merits m WHERE c.world_id=m.world_id AND c.promotion_id=m.promotion_id
   AND c.championship_id=m.championship_id AND
    (m.delta<>0 OR c.last_prestige_change<>0 OR m.competed OR c.defence_exempt_weeks<>m.exempt_weeks)
 `,[worldId,year,week,index]);
 // Event heritage counts an edition ONLY when the linked show was truly
 // completed. A skipped scheduled edition cools the brand slightly.
 await tx.query(`
  WITH supershow_prestige AS (
   UPDATE ppw_shared_supershows j SET
    prestige=least(100,coalesce((
     SELECT old.prestige FROM ppw_shared_supershows old WHERE old.world_id=j.world_id
      AND old.status='CERTIFIED' AND old.year<j.year ORDER BY old.year DESC LIMIT 1
    ),0)+CASE WHEN c.crowd_response>=85 AND EXISTS(
     SELECT 1 FROM ppw_completed_match_report_facts fact
     WHERE fact.world_id=c.world_id AND fact.show_id=c.show_id AND fact.rating_stars>=4
    ) THEN 2.4 WHEN c.crowd_response>=70 THEN 1.3 ELSE 0.45 END)
   FROM ppw_completed_shows c WHERE j.world_id=$1 AND j.year=$2 AND j.week=$3
    AND j.status='CERTIFIED' AND c.world_id=j.world_id AND c.show_id=j.show_id
  ), editions AS (
   SELECT d.promotion_id,d.show_series_id,
    count(DISTINCT done.show_id)::integer AS appearances,
    max(done.crowd_response)::double precision AS crowd,
    max(facts.rating_stars)::double precision AS best_bout
   FROM ppw_completed_shows done
   JOIN ppw_booking_drafts d ON d.world_id=done.world_id
    AND d.draft_id=done.show_id AND d.promotion_id=done.promotion_id
   LEFT JOIN ppw_completed_show_matches bout ON bout.world_id=done.world_id
    AND bout.show_id=done.show_id
   LEFT JOIN ppw_completed_match_report_facts facts ON facts.world_id=bout.world_id
    AND facts.show_id=bout.show_id AND facts.match_id=bout.match_id
   WHERE done.world_id=$1 AND done.year=$2 AND done.week=$3
    AND d.show_series_id IS NOT NULL
   GROUP BY d.promotion_id,d.show_series_id
  ), movements AS (
   SELECT s.world_id,s.promotion_id,s.series_id,
    coalesce(e.appearances,0) AS appearances,
    CASE WHEN e.appearances>0 THEN
     CASE WHEN e.crowd>=85 AND e.best_bout>=4 THEN 2.4
          WHEN e.crowd>=70 THEN 1.3 ELSE 0.45 END
     WHEN $4>=s.anchor_week AND ($4-s.anchor_week)%s.cadence_weeks=0
      THEN CASE WHEN s.event_type='MAJOR' THEN -0.75 ELSE -0.2 END
     ELSE 0 END::double precision AS delta
   FROM ppw_show_series s LEFT JOIN editions e
    ON e.promotion_id=s.promotion_id AND e.show_series_id=s.series_id
   WHERE s.world_id=$1 AND s.active
  )
  UPDATE ppw_show_series s SET
   earned_prestige=round(greatest(0::numeric,
    least(100::numeric,(s.earned_prestige+m.delta)::numeric)),2)::double precision,
   celebrated_editions=s.celebrated_editions+m.appearances,
   last_celebrated_week_index=CASE WHEN m.appearances>0 THEN $4
    ELSE s.last_celebrated_week_index END,
   last_prestige_change=m.delta
  FROM movements m WHERE s.world_id=m.world_id AND
   s.promotion_id=m.promotion_id AND s.series_id=m.series_id
 `,[worldId,year,week,index]);
 return {applied:true};
}
