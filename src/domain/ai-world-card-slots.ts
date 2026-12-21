import type {AiProgrammeAngle} from "./ai-programmes.js";
import type {AiCardMatch} from "./ai-world-card.js";
import {normalizeBookableMatch} from "./bookable-match.js";
import {championshipRuleError,type HeritageRule} from "./championship-heritage-rule.js";
import {validatePostMatchLinks} from "./post-match-links.js";
import type {ProgrammePayoff} from "./programme-finales.js";
import {buildBookedSegmentPayload,type BookedSegmentPayload} from "./segment-booking.js";

interface AiSlot {
 showId:string;slotId:string;position:number;kind:"MATCH"|"SEGMENT";
 payload:Record<string,unknown>;programmeId?:string;payoff?:ProgrammePayoff;
}

/** The autonomous World booker batches inserts, so run the canonical payload
 * checks here before those rows reach storage. Signed dates and promotion
 * rights still belong to the World transaction. */
export function buildAiWorldCardSlots(show:{
 showId:string;matches:readonly AiCardMatch[];
 angle?:AiProgrammeAngle;secondaryAngle?:AiProgrammeAngle;
 supportPromo?:BookedSegmentPayload;programming?:readonly BookedSegmentPayload[];
},titleRules?:ReadonlyMap<string,HeritageRule>):AiSlot[]{
 const angles=[
  ...[show.angle,show.secondaryAngle].flatMap(angle=>angle?[angle]:[]),
  ...[...(show.supportPromo?[show.supportPromo]:[]),...show.programming??[]]
   .map(payload=>({payload,programmeId:undefined,payoff:undefined})),
 ].sort((a,b)=>a.payload.position-b.payload.position);
 const matches=show.matches.map((match,index):AiSlot=>{
  const rule=match.championshipId?titleRules?.get(match.championshipId):undefined;
  const payload={
   participants:match.participants,scriptedWinner:match.scriptedWinner,
   scriptedBy:"AI_WORLD_BOOKER",matchType:match.matchType??"SINGLES",
   ...(match.sides?{family:match.family??"TEAMS",sides:match.sides,
    scriptedWinnerSide:match.scriptedWinnerSide}:{}),
   bookingDivision:match.bookingDivision,intent:match.intent,
   ...(match.storyIntent?{storyIntent:match.storyIntent}:{}),
   plannedFinish:rule==="TIMED_PURE"&&match.plannedFinish==="PROTECTED_FINISH"?"CLEAN_PIN":match.plannedFinish,
   ...(match.ruleset?{ruleset:match.ruleset,eliminationOrder:match.eliminationOrder}:{}),
   ...(match.stipulation?{stipulation:match.stipulation}:{}),
   ...(rule==="HARDCORE"?{stipulation:"HARDCORE"}:{}),
   plannedLengthMinutes:rule==="TIMED_PURE"?Math.min(20,match.plannedLengthMinutes):match.plannedLengthMinutes,
   mainEvent:match.mainEvent,
   ...(match.programmeId?{programmeId:match.programmeId}:{}),
   ...(match.supportingProgrammeId?{supportingProgrammeId:match.supportingProgrammeId}:{}),
   ...(match.championshipId?{championshipId:match.championshipId}:{}),
   ...(match.championshipContest?{championshipContest:match.championshipContest}:{}),
  };
  const error=championshipRuleError(rule,normalizeBookableMatch(payload));
  if(error)throw new Error(error);
  return {showId:show.showId,slotId:"ai-"+(match.matchType==="TAG"?"tag":"singles")+"-"+
   String(index+1).padStart(2,"0"),
   position:index+angles.filter(scene=>scene.payload.position<=index).length,kind:"MATCH",payload,
   programmeId:match.programmeId,payoff:match.creativePayoff};
 });
 const segments=angles.map(({payload,programmeId,payoff},index):AiSlot=>{
  const scene=buildBookedSegmentPayload({...payload,position:payload.position+index},payload.participants);
  return {showId:show.showId,slotId:scene.slotId,position:scene.position,
   kind:"SEGMENT",payload:{...scene,scriptedBy:"AI_WORLD_BOOKER"},programmeId,payoff};
 });
 const slots=[...matches,...segments];
 const order=[...slots].sort((a,b)=>a.position-b.position).map(slot=>slot.slotId);
 if(!matches.length||slots.length>100||new Set(order).size!==slots.length||
  slots.some(slot=>slot.position<0||slot.position>=slots.length)||
  new Set(slots.map(slot=>slot.position)).size!==slots.length)
  throw new Error("Invalid AI card running order");
 validatePostMatchLinks(matches,segments,order);
 return slots;
}
