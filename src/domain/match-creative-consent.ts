import {createHash} from "node:crypto";
import {normalizeBookableMatch,type BookableMatch} from "./bookable-match.js";
import {wrestlerTraits} from "./wrestler-personality.js";
export type CreativeRight="NONE"|"CONSULTATION"|"PROTECTED_FINISHES"|"FULL_APPROVAL";
export type CreativeReason="CONSULTATION_REQUESTED"|"PROTECTED_LOSS"|"MATCH_APPROVAL";
export type CreativeDecision="APPROVED"|"DECLINED"|"NOT_REQUESTED";
export interface CreativeContract{
 promotionId:string;personId:string;contractId:string;name:string;
 creativeControl:CreativeRight;roleExpectation:string;
 morale:number|null;fatigue:number|null;priorities:{role:number;loyalty:number}|null;
}
export interface CreativeSlot{slotId:string;payload:unknown}
export type FinishAlternative="PROTECTED_FINISH"|"FLASH_PIN";
export interface CreativeConcern{
 discussion?:string;alternatives?:FinishAlternative[];
 showId:string;slotId:string;personId:string;contractId:string;name:string;
 reason:CreativeReason;requiresConsent:boolean;decision:CreativeDecision;signature:string;
 approvalSource?:"EXACT_MATCH"|"STANDING_PROGRAMME";
}
export interface MatchCreativeReceipt{
 showId:string;slotId:string;personId:string;contractId:string;signature:string;
 decision:"APPROVED"|"DECLINED";
}
const rank:Record<CreativeRight,number>={
 NONE:0,CONSULTATION:1,PROTECTED_FINISHES:2,FULL_APPROVAL:3};
export function creativeMatchSignature(showId:string,slotId:string,
 personId:string,contractId:string,match:BookableMatch):string{
 return createHash("sha256").update(JSON.stringify([
  showId,slotId,personId,contractId,match])).digest("hex");
}
export function buildCreativeConcerns(showId:string,promotionId:string,
 slots:readonly CreativeSlot[],contracts:readonly CreativeContract[],
 receipts:readonly MatchCreativeReceipt[]=[]):CreativeConcern[]{
 const byPerson=new Map<string,CreativeContract[]>();
 const strongest=new Map<string,CreativeContract>();
 for(const c of contracts){
  if(c.promotionId!==promotionId||!Object.hasOwn(rank,c.creativeControl))continue;
  const list=byPerson.get(c.personId)??[];
  list.push(c);byPerson.set(c.personId,list);
  const old=strongest.get(c.personId);
  if(!old||rank[c.creativeControl]>rank[old.creativeControl]||
   rank[c.creativeControl]===rank[old.creativeControl]&&
    c.contractId.localeCompare(old.contractId)<0)strongest.set(c.personId,c);
 }
 const saved=new Map(receipts.map(r=>[
  [r.showId,r.slotId,r.personId,r.contractId,r.signature].join(":"),r.decision]));
 const found:CreativeConcern[]=[];
 for(const slot of slots){
  const match=normalizeBookableMatch(slot.payload);
  const clean=["CLEAN_PIN","SUBMISSION"].includes(match.plannedFinish);
  for(const side of match.sides)for(const p of side.participants){
   const top=strongest.get(p.personId);
   if(!top)continue;
   const c=byPerson.get(p.personId)?.find(x=>
    x.contractId===p.contractId&&rank[x.creativeControl]===rank[top.creativeControl])??top;
   const loses=match.scriptedWinnerSide!==null&&side.sideId!==match.scriptedWinnerSide;
   const reason:CreativeReason|null=c.creativeControl==="FULL_APPROVAL"?"MATCH_APPROVAL":
    c.creativeControl==="PROTECTED_FINISHES"&&loses&&(clean||match.afterBell==="BEATDOWN")?"PROTECTED_LOSS":
    c.creativeControl==="CONSULTATION"&&loses&&clean?"CONSULTATION_REQUESTED":null;
   if(!reason)continue;
   const signature=creativeMatchSignature(showId,slot.slotId,p.personId,c.contractId,match);
   found.push({showId,slotId:slot.slotId,personId:p.personId,
    contractId:c.contractId,name:c.name,reason,
    requiresConsent:reason!=="CONSULTATION_REQUESTED",
    decision:saved.get([showId,slot.slotId,p.personId,c.contractId,signature].join(":"))??
     "NOT_REQUESTED",signature});
  }
 }
 return found;
}
/** Change a single finish only. Never strip interference, title conditions,
 * directives, post-match instructions or other authored work to force a fit. */
