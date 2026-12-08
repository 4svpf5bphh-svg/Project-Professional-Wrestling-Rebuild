import type {ShowTier} from "./legacy-show-economics.js";
import type {StaffRole,WorldStaffMember} from "./world-staff.js";

export const STAFF_GRACE_WEEKS=4;

export const TIER_STAFF_TARGETS:Record<ShowTier,Partial<Record<StaffRole,number>>>={
 LOCAL:{},
 INDEPENDENT:{},
 RISING:{ROAD_AGENT:1,MEDICAL:1,TRAINER:1},
 NATIONAL:{ROAD_AGENT:1,MEDICAL:1,TRAINER:1,PRODUCTION:1,CREATIVE:1,REFEREE:1,COMMENTATOR:1},
 GLOBAL:{ROAD_AGENT:1,MEDICAL:1,TRAINER:1,PRODUCTION:1,CREATIVE:1,REFEREE:1,COMMENTATOR:2,TALENT_MANAGER:1,SCOUT:1},
};

export function staffRoleCapacity(role:StaffRole,_tier?:ShowTier):number{
 return role==="COMMENTATOR"?2:1;
}

export function tierRequiredSeatCount(tier:ShowTier):number{
 return Object.values(TIER_STAFF_TARGETS[tier]).reduce((sum,count)=>sum+(count??0),0);
}

const PRESENTATION_DRAG_WEIGHT:Partial<Record<StaffRole,number>>={
 ROAD_AGENT:0.35,
 COMMENTATOR:0.25,
 REFEREE:0.25,
 CREATIVE:0.25,
 TALENT_MANAGER:0.20,
 SCOUT:0.15,
};

export type StaffCoverageVacancy={
 role:StaffRole;
 required:number;
 filled:number;
 missing:number;
 graceCovered:number;
 uncovered:number;
 graceWeeksRemaining:number;
};

export type RecentStaffVacancy={role:StaffRole;roleSlot?:number;endedWeekIndex:number};

export type StaffCoverageReport={
 tier:ShowTier;
 requiredSeats:number;
 filledRequiredSeats:number;
 totalActiveSeats:number;
 inTierGrace:boolean;
 tierGraceWeeksRemaining:number;
 vacancies:StaffCoverageVacancy[];
 uncoveredRoles:StaffRole[];
 presentationDrag:number;
 productionSurchargeRate:number;
 recoveryDrag:number;
 medicalUncovered:boolean;
 trainerUncovered:boolean;
 refereeUncovered:boolean;
};

export function evaluateStaffCoverage(input:{
 tier:ShowTier;
 weekIndex:number;
 staffGraceUntilWeekIndex:number|null;
 activeRoles:readonly {role:StaffRole;roleSlot?:number;craft?:number;reliability?:number;people?:number}[];
 recentVacancies?:readonly RecentStaffVacancy[];
}):StaffCoverageReport{
 const targets=TIER_STAFF_TARGETS[input.tier];
 const requiredSeats=tierRequiredSeatCount(input.tier);
 const inTierGrace=input.staffGraceUntilWeekIndex!==null&&input.weekIndex<input.staffGraceUntilWeekIndex;
 const tierGraceWeeksRemaining=inTierGrace?Math.max(0,input.staffGraceUntilWeekIndex!-input.weekIndex):0;
 const counts=new Map<StaffRole,number>();
 for(const seat of input.activeRoles)counts.set(seat.role,(counts.get(seat.role)??0)+1);
 const vacancies:StaffCoverageVacancy[]=[];
 const uncoveredRoles:StaffRole[]=[];
 const uncoveredByRole=new Map<StaffRole,number>();
 let filledRequiredSeats=0;
 let rawPresentationDrag=0;
 for(const [roleKey,reqValue] of Object.entries(targets) as [StaffRole,number][]){
  const required=reqValue??0;
  if(required<=0)continue;
  const filled=counts.get(roleKey)??0;
  filledRequiredSeats+=Math.min(required,filled);
  const missing=Math.max(0,required-filled);
  if(missing<=0)continue;
  const occupiedSlots=new Set(input.activeRoles.filter(seat=>seat.role===roleKey)
   .map(seat=>seat.roleSlot??1));
  const recentSlots=new Map<number,number>();
  for(const vacancy of input.recentVacancies??[]){
   const slot=vacancy.roleSlot??1;
   if(vacancy.role!==roleKey||occupiedSlots.has(slot)||vacancy.endedWeekIndex>input.weekIndex)continue;
   const remaining=vacancy.endedWeekIndex+STAFF_GRACE_WEEKS-input.weekIndex;
   if(remaining>0)recentSlots.set(slot,Math.max(remaining,recentSlots.get(slot)??0));
  }
  const graceCovered=inTierGrace?missing:Math.min(missing,recentSlots.size);
  const uncovered=Math.max(0,missing-graceCovered);
  const graceWeeksRemaining=inTierGrace
   ?tierGraceWeeksRemaining
   :graceCovered>0
    ?Math.max(...recentSlots.values())
    :0;
  vacancies.push({role:roleKey,required,filled,missing,graceCovered,uncovered,graceWeeksRemaining});
  if(uncovered>0){
   uncoveredRoles.push(roleKey);
   uncoveredByRole.set(roleKey,uncovered);
   rawPresentationDrag+=(PRESENTATION_DRAG_WEIGHT[roleKey]??0)*uncovered;
  }
 }
 const presentationDrag=Math.min(1.2,Math.round(rawPresentationDrag*100)/100);
 const medicalUncovered=(uncoveredByRole.get("MEDICAL")??0)>0;
 const trainerUncovered=(uncoveredByRole.get("TRAINER")??0)>0;
 const refereeUncovered=(uncoveredByRole.get("REFEREE")??0)>0;
 const productionSurchargeRate=(uncoveredByRole.get("PRODUCTION")??0)>0?0.04:0;
 const recoveryDrag=(medicalUncovered?0.75:0)+(trainerUncovered?0.75:0);
 return {
  tier:input.tier,
  requiredSeats,
  filledRequiredSeats,
  totalActiveSeats:input.activeRoles.length,
  inTierGrace,
  tierGraceWeeksRemaining,
  vacancies,
  uncoveredRoles,
  presentationDrag,
  productionSurchargeRate,
  recoveryDrag,
  medicalUncovered,
  trainerUncovered,
  refereeUncovered,
 };
}

export function medicalInjuryRiskFactor(input:{
 medicalStaff:Pick<WorldStaffMember,"craft"|"reliability">|null;
 medicalUncovered:boolean;
 refereeUncovered:boolean;
}):number{
 let factor=1;
 if(input.medicalStaff){
  const quality=(input.medicalStaff.craft+input.medicalStaff.reliability)/2;
  factor=1-Math.min(0.06,Math.max(0.02,(quality-40)*0.001));
 }
 if(input.medicalUncovered)factor+=0.08;
 if(input.refereeUncovered)factor+=0.04;
 return Math.round(Math.min(1.15,Math.max(0.92,factor))*1000)/1000;
}

export function trainerDojoProgressionMultiplier(trainer:Pick<WorldStaffMember,"craft">|null):number{
 if(!trainer)return 1;
 return Math.round((1+Math.min(0.25,Math.max(0,(trainer.craft-45)*0.005)))*1000)/1000;
}
