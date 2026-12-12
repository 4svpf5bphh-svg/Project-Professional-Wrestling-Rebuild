import {withSqlClient} from "../../src/db/postgres.js";
import type {TransactionPool} from "../../src/db/transaction.js";

export async function captureMpr8Year(pool:TransactionPool,worldId:string,year:number){
 return withSqlClient(pool,async tx=>{
  const promotions=await tx.query(`
   WITH recent AS MATERIALIZED (
    SELECT d.draft_id,d.promotion_id,d.market_id,d.booking_class,d.year,d.week,
     eo.attendance,eo.gate_revenue,eo.travel_cost,eo.production_cost,eo.appearance_fees,
     eo.net_result,eo.total_cost,eo.audience_format,eo.tv_household_rating,eo.ppv_buys,
     coalesce(to_jsonb(d)->>'production_level','STANDARD') AS production_level
    FROM ppw_booking_drafts d JOIN ppw_completed_shows sh ON (sh.world_id,sh.show_id)=(d.world_id,d.draft_id)
    JOIN ppw_show_economics eo ON (eo.world_id,eo.show_id)=(sh.world_id,sh.show_id)
    WHERE d.world_id=$1 AND d.year=$2
   ), routes AS (
    SELECT r.promotion_id,r.booking_class,(r.market_id=p.home_market_id) AS home,
     count(*)::integer AS events,count(*) FILTER(WHERE r.net_result<0)::integer AS losses,
     count(DISTINCT r.market_id)::integer AS markets,sum(r.attendance)::integer AS attendance,
     sum(r.gate_revenue)::float8 AS gate,sum(r.travel_cost)::float8 AS travel,
     sum(r.production_cost)::float8 AS production,sum(r.appearance_fees)::float8 AS appearance_fees,
     sum(r.net_result)::float8 AS net,round(avg(r.tv_household_rating),2)::float8 AS average_tv,
     sum(r.ppv_buys)::float8 AS buys
    FROM recent r JOIN ppw_promotions p ON p.world_id=$1 AND p.promotion_id=r.promotion_id
    GROUP BY r.promotion_id,r.booking_class,home
   ), roles AS (
    SELECT c.promotion_id,c.role_expectation AS role,c.family,count(*)::integer AS contracts,
     coalesce(sum(c.remaining_dates),0)::integer AS dates,
     coalesce(sum(c.weekly_guarantee),0)::float8 AS guarantee,
     round(avg(c.appearance_fee),1)::float8 AS average_fee,
     round(avg(p.morale)::numeric,1)::float8 AS morale,round(avg(p.fatigue)::numeric,1)::float8 AS fatigue
    FROM ppw_contracts c JOIN ppw_people p USING(world_id,person_id)
    WHERE c.world_id=$1 AND c.status='SIGNED' AND c.start_week_index<=$2*52 AND c.expires_week_index>=$2*52
    GROUP BY c.promotion_id,c.role_expectation,c.family
   ), completed_slots AS (
    SELECT d.promotion_id,d.draft_id,m.match_id,m.actual_finish,
     row_number() OVER(PARTITION BY m.show_id ORDER BY m.position DESC) AS billing,
     s.payload->'participants' AS participants,f.actual_minutes,f.execution_quality,m.crowd_response
    FROM recent d JOIN ppw_completed_show_matches m ON m.world_id=$1 AND m.show_id=d.draft_id
    JOIN ppw_card_slots s ON (s.world_id,s.draft_id,s.slot_id)=(m.world_id,m.show_id,m.match_id)
    JOIN ppw_completed_match_report_facts f ON (f.world_id,f.show_id,f.match_id)=(m.world_id,m.show_id,m.match_id)
   ), role_usage AS (
    SELECT s.promotion_id,c.role_expectation AS role,count(*)::int AS appearances,
     count(*) FILTER (WHERE s.actual_minutes>=6 AND s.execution_quality>=58 AND s.crowd_response>=64)::int AS substantive,
     count(*) FILTER (WHERE s.billing=1)::int AS headline_appearances,
     count(DISTINCT actor->>'personId')::int AS wrestlers
    FROM completed_slots s CROSS JOIN LATERAL jsonb_array_elements(s.participants) actor
    JOIN ppw_contracts c ON c.world_id=$1 AND c.contract_id=actor->>'contractId'
     AND c.promotion_id=s.promotion_id GROUP BY 1,2
   ), offers AS (
    SELECT promotion_id,terms->>'roleExpectation' AS role,terms->>'family' AS family,
     count(*)::int AS offered,count(*) FILTER(WHERE status='ACCEPTED')::int AS accepted,
     count(*) FILTER(WHERE source_contract_id IS NOT NULL)::int AS for_incumbents
    FROM ppw_contract_offers WHERE world_id=$1 AND ai_bid
     AND submitted_week_index BETWEEN ($2-1)*52 AND $2*52-1 GROUP BY 1,2,3
   ), market_growth AS (
    SELECT m.promotion_id,m.market_id,m.awareness,m.live_strength,m.loyalty,m.market_id=p.home_market_id AS home,
     (SELECT count(*)::int FROM recent r WHERE r.promotion_id=m.promotion_id AND r.market_id=m.market_id) AS served
    FROM ppw_promotion_market_states m JOIN ppw_promotions p USING(world_id,promotion_id)
    WHERE m.world_id=$1
   ), contribution AS (
    SELECT s.promotion_id,actor->>'personId' AS person,
     count(*) FILTER (WHERE s.actual_minutes>=6 AND s.execution_quality>=58 AND s.crowd_response>=64)::integer AS substantive,
     count(*) FILTER (WHERE s.billing=1 AND s.actual_minutes>=6)::integer AS headlines
    FROM completed_slots s CROSS JOIN LATERAL jsonb_array_elements(s.participants) actor GROUP BY 1,2
   ), production AS (
    SELECT promotion_id,production_level,count(*)::integer AS shows,sum(production_cost)::float8 AS spend
    FROM recent GROUP BY 1,2
   )
   SELECT p.promotion_id,p.tier,p.financial_distress,p.cash::float8,p.media_reach,
    (SELECT jsonb_agg(to_jsonb(r) - 'promotion_id' ORDER BY r.booking_class,r.home) FROM routes r
     WHERE r.promotion_id=p.promotion_id) AS routes,
    (SELECT jsonb_agg(to_jsonb(contract_mix) - 'promotion_id' ORDER BY contract_mix.role,contract_mix.family) FROM roles contract_mix
     WHERE contract_mix.promotion_id=p.promotion_id) AS roles,
    (SELECT jsonb_agg(to_jsonb(level) - 'promotion_id' ORDER BY level.production_level) FROM production level
     WHERE level.promotion_id=p.promotion_id) AS production,
    (SELECT jsonb_agg(to_jsonb(usage) - 'promotion_id' ORDER BY usage.role) FROM role_usage usage
     WHERE usage.promotion_id=p.promotion_id) AS role_usage,
    (SELECT jsonb_agg(to_jsonb(o) - 'promotion_id' ORDER BY o.role,o.family) FROM offers o
     WHERE o.promotion_id=p.promotion_id) AS ai_offers,
    (SELECT jsonb_agg(to_jsonb(m) - 'promotion_id' ORDER BY m.market_id) FROM market_growth m
     WHERE m.promotion_id=p.promotion_id) AS markets,
    (SELECT jsonb_build_object('wrestlers',count(*),'substantive',sum(substantive),'headliners',count(*) FILTER(WHERE headlines>=2))
     FROM contribution cast_member WHERE cast_member.promotion_id=p.promotion_id) AS contribution
   FROM ppw_promotions p WHERE p.world_id=$1 ORDER BY p.promotion_id`,[worldId,year]);
  const [storage]=await tx.query(`
   SELECT pg_database_size(current_database())::float8 AS database_bytes,
    sum(pg_table_size(relid))::float8 AS ppw_tables_bytes,
    sum(pg_indexes_size(relid))::float8 AS ppw_indexes_bytes
   FROM pg_stat_user_tables WHERE relname LIKE 'ppw_%'`,[]);
  return {year,promotions,storage};
 });
}

