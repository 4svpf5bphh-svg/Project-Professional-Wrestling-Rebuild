/** A resolver-side consistency gate, not a proof of medical authority.
 * Evidence is derived from the simulation and canonical booking by the
 * World resolver; clients must never submit these structures directly.
 */
import {isNoWinnerMatchFinish} from "../simulation/legacy/match-finishes.js";

export interface BookedSinglesOutcome {
 participants:readonly [string,string];
 scriptedWinner:string|null;
 plannedFinish:string;
 interferencePlannedOutcome?:"SUCCESS"|"THWARTED";
}
export interface ResolvedSinglesEvidence {
 actualWinner:string|null;
 actualFinish:string;
 medical?:{injuredPersonId:string;severity:"MAJOR"|"SEVERE";
  stoppage:boolean};
 interference?:{plannedOutcome:"SUCCESS"|"THWARTED";
  actualOutcome:"SUCCESS"|"THWARTED"|"ABORTED"};
}
export function verifyResolvedSinglesEvidence(
 booking:BookedSinglesOutcome,evidence:ResolvedSinglesEvidence,
):{actualWinnerSide:"A"|"B"|null;actualFinish:string}{
 const [a,b]=booking.participants;
 const noWinner=isNoWinnerMatchFinish(booking.plannedFinish);
 const validWinner=(id:string|null)=>noWinner?id===null:id===a||id===b;
 if(!a||!b||a===b||!validWinner(booking.scriptedWinner)||
  !validWinner(evidence.actualWinner)||!booking.plannedFinish||
  (noWinner&&(booking.interferencePlannedOutcome!==undefined||evidence.interference)))
  throw new Error("Invalid canonical singles outcome");
 const medical=evidence.medical;
 const stopped=medical?.stoppage===true;
 if(medical&&(!stopped||
  (noWinner?![a,b].includes(medical.injuredPersonId):medical.injuredPersonId!==booking.scriptedWinner)||
  !["MAJOR","SEVERE"].includes(medical.severity)))
  throw new Error("Medical evidence inconsistent with booked winner");
 const interference=evidence.interference;
 if(interference&&(
  interference.plannedOutcome!==booking.interferencePlannedOutcome||
  !["SUCCESS","THWARTED","ABORTED"].includes(interference.actualOutcome)))
  throw new Error("Interference evidence inconsistent with booking");
 if(stopped){
  if((!noWinner&&evidence.actualWinner===booking.scriptedWinner)||
   evidence.actualFinish!=="INJURY_STOPPAGE"||
   interference?.actualOutcome==="SUCCESS")
   throw new Error("Medical stoppage cannot preserve booked result");
 }else{
  if(evidence.actualWinner!==booking.scriptedWinner)
   throw new Error("Simulation cannot change scripted winner");
  const protectedFinish=interference?.plannedOutcome==="SUCCESS"&&
   interference.actualOutcome==="SUCCESS";
  const expectedFinish=protectedFinish?"PROTECTED_FINISH":booking.plannedFinish;
  if(evidence.actualFinish!==expectedFinish)
   throw new Error("Finish is not supported by resolved interference");
 }
 return {actualWinnerSide:noWinner?null:evidence.actualWinner===a?"A":"B",
  actualFinish:evidence.actualFinish};
}
