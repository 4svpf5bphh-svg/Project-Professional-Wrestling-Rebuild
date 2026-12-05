import assert from "node:assert/strict";
import test from "node:test";
import {DeterministicRng,deterministicSeedFromText}
  from "../src/simulation/legacy/rng.js";
import {injurySeverity,previewArchivedInjuryStoppage,rollMatchInjuries,type InjuryResolutionInput}
  from "../src/simulation/legacy/match-injuries.js";
import {scoreArchivedSinglesBeforeInjuries} from "../src/simulation/legacy/match-scoring.js";
const injured={
  skills:{inRingQuality:75,matchCraft:66,presentation:68,stamina:50,safety:25},
  popularity:58,recognition:64,momentum:61,fatigue:88,wear:70,
};
const safe={
  skills:{inRingQuality:78,matchCraft:75,presentation:73,stamina:82,safety:80},
  popularity:73,recognition:76,momentum:69,fatigue:6,wear:5,
};
const base:InjuryResolutionInput={
  worldSeed:42,matchId:"show:one",order:1,eventImportance:70,
  intent:"HIGH_RISK",style:null,plannedFinish:"CLEAN_PIN",
  plannedLengthMinutes:40,chemistryModifier:1,
  people:[injured,safe],personIds:["injured","opponent"],
  bookedWinnerId:"injured",injuryRateMultiplier:10,
};
function findOutcome(check:(value:ReturnType<typeof previewArchivedInjuryStoppage>)=>boolean){
  for(let i=0;i<10000;i++){
    const value=previewArchivedInjuryStoppage({...base,matchId:"stress:"+i});
    if(check(value))return value;
  }
  throw new Error("Seeded injury search failed");
}
test("archived scorer and injury resolver share identical pre-injury scoring outputs",()=>{
  const first=previewArchivedInjuryStoppage(base);
  const second=previewArchivedInjuryStoppage({...base});
  assert.deepEqual(first,second);
  assert.deepEqual(first.preInjury,scoreArchivedSinglesBeforeInjuries(base));
  assert.equal(first.stage,"POST_INJURY_PRE_INTERFERENCE_PRE_SHOW_FLOW");
  assert.equal(first.plannedWinnerId,"injured");
  assert.equal(first.plannedFinish,"CLEAN_PIN");
  assert.equal(first.actualWinnerId,first.injuryStoppage?"opponent":"injured");
});
test("serious injury to scripted winner forces legitimate referee stoppage and opponent wins",()=>{
  const stopped=findOutcome(r=>r.injuryStoppage);
  assert.ok(stopped.injuries.some(i=>i.personId==="injured"&&
    (i.severity==="MAJOR"||i.severity==="SEVERE")));
  assert.equal(stopped.actualWinnerId,"opponent");
  assert.equal(stopped.actualFinish,"INJURY_STOPPAGE");
  assert.equal(stopped.crowdResponse,
    Math.round(Math.max(0,stopped.preInjury.crowdResponse-4)*10)/10);
  assert.equal(stopped.plannedWinnerId,"injured");
  assert.equal(stopped.plannedFinish,"CLEAN_PIN");
  assert.ok(stopped.injuries.every(i=>i.weeksOut>=1&&i.weeksOut<=24));
});

test("rested standard bookings have fewer injuries and prolonged absences than overloaded matches",()=>{
 const run=(setup:Partial<InjuryResolutionInput>)=>{
  const results=Array.from({length:4096},(_,i)=>previewArchivedInjuryStoppage({
   ...base,...setup,matchId:"exposure:"+i,injuryRateMultiplier:1,
  }).injuries).flat();
  return {incidents:results.length,long:results.filter(injury=>injury.weeksOut>=4).length,
   longest:Math.max(0,...results.map(injury=>injury.weeksOut))};
 };
 const rested=run({people:[safe,safe],intent:"COMPETITIVE",plannedLengthMinutes:10});
 const overloaded=run({people:[injured,injured]});
 assert.ok(rested.incidents>0);
 assert.ok(overloaded.incidents>rested.incidents*3);
 assert.ok(overloaded.long>rested.long);
 assert.ok(overloaded.longest>=10&&overloaded.longest<=24);
});
test("injury to loser, or manageable minor/moderate injury, preserves scripted finish",()=>{
  const loserInjury=findOutcome(r=>r.injuries.some(i=>i.personId==="opponent") &&
    !r.injuryStoppage);
  assert.equal(loserInjury.actualWinnerId,"injured");
  assert.equal(loserInjury.actualFinish,"CLEAN_PIN");
  assert.equal(loserInjury.crowdResponse,loserInjury.preInjury.crowdResponse);
  const manageable=findOutcome(r=>r.injuries.some(i=>i.personId==="injured"&&
    (i.severity==="MINOR"||i.severity==="MODERATE"))&&!r.injuryStoppage);
  assert.equal(manageable.actualWinnerId,"injured");
  assert.equal(manageable.actualFinish,"CLEAN_PIN");
});
test("injury chance and severity consume original RNG stream after exactly 3 scoring draws",()=>{
  const matchId="stress:26";
  const result=previewArchivedInjuryStoppage({...base,matchId});
  const rng=new DeterministicRng(deterministicSeedFromText(
    `${base.worldSeed}:${matchId}:resolve`));
  // Original scoring draws: execution noise, crowd noise, actual duration.
  rng.float(-7,7);rng.float(-6,6);rng.float(0.88,1.1);
  const expected=rollMatchInjuries(rng,{...base,minutes:result.preInjury.actualLengthMinutes,
    styleEvaluation:null});
  assert.ok(expected.length>0);
  assert.deepEqual(result.injuries,expected);
});

