import {crowdedRivalryCardPenalty} from "../domain/programme-signals.js";
import {matchStoryContinues} from "../domain/match-story-intent.js";
import {resolveAfterBell} from "../domain/booking-psychology.js";
/** Whole-show assembly from DB-backed match projections and canonical,
 * author-owned segment evaluations. Pure: persistence remains World-owned.
 */
import type {previewArchivedShowMatchScores}
 from "../db/legacy-match-scoring.js";
import {deriveArchivedMatchEvidence}
 from "./derive-archived-match-evidence.js";
import {evaluateAuthoredSegmentCrowd,onScreenSegmentPeople,type SegmentCrowdContext}
 from "./legacy/segment-crowd.js";
import {validateCompletedShowReceipt,type CompletedShowReceipt}
 from "../domain/completed-show-receipt.js";
import {staffShowPresentationDelta} from "../domain/staff-show-presentation.js";
import type {CompletedMatchEvidence}
 from "../domain/completed-match-evidence.js";
import {certifiedFinaleDelivered} from "../domain/programme-finales.js";
import {reactToShowCard,type CrowdBeat} from "../domain/audience-reaction.js";
import type {MatchIntent} from "./legacy/types.js";
import {stipulationMinimumMinutes} from "../domain/match-stipulations.js";
import {executionStars} from "./legacy/match-scoring.js";
type Projection=Awaited<ReturnType<typeof previewArchivedShowMatchScores>>;
const clamp=(n:number,min:number,max:number)=>Math.max(min,Math.min(max,n));
const lengthFit:Record<MatchIntent,readonly [number,number]>={
 SHOWCASE:[4,13],DOMINANT:[3,12],PROTECTIVE:[5,17],STORY:[7,22],
 COMPETITIVE:[8,23],TECHNICAL:[9,25],HIGH_RISK:[6,19],EPIC:[14,34],
};

