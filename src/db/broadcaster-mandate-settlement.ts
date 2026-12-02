import {reviewBroadcasterMandate} from "../domain/broadcaster-mandates.js";
import type {NetworkAudit} from "./broadcast-network-audit.js";
import type {SqlRows} from "./world-operations.js";

export async function settleBroadcasterMandates(tx:SqlRows,worldId:string,year:number,week:number,
 audits:readonly NetworkAudit[]){
 const changes=audits.flatMap(audit=>{
  if(!audit.mandate)return [];
  const {target,start,end,progress}=audit.mandate;
  const {review}=audit;
  const updated=reviewBroadcasterMandate({
   current:progress,week:review.reviewWeekIndex,start,end,
   scheduled:review.status!=="OFF_WEEK"&&review.status!=="LEGACY",
   delivered:review.showId!==null&&review.status!=="OFF_SLOT"&&review.status!=="OFF_WEEK"&&
    (review.rating??0)>=target-1e-9,
  });
  return updated?[{deal_id:audit.dealId,progress:updated,
   notice:(progress?.stage??"ON_TRACK")!==updated.stage}]:[];
 });
 if(!changes.length)return;
 await tx.query(`
  WITH saved AS (
   UPDATE ppw_commercial_deals deal SET mandate_progress=next.progress,
    end_week_index=CASE WHEN next.progress->>'stage'='CANCELLED' THEN $4 ELSE deal.end_week_index END
   FROM jsonb_to_recordset($5::jsonb) next(deal_id text,progress jsonb,notice boolean)
   WHERE deal.world_id=$1 AND deal.deal_id=next.deal_id AND deal.status='ACTIVE'
    AND coalesce((deal.mandate_progress->>'assessedWeek')::integer,-1)<$4
   RETURNING deal.promotion_id,deal.deal_id,deal.agreed_income,deal.baseline_income,
    next.progress,next.notice
  ), amounts AS (
   UPDATE ppw_promotions p SET weekly_media_income=CASE
    WHEN saved.progress->>'stage' IN ('PROBATION','NOTICE') THEN
     saved.agreed_income-greatest(0,saved.agreed_income-saved.baseline_income)/2
    ELSE saved.agreed_income END
   FROM saved WHERE p.world_id=$1 AND p.promotion_id=saved.promotion_id
    AND saved.notice AND saved.progress->>'stage'<>'CANCELLED'
  )
  INSERT INTO ppw_ledger_events(world_id,year,week,event_type,payload)
  SELECT $1,$2,$3,'BROADCAST_MANDATE_UPDATED',
   jsonb_build_object('promotionId',promotion_id,'dealId',deal_id,'stage',progress->>'stage',
    'missedReviews',progress->'missedReviews','noticeWeek',progress->'noticeWeek')
  FROM saved WHERE notice
 `,[worldId,year,week,(year-1)*52+week-1,JSON.stringify(changes)]);
}
