/** Convert the canonical DB-backed legacy simulation projection into
 * completed-match evidence. Never accept an equivalent player JSON payload.
 * This is a preparation stage; the World resolver owns the transaction.
 */
import type {previewArchivedShowMatchScores}
 from "../db/legacy-match-scoring.js";
import type {CompletedMatchEvidence}
 from "../domain/completed-match-evidence.js";
import type {CompletedMatchReceipt}
 from "../domain/completed-show-receipt.js";
import {isSpecialStipulationFinish} from "../domain/match-stipulations.js";
import {verifyResolvedSinglesEvidence}
 from "../domain/verified-match-evidence.js";
import {verifyMultiIndividualEvidence,type BookedMultiIndividualOutcome,
 type ResolvedMultiIndividualEvidence} from "../domain/verified-multi-individual.js";
import {verifyResolvedTeamEvidence,type BookedTeamOutcome,
 type ResolvedTeamEvidence} from "../domain/verified-team-evidence.js";
import {findStoppageInjury} from "./legacy/match-injuries.js";
type Projection=Awaited<ReturnType<typeof previewArchivedShowMatchScores>>;
export interface DerivedArchivedMatch {
 receipt:CompletedMatchReceipt;
 evidence:CompletedMatchEvidence;
}
export function deriveArchivedMatchEvidence(
 projection:Projection,
):DerivedArchivedMatch[]{
 return projection.projections.map(p=>{
  // Low-level legacy quality scoring uses the closest original finish. At the
  // authoritative boundary restore the exact booked stipulation's win method,
  // unless certified serious injury forced a medical stoppage.
  const authored=p.authoredFinish??p.plannedFinish;
  const decisive=(simulated:string)=>isSpecialStipulationFinish(authored)&&
   simulated!=="INJURY_STOPPAGE"?authored:simulated;
  if(p.multi){
   const {layout,result}=p.multi;
   const booking:BookedMultiIndividualOutcome={
    family:"INDIVIDUAL",participants:layout.participants.map(x=>x.personId),
    scriptedWinnerSide:layout.scriptedWinnerSide,
    plannedFinish:authored,
    ruleset:layout.ruleset,eliminationOrder:layout.eliminationOrder,
   };
   const resolution:ResolvedMultiIndividualEvidence={
    actualWinnerSide:result.actualWinnerSide,actualFinish:decisive(result.actualFinish),
    ...(result.medical?{medical:result.medical}:{}),
    completedEliminationOrder:result.completedEliminationOrder,
   };
   const verified=verifyMultiIndividualEvidence(booking,resolution);
   return {evidence:{matchId:p.slotId,booking,resolution},
    receipt:{matchId:p.slotId,position:p.position,
     crowdResponse:result.score.crowdResponse,
     actualFinish:verified.actualFinish,actualWinnerSide:verified.actualWinnerSide}};
  }
  if(p.tag){
   const {layout,result}=p.tag;
   const final=result.final,injury=result.injury;
   const serious=findStoppageInjury(injury.injuries,layout.scriptedWinnerSide===null?null:
    layout.sides.find(s=>s.sideId===layout.scriptedWinnerSide)!.participants.map(x=>x.personId));
   if(Boolean(serious)!==injury.injuryStoppage)
    throw new Error("Tag medical evidence disagrees with actual stoppage");
   const interference=final.interference;
   const booking:BookedTeamOutcome={
    family:"TEAMS",sides:layout.sides.map(s=>({
      sideId:s.sideId,participants:s.participants.map(x=>x.personId)})),
    scriptedWinnerSide:layout.scriptedWinnerSide,
    plannedFinish:authored,
    ruleset:layout.ruleset,eliminationOrder:layout.eliminationOrder,
    ...(interference?{interferencePlannedOutcome:interference.plannedOutcome}:{})
   };
   const resolution:ResolvedTeamEvidence={
    actualWinnerSide:result.actualWinnerSide,actualFinish:decisive(final.actualFinish),
    completedEliminationOrder:result.completedEliminationOrder,
    ...(serious?{medical:{injuredPersonId:serious.personId,
      severity:serious.severity as "MAJOR"|"SEVERE",
      stoppage:true as const}}:{}),
    ...(interference?{interference:{
      plannedOutcome:interference.plannedOutcome,
      actualOutcome:interference.outcome}}:{}),
   };
   if(final.actualWinnerId!==injury.actualWinnerId||
      final.injuryStoppage!==injury.injuryStoppage)
    throw new Error("Tag interference may not change scripted result");
   const verified=verifyResolvedTeamEvidence(booking,resolution);
   return {evidence:{matchId:p.slotId,booking,resolution},
    receipt:{matchId:p.slotId,position:p.position,
     crowdResponse:final.crowdResponse,
     actualFinish:verified.actualFinish,actualWinnerSide:verified.actualWinnerSide}};
  }
  const injury=p.injuryPreview,final=p.interferencePreview;
  if(!injury||!final)
   throw new Error("Cannot finalize an incomplete archived match preview");
  if(injury.plannedWinnerId!==p.winnerId||
   final.plannedWinnerId!==p.winnerId||
   final.plannedFinish!==p.plannedFinish||
   final.actualWinnerId!==injury.actualWinnerId||
   final.injuryStoppage!==injury.injuryStoppage)
   throw new Error("Archived match stages disagree");
  const serious=findStoppageInjury(injury.injuries,p.winnerId===null?null:[p.winnerId]);
  if(injury.injuryStoppage!==Boolean(serious))
   throw new Error("Archived medical preview is inconsistent");
  const booked=final.interference;
  const evidence:CompletedMatchEvidence={
   matchId:p.slotId,
   booking:{participants:[p.personIds[0],p.personIds[1]],
    scriptedWinner:p.winnerId,plannedFinish:authored,
    ...(booked?{interferencePlannedOutcome:booked.plannedOutcome}:{})},
   resolution:{actualWinner:final.actualWinnerId,actualFinish:decisive(final.actualFinish),
    ...(serious?{medical:{injuredPersonId:serious.personId,
     severity:serious.severity as "MAJOR"|"SEVERE",stoppage:true}}:{}),
    ...(booked?{interference:{plannedOutcome:booked.plannedOutcome,
     actualOutcome:booked.outcome}}:{})},
  };
  const verified=verifyResolvedSinglesEvidence(evidence.booking,evidence.resolution);
  return {evidence,receipt:{matchId:p.slotId,position:p.position,
   crowdResponse:final.crowdResponse,actualFinish:verified.actualFinish,
   actualWinnerSide:verified.actualWinnerSide}};
 });
}
