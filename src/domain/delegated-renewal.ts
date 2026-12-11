import {minimumExclusiveWeeklyGuarantee,renewalMarketRates,type OfferTerms} from "./contract-economics.js";
import {sameTermsRenewal,type RenewalContract} from "./renewal-terms.js";

export const renewalStrategies=["EXISTING_TERMS","PRIORITY_RETENTION","BALANCED","REDUCE_COSTS"] as const;
export type RenewalStrategy=typeof renewalStrategies[number];
export interface RenewalDelegation {
 strategy:RenewalStrategy;
 maxWeeklyGuarantee:number;
 maxAppearanceFee:number;
}
export function readRenewalDelegation(raw:unknown):RenewalDelegation{
 if(!raw||typeof raw!=="object")throw new Error("Invalid Talent Manager delegation");
 const value=raw as RenewalDelegation;
 if(!renewalStrategies.includes(value.strategy)||
  ![value.maxWeeklyGuarantee,value.maxAppearanceFee].every(n=>Number.isSafeInteger(n)&&n>=0&&n<=1_000_000_000))
  throw new Error("Choose a negotiation strategy and enter valid financial limits");
 return value;
}

export function delegatedRenewalTerms(contract:RenewalContract,authority:RenewalDelegation,context:{
 insight:number;morale:number;trust:number;marketValue:number;popularity:number;
}):OfferTerms|null{
 const original=sameTermsRenewal(contract);
 if(!original)return null;
 const startWeekIndex=contract.expiresWeekIndex+1;
 const terms={...original,startWeekIndex,roleExpectation:original.roleExpectation as OfferTerms["roleExpectation"],
  creativeControl:original.creativeControl as OfferTerms["creativeControl"]};
 const floor=terms.family==="EXCLUSIVE"?minimumExclusiveWeeklyGuarantee(context.marketValue):0;
 if(authority.strategy!=="EXISTING_TERMS"){
  const relationship=(context.morale+context.trust)/2;
  const leverage=Math.max(-.08,Math.min(.08,(context.insight-55)/350+(relationship-50)/550));
  const priority=authority.strategy==="PRIORITY_RETENTION";
  const balanced=authority.strategy==="BALANCED";
  const quote=renewalMarketRates({...terms,marketValue:context.marketValue,
   approach:authority.strategy,datesPerWeek:terms.dateEntitlement/terms.termWeeks});
  const negotiated=(amount:number,previous:number)=>priority?Math.max(previous,amount):
   Math.round(amount*(1-leverage*.4));
  terms.weeklyGuarantee=Math.max(floor,Math.min(authority.maxWeeklyGuarantee,
   negotiated(quote.weeklyGuarantee,original.weeklyGuarantee)));
  terms.appearanceFee=Math.min(authority.maxAppearanceFee,negotiated(quote.appearanceFee,original.appearanceFee));
  if(priority&&(terms.weeklyGuarantee<original.weeklyGuarantee||terms.appearanceFee<original.appearanceFee))return null;
  if(!priority&&!balanced&&terms.weeklyGuarantee+terms.appearanceFee>=original.weeklyGuarantee+original.appearanceFee)return null;
 }
 return terms.weeklyGuarantee>=floor&&terms.weeklyGuarantee<=authority.maxWeeklyGuarantee&&
  terms.appearanceFee<=authority.maxAppearanceFee?terms:null;
}
