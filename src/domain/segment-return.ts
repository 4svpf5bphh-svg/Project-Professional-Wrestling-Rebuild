import {isReturnPurpose,returnCandidateIds} from "./angle-scene.js";
import {MIN_RETURN_ABSENCE_WEEKS} from "./live-appearance-history.js";
import {PROGRAMME_HEAT_BANDS} from "./programme-signals.js";
import type {AuthoredSegment} from "../simulation/legacy/show-segments.js";

export type ReturnAbsenceBasis="ABSENCE"|"CLEARED_INJURY"|"EXILE";

export interface ReturnMedicalRecord{
 injuredWeekIndex:number;
 clearedWeekIndex:number;
 weeksOut:number;
 severity:"MINOR"|"MODERATE"|"MAJOR"|"SEVERE";
 status:"ACTIVE"|"RECOVERED";
}

export interface ReturnPerformerHistory{
 personId:string;
 /** Most recent completed physical show week index in this promotion strictly before the current week. */
 lastAppearedWeekIndex:number|null;
 medicalAbsence?:ReturnMedicalRecord|null;
 exileWeekIndex?:number|null;
}

export interface CertifiedSegmentReturn{
 personId:string;
 weeksAway:number;
 basis:ReturnAbsenceBasis;
 pop:number;
}

export function isCertifiedSegmentReturn(value:unknown):value is CertifiedSegmentReturn{
 if(!value||typeof value!=="object"||Array.isArray(value))return false;
 const item=value as Record<string,unknown>;
 return typeof item.personId==="string"&&item.personId.trim().length>0&&item.personId.length<=200&&
  typeof item.weeksAway==="number"&&Number.isSafeInteger(item.weeksAway)&&item.weeksAway<=520&&
  typeof item.pop==="number"&&Number.isFinite(item.pop)&&(
   item.basis==="EXILE"?item.weeksAway>=0&&(item.pop===0||item.pop>=2&&item.pop<=6):
    (item.basis==="ABSENCE"||item.basis==="CLEARED_INJURY")&&item.weeksAway>=1&&item.pop>=2&&item.pop<=6);
}

export function certifySegmentReturn(input:{
 segment:AuthoredSegment;
 currentWeekIndex:number;
 histories:readonly ReturnPerformerHistory[];
 performers:readonly {personId:string;popularity:number}[];
 storylineHeat:number;
}):CertifiedSegmentReturn|null{
 const {segment,currentWeekIndex,histories,performers,storylineHeat}=input;
 if(!isReturnPurpose(segment.scene?.purpose)||segment.outcome!=="HAPPENS")return null;
 if(!Number.isSafeInteger(currentWeekIndex)||currentWeekIndex<0)return null;
 const byHistory=new Map(histories.map(item=>[item.personId,item]));
 const byPopularity=new Map(performers.map(item=>[item.personId,item.popularity]));
 let best:CertifiedSegmentReturn|null=null;
 for(const personId of returnCandidateIds(segment.kind,segment.actorIds)){
  const history=byHistory.get(personId);
  if(!history)continue;
  const med=history.medicalAbsence??null;
  // Preserve active medical holds: an injured wrestler cannot certify a return.
  if(med&&med.status==="ACTIVE"&&med.injuredWeekIndex<currentWeekIndex&&med.clearedWeekIndex>currentWeekIndex)
   continue;
  let basis:ReturnAbsenceBasis|null=null;
  let weeksAway=0;
  let severityBonus=0;
  const clearedUnreturnedInjury=med!==null&&med.clearedWeekIndex<=currentWeekIndex&&
   (history.lastAppearedWeekIndex===null||history.lastAppearedWeekIndex<=med.injuredWeekIndex);
  if(clearedUnreturnedInjury){
   basis="CLEARED_INJURY";
   const sincePrior=currentWeekIndex-(history.lastAppearedWeekIndex??med.injuredWeekIndex);
   weeksAway=Math.max(1,med.weeksOut,sincePrior);
   severityBonus=med.severity==="MAJOR"||med.severity==="SEVERE"?2:1;
  }else if(history.lastAppearedWeekIndex!==null&&
   history.lastAppearedWeekIndex<currentWeekIndex&&
   currentWeekIndex-history.lastAppearedWeekIndex>=MIN_RETURN_ABSENCE_WEEKS){
   basis="ABSENCE";
   weeksAway=currentWeekIndex-history.lastAppearedWeekIndex;
  }
  const exiled=history.exileWeekIndex!=null&&history.exileWeekIndex<=currentWeekIndex;
  if(!basis&&!exiled)continue;
  const lengthPop=weeksAway>=12?4:weeksAway>=8?3:2;
  const meaningful=(storylineHeat>=PROGRAMME_HEAT_BANDS.hot||(byPopularity.get(personId)??0)>=75)?1:0;
  const pop=basis?Math.max(2,Math.min(6,lengthPop+severityBonus+meaningful)):0;
  if(exiled){
   basis="EXILE";
   weeksAway=currentWeekIndex-history.exileWeekIndex!;
  }
  if(basis&&(!best||pop>best.pop||pop===best.pop&&weeksAway>best.weeksAway))
   best={personId,weeksAway:Math.min(520,weeksAway),basis,pop};
 }
 return best;
}
