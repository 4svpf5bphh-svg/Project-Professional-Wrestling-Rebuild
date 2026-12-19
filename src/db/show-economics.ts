import {assessShowDelivery} from "../domain/show-delivery.js";
import {industryEraDemand,type EraMatch} from "../domain/industry-era.js";
import {recentPremiumCountSql} from "./premium-history-sql.js";
import {evolvePromotionPhilosophy,type Philosophy} from "../domain/promotion-house-style.js";
import {mediaDemandEffectSql,televisionGambitForDraftSql,televisionGambitDeliveredSql} from "./strategic-media.js";
import {broadcastHourSql} from "./broadcast-slot-sql.js";
import {televisionCampaignRating} from "../domain/television-gambits.js";
import {merchandiseSale,type MerchandisePerformer} from "../domain/merchandise.js";
import {crowdFollowingSql} from "./crowd-following.js";
/** Transactional original ticket/venue settlement, after certified card
 * scoring and CONTRACT_APPEARANCE_FEES, before publishing completed results.
 * Only a trusted World-locked resolver can call this. No player API.
 */
import type {SqlRows} from "./world-operations.js";
import {staffAlumnusSql,worldStaffWithAlumni} from "../domain/alumni-staff-catalog.js";
import {effectiveProductionCost,type ProductionLevel} from "../domain/staff-production.js";
import {evaluateStaffCoverage} from "../domain/staff-coverage.js";
import {appearancesFromSlots} from "../domain/card-participants.js";
import {eventProductionBudget} from "../domain/event-financial-preview.js";
import {distributorNetPpvRevenue,estimateViewersForRating,projectShowAudience} from "../domain/show-audience.js";
import {originalCompetitionFactor,originalShowSettlement,
 type Competitor,type LocalAudience,
 type ShowTier,type EventType,type TicketStrategy}
 from "../domain/legacy-show-economics.js";
export interface SettleShowInput{worldId:string;promotionId:string;showId:string;year:number;week:number;
 averageMatchRating:number;eraMatches?:readonly EraMatch[];certifiedBooking?:{titleShare:number;people:readonly string[];
  headliners:number;programmeHeat:number;titlePrestige:number};
 merchandiseAppearances?:ReadonlyMap<string,number>;
 deliveredProgramme?:Omit<Parameters<typeof assessShowDelivery>[0],"ticketStrategy"|"averageStars">;
}

