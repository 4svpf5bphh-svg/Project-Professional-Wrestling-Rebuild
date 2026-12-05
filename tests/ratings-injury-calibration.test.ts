import assert from "node:assert/strict";
import test from "node:test";
import {readCanonicalMatchLayout,sideIdAt} from "../src/domain/match-sides.js";
import {assembleArchivedShowResolution} from "../src/simulation/assemble-archived-show-resolution.js";
import {previewArchivedInjuryStoppage,rollMatchInjuries} from "../src/simulation/legacy/match-injuries.js";
import {previewArchivedInterference} from "../src/simulation/legacy/match-interference.js";
import {defaultMatchStyleForIntent} from "../src/simulation/legacy/match-style.js";
import {scoreArchivedFieldBeforeInjuriesWithRng,type ScoredWrestler} from "../src/simulation/legacy/match-scoring.js";
import {DeterministicRng,deterministicSeedFromText} from "../src/simulation/legacy/rng.js";
import type {MatchIntent} from "../src/simulation/legacy/types.js";
import {simulateMultiIndividualMatch} from "../src/simulation/multi-individual-match.js";
import {simulateBookedTagMatch} from "../src/simulation/tag-match-simulation.js";

const wrestler=(skill:number,attraction:number):ScoredWrestler=>({
 skills:{inRingQuality:skill,matchCraft:skill-2,presentation:Math.max(55,attraction),
  stamina:85,safety:82},
 popularity:attraction,recognition:attraction,momentum:attraction,
 fatigue:6,wear:5,biologicalAge:28,
});
const specimens=[
 {name:"Developmental",skill:58,attraction:45,minutes:10,heat:0,prestige:0,repetition:0,intent:"COMPETITIVE"},
 {name:"Established",skill:81,attraction:69,minutes:16,heat:0,prestige:0,repetition:0,intent:"TECHNICAL"},
 {name:"Cold elite opener",skill:95,attraction:73,minutes:11,heat:0,prestige:0,repetition:0,intent:"COMPETITIVE"},
 {name:"Elite contenders",skill:94,attraction:83,minutes:17,heat:0,prestige:0,repetition:0,intent:"TECHNICAL"},
 {name:"Repeated title pairing",skill:94,attraction:83,minutes:17,heat:52,prestige:82,repetition:65,intent:"TECHNICAL"},
 {name:"Earned title payoff",skill:94,attraction:83,minutes:17,heat:83,prestige:82,repetition:12,intent:"TECHNICAL"},
 {name:"Short exceptional showcase",skill:98,attraction:96,minutes:8,heat:0,prestige:0,repetition:0,intent:"SHOWCASE"},
] satisfies Array<{name:string;skill:number;attraction:number;minutes:number;heat:number;
 prestige:number;repetition:number;intent:MatchIntent}>;

type Family="Singles"|"Teams"|"Multi-individual";
const families:Family[]=["Singles","Teams","Multi-individual"];

function field(family:Family,prefix="p"){
 const sides=Array.from({length:family==="Multi-individual"?3:2},(_,side)=>({
  sideId:sideIdAt(side),participants:Array.from({length:family==="Teams"?2:1},(_,member)=>({
   personId:`${prefix}-${side}-${member}`,contractId:`${prefix}-contract-${side}-${member}`,
  })),
 }));
 return {sides,participants:sides.flatMap(x=>x.participants)};
}

