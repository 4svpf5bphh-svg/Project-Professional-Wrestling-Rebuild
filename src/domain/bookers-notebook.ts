import {AUDIENCE_TASTES,audienceTasteLabel,type AudienceTaste} from "./audience-reaction.js";

export interface NotebookEvidence {
 otherId:string;name:string;context:"TAG"|"SINGLES";
 weeks:number;strong:number;weak:number;market:string|null;taste:AudienceTaste|null;
}

export function bookingObservation(evidence:NotebookEvidence){
 const confidence=evidence.weeks>=3?"Established":"Early impression";
 const trend=evidence.strong>evidence.weak&&evidence.strong>=Math.ceil(evidence.weeks*2/3)?"clicked":
  evidence.weak>evidence.strong&&evidence.weak>=Math.ceil(evidence.weeks*2/3)?"struggled":"mixed";
 const pair=evidence.context==="TAG"?"as partners":"as opponents";
 const observation=trend==="clicked"?"They’ve clicked "+pair+".":trend==="struggled"?
  "The combination has struggled "+pair+".":"Their work "+pair+" has been mixed.";
 const market=evidence.market&&evidence.taste&&AUDIENCE_TASTES.includes(evidence.taste)?
  "In "+evidence.market+", the crowd responded to "+audienceTasteLabel[evidence.taste]+".":null;
 const next=trend==="clicked"?"Try them on another card with a different crowd.":
  trend==="struggled"?"Change the partner or keep the next match simple.":
  "Give them another outing before building a programme around them.";
 return {...evidence,confidence,observation,marketNote:market,next};
}
