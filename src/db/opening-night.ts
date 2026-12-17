import {COMMERCIAL_COMPANIES} from "../domain/commercial-offers.js";
import {composeConfirmedSigningNews,type WorldNewsStory} from "./world-news.js";
import type {SqlRows} from "./world-operations.js";

export type OpeningBid={
 category:"TALENT"|"STAFF"|"BROADCAST"|"SPONSOR";
 name:string;
 status:"ACCEPTED"|"SIGNED"|"REJECTED"|"UNAVAILABLE"|"EXPIRED"|"WITHDRAWN";
 amount?:number;
 weeks?:number;
 start?:number;
 family?:"EXCLUSIVE"|"LIMITED_NON_EXCLUSIVE"|"ONE_OFF";
 dates?:number;
 guarantee?:number;
 appearance?:number;
 bonus?:number;
 rival?:string;
};

export type OpeningReport={
 bids:OpeningBid[];
 bidCount:number;
 cash:number;
 payroll:number;
 broadcastDay:number|null;
 broadcastHour:number|null;
};

export type OpeningStory=Pick<WorldNewsStory,"key"|"title"|"summary"|"promotionId"|"promotionName"|"desk"|"certainty">;

/** Snapshots only this transaction's preparation receipts. Competitive Week 1
 * shares the numeric index, so later bids must never change the opening report.
 */