function bookedBout(family:Family,eventImportance:number,fixture:typeof specimens[number],draw:number){
 const {skill,attraction,intent,minutes,heat,prestige,repetition}=fixture;
 const style=defaultMatchStyleForIntent(intent);
 const {sides,participants}=field(family);
 const people=participants.map((_,index)=>wrestler(skill-(index%2)*2,attraction-(index%2)*3));
 const personIds=participants.map(p=>p.personId);
 const wrestlers=new Map(personIds.map((id,index)=>[id,people[index]!]));
 const plannedFinish="CLEAN_PIN";
 const payload={matchType:family==="Teams"?"TAG":family==="Singles"?"SINGLES":"MULTI_PERSON",
  family:family==="Teams"?"TEAMS":"INDIVIDUAL",sides,participants,scriptedWinnerSide:"A",
  ...(prestige?{championshipId:"calibration-title"}:{}),plannedFinish,intent};
 const layout=readCanonicalMatchLayout(payload);
 const input={layout,wrestlers,worldSeed:"8213",matchId:`q-calibration:${draw}`,
  order:fixture.name.includes("opener")?1:4,eventImportance,intent,style,
  plannedFinish,plannedLengthMinutes:minutes,chemistryModifier:skill>=90?5:1,
  injuryRateMultiplier:0,mediaReach:60,isMainEvent:!fixture.name.includes("opener")} as const;
 const originalSingles=family==="Singles"?previewArchivedInjuryStoppage({...input,
  people:[people[0]!,people[1]!],personIds:[personIds[0]!,personIds[1]!],bookedWinnerId:personIds[0]!}):null;
 const tag=family==="Teams"?{layout,result:simulateBookedTagMatch(input)}:null;
 const multi=family==="Multi-individual"?{layout,result:simulateMultiIndividualMatch(input)}:null;
 const score=originalSingles?.preInjury??tag?.result.score??multi!.result.score;
 const bout={slotId:input.matchId,position:0,score,plannedFinish,personIds,tag,multi,
  winnerId:personIds[0],injuryPreview:originalSingles,
  interferencePreview:originalSingles?previewArchivedInterference(originalSingles,null,null):null};
 const audience={slotId:input.matchId,payload,sides:sides.map(side=>({
  id:side.sideId,people:side.participants.map(x=>x.personId),
 })),tag:family==="Teams",women:family==="Teams",technical:style.technical,
 story:style.story,spectacle:style.intensity,
 memory:heat?{heat,repetition,progressed:heat>=80,...(heat>=80?{finale:"TITLE_SHOWDOWN"}:{})}:undefined,
 titlePrestige:prestige||undefined,
 talent:participants.map(({personId:id},index)=>({id,popularity:people[index]!.popularity,
  recognition:people[index]!.recognition,stage:"PRIME",alignment:index%2?"HEEL":"FACE"}))};
 const opener=fixture.name.includes("opener");
 const closer=field("Singles","closer");
 const closerIds=closer.participants.map(participant=>participant.personId) as [string,string];
 const closerWrestler=wrestler(82,76);
 const closerMatchId="calibration-closer";
 const closerPreview=opener?previewArchivedInjuryStoppage({...input,
  matchId:closerMatchId,order:4,plannedLengthMinutes:18,
  people:[closerWrestler,closerWrestler],personIds:closerIds,bookedWinnerId:closerIds[0],
 }):null;
 const followOn=closerPreview?{
  slotId:closerMatchId,position:1,score:closerPreview.preInjury,plannedFinish,personIds:closerIds,
  winnerId:closerIds[0],injuryPreview:closerPreview,
  interferencePreview:previewArchivedInterference(closerPreview,null,null),
 }:null;
 const closerAudience={slotId:closerMatchId,payload:{intent},tag:false,women:false,
  technical:style.technical,story:style.story,spectacle:style.intensity,
  sides:closer.sides.map(side=>({id:side.sideId,people:side.participants.map(x=>x.personId)})),
  talent:closerIds.map(id=>({id,popularity:76,recognition:76,stage:"PRIME",alignment:"FACE"})),
 };
 const certified=assembleArchivedShowResolution({
  worldId:"ratings-world",promotionId:"ratings-company",showId:"ratings-show",year:1,week:12,
  titleBookings:prestige&&family!=="Teams"?[{slotId:input.matchId}]:[],
  tagTitleBookings:prestige&&family==="Teams"?[{slotId:input.matchId}]:[],showStaff:[],
  ratingContext:[{intent,prestige,earnedBuildHeat:heat}],
  audienceProfile:{interest:65,loyalty:66,home:true,risk:50,workrate:75,stars:65},
  audienceMatches:followOn?[audience,closerAudience]:[audience],
  projections:followOn?[bout,followOn]:[bout],
 } as unknown as Parameters<typeof assembleArchivedShowResolution>[0],[],"rating-fixture");
 const match=certified.receipt.matches[0]!;
 assert.equal(match.actualFinish,plannedFinish);
 assert.equal(match.actualWinnerSide,"A");
 return {execution:score.executionQuality,preliminary:score.criticalRatingStars,
  initialCrowd:score.crowdResponse,finalCrowd:match.crowdResponse,minutes:score.actualLengthMinutes,
  stars:certified.ratings.get(input.matchId)!};
}

