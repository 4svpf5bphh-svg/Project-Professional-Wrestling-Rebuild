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
 performer:MerchandisePerformer|null){
 const cost=featuredActCost(plan.contacts);
 const sale=merchandiseSale(performer?plan.contacts:0,reach,performer?[performer]:[],"REMOTE");
 return {sale,receipt:{...plan,cost,gross:sale.gross,fulfilment:sale.cost,
  net:sale.gross-sale.cost-cost,status:performer?"DELIVERED" as const:"UNAVAILABLE" as const}};
}
