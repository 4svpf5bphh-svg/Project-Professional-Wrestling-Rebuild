import {withWorldTransaction,type TransactionPool} from "../../src/db/transaction.js";
import {captureMpr7Quarter} from "./mpr7-commercial-evidence.js";
import type {OriginalGenesisSource} from "../../src/domain/original-genesis-projection.js";

// Offline only, after publication and outside the measured lock.
export async function captureAuthenticity(pool:TransactionPool,fixture:OriginalGenesisSource){
 const {cashReceipts,promotions,deals}=await captureMpr7Quarter(pool,fixture,13);
 const world=fixture.world.id;
 return withWorldTransaction(pool,async tx=>{
  await tx.query("SET TRANSACTION READ ONLY",[]);
  const shows=await tx.query(`
   SELECT e.promotion_id AS id,e.week,d.show_name AS name,d.show_day AS day,
    d.show_series_id AS series,e.audience_format AS format,d.market_id<>p.home_market_id AS road,
    e.programme_delivery->>'status' AS delivery,e.tv_household_rating AS rating,
    e.estimated_viewers AS viewers,e.attendance,e.gate_revenue AS gate,e.ppv_buys AS buys,
    e.ppv_revenue AS distribution,e.total_cost AS cost,e.merchandise_gross-e.merchandise_cost AS merch,
    e.net_result AS net,e.appearance_fees AS fees,
    (SELECT jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
      'type',coalesce(c.payload->>'matchType',c.payload->>'kind'),
      'sides',jsonb_array_length(c.payload->'sides'),'stip',c.payload->>'stipulation',
      'title',c.payload->>'championshipId','intent',c.payload->>'intent',
      'lineup',md5((SELECT string_agg(person->>'personId',',' ORDER BY person->>'personId')
         FROM jsonb_array_elements(c.payload->'participants') person)),
      'finish',m.actual_finish,'winner',m.actual_winner_side,
      'eliminations',v.evidence_json->'resolution'->'completedEliminationOrder'
     )) ORDER BY c.position)
     FROM ppw_card_slots c LEFT JOIN ppw_completed_show_matches m
      ON (c.world_id,c.draft_id,c.position)=(m.world_id,m.show_id,m.position)
     LEFT JOIN ppw_completed_match_evidence v ON (v.world_id,v.show_id,v.match_id)=(m.world_id,m.show_id,m.match_id)
     WHERE c.world_id=e.world_id AND c.draft_id=e.show_id) AS card
   FROM ppw_show_economics e JOIN ppw_booking_drafts d ON (e.world_id,e.show_id)=(d.world_id,d.draft_id)
   JOIN ppw_promotions p ON (p.world_id,p.promotion_id)=(e.world_id,e.promotion_id)
   WHERE e.world_id=$1 ORDER BY e.promotion_id,e.week,d.show_day`,[world]);
  const stories=await tx.query(`SELECT promotion_id,status,count(*) AS programmes,sum(match_count) AS matches,
   sum(segment_count) AS angles FROM ppw_programmes WHERE world_id=$1 AND ai_authored GROUP BY 1,2 ORDER BY 1,2`,[world]);
  const network=await tx.query(`SELECT promotion_id,airing_day,start_week_index,end_week_index,status
   FROM ppw_commercial_deals WHERE world_id=$1 AND kind='BROADCAST' ORDER BY 1,3`,[world]);
  const hiring=await tx.query(`SELECT promotion_id,status,count(*) AS offers FROM ppw_contract_offers
   WHERE world_id=$1 AND ai_bid GROUP BY 1,2 ORDER BY 1,2`,[world]);
  return {shows,stories,network,hiring,cashReceipts,promotions,deals};
 });
}