test("representative certified bookings retain distinct execution, response and upper rating ranges",()=>{
 const results=[];
 for(const family of families)for(const event of [65,90])for(const fixture of specimens){
  const runs=Array.from({length:32},(_,draw)=>bookedBout(family,event,fixture,draw));
  const bins=[0,0,0,0,0];
  for(const {stars} of runs){
   const bin=stars===5?4:stars===4.75?3:stars>=4?2:stars>3?1:0;
   bins[bin]=bins[bin]!+1;
  }
  const mean=(key:keyof typeof runs[number])=>Math.round(runs.reduce((n,run)=>n+run[key],0)*10/runs.length)/10;
  results.push({family,event,name:fixture.name,bins,
   means:[mean("execution"),mean("preliminary"),mean("initialCrowd"),mean("finalCrowd"),mean("minutes")]});
  if(fixture.name==="Developmental")assert.equal(bins[3]!+bins[4]!,0);
  if(fixture.name==="Cold elite opener"&&event===65)assert.ok(bins[4]!<=3);
  if(fixture.name==="Short exceptional showcase")assert.ok(bins[4]!>0);
 }
 for(const family of families)for(const event of [65,90]){
  const pair=results.filter(x=>x.family===family&&x.event===event);
  const earned=pair.find(row=>row.name==="Earned title payoff")!.bins;
  const repeated=pair.find(row=>row.name==="Repeated title pairing")!.bins;
  assert.ok(earned[4]!>repeated[4]!);
 }
 if(process.env.PPW_Q_FOCUSED_EVIDENCE==="1")console.log("Q rating sweep",JSON.stringify(results));
});

test("mature headline cohorts distinguish elite work, repeat bookings and earned finishes",()=>{
 const mature=[
  {name:"Mature popular roster",skill:82,attraction:97,minutes:16,heat:0,prestige:0,repetition:0,intent:"TECHNICAL"},
  {name:"Mature new elite pairing",skill:95,attraction:96,minutes:18,heat:0,prestige:0,repetition:0,intent:"TECHNICAL"},
  {name:"Mature repetitive title pairing",skill:95,attraction:96,minutes:18,heat:54,prestige:88,repetition:85,intent:"TECHNICAL"},
  {name:"Mature earned title payoff",skill:95,attraction:96,minutes:18,heat:85,prestige:88,repetition:13,intent:"TECHNICAL"},
 ] satisfies typeof specimens;
 const results=[];
 for(const fixture of mature){
  const runs=families.flatMap(family=>[65,90].flatMap(event=>
   Array.from({length:64},(_,draw)=>bookedBout(family,event,fixture,draw))));
  const exceptional=runs.filter(run=>run.stars>=4.75).length;
  const five=runs.filter(run=>run.stars===5).length;
  const mean=(key:"execution"|"initialCrowd"|"finalCrowd")=>
   Math.round(runs.reduce((sum,run)=>sum+run[key],0)*10/runs.length)/10;
  results.push({name:fixture.name,runs:runs.length,exceptional,five,
   execution:mean("execution"),initialCrowd:mean("initialCrowd"),finalCrowd:mean("finalCrowd")});
 }
 if(process.env.PPW_BALANCE_MPR1==="1")console.log("MPR1 mature ratings",JSON.stringify(results));
 assert.ok(results[0]!.exceptional<results[1]!.exceptional);
 assert.ok(results[2]!.five<results[1]!.five);
 assert.ok(results[1]!.five>0&&results[1]!.five<results[3]!.five);
 assert.ok(results[1]!.exceptional>results[1]!.five*2);
});

class AppearanceDraw extends DeterministicRng{
 private index=0;
 constructor(private readonly draws:readonly number[]){super(1);}
 override next(){
  assert.ok(this.index<this.draws.length,"A bout must draw once for exposure and at most twice for injury");
  return this.draws[this.index++]!;
 }
}

