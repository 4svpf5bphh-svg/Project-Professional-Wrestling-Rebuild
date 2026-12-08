import test from "node:test";
import assert from "node:assert/strict";
import {worldStaff} from "../src/domain/world-staff.js";
import {
 STAFF_GRACE_WEEKS,
 TIER_STAFF_TARGETS,
 staffRoleCapacity,
 tierRequiredSeatCount,
 evaluateStaffCoverage,
 medicalInjuryRiskFactor,
 trainerDojoProgressionMultiplier,
} from "../src/domain/staff-coverage.js";
import {staffShowPresentationBonus,staffShowPresentationDelta} from "../src/domain/staff-show-presentation.js";
import {effectiveProductionCost,staffedProductionCost} from "../src/domain/staff-production.js";

test("Tier staffing targets and role capacities match approved Track C bands",()=>{
 assert.equal(STAFF_GRACE_WEEKS,4);
 assert.equal(tierRequiredSeatCount("LOCAL"),0);
 assert.equal(tierRequiredSeatCount("INDEPENDENT"),0);
 assert.equal(tierRequiredSeatCount("RISING"),3);
 assert.equal(tierRequiredSeatCount("NATIONAL"),7);
 assert.equal(tierRequiredSeatCount("GLOBAL"),10);
 assert.equal(TIER_STAFF_TARGETS.GLOBAL.COMMENTATOR,2);
 assert.equal(staffRoleCapacity("COMMENTATOR"),2);
 assert.equal(staffRoleCapacity("ROAD_AGENT"),1);
 assert.equal(staffRoleCapacity("REFEREE"),1);
});

test("Four-week grace protects newly upgraded and recently vacant required desks without permanent immunity",()=>{
 const duringTierGrace=evaluateStaffCoverage({
  tier:"RISING",
  weekIndex:3,
  staffGraceUntilWeekIndex:4,
  activeRoles:[],
 });
 assert.equal(duringTierGrace.requiredSeats,3);
 assert.equal(duringTierGrace.inTierGrace,true);
 assert.equal(duringTierGrace.tierGraceWeeksRemaining,1);
 assert.equal(duringTierGrace.vacancies.length,3);
 assert.deepEqual(duringTierGrace.uncoveredRoles,[]);
 assert.equal(duringTierGrace.presentationDrag,0);
 assert.equal(duringTierGrace.recoveryDrag,0);

 const expiredTierGrace=evaluateStaffCoverage({
  tier:"RISING",
  weekIndex:4,
  staffGraceUntilWeekIndex:4,
  activeRoles:[],
 });
 assert.equal(expiredTierGrace.inTierGrace,false);
 assert.deepEqual(expiredTierGrace.uncoveredRoles,["ROAD_AGENT","MEDICAL","TRAINER"]);
 assert.equal(expiredTierGrace.presentationDrag,0.35);
 assert.equal(expiredTierGrace.recoveryDrag,1.5);

 const singleVacancyGrace=evaluateStaffCoverage({
  tier:"NATIONAL",
  weekIndex:12,
  staffGraceUntilWeekIndex:4,
  activeRoles:[
   {role:"ROAD_AGENT"},{role:"MEDICAL"},{role:"TRAINER"},
   {role:"CREATIVE"},{role:"REFEREE"},{role:"COMMENTATOR",roleSlot:1},
  ],
  recentVacancies:[{role:"PRODUCTION",endedWeekIndex:9}],
 });
 assert.equal(singleVacancyGrace.productionSurchargeRate,0);
 assert.deepEqual(singleVacancyGrace.uncoveredRoles,[]);

 const vacancyExpired=evaluateStaffCoverage({
  tier:"NATIONAL",
  weekIndex:13,
  staffGraceUntilWeekIndex:4,
  activeRoles:[
   {role:"ROAD_AGENT"},{role:"MEDICAL"},{role:"TRAINER"},
   {role:"CREATIVE"},{role:"REFEREE"},{role:"COMMENTATOR",roleSlot:1},
  ],
  recentVacancies:[{role:"PRODUCTION",endedWeekIndex:9}],
 });
 assert.equal(vacancyExpired.productionSurchargeRate,0.04);
 assert.deepEqual(vacancyExpired.uncoveredRoles,["PRODUCTION"]);
});

