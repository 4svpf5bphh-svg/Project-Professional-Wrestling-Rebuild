/** Ringside card-by-card audience scores, not a fabricated minute-by-minute
 * trajectory. Pure projection of the immutable completed show receipt.
 */
import type {CompletedShowView,ShowResultEntry} from "../db/show-results-view.js";

export interface CrowdFlowMoment{
 slotId:string;position:number;kind:"MATCH"|"SEGMENT";
 crowdResponse:number;title:string;
 standout:boolean;cold:boolean;markers:string[];
}
export function showCrowdFlow(show:CompletedShowView):CrowdFlowMoment[]{
 if(show.entries.length>100)throw new Error("Completed show flow exceeds slot bound");
 const entries=[...show.entries].sort((a,b)=>a.position-b.position);
 const used=new Set<string>(),positions=new Set<number>();
 let peak:ShowResultEntry|null=null;
 for(const entry of entries){
  if(used.has(entry.slotId)||positions.has(entry.position)||
   !Number.isSafeInteger(entry.position)||entry.position<0||
   typeof entry.slotId!=="string"||!entry.slotId||
   !Number.isFinite(entry.crowdResponse)||
   entry.crowdResponse<0||entry.crowdResponse>100)
   throw new Error("Invalid completed crowd flow");
  used.add(entry.slotId);positions.add(entry.position);
  if(!peak||entry.crowdResponse>peak.crowdResponse)
   peak=entry;
 }
 const gorillaSlots=new Set([
  ...(show.gorillaLog?.incidents.map(incident=>incident.matchId)??[]),
  ...(show.gorillaLog?.audibles?.filter(call=>call.applied||call.misfired)
   .map(call=>call.matchId)??[]),
 ]);
 return entries.map(entry=>({
  slotId:entry.slotId,position:entry.position,kind:entry.type,
  crowdResponse:entry.crowdResponse,
  title:entry.headline,
  standout:entry.slotId===peak?.slotId,
  cold:entry.crowdResponse<45,
  markers:[
   ...(entry.fallout?.title?.changed?["Title change"]:[]),
   ...(entry.programmeChapters?.some(chapter=>chapter.finaleCrowd!==undefined)?
    ["Story finale"]:[]),
   ...(gorillaSlots.has(entry.slotId)?["Gorilla call"]:[]),
  ],
 }));
}

/** A match needs its own certified rating to receive the billing. */
export function matchOfTheNight(entries:readonly ShowResultEntry[]){
 return entries.filter(entry=>entry.type==="MATCH"&&entry.fallout?.ratingStars!==undefined)
  .sort((a,b)=>b.fallout!.ratingStars!-a.fallout!.ratingStars!||
   b.crowdResponse-a.crowdResponse||a.position-b.position)[0];
}
