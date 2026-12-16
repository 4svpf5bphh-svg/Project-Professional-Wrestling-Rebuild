import type {OfferTerms} from "./contract-economics.js";

export const FOUNDING_FAVOUR_WEEKS=10;
export const FOUNDING_FAVOUR_DATES=3;

export function premiumFavourTerms(market:number,creativeControl:OfferTerms["creativeControl"]):OfferTerms {
 return {
  family:"LIMITED_NON_EXCLUSIVE",roleExpectation:"SPECIAL_ATTRACTION",creativeControl,
  startWeekIndex:0,termWeeks:FOUNDING_FAVOUR_WEEKS,dateEntitlement:FOUNDING_FAVOUR_DATES,
  weeklyGuarantee:0,appearanceFee:Math.round(market*0.4),signingBonus:Math.round(market*0.2),
 };
}

export function foundingFavourMaximum(terms:OfferTerms){
 return terms.signingBonus+terms.termWeeks*terms.weeklyGuarantee+terms.appearanceFee*terms.dateEntitlement;
}
