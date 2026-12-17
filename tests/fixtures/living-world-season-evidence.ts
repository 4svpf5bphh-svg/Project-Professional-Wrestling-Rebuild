import type {OriginalGenesisSource} from "../../src/domain/original-genesis-projection.js";
import {type TransactionPool,withWorldTransaction} from "../../src/db/transaction.js";
import {qualifyingInjurySql} from "../../src/db/interim-championships.js";
import {crowdFollowingSql,sustainedFollowing} from "../../src/db/crowd-following.js";
import {industryEraAt} from "../../src/domain/industry-era.js";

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
     count(*) FILTER(WHERE net_result<0)::integer AS loss_making_events,
     count(*) FILTER(WHERE net_result<>gate_revenue+coalesce(ppv_revenue,0)
      +coalesce((to_jsonb(e)->>'merchandise_gross')::bigint,0)-total_cost
      OR total_cost<>venue_cost+production_cost+travel_cost+appearance_fees
       +coalesce((to_jsonb(e)->>'merchandise_cost')::bigint,0))::integer AS unreconciled_events
    FROM ppw_show_economics e WHERE world_id=$1 AND year=1 GROUP BY promotion_id
   ), cash_ledger AS (
    SELECT payload->>'promotionId' AS promotion_id,
     sum((payload->>'mediaIncome')::bigint) AS media,
     sum((payload->>'sponsorIncome')::bigint) AS sponsor,
     sum((payload->>'fixedOverhead')::bigint) FILTER(WHERE event_type='PROMOTION_RECURRING_FINANCES') AS overhead,
     sum((payload->>'staffCost')::bigint) FILTER(WHERE event_type='PROMOTION_RECURRING_FINANCES') AS staff,
     coalesce(sum((payload->>'net')::bigint) FILTER(WHERE event_type='PROMOTION_RECURRING_FINANCES'),0) AS recurring_net,
     sum((payload->>'incrementalCash')::bigint) FILTER(WHERE event_type='SHOW_EVENT_ECONOMICS') AS event_cash,
     sum((payload->>'merchandiseGross')::bigint) FILTER(WHERE event_type='PROMOTION_RECURRING_FINANCES') AS remote_merchandise_gross,
     sum((payload->>'merchandiseCost')::bigint) FILTER(WHERE event_type='PROMOTION_RECURRING_FINANCES') AS remote_merchandise_cost,
     sum((payload->'featuredAct'->>'cost')::bigint) FILTER(WHERE event_type='PROMOTION_RECURRING_FINANCES') AS featured_act_spend,
     sum((payload->'featuredAct'->>'net')::bigint) FILTER(WHERE event_type='PROMOTION_RECURRING_FINANCES') AS featured_act_net,
     coalesce(sum((payload->>'amount')::bigint) FILTER(WHERE event_type='CONTRACT_GUARANTEE_PAID'),0) AS guarantees,
     coalesce(sum((payload->>'amount')::bigint) FILTER(WHERE event_type='CONTRACT_APPEARANCE_FEES'),0) AS appearance,
     coalesce(sum((payload->>'amount')::bigint) FILTER(WHERE event_type='COMMERCIAL_PERFORMANCE_BONUS'),0) AS bonus,
     coalesce(sum((payload->>'amount')::bigint) FILTER(WHERE event_type='DISCIPLINARY_FINE'),0) AS discipline_income,
     sum(coalesce(CASE event_type
      WHEN 'CONTRACT_SIGNED' THEN (payload->>'signingBonus')::bigint
      WHEN 'CONTRACT_EXTRA_DATES_ACCEPTED' THEN (payload->>'additionalPayment')::bigint
      WHEN 'CONTRACT_TERMINATED_DURING_RESTRUCTURING' THEN (payload->>'settlement')::bigint
      WHEN 'STAFF_BUYOUT' THEN (payload->>'amount')::bigint
      WHEN 'DOJO_STIPEND_PAID' THEN (payload->>'amount')::bigint
      WHEN 'FOUNDING_PREPARATION_PAID' THEN (payload->>'amount')::bigint
      WHEN 'FOUNDING_FAVOUR_SIGNED' THEN (payload->>'amount')::bigint END,0)) AS one_off_cost
    FROM ppw_ledger_events WHERE world_id=$1 AND year=1 AND payload ? 'promotionId' GROUP BY 1
   )
   SELECT p.promotion_id,p.tier,p.lifecycle,p.financial_distress,p.cash,p.debt,
    e.shows,e.gate,e.ppv,e.venues,e.production,e.travel,e.event_appearance,e.event_net,
    e.event_merchandise_gross,e.event_merchandise_cost,e.loss_making_events,
    coalesce(e.unreconciled_events,0) AS unreconciled_events,
    l.media,l.sponsor,l.overhead,l.staff,l.guarantees,l.appearance,l.bonus,l.discipline_income,l.one_off_cost,
    l.remote_merchandise_gross,l.remote_merchandise_cost,l.featured_act_spend,l.featured_act_net,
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
     f.actual_minutes,f.rating_stars,m.crowd_response,f.execution_quality,f.chemistry_modifier,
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
     round(avg(execution_quality),1) AS mean_execution,round(avg(chemistry_modifier),2) AS mean_chemistry,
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
  const injuryExposure=await tx.query(`
   SELECT s.promotion_id,coalesce(slot.payload->>'stipulation','STANDARD') AS stipulation,
    coalesce(slot.payload->>'intent','COMPETITIVE') AS intent,
    CASE WHEN f.actual_minutes<=12 THEN '3-12' WHEN f.actual_minutes<=25 THEN '13-25' ELSE '26+' END AS length,
    sum(coalesce(jsonb_array_length(b.evidence_json->'booking'->'participants'),
     (SELECT sum(jsonb_array_length(side->'participants')) FROM
      jsonb_array_elements(b.evidence_json->'booking'->'sides') side)))::integer AS exposures,
    sum(jsonb_array_length(f.injuries_json))::integer AS injured,
    sum(jsonb_array_length(jsonb_path_query_array(f.injuries_json,'$[*] ? (@.injury_weeks_out >= 4)')))::integer AS four_weeks_or_longer
   FROM ppw_completed_shows s JOIN ppw_completed_match_report_facts f USING(world_id,show_id)
   JOIN ppw_completed_match_evidence b USING(world_id,show_id,match_id)
   JOIN ppw_card_slots slot ON (slot.world_id,slot.draft_id,slot.slot_id)=(s.world_id,s.show_id,f.match_id)
   WHERE s.world_id=$1 AND s.year=1 GROUP BY 1,2,3,4 ORDER BY 1,2,3,4`,[world]);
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
     count(*) FILTER(WHERE contract_id LIKE 'strategic:%')::integer AS strategic_signings,
     count(*) FILTER(WHERE contract_id LIKE 'survival:%')::integer AS emergency_signings,
     count(*) FILTER(WHERE status='EXPIRED')::integer AS expired,
     count(*) FILTER(WHERE status='TERMINATED')::integer AS terminated
    FROM ppw_contracts WHERE world_id=$1 GROUP BY 1
   ), bids AS (
    SELECT promotion_id,count(*)::integer AS submitted,
     count(*) FILTER(WHERE final_terms_revised)::integer AS revised,
     count(*) FILTER(WHERE status='ACCEPTED')::integer AS awarded,
     count(*) FILTER(WHERE status='REJECTED')::integer AS rejected,
     count(*) FILTER(WHERE status='WITHDRAWN')::integer AS withdrawn,
     count(*) FILTER(WHERE status='EXPIRED')::integer AS expired,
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
  const following=await tx.query(`
   SELECT promotion_id,context,count(*)::integer AS observed,
    count(*) FILTER(WHERE (${crowdFollowingSql("fan","52")})>=${sustainedFollowing})::integer AS rising,
    count(*) FILTER(WHERE (${crowdFollowingSql("fan","52")})<=-${sustainedFollowing})::integer AS cooling
   FROM ppw_crowd_following fan WHERE world_id=$1 GROUP BY 1,2 ORDER BY 1,2`,[world]);
  const crowd=await tx.query(`
   WITH live AS (
    SELECT s.promotion_id,part.kind,beat FROM ppw_completed_shows s
    CROSS JOIN (VALUES('matches'),('segments')) part(kind)
    CROSS JOIN LATERAL jsonb_array_elements(s.receipt_json->part.kind) beat
    WHERE s.world_id=$1 AND s.year=1
   ) SELECT promotion_id,kind,beat->'audienceReaction'->>'reason' AS reason,
    beat->'audienceReaction'->>'taste' AS taste,count(*)::integer AS beats,
    sum(jsonb_array_length(coalesce(beat->'audienceReaction'->'performers','[]'::jsonb)))::integer AS performer_reactions
   FROM live GROUP BY 1,2,3,4 ORDER BY 1,2,3,4`,[world]);
  const managers=await tx.query<{promotion_id:string;active_pairs:number;managed_scenes:number;
   helped:number;hurt:number;typical_impact:string|null}>(`
   WITH pairs AS (SELECT promotion_id,count(*)::integer AS active_pairs
    FROM ppw_character_managers WHERE world_id=$1 GROUP BY 1),
   scenes AS (
    SELECT s.promotion_id,(beat->'managerSupport'->>'impact')::numeric AS impact
    FROM ppw_completed_shows s CROSS JOIN LATERAL jsonb_array_elements(s.receipt_json->'segments') beat
    WHERE s.world_id=$1 AND s.year=1 AND beat ? 'managerSupport'
   ) SELECT p.promotion_id,coalesce(pairs.active_pairs,0) AS active_pairs,
    count(s.impact)::integer AS managed_scenes,count(*) FILTER(WHERE s.impact>0)::integer AS helped,
    count(*) FILTER(WHERE s.impact<0)::integer AS hurt,round(avg(s.impact),2) AS typical_impact
   FROM ppw_promotions p LEFT JOIN pairs USING(promotion_id) LEFT JOIN scenes s USING(promotion_id)
   WHERE p.world_id=$1 GROUP BY p.promotion_id,pairs.active_pairs ORDER BY p.promotion_id`,[world]);
  const curveballs=await tx.query(`
   SELECT c.promotion_id,c.kind,c.status,c.response,count(*)::integer AS offers,
    min(c.offered_amount) AS smallest_offer,max(c.offered_amount) AS largest_offer,
    count(*) FILTER(WHERE c.status='DELIVERED' AND c.delivery_show_id IS NOT NULL)::integer AS show_deliveries,
    count(*) FILTER(WHERE c.status='DELIVERED' AND c.delivery_show_id IS NULL)::integer AS dark_or_offsite,
    count(f.event_id)::integer AS cash_receipts,coalesce(sum((f.payload->>'amount')::int),0)::integer AS cash,
    coalesce(sum((f.payload->>'loyaltyCost')::numeric),0) AS loyalty_cost
   FROM ppw_backstage_curveballs c LEFT JOIN ppw_ledger_events f ON f.world_id=c.world_id
    AND f.year=1 AND f.payload->>'curveballId'=c.curveball_id
    AND f.event_type IN ('COMMERCIAL_PERFORMANCE_BONUS','DISCIPLINARY_FINE')
   WHERE c.world_id=$1 AND c.opened_week_index<52 GROUP BY 1,2,3,4 ORDER BY 1,2,3,4`,[world]);
  const eras=await tx.query(`
   SELECT promotion_id,min(era_demand_basis_points) AS low_basis_points,
    max(era_demand_basis_points) AS high_basis_points,round(avg(era_demand_basis_points),1) AS mean_basis_points
   FROM ppw_show_economics WHERE world_id=$1 AND year=1 GROUP BY 1 ORDER BY 1`,[world]);
  const sellers=await tx.query(`
   WITH totals AS (
    SELECT event.payload->>'promotionId' AS promotion_id,seller->>'personId' AS person_id,
     sum((seller->>'amount')::int) AS sales,
     sum((seller->>'amount')::int) FILTER(WHERE event_type='PROMOTION_RECURRING_FINANCES') AS remote,
     max((seller->>'amount')::int) AS highest_weekly_receipt
    FROM ppw_ledger_events event CROSS JOIN LATERAL jsonb_array_elements(event.payload->'merchandiseSellers') seller
    WHERE world_id=$1 AND year=1 AND event_type IN ('SHOW_EVENT_ECONOMICS','PROMOTION_RECURRING_FINANCES')
    GROUP BY 1,2
   ), ranked AS (
    SELECT *,row_number() OVER(PARTITION BY promotion_id ORDER BY sales DESC,person_id) AS rank FROM totals
   ) SELECT promotion_id,person_id,sales,coalesce(remote,0) AS remote,highest_weekly_receipt
   FROM ranked WHERE rank<=5 ORDER BY promotion_id,rank`,[world]);
  const [receipts]=await tx.query<{event_merchandise_errors:number;remote_receipt_errors:number;curveball_receipt_errors:number}>(`
   WITH event_money AS (
    SELECT payload->>'showId' AS show_id,
     sum(coalesce((payload->>'merchandiseGross')::bigint,0)) AS gross,
     sum(coalesce((payload->>'merchandiseCost')::bigint,0)) AS cost,
     count(*) AS postings,count(DISTINCT payload->>'promotionId') AS promotions
    FROM ppw_ledger_events WHERE world_id=$1 AND year=1 AND event_type='SHOW_EVENT_ECONOMICS' GROUP BY 1
   ), recurring AS (
    SELECT payload->>'promotionId',week,
     count(*)<>1 OR bool_or((payload->>'net')::bigint IS DISTINCT FROM
       (payload->>'mediaIncome')::bigint+(payload->>'sponsorIncome')::bigint
       -(payload->>'fixedOverhead')::bigint-(payload->>'staffCost')::bigint
       +coalesce((payload->>'merchandiseGross')::bigint,0)-coalesce((payload->>'merchandiseCost')::bigint,0)
       -coalesce(feature.cost,0)
       OR (payload ? 'featuredAct' AND (
        feature.cost IS NULL OR feature.cost<=0 OR feature.gross IS NULL OR feature.gross<0
        OR feature.fulfilment IS NULL OR feature.fulfilment<0 OR feature.fulfilment>feature.gross
        OR feature.net IS DISTINCT FROM feature.gross-feature.fulfilment-feature.cost
        OR feature.gross>coalesce((payload->>'merchandiseGross')::bigint,0)
        OR feature.fulfilment>coalesce((payload->>'merchandiseCost')::bigint,0)
        OR feature.status IS NULL OR feature.status NOT IN ('DELIVERED','UNAVAILABLE')
        OR (feature.status='UNAVAILABLE' AND (feature.gross<>0 OR feature.fulfilment<>0))
       ))) AS mismatch
    FROM ppw_ledger_events
    CROSS JOIN LATERAL jsonb_to_record(coalesce(payload->'featuredAct','{}'::jsonb))
     AS feature(cost bigint,gross bigint,fulfilment bigint,net bigint,status text)
    WHERE world_id=$1 AND year=1 AND event_type='PROMOTION_RECURRING_FINANCES' GROUP BY 1,2
   ), curveball_cash AS (
    SELECT l.payload->>'curveballId' AS id,l.event_type,count(*) AS postings,sum((l.payload->>'amount')::int) AS amount
    FROM ppw_ledger_events l WHERE world_id=$1 AND year=1 AND payload ? 'curveballId'
     AND event_type IN ('COMMERCIAL_PERFORMANCE_BONUS','DISCIPLINARY_FINE') GROUP BY 1,2
   ) SELECT (SELECT count(*)::integer FROM ppw_show_economics e LEFT JOIN event_money m USING(show_id)
    WHERE e.world_id=$1 AND e.year=1 AND (m.postings IS NULL OR m.postings<>m.promotions OR
     m.gross IS DISTINCT FROM e.merchandise_gross OR m.cost IS DISTINCT FROM e.merchandise_cost)) AS event_merchandise_errors,
    (SELECT count(*)::integer FROM recurring WHERE mismatch) AS remote_receipt_errors,
    (SELECT count(*)::integer FROM ppw_backstage_curveballs c FULL JOIN curveball_cash f
     ON f.id=c.curveball_id AND c.world_id=$1
     WHERE (c.world_id=$1 OR c.curveball_id IS NULL) AND (c.curveball_id IS NULL OR f.postings>1 OR
      f.amount IS DISTINCT FROM CASE WHEN c.status='DELIVERED' AND c.commercial_deal_id IS NOT NULL THEN
       CASE WHEN c.response='NEGOTIATE' THEN round(coalesce(c.offered_amount,250)*.5)::int
        ELSE coalesce(c.offered_amount,CASE c.kind WHEN 'SPONSOR_OFFER' THEN 750 ELSE 250 END) END
       WHEN c.fine_settled_amount>0 THEN c.fine_settled_amount END)) AS curveball_receipt_errors`,[world]);
  return {finance:finance.map(row=>({...row,cash_residual:Number(row.cash)-
    (fixture.promotions.find(p=>p.id===row.promotion_id)!.cash+Number(row.ledger_net))})),
   venues,matches,injuries,medicine,contracts,incidents,careers,injuryExposure,following,crowd,managers,
   curveballs,sellers,eras:{active:industryEraAt(fixture.world.seed,51),promotions:eras},receipts};
 });
}
