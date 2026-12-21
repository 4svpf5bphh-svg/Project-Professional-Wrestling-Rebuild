import {needsSourceBout} from "../domain/angle-scene.js";
/** Typed mobile angle editor. A segment's outcome belongs to the player. */
import {buildBookedSegmentPayload,type BookedSegmentPayload}
 from "../domain/segment-booking.js";
import {SEGMENT_BOOKING_RULES} from "../domain/segment-booking.js";
import type {SegmentKind,SegmentOutcome,VideoPurpose}
 from "../simulation/legacy/show-segments.js";
import {initialCreativeBeat,isSegmentCreativeBeat,type SegmentCreativeBeat} from "../domain/segment-creative-beats.js";
import {initialAngleScene,isAngleScene,type AngleScene} from "../domain/angle-scene.js";
import {specialMomentBySku,type SpecialMomentSku} from "../domain/special-moments.js";
import {isAuthoredAngleSequence,type AuthoredAngleAction} from "../domain/angle-sequence.js";
export type SegmentPerson={personId:string;contractId:string};
 export interface EditorSegment{
  slotId:string;kind:SegmentKind;actors:SegmentPerson[];targets:SegmentPerson[];
  outcome:SegmentOutcome;durationMinutes:number;videoPurpose:VideoPurpose;programmeId:string|null;
  creativeBeat:SegmentCreativeBeat|null;scene:AngleScene|null;specialMoment:SpecialMomentSku|null;
  sourceMatchSlotId:string|null;
  turnTargetAlignment:"FACE"|"HEEL"|"TWEENER"|null;stableId:string|null;
  stableDecision:"ACCEPTED"|"REJECTED"|null;
  vacatedChampionshipId:string|null;
  targetPresence:"MENTIONED"|"ON_SCREEN";
  scriptedActions:AuthoredAngleAction[];
 }
 export const ANGLE_TYPES:readonly {value:SegmentKind;label:string}[]=[
  {value:"PROMO",label:"Promo"},{value:"INTERVIEW",label:"Interview"},
  {value:"CONFRONTATION",label:"Confrontation"},{value:"CHALLENGE",label:"Challenge"},
  {value:"CELEBRATION",label:"Celebration"},{value:"ATTACK",label:"Attack"},
  {value:"INTERRUPTION",label:"Interruption"},
  {value:"RESCUE",label:"Rescue"},{value:"POST_MATCH_ASSAULT",label:"Post-match assault"},
  {value:"TURN",label:"Turn"},{value:"CONTRACT_SIGNING",label:"Contract signing"},
  {value:"INTERFERENCE",label:"Interference"},{value:"DEBUT",label:"Live debut"},
  {value:"VIDEO_PACKAGE",label:"Video package"},
  {value:"STABLE_INVITATION",label:"Stable invitation"},{value:"STABLE_EXIT",label:"Stable exit"},
  {value:"STABLE_RECONCILIATION",label:"Stable reconciliation"},
 ];
 export const VIDEO_PURPOSES:readonly VideoPurpose[]=[
  "DEBUT_HYPE","RETURN_HYPE","WRESTLER_HYPE","FEUD_RECAP","EVENT_PROMO",
 ];
 export const REQUIRED_TARGETS=new Set<SegmentKind>([
  "CONFRONTATION","CHALLENGE","ATTACK","INTERRUPTION","RESCUE","POST_MATCH_ASSAULT",
  "INTERFERENCE","STABLE_INVITATION","STABLE_RECONCILIATION"
 ]);
 /** One source for financial previews and live participation checks. */
 export function liveSegmentPersonIds(segment:EditorSegment):string[]{
  if(segment.kind==="VIDEO_PACKAGE")return [];
  const targets=["PROMO","INTERVIEW","CHALLENGE"].includes(segment.kind)&&
   segment.targetPresence!=="ON_SCREEN"?[]:segment.targets;
  return [...segment.actors,...targets].map(p=>p.personId);
 }
 export const LIMITED_ACTORS=new Set<SegmentKind>(["DEBUT","POST_MATCH_ASSAULT"]);
 export function newEditorSegment(slotId:string,kind:SegmentKind="PROMO"):EditorSegment{
  return {slotId,kind,actors:[],targets:[],outcome:"HAPPENS",durationMinutes:5,videoPurpose:"WRESTLER_HYPE",programmeId:null,
   creativeBeat:initialCreativeBeat(kind),scene:initialAngleScene(kind),
   specialMoment:null,sourceMatchSlotId:null,
   turnTargetAlignment:"HEEL",stableId:null,stableDecision:null,vacatedChampionshipId:null,targetPresence:"MENTIONED",
   scriptedActions:[]};
 }
 export function restoreEditorSegment(slotId:string,raw:unknown):EditorSegment{
  if(!raw||typeof raw!=="object"||Array.isArray(raw))throw new Error("Invalid segment");
  const p=raw as Record<string,unknown>;
  const kind=ANGLE_TYPES.find(x=>x.value===p.kind)?.value??"PROMO";
  const participants=(Array.isArray(p.participants)?p.participants:[]) as SegmentPerson[];
  const find=(keys:unknown):SegmentPerson[]=>Array.isArray(keys)?
   keys.flatMap(id=>participants.filter(p=>p.personId===id).map(p=>({...p}))):[];
  // Historical promo/interview drafts may have a contracted speaker but no
  // explicit role list; preserve their identity in the editable model.
  return {...newEditorSegment(slotId,kind),
   actors:find(Array.isArray(p.actorIds)?p.actorIds:
    ["PROMO","INTERVIEW","CELEBRATION"].includes(kind)?participants.map(p=>p.personId):[]),
   targets:find(p.targetIds),
   targetPresence:p.targetPresence==="ON_SCREEN"?"ON_SCREEN":"MENTIONED",
   durationMinutes:typeof p.durationMinutes==="number"&&Number.isSafeInteger(p.durationMinutes)&&p.durationMinutes>=1&&p.durationMinutes<=30?p.durationMinutes:5,
   scriptedActions:p.scriptedActions===undefined?[]:
    isAuthoredAngleSequence(p.scriptedActions,{kind,
     actorIds:Array.isArray(p.actorIds)?p.actorIds as string[]:[],
     targetIds:Array.isArray(p.targetIds)?p.targetIds as string[]:[],
     targetPresence:p.targetPresence==="ON_SCREEN"?"ON_SCREEN":"MENTIONED"})?
     p.scriptedActions.map(step=>({...step})):
     (()=>{throw new Error("Invalid saved angle sequence")})(),
   sourceMatchSlotId:typeof p.sourceMatchSlotId==="string"&&p.sourceMatchSlotId.trim()?
    p.sourceMatchSlotId:null,
   creativeBeat:p.creativeBeat===undefined?null:
    isSegmentCreativeBeat(p.creativeBeat,kind)?p.creativeBeat:
     (()=>{throw new Error("Invalid scripted angle direction")})(),
   scene:p.scene===undefined?initialAngleScene(kind):
    isAngleScene(p.scene,kind)?p.scene:
     (()=>{throw new Error("Invalid authored angle scene")})(),
   specialMoment:p.specialMoment===undefined?null:
    specialMomentBySku(p.specialMoment)?.sku??null,
   stableId:typeof p.stableId==="string"&&p.stableId.trim()?p.stableId:null,
   stableDecision:p.stableDecision==="ACCEPTED"||p.stableDecision==="REJECTED"?
    p.stableDecision:null,
   vacatedChampionshipId:typeof p.vacatedChampionshipId==="string"&&p.vacatedChampionshipId.trim()?
    p.vacatedChampionshipId:null,
   outcome:["HAPPENS","REFUSED","INTERRUPTED"].includes(String(p.outcome))?
    p.outcome as SegmentOutcome:"HAPPENS",
   turnTargetAlignment:["FACE","HEEL","TWEENER"].includes(String(p.turnTargetAlignment))?
    p.turnTargetAlignment as EditorSegment["turnTargetAlignment"]:null,
   videoPurpose:VIDEO_PURPOSES.includes(p.videoPurpose as VideoPurpose)?
    p.videoPurpose as VideoPurpose:"WRESTLER_HYPE"};
 }
 export function addSegmentPerson(s:EditorSegment,role:"actors"|"targets",
  person:SegmentPerson):EditorSegment{
  if(!person.personId||!person.contractId||
   [...s.actors,...s.targets].some(p=>p.personId===person.personId))
   throw new Error("A wrestler cannot fill two roles in one angle");
  const rules=SEGMENT_BOOKING_RULES[s.kind];
  if(role==="targets"&&!rules.allowTargets)
   throw new Error("This angle has no target role");
  if(s.actors.length+s.targets.length>=30)
   throw new Error("An angle cannot include more than 30 wrestlers");
  if(role==="actors"&&LIMITED_ACTORS.has(s.kind)&&s.actors.length>=1)
   throw new Error("This angle has one lead wrestler");
  if(role==="actors"&&s.actors.length>=rules.maxActors)
   throw new Error("Angle performer capacity exceeded");
  const max=role==="actors"?
   s.kind==="RESCUE"||s.kind==="TURN"?2:s.kind==="POST_MATCH_ASSAULT"?1:20:
   ["RESCUE","POST_MATCH_ASSAULT"].includes(s.kind)?1:20;
  if(s[role].length>=max)throw new Error("Angle role capacity exceeded");
  return {...s,[role]:[...s[role],{...person}]};
 }
 export function buildEditorSegment(s:EditorSegment):BookedSegmentPayload{
  if(["STABLE_INVITATION","STABLE_EXIT","STABLE_RECONCILIATION"].includes(s.kind)&&
   !s.stableId)throw new Error("Choose a stable for this faction story");
  if(["STABLE_INVITATION","STABLE_RECONCILIATION"].includes(s.kind)&&
   !s.stableDecision)throw new Error("Script whether the wrestler accepts or rejects");
  if(s.scene?.purpose==="VACATE_CHAMPIONSHIP"&&!s.vacatedChampionshipId)
   throw new Error("Choose which championship is being vacated");
  return buildBookedSegmentPayload({
   slotId:s.slotId,position:0,kind:s.kind,
   actorIds:s.actors.map(p=>p.personId),
   targetIds:s.targets.map(p=>p.personId),outcome:s.outcome,durationMinutes:s.durationMinutes,
   ...(["PROMO","INTERVIEW","CHALLENGE"].includes(s.kind)&&s.targetPresence==="ON_SCREEN"?
    {targetPresence:"ON_SCREEN" as const}:{}),
   ...(s.kind==="VIDEO_PACKAGE"?{videoPurpose:s.videoPurpose}:{}),
   ...(s.creativeBeat?{creativeBeat:s.creativeBeat}:{}),
   ...(s.scene?{scene:s.scene}:{}),
   ...(s.scriptedActions.length?{scriptedActions:s.scriptedActions}:{}),
   ...(s.specialMoment?{specialMoment:s.specialMoment}:{}),
   ...(needsSourceBout(s.kind,s.scene?.purpose)&&s.sourceMatchSlotId?
    {sourceMatchSlotId:s.sourceMatchSlotId}:{}),
   ...(s.stableId?{stableId:s.stableId}:{}),
   ...(s.stableDecision&&["STABLE_INVITATION","STABLE_RECONCILIATION"].includes(s.kind)?
     {stableDecision:s.stableDecision}:{}),
   ...(s.scene?.purpose==="VACATE_CHAMPIONSHIP"&&s.vacatedChampionshipId?
     {vacatedChampionshipId:s.vacatedChampionshipId}:{}),
   ...(s.kind==="TURN"&&s.turnTargetAlignment?
    {turnTargetAlignment:s.turnTargetAlignment}:{}),
  },[...s.actors,...s.targets]);
 }
