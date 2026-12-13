import test from "node:test";
import assert from "node:assert/strict";
import {afterBellMinutes,psychologyEffect,recentStipulationEffects,resolveAfterBell}
 from "../src/domain/booking-psychology.js";
import {normalizeBookableMatch} from "../src/domain/bookable-match.js";
import {creativeMatchSignature} from "../src/domain/match-creative-consent.js";
import {buildBookedMatch,restoreEditorMatch} from "../src/ui/card-editor-model.js";
import {forecastBookingAirtime} from "../src/ui/card-airtime-preview.js";
import {validatePostMatchLinks} from "../src/domain/post-match-links.js";

const base={matchType:"SINGLES",participants:[
 {personId:"alpha",contractId:"first"},{personId:"bravo",contractId:"second"},
],scriptedWinner:"alpha",plannedFinish:"CLEAN_PIN",plannedLengthMinutes:20};
test("ordinary booking stays byte-compatible, and psychology signs the same match script",()=>{
 const ordinary=normalizeBookableMatch(base);
 assert.deepEqual(normalizeBookableMatch({...base,tempo:"BALANCED"}),ordinary);
 const booked=normalizeBookableMatch({...base,tempo:"CAR_CRASH",directive:"PASSING_TORCH",afterBell:"BEATDOWN"});
 const restored=restoreEditorMatch("final",booked);
 assert.deepEqual(buildBookedMatch(restored),booked);
 assert.notEqual(creativeMatchSignature("show","final","alpha","first",booked),
  creativeMatchSignature("show","final","alpha","first",ordinary));
 assert.equal(booked.scriptedWinner,"alpha");
 assert.equal(booked.plannedFinish,"CLEAN_PIN");
 assert.equal(forecastBookingAirtime(restored.slotId,restored,[],[],"REGULAR").total,22);
 assert.throws(()=>normalizeBookableMatch({...base,directive:"HEAT_SEEKING"}),/compatible/);
 assert.throws(()=>normalizeBookableMatch({...base,afterBell:"TITLE_STAREDOWN"}),/championship/);
 assert.throws(()=>normalizeBookableMatch({...base,scriptedWinner:null,plannedFinish:"TIME_LIMIT_DRAW",
  afterBell:"BEATDOWN"}),/winning side/);
 assert.equal(normalizeBookableMatch({...base,scriptedWinner:null,plannedFinish:"TIME_LIMIT_DRAW",
  directive:"PROTECT_BOTH"}).scriptedWinnerSide,null);
 assert.throws(()=>validatePostMatchLinks([{slotId:"final",payload:booked}],[{
  slotId:"assault",payload:{kind:"POST_MATCH_ASSAULT",sourceMatchSlotId:"final",targetIds:["bravo"]},
 }],["final","assault"]),/beatdown/);
});
test("matched timing can reward different strengths and repeated stipulations wear thin",()=>{
 const strengths={minutes:10,stamina:86,craft:76,ring:85,presentation:63,fatigue:12,
  chemistry:4,starGap:0,veteranHandoff:false};
 assert.ok(psychologyEffect({tempo:"SPRINT"},strengths).execution>0);
 assert.ok(psychologyEffect({tempo:"SLOW_BURN"},strengths).crowd<0);
 assert.ok(psychologyEffect({tempo:"SLOW_BURN"},{...strengths,minutes:26}).execution>0);
 assert.ok(psychologyEffect({tempo:"CAR_CRASH"},strengths).injuryRate>1);
 assert.ok(psychologyEffect({tempo:"CAR_CRASH"},{...strengths,stamina:35,fatigue:72}).execution<0);
 const first=recentStipulationEffects(0);
 const repeat=recentStipulationEffects(3);
 assert.ok(first.crowd>0&&repeat.crowd<0&&repeat.wear>first.wear&&repeat.injuryRate>first.injuryRate);
 assert.deepEqual(repeat,recentStipulationEffects(100));
 assert.equal(afterBellMinutes("HANDSHAKE"),1);
 assert.equal(resolveAfterBell("BEATDOWN",60,false).minutes,2);
 assert.ok(resolveAfterBell("BEATDOWN",60,false).crowdDelta<0);
 assert.deepEqual(resolveAfterBell("BEATDOWN",90,true),{beat:"BEATDOWN",held:true,minutes:0,crowdDelta:0});
});
test("three canonical individual sides permit only scored directions and compatible finishes",()=>{
 const participants=[...base.participants,{personId:"charlie",contractId:"third"}];
 const three={matchType:"SINGLES",family:"INDIVIDUAL",participants,
  sides:participants.map((p,i)=>({sideId:"ABC"[i],participants:[p]})),scriptedWinnerSide:"C",
  plannedFinish:"CLEAN_PIN",plannedLengthMinutes:20,tempo:"SPRINT"};
 for(const directive of ["UNDERNEATH","TECHNICAL_SHOWCASE","PROTECT_LOSER"]){
  const booked=normalizeBookableMatch({...three,directive,plannedFinish:directive==="PROTECT_LOSER"?"FLASH_PIN":"CLEAN_PIN"});
  const restored=restoreEditorMatch("third",booked);
  assert.equal(restored.format,"TRIPLE_THREAT");
  assert.equal(restored.directive,directive);
  assert.deepEqual(buildBookedMatch(restored),booked);
 }
 assert.throws(()=>normalizeBookableMatch({...three,directive:"PROTECT_LOSER"}),/compatible/);
 assert.throws(()=>normalizeBookableMatch({...three,directive:"PASSING_TORCH"}),/three-way/);
 assert.throws(()=>normalizeBookableMatch({...three,afterBell:"HANDSHAKE"}),/three-way/);
});
