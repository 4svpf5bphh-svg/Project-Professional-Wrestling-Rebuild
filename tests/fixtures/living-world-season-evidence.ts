import type {OriginalGenesisSource} from "../../src/domain/original-genesis-projection.js";
import {type TransactionPool,withWorldTransaction} from "../../src/db/transaction.js";
import {qualifyingInjurySql} from "../../src/db/interim-championships.js";

export function captureFoundationsInputs(fixture:OriginalGenesisSource){
 return {
  seed:fixture.world.seed,ruleset:fixture.ruleset,people:fixture.people.length,
  companies:fixture.promotions.map(promotion=>{
   const contracts=fixture.contracts.filter(deal=>deal.promotionId===promotion.id);
   return {id:promotion.id,tier:promotion.tier,cash:promotion.cash,debt:promotion.debt,
    homeMarket:promotion.homeMarketId,reach:promotion.mediaReach,cadence:promotion.eventCadenceWeeks,
    weeklyMedia:promotion.weeklyMediaIncome,weeklySponsor:promotion.weeklySponsorIncome,
    fixedOverhead:promotion.weeklyFixedOverhead,roster:contracts.length,
    exclusive:contracts.filter(deal=>deal.family==="EXCLUSIVE").length,
    weeklyGuarantees:contracts.reduce((sum,deal)=>sum+deal.weeklyGuarantee,0),
    expiryWeeks:[...new Set(contracts.map(deal=>deal.endDate.week))].sort((a,b)=>a-b)};
  }),
  venues:[...new Set(fixture.venues.map(venue=>venue.capacity))].sort((a,b)=>a-b),
 };
}

/** Year-one aggregates from the certified simulator and ledger. This is called
 * only after publication and does not enter the weekly publication meter.
 */
