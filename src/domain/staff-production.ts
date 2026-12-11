import type {WorldStaffMember} from "./world-staff.js";

export const PRODUCTION_LEVELS=["LEAN","STANDARD","PREMIUM"] as const;
export type ProductionLevel=typeof PRODUCTION_LEVELS[number];
export const productionMultipliers:Readonly<Record<ProductionLevel,number>>={
 LEAN:.85,STANDARD:1,PREMIUM:1.2,
};
export function presentationDemandFactor(level:ProductionLevel="STANDARD",premium=false){
 return level==="LEAN"?(premium?.91:.95):level==="PREMIUM"?(premium?1.09:1.04):1;
}

export function demandWithProduction(demand:number,level:ProductionLevel="STANDARD",premium=false){
 return Math.max(100,Math.round(demand*presentationDemandFactor(level,premium)));
}

export const producerSavingRate=(craft:number)=>Math.min(.06,Math.max(0,craft-40)*.0009);
/** A skilled producer streamlines the existing show expenditure; the
 * promotion still pays the employee's separate contracted weekly wage.
 * This never alters ticket forecasts, wrestlers, the match result or the
 * authored card. Percentage is capped to protect the original economy.
 */
export function staffedProductionCost(originalCost:number,staff:Pick<WorldStaffMember,"role"|"craft">|null){
 if(!Number.isSafeInteger(originalCost)||originalCost<0)
  throw new Error("Invalid PPW production cost");
 if(staff&&staff.role!=="PRODUCTION")throw new Error("Only production staff affect production");
 const saving=staff?Math.round(originalCost*producerSavingRate(staff.craft)):0;
 return {cost:originalCost-saving,saving};
}
export function effectiveProductionCost(originalCost:number,
 staff:Pick<WorldStaffMember,"role"|"craft">|null,productionSurchargeRate=0){
 if(staff){
  const result=staffedProductionCost(originalCost,staff);
  return {cost:result.cost,saving:result.saving,surcharge:0};
 }
 if(!Number.isSafeInteger(originalCost)||originalCost<0)
  throw new Error("Invalid PPW production cost");
 const rate=Number.isFinite(productionSurchargeRate)?Math.min(0.08,Math.max(0,productionSurchargeRate)):0;
 const surcharge=rate>0?Math.round(originalCost*rate):0;
 return {cost:originalCost+surcharge,saving:0,surcharge};
}
