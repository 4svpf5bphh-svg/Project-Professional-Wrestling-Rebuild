import type {OriginalGenesisSource} from "../../src/domain/original-genesis-projection.js";
import {type TransactionPool,withWorldTransaction} from "../../src/db/transaction.js";

/** Offline, post-publication evidence. Opening terms are kept separately because
 * an in-place retention can otherwise look like the original contract survived. */
export async function captureMpr7Quarter(pool:TransactionPool,fixture:OriginalGenesisSource,through:number){
 const world=fixture.world.id;
 const quarterStart=Math.max(0,through-13);
 const year=Math.floor(quarterStart/52)+1;
 const first=quarterStart%52+1,last=first+12;
 return withWorldTransaction(pool,async tx=>{
  await tx.query("SET TRANSACTION READ ONLY",[]);
  const promotions=await tx.query(`
   SELECT promotion_id,tier,cash::text,debt::text,lifecycle,financial_distress,
    weekly_media_income::text,weekly_sponsor_income::text,weekly_fixed_overhead::text
   FROM ppw_promotions WHERE world_id=$1 ORDER BY promotion_id`,[world]);
  const cashReceipts=through===0?[]:await tx.query(`
   SELECT payload->>'promotionId' AS promotion_id,event_type,count(*)::integer AS receipts,
    jsonb_strip_nulls(jsonb_build_object(
     'net',sum((payload->>'net')::bigint)::text,
     'eventCash',sum((payload->>'incrementalCash')::bigint)::text,
     'amount',sum((payload->>'amount')::bigint)::text,
     'gate',sum((payload->>'gateRevenue')::bigint)::text,
     'ppv',sum((payload->>'ppvRevenue')::bigint)::text,
     'venue',sum((payload->>'venueCost')::bigint)::text,
     'travel',sum((payload->>'travelCost')::bigint)::text,
     'production',sum((payload->>'productionCost')::bigint)::text,
     'merchGross',sum((payload->>'merchandiseGross')::bigint)::text,
     'merchCost',sum((payload->>'merchandiseCost')::bigint)::text,
     'featuredCost',sum((payload->'featuredAct'->>'cost')::bigint)::text,
     'featuredNet',sum((payload->'featuredAct'->>'net')::bigint)::text,
     'media',sum((payload->>'mediaIncome')::bigint)::text,
     'sponsor',sum((payload->>'sponsorIncome')::bigint)::text,
     'staff',sum((payload->>'staffCost')::bigint)::text,
     'overhead',sum((payload->>'fixedOverhead')::bigint)::text,
     'signingBonus',sum((payload->>'signingBonus')::bigint)::text,
     'extraDates',sum((payload->>'additionalPayment')::bigint)::text,
     'settlement',sum((payload->>'settlement')::bigint)::text,
     'retainedTerms',sum((payload->>'count')::bigint)
      FILTER(WHERE event_type='AI_CONTRACTS_RETAINED')::text)) AS totals
   FROM ppw_ledger_events
   WHERE world_id=$1 AND year=$2 AND week BETWEEN $3 AND $4 AND payload ? 'promotionId'
    AND event_type IN ('SHOW_EVENT_ECONOMICS','PROMOTION_RECURRING_FINANCES',
      'CONTRACT_GUARANTEE_PAID','CONTRACT_APPEARANCE_FEES','COMMERCIAL_PERFORMANCE_BONUS',
      'CONTRACT_SIGNED','CONTRACT_EXTRA_DATES_ACCEPTED','DISCIPLINARY_FINE',
      'CONTRACT_TERMINATED_DURING_RESTRUCTURING','STAFF_BUYOUT','DOJO_STIPEND_PAID',
      'TALENT_SHARING_FEE','AI_CONTRACTS_RETAINED')
   GROUP BY 1,2 ORDER BY 1,2`,[world,year,first,last]);
  const contracts=await tx.query(`
   SELECT c.promotion_id,c.contract_id,c.person_id,c.status,c.family,c.weekly_guarantee::text,
    c.appearance_fee::text,c.start_week_index,c.expires_week_index,
    c.date_entitlement,c.remaining_dates,
    p.recognition,p.popularity,p.in_ring_quality,p.match_craft,p.presentation,p.career_stage
   FROM ppw_contracts c JOIN ppw_people p USING(world_id,person_id)
   WHERE c.world_id=$1 AND (c.status='SIGNED' OR c.expires_week_index BETWEEN $2 AND $3)
   ORDER BY c.promotion_id,c.person_id,c.start_week_index,c.contract_id`,[world,quarterStart,through]);
  const deals=await tx.query(`
   SELECT promotion_id,kind,offer_code,start_week_index,end_week_index,
    agreed_income::text,baseline_income::text,mandate_target,mandate_progress
   FROM ppw_commercial_deals WHERE world_id=$1 AND end_week_index>=$2
   ORDER BY promotion_id,kind,start_week_index,deal_id`,[world,quarterStart]);
  const venues=through===0?[]:await tx.query(`
   SELECT e.promotion_id,d.booking_class,d.ticket_strategy,v.capacity,
    (d.market_id=p.home_market_id) AS home,count(*)::integer AS shows,
    sum(e.attendance)::integer AS attendance,sum(e.expected_demand)::integer AS demand,
    sum(e.gate_revenue)::text AS gate,sum(e.net_result)::text AS event_net,
    count(*) FILTER(WHERE e.net_result<0)::integer AS loss_events
   FROM ppw_show_economics e
   JOIN ppw_booking_drafts d ON (d.world_id,d.draft_id)=(e.world_id,e.show_id)
   JOIN ppw_promotions p ON (p.world_id,p.promotion_id)=(e.world_id,e.promotion_id)
   LEFT JOIN ppw_venues v ON (v.world_id,v.venue_id)=(d.world_id,d.venue_id)
   WHERE e.world_id=$1 AND e.year=$2 AND e.week BETWEEN $3 AND $4
   GROUP BY 1,2,3,4,5 ORDER BY 1,2,3,4,5`,[world,year,first,last]);
  return {seed:fixture.world.seed,through,promotions,cashReceipts,contracts,deals,venues};
 });
}