export async function settleCompletedShowEconomics(tx:SqlRows,input:SettleShowInput){
 const rows=await tx.query<{
  seed:string|number;market_id:string|null;show_day:number|null;event_type:EventType|null;
  production_level:ProductionLevel|null;capacity_production_budget:boolean;current_broadcast_valuation:boolean;
  booking_class:"REGULAR"|"PREMIUM";media_demand_effect:number;tv_promotion_cost:number;
  tv_campaign_delivered:boolean|null;partner:string|null;
  booking_expected_demand:number|null;booking_ticket_yield:string|null;
  booking_snapshot_fingerprint:string|null;
  ticket_strategy:TicketStrategy|null;promotion_id:string;
  venue_market_id:string|null;home_market_id:string|null;
  capacity:number|null;weekly_hire_cost:string|null;venue_status:string|null;tier:ShowTier;
  media_reach:number|null;audience_potential:number|null;
  wrestling_interest:number|null;spending_index:number|null;
  awareness:number|null;live_strength:number|null;loyalty:number|null;
  booking_philosophy?:Philosophy|null;recent_premium?:number|null;recent_form?:{stars:number|string|null;crowd:number|string;previous:number|string}|null;commercial_support:string;resource_charged:boolean;show_completed:boolean;
  staff_grace_until_week_index:number|null;production_staff_id:string|null;production_alumnus:unknown;production_recent_ended_week:number|null;
 }>(`
 SELECT w.seed,d.market_id,d.show_day,d.event_type,d.ticket_strategy,d.booking_class,d.production_level,d.capacity_production_budget,d.current_broadcast_valuation,
  d.booking_expected_demand,d.booking_ticket_yield::text,
  d.booking_snapshot_fingerprint,${mediaDemandEffectSql("d")} AS media_demand_effect,
  coalesce(campaign.production_cost,0) AS tv_promotion_cost,
  CASE WHEN campaign.target_hour IS NOT NULL AND campaign.target_day=d.show_day
   AND campaign.target_hour=${broadcastHourSql("d","(($4::integer-1)*52+$5::integer-1)")}
   THEN ${televisionGambitDeliveredSql("campaign","d.world_id","d.draft_id","$6::double precision")}
  END AS tv_campaign_delivered,
  shared.promotion_b AS partner,
  p.promotion_id,p.home_market_id,p.tier,p.staff_grace_until_week_index,p.media_reach,p.booking_philosophy,
  CASE WHEN d.booking_class='PREMIUM' THEN ${recentPremiumCountSql("d.world_id","d.promotion_id","($4::integer-1)*52+$5::integer-1")} END AS recent_premium,
  -- MPR11.9 TV form: the promotion's own last six certified shows.
  (SELECT jsonb_build_object('crowd',avg(recent.crowd_response),'stars',avg(recent.stars),
    'previous',(array_agg(recent.crowd_response ORDER BY recent.year DESC,recent.week DESC,recent.show_id DESC))[1])
   FROM (SELECT prev.year,prev.week,prev.show_id,prev.crowd_response,
     (SELECT avg(f.rating_stars) FROM ppw_completed_match_report_facts f
      WHERE f.world_id=prev.world_id AND f.show_id=prev.show_id) AS stars
    FROM ppw_completed_shows prev
    WHERE prev.world_id=d.world_id AND prev.promotion_id=d.promotion_id
     AND (prev.year,prev.week)<(d.year,d.week)
    ORDER BY prev.year DESC,prev.week DESC,prev.show_id DESC LIMIT 6) recent
   HAVING count(*)>0) AS recent_form,
  (coalesce(p.weekly_media_income,0)+coalesce(p.weekly_sponsor_income,0))::text AS commercial_support,
  v.market_id AS venue_market_id,v.capacity,v.weekly_hire_cost,
  v.status AS venue_status,
  m.audience_potential,m.wrestling_interest,m.spending_index,
  local.awareness,local.live_strength,local.loyalty,
  prod.staff_id AS production_staff_id,prod.alumnus AS production_alumnus,
  (SELECT max(ended.ended_week_index) FROM ppw_staff_employments ended
    WHERE ended.world_id=d.world_id AND ended.promotion_id=d.promotion_id
     AND ended.role='PRODUCTION' AND ended.status='ENDED'
     AND ended.ended_week_index <= (d.year-1)*52+d.week-1
     AND ended.ended_week_index > (d.year-1)*52+d.week-5) AS production_recent_ended_week,
  (r.show_id IS NOT NULL) AS resource_charged,
  (cs.show_id IS NOT NULL) AS show_completed
 FROM ppw_booking_drafts d
 JOIN ppw_worlds w ON w.world_id=d.world_id AND w.phase='RESOLVING'
  AND w.year=$4 AND w.week=$5 AND w.show_economics_enabled
 JOIN ppw_promotions p ON p.world_id=d.world_id AND p.promotion_id=d.promotion_id
 LEFT JOIN LATERAL (
  SELECT employee.staff_id,${staffAlumnusSql("employee")} AS alumnus
  FROM ppw_staff_employments employee
  WHERE employee.world_id=d.world_id AND employee.promotion_id=d.promotion_id
   AND employee.role='PRODUCTION' AND employee.status='ACTIVE'
   AND employee.start_week_index <= (d.year-1)*52+d.week-1
   AND employee.expires_week_index >= (d.year-1)*52+d.week-1
  LIMIT 1) prod ON true
 LEFT JOIN LATERAL (${televisionGambitForDraftSql("d")}) campaign ON true
 LEFT JOIN ppw_shared_supershows shared ON shared.world_id=d.world_id AND shared.show_id=d.draft_id
  AND shared.promotion_a=d.promotion_id AND shared.status='SUBMITTED'
 LEFT JOIN ppw_venues v ON v.world_id=d.world_id AND v.venue_id=d.venue_id
 LEFT JOIN ppw_markets m ON m.world_id=d.world_id AND m.market_id=d.market_id
 LEFT JOIN ppw_promotion_market_states local ON local.world_id=d.world_id
  AND local.promotion_id=d.promotion_id AND local.market_id=d.market_id
 LEFT JOIN ppw_show_resolutions r ON r.world_id=d.world_id AND r.show_id=d.draft_id
  AND r.promotion_id=d.promotion_id
 LEFT JOIN ppw_completed_shows cs ON cs.world_id=d.world_id AND cs.show_id=d.draft_id
  AND cs.promotion_id=d.promotion_id
 WHERE d.world_id=$1 AND d.draft_id=$2 AND d.promotion_id=$3
  AND d.year=$4 AND d.week=$5 AND d.status='SUBMITTED'
 FOR UPDATE OF w`,
 [input.worldId,input.showId,input.promotionId,input.year,input.week,input.averageMatchRating]);
 if(rows.length!==1)throw new Error("Original show economics requires a submitted show");
 const x=rows[0]!;
 if(!x.show_completed||!x.resource_charged||x.venue_status!=="ACTIVE"||!x.market_id
  ||x.venue_market_id!==x.market_id||!x.home_market_id
  ||x.show_day===null||!x.event_type||!x.ticket_strategy
  ||x.capacity===null||x.weekly_hire_cost===null
  ||x.media_reach===null||x.audience_potential===null
  ||x.wrestling_interest===null||x.spending_index===null
  ||x.awareness===null||x.live_strength===null||x.loyalty===null||
  x.booking_expected_demand===null||x.booking_ticket_yield===null||
  !x.booking_snapshot_fingerprint||
  !Number.isFinite(input.averageMatchRating)||
  input.averageMatchRating<.5||input.averageMatchRating>5)
  throw new Error("Original show market, venue or ticket context not imported");
 // Booking's forecast is frozen when the player confirms Ready to Run.
 // A rival or wrestler profile change after that point cannot rewrite it.
 const expectedDemand=x.booking_expected_demand;
 const thisWeek=(input.year-1)*52+input.week-1;
 const eraBasisPoints=industryEraDemand(x.seed,thisWeek,input.eraMatches??[]);
 const adjustedDemand=Math.round(expectedDemand*(1+eraBasisPoints/10_000));
 const demandShift=Math.max(-.04,Math.min(.04,eraBasisPoints/10_000+x.media_demand_effect/100));
 const deliveredDemand=Math.max(100,Math.round(expectedDemand*(1+demandShift)));
 const slots=await tx.query<{payload:unknown}>(`
  SELECT payload FROM ppw_card_slots
  WHERE world_id=$1 AND draft_id=$2 ORDER BY position LIMIT 101`,
  [input.worldId,input.showId]);
 if(slots.length===0||slots.length>100)throw new Error("Invalid event attendance card");
 const everyone=new Set<string>();
 for(const p of appearancesFromSlots(slots.map(s=>s.payload)))everyone.add(p.personId);
 if(everyone.size<2||everyone.size>100)throw new Error("No valid event talent roster");
 const booking=input.certifiedBooking;
 const ids=[...new Set([...(booking?.people??[]),...(input.merchandiseAppearances?.keys()??[])])];
 if(ids.length>100)throw new Error("Certified show commercial cast exceeded bounds");
 const cast=ids.length?await tx.query<{
  person_id:string;tenure:number|null;homegrown:boolean;star:boolean;merchandise:MerchandisePerformer|null;
 }>(`
 SELECT p.person_id,terms.tenure,(p.career_stage='PROSPECT' OR p.recognition<45) AS homegrown,
  p.popularity>=75 AS star,
  CASE WHEN terms.eligible THEN jsonb_build_object('personId',p.person_id,
   'overness',coalesce(p.overness,coalesce(p.popularity,50)*.55+coalesce(p.momentum,50)*.45),
   'recognition',coalesce(p.recognition,50),'gimmickReception',coalesce(p.gimmick_reception,50),
   'momentum',coalesce(p.momentum,50),'recentFollowing',${crowdFollowingSql("fan","$3")}) END AS merchandise
 FROM ppw_people p
 LEFT JOIN LATERAL (
  SELECT min(c.start_week_index) FILTER(WHERE c.promotion_id=$2) AS tenure,
   bool_or(c.status='SIGNED' AND c.expires_week_index>=$3) AS eligible
  FROM ppw_contracts c WHERE c.world_id=p.world_id AND c.person_id=p.person_id
   AND (c.promotion_id=$2 OR c.promotion_id=$5) AND c.start_week_index<=$3
 ) terms ON true
 LEFT JOIN ppw_crowd_following fan ON (fan.world_id,fan.promotion_id,fan.person_id,fan.context)
  =(p.world_id,$2,p.person_id,'MATCH')
 WHERE p.world_id=$1 AND p.person_id=ANY($4::text[]) ORDER BY p.person_id`,
 [input.worldId,input.promotionId,thisWeek,ids,x.partner]):[];
 const philosophy=booking&&!x.partner?(()=>{
  const booked=cast.filter(p=>booking.people.includes(p.person_id)&&p.tenure!==null);
  const share=(filter:(p:typeof booked[number])=>boolean)=>100*booked.filter(filter).length/Math.max(1,booking.people.length);
  return evolvePromotionPhilosophy(x.booking_philosophy??null,{
   homegrown:share(p=>p.tenure!<=thisWeek-8&&p.homegrown),loyalty:share(p=>p.tenure!<=thisWeek-26),
   stars:share(p=>p.tenure!>thisWeek-8&&p.star),
   prestige:input.certifiedBooking!.titleShare*100,quality:input.averageMatchRating*20,
  });
 })():null;
 const local:LocalAudience={awareness:x.awareness,liveStrength:x.live_strength,loyalty:x.loyalty};
 // Rival capacity is shared across the World, not promotion-private. This
 // single week-scoped query gathers ONLY the competition projection.
 const rivals=await tx.query<{
  show_id:string;promotion_id:string;market_id:string|null;show_day:number|null;
  media_reach:number|null;awareness:number|null;
  live_strength:number|null;loyalty:number|null;
 }>(`
 SELECT d.draft_id AS show_id,d.promotion_id,d.market_id,d.show_day,
   p.media_reach,l.awareness,l.live_strength,l.loyalty
 FROM ppw_booking_drafts d
 JOIN ppw_promotions p ON p.world_id=d.world_id AND p.promotion_id=d.promotion_id
 LEFT JOIN ppw_promotion_market_states l ON l.world_id=d.world_id
  AND l.promotion_id=d.promotion_id AND l.market_id=d.market_id
 WHERE d.world_id=$1 AND d.year=$2 AND d.week=$3
  AND d.status='SUBMITTED' AND p.lifecycle='ACTIVE'
 ORDER BY d.promotion_id,d.draft_id LIMIT 129`,
 [input.worldId,input.year,input.week]);
 if(rivals.length>128 || rivals.some(r=>!r.market_id||r.show_day===null||
  r.media_reach===null||r.awareness===null||r.live_strength===null||r.loyalty===null))
  throw new Error("Missing World-wide competitor market context");
 const competitors:Competitor[]=rivals.map(r=>({
  showId:r.show_id,promotionId:r.promotion_id,marketId:r.market_id!,
  day:r.show_day!,mediaReach:r.media_reach!,
  local:{awareness:r.awareness!,liveStrength:r.live_strength!,loyalty:r.loyalty!},
 }));
 if(!competitors.some(r=>r.showId===input.showId&&r.promotionId===input.promotionId))
  throw new Error("Current show missing from World competition");
 const factor=originalCompetitionFactor({
  showId:input.showId,promotionId:input.promotionId,marketId:x.market_id,
  day:x.show_day,mediaReach:x.media_reach,local},competitors.filter(c=>c.promotionId!==x.partner));
 // Appearance cost is already debited by the World resource-charge step.
 // Count it for event profitability but NEVER pay it again.
 const appearance=await tx.query<{amount:string;promotion_id:string}>(`
  SELECT coalesce(sum(CASE WHEN event_type='TALENT_SHARING_FEE' THEN greatest(0,-(payload->>'amount')::bigint)
   ELSE (payload->>'amount')::bigint END),0)::text AS amount,payload->>'promotionId' AS promotion_id
  FROM ppw_ledger_events WHERE world_id=$1 AND year=$2 AND week=$3
   AND event_type IN ('CONTRACT_APPEARANCE_FEES','TALENT_SHARING_FEE')
   AND payload->>'showId'=$4 AND (payload->>'promotionId'=$5 OR payload->>'promotionId'=$6)
  GROUP BY payload->>'promotionId'`,
  [input.worldId,input.year,input.week,input.showId,input.promotionId,x.partner]);
 const original=originalShowSettlement({seed:x.seed,showId:input.showId,
  expectedDemand:deliveredDemand,competitionFactor:factor,capacity:x.capacity,
  ticketYield:Number(x.booking_ticket_yield),
  venueCost:Number(x.weekly_hire_cost),tier:x.tier,eventType:x.event_type,
  participants:everyone.size,away:x.market_id!==x.home_market_id,
  appearanceFees:appearance.reduce((total,a)=>total+Number(a.amount),0)});
 const employee=x.production_staff_id===null?null:
  worldStaffWithAlumni(x.seed,[],x.production_alumnus?[x.production_alumnus]:[]).find(s=>s.staffId===x.production_staff_id)??null;
 if(x.production_staff_id&&!employee)
  throw new Error("Unknown assigned World production employee");
 const programmeDelivery=input.deliveredProgramme?assessShowDelivery({...input.deliveredProgramme,
  ticketStrategy:x.ticket_strategy,productionLevel:x.production_level??undefined,averageStars:input.averageMatchRating}):null;
 const audience=input.deliveredProgramme?.programme.format==="LIVE"?
  {format:null,householdRating:null,estimatedViewers:null,ppvBuys:null}:
  projectShowAudience({tier:x.tier,
  eventType:x.booking_class==="PREMIUM"?"MAJOR":"REGULAR",
  mediaReach:x.media_reach,awareness:x.awareness,liveStrength:x.live_strength,
  loyalty:x.loyalty,wrestlingInterest:x.wrestling_interest,
  expectedDemand:adjustedDemand,averageMatchRating:input.averageMatchRating,
  audienceLossPercent:programmeDelivery?.audienceLossPercent,
  ...(input.deliveredProgramme&&x.booking_class!=="PREMIUM"?{tvForm:{
   averageStars:input.averageMatchRating,crowd:input.deliveredProgramme.crowd,
   recent:x.recent_form&&x.recent_form.stars!==null?{averageStars:Number(x.recent_form.stars),
    crowd:Number(x.recent_form.crowd),previousCrowd:Number(x.recent_form.previous)}:null}}:{}),
  ...(input.certifiedBooking&&x.booking_class==="PREMIUM"?{premiumBooking:{
   headliners:input.certifiedBooking.headliners,programmeHeat:input.certifiedBooking.programmeHeat,
   titlePrestige:input.certifiedBooking.titlePrestige,recentEvents:x.recent_premium??0,
  }}:{})});
 const campaignAudience=audience.householdRating!==null&&x.tv_campaign_delivered!==null?
  televisionCampaignRating(audience.householdRating,x.tv_campaign_delivered):null;
 const ppvRevenue=distributorNetPpvRevenue(x.tier,audience.ppvBuys,!x.current_broadcast_valuation);
 const productionBudget=eventProductionBudget(x.tier,x.event_type,original.venueCost,
  Math.round(Math.min(x.capacity,expectedDemand)*Number(x.booking_ticket_yield)),
  Number(x.commercial_support),x.production_level??undefined,x.capacity_production_budget?x.capacity:undefined);
 const prodCoverage=employee?null:evaluateStaffCoverage({
  tier:x.tier,
  weekIndex:thisWeek,
  staffGraceUntilWeekIndex:x.staff_grace_until_week_index??null,
  activeRoles:[],
  recentVacancies:x.production_recent_ended_week===null?[]:[{role:"PRODUCTION",endedWeekIndex:x.production_recent_ended_week}],
 });
 const production=effectiveProductionCost(productionBudget,employee,prodCoverage?.productionSurchargeRate??0).cost+x.tv_promotion_cost;
 const sale=merchandiseSale(input.merchandiseAppearances?.size?original.attendance:0,x.media_reach,
  cast.flatMap(p=>p.merchandise&&input.merchandiseAppearances?.has(p.person_id)?
   [{...p.merchandise,spotlight:input.merchandiseAppearances.get(p.person_id)}]:[]),"LIVE");
 const savedProduction=original.productionCost-production;
 const quote={...original,expectedDemand,productionCost:production,
  ...(audience.ppvBuys===null?{}:{ppvRevenue}),
  ...(sale.gross>0?{merchandiseGross:sale.gross,merchandiseCost:sale.cost}:{}),
  totalCost:original.totalCost-savedProduction+sale.cost,
  netResult:original.netResult+savedProduction+ppvRevenue+sale.gross-sale.cost,
  incrementalCash:original.incrementalCash+savedProduction+ppvRevenue+sale.gross-sale.cost};
 const inserted=await tx.query<{show_id:string}>(`
 INSERT INTO ppw_show_economics(world_id,show_id,promotion_id,year,week,
  attendance,expected_demand,gate_revenue,venue_cost,production_cost,travel_cost,
  appearance_fees,total_cost,net_result,incremental_cash,average_match_rating,
  audience_format,tv_household_rating,estimated_viewers,ppv_buys,ppv_revenue,
  tv_campaign_delivered,tv_campaign_rating_change,era_demand_basis_points,merchandise_gross,merchandise_cost,programme_delivery)
 VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27::jsonb)
 RETURNING show_id`,
 [input.worldId,input.showId,input.promotionId,input.year,input.week,
  quote.attendance,quote.expectedDemand,quote.gateRevenue,quote.venueCost,
  quote.productionCost,quote.travelCost,quote.appearanceFees,quote.totalCost,
  quote.netResult,quote.incrementalCash,input.averageMatchRating,
  audience.format,campaignAudience?.rating??audience.householdRating,
  campaignAudience?estimateViewersForRating(campaignAudience.rating):audience.estimatedViewers,
  audience.ppvBuys,audience.ppvBuys===null?null:ppvRevenue,
  x.tv_campaign_delivered,campaignAudience?.change??null,eraBasisPoints,sale.gross,sale.cost,programmeDelivery===null?null:JSON.stringify(programmeDelivery)]);
 if(inserted.length!==1)throw new Error("Event economics result not recorded");
 // Store one total receipt and issue itemized cash postings for the two
 // promotions. The canonical promotion receives each odd dollar.
 const participants=x.partner?[input.promotionId,x.partner]:[input.promotionId];
 const items=participants.map((promotionId,index)=>{
  const split=(amount:number)=>participants.length===1?amount:index===0?Math.ceil(amount/2):Math.floor(amount/2);
  const gateRevenue=split(quote.gateRevenue),venueCost=split(quote.venueCost);
  const productionCost=split(quote.productionCost),travelCost=split(quote.travelCost);
  const ppv=split(ppvRevenue);
  const merchandiseGross=split(sale.gross),merchandiseCost=split(sale.cost);
  const appearanceFees=Number(appearance.find(r=>r.promotion_id===promotionId)?.amount??0);
  const incrementalCash=gateRevenue+ppv-venueCost-productionCost-travelCost+merchandiseGross-merchandiseCost;
  return {promotionId,showId:input.showId,gateRevenue,venueCost,productionCost,travelCost,appearanceFees,
   incrementalCash,eventNet:incrementalCash-appearanceFees,attendance:quote.attendance,
   venueCapacity:x.capacity,competitiveDemand:Math.round(deliveredDemand*factor),
   ...(merchandiseGross?{merchandiseGross,merchandiseCost,merchandiseExposure:split(quote.attendance),
    merchandiseSellers:sale.sellers.map(seller=>({...seller,amount:split(seller.amount)})).filter(s=>s.amount>0)}:{}),
   ...(audience.ppvBuys===null?{}:{ppvRevenue:ppv}),
   ...(x.partner?{sharedEvent:true}:{})};
 });
 const paid=await tx.query<{promotion_id:string}>(`
  WITH items AS (SELECT value AS payload FROM jsonb_array_elements($4::jsonb)),
  certified AS (
   UPDATE ppw_shared_supershows SET status='CERTIFIED' WHERE world_id=$1 AND show_id=$5 AND status='SUBMITTED'
  ),
  paid AS (
   UPDATE ppw_promotions p SET cash=cash+(items.payload->>'incrementalCash')::bigint,
    booking_philosophy=COALESCE($6::jsonb,p.booking_philosophy)
   FROM items WHERE p.world_id=$1 AND p.promotion_id=items.payload->>'promotionId' AND p.lifecycle='ACTIVE'
   RETURNING p.promotion_id,items.payload
  )
  INSERT INTO ppw_ledger_events(world_id,year,week,event_type,payload)
  SELECT $1,$2,$3,'SHOW_EVENT_ECONOMICS',payload FROM paid
  RETURNING payload->>'promotionId' AS promotion_id`,
  [input.worldId,input.year,input.week,JSON.stringify(items),input.showId,philosophy?JSON.stringify(philosophy):null]);
 if(paid.length!==participants.length)throw new Error("Show income promotion is not active");
 return quote;
}
