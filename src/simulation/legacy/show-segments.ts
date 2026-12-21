import {isAuthorityMatchPurpose,isHandshakePurpose,isMysteryAttackPurpose,isReturnPurpose,isRevealAttackerPurpose,needsSourceBout} from "../../domain/angle-scene.js";
/** Author-owned segment outcome contract. Scoring and durable resolution are
 * deliberately separate: simulation must not choose a scripted outcome.
 */
import {isSegmentCreativeBeat,type SegmentCreativeBeat} from "../../domain/segment-creative-beats.js";
import {isAngleScene,type AngleScene} from "../../domain/angle-scene.js";
import {isAuthoredAngleSequence,type AuthoredAngleAction} from "../../domain/angle-sequence.js";
import {isSpecialMomentForScene,type SpecialMomentSku} from "../../domain/special-moments.js";
export const SEGMENT_KINDS=[
 "PROMO","INTERVIEW","CONFRONTATION","CHALLENGE","CELEBRATION","ATTACK",
 "INTERRUPTION","RESCUE","POST_MATCH_ASSAULT","TURN","CONTRACT_SIGNING",
 "INTERFERENCE","DEBUT","VIDEO_PACKAGE","STABLE_INVITATION","STABLE_EXIT",
 "STABLE_RECONCILIATION"
] as const;
export type SegmentKind=(typeof SEGMENT_KINDS)[number];
export type VideoPurpose="DEBUT_HYPE"|"RETURN_HYPE"|"WRESTLER_HYPE"|
 "FEUD_RECAP"|"EVENT_PROMO";
