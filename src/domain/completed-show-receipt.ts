import {AUDIENCE_REASONS,AUDIENCE_TASTES,PERFORMER_REACTIONS,type AudienceResponse} from "./audience-reaction.js";
import {isCertifiedMysteryReveal,type CertifiedMysteryReveal} from "./segment-mystery.js";
import {isCertifiedSegmentReturn,type CertifiedSegmentReturn} from "./segment-return.js";

/** Immutable, server-authored show resolution receipt contract.
 * Pure validation only. Persistence and World Lock checks belong to a later
 * single-transaction command, not to this module or a client-supplied score.
 */
export interface CompletedMatchReceipt {
 matchId:string;position:number;crowdResponse:number;
 actualFinish:string;actualWinnerSide:string|null;
 audienceReaction?:AudienceResponse;
}
export interface CompletedSegmentReceipt {
 slotId:string;position:number;kind:string;
 outcome:"HAPPENS"|"REFUSED"|"INTERRUPTED";crowdResponse:number;
 /** Optional to preserve every historical, already-certified World receipt. */
 ratingStars?:number;
 audienceReaction?:AudienceResponse;
 managerSupport?:{managerId:string;clientId:string;impact:number};
 certifiedReturn?:CertifiedSegmentReturn;
 certifiedReveal?:CertifiedMysteryReveal;
}
export interface CompletedShowReceipt {
 worldId:string;promotionId:string;showId:string;
 year:number;week:number;resolutionId:string;
 crowdResponse:number;
 matches:readonly CompletedMatchReceipt[];
 segments:readonly CompletedSegmentReceipt[];
}
const score=(n:number)=>Number.isFinite(n)&&n>=0&&n<=100;
const id=(s:string)=>typeof s==="string"&&s.trim().length>0&&s.length<=200;
function validReaction(r:AudienceResponse|undefined):boolean{
 return r===undefined||!!r&&AUDIENCE_TASTES.includes(r.taste)&&AUDIENCE_REASONS.includes(r.reason)&&
  score(r.investment)&&(r.supportedUnderdogIds===undefined||
   Array.isArray(r.supportedUnderdogIds)&&r.supportedUnderdogIds.length<=30&&r.supportedUnderdogIds.every(id))&&
  (r.performers===undefined||Array.isArray(r.performers)&&r.performers.length<=40&&
   r.performers.every(p=>p&&id(p.personId)&&PERFORMER_REACTIONS.includes(p.kind))&&
   new Set(r.performers.map(p=>p.personId)).size===r.performers.length);
}
export function validateCompletedShowReceipt(r:CompletedShowReceipt):CompletedShowReceipt{
 if(!id(r.worldId)||!id(r.promotionId)||!id(r.showId)||!id(r.resolutionId)||
  !Number.isSafeInteger(r.year)||r.year<1||
  !Number.isSafeInteger(r.week)||r.week<1||r.week>52||
  !score(r.crowdResponse)||r.matches.length>100||r.segments.length>100||
  r.matches.length+r.segments.length===0)
  throw new Error("Invalid completed show receipt");
 const slots=new Set<string>(),positions=new Set<number>();
 for(const m of r.matches){
  if(!id(m.matchId)||slots.has(m.matchId)||!Number.isSafeInteger(m.position)||
   m.position<0||positions.has(m.position)||!score(m.crowdResponse)||
   !validReaction(m.audienceReaction)||!id(m.actualFinish)||!(m.actualWinnerSide===null||
    (typeof m.actualWinnerSide==="string"&&
     /^(?:[A-Z]|A[A-D])$/.test(m.actualWinnerSide))))
   throw new Error("Invalid completed match receipt");
  slots.add(m.matchId);positions.add(m.position);
 }
 for(const s of r.segments){
  if(!id(s.slotId)||slots.has(s.slotId)||!Number.isSafeInteger(s.position)||
   s.position<0||positions.has(s.position)||!score(s.crowdResponse)||
   (s.ratingStars!==undefined&&(!Number.isFinite(s.ratingStars)||
    s.ratingStars<0||s.ratingStars>5||
    !Number.isInteger(s.ratingStars*4)))||
   (s.managerSupport!==undefined&&(!s.managerSupport||!id(s.managerSupport.managerId)||!id(s.managerSupport.clientId)||
    s.managerSupport.managerId===s.managerSupport.clientId||!Number.isFinite(s.managerSupport.impact)||
    s.managerSupport.impact< -4||s.managerSupport.impact>5||s.outcome!=="HAPPENS"))||
   (s.certifiedReturn!==undefined&&(!isCertifiedSegmentReturn(s.certifiedReturn)||s.outcome!=="HAPPENS"))||
   (s.certifiedReveal!==undefined&&(!isCertifiedMysteryReveal(s.certifiedReveal)||s.outcome!=="HAPPENS"))||
   !validReaction(s.audienceReaction)||!id(s.kind)||!["HAPPENS","REFUSED","INTERRUPTED"].includes(s.outcome))
   throw new Error("Invalid completed segment receipt");
  slots.add(s.slotId);positions.add(s.position);
 }
 return {...r,matches:r.matches.map(m=>({...m})),
  segments:r.segments.map(s=>({...s}))};
}
/** Retry-safe comparison: a duplicate show must be byte-for-byte equivalent
 * after canonical slot ordering. A conflicting resolution must never overwrite.
 */
export function canonicalCompletedShowReceipt(r:CompletedShowReceipt):string{
 const valid=validateCompletedShowReceipt(r);
 return JSON.stringify({...valid,
  matches:[...valid.matches].sort((a,b)=>a.position-b.position),
  segments:[...valid.segments].sort((a,b)=>a.position-b.position)});
}