// One post-publication read outside measured locks. Keep the final receipt even
// when a tender crossed an annual boundary or has not reached its deadline.
export async function captureIndustryReceipts(pool:TransactionPool,worldId:string,weeks:number){
 return withSqlClient(pool,async tx=>{
  const offers=await tx.query(`
   SELECT o.offer_id,o.person_id,o.submitted_week_index,o.promotion_id,o.status,o.rejection_reason,
    o.terms,o.source_contract_id IS NOT NULL AS incumbent,o.final_week_index,o.final_terms_revised,
    o.ai_bundle_id,EXISTS(SELECT FROM ppw_contract_offers other WHERE other.world_id=o.world_id
     AND other.person_id=o.person_id AND other.promotion_id<>o.promotion_id AND other.status='ACCEPTED'
     AND coalesce(other.final_week_index,other.submitted_week_index)=coalesce(o.final_week_index,o.submitted_week_index)
    ) AS concurrent_award
   FROM ppw_contract_offers o WHERE o.world_id=$1 AND o.ai_bid AND o.submitted_week_index<$2
   ORDER BY o.submitted_week_index,o.promotion_id,o.offer_id`,[worldId,weeks]);
  const road=await tx.query(`
   SELECT e.promotion_id,e.year,e.week,d.market_id,v.capacity,d.ticket_strategy,
    coalesce(d.production_level,'STANDARD') AS production,e.attendance,e.expected_demand,
    e.gate_revenue::float8 AS gate,e.net_result::float8 AS net,e.travel_cost::float8 AS travel
   FROM ppw_show_economics e JOIN ppw_booking_drafts d ON (d.world_id,d.draft_id)=(e.world_id,e.show_id)
   JOIN ppw_promotions p ON (p.world_id,p.promotion_id)=(e.world_id,e.promotion_id)
   JOIN ppw_venues v ON (v.world_id,v.venue_id)=(d.world_id,d.venue_id)
   WHERE e.world_id=$1 AND d.booking_class='REGULAR' AND d.market_id<>p.home_market_id
   ORDER BY e.year,e.week,e.promotion_id`,[worldId]);
  return {offers,road};
 });
}
