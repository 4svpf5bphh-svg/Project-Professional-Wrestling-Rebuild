/** Pure injury-resolution slice from archived PPW matches.ts.
 * Injury is the sole legitimate medical override of a scripted result:
 * a serious injury to the intended winner forces referee stoppage and the
 * opponent wins. Never mistake this preview for a committed medical record.
 */
import {DeterministicRng} from "./rng.js";
import {scoreArchivedSinglesBeforeInjuriesWithRng,type ScoringInput,
  type ScoredWrestler,type PreliminaryMatchScore} from "./match-scoring.js";
import type {MatchStyleExecutionEvaluation} from "./match-style.js";
import type {MatchIntent,MatchStyleProfile} from "./types.js";
import {isNoWinnerMatchFinish,type MatchFinish} from "./match-finishes.js";

export type InjurySeverity="MINOR"|"MODERATE"|"MAJOR"|"SEVERE";
export interface InjuryRecordPreview {
  personId:string;severity:InjurySeverity;weeksOut:number;probability:number;
  unexpected?:true;
}
export interface InjuryResolutionInput extends ScoringInput {
  personIds:readonly [string,string];
  bookedWinnerId:string|null;
  injuryRateMultiplier:number;
}
export interface InjuryResolutionPreview {
  stage:"POST_INJURY_PRE_INTERFERENCE_PRE_SHOW_FLOW";
  preInjury:PreliminaryMatchScore;
  injuries:InjuryRecordPreview[];
  injuryStoppage:boolean;
  plannedWinnerId:string|null;actualWinnerId:string|null;
  plannedFinish:MatchFinish;actualFinish:MatchFinish;
  crowdResponse:number;
}
export function findStoppageInjury(
  injuries:readonly InjuryRecordPreview[],winningSide:readonly string[]|null,
) {
  return injuries.find(i=>(winningSide===null||winningSide.includes(i.personId))&&
    (i.severity==="MAJOR"||i.severity==="SEVERE"));
}

/** A time-limit draw interrupted by a medical stoppage ends before the bell. */
export function injuryStoppageScore(score:PreliminaryMatchScore,finish:MatchFinish) {
  return finish==="TIME_LIMIT_DRAW"?{...score,
    actualLengthMinutes:Math.max(3,Math.floor(score.actualLengthMinutes*.75))}:score;
}

const clamp=(n:number,min:number,max:number)=>Math.max(min,Math.min(max,n));
const unexpectedInjuryRate=.0002;

interface MatchInjuryExposure {
  people:readonly ScoredWrestler[];personIds:readonly string[];
  intent:MatchIntent;style?:MatchStyleProfile|null;
  styleEvaluation:MatchStyleExecutionEvaluation|null;
  minutes:number;injuryRateMultiplier:number;
  fieldRisk?:number;probabilityLimit?:number;
}

/** One chance draw per appearance, followed by severity and duration only
 * if it lands. Working safely and arriving rested protects each performer,
 * even when other members of a field bring more risk into the match. */
