import {isAuthorityMatchPurpose} from "./angle-scene.js";
import {angleActionAllowsDialogue,type AuthoredAngleAction} from "./angle-sequence.js";
import type {ShowResultEntry} from "../db/show-results-view.js";

export interface BroadcastAngleStakes {
 matchName:string;
 contenderBid?:true;
 authorityRuled?:true;
 authorityName?:string;
}
const contenderMatch=/(?:\b(?:number[ -]one|no\.?\s*1)|(?<!\w)#\s*1)[ -]+contender(?:ship|\s+match)\b/i;

/** A completed spoken segment may advertise an identifiable bout later on
 * this card. The statement expresses creative stakes. Contender eligibility
 * still comes from the existing title and certified-form systems. */
export function performedAngleStakes(angle:ShowResultEntry,matches:readonly ShowResultEntry[]):BroadcastAngleStakes|undefined{
 const authority=isAuthorityMatchPurpose(angle.segmentContext?.scene?.purpose);
 if(angle.outcome!=="HAPPENS"||
  !(["PROMO","INTERVIEW","CHALLENGE"].includes(angle.segmentKind??"")||
   (authority&&["CONFRONTATION","INTERRUPTION","CONTRACT_SIGNING"].includes(angle.segmentKind??""))))
  return;
 const context=angle.segmentContext;
 const eligible=matches.filter(m=>m.type==="MATCH"&&m.position>angle.position&&
  m.matchContext?.sides.length&&angle.actorIds.some(id=>m.actorIds.includes(id))&&
  (!angle.targetIds.length||angle.targetIds.some(id=>m.actorIds.includes(id))));
 if(!context||eligible.length!==1)return;
 const bout=eligible[0]!;
 const relevantDirection=(action:AuthoredAngleAction)=>{
  const line=action.line??"";
  return angleActionAllowsDialogue(action.action)&&angle.actorIds.includes(action.by)&&
   bout.actorIds.includes(action.by)&&(!action.to||bout.actorIds.includes(action.to))&&
   contenderMatch.test(line)&&!(/\b(?:private|secret|avoid|do not|don['’]t|will not|won['’]t|next week)\b/i.test(line))&&
   (action.lineKind!=="DIRECTION"||
    /\b(?:talks?|discuss(?:es)?|builds?|hypes?|sells?|frames?|addresses|promotes?|speaks?|explains?|mentions?)\b/i.test(line));
 };
 const contenderBid=context.scriptedActions?.some(relevantDirection);
 if(!contenderBid&&!authority&&!["SET_UP_MATCH","TARGET_CHAMPIONSHIP"].includes(context.scene?.purpose??""))
  return;
 return {matchName:bout.matchContext!.sides.slice(0,4).map(side=>side.slice(0,3).join(" & ")).join(" vs "),
  ...(contenderBid?{contenderBid:true as const}:{}),
  ...(authority?{authorityRuled:true as const,authorityName:context.authorityName??"Management"}:{})};
}

export function broadcastAngleStakesLine(stakes:BroadcastAngleStakes){
 if(stakes.authorityRuled)
  return (stakes.authorityName??"Management")+" officially made "+stakes.matchName+" for later on the card.";
 return stakes.contenderBid?
  "The segment framed "+stakes.matchName+" later on the card as a bid to become the No. 1 contender.":
  "The segment set up "+stakes.matchName+" later on the card.";
}
