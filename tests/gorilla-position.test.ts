import test from "node:test";
import assert from "node:assert/strict";
import {planGorillaPosition, type GorillaPolicy} from "../src/domain/gorilla-position.js";
import type {CompletedShowReceipt} from "../src/domain/completed-show-receipt.js";
import type {RecordedMatchReportFact} from "../src/db/record-match-report-facts.js";
const receipt:CompletedShowReceipt={
 worldId:"world",promotionId:"promotion",showId:"event",year:1,week:4,
 resolutionId:"seal-4",crowdResponse:61,
 matches:[
  {matchId:"opener",position:0,crowdResponse:33,actualFinish:"CLEAN_PIN",actualWinnerSide:"A"},
  {matchId:"feature",position:2,crowdResponse:90,actualFinish:"SUBMISSION",actualWinnerSide:"B"},
  {matchId:"main",position:4,crowdResponse:39,actualFinish:"INJURY_STOPPAGE",actualWinnerSide:"A"}
 ],segments:[]};
const facts:RecordedMatchReportFact[]=receipt.matches.map((m,i)=>({
 matchId:m.matchId,ratingStars:3+i/2,executionQuality:70,actualMinutes:i===1?49:14,plannedMinutes:i===1?15:14,
 chemistryModifier:0,finishCheaterPersonId:null,linkedProgrammes:0,
 programmeSignal:null,injuries:i===2?[{personId:"a",severity:"MINOR",weeksOut:2}]:[]
}));
const agent={staffId:"agent",name:"Morgan",craft:92,people:84,reliability:91};
test("Gorilla's legal decision tree protects authored outcomes and treats medical stoppage as mandatory",()=>{
 for(const policy of ["STICK_TO_CARD","USE_JUDGEMENT","FOLLOW_THE_CROWD","PROTECT_KEY_PLANS"] as GorillaPolicy[]){
  const log=planGorillaPosition(receipt,facts,policy,agent);
  assert.deepEqual(log,planGorillaPosition(receipt,facts,policy,agent));
  assert.equal(log.incidents.find(x=>x.kind==="MEDICAL_STOPPAGE")?.choice,"BRIEF_MEDICAL");
  assert.ok(log.incidents.every(x=>x.legalChoices.includes(x.choice)));
  assert.deepEqual(log.guarantees,
   ["SCRIPTED_WINNERS_UNCHANGED","FINISHES_UNCHANGED","MEDICAL_EVIDENCE_UNCHANGED"]);
  assert.ok(log.crowdAdjustment>=0&&log.crowdAdjustment<=1);
  assert.ok(log.crowdAfter>=log.crowdBefore&&log.crowdAfter<=100);
  assert.equal(receipt.crowdResponse,61);
  assert.equal(receipt.matches[2]!.actualFinish,"INJURY_STOPPAGE");
 }
 const protect=planGorillaPosition(receipt,facts,"PROTECT_KEY_PLANS",agent);
 assert.equal(protect.incidents.find(x=>x.matchId==="main"&&x.kind==="CROWD_DIP")?.choice,
  "PROTECT_SCRIPT");
 assert.deepEqual(protect.incidents.find(x=>x.matchId==="main"&&x.kind==="CROWD_DIP")?.legalChoices,
  ["PROTECT_SCRIPT"]);
 const stick=planGorillaPosition(receipt,facts,"STICK_TO_CARD",agent);
 assert.equal(stick.crowdAdjustment,0);
 assert.ok(stick.incidents.filter(x=>x.kind==="CROWD_DIP").every(x=>x.choice==="PROTECT_SCRIPT"));
});
test("Manager presence never grants an option or scoring bonus; only pre-authorised policy and employed skills count",()=>{
 const crowd=planGorillaPosition(receipt,facts,"FOLLOW_THE_CROWD",agent);
 assert.ok(crowd.incidents.some(x=>x.choice==="RESET_COMMENTARY"));
 assert.ok(crowd.incidents.some(x=>x.choice==="LET_CROWD_BREATHE"));
 assert.ok(crowd.incidents.some(x=>x.choice==="TIGHTEN_TRANSITIONS"));
 assert.ok(crowd.crowdAdjustment>0&&crowd.crowdAdjustment<=1);
 const vacant=planGorillaPosition(receipt,facts,"FOLLOW_THE_CROWD",null);
 assert.equal(vacant.crowdAdjustment,0);
 assert.ok(vacant.incidents.filter(x=>x.kind!=="MEDICAL_STOPPAGE")
  .every(x=>x.choice==="PROTECT_SCRIPT"));
 const weak=planGorillaPosition(receipt,facts,"USE_JUDGEMENT",
  {...agent,people:30,reliability:30,craft:30});
 assert.equal(weak.crowdAdjustment,0);
 assert.equal(crowd.staffId,agent.staffId);
 assert.equal(vacant.staffId,null);
});
test("Gorilla rejects invented match evidence, duplicates, missing data and invalid staff skills",()=>{
 assert.throws(()=>planGorillaPosition(receipt,facts.slice(1),"FOLLOW_THE_CROWD",agent),/certified/);
 assert.throws(()=>planGorillaPosition(receipt,[facts[0]!,facts[0]!,facts[2]!],
  "FOLLOW_THE_CROWD",agent),/certified/);
 assert.throws(()=>planGorillaPosition({...receipt,crowdResponse:105},facts,
  "FOLLOW_THE_CROWD",agent),/certified/);
 assert.throws(()=>planGorillaPosition(receipt,facts,"USE_JUDGEMENT",
  {...agent,craft:-2}),/competencies/);
});

