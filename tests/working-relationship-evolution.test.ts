import test from "node:test";
import assert from "node:assert/strict";
import {evolveWorkingPartnership} from "../src/domain/working-relationship-evolution.js";
const good={goodShows12:2,poorShows10:0,hasGood12:true,
 currentExecution:80,currentWeekIndex:12};
test("two independently completed excellent tag shows establish professional trust",()=>{
 assert.equal(evolveWorkingPartnership({...good,goodShows12:1},null),null);
 assert.deepEqual(evolveWorkingPartnership(good,null),{
  kind:"IMPROVEMENT",professionalTrust:50.8,familiarity:2,
  trustDelta:0.8,familiarityDelta:2,verifiedShows:2,
 });
});
test("original eight-week improvement cooldown is independent of winning",()=>{
 const prior={professionalTrust:60,familiarity:12,
  lastImprovedWeekIndex:10,lastStrainedWeekIndex:null};
 assert.equal(evolveWorkingPartnership(good,prior),null);
 assert.equal(evolveWorkingPartnership({...good,currentWeekIndex:18},prior)?.professionalTrust,60.8);
});
test("three poor verified tag shows strain established confidence but not personal affinity",()=>{
 const e={...good,currentExecution:35,goodShows12:0,poorShows10:3,
  hasGood12:false,currentWeekIndex:31};
 const prior={professionalTrust:62,familiarity:15,
  lastImprovedWeekIndex:15,lastStrainedWeekIndex:null};
 assert.deepEqual(evolveWorkingPartnership(e,prior),{
  kind:"STRAIN",professionalTrust:61.4,familiarity:15,
  trustDelta:-0.6,familiarityDelta:0,verifiedShows:3,
 });
 assert.equal(evolveWorkingPartnership({...e,hasGood12:true},prior),null);
 assert.equal(evolveWorkingPartnership(e,{...prior,familiarity:10}),null);
 assert.equal(evolveWorkingPartnership(e,{...prior,lastStrainedWeekIndex:22}),null);
});
test("high seeded trust never drops to the growth ceiling",()=>{
 assert.equal(evolveWorkingPartnership(good,{
  professionalTrust:91,familiarity:10,
  lastImprovedWeekIndex:null,lastStrainedWeekIndex:null,
 })?.professionalTrust,91);
});
test("singles opponents build respect more slowly, and repeated good work can repair strain",()=>{
 const opponents={...good,currentRole:"OPPONENT" as const,goodTagWeeks:0};
 assert.equal(evolveWorkingPartnership(opponents,null)?.trustDelta,.5);
 assert.equal(evolveWorkingPartnership(opponents,null)?.familiarityDelta,1);
 const strained={professionalTrust:47,familiarity:15,
  lastImprovedWeekIndex:3,lastStrainedWeekIndex:8};
 assert.equal(evolveWorkingPartnership({...opponents,goodShows12:3},strained)?.trustDelta,1);
});

test("professional evidence, dates and a response to actual results remain separate",async()=>{
 const {workingLine,careerLine,lossReply}=await import("../src/domain/career-episodes.js");
 const results=[{week:51,kind:"LOSS",detail:"Alexander"},{week:52,kind:"WIN",detail:"Gunn"}];
 assert.equal(lossReply(results,53,"TALK"),undefined);
 assert.match(lossReply(results,52,"TALK")!,/heard me out.*win against Gunn/);
 const wonTitle={week:52,kind:"TITLE_WON",detail:"Crown Championship"};
 assert.match(lossReply([...results,wonTitle],52,"TALK")!,/win against Gunn put the Crown Championship/);
 assert.doesNotMatch(lossReply([...results,wonTitle,{week:52,kind:"WIN",detail:"Brooks"}],52,"TALK")!,/Championship/);
 assert.match(lossReply(results,51,"TALK")!,/Another loss against Alexander/);
 assert.match(careerLine({week:51,kind:"ANSWER",detail:"PROMISE_APPEARANCE",due:53}),/Y1 W52.*due Y2 W2/);
 assert.match(workingLine({week:52,team:true,shows:3,strain:true,delta:-0.6}),/Y2 W1 · Teammates · 3 poor outings · professional trust -0.6/);
 assert.match(workingLine({week:52,team:false,shows:2,strain:false,delta:0.5}),/Opponents · 2 strong outings · professional trust \+0.5/);
});
