import {offerUtility,type OfferTerms,type PersonEconomics} from "./contract-economics.js";
import {philosophyRecruitingFit,type Philosophy} from "./promotion-house-style.js";
import {wrestlerPersonality} from "./wrestler-personality.js";

/** Evaluate a single package. No competing terms or rival scores are inputs.
 * Scouting uses today's facts. Resolution re-evaluates at the deadline. */
export function marketOfferScore(p:PersonEconomics,terms:OfferTerms,c:{
 personId:string;promotionId:string;decisionWeek:number;seed:string;tier:string;mediaReach:number;
 /** Existing AI bids use server-generated identities for their deterministic draw. */
 aiBidId?:string;
 trust:number;prior:boolean;renewal:boolean;delegated?:boolean;philosophy:Philosophy|null;
 activeExclusive:boolean;sameCircuit:boolean;
}){
 const penalty=c.renewal?Math.round(Math.max(0,55-(p.morale+c.trust)/2)*.2*10)/10:0;
 const alignment=philosophyRecruitingFit(c.philosophy,{stage:p.careerStage,prior:c.prior,
  popularity:p.popularity,craft:p.matchCraft,prestigePriority:p.priorities.prestige});
 const total=Object.values(p.priorities).reduce((sum,priority)=>sum+priority,0);
 const travelFit=c.sameCircuit?Math.min(1.5,4*p.priorities.schedule/total):0;
 const raw=offerUtility(p,terms,{tier:c.tier,mediaReach:c.mediaReach,
  hasPriorRelationship:c.prior,trust:c.trust,personality:c.delegated?undefined:wrestlerPersonality(c.personId),
  personId:c.delegated?undefined:c.personId,seed:c.seed,
  offerId:c.activeExclusive?JSON.stringify([c.personId,c.promotionId,terms.startWeekIndex]):
   c.aiBidId??JSON.stringify([c.personId,c.promotionId,c.decisionWeek])});
 return Math.round((raw-penalty+alignment+travelFit)*10)/10;
}