test("Global dual commentators add bounded duo polish while understaffed past grace adds bounded drag",()=>{
 const pool=worldStaff(72);
 const oneCom=pool.filter(s=>s.role==="COMMENTATOR").slice(0,1);
 const twoCom=pool.filter(s=>s.role==="COMMENTATOR").slice(0,2);
 const road=pool.find(s=>s.role==="ROAD_AGENT")!;
 const ref=pool.find(s=>s.role==="REFEREE")!;
 const creative=pool.find(s=>s.role==="CREATIVE")!;
 const singleBoost=staffShowPresentationBonus([road,ref,...oneCom],2);
 const duoBoost=staffShowPresentationBonus([road,ref,...twoCom],2);
 assert.ok(singleBoost<=2.5);
 assert.ok(duoBoost>singleBoost&&duoBoost<=3.0);

 const withCreative=staffShowPresentationDelta([road,ref,...twoCom,creative],{
  complexMatches:2,segments:2,coverageDrag:0,
 });
 assert.ok(withCreative>=duoBoost&&withCreative<=3.2);

 const uncoveredDrag=evaluateStaffCoverage({
  tier:"GLOBAL",weekIndex:20,staffGraceUntilWeekIndex:4,activeRoles:[],
 });
 assert.ok(uncoveredDrag.presentationDrag<=1.2&&uncoveredDrag.presentationDrag>0);
 const understaffedDelta=staffShowPresentationDelta([],{
  complexMatches:0,segments:0,coverageDrag:uncoveredDrag.presentationDrag,
 });
 assert.equal(understaffedDelta,-uncoveredDrag.presentationDrag);
});

test("Effective production cost never double-penalizes staffed promotions and applies surcharge only past grace",()=>{
 const producer=worldStaff(72).find(s=>s.role==="PRODUCTION")!;
 const staffedBase=staffedProductionCost(100000,producer);
 const staffedEffective=effectiveProductionCost(100000,producer,0.04);
 assert.equal(staffedEffective.cost,staffedBase.cost);
 assert.equal(staffedEffective.surcharge,0);

 const unstaffed=effectiveProductionCost(100000,null,0.04);
 assert.equal(unstaffed.cost,104000);
 assert.equal(unstaffed.surcharge,4000);
 assert.equal(unstaffed.saving,0);
});

test("Medical injury risk factor and Trainer Dojo progression multiplier stay within calibrated bounds",()=>{
 const med=worldStaff(72).find(s=>s.role==="MEDICAL")!;
 const trainer=worldStaff(72).find(s=>s.role==="TRAINER")!;
 const protectedRisk=medicalInjuryRiskFactor({medicalStaff:med,medicalUncovered:false,refereeUncovered:false});
 const uncoveredRisk=medicalInjuryRiskFactor({medicalStaff:null,medicalUncovered:true,refereeUncovered:true});
 assert.ok(protectedRisk>=0.92&&protectedRisk<1);
 assert.ok(uncoveredRisk>1&&uncoveredRisk<=1.15);

 const dojoMult=trainerDojoProgressionMultiplier(trainer);
 assert.ok(dojoMult>=1&&dojoMult<=1.25);
 assert.equal(trainerDojoProgressionMultiplier(null),1);
});

test("repeated departures in one commentary seat cannot cover both Global vacancies",()=>{
 const recentVacancies=[
  {role:"COMMENTATOR" as const,roleSlot:1,endedWeekIndex:9},
  {role:"COMMENTATOR" as const,roleSlot:1,endedWeekIndex:10},
 ];
 const evaluate=(activeRoles:{role:"COMMENTATOR";roleSlot:number}[])=>
  evaluateStaffCoverage({tier:"GLOBAL",weekIndex:10,staffGraceUntilWeekIndex:null,activeRoles,recentVacancies})
   .vacancies.find(v=>v.role==="COMMENTATOR");
 assert.deepEqual(evaluate([]),{role:"COMMENTATOR",required:2,filled:0,missing:2,
  graceCovered:1,uncovered:1,graceWeeksRemaining:4});
 assert.equal(evaluate([{role:"COMMENTATOR",roleSlot:1}])?.uncovered,1,
  "refilling that seat must not grant grace to its never-filled co-host seat");
});
