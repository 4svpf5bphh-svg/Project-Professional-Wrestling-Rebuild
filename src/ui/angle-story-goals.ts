/** Creative navigation adapted from the original card's story-goal choices.
 * Each goal selects an already-supported segment, not a new outcome type.
 */
import type {AngleScene} from "../domain/angle-scene.js";
import {ANGLE_TYPES,type EditorSegment} from "./card-segment-model.js";
export type AngleGoal="CHARACTER"|"RIVALRY"|"CHALLENGE"|"FACTION"|"TURN"|"ARRIVAL"|"VIDEO";
type Kind=EditorSegment["kind"];
export const ANGLE_STORY_GOALS:readonly{
 value:AngleGoal;label:string;description:string;types:readonly Kind[];
}[]=[
 {value:"CHARACTER",label:"Character",description:"Give someone a microphone, spotlight or chance to celebrate.",
  types:["PROMO","INTERVIEW","CELEBRATION"]},
 {value:"RIVALRY",label:"Rivalry",description:"Put the heat on an opponent, spark a confrontation or cause trouble.",
  types:["CONFRONTATION","INTERRUPTION","ATTACK","RESCUE","POST_MATCH_ASSAULT","INTERFERENCE"]},
 {value:"CHALLENGE",label:"Challenge",description:"Issue a challenge or stage a tense signing in front of the crowd.",
  types:["CHALLENGE","CONTRACT_SIGNING"]},
 {value:"FACTION",label:"Alliances",description:"Invite, reject, betray, expel or reunite wrestlers.",
  types:["STABLE_INVITATION","STABLE_EXIT","STABLE_RECONCILIATION"]},
 {value:"TURN",label:"Wrestler turn",description:"Book a face, heel or tweener turn on television.",types:["TURN"]},
 {value:"ARRIVAL",label:"Arrival",description:"Introduce a new face live in front of the audience.",
  types:["DEBUT"]},
 {value:"VIDEO",label:"Video",description:"Build anticipation with a package, recap or teaser.",
  types:["VIDEO_PACKAGE"]}
];
export function angleGoalFor(kind:Kind):AngleGoal{
 const goal=ANGLE_STORY_GOALS.find(group=>group.types.includes(kind));
 if(!goal)throw new Error("Unsupported creative direction");
 return goal.value;
}
export function anglesForGoal(goal:AngleGoal):readonly Kind[]{
 const group=ANGLE_STORY_GOALS.find(x=>x.value===goal);
 if(!group)throw new Error("Unknown creative direction");
 return group.types;
}
export function firstAngleFor(goal:AngleGoal):Kind{
 const first=anglesForGoal(goal)[0];
 if(!first)throw new Error("Creative direction has no angle");
 return first;
}
/** Well-known wrestling moments, offered beside the ordinary scenes. Each one is
 * an existing scene and purpose, so nothing new is stored on the card. */
export const STORY_ANGLES:readonly{
 value:string;label:string;goal:AngleGoal;kind:Kind;purpose:AngleScene["purpose"];
}[]=[
 {value:"STORY_RETURN",label:"Surprise return",goal:"ARRIVAL",kind:"INTERRUPTION",purpose:"SURPRISE_RETURN"},
 {value:"STORY_MYSTERY",label:"Mystery attacker",goal:"RIVALRY",kind:"ATTACK",purpose:"MYSTERY_ATTACK"},
 {value:"STORY_REVEAL",label:"Attacker revealed",goal:"RIVALRY",kind:"CONFRONTATION",purpose:"REVEAL_ATTACKER"},
 {value:"STORY_REFUSED",label:"Refused handshake",goal:"RIVALRY",kind:"CONFRONTATION",purpose:"REFUSED_HANDSHAKE"},
 {value:"STORY_RESPECT",label:"Handshake of respect",goal:"CHARACTER",kind:"CELEBRATION",purpose:"RESPECT_HANDSHAKE"},
 {value:"STORY_AUTHORITY",label:"Authority makes the match",goal:"CHALLENGE",kind:"CONFRONTATION",purpose:"AUTHORITY_MAKES_MATCH"}
];
export function storyAngleFor(segment:Pick<EditorSegment,"kind"|"scene"|"specialMoment">){
 return segment.specialMoment?undefined:
  STORY_ANGLES.find(x=>x.kind===segment.kind&&x.purpose===segment.scene?.purpose);
}
/** Guidance is advisory; match finishes and scripted angles never change here. */
export function angleDirection(kind:Kind):string{
 switch(kind){
  case "PROMO":return "A microphone moment to build a wrestler’s character. Name a rival under Targets if the speech is directed at somebody.";
  case "INTERVIEW":return "A one-person interview focused on their response; Choose a named target if the interview is about somebody.";
  case "CELEBRATION":return "A victory lap, a taunt or an awkward celebration.";
  case "CONFRONTATION":return "The rivals face off. You decide who gets the last word.";
  case "ATTACK":return "Choose the aggressor and target before staging the assault.";
  case "INTERRUPTION":return "Someone cuts off a rival on the microphone. Decide who wins the exchange.";
  case "RESCUE":return "Book the attacker first, their rescuer second, and the person under attack as the target.";
  case "POST_MATCH_ASSAULT":return "Pick an earlier bout, then direct what happens to one of its wrestlers after the bell.";
  case "INTERFERENCE":return "Put one wrestler in another's path and direct the disruption.";
  case "CHALLENGE":return "Make the offer public and decide how it is received.";
  case "CONTRACT_SIGNING":return "Stage a televised signing or breakdown; employment deals stay separate.";
  case "STABLE_INVITATION":return "Invite someone into an existing faction. Choose their response.";
  case "STABLE_EXIT":return "A walkout or expulsion on camera doesn't instantly change faction membership.";
  case "STABLE_RECONCILIATION":return "Repair an old alliance or have the outcast turn it down.";
  case "TURN":return "Set a new allegiance and let the crowd see the change.";
  case "DEBUT":return "Bring a contracted wrestler onto the show for their introduction.";
  case "VIDEO_PACKAGE":return "Air a teaser, a return announcement, or a rivalry recap.";
 }
}
export const SEGMENT_TYPES_ARE_COVERED=ANGLE_TYPES.every(kind=>
 ANGLE_STORY_GOALS.filter(goal=>goal.types.includes(kind.value)).length===1);