export function finishAlternatives(match:BookableMatch,personId:string):FinishAlternative[]{
 if(match.afterBell==="BEATDOWN"||match.scriptedWinnerSide===null||
  !match.sides.some(s=>s.sideId!==match.scriptedWinnerSide&&s.participants.some(p=>p.personId===personId)))return [];
 return (["PROTECTED_FINISH","FLASH_PIN"] as const).filter(plannedFinish=>{
  if(match.plannedFinish===plannedFinish)return false;
  try{normalizeBookableMatch({...match,plannedFinish});return true;}catch{return false;}
 });
}
export function creativeDiscussion(match:BookableMatch,c:CreativeContract,history?:string|null){
 const loss=match.scriptedWinnerSide!==null&&match.sides.some(s=>s.sideId!==match.scriptedWinnerSide&&
  s.participants.some(p=>p.personId===c.personId));
 const reason=loss&&match.afterBell==="BEATDOWN"?"The loss includes a beatdown after the bell.":
  loss&&["CLEAN_PIN","SUBMISSION"].includes(match.plannedFinish)?"A decisive defeat puts my position at stake.":
  "My agreement covers the entire match.";
 const context=(c.fatigue??0)>=75?"The workload is wearing me down.":
  (c.morale??50)<35?"I'm already unhappy with how things are going.":
  (c.priorities?.role??0)>70?"My spot on the card matters to me.":"";
 return [reason,context,history].filter(Boolean).join(" ");
}
export function creativeDecisionScore(c:CreativeContract,reason:CreativeReason,
 context?:{cleanDefeat:boolean}):number{
 if(!Number.isFinite(c.morale)||!Number.isFinite(c.fatigue)||
  !c.priorities||!Number.isFinite(c.priorities.loyalty)||
  !Number.isFinite(c.priorities.role))
  throw new Error("Wrestler creative rights require a complete personnel record");
 const importance=["MAIN_EVENT","SPECIAL_ATTRACTION"].includes(c.roleExpectation)?13:
  c.roleExpectation==="UPPER_CARD"?8:3;
 const protectedLoss=reason==="PROTECTED_LOSS";
 // Full approval also covers being asked to put someone over. No new veto.
 const fullApprovalDefeat=reason==="MATCH_APPROVAL"&&context?.cleanDefeat===true;
 const losing=protectedLoss||fullApprovalDefeat;
 const traits=wrestlerTraits(c.personId);
 const tendency=(traits.includes("COMPANY_SOLDIER")?1.5:0)+
  (losing&&traits.includes("HOTHEAD")?-2:0)+
  (losing&&traits.includes("SPOTLIGHT_HUNGRY")?-1:0)+
  (!losing&&traits.includes("WORKHORSE")?1:0);
 const raw=67+(c.morale!-50)*.38+(c.priorities.loyalty-c.priorities.role)*.08-
  c.fatigue!*.09-(protectedLoss?importance+13:importance*.45)+tendency-
  (fullApprovalDefeat?4+importance*.25:0);
 return Math.max(0,Math.min(100,Math.round(raw)));
}
export function creativeApprovalRequired(items:readonly CreativeConcern[]){
 return items.filter(x=>x.requiresConsent&&x.decision!=="APPROVED");
}