test("personal reserve, biological age and actual elapsed time change risk within the existing cap",()=>{
 const context={people:[safe,safe],personIds:["a","b"],intent:"COMPETITIVE" as const,
  styleEvaluation:null,minutes:10,injuryRateMultiplier:1};
 const chances=(changes:Partial<Parameters<typeof rollMatchInjuries>[1]>={})=>
  rollMatchInjuries(new class extends DeterministicRng{override next(){return 0;}}(1),
   {...context,...changes}).map(injury=>injury.probability);
 const rested=chances()[0]!;
 const [older,prime]=chances({people:[{...safe,biologicalAge:54},{...safe,biologicalAge:36}]});
 assert.equal(prime,rested);
 assert.ok(older!>rested&&older!<rested*1.15);
 const [worn,safePartner]=chances({people:[injured,safe]});
 assert.ok(worn!>safePartner!*3);
 assert.ok(chances({minutes:25})[0]!>rested);
 assert.equal(chances({people:[injured,injured],minutes:50,injuryRateMultiplier:10})[0],.035);
 assert.deepEqual(chances({injuryRateMultiplier:0}),[]);
});

test("severe durations remain rare at low strain and extend with physical stress",()=>{
 const outcome=(draw:number,strain:number)=>injurySeverity(
  new class extends DeterministicRng{override next(){return draw;}}(1),strain);
 assert.equal(outcome(.559,0).severity,"MINOR");
 assert.equal(outcome(.56,0).severity,"MODERATE");
 assert.equal(outcome(.86,0).severity,"MAJOR");
 assert.deepEqual(outcome(.969,0),{severity:"MAJOR",weeksOut:10});
 assert.equal(outcome(.97,0).severity,"SEVERE");
 assert.deepEqual(outcome(.969,1),{severity:"SEVERE",weeksOut:24});
});

test("dimensional injury risk retains the match style and bounded exposure",()=>{
  const result=previewArchivedInjuryStoppage({...base,style:{
    competitiveness:75,technical:40,story:55,intensity:96,risk:98,epic:78,
  }});
  assert.equal(result.preInjury.styleResolver,"DIMENSIONAL");
  assert.ok(result.injuries.every(i=>i.probability>=0.0002&&i.probability<=0.035));
});
test("unsafe, unbooked and fabricated medical inputs fail closed",()=>{
  assert.throws(()=>previewArchivedInjuryStoppage({...base,bookedWinnerId:"referee"}),
    /Invalid booked winner/);
  assert.throws(()=>previewArchivedInjuryStoppage({...base,
    personIds:["injured","injured"]}),/Invalid booked winner/);
  assert.throws(()=>previewArchivedInjuryStoppage({...base,injuryRateMultiplier:-1}),
    /Invalid booked winner/);
  assert.throws(()=>previewArchivedInjuryStoppage({...base,injuryRateMultiplier:Infinity}),
    /Invalid booked winner/);
  assert.throws(()=>previewArchivedInjuryStoppage({...base,
    people:[{...injured,wear:NaN},safe]}),/Unknown or invalid/);
});

test("disabled medical risk never injures wrestlers in original or styled singles",()=>{
 for(let i=0;i<5000;i++){
  for(const style of [null,{competitiveness:75,technical:40,
   story:55,intensity:96,risk:98,epic:78}]){
   const result=previewArchivedInjuryStoppage({...base,style,
    injuryRateMultiplier:0,matchId:"zero-medical:"+i});
   assert.deepEqual(result.injuries,[]);
   assert.equal(result.injuryStoppage,false);
   assert.equal(result.actualWinnerId,result.plannedWinnerId);
  }
 }
});