test("Pre-authorised match protections and explicit legal choices preserve the canonical script",()=>{
 const safe=planGorillaPosition(receipt,facts,"FOLLOW_THE_CROWD",agent,[{
  matchId:"opener",protectScript:true,crowdChoice:"RESET_COMMENTARY",timingChoice:"TIGHTEN_TRANSITIONS"
 }]);
 assert.equal(safe.incidents.find(i=>i.matchId==="opener"&&i.kind==="CROWD_DIP")?.choice,"PROTECT_SCRIPT");
 const manual=planGorillaPosition(receipt,facts,"STICK_TO_CARD",agent,[{
  matchId:"opener",protectScript:false,crowdChoice:"RESET_COMMENTARY",timingChoice:"DELEGATE"
 },{
  matchId:"feature",protectScript:false,crowdChoice:"LET_CROWD_BREATHE",
  timingChoice:"TIGHTEN_TRANSITIONS"
 }]);
 assert.ok(manual.incidents.some(i=>i.matchId==="opener"&&i.choice==="RESET_COMMENTARY"));
 assert.ok(manual.incidents.some(i=>i.matchId==="feature"&&i.choice==="TIGHTEN_TRANSITIONS"));
 assert.ok(manual.incidents.some(i=>i.matchId==="feature"&&i.choice==="LET_CROWD_BREATHE"));
 assert.equal(receipt.matches[0]!.actualWinnerSide,"A");
 assert.equal(receipt.matches[1]!.actualFinish,"SUBMISSION");
 assert.throws(()=>planGorillaPosition(receipt,facts,"STICK_TO_CARD",agent,[{
  matchId:"alien",protectScript:false,crowdChoice:"DELEGATE",timingChoice:"DELEGATE"
 }]),/Unrecognized/);
});
test("Verified major timing overrun means runtime exceeded BOOKED time",()=>{
 const calm=planGorillaPosition(receipt,facts.map(f=>f.matchId==="feature"?
  {...f,plannedMinutes:49}:f),"FOLLOW_THE_CROWD",agent);
 assert.ok(!calm.incidents.some(i=>i.kind==="TIME_PRESSURE"));
 const actual=planGorillaPosition(receipt,facts,"FOLLOW_THE_CROWD",agent);
 assert.ok(actual.incidents.some(i=>i.kind==="TIME_PRESSURE"&&
  i.evidence.includes("against 15 booked minutes")));
});

