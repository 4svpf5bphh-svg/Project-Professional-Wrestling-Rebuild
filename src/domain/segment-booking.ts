import {validateAuthoredSegments,type AuthoredSegment,type SegmentKind,type VideoPurpose,type SegmentOutcome} from "../simulation/legacy/show-segments.js";
import type {SegmentCreativeBeat} from "./segment-creative-beats.js";
import type {AngleScene} from "./angle-scene.js";
import type {SpecialMomentSku} from "./special-moments.js";
import type {AuthoredAngleAction} from "./angle-sequence.js";
export const SEGMENT_BOOKING_RULES:Readonly<Record<SegmentKind,{
 minActors:number;minTargets:number;maxActors:number;allowTargets:boolean;purposes:readonly VideoPurpose[];
}>>={
 PROMO:{minActors:1,minTargets:0,maxActors:20,allowTargets:true,purposes:[]},
 INTERVIEW:{minActors:1,minTargets:0,maxActors:20,allowTargets:true,purposes:[]},
 CONFRONTATION:{minActors:1,minTargets:1,maxActors:20,allowTargets:true,purposes:[]},
 CHALLENGE:{minActors:1,minTargets:1,maxActors:20,allowTargets:true,purposes:[]},
 CELEBRATION:{minActors:1,minTargets:0,maxActors:20,allowTargets:true,purposes:[]},
 ATTACK:{minActors:1,minTargets:1,maxActors:20,allowTargets:true,purposes:[]},
 INTERRUPTION:{minActors:1,minTargets:1,maxActors:20,allowTargets:true,purposes:[]},
 RESCUE:{minActors:2,minTargets:1,maxActors:2,allowTargets:true,purposes:[]},
 POST_MATCH_ASSAULT:{minActors:1,minTargets:1,maxActors:1,allowTargets:true,purposes:[]},
 TURN:{minActors:1,minTargets:0,maxActors:2,allowTargets:true,purposes:[]},
 CONTRACT_SIGNING:{minActors:2,minTargets:0,maxActors:20,allowTargets:false,purposes:[]},
 INTERFERENCE:{minActors:1,minTargets:1,maxActors:20,allowTargets:true,purposes:[]},
 DEBUT:{minActors:1,minTargets:0,maxActors:1,allowTargets:false,purposes:[]},
 VIDEO_PACKAGE:{minActors:1,minTargets:0,maxActors:20,allowTargets:true,
  purposes:["DEBUT_HYPE","RETURN_HYPE","WRESTLER_HYPE","FEUD_RECAP","EVENT_PROMO"]},
 STABLE_INVITATION:{minActors:1,minTargets:1,maxActors:20,allowTargets:true,purposes:[]},
 STABLE_EXIT:{minActors:1,minTargets:0,maxActors:20,allowTargets:true,purposes:[]},
 STABLE_RECONCILIATION:{minActors:1,minTargets:1,maxActors:20,allowTargets:true,purposes:[]},
};
export interface SegmentBookingInput{
 slotId:string;position:number;kind:SegmentKind;actorIds:readonly string[];
 targetIds:readonly string[];outcome:SegmentOutcome;durationMinutes?:number;videoPurpose?:VideoPurpose;
 targetPresence?:"MENTIONED"|"ON_SCREEN";
 creativeBeat?:SegmentCreativeBeat;scene?:AngleScene;specialMoment?:SpecialMomentSku;
 scriptedActions?:readonly AuthoredAngleAction[];
 sourceMatchSlotId?:string;
 turnTargetAlignment?:"FACE"|"HEEL"|"TWEENER";stableId?:string;
 stableDecision?:"ACCEPTED"|"REJECTED";
 vacatedChampionshipId?:string;
}
/** Shared authoring validation; never randomise or override the booked outcome. */
export function normalizeBookedSegment(input:SegmentBookingInput,knownPeople:ReadonlySet<string>):AuthoredSegment{
 const rules=SEGMENT_BOOKING_RULES[input.kind];
 if(!rules||!Array.isArray(input.actorIds)||!Array.isArray(input.targetIds)||
  input.actorIds.length<rules.minActors||input.actorIds.length>rules.maxActors||
  input.targetIds.length<rules.minTargets||
  (!rules.allowTargets&&input.targetIds.length>0)||
  (input.kind==="VIDEO_PACKAGE"?!rules.purposes.includes(input.videoPurpose as VideoPurpose):
   input.videoPurpose!==undefined))throw new Error("Invalid segment booking roles");
 return validateAuthoredSegments([input],knownPeople)[0]!;
}

export interface BookedSegmentParticipant {personId:string;contractId:string}
export interface BookedSegmentPayload extends AuthoredSegment{
 participants:BookedSegmentParticipant[];
 /** Server-owned connection to the specific Backstage title promise. */
 announcedTitlePromiseId?:string;
}
/** Build canonical slot JSON from contracted participants, not free-form names.
 * Only referenced roles are included; the resolver checks these identities again.
 */
export function buildBookedSegmentPayload(
 input:SegmentBookingInput,people:readonly BookedSegmentParticipant[],
):BookedSegmentPayload{
 if(!Array.isArray(people)||people.length>30||
  people.some(p=>!p||typeof p.personId!=="string"||!p.personId||
   typeof p.contractId!=="string"||!p.contractId)||
  new Set(people.map(p=>p.personId)).size!==people.length)
  throw new Error("Invalid segment contracted participants");
 const known=new Set(people.map(p=>p.personId));
 const normalized=normalizeBookedSegment(input,known);
 if(known.size!==new Set([...normalized.actorIds,...normalized.targetIds]).size)
  throw new Error("Segment participant must have an authored role");
 return {...normalized,participants:people.map(p=>({...p}))};
}
