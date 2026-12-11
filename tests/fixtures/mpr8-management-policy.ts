import {previewEventFinances} from "../../src/domain/event-financial-preview.js";
import type {EventType,ShowTier} from "../../src/domain/legacy-show-economics.js";
import {withWorldTransaction,type TransactionPool} from "../../src/db/transaction.js";

/** Disposable management comparison. Change only legal logistics on the
 * targeted company's open AI plan, before commercial freeze or clearance. */
export function applyRecklessManagement(pool:TransactionPool,world:string,year:number,week:number){
 return withWorldTransaction(pool,async tx=>{
  const [show]=await tx.query<{
   draft_id:string;market_id:string;venue_id:string;home:string;cash:number;
   tier:ShowTier;reach:number;event_type:EventType|null;support:number;overhead:number;healthy:boolean;
   cast:{recognition:number;popularity:number;presentation:number;fee:number}[];
  }>(`
   SELECT d.draft_id,v.market_id,d.venue_id,p.home_market_id AS home,p.cash::float8 AS cash,
    p.tier,p.media_reach AS reach,d.event_type,p.weekly_fixed_overhead::float8 AS overhead,
    (p.weekly_media_income+p.weekly_sponsor_income)::float8 AS support,p.financial_distress='HEALTHY' AS healthy,
    (SELECT jsonb_agg(jsonb_build_object('recognition',ppl.recognition,'popularity',ppl.popularity,
     'presentation',ppl.presentation,'fee',c.appearance_fee)) FROM (
      SELECT DISTINCT ON (participant->>'personId') participant FROM ppw_card_slots s
      CROSS JOIN LATERAL jsonb_array_elements(s.payload->'participants') participant
      WHERE s.world_id=d.world_id AND s.draft_id=d.draft_id AND s.kind='MATCH'
      ORDER BY participant->>'personId'
     ) slots JOIN ppw_people ppl ON ppl.world_id=d.world_id AND ppl.person_id=participant->>'personId'
     JOIN ppw_contracts c ON c.world_id=d.world_id AND c.contract_id=participant->>'contractId') AS cast
   FROM ppw_booking_drafts d JOIN ppw_promotions p USING(world_id,promotion_id)
   JOIN ppw_venues v USING(world_id,venue_id)
   WHERE d.world_id=$1 AND d.year=$2 AND d.week=$3 AND d.promotion_id='promotion-2'
    AND d.booking_class='REGULAR' AND d.booking_origin='AI' AND d.status='SUBMITTED'
    AND d.booking_expected_demand IS NULL AND d.booking_ticket_yield IS NULL
   FOR UPDATE OF d
  `,[world,year,week]);
  if(!show||!show.healthy)return null;
  const venues=await tx.query<{
   venue_id:string;market_id:string;capacity:number;hire:number;
   spendingIndex:number;audiencePotential:number;wrestlingInterest:number;
   awareness:number;liveStrength:number;loyalty:number;
  }>(`
   SELECT v.venue_id,v.market_id,v.capacity,v.weekly_hire_cost::float8 AS hire,
    m.spending_index AS "spendingIndex",m.audience_potential AS "audiencePotential",
    m.wrestling_interest AS "wrestlingInterest",local.awareness,local.loyalty,local.live_strength AS "liveStrength"
   FROM ppw_booking_drafts d JOIN ppw_venues v ON v.world_id=d.world_id AND v.status='ACTIVE'
   JOIN ppw_markets m ON (m.world_id,m.market_id)=(v.world_id,v.market_id)
   JOIN ppw_promotion_market_states local ON (local.world_id,local.promotion_id,local.market_id)=
    (d.world_id,d.promotion_id,v.market_id)
   WHERE d.world_id=$1 AND d.draft_id=$2 AND v.capacity>0 AND v.weekly_hire_cost IS NOT NULL
    AND NOT EXISTS(SELECT 1 FROM ppw_booking_drafts held WHERE held.world_id=d.world_id
     AND (held.year,held.week,held.show_day)=(d.year,d.week,d.show_day) AND held.venue_id=v.venue_id
     AND held.status='SUBMITTED' AND held.draft_id<>d.draft_id)
   ORDER BY v.venue_id LIMIT 256
  `,[world,show.draft_id]);
  const options={people:show.cast,participants:show.cast.length,
   appearanceFees:show.cast.reduce((sum,p)=>sum+p.fee,0)};
  const affordable=venues.flatMap(venue=>{
   const quote=previewEventFinances({tier:show.tier,marketId:venue.market_id,
    eventType:show.event_type??"REGULAR",market:venue,local:venue,mediaReach:show.reach,
    capacity:venue.capacity,weeklyHireCost:venue.hire,premium:false,commercialSupport:show.support,
    away:venue.market_id!==show.home,ticketStrategy:"PRESTIGE",productionLevel:"PREMIUM"},options);
   return show.cash-4*show.overhead>=quote.costs?[{venue,net:quote.net}]:[];
  });
  const road=week%2===0?affordable.filter(({venue})=>venue.market_id!==show.home)
   .sort((a,b)=>a.net-b.net)[0]:undefined;
  const local=affordable.filter(({venue})=>venue.market_id===show.market_id)
   .sort((a,b)=>b.venue.hire-a.venue.hire)[0];
  const selected=(road??local)?.venue;
  if(!selected)return null;
  await tx.query(`
   UPDATE ppw_booking_drafts SET venue_id=$3,market_id=$4,ticket_strategy='PRESTIGE',production_level='PREMIUM'
   WHERE world_id=$1 AND draft_id=$2
  `,[world,show.draft_id,selected.venue_id,selected.market_id]);
  return {year,week,road:selected.market_id!==show.home};
 });
}