export function rollMatchInjuries(rng:DeterministicRng,input:MatchInjuryExposure):InjuryRecordPreview[]{
  const {people,personIds,intent,style,styleEvaluation,minutes,injuryRateMultiplier,
    fieldRisk=0,probabilityLimit=.035}=input;
  const fieldSafety=people.reduce((sum,p)=>sum+p.skills.safety,0)/people.length;
  const risk=style?.risk??(intent==="HIGH_RISK"?82:intent==="EPIC"?61:35);
  const intentRisk=intent==="HIGH_RISK"?.006:intent==="EPIC"?.0024:
    intent==="TECHNICAL"?.0012:.0007;
  const boutRisk=style&&styleEvaluation?
    .0008+(risk/100)**2*.005+(style.intensity/100)**2*.0014+
      Math.max(0,styleEvaluation.load.physical-70)/12000:
    .00095+intentRisk;
  const injuries:InjuryRecordPreview[]=[];
  for(const [index,person] of people.entries()){
    const safety=(2*person.skills.safety+fieldSafety)/3;
    const ageLoad=clamp((person.biologicalAge??36)-36,0,18);
    const lostReserve=Math.max(0,person.fatigue-30)*.45+Math.max(0,person.wear-40)*.24+
      Math.max(0,68-safety)*.25+Math.max(0,minutes-18)*1.1+ageLoad*.28;
    const strain=clamp(lostReserve*(.55+risk/100)/65,0,1);
    const exposure=boutRisk+fieldRisk+person.fatigue/18000+person.wear/22000+
      Math.max(0,70-safety)/9000+Math.max(0,minutes-15)/12000;
    // Allocate the accident band at the top of the same chance draw. At
    // saturation it still fits inside the existing match-family cap.
    const unexpectedProbability=unexpectedInjuryRate*injuryRateMultiplier;
    const ordinaryProbability=injuryRateMultiplier===0?0:clamp(
      exposure*injuryRateMultiplier*(1+strain*.86+ageLoad*.004),
      .0002,probabilityLimit-unexpectedProbability);
    const probability=Math.min(probabilityLimit,ordinaryProbability+unexpectedProbability);
    const draw=rng.next();
    if(draw>=probability)continue;
    const unexpected=draw>=ordinaryProbability;
    injuries.push({
      personId:personIds[index]!,...injurySeverity(rng,unexpected?0:strain),probability,
      ...(unexpected?{unexpected:true}:{}),
    });
  }
  return injuries;
}
export function injurySeverity(rng:DeterministicRng,strain:number):{severity:InjurySeverity;weeksOut:number}{
  const roll=rng.next()+strain*.07;
  if(roll<0.56)return {severity:"MINOR",weeksOut:rng.int(1,2)};
  if(roll<0.86)return {severity:"MODERATE",weeksOut:rng.int(2,5)};
  if(roll<0.97)return {severity:"MAJOR",weeksOut:rng.int(5,10)};
  return {severity:"SEVERE",weeksOut:rng.int(10,18+Math.round(strain*6))};
}
/** Consume original RNG draws in original order, including severity and
 * weeks-out draws. This is preview-only until World-authoritative recording.
 */
export function previewArchivedInjuryStoppage(input:InjuryResolutionInput):InjuryResolutionPreview {
  if(!input.personIds[0]||!input.personIds[1]||
    input.personIds[0]===input.personIds[1]||
    (input.bookedWinnerId===null?!isNoWinnerMatchFinish(input.plannedFinish):
      isNoWinnerMatchFinish(input.plannedFinish)||!input.personIds.includes(input.bookedWinnerId))||
    !Number.isFinite(input.injuryRateMultiplier)||input.injuryRateMultiplier<0||
    input.injuryRateMultiplier>10)
    throw new Error("Invalid booked winner, wrestler identity or injury rate");
  const {score,rng,styleEvaluation}=scoreArchivedSinglesBeforeInjuriesWithRng(input);
  const injuries=rollMatchInjuries(rng,{...input,minutes:score.actualLengthMinutes,styleEvaluation});
  const stoppage=Boolean(findStoppageInjury(injuries,
    input.bookedWinnerId===null?null:[input.bookedWinnerId]));
  const actualWinnerId=stoppage&&input.bookedWinnerId!==null?
    input.personIds.find(id=>id!==input.bookedWinnerId)!:input.bookedWinnerId;
  const crowdResponse=stoppage?
    Math.round(clamp(score.crowdResponse-4,0,100)*10)/10:score.crowdResponse;
  return {stage:"POST_INJURY_PRE_INTERFERENCE_PRE_SHOW_FLOW",preInjury:stoppage?injuryStoppageScore(score,input.plannedFinish):score,
    injuries,injuryStoppage:stoppage,
    plannedWinnerId:input.bookedWinnerId,actualWinnerId,
    plannedFinish:input.plannedFinish,
    actualFinish:stoppage?"INJURY_STOPPAGE":input.plannedFinish,crowdResponse};
}
