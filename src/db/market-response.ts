/** Audience market awareness, strength and loyalty, after ALL
 * current-week show results are certified. Batched World-locked update.
 * Deterministic even when shows resolve in different asynchronous order.
 */
import type {SqlRows} from "./world-operations.js";
import {balancedMarketAfterEvent} from "../domain/legacy-market-drift.js";
import {weekDateRangeSql} from "./week-date-sql.js";
import type {EventType,LocalAudience} from "../domain/legacy-show-economics.js";

export async function settleWeekLocalMarkets(
 tx:SqlRows,worldId:string,year:number,week:number,
):Promise<{affected:number}>{
 const enabled=await tx.query<{show_economics_enabled:boolean}>(`
 SELECT show_economics_enabled FROM ppw_worlds
 WHERE world_id=$1 AND year=$2 AND week=$3 AND phase='RESOLVING'`,
 [worldId,year,week]);
 if(enabled.length!==1)throw new Error("World is not resolving market responses");
 if(!enabled[0]!.show_economics_enabled)return {affected:0};
 const shows=await tx.query<{
  show_id:string;promotion_id:string;market_id:string|null;
  home_market_id:string|null;event_type:EventType|null;
  show_day:number|null;expected_demand:number;attendance:number;
  capacity:number|null;average_match_rating:string|null;crowd_response:string;
  awareness:number|null;live_strength:number|null;loyalty:number|null;demand_loss:number;played_out_share:number;
 }>(`
 WITH singles AS (
  SELECT result.promotion_id,result.show_id,match.crowd_response,
   (result.year-1)*52+result.week-1 AS week_index,
   least(card.payload#>>'{participants,0,personId}',card.payload#>>'{participants,1,personId}') AS person_a,
   greatest(card.payload#>>'{participants,0,personId}',card.payload#>>'{participants,1,personId}') AS person_b,
   coalesce(fact.linked_programmes,0)>0 AS linked,
   EXISTS(SELECT 1 FROM ppw_championship_contests title WHERE title.world_id=result.world_id
    AND title.show_id=result.show_id AND title.slot_id=match.match_id) AS title
  FROM ppw_completed_shows result
  JOIN ppw_completed_show_matches match USING(world_id,show_id)
  JOIN ppw_completed_match_report_facts fact USING(world_id,show_id,match_id)
  JOIN ppw_card_slots card ON (card.world_id,card.draft_id,card.slot_id)=(match.world_id,match.show_id,match.match_id)
  WHERE result.world_id=$1 AND ${weekDateRangeSql("result","(($2::integer-1)*52+$3-7)","(($2::integer-1)*52+$3-1)")}
   AND CASE WHEN jsonb_typeof(card.payload->'participants')='array'
    THEN jsonb_array_length(card.payload->'participants')=2 ELSE false END
 ), familiarity AS (
  SELECT *,count(*) FILTER(WHERE NOT linked AND NOT title) OVER (
   PARTITION BY promotion_id,person_a,person_b ORDER BY week_index
   RANGE BETWEEN 6 PRECEDING AND 1 PRECEDING) AS recent
  FROM singles
 ), repetition AS (
  SELECT show_id,sum(least(1,greatest(0,(76-crowd_response)/18))) FILTER(
   WHERE recent>=2 AND NOT linked AND NOT title)::float8 AS played_out
  FROM familiarity WHERE week_index=($2::integer-1)*52+$3-1 GROUP BY show_id
 )
 SELECT e.show_id,credit.promotion_id,d.market_id,p.home_market_id,
  d.event_type,d.show_day,e.expected_demand,e.attendance,
  v.capacity,e.average_match_rating::text,cs.crowd_response::text,
  s.awareness,s.live_strength,s.loyalty,
  coalesce((e.programme_delivery->>'demandLoss')::float8,0) AS demand_loss,
  coalesce(repetition.played_out,0)/greatest(1,(
   SELECT count(*) FROM ppw_completed_show_matches bouts WHERE bouts.world_id=e.world_id AND bouts.show_id=e.show_id
  )) AS played_out_share
 FROM ppw_show_economics e
 JOIN ppw_booking_drafts d ON d.world_id=e.world_id AND d.draft_id=e.show_id
  AND d.status='SUBMITTED'
 LEFT JOIN ppw_shared_supershows j ON j.world_id=e.world_id AND j.show_id=e.show_id AND j.status='CERTIFIED'
 CROSS JOIN LATERAL (SELECT e.promotion_id UNION ALL SELECT j.promotion_b WHERE j.promotion_b IS NOT NULL) credit
 JOIN ppw_promotions p ON p.world_id=e.world_id
  AND p.promotion_id=credit.promotion_id AND p.lifecycle='ACTIVE'
 JOIN ppw_completed_shows cs ON cs.world_id=e.world_id AND cs.show_id=e.show_id
 LEFT JOIN repetition ON repetition.show_id=e.show_id
 LEFT JOIN ppw_venues v ON v.world_id=d.world_id AND v.venue_id=d.venue_id
 LEFT JOIN ppw_promotion_market_states s ON s.world_id=d.world_id
  AND s.promotion_id=credit.promotion_id AND s.market_id=d.market_id
 WHERE e.world_id=$1 AND e.year=$2 AND e.week=$3
 ORDER BY d.show_day,credit.promotion_id,e.show_id LIMIT 258`,
 [worldId,year,week]);
 if(shows.length>257)throw new Error("World market response batch limit exceeded");
 const map=new Map<string,{promotion:string;market:string;local:LocalAudience}>();
 for(const show of shows){
  if(!show.market_id||!show.home_market_id||!show.event_type||
   show.show_day===null||show.average_match_rating===null||
   show.capacity===null||show.awareness===null||
   show.live_strength===null||show.loyalty===null)
   throw new Error("Original market response evidence missing");
  const key=show.promotion_id+"\u0000"+show.market_id;
  const existing=map.get(key);
  const before=existing?.local??{awareness:show.awareness,
   liveStrength:show.live_strength,loyalty:show.loyalty};
  const after=balancedMarketAfterEvent(before,{
   eventType:show.event_type,isHomeMarket:show.market_id===show.home_market_id,
   expectedDemand:show.expected_demand,attendance:show.attendance,
   capacity:show.capacity,averageMatchRating:Number(show.average_match_rating),
   crowdResponse:Number(show.crowd_response),programmeDemandLoss:show.demand_loss,playedOutShare:show.played_out_share});
  map.set(key,{promotion:show.promotion_id,market:show.market_id,local:after});
 }
 if(!map.size)return {affected:0};
 const rows=[...map.values()].map(r=>({
  promotion:r.promotion,market:r.market,
  awareness:r.local.awareness,live_strength:r.local.liveStrength,loyalty:r.local.loyalty,
 }));
 const updated=await tx.query<{promotion_id:string}>(`
 UPDATE ppw_promotion_market_states s SET
  awareness=v.awareness,live_strength=v.live_strength,loyalty=v.loyalty
 FROM jsonb_to_recordset($2::jsonb) AS v(
  promotion text,market text,awareness double precision,
  live_strength double precision,loyalty double precision)
 WHERE s.world_id=$1 AND s.promotion_id=v.promotion AND s.market_id=v.market
 RETURNING s.promotion_id`,
 [worldId,JSON.stringify(rows)]);
 if(updated.length!==rows.length)throw new Error("Incomplete original market update");
 // One compact World-week audit event, not one extra large projection per show.
 await tx.query(`
 INSERT INTO ppw_ledger_events(world_id,year,week,event_type,payload)
 VALUES($1,$2,$3,'SHOW_MARKET_RESPONSE_SETTLED',
  jsonb_build_object('territories',$4::integer,'shows',$5::integer))`,
 [worldId,year,week,rows.length,new Set(shows.map(s=>s.show_id)).size]);
 return {affected:rows.length};
}