export type SegmentOutcome="HAPPENS"|"REFUSED"|"INTERRUPTED";
export interface AuthoredSegment {
 slotId:string;position:number;kind:SegmentKind;
 actorIds:readonly string[];targetIds:readonly string[];
 /** Story reference versus a real on-screen role. */
 targetPresence?:"MENTIONED"|"ON_SCREEN";
 outcome:SegmentOutcome;
 /** Booker-controlled airtime in minutes. Legacy angles default to five. */
 durationMinutes?:number;
 videoPurpose?:VideoPurpose;
 /** Absent on historical generic angles; no unscripted response is fabricated. */
 creativeBeat?:SegmentCreativeBeat;
 /** Ordered authored moments within this one segment. No independent settlements. */
 scriptedActions?:readonly AuthoredAngleAction[];
 /** Booker-selected filmed scene; no automatic injuries or guaranteed score boost. */
 scene?:AngleScene;
 /** An unlocked, precisely staged spectacle (no automatic scoring bonus). */
 specialMoment?:SpecialMomentSku;
 /** Post-match angle must reference an earlier match in this same card. */
 sourceMatchSlotId?:string;
 /** Optional for historical turns. New authored turns may choose a definite alignment. */
 turnTargetAlignment?:"FACE"|"HEEL"|"TWEENER";
 /** Promotion-owned faction for a player-authored stable story. Never mutates membership. */
 stableId?:string;
 /** Explicit scripted answer; invitation happening does not imply accepting. */
 stableDecision?:"ACCEPTED"|"REJECTED";
 /** Explicit player-authored voluntary championship vacancy via certified promo/interview. */
 vacatedChampionshipId?:string;
}
export function validateAuthoredSegments(
 segments:readonly AuthoredSegment[],
 knownPeople:ReadonlySet<string>,
):readonly AuthoredSegment[]{
 if(segments.length>100)throw new Error("Too many segments");
 const positions=new Set<number>(),slots=new Set<string>();
 return segments.map(s=>{
  if(!s.slotId||slots.has(s.slotId)||!Number.isSafeInteger(s.position)||
   s.position<0||positions.has(s.position)||
   !SEGMENT_KINDS.includes(s.kind)||
   !["HAPPENS","REFUSED","INTERRUPTED"].includes(s.outcome)||
   (s.durationMinutes!==undefined&&(!Number.isSafeInteger(s.durationMinutes)||s.durationMinutes<1||s.durationMinutes>30))||
   !Array.isArray(s.actorIds)||!Array.isArray(s.targetIds)||
   s.actorIds.length>20||s.targetIds.length>20||
   ![...s.actorIds,...s.targetIds].every(id=>knownPeople.has(id))||
   new Set(s.actorIds).size!==s.actorIds.length||
   new Set(s.targetIds).size!==s.targetIds.length||
   s.actorIds.some(id=>s.targetIds.includes(id))||
   (s.targetPresence!==undefined&&(!["MENTIONED","ON_SCREEN"].includes(s.targetPresence)||
    !["PROMO","INTERVIEW","CHALLENGE"].includes(s.kind)))||
   (s.creativeBeat!==undefined&&!isSegmentCreativeBeat(s.creativeBeat,s.kind))||
   (s.scene!==undefined&&!isAngleScene(s.scene,s.kind))||
   (s.scriptedActions!==undefined&&!isAuthoredAngleSequence(s.scriptedActions,s))||
   (s.specialMoment!==undefined&&!isSpecialMomentForScene(
    s.specialMoment,s.kind,s.scene?.location,s.targetIds.length))||
   (["INTERRUPTION","RESCUE","POST_MATCH_ASSAULT"].includes(s.kind)&&!s.creativeBeat)||
   (needsSourceBout(s.kind,s.scene?.purpose)?
     (typeof s.sourceMatchSlotId!=="string"||!s.sourceMatchSlotId.trim()||
      s.sourceMatchSlotId.length>200||s.sourceMatchSlotId===s.slotId):
     s.sourceMatchSlotId!==undefined)||
   (isHandshakePurpose(s.scene?.purpose)&&(
    (s.scene?.purpose==="RESPECT_HANDSHAKE"?s.kind!=="CELEBRATION":s.kind!=="CONFRONTATION")||
    s.actorIds.length!==1||s.targetIds.length!==1))||
   (isReturnPurpose(s.scene?.purpose)&&!["INTERRUPTION","ATTACK","RESCUE"].includes(s.kind))||
   (isMysteryAttackPurpose(s.scene?.purpose)&&(!["ATTACK","POST_MATCH_ASSAULT"].includes(s.kind)||s.actorIds.length!==1||s.targetIds.length===0))||
   (isRevealAttackerPurpose(s.scene?.purpose)&&(!["CONFRONTATION","PROMO","ATTACK","INTERRUPTION"].includes(s.kind)||s.actorIds.length!==1))||
   (isAuthorityMatchPurpose(s.scene?.purpose)&&!["PROMO","CONFRONTATION","INTERRUPTION","CONTRACT_SIGNING"].includes(s.kind))||
   (s.kind==="RESCUE"&&(s.actorIds.length!==2||s.targetIds.length!==1))||
   (s.kind==="POST_MATCH_ASSAULT"&&
    (s.actorIds.length!==1||s.targetIds.length!==1))||
   (s.stableDecision!==undefined&&(
    !["STABLE_INVITATION","STABLE_RECONCILIATION"].includes(s.kind)||
    !["ACCEPTED","REJECTED"].includes(s.stableDecision)))||
   (s.stableId!==undefined&&(
    !["STABLE_INVITATION","STABLE_EXIT","STABLE_RECONCILIATION"].includes(s.kind)||
    typeof s.stableId!=="string"||!s.stableId.trim()||s.stableId.length>200))||
   (s.vacatedChampionshipId!==undefined&&(
    !["PROMO","INTERVIEW"].includes(s.kind)||s.scene?.purpose!=="VACATE_CHAMPIONSHIP"||
    s.outcome!=="HAPPENS"||typeof s.vacatedChampionshipId!=="string"||
    !s.vacatedChampionshipId.trim()||s.vacatedChampionshipId.length>200))||
   (s.scene?.purpose==="VACATE_CHAMPIONSHIP"&&(
    !["PROMO","INTERVIEW"].includes(s.kind)||s.outcome!=="HAPPENS"||
    typeof s.vacatedChampionshipId!=="string"||!s.vacatedChampionshipId.trim()||
    s.vacatedChampionshipId.length>200))||
   (s.turnTargetAlignment!==undefined&&
    (s.kind!=="TURN"||!["FACE","HEEL","TWEENER"].includes(s.turnTargetAlignment)))||
   (s.kind==="VIDEO_PACKAGE")!==Boolean(s.videoPurpose)||
   (s.videoPurpose!==undefined&&
    !["DEBUT_HYPE","RETURN_HYPE","WRESTLER_HYPE","FEUD_RECAP",
      "EVENT_PROMO"].includes(s.videoPurpose))||
   (s.kind!=="VIDEO_PACKAGE"&&s.actorIds.length===0)||
   (["ATTACK","CONFRONTATION","CHALLENGE"].includes(s.kind)&&(s.actorIds.length===0||s.targetIds.length===0))||
   (s.kind==="INTERFERENCE"&&(s.actorIds.length===0||s.targetIds.length===0))||
   (s.kind==="TURN"&&(s.actorIds.length<1||s.actorIds.length>2))||
   (s.kind==="TURN"&&s.creativeBeat?.kind==="TURN"&&
    ["BETRAY_PARTNER","SAVE_ENEMY","ATTACK_ALLY","REFUSE_HELP"]
     .includes(s.creativeBeat.presentation)&&s.targetIds.length===0)||
   (s.kind==="STABLE_EXIT"&&s.creativeBeat?.kind==="STABLE_EXIT"&&
    ["EXPULSION_SCENE","BEATDOWN"].includes(s.creativeBeat.departure)&&
    s.targetIds.length===0)||
   (s.kind==="DEBUT"&&s.actorIds.length!==1)||
   (["STABLE_INVITATION","STABLE_RECONCILIATION"].includes(s.kind)&&s.targetIds.length===0))
   throw new Error("Invalid authored segment");
  slots.add(s.slotId);positions.add(s.position);
  return {...s,actorIds:[...s.actorIds],targetIds:[...s.targetIds],
   ...(s.scriptedActions?{scriptedActions:s.scriptedActions.map(x=>({...x}))}:{})};
 });
}
