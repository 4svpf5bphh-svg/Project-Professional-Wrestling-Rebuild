import {merchandiseSale,type MerchandisePerformer} from "./merchandise.js";

export const MAX_FEATURED_CONTACTS=25_000;
export type FeaturedActOption={personId:string;name:string;contacts:number;cost:number};

export function featuredActQuote(gateExposure:number){
 const contacts=Math.min(MAX_FEATURED_CONTACTS,Math.floor(gateExposure/4));
 return {contacts,cost:featuredActCost(contacts)};
}

export function featuredActCost(contacts:number){
 return Math.max(15,Math.round(contacts*.25));
}

export const featuredActRoom=(cash:number,reserve:number,overhead:number)=>
 Math.max(0,cash-Math.max(reserve,overhead));

/** A one-week remote offer uses the existing conversion, appeal and fulfilment
 * rules. Only the featured act gets the separately purchased exposure. */
export function deliverFeaturedAct(plan:{personId:string;contacts:number},reach:number,
 performer:MerchandisePerformer|null,recentRepeats=0){
 const cost=featuredActCost(plan.contacts);
 const effectiveContacts=Math.round(plan.contacts*Math.pow(.94,Math.max(0,Math.min(3,recentRepeats))));
 const sale=merchandiseSale(performer?effectiveContacts:0,reach,performer?[performer]:[],"REMOTE");
 return {sale,receipt:{...plan,...(performer&&effectiveContacts!==plan.contacts?{effectiveContacts}:{}),cost,gross:sale.gross,fulfilment:sale.cost,
  net:sale.gross-sale.cost-cost,status:performer?"DELIVERED" as const:"UNAVAILABLE" as const}};
}