export async function captureFoundationsSeason(pool:TransactionPool,world:string,fixture:OriginalGenesisSource){
 return withWorldTransaction(pool,async tx=>{
  await tx.query("SET TRANSACTION READ ONLY",[]);
  const finance=await tx.query<{
   promotion_id:string;cash:string;ledger_net:string;unreconciled_events:number;
  }>(`
   WITH events AS (
    SELECT promotion_id,count(*)::integer AS shows,
     sum(gate_revenue) AS gate,sum(ppv_revenue) AS ppv,sum(venue_cost) AS venues,
     sum(production_cost) AS production,sum(travel_cost) AS travel,
     sum(appearance_fees) AS event_appearance,sum(net_result) AS event_net,
     sum(coalesce((to_jsonb(e)->>'merchandise_gross')::bigint,0)) AS event_merchandise_gross,
     sum(coalesce((to_jsonb(e)->>'merchandise_cost')::bigint,0)) AS event_merchandise_cost,
     count(*) FILTER(WHERE net_result<>gate_revenue+coalesce(ppv_revenue,0)
      +coalesce((to_jsonb(e)->>'merchandise_gross')::bigint,0)-total_cost
      OR total_cost<>venue_cost+production_cost+travel_cost+appearance_fees
       +coalesce((to_jsonb(e)->>'merchandise_cost')::bigint,0))::integer AS unreconciled_events
    FROM ppw_show_economics e WHERE world_id=$1 AND year=1 GROUP BY promotion_id
   ), cash_ledger AS (
    SELECT payload->>'promotionId' AS promotion_id,
     sum((payload->>'mediaIncome')::bigint) AS media,
     sum((payload->>'sponsorIncome')::bigint) AS sponsor,
     sum((payload->>'fixedOverhead')::bigint) AS overhead,sum((payload->>'staffCost')::bigint) AS staff,
     coalesce(sum((payload->>'net')::bigint) FILTER(WHERE event_type='PROMOTION_RECURRING_FINANCES'),0) AS recurring_net,
     sum((payload->>'incrementalCash')::bigint) FILTER(WHERE event_type='SHOW_EVENT_ECONOMICS') AS event_cash,
     sum((payload->>'merchandiseGross')::bigint) FILTER(WHERE event_type='PROMOTION_RECURRING_FINANCES') AS remote_merchandise_gross,
     sum((payload->>'merchandiseCost')::bigint) FILTER(WHERE event_type='PROMOTION_RECURRING_FINANCES') AS remote_merchandise_cost,
     coalesce(sum((payload->>'amount')::bigint) FILTER(WHERE event_type='CONTRACT_GUARANTEE_PAID'),0) AS guarantees,
     coalesce(sum((payload->>'amount')::bigint) FILTER(WHERE event_type='CONTRACT_APPEARANCE_FEES'),0) AS appearance,
     coalesce(sum((payload->>'amount')::bigint) FILTER(WHERE event_type='COMMERCIAL_PERFORMANCE_BONUS'),0) AS bonus,
     coalesce(sum((payload->>'amount')::bigint) FILTER(WHERE event_type='DISCIPLINARY_FINE'),0) AS discipline_income,
     sum(coalesce(CASE event_type
      WHEN 'CONTRACT_SIGNED' THEN (payload->>'signingBonus')::bigint
      WHEN 'CONTRACT_EXTRA_DATES_ACCEPTED' THEN (payload->>'additionalPayment')::bigint
      WHEN 'CONTRACT_TERMINATED_DURING_RESTRUCTURING' THEN (payload->>'settlement')::bigint
      WHEN 'STAFF_BUYOUT' THEN (payload->>'amount')::bigint
      WHEN 'DOJO_STIPEND_PAID' THEN (payload->>'amount')::bigint END,0)) AS one_off_cost
    FROM ppw_ledger_events WHERE world_id=$1 AND year=1 AND payload ? 'promotionId' GROUP BY 1
   )
   SELECT p.promotion_id,p.tier,p.lifecycle,p.financial_distress,p.cash,p.debt,
    e.shows,e.gate,e.ppv,e.venues,e.production,e.travel,e.event_appearance,e.event_net,
    e.event_merchandise_gross,e.event_merchandise_cost,
    coalesce(e.unreconciled_events,0) AS unreconciled_events,
    l.media,l.sponsor,l.overhead,l.staff,l.guarantees,l.appearance,l.bonus,l.discipline_income,l.one_off_cost,
    l.remote_merchandise_gross,l.remote_merchandise_cost,
    coalesce(l.event_cash,0)+coalesce(
     l.recurring_net-l.guarantees-l.appearance+l.bonus+l.discipline_income-l.one_off_cost,0) AS ledger_net
   FROM ppw_promotions p LEFT JOIN events e USING(promotion_id)
   LEFT JOIN cash_ledger l USING(promotion_id)
   WHERE p.world_id=$1 ORDER BY p.promotion_id`,[world]);
  const venues=await tx.query(`
   SELECT e.promotion_id,d.booking_class,d.ticket_strategy,v.capacity,count(*)::integer AS shows,
    round(avg(e.attendance))::integer AS mean_attendance,round(avg(e.expected_demand))::integer AS mean_demand,
    round(avg(e.attendance::numeric/nullif(v.capacity,0)),3) AS mean_occupancy,
    round(sum(e.gate_revenue)/nullif(sum(e.attendance),0),2) AS gate_per_attendee,
    round(avg(e.tv_household_rating)::numeric,2) AS mean_tv_rating,sum(e.estimated_viewers) AS tv_viewers,
    sum(e.ppv_buys) AS ppv_buys
   FROM ppw_show_economics e JOIN ppw_booking_drafts d ON (d.world_id,d.draft_id)=(e.world_id,e.show_id)
   LEFT JOIN ppw_venues v ON (v.world_id,v.venue_id)=(d.world_id,d.venue_id)
   WHERE e.world_id=$1 AND e.year=1 GROUP BY 1,2,3,4 ORDER BY 1,2,3,4`,[world]);
  const matches=await tx.query(`
   WITH bouts AS (
    SELECT s.promotion_id,d.booking_class,slot.payload->>'matchType' AS match_type,
     slot.payload->>'intent' AS intent,f.programme_signal,
     f.actual_minutes,f.rating_stars,m.crowd_response,
     jsonb_array_length(f.injuries_json) AS injuries,
     coalesce(jsonb_array_length(b.evidence_json->'booking'->'participants'),
      (SELECT sum(jsonb_array_length(side->'participants')) FROM
       jsonb_array_elements(b.evidence_json->'booking'->'sides') side)) AS exposures
    FROM ppw_completed_shows s JOIN ppw_completed_show_matches m USING(world_id,show_id)
    JOIN ppw_completed_match_report_facts f USING(world_id,show_id,match_id)
    LEFT JOIN ppw_completed_match_evidence b USING(world_id,show_id,match_id)
    JOIN ppw_booking_drafts d ON (d.world_id,d.draft_id)=(s.world_id,s.show_id)
    JOIN ppw_card_slots slot ON (slot.world_id,slot.draft_id,slot.slot_id)=(d.world_id,d.draft_id,m.match_id)
    WHERE s.world_id=$1 AND s.year=1
   ), ratings AS (
    SELECT promotion_id,rating_stars,count(*)::integer AS bouts
    FROM bouts GROUP BY 1,2
   ), contexts AS (
    SELECT promotion_id,booking_class,match_type,intent,programme_signal,count(*)::integer AS bouts,
     min(actual_minutes) AS min_minutes,round(avg(actual_minutes),1) AS mean_minutes,max(actual_minutes) AS max_minutes,
     round(avg(crowd_response),1) AS mean_crowd,round(avg(rating_stars),2) AS mean_stars,
     count(*) FILTER(WHERE rating_stars>=4.5)::integer AS stars_4_5_plus,
     count(*) FILTER(WHERE rating_stars=5)::integer AS stars_5,
     sum(injuries)::integer AS injuries,sum(exposures)::integer AS exposures,
     count(*) FILTER(WHERE exposures IS NULL)::integer AS unknown_exposure_bouts
    FROM bouts GROUP BY 1,2,3,4,5
   )
   SELECT p.promotion_id,
    (SELECT jsonb_object_agg(rating_stars,bouts ORDER BY rating_stars) FROM ratings r
     WHERE r.promotion_id=p.promotion_id) AS rating_histogram,
    (SELECT jsonb_agg(to_jsonb(c)-'promotion_id' ORDER BY booking_class,match_type,intent,programme_signal)
     FROM contexts c WHERE c.promotion_id=p.promotion_id) AS contexts
   FROM ppw_promotions p WHERE p.world_id=$1 ORDER BY p.promotion_id`,[world]);
  const injuries=await tx.query(`
   SELECT s.promotion_id,i->>'injury_severity' AS severity,(i->>'injury_weeks_out')::int AS weeks_out,
    count(*)::integer AS incidents
   FROM ppw_completed_shows s JOIN ppw_completed_match_report_facts f USING(world_id,show_id)
   CROSS JOIN LATERAL jsonb_array_elements(f.injuries_json) i
   WHERE s.world_id=$1 AND s.year=1 GROUP BY 1,2,3 ORDER BY 1,2,3`,[world]);
  const [medicine]=await tx.query(`
   SELECT (SELECT count(*)::integer FROM ppw_medical_absences WHERE world_id=$1 AND status='ACTIVE') AS active_absences,
    (SELECT count(*)::integer FROM ppw_interim_title_cycles WHERE world_id=$1 AND opened_week_index<=52) AS interim_cycles,
    (SELECT count(*)::integer FROM ppw_championships c
     JOIN ppw_championship_reigns r ON (r.world_id,r.promotion_id,r.championship_id,r.reign_id)=
      (c.world_id,c.promotion_id,c.championship_id,c.current_reign_id)
     WHERE c.world_id=$1 AND c.status='ACTIVE' AND r.status='ACTIVE'
     AND NOT EXISTS(SELECT FROM ppw_interim_title_cycles open_cycle
      WHERE (open_cycle.world_id,open_cycle.promotion_id,open_cycle.championship_id)=
       (c.world_id,c.promotion_id,c.championship_id) AND open_cycle.closed_week_index IS NULL)
     AND EXISTS(SELECT FROM (${qualifyingInjurySql("52")}) AS injury(week_index)
      WHERE injury.week_index IS NOT NULL AND NOT EXISTS(
       SELECT FROM ppw_interim_title_cycles old WHERE
       (old.world_id,old.promotion_id,old.championship_id,old.lineal_reign_id,old.injury_week_index)=
       (c.world_id,c.promotion_id,c.championship_id,r.reign_id,injury.week_index)))) AS interim_eligible_at_year_end`,[world]);
  const contracts=await tx.query(`
   WITH totals AS (
    SELECT promotion_id,count(*) FILTER(WHERE status='SIGNED' AND 52 BETWEEN start_week_index AND expires_week_index)::integer AS active,
     count(*) FILTER(WHERE NOT (contract_id=ANY($2::text[])))::integer AS new_contracts,
     count(*) FILTER(WHERE status='EXPIRED')::integer AS expired,
     count(*) FILTER(WHERE status='TERMINATED')::integer AS terminated
    FROM ppw_contracts WHERE world_id=$1 GROUP BY 1
   ), bids AS (
    SELECT promotion_id,count(*)::integer AS submitted,
     count(*) FILTER(WHERE final_terms_revised)::integer AS revised,
     count(*) FILTER(WHERE status='ACCEPTED')::integer AS awarded,
     count(*) FILTER(WHERE status='REJECTED')::integer AS rejected,
     count(*) FILTER(WHERE status='WITHDRAWN')::integer AS withdrawn,
     count(*) FILTER(WHERE status='PENDING')::integer AS pending
    FROM ppw_contract_offers WHERE world_id=$1 AND ai_bid AND submitted_week_index<52 GROUP BY 1
   ), renewals AS (
    SELECT promotion_id,status,count(*)::integer AS proposals
    FROM ppw_contract_renewal_proposals WHERE world_id=$1 AND created_week_index<52 GROUP BY 1,2
   ), retention AS (
    SELECT payload->>'promotionId' AS promotion_id,
     sum((payload->>'count')::integer)::integer AS ai_retained_terms
    FROM ppw_ledger_events WHERE world_id=$1 AND year=1 AND event_type='AI_CONTRACTS_RETAINED' GROUP BY 1
   )
   SELECT to_jsonb(t) AS contracts,to_jsonb(b)-'promotion_id' AS ai_bids,
    coalesce(retention.ai_retained_terms,0) AS ai_retained_terms,
    (SELECT jsonb_object_agg(status,proposals ORDER BY status) FROM renewals r WHERE r.promotion_id=t.promotion_id) AS renewals
   FROM totals t LEFT JOIN bids b USING(promotion_id) LEFT JOIN retention USING(promotion_id)
   ORDER BY t.promotion_id`,[world,fixture.contracts.map(deal=>deal.id)]);
  const incidents=await tx.query(`
   SELECT week,event_type,payload-'personId'-'personName'-'releasedContracts' AS facts
   FROM ppw_ledger_events WHERE world_id=$1 AND year=1 AND event_type IN
    ('PROMOTION_TIER_CHANGED','PROMOTION_RESTRUCTURED','PROMOTION_ENTERED_DORMANCY',
     'PROMOTION_RECOVERED_FROM_DISTRESS')
   ORDER BY week,event_type,payload->>'promotionId'`,[world]);
  const careers=await tx.query(`
   SELECT career_stage,status,generated_talent,count(*)::integer AS people,
    round(avg(biological_age)::numeric,2) AS mean_age,
    round(avg(wear)::numeric,2) AS mean_wear,round(avg(in_ring_quality)::numeric,2) AS mean_ring
   FROM ppw_people WHERE world_id=$1 GROUP BY 1,2,3 ORDER BY 1,2,3`,[world]);
  return {finance:finance.map(row=>({...row,cash_residual:Number(row.cash)-
    (fixture.promotions.find(p=>p.id===row.promotion_id)!.cash+Number(row.ledger_net))})),
   venues,matches,injuries,medicine,contracts,incidents,careers};
 });
}
