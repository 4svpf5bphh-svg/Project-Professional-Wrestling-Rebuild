import {originalExpectedDemand,originalProductionCost,originalTicketYield,originalTravelCost,
 type ShowTier,type StarPull,type TicketContext} from "./legacy-show-economics.js";
import {staffedProductionCost} from "./staff-production.js";
import type {WorldStaffMember} from "./world-staff.js";

export interface EventFinanceContext extends Omit<TicketContext,"people"|"day"|"promotionId"> {
 tier:ShowTier;
 capacity:number;
 weeklyHireCost:number;
 away:boolean;
}

/** A ticket scenario before rival bookings and certified attendance variation.
 * Forecasts never run the settlement RNG or post financial transactions. */
export function previewEventFinances(context:EventFinanceContext,options:{
 people:readonly StarPull[];
 participants:number;
 appearanceFees:number;
 producer?:Pick<WorldStaffMember,"role"|"craft">|null;
 frozenDemand?:number|null;
 frozenTicketYield?:number|null;
}){
 const {eventType,ticketStrategy,tier,capacity,weeklyHireCost,away,market}=context;
 const demand=options.frozenDemand??originalExpectedDemand({...context,day:1,promotionId:"",
  people:options.people});
 const ticketYield=options.frozenTicketYield??originalTicketYield(ticketStrategy,market.spendingIndex);
 const attendance=Math.min(capacity,demand);
 const gate=Math.round(attendance*ticketYield);
 const production=staffedProductionCost(originalProductionCost(tier,eventType),options.producer??null).cost;
 const travel=originalTravelCost(tier,options.participants,away);
 const costs=weeklyHireCost+production+travel+options.appearanceFees;
 // Gate receipts round to the nearest dollar at settlement.
 const breakEven=Math.max(0,Math.ceil((costs-.5)/ticketYield));
 return {demand,attendance,gate,production,travel,costs,breakEven,net:gate-costs,
  selloutNet:Math.round(capacity*ticketYield)-costs,ticketYield};
}