test("common medical draws retain the strain gradient and bounded injury duration",()=>{
 const healthy={...wrestler(76,69),fatigue:0,wear:0,skills:{...wrestler(76,69).skills,safety:96}};
 const rested=wrestler(76,69);
 const worn={...rested,fatigue:54,wear:54,skills:{...rested.skills,safety:50}};
 const cohorts=[
  {name:"Healthy safe",person:healthy,intent:"COMPETITIVE",minutes:10},
  {name:"Rested prime",person:rested,intent:"COMPETITIVE",minutes:10},
  {name:"Rested older",person:{...rested,biologicalAge:54},intent:"COMPETITIVE",minutes:10},
  {name:"Same-week repeat",person:{...rested,fatigue:24,wear:6},intent:"COMPETITIVE",minutes:10},
  {name:"Rested dangerous",person:rested,intent:"HIGH_RISK",minutes:10},
  {name:"Rested safe style",person:rested,intent:"COMPETITIVE",minutes:10,
   style:{competitiveness:60,technical:65,story:40,intensity:30,risk:10,epic:20}},
  {name:"Rested dangerous style",person:rested,intent:"COMPETITIVE",minutes:10,
   style:{competitiveness:60,technical:50,story:40,intensity:90,risk:95,epic:20}},
  {name:"Worn prime",person:worn,intent:"HIGH_RISK",minutes:31},
  {name:"Worn older",person:{...worn,biologicalAge:54},intent:"HIGH_RISK",minutes:31},
  {name:"Disabled",person:worn,intent:"HIGH_RISK",minutes:31,injuryRateMultiplier:0},
 ] satisfies Array<{name:string;person:ScoredWrestler;intent:MatchIntent;minutes:number;injuryRateMultiplier?:number;style?:ReturnType<typeof defaultMatchStyleForIntent>}>;
 const exposures=262144;
 const summary=cohorts.map(({name,person,intent,minutes,injuryRateMultiplier=1,style})=>{
  const styleEvaluation=style?scoreArchivedFieldBeforeInjuriesWithRng({
   worldSeed:8213,matchId:"q-style",order:1,eventImportance:65,
   plannedFinish:"CLEAN_PIN",plannedLengthMinutes:minutes,chemistryModifier:0,
   people:[person,person],intent,style,
  }).styleEvaluation:null;
  const rng=new DeterministicRng(8213);
  const counts={MINOR:0,MODERATE:0,MAJOR:0,SEVERE:0};
  const unexpected={MINOR:0,MODERATE:0,MAJOR:0,SEVERE:0};
  let total=0,weeks=0;
  for(let i=0;i<exposures;i++){
   const [injury]=rollMatchInjuries(new AppearanceDraw([rng.next(),rng.next(),rng.next()]),{
    people:[person],personIds:["p"],intent,minutes,style,styleEvaluation,injuryRateMultiplier,
   });
   if(!injury)continue;
   total++;
   counts[injury.severity]++;
   if(injury.unexpected)unexpected[injury.severity]++;
   weeks+=injury.weeksOut;
   assert.ok(injury.weeksOut>=1&&injury.weeksOut<=24);
  }
  return {name,exposures,total,weeks,counts,unexpected};
 });
 const count=(name:string)=>summary.find(result=>result.name===name)!.total;
 assert.equal(count("Disabled"),0);
 assert.ok(count("Healthy safe")>0);
 assert.ok(count("Rested older")>count("Rested prime"));
 assert.ok(count("Same-week repeat")>count("Rested prime"));
 assert.ok(count("Rested dangerous")>count("Same-week repeat"));
 assert.ok(count("Rested dangerous style")>count("Rested safe style")*2);
 assert.ok(count("Worn older")>count("Worn prime")&&count("Worn prime")>count("Rested dangerous")*2);
 if(process.env.PPW_Q_FOCUSED_EVIDENCE==="1")console.log("Q medical sweep",JSON.stringify(summary));
});

test("unexpected injuries occupy one bounded band and severe accidents use the neutral duration range",()=>{
 const healthy={...wrestler(80,70),fatigue:0,wear:0};
 const context={people:[healthy],personIds:["p"],intent:"COMPETITIVE" as const,
  minutes:10,styleEvaluation:null,injuryRateMultiplier:1};
 const [ordinary]=rollMatchInjuries(new AppearanceDraw([.00164,.97,.999]),context);
 const [unexpected]=rollMatchInjuries(new AppearanceDraw([.00184,.97,.999]),context);
 assert.equal(ordinary?.unexpected,undefined);
 assert.deepEqual(unexpected,{personId:"p",severity:"SEVERE",weeksOut:18,
  probability:ordinary?.probability,unexpected:true});
 assert.deepEqual(rollMatchInjuries(new AppearanceDraw([.00185]),context),[]);
 assert.deepEqual(rollMatchInjuries(new AppearanceDraw([0]),{...context,injuryRateMultiplier:0}),[]);
 const strained={...healthy,fatigue:100,wear:100,biologicalAge:54};
 for(const cap of [.035,.045]){
  const stress={...context,people:[strained],intent:"HIGH_RISK" as const,
   minutes:50,injuryRateMultiplier:10,probabilityLimit:cap};
  const draw=cap-.001;
  assert.equal(rollMatchInjuries(new AppearanceDraw([draw,.8,.5]),stress)[0]?.unexpected,true);
  assert.deepEqual(rollMatchInjuries(new AppearanceDraw([cap]),stress),[]);
 }
});

