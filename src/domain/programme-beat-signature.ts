/** Stable, compact signature for certified feud repetition.
 * A verbal confrontation and an attack are different story chapters even
 * with identical wrestlers. Exactly repeating an angle can still grow stale.
 * MATCH signatures retain their original byte shape for historic continuity.
 */
import {createHash} from "node:crypto";
import {SEGMENT_BOOKING_RULES} from "./segment-booking.js";
import {isAuthoredAngleSequence} from "./angle-sequence.js";
import type {SegmentKind} from "../simulation/legacy/show-segments.js";

export function certifiedProgrammeBeatSignature(input:{
 kind:"MATCH"|"SEGMENT";personIds:readonly string[];payload:unknown;storyContinued?:boolean
}):string{
 const ids=[...new Set(input.personIds)].sort();
 if(ids.length===0||ids.length>30||ids.some(x=>!x||x.length>200))
  throw new Error("Invalid certified programme participants");
 let category:string=input.storyContinued&&input.kind==="MATCH"?"MATCH:continuation":input.kind;
 if(input.kind==="MATCH"&&!input.storyContinued&&input.payload&&typeof input.payload==="object"){
  const match=input.payload as {stipulation?:unknown;championshipId?:unknown};
  const stipulation=typeof match.stipulation==="string"&&match.stipulation!=="STANDARD"?
   match.stipulation:null;
  const title=typeof match.championshipId==="string"&&match.championshipId?match.championshipId:null;
  if(stipulation||title)category+=":stakes:"+createHash("sha256")
   .update(JSON.stringify([stipulation,title])).digest("hex").slice(0,16);
 }
 if(input.kind==="SEGMENT"){
  if(!input.payload||typeof input.payload!=="object"||Array.isArray(input.payload))
   throw new Error("Missing certified angle identity");
  const angle=(input.payload as {kind?:unknown}).kind;
  if(typeof angle!=="string"||
     !Object.prototype.hasOwnProperty.call(SEGMENT_BOOKING_RULES,angle))
   throw new Error("Unknown certified angle kind");
  category+=":"+angle;
   // Certified distinct on-camera sequences are different feud chapters.
   // Old episodes and match signatures retain their exact original bytes.
   const p=input.payload as {scriptedActions?:unknown;actorIds?:unknown;
    targetIds?:unknown;targetPresence?:unknown};
   if(p.scriptedActions!==undefined){
    if(!Array.isArray(p.actorIds)||!Array.isArray(p.targetIds)||
     !isAuthoredAngleSequence(p.scriptedActions,{
      kind:angle as SegmentKind,actorIds:p.actorIds as string[],
      targetIds:p.targetIds as string[],
      targetPresence:p.targetPresence==="ON_SCREEN"?"ON_SCREEN":"MENTIONED"
     }))throw new Error("Invalid certified scripted sequence");
    category+=":sequence:"+createHash("sha256").update(JSON.stringify(
     p.scriptedActions.map(step=>[step.action,step.by,step.to??null])
    )).digest("hex").slice(0,16);
   }
 }
 return category+":"+
  createHash("sha256").update(JSON.stringify(ids)).digest("hex");
}