export async function recordOpeningNight(tx:SqlRows,worldId:string){
 const founders=await tx.query<{
  promotion_id:string;name:string;cash:number;payroll:number;broadcast_day:number|null;broadcast_hour:number|null;
  broadcaster:string|null;sponsor:string|null;signings:{eventId:string;personName:string;headliner:boolean}[];
  bid_count:number;bids:(OpeningBid&{code?:string})[];
 }>(`
  WITH talent AS (
   SELECT b.promotion_id,b.offer_id,b.person_id,b.terms,b.status,n.name
   FROM ppw_contract_offers b JOIN ppw_people n USING(world_id,person_id)
   JOIN ppw_founding_promotions f USING(world_id,promotion_id)
   WHERE b.world_id=$1 AND b.submitted_week_index=0 AND NOT b.ai_bid AND b.source_contract_id IS NULL
  ), outcomes AS (
   SELECT t.promotion_id,t.offer_id,'TALENT' AS category,t.status,
    jsonb_strip_nulls(jsonb_build_object('category','TALENT','name',t.name,'status',t.status,
    'start',c.start_week_index,'weeks',c.expires_week_index-c.start_week_index+1,
    'family',c.family,'dates',c.date_entitlement,'guarantee',c.weekly_guarantee,'appearance',c.appearance_fee,
    'bonus',c.signing_bonus,'rival',rival.name)) AS bid
   FROM talent t LEFT JOIN ppw_contracts c ON c.world_id=$1 AND c.contract_id='offer:'||t.offer_id
   LEFT JOIN LATERAL (
    SELECT p.name FROM talent other JOIN ppw_promotions p ON p.world_id=$1 AND p.promotion_id=other.promotion_id
    WHERE t.status='REJECTED' AND other.person_id=t.person_id AND other.promotion_id<>t.promotion_id
     AND other.status='ACCEPTED' ORDER BY p.promotion_id LIMIT 1
   ) rival ON true
   UNION ALL
   SELECT b.promotion_id,b.offer_id,'STAFF',b.status,jsonb_strip_nulls(jsonb_build_object(
    'category','STAFF','name',b.staff_name,'status',b.status,'amount',e.weekly_salary,'weeks',e.term_weeks))
   FROM ppw_sealed_staff_offers b LEFT JOIN ppw_staff_employments e
    ON e.world_id=b.world_id AND e.employment_id=b.offer_id
   WHERE b.world_id=$1 AND b.week_index=0
   UNION ALL
   SELECT b.promotion_id,b.offer_id,b.kind,b.status,jsonb_strip_nulls(jsonb_build_object(
    'category',b.kind,'code',b.offer_code,'status',b.status,
    'amount',d.agreed_income,'weeks',d.end_week_index-d.start_week_index+1))
   FROM ppw_sealed_commercial_offers b LEFT JOIN ppw_commercial_deals d
    ON d.world_id=b.world_id AND d.deal_id=b.offer_id
   WHERE b.world_id=$1 AND b.week_index=0
  )
  SELECT f.promotion_id,p.name,p.cash::float8,
   coalesce((SELECT sum((e.payload->>'amount')::bigint) FROM ppw_ledger_events e
    WHERE e.world_id=f.world_id AND e.year=1 AND e.week=1 AND e.event_type='FOUNDING_PREPARATION_PAID'
     AND e.payload->>'promotionId'=f.promotion_id),0)::float8 AS payroll,
   tv.offer_code AS broadcaster,tv.airing_day AS broadcast_day,tv.airing_hour AS broadcast_hour,
   sponsor.offer_code AS sponsor,
   (SELECT count(*)::int FROM outcomes b WHERE b.promotion_id=f.promotion_id) AS bid_count,
   coalesce((SELECT jsonb_agg(recent.bid ORDER BY recent.category,recent.offer_id) FROM (
    SELECT b.category,b.offer_id,b.bid FROM outcomes b WHERE b.promotion_id=f.promotion_id
    ORDER BY (b.status IN ('SIGNED','ACCEPTED')) DESC,(b.category<>'TALENT') DESC,b.offer_id LIMIT 24
   ) recent),'[]') AS bids,
   coalesce((SELECT jsonb_agg(s.signing ORDER BY s.popularity DESC NULLS LAST,s.event_id) FROM (
    SELECT e.event_id,n.popularity,jsonb_build_object('eventId',e.event_id::text,'personName',n.name,
     'headliner',coalesce(greatest(n.popularity,n.recognition)>=75,false)) AS signing
    FROM ppw_ledger_events e JOIN talent t ON t.offer_id=e.payload->>'offerId'
    JOIN ppw_people n ON n.world_id=e.world_id AND n.person_id=t.person_id
    WHERE e.world_id=f.world_id AND e.year=1 AND e.week=1 AND e.event_type='CONTRACT_SIGNED'
     AND t.promotion_id=f.promotion_id
    ORDER BY n.popularity DESC NULLS LAST,e.event_id LIMIT 4
   ) s),'[]') AS signings
  FROM ppw_founding_promotions f JOIN ppw_promotions p USING(world_id,promotion_id)
  LEFT JOIN ppw_commercial_deals tv ON (tv.world_id,tv.promotion_id)=(f.world_id,f.promotion_id)
   AND tv.kind='BROADCAST' AND tv.status='ACTIVE' AND 0 BETWEEN tv.start_week_index AND tv.end_week_index
  LEFT JOIN ppw_commercial_deals sponsor ON (sponsor.world_id,sponsor.promotion_id)=(f.world_id,f.promotion_id)
   AND sponsor.kind='SPONSOR' AND sponsor.status='ACTIVE' AND 0 BETWEEN sponsor.start_week_index AND sponsor.end_week_index
  WHERE f.world_id=$1 ORDER BY f.promotion_id`,[worldId]);
 const reports=founders.map(f=>({
  promotion_id:f.promotion_id,
  report:{bids:f.bids.map(({code,...bid})=>({...bid,name:code?(COMMERCIAL_COMPANIES[code]?.name??code):bid.name})),
   bidCount:f.bid_count,cash:f.cash,payroll:f.payroll,broadcastDay:f.broadcast_day,broadcastHour:f.broadcast_hour} satisfies OpeningReport,
 }));
 const publicStories:OpeningStory[]=founders.flatMap(f=>{
  const broadcaster=f.broadcaster&&COMMERCIAL_COMPANIES[f.broadcaster]?.name;
  const sponsor=f.sponsor&&COMMERCIAL_COMPANIES[f.sponsor]?.name;
  const stories=composeConfirmedSigningNews(f.signings.map(signing=>({
   ...signing,eventType:"CONTRACT_SIGNED",promotionId:f.promotion_id,promotionName:f.name,
  })));
  const lead=stories[0];
  return [{
   key:"opening:show:"+f.promotion_id,desk:"OFFICIAL",certainty:"CONFIRMED",
   promotionId:f.promotion_id,promotionName:f.name,
   title:broadcaster?f.name+" opens on "+broadcaster:f.name+" opens with a house show",
   summary:broadcaster?"The broadcast agreement starts in Week 1. The opening card is still to be booked.":
    "Week 1 booking is open. With no TV agreement in place, the promotion starts in front of a live crowd.",
  },...sponsor?[{
   key:"opening:sponsor:"+f.promotion_id,desk:"OFFICIAL" as const,certainty:"CONFIRMED" as const,
   promotionId:f.promotion_id,promotionName:f.name,title:sponsor+" partners with "+f.name,
   summary:"The confirmed sponsorship begins in Week 1.",
  }]:[],...stories.map(({showId,sourceKind,rumourSubject,...story})=>story),
   ...lead?[{
    key:"opening:editorial:"+f.promotion_id,desk:"DIRT" as const,certainty:"SPECULATION" as const,
    promotionId:f.promotion_id,promotionName:f.name,title:"Where does the new signing fit on the card?",
    summary:lead.title+". Will the promotion give its new arrival a spotlight straight away? No match has been announced.",
   }]:[]];
 });
 await tx.query(`WITH reports AS (
  UPDATE ppw_founding_promotions f SET opening_report=x.report
  FROM jsonb_to_recordset($2::jsonb) AS x(promotion_id text,report jsonb)
  WHERE f.world_id=$1 AND f.promotion_id=x.promotion_id
 )
 UPDATE ppw_worlds SET opening_news=$3::jsonb WHERE world_id=$1`,
 [worldId,JSON.stringify(reports),JSON.stringify(publicStories)]);
}
