import {unsuspendedSql} from "./world-access-authorization.js";
import {awardSealedCommercialBids} from "../domain/commercial-ai-market.js";
import {weekDateRangeSql} from "./week-date-sql.js";
import type {CommercialKind} from "../domain/commercial-offers.js";
import type {SqlRows} from "./world-operations.js";

export type CommercialMarketReceipt={
 kind:CommercialKind;offerCode:string;weeklyIncome:number;termWeeks:number;
 airingDay:number|null;airingHour:number|null;weekIndex:number;
 status:"PENDING"|"SIGNED"|"UNAVAILABLE"|"EXPIRED";
};

export async function settleSealedCommercialOffers(
 tx:SqlRows,worldId:string,year:number,week:number,taken:Set<string>,
 aiBids:ReadonlyMap<string,{score:number;promotionId:string}>,
 preparation=false,
){
 const index=(year-1)*52+week-1;
 // Founders bid in one window before competitive index 0, never a fake show week.
 const start=preparation?0:index+1;
 const pending=await tx.query<{offer_id:string;promotion_id:string;kind:CommercialKind;
  offer_code:string;weekly_income:string;reach_increase:number;term_weeks:number;
  airing_day:number|null;airing_hour:number|null;mandate_target:number|null;audience_fit:number;eligible:boolean;world_seed:string}>(`
  SELECT b.offer_id,b.promotion_id,b.kind,b.offer_code,b.agreed_income AS weekly_income,
   b.reach_increase,b.term_weeks,b.airing_day,b.airing_hour,b.audience_fit,b.mandate_target,w.seed::text AS world_seed,
   (b.week_index=$2 AND p.lifecycle='ACTIVE'
   AND EXISTS(SELECT FROM ppw_promotion_controls c
    JOIN ppw_memberships m ON m.world_id=c.world_id AND m.player_id=c.player_id AND m.status='ACTIVE'
    WHERE c.world_id=b.world_id AND c.promotion_id=b.promotion_id AND c.player_id=b.player_id AND c.active
     ${preparation?`AND w.preparation_week IS NOT NULL AND EXISTS(SELECT FROM ppw_founding_promotions f
      WHERE (f.world_id,f.promotion_id,f.player_id,f.tenure_id)=(c.world_id,c.promotion_id,c.player_id,c.tenure_id))`:""})
   AND NOT EXISTS(SELECT FROM ppw_commercial_deals d
    WHERE d.world_id=b.world_id AND d.promotion_id=b.promotion_id
     AND d.status='ACTIVE' AND d.kind=b.kind)
   AND (b.airing_day IS NULL OR NOT EXISTS(SELECT FROM ppw_booking_drafts d
    WHERE d.world_id=b.world_id AND d.promotion_id=b.promotion_id
     AND d.booking_class='REGULAR' AND d.status IN ('DRAFT','SUBMITTED')
     AND d.show_day<>b.airing_day
     AND ${weekDateRangeSql("d","$3","$3+b.term_weeks-1")}))) AS eligible
  FROM ppw_sealed_commercial_offers b
  JOIN ppw_worlds w ON w.world_id=b.world_id
  LEFT JOIN ppw_promotions p ON p.world_id=b.world_id AND p.promotion_id=b.promotion_id
  WHERE b.world_id=$1 AND b.status='PENDING' AND b.week_index<=$2
   AND ${unsuspendedSql("b.world_id","b.player_id")}
  ORDER BY b.offer_code,b.audience_fit DESC LIMIT 129`,[worldId,index,start]);
 if(!pending.length){
  if(preparation)await tx.query("UPDATE ppw_sealed_commercial_offers SET status='UNAVAILABLE' WHERE world_id=$1 AND week_index=$2 AND status='PENDING'",[worldId,index]);
  return;
 }
 if(pending.length>128)throw new Error("Commercial bid batch exceeded");
 const context={worldId,worldSeed:pending[0]!.world_seed,year,week};
 const awards=awardSealedCommercialBids(pending,taken,aiBids,context);
 if(awards.length)await tx.query(`
  WITH signed AS (
   INSERT INTO ppw_commercial_deals(world_id,deal_id,promotion_id,kind,offer_code,
    status,baseline_income,agreed_income,baseline_reach,agreed_reach,
    start_week_index,end_week_index,source,exclusive_rights,airing_day,airing_hour,mandate_target,weekly_tv)
   SELECT $1,x.offer_id,x.promotion_id,x.kind,x.offer_code,'ACTIVE',
    CASE WHEN x.kind='BROADCAST' THEN p.weekly_media_income ELSE p.weekly_sponsor_income END,
    x.weekly_income,
    CASE WHEN x.kind='BROADCAST' THEN least(100,p.media_reach) END,
    CASE WHEN x.kind='BROADCAST' THEN least(100,p.media_reach+x.reach_increase) END,
    $4+1,$4+x.term_weeks,'HUMAN',true,x.airing_day,x.airing_hour,x.mandate_target,x.kind='BROADCAST' AND p.tier IN ('NATIONAL','GLOBAL')
   FROM jsonb_to_recordset($5::jsonb) AS x(offer_id text,promotion_id text,kind text,
    offer_code text,weekly_income bigint,reach_increase double precision,
    term_weeks integer,airing_day smallint,airing_hour smallint,mandate_target double precision)
   JOIN ppw_promotions p ON p.world_id=$1 AND p.promotion_id=x.promotion_id
   RETURNING deal_id,promotion_id,kind,agreed_income,agreed_reach,end_week_index
  ), amounts AS (
   SELECT promotion_id,
    max(agreed_income) FILTER(WHERE kind='BROADCAST') AS media,
    max(agreed_income) FILTER(WHERE kind='SPONSOR') AS sponsor,
    max(agreed_reach) FILTER(WHERE kind='BROADCAST') AS reach
   FROM signed GROUP BY promotion_id
  ), updated AS (
   UPDATE ppw_promotions p SET weekly_media_income=coalesce(amounts.media,p.weekly_media_income),
    weekly_sponsor_income=coalesce(amounts.sponsor,p.weekly_sponsor_income),
    media_reach=coalesce(amounts.reach,p.media_reach)
   FROM amounts WHERE p.world_id=$1 AND p.promotion_id=amounts.promotion_id
  )
  INSERT INTO ppw_ledger_events(world_id,year,week,event_type,payload)
  SELECT $1,$2,$3,'COMMERCIAL_DEAL_SIGNED',jsonb_build_object(
   'promotionId',promotion_id,'kind',kind,'dealId',deal_id,
   'income',agreed_income,'termWeeks',end_week_index-$4)
  FROM signed`,[worldId,year,week,start-1,JSON.stringify(awards)]);
 await tx.query(`
  UPDATE ppw_sealed_commercial_offers b SET status=CASE WHEN offer_id=ANY($3::text[]) THEN 'SIGNED'
   WHEN week_index<$2 THEN 'EXPIRED' ELSE 'UNAVAILABLE' END
  WHERE world_id=$1 AND week_index<=$2 AND status='PENDING'
   AND ($4::boolean OR ${unsuspendedSql("b.world_id","b.player_id")})`,
  [worldId,index,awards.map(offer=>offer.offer_id),preparation]);
}
