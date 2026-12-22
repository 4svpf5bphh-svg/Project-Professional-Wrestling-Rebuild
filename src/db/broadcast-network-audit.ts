import type {DeliveryStatus} from "../domain/show-delivery.js";
import type {BroadcasterMandate} from "../domain/broadcaster-mandates.js";
import {weekDateRangeSql} from "./week-date-sql.js";
/** Bounded certified World-wide broadcast review. Reads at most five recent
 * regular-show receipts per active network, never private drafts or imagined
 * audience. This is called once within the World rollover transaction.
 */
import type {SqlRows} from "./world-operations.js";
import {assessBroadcastNetwork,type BroadcastNetworkReview,
 type CertifiedNetworkWeek,type BroadcastNetworkTerms}
 from "../domain/broadcast-network-review.js";
/** A weekly agreement is due every week, whatever the promotion's calendar says. */
export const agreedScheduleSql=(deal:string,calendar:string)=>
 `CASE WHEN ${deal}.weekly_tv THEN '[{"cadenceWeeks":1,"anchorWeek":0}]'::jsonb ELSE ${calendar} END`;
interface ReviewRow extends Record<string,unknown>{
 deal_id:string;promotion_id:string;promotion_name:string;offer_code:string;
 mandate_target:number|null;mandate_progress:BroadcasterMandate|null;
 agreed_reach:number|null;tier:string;start_week_index:number;end_week_index:number;
 airing_day:number|null;airing_hour:number|null;last_slot_change_week:number|null;
 show_id:string|null;year:number|null;week:number|null;
 show_day:number|null;audience_format:"TV"|"PPV"|null;
 tv_rating:string|null;gained_audience:boolean|null;programme_status:DeliveryStatus|null;
 regular_schedule:{cadenceWeeks:number;anchorWeek:number}[]|null;
}
export interface NetworkAudit{
 dealId:string;promotionId:string;promotionName:string;offerCode:string;
 airingDay:number|null;airingHour:number|null;
 review:BroadcastNetworkReview;
 mandate?:{target:number;start:number;end:number;progress:BroadcasterMandate|null};
}
export async function reviewWorldBroadcasters(tx:SqlRows,
 worldId:string,year:number,week:number):Promise<NetworkAudit[]>{
 if(!worldId||worldId.length>200||!Number.isSafeInteger(year)||year<1||
  !Number.isSafeInteger(week)||week<1||week>52)
  throw new Error("Invalid network review scope");
 const weekIndex=(year-1)*52+week-1;
 const rows=await tx.query<ReviewRow>(`
 SELECT deal.deal_id,deal.promotion_id,p.name AS promotion_name,
  deal.offer_code,p.tier,deal.start_week_index,deal.end_week_index,
  deal.mandate_target,deal.mandate_progress,
  deal.airing_day,deal.airing_hour,deal.agreed_reach,
  ${agreedScheduleSql("deal","regular.schedule")} AS regular_schedule,
  (SELECT max((e.payload->>'effectiveWeekIndex')::integer)
   FROM ppw_ledger_events e
   WHERE e.world_id=deal.world_id
    AND e.event_type IN ('BROADCAST_SLOT_CHANGED','BROADCAST_SLOT_RECOVERED')
    AND e.payload->>'dealId'=deal.deal_id) AS last_slot_change_week,
  evidence.show_id,evidence.year,evidence.week,
  evidence.show_day,evidence.audience_format,evidence.tv_rating,evidence.gained_audience,evidence.programme_status
 FROM ppw_commercial_deals deal
 JOIN ppw_promotions p ON p.world_id=deal.world_id
  AND p.promotion_id=deal.promotion_id AND p.lifecycle='ACTIVE'
 LEFT JOIN LATERAL (
  SELECT jsonb_agg(jsonb_build_object(
   'cadenceWeeks',s.cadence_weeks,'anchorWeek',s.anchor_week)
   ORDER BY s.series_id) AS schedule
  FROM (SELECT series_id,cadence_weeks,anchor_week FROM ppw_show_series
   WHERE world_id=deal.world_id AND promotion_id=deal.promotion_id
    AND active AND event_type='REGULAR'
   ORDER BY series_id LIMIT 16) s
 ) regular ON TRUE
 LEFT JOIN LATERAL (
  SELECT economics.show_id,economics.year,economics.week,draft.show_day,
   economics.audience_format,
   CASE WHEN economics.programme_delivery->>'format'='TV'
    THEN economics.programme_delivery->>'status' END AS programme_status,
   economics.tv_household_rating::text AS tv_rating,
   economics.ratings_war_opponents>0 AND
    economics.tv_household_rating>economics.ratings_war_base_rating AS gained_audience
  FROM ppw_show_economics economics
  JOIN ppw_completed_shows completed ON completed.world_id=economics.world_id
   AND completed.show_id=economics.show_id
   AND completed.promotion_id=economics.promotion_id
   AND completed.year=economics.year AND completed.week=economics.week
  JOIN ppw_booking_drafts draft ON draft.world_id=economics.world_id
   AND draft.draft_id=economics.show_id AND draft.promotion_id=economics.promotion_id
   AND draft.status='SUBMITTED' AND draft.booking_class='REGULAR'
  WHERE economics.world_id=deal.world_id
   AND economics.promotion_id=deal.promotion_id
   AND ${weekDateRangeSql("economics","greatest(deal.start_week_index,$2-52)","$2")}
  ORDER BY economics.year DESC,economics.week DESC,economics.show_id DESC LIMIT 5
 ) evidence ON true
 WHERE deal.world_id=$1 AND deal.kind='BROADCAST' AND deal.status='ACTIVE'
  AND deal.start_week_index<=$2 AND deal.end_week_index>=$2
 ORDER BY deal.promotion_id,deal.deal_id,evidence.year DESC,evidence.week DESC
 LIMIT 641
 `,[worldId,weekIndex]);
 if(rows.length>640)throw new Error("Network audit exceeded bounded World deals");
 const batches=new Map<string,{first:ReviewRow;episodes:CertifiedNetworkWeek[]}>();
 for(const row of rows){
  let batch=batches.get(row.deal_id);
  if(!batch){batch={first:row,episodes:[]};batches.set(row.deal_id,batch);}
  if(row.show_id&&row.year!==null&&row.week!==null)
   batch.episodes.push({weekIndex:(row.year-1)*52+row.week-1,
    showId:row.show_id,showDay:row.show_day,
    audienceFormat:row.audience_format,
    rating:row.tv_rating===null?null:Number(row.tv_rating),gainedAudience:row.gained_audience===true,
    programmeStatus:row.programme_status});
 }
 if(batches.size>128)throw new Error("Network review exceeded active promoters");
 return [...batches.values()].map(({first,episodes})=>{
  const terms:BroadcastNetworkTerms={dealId:first.deal_id,
   offerCode:first.offer_code,tier:first.tier,
   startWeekIndex:Math.max(first.start_week_index,
    first.last_slot_change_week??first.start_week_index),
   endWeekIndex:first.end_week_index,
   airingDay:first.airing_day,airingHour:first.airing_hour,agreedReach:first.agreed_reach,
   regularSchedule:first.regular_schedule??undefined};
  // A negotiated new slot starts a fresh compliance streak; previous
  // correctly aired shows must not be retrospectively labelled off-slot.
  const review=assessBroadcastNetwork(terms,episodes.filter(x=>
   x.weekIndex>=terms.startWeekIndex),weekIndex);
  if(!review)throw new Error("Active network lacks a signed review week");
  return {dealId:first.deal_id,promotionId:first.promotion_id,
   promotionName:first.promotion_name,offerCode:first.offer_code,
   airingDay:first.airing_day,airingHour:first.airing_hour,review,
   ...(first.mandate_target===null?{}:{mandate:{target:first.mandate_target,start:first.start_week_index,
    end:first.end_week_index,progress:first.mandate_progress}})};
 });
}