test("rare accidents can legitimately stop singles, tag and multi-individual bouts",()=>{
 const healthy={...wrestler(84,72),fatigue:0,wear:0};
 for(const [family,drawFinish] of [["Singles",false],["Singles",true],
  ["Teams",false],["Teams",true],["Multi-individual",false]] as const){
  const {sides,participants}=field(family);
  const plannedFinish=drawFinish?"TIME_LIMIT_DRAW":"CLEAN_PIN";
  const layout=readCanonicalMatchLayout({
   matchType:family==="Teams"?"TAG":family==="Singles"?"SINGLES":"MULTI_PERSON",
   family:family==="Teams"?"TEAMS":"INDIVIDUAL",sides,participants,
   scriptedWinnerSide:drawFinish?null:"A",plannedFinish,
  });
  const wrestlers=new Map(participants.map(({personId})=>[personId,healthy]));
  const worldSeed="8213";
  const threshold=family==="Multi-individual"?.00255:.00165;
  let matchId="";
  for(let index=0;index<160000;index++){
   const candidate=`q-accident:${index}`;
   const rng=new DeterministicRng(deterministicSeedFromText(`${worldSeed}:${candidate}:resolve`));
   rng.next();rng.next();rng.next();
   const chance=rng.next();
   if(chance>=threshold&&chance<threshold+.0002&&rng.next()>=.86){
    matchId=candidate;
    break;
   }
  }
  assert.ok(matchId,`${family} should have a reproducible severe or major rare-tail draw`);
  const input={layout,wrestlers,worldSeed,matchId,order:1,eventImportance:65,intent:"COMPETITIVE",style:null,
   plannedFinish,plannedLengthMinutes:10,chemistryModifier:0,injuryRateMultiplier:1,
   mediaReach:60,isMainEvent:false} as const;
  const run=(multiplier:number)=>{
   const context={...input,injuryRateMultiplier:multiplier};
   if(family==="Singles"){
    const result=previewArchivedInjuryStoppage({...context,people:[healthy,healthy],
     personIds:[participants[0]!.personId,participants[1]!.personId],
     bookedWinnerId:drawFinish?null:participants[0]!.personId});
    return {finish:result.actualFinish,winner:result.actualWinnerId,injuries:result.injuries,
     minutes:result.preInjury.actualLengthMinutes,execution:result.preInjury.executionQuality};
   }
   if(family==="Teams"){
    const result=simulateBookedTagMatch(context);
    return {finish:result.final.actualFinish,winner:result.actualWinnerSide,injuries:result.injury.injuries,
     minutes:result.score.actualLengthMinutes,execution:result.score.executionQuality};
   }
   const result=simulateMultiIndividualMatch(context);
   return {finish:result.actualFinish,winner:result.actualWinnerSide,injuries:result.injuries,
    minutes:result.score.actualLengthMinutes,execution:result.score.executionQuality};
  };
  const stopped=run(1),clear=run(0);
  assert.deepEqual(run(1),stopped);
  assert.equal(stopped.finish,"INJURY_STOPPAGE");
  assert.equal(stopped.winner,drawFinish?null:family==="Singles"?participants[1]!.personId:"B");
  assert.equal(stopped.injuries[0]?.personId,participants[0]!.personId);
  assert.equal(stopped.injuries.length,new Set(stopped.injuries.map(i=>i.personId)).size);
  assert.equal(stopped.minutes,drawFinish?7:clear.minutes);
  assert.equal(stopped.execution,clear.execution);
  assert.equal(clear.finish,plannedFinish);
  assert.deepEqual(clear.injuries,[]);
 }
});
