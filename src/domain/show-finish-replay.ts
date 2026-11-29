import {describeNoWinnerFinish} from "./show-match-story.js";
import {isNoWinnerMatchFinish,MATCH_FINISH_LABELS} from "../simulation/legacy/match-finishes.js";
import {finishPropLabel} from "./bookable-match.js";
/** Finish replay uses a sealed result, not generated moves or speculation.
 * These are the factual headlines the eventual AI enhancement must preserve.
 */
import type {ShowResultEntry} from "../db/show-results-view.js";
export type FinishReplayTone="CLEAN"|"DIRTY"|"MEDICAL"|"ELIMINATION"|"DRAW"|"UNKNOWN";
export interface FinishReplay {
 title:string;description:string;tone:FinishReplayTone;
 winnerLabel:string|null;
}
export function replayVerifiedMatchFinish(entry:ShowResultEntry):FinishReplay|null{
 if(entry.type!=="MATCH")return null;
 const winner=entry.matchContext?.winnerNames.join(" & ")||null;
 const method=entry.outcome;
 if(isNoWinnerMatchFinish(method))return {
  title:MATCH_FINISH_LABELS[method]!.toUpperCase(),tone:"DRAW",winnerLabel:null,
  description:describeNoWinnerFinish(method,entry.matchContext?.format.startsWith("Iron Man Match · "))!,
 };
 const finishes:Record<string,{title:string;description:string;tone:FinishReplayTone}>={
  CLEAN_PIN:{title:"THE THREE-COUNT",description:"The referee counted three. No shortcut or argument was needed to settle it.",
   tone:"CLEAN"},
  FLASH_PIN:{title:"CAUGHT NAPPING",description:"One opening, a lightning-fast cradle and three slaps of the canvas. That was all it took.",
   tone:"CLEAN"},
  SUBMISSION:{title:"NOWHERE TO GO",description:"The hold was locked in and the referee had a decision to make: the submission ended it.",
   tone:"CLEAN"},
  COUNT_OUT:{title:"COUNTED OUT",description:"The referee completed the ringside count and awarded the match by count-out. There was no pinfall or submission.",tone:"DIRTY"},
  DISQUALIFICATION:{title:"THE BELL RINGS EARLY",description:"The referee spotted a foul, called for the bell and awarded the win by disqualification.",
   tone:"DIRTY"},
  FOREIGN_OBJECT:{title:"AN UGLY SHORTCUT",description:"A concealed weapon entered the picture when the referee was looking elsewhere. The decision still counts.",
   tone:"DIRTY"},
  PROTECTED_FINISH:{title:"PLENTY TO ARGUE ABOUT",description:"The decision stands, though the manner of victory left plenty of room for an argument.",
   tone:"DIRTY"},
  INJURY_STOPPAGE:{title:"REFEREE WAVES IT OFF",description:"The referee stopped the match when continuing became unsafe. There was no fall.",
   tone:"MEDICAL"},
  OVER_THE_TOP_ROPE:{title:"THE LAST ONE STANDING",description:"The final elimination came over the top rope, leaving one winner in the ring.",
   tone:"ELIMINATION"},
  RETRIEVAL:{title:"REACHING FOR GLORY",description:"The decisive climb ended with the suspended prize retrieved. This was a win above the canvas, not a pinfall.",tone:"CLEAN"},
  TABLE_BREAK:{title:"CRASH THROUGH THE TABLE",description:"The opponent was driven through a table, fulfilling the stipulated win condition. No three-count necessary.",tone:"CLEAN"},
  TEN_COUNT:{title:"TEN — AND IT'S OVER",description:"One wrestler remained standing while the opponent could not answer the referee's ten-count.",tone:"CLEAN"},
  MOST_FALLS:{title:"TIME'S UP — MOST FALLS WINS",description:"The time-limit bell sounded and the wrestler with the most falls took the decision.",tone:"CLEAN"},
  SECOND_FALL:{title:"TWO FALLS TO SETTLE IT",description:"The decisive second fall settled the best-of-three contest.",tone:"CLEAN"},
  VERBAL_SURRENDER:{title:"THE WORDS NOBODY WANTED TO SAY",description:"The opponent was forced to say 'I quit'. No pinfall was involved.",tone:"CLEAN"},
  FIRST_BLOOD:{title:"THE FIRST SIGN OF BLOOD",description:"The first-blood condition was met, giving the winner the official decision.",tone:"CLEAN"},
  CASKET_CLOSE:{title:"THE LID SLAMS SHUT",description:"The opponent was placed inside the casket and its lid closed, meeting the stipulation.",tone:"CLEAN"},
 };
 const match=finishes[method];
 const injury=entry.fallout?.injuries.find(x=>x.stoppage);
 const result=match??{title:"OFFICIAL RESULT",
  description:"The completed result records an official finish.",
  tone:"UNKNOWN" as const};
 const affected=method==="INJURY_STOPPAGE"&&injury?
  " Medical stoppage: "+injury.personName+" ("+injury.severity.toLowerCase()+" injury).":"";
 const cheater=entry.fallout?.finishCheaterName;
 const prop=method==="FOREIGN_OBJECT"&&entry.matchContext?.finishProp?
  " The weapon was a "+finishPropLabel(entry.matchContext.finishProp)+".":"";
 const referee=["FOREIGN_OBJECT","PROTECTED_FINISH"].includes(method)&&
  entry.matchContext?.refereeSpot==="REF_BUMP"?
   " The referee was knocked down, then recovered to make the decision.":
  ["FOREIGN_OBJECT","PROTECTED_FINISH"].includes(method)&&
   entry.matchContext?.refereeSpot==="DISTRACTED"?
   " The official was looking elsewhere when the shortcut happened.":"";
 const dirtyDetail=cheater&&method==="DISQUALIFICATION"?
  " "+cheater+" was the recorded disqualified wrestler.":
  cheater&&method==="FOREIGN_OBJECT"?
  " "+cheater+" brought the weapon into play.":"";
 const runIn=entry.fallout?.interference?.outcome==="SUCCESS"?
  " There was also a ringside run-in.":"";
 return {title:result.title,description:((!winner&&method==="INJURY_STOPPAGE"?describeNoWinnerFinish(method):null)??result.description)+prop+referee+dirtyDetail+affected+runIn,
  tone:result.tone,winnerLabel:winner};
}
