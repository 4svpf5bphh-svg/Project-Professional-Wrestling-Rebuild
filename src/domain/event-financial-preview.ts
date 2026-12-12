import {originalExpectedDemand,originalProductionCost,originalTicketYield,originalTravelCost,
 type ShowTier,type StarPull,type TicketContext} from "./legacy-show-economics.js";
import {distributorNetPpvRevenue,projectShowAudience,type PremiumBookingDemand} from "./show-audience.js";
import {effectiveProductionCost,productionMultipliers,type ProductionLevel} from "./staff-production.js";
import type {WorldStaffMember} from "./world-staff.js";
import {merchandiseSale,type MerchandisePerformer} from "./merchandise.js";

export interface EventFinanceContext extends Omit<TicketContext,"people"|"day"|"promotionId"> {
 tier:ShowTier;
 capacity:number;
 weeklyHireCost:number;
 away:boolean;
 premium?:boolean;
 commercialSupport?:number;
 recentPremiumEvents?:number;
 legacyProductionBudget?:boolean;
 legacyBroadcastValuation?:boolean;
}

/** Larger rooms need more staging, load-in and production crew, even
 * when some seats go unsold. Compact rooms keep a workable base package. */
export const productionVenueScale:Readonly<Record<ShowTier,{includedSeats:number;perSeat:number;maximum:number}>>={
 LOCAL:{includedSeats:550,perSeat:9,maximum:18000},
 INDEPENDENT:{includedSeats:1050,perSeat:13,maximum:52000},
 RISING:{includedSeats:1600,perSeat:15,maximum:70000},
 NATIONAL:{includedSeats:2800,perSeat:17,maximum:102000},
 GLOBAL:{includedSeats:6500,perSeat:13,maximum:85000},
};

export function venueProductionCrew(tier:ShowTier,capacity:number){
 const {includedSeats,perSeat,maximum}=productionVenueScale[tier];
 return Math.min(maximum,Math.max(0,capacity-includedSeats)*perSeat);
}

/** A scaled production package uses the booked venue's earning capacity
 * and part of the current signed commercial support. A change in standing
 * alone cannot force the full tier package before the reach catches up. */
export function eventProductionBudget(tier:ShowTier,eventType:TicketContext["eventType"],
 venueCost:number,gateCapacity:number,commercialSupport:number,level:ProductionLevel="STANDARD",capacity?:number){
 const full=originalProductionCost(tier,eventType);
 const multiplier=productionMultipliers[level];
 const crew=capacity===undefined?0:venueProductionCrew(tier,capacity);
 if(tier!=="GLOBAL"&&tier!=="NATIONAL"&&tier!=="RISING")return Math.round((full+crew)*multiplier);
 const floor={GLOBAL:.52,NATIONAL:.60,RISING:.75}[tier];
 const supported=(gateCapacity-venueCost)*.75+Math.max(0,commercialSupport)*.45;
 return Math.round((Math.max(full*floor,Math.min(full,supported))+crew)*multiplier);
}

/** A ticket scenario before rival bookings and certified attendance variation.
 * Forecasts never run the settlement RNG or post financial transactions. */
export function previewEventFinances(context:EventFinanceContext,options:{
 people:readonly StarPull[];
 participants:number;
 appearanceFees:number;
 producer?:Pick<WorldStaffMember,"role"|"craft">|null;
 productionSurchargeRate?:number;
 gateDemandFactor?:number;
 frozenDemand?:number|null;
 frozenTicketYield?:number|null;
 premiumBooking?:PremiumBookingDemand;
 merchandisePerformers?:readonly MerchandisePerformer[];
}){
 const {eventType,ticketStrategy,tier,capacity,weeklyHireCost,away,market}=context;
 const demand=options.frozenDemand??originalExpectedDemand({...context,day:1,promotionId:"",
  people:options.people});
 const ticketYield=options.frozenTicketYield??originalTicketYield(ticketStrategy,market.spendingIndex);
 const attendance=Math.min(capacity,Math.round(demand*(options.gateDemandFactor??1)));
 const gate=Math.round(attendance*ticketYield);
 const production=effectiveProductionCost(eventProductionBudget(tier,eventType,
  weeklyHireCost,Math.round(Math.min(capacity,demand)*ticketYield),context.commercialSupport??0,context.productionLevel,context.legacyProductionBudget?undefined:capacity),options.producer??null,options.productionSurchargeRate??0).cost;
 const travel=originalTravelCost(tier,options.participants,away);
 const costs=weeklyHireCost+production+travel+options.appearanceFees;
 // Gate receipts round to the nearest dollar at settlement.
 const buys=(context.premium??eventType==="MAJOR")?projectShowAudience({
  tier,eventType:"MAJOR",mediaReach:context.mediaReach,awareness:context.local.awareness,
  liveStrength:context.local.liveStrength,loyalty:context.local.loyalty,
  wrestlingInterest:market.wrestlingInterest,expectedDemand:demand,averageMatchRating:2.5,
  premiumBooking:options.premiumBooking??{headliners:Math.max(25,...options.people.map(p=>p.recognition*.53+p.popularity*.47)),
   programmeHeat:0,titlePrestige:context.titlePrestige??0,recentEvents:context.recentPremiumEvents??0}
 }).ppvBuys:null;
 const ppv=distributorNetPpvRevenue(tier,buys,context.legacyBroadcastValuation);
 const merchandise=options.merchandisePerformers===undefined?null:
  merchandiseSale(attendance,context.mediaReach,options.merchandisePerformers,"LIVE");
 const netMerchandise=merchandise?merchandise.gross-merchandise.cost:0;
 const selling=merchandise?merchandiseSale(capacity,context.mediaReach,options.merchandisePerformers!,"LIVE"):null;
 const yieldPerAttendee=ticketYield+netMerchandise/Math.max(1,attendance);
 const breakEven=Math.max(0,Math.ceil((costs-ppv-.5)/yieldPerAttendee));
 return {demand,attendance,gate,production,travel,costs:costs+(merchandise?.cost??0),breakEven,
  net:gate+ppv-costs+netMerchandise,selloutNet:Math.round(capacity*ticketYield)+ppv-costs+
   (selling?selling.gross-selling.cost:0),ticketYield,ppv,buys,...(merchandise?{merchandise}:{})};
}
