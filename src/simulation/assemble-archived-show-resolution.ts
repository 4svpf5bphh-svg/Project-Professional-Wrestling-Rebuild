/** Whole-show assembly from DB-backed match projections and canonical,
 * author-owned segment evaluations. Pure: persistence remains World-owned.
 */
import type {previewArchivedShowMatchScores}
 from "../db/legacy-match-scoring.js";
import {deriveArchivedMatchEvidence}
 from "./derive-archived-match-evidence.js";
import {evaluateAuthoredSegmentCrowd,type SegmentCrowdContext}
 from "./legacy/segment-crowd.js";
import {validateCompletedShowReceipt,type CompletedShowReceipt}
 from "../domain/completed-show-receipt.js";
import {staffShowPresentationBonus} from "../domain/staff-show-presentation.js";
import type {CompletedMatchEvidence}
 from "../domain/completed-match-evidence.js";
import {reactToShowCard,type CrowdBeat} from "../domain/audience-reaction.js";
type Projection=Awaited<ReturnType<typeof previewArchivedShowMatchScores>>;
export interface ArchivedShowResolution {
 receipt:CompletedShowReceipt;
 evidence:readonly CompletedMatchEvidence[];
}
export function assembleArchivedShowResolution(
 projection:Projection,segments:readonly SegmentCrowdContext[],
 resolutionId:string,
):ArchivedShowResolution{
 if(!resolutionId||resolutionId.length>200)
  throw new Error("Invalid World resolution identifier");
 const matches=deriveArchivedMatchEvidence(projection);
 const scoredSegments=evaluateAuthoredSegmentCrowd(segments);
 const kinds=new Map(segments.map(s=>[s.segment.slotId,s.segment.kind]));
 const responseByPosition=new Map(projection.audienceProfile?reactToShowCard(projection.audienceProfile,[
  ...matches.map(({receipt:m},index):CrowdBeat=>{
   const x=projection.audienceMatches[index]!;
   const title=projection.titleBookings.some(t=>t.slotId===m.matchId)||
    projection.tagTitleBookings.some(t=>t.slotId===m.matchId);
   return {crowd:m.crowdResponse,position:m.position,kind:"MATCH",technical:x.technical,
    spectacle:x.spectacle,story:x.story,strength:50,tag:x.tag,women:x.women,title,
    mainEvent:index===matches.length-1,heat:x.memory?.heat,repetition:x.memory?.repetition,
    progressed:x.memory?.progressed||Boolean(x.memory&&title),
    dirty:m.actualFinish==="FOREIGN_OBJECT"||m.actualFinish==="PROTECTED_FINISH",
    winnerIds:x.sides.find(s=>s.id===m.actualWinnerSide)?.people,talent:x.talent};
  }),
  ...scoredSegments.map((result,index):CrowdBeat=>{
   const {segment,storylineHeat,repetitionCount}=segments[index]!;
   return {crowd:result.crowdResponse,position:result.position,kind:"SEGMENT",technical:20,
    spectacle:["ATTACK","POST_MATCH_ASSAULT","INTERFERENCE"].includes(segment.kind)?72:32,
    story:result.outcome==="HAPPENS"?75:35,strength:50,heat:storylineHeat,
    repetition:repetitionCount*14,progressed:segment.kind==="TURN"&&result.outcome==="HAPPENS"};
  }),
 ]).map(r=>[r.position,r]):[]);
 const ids=new Set<string>(),positions=new Set<number>();
 let total=0,weighted=0;
 for(const m of matches){
  if(ids.has(m.receipt.matchId)||positions.has(m.receipt.position))
   throw new Error("Duplicate show slot");
  ids.add(m.receipt.matchId);positions.add(m.receipt.position);
  const weight=1;
  total+=weight;weighted+=weight*(responseByPosition.get(m.receipt.position)?.crowd??m.receipt.crowdResponse);
 }
 for(const s of scoredSegments){
  if(ids.has(s.slotId)||positions.has(s.position))
   throw new Error("Duplicate show slot");
  ids.add(s.slotId);positions.add(s.position);
  total+=0.65;weighted+=0.65*(responseByPosition.get(s.position)?.crowd??s.crowdResponse);
 }
 if(total<=0)throw new Error("Cannot complete an empty show");
 const complex=projection.projections.filter(p=>p.multi!=null||p.tag!=null).length;
 const boost=staffShowPresentationBonus(projection.showStaff??[],complex);
 const withReaction=<T extends {position:number;crowdResponse:number}>(slot:T)=>{
  const response=responseByPosition.get(slot.position);
  return response?{...slot,crowdResponse:response.crowd,audienceReaction:response.response}:slot;
 };
 const receipt=validateCompletedShowReceipt({
  worldId:projection.worldId,promotionId:projection.promotionId,
  showId:projection.showId,year:projection.year,week:projection.week,
  resolutionId,crowdResponse:Math.min(100,Math.round((weighted/total+boost)*10)/10),
  matches:matches.map(m=>withReaction(m.receipt)),
  segments:scoredSegments.map(s=>withReaction({slotId:s.slotId,position:s.position,
   kind:kinds.get(s.slotId)!,outcome:s.outcome,
   crowdResponse:s.crowdResponse,ratingStars:s.ratingStars})),
 });
 return {receipt,evidence:matches.map(m=>m.evidence)};
}