function certifiedRating(input:{execution:number;minutes:number;intent:MatchIntent;
 crowd:number;originalCrowd:number;stopped:boolean;minimumMinutes:number;field:boolean;
 earnedBuildHeat:number;prestige:number;repetition:number}){
 const {execution,minutes,intent,crowd,originalCrowd,stopped,minimumMinutes,field,
  earnedBuildHeat,prestige,repetition}=input;
 const [short,long]=lengthFit[intent];
 const maximum=Math.max(long,minimumMinutes+5)+(field?4:0)+Math.max(0,execution-78)*.35;
 const overrun=Math.max(0,minutes-maximum);
 const abridged=stopped?0:Math.max(0,short-minutes);
 const attention=clamp((crowd-originalCrowd)*.012+(crowd-65)*.004,-.18,.18);
 const pacing=clamp(.06-overrun*(crowd<60?.022:.011)-abridged*.022,-.38,.06);
 // Reserve the last half-star for elite execution with a standout reaction
 // or an earned occasion that the match actually delivered. The raw crowd
 // and the programme path are alternatives so heat does not earn credit twice.
 const excellence=clamp((execution-92)/8,0,1);
 // An unchanged rivalry can have a loud audience and still feel familiar.
 // Use the certified programme's repetition evidence at the exceptional
 // margin. An advanced chapter uses the ordinary reaction curve.
 const familiarity=clamp((repetition-32)*.18,0,12);
 const sustainedCrowd=Math.min(originalCrowd,crowd)-familiarity;
 const standoutReaction=Math.max(0,sustainedCrowd-80)*.3;
 // The crowd model already credits attraction and execution. Its ordinary
 // upper range can lift a strong bout, but only sustained near-peak
 // reactions should supply the organic lift needed for five stars.
 const organicReaction=Math.min(clamp((sustainedCrowd-76+standoutReaction)/17,0,1)*.48,
  .24+Math.max(0,sustainedCrowd-92)*.030);
 const build=clamp((earnedBuildHeat-60)/23,0,1)*.51;
 const stakes=clamp((prestige-45)/45,0,1)*.13;
 const occasion=Math.min(.50,build+stakes)*clamp((crowd-65)/17,0,1);
 const exceptional=Math.max(organicReaction,occasion);
 const stars=executionStars(execution)+pacing+attention*(1-excellence)
  +(exceptional-.46)*excellence-(stopped?.18:0);
 return Math.round(clamp(stars,.5,5)*4)/4;
}
export interface ArchivedShowResolution {
 receipt:CompletedShowReceipt;
 evidence:readonly CompletedMatchEvidence[];
 ratings:ReadonlyMap<string,number>;
 rateMatch:(index:number,actualMinutes:number)=>number;
}
export function assembleArchivedShowResolution(
 projection:Projection,segments:readonly SegmentCrowdContext[],
 resolutionId:string,
):ArchivedShowResolution{
 if(!resolutionId||resolutionId.length>200)
  throw new Error("Invalid World resolution identifier");
 const pacing=new Map(projection.showPacingPreview?.matches.map(m=>[m.matchId,m]));
 const alignments=new Map(projection.showAlignmentPreview?.matches.map(m=>[m.matchId,m]));
 const finishes=new Map(projection.showFinishPreview?.map(m=>[m.matchId,m]));
 const programmes=new Map(projection.showProgrammePreview?.map(m=>[m.matchId,m]));
 const matches=deriveArchivedMatchEvidence(projection).map(({receipt,evidence},index)=>{
  const bookedBeat=projection.psychologyByMatch?.get(receipt.matchId)?.afterBell;
  const bout=projection.projections[index]!;
  const injuries=bout.multi?.result.injuries??bout.tag?.result.injury.injuries??bout.injuryPreview?.injuries??[];
  const afterBell=bookedBeat?resolveAfterBell(bookedBeat,receipt.crowdResponse,
   receipt.actualFinish==="INJURY_STOPPAGE"||injuries.length>0):undefined;
  const flow=pacing.get(receipt.matchId);
  const alignment=alignments.get(receipt.matchId);
  const finish=finishes.get(receipt.matchId);
  const programme=projection.audienceProfile?undefined:programmes.get(receipt.matchId);
  const change=(flow?.pacingModifier??0)+(alignment?.modifier??0)+
   (finish?.modifier??0)+(programme?.modifier??0)+(afterBell?.crowdDelta??0);
  const crowdResponse=Math.round(Math.max(0,Math.min(100,receipt.crowdResponse+change))*10)/10;
  return {evidence:afterBell?{...evidence,afterBell}:evidence,receipt:{...receipt,crowdResponse},weight:flow?.weight??1,
   baseCrowd:receipt.crowdResponse,alignmentCrowd:alignment?.modifier??0};
 });
 const scoredSegments=evaluateAuthoredSegmentCrowd(segments);
 const kinds=new Map(segments.map(s=>[s.segment.slotId,s.segment.kind]));
 const responseByPosition=new Map(projection.audienceProfile?reactToShowCard(projection.audienceProfile,[
  ...matches.map(({receipt:m},index):CrowdBeat=>{
   const x=projection.audienceMatches[index]!;
   const title=projection.titleBookings.some(t=>t.slotId===m.matchId)||
    projection.tagTitleBookings.some(t=>t.slotId===m.matchId);
   const payoff=x.memory?.finale&&m.crowdResponse>=67&&
    projection.projections[index]!.score.executionQuality>=62&&
    certifiedFinaleDelivered({kind:"MATCH",payoff:x.memory.finale,payload:x.payload,
     winnerSide:m.actualWinnerSide==="A"||m.actualWinnerSide==="B"?m.actualWinnerSide:null,
     angleHappened:false,actualFinish:m.actualFinish})?2.5:0;
   return {crowd:m.crowdResponse,payoff,titlePrestige:x.titlePrestige,position:m.position,kind:"MATCH",technical:x.technical,
    spectacle:x.spectacle,story:x.story,strength:50,tag:x.tag,women:x.women,title,
    mainEvent:index===matches.length-1,heat:x.memory?.heat,repetition:x.memory?.repetition,
    progressed:x.memory&&(x.memory.progressed||
     !x.memory.recentContinuation&&x.memory.repetition===0&&matchStoryContinues(x.payload,m.actualFinish)),
    pacingReason:pacing.get(m.matchId)?.pacingReason??null,
    duration:projection.projections[index]!.score.actualLengthMinutes,
    execution:projection.projections[index]!.score.executionQuality,
    intent:(x.payload as {intent?:string}).intent,
    certifiedPacing:pacing.has(m.matchId),certifiedFinish:finishes.has(m.matchId),
    finishModifier:finishes.get(m.matchId)?.modifier,
    dirty:m.actualFinish==="FOREIGN_OBJECT"||m.actualFinish==="PROTECTED_FINISH",
    winnerIds:x.sides.find(s=>s.id===m.actualWinnerSide)?.people,talent:x.talent};
  }),
  ...scoredSegments.map((result,index):CrowdBeat=>{
   const {segment,performers,storylineHeat,earnedFinale,repetitionCount}=segments[index]!;
   const payoff=earnedFinale&&result.crowdResponse>=67&&result.ratingStars>=3?2.5:0;
   const mystery=segment.scene?.purpose==="MYSTERY_ATTACK";
   const onScreen=new Set(onScreenSegmentPeople(segment,result.certifiedReveal));
   const talent=result.outcome==="HAPPENS"?performers.filter(p=>onScreen.has(p.personId)).map(p=>({
    id:p.personId,popularity:p.popularity,recognition:p.recognition??p.popularity,
    stage:null,alignment:p.alignment??null,gimmickReception:p.gimmickReception,
    localFollowing:p.localFollowing,
   })):[];
   return {crowd:result.crowdResponse,payoff,position:result.position,kind:"SEGMENT",technical:20,
    spectacle:["ATTACK","POST_MATCH_ASSAULT","INTERFERENCE"].includes(segment.kind)?72:32,
    story:result.outcome==="HAPPENS"?75:35,strength:50,heat:storylineHeat,
    execution:result.ratingStars*20,repetition:repetitionCount*9,talent,
    progressed:(segment.kind==="TURN"||Boolean(result.certifiedReturn)||Boolean(result.certifiedReveal)||mystery)&&result.outcome==="HAPPENS"};
  }),
 ]).map(r=>[r.position,r]):[]);
 const ids=new Set<string>(),positions=new Set<number>();
 let total=0,weighted=0;
 for(const m of matches){
  if(ids.has(m.receipt.matchId)||positions.has(m.receipt.position))
   throw new Error("Duplicate show slot");
  ids.add(m.receipt.matchId);positions.add(m.receipt.position);
  const weight=m.weight;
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
 const boost=staffShowPresentationDelta(projection.showStaff??[],{
  complexMatches:complex,
  segments:scoredSegments.length,
  coverageDrag:projection.staffCoverageDrag??0,
 });
 const withReaction=<T extends {position:number;crowdResponse:number}>(slot:T)=>{
  const response=responseByPosition.get(slot.position);
  return response?{...slot,crowdResponse:response.crowd,audienceReaction:response.response}:slot;
 };
 const rivalrySlots=new Set(projection.rivalrySlotIds);
 const chapters=matches.filter(m=>rivalrySlots.has(m.receipt.matchId)).length+
  scoredSegments.filter(scene=>scene.outcome==="HAPPENS"&&rivalrySlots.has(scene.slotId)).length;
 const crowdPenalty=crowdedRivalryCardPenalty(chapters);
 const receipt=validateCompletedShowReceipt({
  worldId:projection.worldId,promotionId:projection.promotionId,
  showId:projection.showId,year:projection.year,week:projection.week,
  resolutionId,crowdResponse:clamp(Math.round((weighted/total+boost-crowdPenalty)*10)/10,0,100),
  matches:matches.map(m=>withReaction(m.receipt)),
  segments:scoredSegments.map(s=>withReaction({slotId:s.slotId,position:s.position,
   kind:kinds.get(s.slotId)!,outcome:s.outcome,
   crowdResponse:s.crowdResponse,ratingStars:s.ratingStars,
   ...(s.managerSupport?{managerSupport:s.managerSupport}:{}),
   ...(s.certifiedReturn?{certifiedReturn:s.certifiedReturn}:{}),
   ...(s.certifiedReveal?{certifiedReveal:s.certifiedReveal}:{})})),
 });
 const rateMatch=(index:number,actualMinutes:number)=>{
  const match=projection.projections[index]!;
  const final=receipt.matches[index]!;
  const context=projection.ratingContext?.[index];
  const intent=context?.intent;
  const memory=projection.audienceMatches?.[index]?.memory;
  return certifiedRating({
   execution:match.score.executionQuality,minutes:actualMinutes,
   intent:intent&&intent in lengthFit?intent:"COMPETITIVE",
   // Face against heel moves the crowd, never the star rating (owner, 21 Dec 2026).
   crowd:clamp(final.crowdResponse-matches[index]!.alignmentCrowd,0,100),
   originalCrowd:matches[index]!.baseCrowd,stopped:final.actualFinish==="INJURY_STOPPAGE",
   minimumMinutes:match.stipulation?stipulationMinimumMinutes(match.stipulation):3,
   field:Boolean(match.multi||match.tag),earnedBuildHeat:context?.earnedBuildHeat??0,
   prestige:context?.prestige??0,repetition:memory?.progressed?0:memory?.repetition??0,
  });
 };
 const ratings=new Map(projection.projections.flatMap((match,index)=>match.score?
  [[match.slotId,rateMatch(index,match.score.actualLengthMinutes)] as const]:[]));
 return {receipt,ratings,rateMatch,evidence:matches.map(m=>m.evidence)};
}
