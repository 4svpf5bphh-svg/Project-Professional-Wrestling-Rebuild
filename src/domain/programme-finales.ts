/** Author-approved finale types, grounded in the actual saved card.
 * Both planning and canonical certification use this exact eligibility table.
 * No scripted winner, alliance or wrestler choice is manufactured here.
 */
import {SEGMENT_KINDS,type SegmentKind} from "../simulation/legacy/show-segments.js";
export const PROGRAMME_PAYOFFS={
 FINAL_CHAPTER:"Final chapter · this scene ends the story",
 DECISIVE_MATCH:"Decisive final match",
 TITLE_SHOWDOWN:"Championship showdown",
 STIPULATION_SHOWDOWN:"Final stipulation match",
 BETRAYAL:"Betrayal / final attack",
 RECONCILIATION:"Reconciliation",
 FINAL_CONFRONTATION:"Final confrontation"
} as const;
export type ProgrammePayoff=keyof typeof PROGRAMME_PAYOFFS;
export type FinaleSlotKind="MATCH"|"SEGMENT";
/** A delivered angle always permits a Final Chapter. These entries describe
 * additional finale choices warranted by each kind's on-screen action. */
const anglePayoffs:Readonly<Record<SegmentKind,readonly ProgrammePayoff[]>>={
 PROMO:[],INTERVIEW:[],
 CONFRONTATION:["FINAL_CONFRONTATION"],CHALLENGE:["FINAL_CONFRONTATION"],
 CELEBRATION:[],ATTACK:["BETRAYAL"],INTERRUPTION:["FINAL_CONFRONTATION"],
 RESCUE:[],POST_MATCH_ASSAULT:[],TURN:["BETRAYAL"],
 CONTRACT_SIGNING:["FINAL_CONFRONTATION"],INTERFERENCE:[],DEBUT:[],VIDEO_PACKAGE:[],
 STABLE_INVITATION:[],STABLE_EXIT:["BETRAYAL"],STABLE_RECONCILIATION:["RECONCILIATION"]
};
export function eligibleProgrammePayoffs(kind:FinaleSlotKind,payload:unknown):readonly ProgrammePayoff[]{
 if(!payload||typeof payload!=="object"||Array.isArray(payload))return [];
 const data=payload as Record<string,unknown>;
 if(kind==="MATCH"){
  if(data.storyIntent==="KEEP_GOING")return [];
  const available:ProgrammePayoff[]=["DECISIVE_MATCH"];
  if(typeof data.championshipId==="string"&&data.championshipId.trim())
   available.push("TITLE_SHOWDOWN");
  if(data.matchStakes||typeof data.stipulation==="string"&&data.stipulation.trim()&&
    data.stipulation!=="STANDARD")available.push("STIPULATION_SHOWDOWN");
  return available;
 }
 const angle=SEGMENT_KINDS.find(value=>value===data.kind);
 if(!angle)return [];
 // Every genuine, linked on-screen scene can conclude the Programme.
 // Specific betrayals/reconciliations remain available but are not mandatory.
 return ["FINAL_CHAPTER",...anglePayoffs[angle]];
}
export function certifiedFinaleDelivered(input:{
 kind:FinaleSlotKind;payoff:ProgrammePayoff;payload:unknown;
 winnerSide:"A"|"B"|null;angleHappened:boolean;actualFinish?:string|null
}):boolean{
 if(!eligibleProgrammePayoffs(input.kind,input.payload).includes(input.payoff))
  return false;
 // A drawn decisive showdown has not delivered a decisive payoff.
 if(input.kind==="MATCH")return input.winnerSide!==null&&
  !["DISQUALIFICATION","INJURY_STOPPAGE"].includes(input.actualFinish??"");
 if(input.payoff==="RECONCILIATION")
  return input.angleHappened&&
   (input.payload as {stableDecision?:unknown}).stableDecision==="ACCEPTED";
 return input.angleHappened;
}