test("the same hot bout uses two minutes only when authorised and the broadcast can fit it",()=>{
 const feature=facts[1]!;
 const match={...receipt.matches[1]!,crowdResponse:81};
 const card={...receipt,matches:[match]};
 const decision={matchId:match.matchId,protectScript:false,crowdChoice:"DELEGATE" as const,
  timingChoice:"DELEGATE" as const,audible:"EXTEND_HOT_MATCH" as const};
 const fresh={...feature,actualMinutes:19,plannedMinutes:20,executionQuality:80,
  workload:[{personId:"one",fatigue:28,wear:18,momentum:50}]};
 const clock={bookingClass:"REGULAR" as const,angleMinutes:94,extendableMatches:new Set([match.matchId])};
 const control=planGorillaPosition(card,[fresh],"STICK_TO_CARD",agent,[],clock);
 const authorised=planGorillaPosition(card,[fresh],"STICK_TO_CARD",agent,[decision],clock);
 assert.equal(authorised.audibles?.[0]?.extraMinutes,2);
 assert.equal(authorised.audibles?.[0]?.extraFatigue,.7);
 assert.equal(authorised.crowdAfter-control.crowdAfter>1,true);
 const tight=planGorillaPosition(card,[fresh],"STICK_TO_CARD",agent,[decision],{...clock,angleMinutes:100});
 assert.equal(tight.audibles?.[0]?.applied,false);
 const tired=planGorillaPosition(card,[{...fresh,workload:[{...fresh.workload[0]!,fatigue:65}]}],
  "STICK_TO_CARD",agent,[decision],clock);
 assert.equal(tired.audibles?.[0]?.crowdImpact,-.4);
 const premium=planGorillaPosition(card,[fresh],"STICK_TO_CARD",agent,[decision],{...clock,bookingClass:"PREMIUM"});
 assert.equal(premium.audibles?.[0]?.applied,false);
 assert.equal(card.matches[0]?.actualWinnerSide,match.actualWinnerSide);
});

test("a small simulated overrun can create genuine broadcast time pressure",()=>{
 const card={...receipt,matches:[receipt.matches[1]!]};
 const fact={...facts[1]!,actualMinutes:22,plannedMinutes:20};
 const scenario={bookingClass:"REGULAR" as const,angleMinutes:100,extendableMatches:new Set<string>()};
 const log=planGorillaPosition(card,[fact],"STICK_TO_CARD",agent,[],scenario);
 assert.ok(log.incidents.some(i=>i.kind==="TIME_PRESSURE"&&i.evidence.includes("122 minutes")));
 assert.ok(!planGorillaPosition(card,[fact],"STICK_TO_CARD",agent,[],
  {...scenario,angleMinutes:92}).incidents.some(i=>i.kind==="TIME_PRESSURE"));
});


test("Gorilla can trim only the unallocated television transitions",()=>{
 const match=receipt.matches[1]!;
 const card={...receipt,matches:[match]};
 const fact={...facts[1]!,actualMinutes:22,plannedMinutes:20};
 const clock={bookingClass:"REGULAR" as const,angleMinutes:98,extendableMatches:new Set<string>()};
 const keep=planGorillaPosition(card,[fact],"STICK_TO_CARD",agent,[],clock);
 const recover=planGorillaPosition(card,[fact],"FOLLOW_THE_CROWD",agent,[],clock);
 assert.equal(keep.incidents.find(i=>i.kind==="TIME_PRESSURE")?.choice,"PROTECT_SCRIPT");
 assert.equal(recover.incidents.find(i=>i.kind==="TIME_PRESSURE")?.transitionMinutesSaved,2);
 assert.equal(recover.crowdAfter,keep.crowdAfter);
 assert.equal(card.matches[0]!.actualFinish,"SUBMISSION");
});

test("a pre-approved crowd reset needs an employed road agent and a genuinely cold match",()=>{
 const match=receipt.matches[0]!;
 const card={...receipt,matches:[match]};
 const fact=facts[0]!;
 const choice={matchId:match.matchId,protectScript:false,crowdChoice:"DELEGATE" as const,
  timingChoice:"DELEGATE" as const,audible:"RECOVER_CROWD" as const};
 const control=planGorillaPosition(card,[fact],"STICK_TO_CARD",agent);
 const called=planGorillaPosition(card,[fact],"STICK_TO_CARD",agent,[choice]);
 assert.equal(called.audibles?.[0]?.applied,true);
 assert.ok(called.crowdAfter>control.crowdAfter);
 assert.equal(called.audibles?.[0]?.extraMinutes,0);
 const noStaff=planGorillaPosition(card,[fact],"STICK_TO_CARD",null,[choice]);
 assert.equal(noStaff.audibles?.[0]?.applied,false);
 assert.equal(noStaff.crowdAfter,control.crowdAfter);
});
