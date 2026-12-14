import {AFTER_BELL,type CertifiedAfterBell} from "./booking-psychology.js";
import {validateCertifiedMatchBeats,type CertifiedMatchBeats} from "./certified-match-beats.js";
import type {CompletedShowReceipt} from "./completed-show-receipt.js";
import {verifyResolvedSinglesEvidence,type BookedSinglesOutcome,
 type ResolvedSinglesEvidence} from "./verified-match-evidence.js";
import {verifyResolvedTeamEvidence,type BookedTeamOutcome,
 type ResolvedTeamEvidence} from "./verified-team-evidence.js";
import {verifyMultiIndividualEvidence,type BookedMultiIndividualOutcome,
 type ResolvedMultiIndividualEvidence} from "./verified-multi-individual.js";
export type CompletedMatchEvidence = {
 narration?:CertifiedMatchBeats;afterBell?:CertifiedAfterBell;
 /** Names verified against exact active sides when the event was certified. */
 teamNames?:readonly (string|null)[];
} & (
 |{matchId:string;booking:BookedSinglesOutcome;resolution:ResolvedSinglesEvidence}
 |{matchId:string;booking:BookedTeamOutcome;resolution:ResolvedTeamEvidence}
 |{matchId:string;booking:BookedMultiIndividualOutcome;resolution:ResolvedMultiIndividualEvidence});
/** Consistency only. Provenance must be established by the World resolver. */
export function validateCompletedMatchEvidence(
 receipt:CompletedShowReceipt,evidence:readonly CompletedMatchEvidence[],
):void{
 const matches=new Map(receipt.matches.map(m=>[m.matchId,m]));
 const seen=new Set<string>();
 for(const item of evidence){
  if(seen.has(item.matchId))throw new Error("Duplicate completed match evidence");
  seen.add(item.matchId);
  const match=matches.get(item.matchId);
  if(!match)throw new Error("Evidence references unknown match");
  const verified="family" in item.booking?
  item.booking.family==="TEAMS"?
   verifyResolvedTeamEvidence(item.booking,item.resolution as ResolvedTeamEvidence):
   verifyMultiIndividualEvidence(item.booking,item.resolution as ResolvedMultiIndividualEvidence):
   verifyResolvedSinglesEvidence(item.booking,item.resolution as ResolvedSinglesEvidence);
  if(match.actualWinnerSide!==verified.actualWinnerSide||
   match.actualFinish!==verified.actualFinish)
   throw new Error("Completed match contradicts resolution evidence");
  if(item.teamNames&&(!("family" in item.booking)||item.booking.family!=="TEAMS"||
   item.teamNames.length!==item.booking.sides.length||item.teamNames.some((name,i)=>
    name!==null&&(item.booking as BookedTeamOutcome).sides[i]?.participants.length!==2||
    name!==null&&(typeof name!=="string"||!name.trim()||name.length>160))))
   throw new Error("Invalid certified tag billing");
  const beat=item.afterBell;
  if(beat&&(!Object.hasOwn(AFTER_BELL,beat.beat)||typeof beat.held!=="boolean"||
   beat.minutes!==(beat.held?0:AFTER_BELL[beat.beat].minutes)||
   !Number.isFinite(beat.crowdDelta)||beat.crowdDelta < -2||beat.crowdDelta > 1.4||
   beat.held&&beat.crowdDelta!==0))
   throw new Error("Invalid certified post-match beat");
  if(item.narration){
   const booking=item.booking;
   const sides="family" in booking&&booking.family==="TEAMS"?
    booking.sides.map(side=>({id:side.sideId,people:side.participants})):
    ("participants" in booking?booking.participants:[]).map((id,i)=>
     ({id:String.fromCharCode(65+i),people:[id]}));
   validateCertifiedMatchBeats(item.narration,sides.flatMap(s=>s.people),
    sides.map(s=>s.people),match.actualFinish,
    sides.find(s=>s.id===match.actualWinnerSide)?.people??[]);
  }
 }
}
