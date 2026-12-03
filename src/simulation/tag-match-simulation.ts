/** Deterministic 2v2 through 5v5 simulation. Every member is evaluated and
 * injured individually; scripted winning TEAM remains canonical unless a
 * serious medical incident to that team requires a stoppage.
 * Reuses archived PPW quality/crowd equations on both side-average profiles.
 */
import type {CanonicalMatchLayout} from "../domain/match-sides.js";
import {scoreArchivedFieldBeforeInjuriesWithRng,type ScoredWrestler,
 type ScoringInput} from "./legacy/match-scoring.js";
import type {MatchIntent,MatchStyleProfile} from "./legacy/types.js";
import {isNoWinnerMatchFinish,type MatchFinish} from "./legacy/match-finishes.js";
import type {MatchStipulation} from "../domain/match-stipulations.js";
import {findStoppageInjury,injuryStoppageScore,type InjuryResolutionPreview,type InjuryRecordPreview}
 from "./legacy/match-injuries.js";
import {drawnMatchMomentumDelta,loserMomentumDelta,winnerMomentumDelta,winnerPopularityGain}
 from "./legacy/match-consequences.js";
import {previewArchivedInterference,type BookedInterference,
 type InterfererReadiness} from "./legacy/match-interference.js";
export interface TagSimulationInput{
 layout:CanonicalMatchLayout;wrestlers:ReadonlyMap<string,ScoredWrestler>;
 worldSeed:string;matchId:string;order:number;eventImportance:number;
 intent:MatchIntent;style?:MatchStyleProfile|null;plannedFinish:MatchFinish;plannedLengthMinutes:number;
 presentationAdjustment?:{execution:number;crowd:number};
 distinctAttraction?:boolean;
 chemistryModifier:number;injuryRateMultiplier:number;
 stipulation?:MatchStipulation;
 mediaReach:number;isMainEvent:boolean;
 interference?:BookedInterference|null;interferer?:InterfererReadiness|null;
}
const clamp=(n:number,min:number,max:number)=>Math.max(min,Math.min(max,n));
const round1=(n:number)=>Math.round(n*10)/10;
function mean(xs:readonly number[]):number{return xs.reduce((a,b)=>a+b,0)/xs.length}
function average(team:readonly ScoredWrestler[]):ScoredWrestler{
 const s=team.map(p=>p.skills);
 return {skills:{
  inRingQuality:mean(s.map(x=>x.inRingQuality)),
  matchCraft:mean(s.map(x=>x.matchCraft)),
  presentation:mean(s.map(x=>x.presentation)),
  stamina:mean(s.map(x=>x.stamina)),
  safety:mean(s.map(x=>x.safety)),
 },popularity:mean(team.map(x=>x.popularity)),
 recognition:mean(team.map(x=>x.recognition)),
 momentum:mean(team.map(x=>x.momentum)),
 fatigue:mean(team.map(x=>x.fatigue)),wear:mean(team.map(x=>x.wear))};
}
export function simulateBookedTagMatch(input:TagSimulationInput){
 const {layout}=input;
 if(layout.family!=="TEAMS"||layout.sides.length<2||layout.sides.length>6||
  layout.sides.some(x=>x.participants.length<2||
   x.participants.length>5||
   x.participants.length!==layout.sides[0]!.participants.length)||
  !Number.isFinite(input.injuryRateMultiplier)||input.injuryRateMultiplier<0||
  input.injuryRateMultiplier>10||
  !Number.isFinite(input.mediaReach)||input.mediaReach<0||input.mediaReach>1000000)
  throw new Error("Team simulator supports 2–6 equal sides of 2 to 5 wrestlers");
 if((layout.scriptedWinnerSide===null)!==isNoWinnerMatchFinish(input.plannedFinish)||
  (layout.scriptedWinnerSide===null&&(layout.sides.length!==2||
   layout.ruleset==="ELIMINATION"||input.interference)))
  throw new Error("Invalid booked team outcome");
 const ids=layout.sides.flatMap(x=>x.participants.map(p=>p.personId));
 const people=ids.map(id=>{
  const person=input.wrestlers.get(id);
  if(!person)throw new Error("Missing booked tag wrestler attributes");
  return person;
 });
 const teamSize=layout.sides[0]!.participants.length;
 const teams=layout.sides.map((_,i)=>people.slice(i*teamSize,(i+1)*teamSize));
 if(layout.sides.length>2&&input.interference)
  throw new Error("Multi-team run-ins require separate authored rules");
 const scoring:ScoringInput={
  worldSeed:input.worldSeed,matchId:input.matchId,order:input.order,
  eventImportance:input.eventImportance,intent:input.intent,style:input.style??null,
  plannedFinish:input.plannedFinish,plannedLengthMinutes:input.plannedLengthMinutes,
  chemistryModifier:input.chemistryModifier,stipulation:input.stipulation,
  presentationAdjustment:input.presentationAdjustment,distinctAttraction:input.distinctAttraction,
  people:teams.map(average) as [ScoredWrestler,ScoredWrestler],
 };
 const {score:preliminary,rng}=scoreArchivedFieldBeforeInjuriesWithRng(scoring);
 const avgSafety=mean(people.map(p=>p.skills.safety));
 const injuries:InjuryRecordPreview[]=[];
 for(let index=0;index<people.length;index++){
  const p=people[index]!,personId=ids[index]!;
  const intentRisk=input.intent==="HIGH_RISK"?.006:
   input.intent==="EPIC"?.0024:input.intent==="TECHNICAL"?.0012:.0007;
  const probability=input.injuryRateMultiplier===0?0:clamp((.0007+intentRisk+p.fatigue/18000+
   p.wear/22000+Math.max(0,70-avgSafety)/9000+
   Math.max(0,input.plannedLengthMinutes-15)/12000+
   (teamSize-2)*.00025)*
   input.injuryRateMultiplier,.0002,.035);
  if(!rng.chance(probability))continue;
  const roll=rng.next();
  const severity=roll<.56?"MINOR":roll<.86?"MODERATE":
   roll<.97?"MAJOR":"SEVERE";
  const weeksOut=severity==="MINOR"?rng.int(1,2):
   severity==="MODERATE"?rng.int(2,5):
   severity==="MAJOR"?rng.int(5,10):rng.int(10,18);
  injuries.push({personId,severity,weeksOut,probability});
 }
 const plannedSide=layout.scriptedWinnerSide;
 const opponentSide=layout.sides.filter(x=>x.sideId!==plannedSide)
  .map(s=>({s,quality:mean(s.participants.map(p=>
    input.wrestlers.get(p.personId)!.skills.inRingQuality))}))
  .sort((a,b)=>b.quality-a.quality||
    a.s.sideId.localeCompare(b.s.sideId,"en"))[0]!.s;
 const injuryStoppage=Boolean(findStoppageInjury(injuries,plannedSide===null?null:
  layout.sides.find(s=>s.sideId===plannedSide)!.participants.map(p=>p.personId)));
 const actualSide=injuryStoppage&&plannedSide!==null?opponentSide.sideId:plannedSide;
 const representative=(sideId:string|null)=>layout.sides.find(s=>s.sideId===sideId)
  ?.participants[0]?.personId??null;
 const score=injuryStoppage?injuryStoppageScore(preliminary,input.plannedFinish):preliminary;
 const injury:InjuryResolutionPreview={
  stage:"POST_INJURY_PRE_INTERFERENCE_PRE_SHOW_FLOW",
  preInjury:score,injuries,injuryStoppage,
  plannedWinnerId:representative(plannedSide),
  actualWinnerId:representative(actualSide),
  plannedFinish:input.plannedFinish,
  actualFinish:injuryStoppage?"INJURY_STOPPAGE":input.plannedFinish,
  crowdResponse:injuryStoppage?round1(clamp(score.crowdResponse-4,0,100)):score.crowdResponse,
 };
 const final=previewArchivedInterference(injury,
  input.interference??null,input.interferer??null);
 // Full participant consequence summaries. These are immutable calculated
 // evidence until the generic career settlement writer is implemented.
 const members=ids.map((personId,i)=>{
  const person=people[i]!;
  const injuryRecord=injuries.find(x=>x.personId===personId)??null;
  const won=layout.sides.find(x=>x.participants.some(p=>p.personId===personId))!
   .sideId===actualSide;
  const load=score.actualLengthMinutes*(input.intent==="HIGH_RISK"?.72:
   input.intent==="EPIC"?.62:.48)*(1.15-person.skills.stamina/220);
  const wear=score.actualLengthMinutes*(input.intent==="HIGH_RISK"?.018:
   input.intent==="EPIC"?.012:.008)*(1.15-person.skills.safety/260);
  const fatigueFloor=injuryRecord?
   ({MINOR:35,MODERATE:50,MAJOR:65,SEVERE:80})[injuryRecord.severity]:0;
  const injuryWear=injuryRecord?
   ({MINOR:.5,MODERATE:1.5,MAJOR:3,SEVERE:5})[injuryRecord.severity]:0;
  const momentumDelta=actualSide===null?
   drawnMatchMomentumDelta(score.criticalRatingStars,final.crowdResponse):
   won?winnerMomentumDelta(final.actualFinish):
    loserMomentumDelta(final.actualFinish,score.criticalRatingStars>=4);
  const exposure=.025+input.mediaReach/3000+
    input.eventImportance/5000+(input.isMainEvent?.015:0);
  const recognitionGain=exposure*Math.max(.08,1-person.recognition/108);
  const crowdGain=Math.max(0,final.crowdResponse-55)/800;
  const performanceGain=Math.max(0,score.criticalRatingStars-2.5)*.035;
  const winnerGain=won?winnerPopularityGain(final.actualFinish):0;
  const poorPenalty=score.criticalRatingStars<1.75?.02:
    final.crowdResponse<32?.01:0;
  const popularityDelta=(crowdGain+performanceGain+winnerGain)*
    Math.max(.12,1-person.popularity/108)-poorPenalty;
  const before={fatigue:person.fatigue,wear:person.wear,
   momentum:person.momentum,recognition:person.recognition,
   popularity:person.popularity};
  const after={fatigue:round1(clamp(Math.max(person.fatigue,fatigueFloor)+load,0,100)),
    wear:round1(clamp(person.wear+injuryWear+wear,0,100)),
    momentum:round1(clamp(person.momentum+momentumDelta,0,100)),
    recognition:Math.round(clamp(person.recognition+recognitionGain,0,100)*100)/100,
    popularity:Math.round(clamp(person.popularity+popularityDelta,0,100)*100)/100};
  return {personId,sideId:layout.sides[Math.floor(i/teamSize)]!.sideId,
   won,injury:injuryRecord,before,after};
 });
 return {score,injury,final,members,actualWinnerSide:actualSide,
  plannedWinnerSide:plannedSide,
  completedEliminationOrder:injuryStoppage?[]:[...layout.eliminationOrder]};
}
