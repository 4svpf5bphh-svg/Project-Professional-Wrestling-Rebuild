import type {ShowTier,TicketStrategy} from "./legacy-show-economics.js";

import type {ProductionLevel} from "./staff-production.js";

export interface ShowProgramme {
 contracted?:boolean;
 networkDay?:number;
 format:"TV"|"PPV"|"LIVE";
 slotMinutes:number|null;
 targetMinutes:number;
 limitMinutes:number|null;
}
const networkSlots:Record<string,number>={
 BROADCAST_INDIE:60,BROADCAST_ARCHIVE:60,BROADCAST_PULSE_STREAM:60,
 BROADCAST_STABLE:90,BROADCAST_GROWTH:90,
 BROADCAST_TV:120,BROADCAST_CIRCUIT_ONE:120,BROADCAST_METRO_CABLE:120,
 BROADCAST_APEX_STREAM:120,BROADCAST_GLOBAL:180,
};
const liveTargets:Record<ShowTier,number>={LOCAL:28,INDEPENDENT:36,RISING:45,NATIONAL:58,GLOBAL:68};
const ppvTargets:Record<ShowTier,number>={LOCAL:38,INDEPENDENT:52,RISING:69,NATIONAL:87,GLOBAL:105};

/** Legacy agreements carry a day/hour with no persisted duration. Published
 * slot defaults follow the deal catalogue or the original regular series.
 * The regular booking class, not the historical event importance, denotes TV. */
export function showProgramme(input:{bookingClass:"REGULAR"|"PREMIUM";tier:ShowTier;
 seriesName?:string|null;offerCode?:string|null;hasLegacyTv?:boolean}):ShowProgramme{
 if(input.bookingClass==="PREMIUM")
  return {format:"PPV",slotMinutes:null,targetMinutes:ppvTargets[input.tier],limitMinutes:null};
 if(!input.offerCode&&!input.hasLegacyTv)
  return {format:"LIVE",slotMinutes:null,targetMinutes:liveTargets[input.tier],limitMinutes:120};
 const name=input.seriesName?.trim().toLowerCase();
 const slot=input.offerCode&&networkSlots[input.offerCode]||
  (name==="monday night raw"?180:name==="friday night smackdown"||
   name==="aew dynamite"||name==="aew collision"?120:
   input.tier==="LOCAL"||input.tier==="INDEPENDENT"?60:
   input.tier==="RISING"?90:120);
 // Bouts and angles use roughly three quarters of the on-air window.
 // The remaining airtime is available to the broadcaster and transitions.
 return {format:"TV",slotMinutes:slot,targetMinutes:Math.round(slot*.74),limitMinutes:slot};
}

export function angleDuration(payload:unknown){
 const value=(payload as {durationMinutes?:unknown}|null)?.durationMinutes;
 return typeof value==="number"&&Number.isSafeInteger(value)&&value>=1&&value<=30?value:5;
}

export function showTransitionMinutes(slotMinutes:number|null,bookedMinutes:number){
 return slotMinutes===null?0:Math.min(4,Math.max(0,slotMinutes-bookedMinutes));
}

export type DeliveryStatus="FULFILLED"|"MARGINAL"|"SHORT"|"OVERRUN";
export interface ShowDelivery {
 audienceLossPercent?:number;
 networkDay?:number;
 format:ShowProgramme["format"];slotMinutes:number|null;targetMinutes:number;
 bookedMinutes:number;deliveredMinutes:number;elapsedMinutes:number;
 matchMinutes:number;angleMinutes:number;afterBellMinutes:number;
 status:DeliveryStatus;satisfaction:number;demandLoss:number;
}
const clamp=(value:number,low:number,high:number)=>Math.max(low,Math.min(high,value));

/** Retain a core audience even when the scheduled programme is interrupted.
 * The existing 18% grace band covers routine timing variation. */
export function shortBroadcastLoss(delivered:number,target:number){
 if(!Number.isFinite(delivered)||delivered<0||!Number.isFinite(target)||target<=0)
  throw Error("Invalid television runtime");
 return Math.round(clamp(1-delivered/(target*.82),0,.65)*100);
}

/** Repeat demand reflects delivered value. Paid gates and PPV orders belong
 * to the current event and are never refunded or recalculated here. */
export function assessShowDelivery(input:{
 programme:ShowProgramme;bookedMinutes:number;matchMinutes:number;angleMinutes:number;
 afterBellMinutes:number;transitionMinutes:number;averageStars:number;crowd:number;
 variety:number;ticketStrategy:TicketStrategy;productionLevel?:ProductionLevel;
}):ShowDelivery{
 const {programme,bookedMinutes,matchMinutes,angleMinutes,afterBellMinutes}=input;
 const deliveredMinutes=matchMinutes+angleMinutes+afterBellMinutes;
 const elapsedMinutes=deliveredMinutes+input.transitionMinutes;
 const short=clamp(1-deliveredMinutes/programme.targetMinutes,0,1);
 const over=programme.slotMinutes===null?0:
  Math.max(0,elapsedMinutes-programme.slotMinutes)/programme.slotMinutes;
 const status=over>.06?"OVERRUN":short>.18?"SHORT":short>.04||over>0?"MARGINAL":"FULFILLED";
 const price={ACCESSIBLE:-3,STANDARD:0,PREMIUM:5,PRESTIGE:9}[input.ticketStrategy];
 const quality=(input.averageStars-3)*8+(input.crowd-65)*.3;
 const variety=clamp(input.variety-1,0,4)*2;
 // Production affects the presentation of delivered minutes. It never
 // changes the contracted run time or converts short delivery into fulfilment.
 const polish=input.productionLevel==="LEAN"?-3:input.productionLevel==="PREMIUM"?3:0;
 const satisfaction=Math.round(clamp(75+quality+variety+polish-price-short*70-over*25,0,100));
 // The shortfall is the only incremental market debit. Quality and crowd
 // already inform the established drift model and are not deducted twice.
 const demandLoss=short>.18?
  Math.min(1.35,Math.max(0,short-.18)*(2.2+(100-satisfaction)/80)):0;
 const audienceLossPercent=programme.contracted&&programme.format==="TV"&&status==="SHORT"?
  shortBroadcastLoss(deliveredMinutes,programme.targetMinutes):0;
 return {format:programme.format,...(audienceLossPercent?{audienceLossPercent}:{}),...(programme.networkDay?{networkDay:programme.networkDay}:{}),slotMinutes:programme.slotMinutes,targetMinutes:programme.targetMinutes,
  bookedMinutes,deliveredMinutes,elapsedMinutes,matchMinutes,angleMinutes,afterBellMinutes,
  status,satisfaction,demandLoss:Math.round(demandLoss*100)/100};
}
