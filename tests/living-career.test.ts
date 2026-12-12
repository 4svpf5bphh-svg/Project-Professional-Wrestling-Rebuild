import test from "node:test";
import assert from "node:assert/strict";
import {originalCareerWeek,originalAnnualTier,sustainableAnnualTier,originalPromotionScaleScore,originalMoraleEvidence,originalTrustYear}
 from "../src/domain/living-career.js";
const prospect={biologicalAge:24.999,careerExperience:40,developmentAptitude:80,
 careerStage:"PROSPECT" as const,status:"ACTIVE" as const,wear:2,
 popularity:20,recognition:15,
 skills:{inRingQuality:52,matchCraft:56,safety:61,stamina:70,presentation:40}};
test("original match development and age-led stage transition remain deterministic",()=>{
 const a=originalCareerWeek(prospect,2,4.5),b=originalCareerWeek(prospect,2,4.5);
 assert.deepEqual(a,b);
 assert.equal(a.next.careerStage,"PRIME");
 assert.ok(a.next.skills.inRingQuality>prospect.skills.inRingQuality);
 assert.ok(a.next.careerExperience>prospect.careerExperience);
 assert.equal(a.retirementProbability,0);
 assert.equal(prospect.careerStage,"PROSPECT");
});
test("original old/worn performer loses stamina while craft can improve",()=>{
 const a=originalCareerWeek({...prospect,biologicalAge:48,wear:92,
 careerStage:"VETERAN" as const,popularity:80,recognition:80},0,0);
 assert.ok(a.next.skills.stamina<prospect.skills.stamina);
 assert.equal(a.next.careerStage,"SPECIAL_ATTRACTION");
 assert.ok(a.retirementProbability>0);
});
test("morale respects usage, fatigue, expectations and crisis",()=>{
 const base={role:"MAIN_EVENT" as const,used:false,hadShow:true,
 injured:false,momentum:50,fatigue:0,distress:"HEALTHY" as const,
 inactive:false,currentMorale:70};
 assert.ok(originalMoraleEvidence(base)<70);
 assert.ok(originalMoraleEvidence({...base,used:true})>
  originalMoraleEvidence(base));
 assert.ok(originalMoraleEvidence({...base,fatigue:85,distress:"CRISIS"})<
  originalMoraleEvidence(base));
});
test("annual trust penalises terminations and tier thresholds only move one rung",()=>{
 assert.equal(originalTrustYear({current:50,appearances:13,terminations:0,dormant:false}),57.8);
 assert.ok(originalTrustYear({current:50,appearances:13,terminations:1,dormant:false})<50);
 assert.equal(originalAnnualTier("LOCAL",95),"INDEPENDENT");
 assert.equal(originalAnnualTier("GLOBAL",0),"NATIONAL");
});

test("financially unstable companies cannot expand their tier, but can recover or decline",()=>{
 const audience={liveWeeks:24,tvWeeks:24,repeatLiveMarkets:3};
 for(const distress of ["WATCH","DISTRESSED","CRISIS"] as const){
  assert.equal(sustainableAnnualTier("LOCAL",95,distress,95,audience),"LOCAL");
  assert.equal(sustainableAnnualTier("INDEPENDENT",95,distress,95,audience),"INDEPENDENT");
  assert.equal(sustainableAnnualTier("RISING",95,distress,95,audience),"RISING");
  assert.equal(sustainableAnnualTier("NATIONAL",0,distress,0,audience),"RISING");
 }
 assert.equal(sustainableAnnualTier("LOCAL",95,"HEALTHY",95,audience),"INDEPENDENT");
 assert.equal(sustainableAnnualTier("INDEPENDENT",95,"HEALTHY",95,audience),"RISING");
 assert.equal(sustainableAnnualTier("RISING",95,"HEALTHY",95,audience),"NATIONAL");
 assert.equal(sustainableAnnualTier("LOCAL",0,"CRISIS",0,audience),"LOCAL");
});

test("a strong legacy audience alone cannot replace a season of paid gates",()=>{
 const score=originalPromotionScaleScore({
  localMarkets:[{liveStrength:98,awareness:96,loyalty:97}],
  mediaReach:95,showPerformance:45,financialDistress:"HEALTHY",
 });
 assert.ok(score>30,"Previously this would promote a company that ran no shows");
 const local=(liveWeeks:number)=>sustainableAnnualTier("LOCAL",score,"HEALTHY",score,
  {liveWeeks,tvWeeks:0,repeatLiveMarkets:1});
 assert.equal(local(0),"LOCAL");
 assert.equal(local(5),"LOCAL");
 assert.equal(local(6),"INDEPENDENT");
 assert.throws(()=>local(-1),/Invalid annual certified audience counts/);
});

test("small weekly age effects accumulate over five years for an established veteran",()=>{
 const veteran={...prospect,biologicalAge:44,wear:48,popularity:72,recognition:70,
  careerStage:"VETERAN" as const};
 let career:Parameters<typeof originalCareerWeek>[0]=veteran;
 for(let week=0;week<260;week++)career=originalCareerWeek(career,0,0).next;
 assert.ok(Math.abs(career.biologicalAge-veteran.biologicalAge-2.5)<.001);
 assert.ok(career.skills.inRingQuality<veteran.skills.inRingQuality);
 assert.ok(career.skills.stamina<veteran.skills.stamina);
 assert.ok(career.skills.matchCraft>veteran.skills.matchCraft);
 assert.equal(career.popularity,veteran.popularity);
 assert.equal(career.recognition,veteran.recognition);
});

test("annual expansion earns its territorial breadth from certified markets",()=>{
 const market={liveStrength:70,awareness:73,loyalty:65};
 const evidence={mediaReach:83,showPerformance:76,financialDistress:"HEALTHY" as const};
 const estimate=(visits:number)=>originalPromotionScaleScore({...evidence,
  localMarkets:Array.from({length:4},(_,index)=>({...market,certifiedShow:index<visits}))});
 const tour={liveWeeks:26,tvWeeks:0,lateLiveWeeks:13,repeatLiveMarkets:3};
 assert.equal(sustainableAnnualTier("NATIONAL",estimate(4),"HEALTHY",estimate(1),tour),"NATIONAL");
 const noEvidence={liveWeeks:0,tvWeeks:0,repeatLiveMarkets:0};
 assert.equal(sustainableAnnualTier("GLOBAL",estimate(4),"HEALTHY",estimate(0),noEvidence),"GLOBAL");
 assert.equal(sustainableAnnualTier("NATIONAL",estimate(4),"HEALTHY",estimate(4),tour),"GLOBAL");
 assert.equal(sustainableAnnualTier("NATIONAL",estimate(4),"HEALTHY",estimate(4),
  {...tour,repeatLiveMarkets:2}),"NATIONAL");
});

test("a first-half sensation needs continued paid or televised draw to expand",()=>{
 const stalled={liveWeeks:12,tvWeeks:12,repeatLiveMarkets:1,lateLiveWeeks:0,lateTvWeeks:1};
 const evaluate=(evidence:typeof stalled)=>sustainableAnnualTier("INDEPENDENT",62,"HEALTHY",58,evidence);
 assert.equal(evaluate(stalled),"INDEPENDENT");
 assert.equal(evaluate({...stalled,lateLiveWeeks:4}),"RISING");
 assert.equal(evaluate({...stalled,lateTvWeeks:4}),"RISING");
 assert.equal(sustainableAnnualTier("NATIONAL",29,"WATCH",20,stalled),"RISING");
});
