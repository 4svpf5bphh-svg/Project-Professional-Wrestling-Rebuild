/** Independent opponent fields (3/4-way and 6–30-person battle royals).
 * ALL athletes contribute to the archived scoring averages, with an
 * additional deterministic per-wrestler medical exposure and career result.
 * No two-sided run-in is interpreted as a three/four-way interference.
 */
import type {CanonicalMatchLayout,MatchSideId} from "../domain/match-sides.js";
import {scoreArchivedFieldBeforeInjuriesWithRng,type ScoredWrestler}
 from "./legacy/match-scoring.js";
import type {MatchIntent,MatchStyleProfile} from "./legacy/types.js";
import type {MatchFinish} from "./legacy/match-finishes.js";
import type {MatchStipulation} from "../domain/match-stipulations.js";
import {injurySeverity,injuryStrain} from "./legacy/match-injuries.js";
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
const round1=(n:number)=>Math.round(n*10)/10;
const round2=(n:number)=>Math.round(n*100)/100;
export interface MultiIndividualInput{
 layout:CanonicalMatchLayout;
 wrestlers:ReadonlyMap<string,ScoredWrestler>;
 worldSeed:string;matchId:string;order:number;eventImportance:number;
 presentationAdjustment?:{execution:number;crowd:number};
 distinctAttraction?:boolean;
 intent:MatchIntent;style?:MatchStyleProfile|null;chemistryModifier?:number;plannedFinish:MatchFinish;plannedLengthMinutes:number;
 injuryRateMultiplier:number;mediaReach:number;isMainEvent:boolean;
 stipulation?:MatchStipulation;
}
export function simulateMultiIndividualMatch(input:MultiIndividualInput){
 const {layout}=input;
 if(layout.family!=="INDIVIDUAL"||
  !([3,4].includes(layout.sides.length)||
    (layout.sides.length>=6&&layout.sides.length<=30&&
     layout.ruleset==="ELIMINATION"&&
     layout.eliminationOrder.length===layout.sides.length-1))||
  layout.sides.some(s=>s.participants.length!==1)||
  !Number.isFinite(input.injuryRateMultiplier)||
  input.injuryRateMultiplier<0||input.injuryRateMultiplier>10||
  !Number.isFinite(input.mediaReach)||input.mediaReach<0||input.mediaReach>1000000)
  throw new Error("Individual scoring requires 3/4-way or authored battle royal");
 const ids=layout.participants.map(p=>p.personId);
 const people=ids.map(id=>{
  const p=input.wrestlers.get(id);
  if(!p)throw new Error("Missing multi-person wrestler attributes");
  return p;
 });
 const {score,rng}=scoreArchivedFieldBeforeInjuriesWithRng({
  worldSeed:input.worldSeed,matchId:input.matchId,order:input.order,
  eventImportance:input.eventImportance,intent:input.intent,
  style:input.style??null,plannedFinish:layout.sides.length>4?"CLEAN_PIN":input.plannedFinish,
  presentationAdjustment:input.presentationAdjustment,distinctAttraction:input.distinctAttraction,
  plannedLengthMinutes:input.plannedLengthMinutes,chemistryModifier:input.chemistryModifier??0,people,
  stipulation:input.stipulation,
 });
 const injuries: {personId:string;severity:"MINOR"|"MODERATE"|"MAJOR"|"SEVERE";
  weeksOut:number}[]=[];
 for(let i=0;i<people.length;i++){
  const p=people[i]!;
  const intentRisk=input.intent==="HIGH_RISK"?.006:
   input.intent==="EPIC"?.0024:input.intent==="TECHNICAL"?.0012:.0007;
  const strain=injuryStrain(p,score.actualLengthMinutes,input.style?.risk??
   (input.intent==="HIGH_RISK"?82:input.intent==="EPIC"?61:35),p.skills.safety);
  const probability=input.injuryRateMultiplier===0?0:clamp((.001+intentRisk+p.fatigue/18000+
   p.wear/22000+Math.max(0,70-p.skills.safety)/9000+
   Math.max(0,input.plannedLengthMinutes-15)/12000+
   Math.min(8,people.length-2)*.0009)*input.injuryRateMultiplier*(1+strain*.65),.0002,.045);
  if(!rng.chance(probability))continue;
  injuries.push({personId:ids[i]!,...injurySeverity(rng,strain)});
 }
 const plannedSide=layout.scriptedWinnerSide;
 const plannedIndex=layout.sides.findIndex(x=>x.sideId===plannedSide);
 const injuredWinner=injuries.find(x=>x.personId===ids[plannedIndex]&&
  (x.severity==="MAJOR"||x.severity==="SEVERE"));
 // The medical stoppage alternate is explicit and deterministic: strongest
 // eligible booked opponent on the same card, NOT a new random winner.
 const strongest=people.map((p,i)=>({i,rank:p.skills.inRingQuality*.45+
  p.momentum*.3+p.skills.stamina*.25})).filter(x=>x.i!==plannedIndex)
  .sort((a,b)=>b.rank-a.rank||a.i-b.i)[0]!;
 const actualIndex=injuredWinner?strongest.i:plannedIndex;
 const actualWinnerSide=layout.sides[actualIndex]!.sideId;
 const actualFinish=injuredWinner?"INJURY_STOPPAGE":layout.sides.length>4?
  "OVER_THE_TOP_ROPE":input.plannedFinish;
 const crowdResponse=injuredWinner?round1(clamp(score.crowdResponse-4,0,100)):
  score.crowdResponse;
 const completedEliminationOrder=injuredWinner?[]:[...layout.eliminationOrder];
 const eliminationRank=new Map(completedEliminationOrder.map((side,index)=>[side,index]));
 const members=people.map((p,i)=>{
  const injury=injuries.find(x=>x.personId===ids[i])??null;
  const won=i===actualIndex;
  const rank=eliminationRank.get(layout.sides[i]!.sideId);
  // Only order is certified. Earlier exits use a bounded share of the
  // ordinary bout load, without inventing timestamps or reducing injuries.
  const exposure=rank===undefined?1:.4+.6*(rank+1)/completedEliminationOrder.length;
  const baseLoad=score.actualLengthMinutes*exposure*
   (input.intent==="HIGH_RISK"?.7:input.intent==="EPIC"?.61:.47)*
   (1.15-p.skills.stamina/220);
  const fatigueFloor=injury?
   ({MINOR:35,MODERATE:50,MAJOR:65,SEVERE:80})[injury.severity]:0;
  const injuryWear=injury?
   ({MINOR:.5,MODERATE:1.5,MAJOR:3,SEVERE:5})[injury.severity]:0;
  const wear=score.actualLengthMinutes*exposure*
   (input.intent==="HIGH_RISK"?.018:input.intent==="EPIC"?.012:.008)*
   (1.15-p.skills.safety/260);
  const momentumDelta=won?1.5:score.criticalRatingStars>=4?.3:-.4;
  const recognitionGain=(.025+input.mediaReach/3000+
   input.eventImportance/5000+(input.isMainEvent?.015:0))*
   Math.max(.08,1-p.recognition/108);
  const popularityGain=(Math.max(0,crowdResponse-55)/800+
   Math.max(0,score.criticalRatingStars-2.5)*.035+
   (won?.012:0))*Math.max(.12,1-p.popularity/108)-
   (score.criticalRatingStars<1.75?.02:0);
  return {personId:ids[i]!,sideId:layout.sides[i]!.sideId,
   won,injury,
   before:{fatigue:p.fatigue,wear:p.wear,momentum:p.momentum,
    recognition:p.recognition,popularity:p.popularity},
   after:{fatigue:round1(clamp(Math.max(p.fatigue,fatigueFloor)+baseLoad,0,100)),
    wear:round1(clamp(p.wear+injuryWear+wear,0,100)),
    momentum:round1(clamp(p.momentum+momentumDelta,0,100)),
    recognition:round2(clamp(p.recognition+recognitionGain,0,100)),
    popularity:round2(clamp(p.popularity+popularityGain,0,100))}};
 });
 return {score:{...score,crowdResponse},members,injuries,
  plannedWinnerSide:plannedSide,actualWinnerSide,actualFinish,
  injuryStoppage:Boolean(injuredWinner),
  completedEliminationOrder,
  medical:injuredWinner?{injuredPersonId:injuredWinner.personId,
   severity:injuredWinner.severity as "MAJOR"|"SEVERE",stoppage:true as const}:null};
}
