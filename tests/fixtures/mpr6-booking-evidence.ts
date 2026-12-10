import {withWorldTransaction,type TransactionPool} from "../../src/db/transaction.js";

/** An offline diagnostic after certification. Keep evidence reads outside the
 * weekly meter. Order same-week bouts by the certified broadcast and slot. */
export function captureMpr6BookingEvidence(pool:TransactionPool,worldId:string,includeAnnual=false){
 return withWorldTransaction(pool,async tx=>{
  await tx.query("SET TRANSACTION READ ONLY",[]);
  const lineupRows=await tx.query<{year:number|null} & Record<string,unknown>>(`
   WITH bouts AS (
    SELECT s.promotion_id,s.show_id,s.year,(s.year-1)*52+s.week-1 AS wk,m.position,d.show_day,d.booking_class,
     card.payload->>'bookingDivision' AS division,
     card.payload->'participants' AS cast_json,
     CASE WHEN jsonb_typeof(card.payload->'sides')='array' THEN
      (SELECT jsonb_agg(team ORDER BY team) FROM (
       SELECT (SELECT jsonb_agg(p->>'personId' ORDER BY p->>'personId')
        FROM jsonb_array_elements(side->'participants') p) AS team
       FROM jsonb_array_elements(card.payload->'sides') side
      ) grouped)
     ELSE (SELECT jsonb_agg(jsonb_build_array(p->>'personId') ORDER BY p->>'personId')
      FROM jsonb_array_elements(card.payload->'participants') p) END AS lineup,
     f.rating_stars AS stars,jsonb_array_length(f.injuries_json) AS injuries,
     EXISTS(SELECT 1 FROM ppw_programme_resolved_activities a
      WHERE a.world_id=s.world_id AND a.promotion_id=s.promotion_id AND a.show_id=s.show_id
       AND a.slot_id=m.match_id AND a.kind='MATCH') AS linked,
     EXISTS(SELECT 1 FROM ppw_championship_contests c
      WHERE c.world_id=s.world_id AND c.show_id=s.show_id AND c.slot_id=m.match_id) AS title
    FROM ppw_completed_shows s JOIN ppw_completed_show_matches m USING(world_id,show_id)
    JOIN ppw_completed_match_report_facts f USING(world_id,show_id,match_id)
    JOIN ppw_booking_drafts d ON d.world_id=s.world_id AND d.draft_id=s.show_id
    JOIN ppw_card_slots card ON card.world_id=s.world_id AND card.draft_id=s.show_id AND card.slot_id=m.match_id
    WHERE s.world_id=$1
   ), history AS (
    SELECT *,count(*) OVER (PARTITION BY promotion_id,lineup ORDER BY wk,show_day,show_id,position
     ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING) AS prior,
     count(*) OVER (PARTITION BY promotion_id,lineup ORDER BY wk RANGE BETWEEN 8 PRECEDING AND 1 PRECEDING) AS recent
    FROM bouts
   ), exposure AS (
    SELECT promotion_id,p->>'personId' AS person,count(*)::int AS appearances
    FROM bouts CROSS JOIN LATERAL jsonb_array_elements(cast_json) p GROUP BY 1,2
   ), exposure_rank AS (
    SELECT *,row_number() OVER(PARTITION BY promotion_id ORDER BY appearances DESC,person) AS rank FROM exposure
   ), cast_totals AS (
    SELECT promotion_id,count(*)::int AS people,round(
     sum(appearances) FILTER(WHERE rank<=5)::numeric/nullif(sum(appearances),0),3) AS top5_share
    FROM exposure_rank GROUP BY 1
   )
   SELECT h.promotion_id,${includeAnnual?"h.year":"null::integer"} AS year,count(*)::int AS bouts,count(*) FILTER(WHERE prior>=3)::int AS prior_three,
    count(*) FILTER(WHERE recent>0 AND NOT (linked OR title))::int AS filler_repeat_8,
    count(*) FILTER(WHERE recent>0 AND (linked OR title))::int AS featured_repeat_8,
    count(*) FILTER(WHERE NOT linked)::int AS unlinked,count(*) FILTER(WHERE title)::int AS title_bouts,
    count(*) FILTER(WHERE division='WOMEN')::int AS women_bouts,
    count(*) FILTER(WHERE stars=5)::int AS five_stars,round(avg(stars),3) AS mean_stars,
    sum(h.injuries)::int AS injuries,
    round(avg(stars) FILTER(WHERE booking_class='REGULAR'),3) AS regular_stars,
    round(avg(stars) FILTER(WHERE booking_class='PREMIUM'),3) AS premium_stars,
    cast_totals.people,cast_totals.top5_share
   FROM history h JOIN cast_totals USING(promotion_id)
   GROUP BY h.promotion_id,cast_totals.people,cast_totals.top5_share
    ${includeAnnual?", GROUPING SETS ((),(h.year))":""}
   ORDER BY h.promotion_id,year NULLS FIRST`,[worldId]);
  const programmes=await tx.query(`
   SELECT p.promotion_id,count(*)::int AS starts,count(*) FILTER(WHERE p.status='COMPLETED')::int AS completed,
    count(*) FILTER(WHERE p.status='INACTIVE')::int AS retired,
    count(DISTINCT p.creative_intent->>'blueprintId')::int AS blueprints,
    coalesce(sum(p.segment_count),0)::int AS chapters,
    count(*) FILTER(WHERE f.resolved_week_index IS NOT NULL AND d.booking_class='PREMIUM')::int AS premium_payoffs
   FROM ppw_programmes p LEFT JOIN ppw_programme_finales f USING(world_id,promotion_id,programme_id)
   LEFT JOIN ppw_booking_drafts d ON d.world_id=f.world_id AND d.draft_id=f.show_id
   WHERE p.world_id=$1 AND p.ai_authored GROUP BY 1 ORDER BY 1`,[worldId]);
  const delivery=await tx.query(`
   SELECT s.promotion_id,s.year,e.programme_delivery->>'slotMinutes' AS slot_minutes,
    count(*)::int AS shows,round(avg((e.programme_delivery->>'targetMinutes')::numeric),1) AS target_minutes,
    round(avg((e.programme_delivery->>'deliveredMinutes')::numeric),1) AS delivered_minutes,
    count(*) FILTER(WHERE e.programme_delivery->>'status'='SHORT')::int AS short,
    count(*) FILTER(WHERE e.programme_delivery->>'status'='MARGINAL')::int AS marginal,
    count(*) FILTER(WHERE e.programme_delivery->>'status'='FULFILLED')::int AS fulfilled,
    count(*) FILTER(WHERE e.programme_delivery->>'status'='OVERRUN')::int AS overrun
   FROM ppw_show_economics e JOIN ppw_completed_shows s USING(world_id,show_id)
   JOIN ppw_booking_drafts d ON d.world_id=s.world_id AND d.draft_id=s.show_id
   WHERE s.world_id=$1 AND d.booking_origin='AI' AND e.programme_delivery->>'format'='TV'
   GROUP BY 1,2,3 ORDER BY 1,2,3`,[worldId]);
  const lineups=lineupRows.filter(row=>row.year===null).map(({year,...row})=>row);
  const annual=lineupRows.filter(row=>row.year!==null).map(({people,top5_share,...row})=>row);
  return {lineups,programmes,delivery,...(includeAnnual?{annual}:{})};
 });
}
