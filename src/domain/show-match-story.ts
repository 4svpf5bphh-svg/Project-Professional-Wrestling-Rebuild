import {finishPropLabel,type FinishProp,type RefereeSpot} from "./bookable-match.js";
import {describeMatchStakesOutcome,type MatchStakesKind} from "./match-stakes.js";
import type {BroadcastTitle} from "./verified-broadcast-fallout.js";

import {isNoWinnerMatchFinish,MATCH_FINISH_LABELS} from "../simulation/legacy/match-finishes.js";

export function describeNoWinnerFinish(finish:string,ironMan=false):string|null{
 switch(finish){
  case "DOUBLE_COUNT_OUT":return "Neither side returned to the ring before the referee completed the count. Both sides were counted out.";
  case "DOUBLE_DISQUALIFICATION":return "The referee disqualified both sides and called for the bell.";
  case "TIME_LIMIT_DRAW":return ironMan?
   "Time expired with the sides level on falls, ending the Iron Man match in a draw.":
   "The time limit expired without a deciding fall.";
  case "INJURY_STOPPAGE":return "The match was stopped because of an injury. The referee awarded no decision.";
  default:return null;
 }
}

/** Shared checks for editorial copy describing a result without a winning side. */
export function supportsNoWinnerFinish(finish:string,prose:string):boolean{
 switch(finish){
  case "DOUBLE_COUNT_OUT":return /\b(?:double count[- ]out|both[^.!?]{0,65}counted out)\b/i.test(prose);
  case "DOUBLE_DISQUALIFICATION":return /\b(?:double (?:disqualification|DQ)|(?:disqualified both|both[^.!?]{0,65}disqualified))\b/i.test(prose);
  case "TIME_LIMIT_DRAW":return /\b(?:time[- ]limit draw|(?:time|clock)[^.!?]{0,30}(?:expir(?:ed|es|y)|ran out)|(?:level|tied) on falls)\b/i.test(prose);
  case "INJURY_STOPPAGE":return /\b(?:stoppage|stopped (?:the|this) (?:bout|match|contest)|(?:bout|match|contest) was stopped)\b/i.test(prose);
  default:return false;
 }
}
export function contradictsNoWinner(prose:string):boolean{
 return /\b(?:won|wins|victorious|defeated|prevailed|took the decision|awarded (?:the |a )?(?:win|victory|decision)|(?:secured|earned|claimed|snatched|took|sealed) (?:the |a |an )?(?:\w+ )?(?:win|victory)|became (?:the )?(?:new )?champion|crowned (?:a |the )?(?:new )?champion)\b/i.test(
  prose.replace(/\b(?:nobody|no one|neither (?:side|team|wrestler|competitor)) (?:won|wins|prevailed)\b/gi,""));
}

/** Deterministic wrestling result copy derived from the finished match only.
 * No hallucinated signature moves, crowd events or surprise stipulations.
 */
export function describeMatchFinish(input:{
 actualFinish:string;actualWinnerSide:string|null;
 winnerNames:readonly string[];participants:readonly string[];
 winningTeam?:string|null;
 ironMan?:boolean;finishProp?:FinishProp;refereeSpot?:RefereeSpot;
 contenderTitleName?:string;
 matchStakes?:{kind:MatchStakesKind;triggered:boolean;loserName?:string|null;promotionName?:string|null};
}):{headline:string;summary:string}{
 const winners=input.winnerNames;
 const finish=input.actualFinish;
 const contenderTitle=input.contenderTitleName?.trim()||"";
 const stakesText=input.matchStakes?" "+describeMatchStakesOutcome(input.matchStakes):"";
 if(isNoWinnerMatchFinish(finish))return {
  headline:MATCH_FINISH_LABELS[finish]!,
  summary:describeNoWinnerFinish(finish,input.ironMan)!+
   (contenderTitle?" No No. 1 contender was decided for the "+contenderTitle+".":"")+stakesText,
 };
 const winner=input.winningTeam??winners.join(" & ");
 const headline=winners.length?winner+" victorious":
  input.participants.length?input.participants.join(" vs "):"The contest";
 const descriptions:Record<string,string>={
  CLEAN_PIN:"The referee counted three. A clean pinfall settled the contest.",
  FLASH_PIN:"A sudden flash pin turned the match on its head.",
  SUBMISSION:"A submission forced the deciding tap-out.",
  DISQUALIFICATION:"The referee called for a disqualification.",
  COUNT_OUT:"The referee completed the ringside count and awarded the match by count-out.",
  FOREIGN_OBJECT:"A concealed weapon contributed to a controversial finish while the referee was unaware.",
  PROTECTED_FINISH:"A protected finish ended the contest without a clean decision.",
  INJURY_STOPPAGE:"The match was stopped because of an injury.",
  OVER_THE_TOP_ROPE:"The last elimination settled the battle royal.",
  RETRIEVAL:"The winner climbed above the ring and retrieved the suspended prize.",
  TABLE_BREAK:"The winner drove the opponent through a table to end the contest.",
  TEN_COUNT:"The opponent could not answer the referee's ten-count.",
  MOST_FALLS:"The time limit expired with the winner ahead on falls.",
  SECOND_FALL:"The winner secured the required second fall.",
  VERBAL_SURRENDER:"The opponent verbally surrendered to end the match.",
  FIRST_BLOOD:"The match ended when the first bleeding opponent was declared the loser.",
  CASKET_CLOSE:"The casket lid was closed on the defeated opponent.",
 };
 const base=(finish==="FOREIGN_OBJECT"&&input.finishProp?
  "The "+finishPropLabel(input.finishProp)+" came into play out of the referee’s sight.":
  descriptions[finish]??"The referee brought the match to a close.")+
  (["FOREIGN_OBJECT","PROTECTED_FINISH"].includes(finish)&&
   input.refereeSpot==="REF_BUMP"?" The referee was knocked down before the decision.":"");
 if(finish==="INJURY_STOPPAGE")return {headline,summary:(input.actualWinnerSide===null?
  describeNoWinnerFinish(finish)!:base)+
  (contenderTitle?" No No. 1 contender was decided for the "+contenderTitle+".":"")+stakesText};
 if(!winners.length)return {headline,summary:base+stakesText};
 return {headline,summary:base+" "+winner+" took the decision."+
  (contenderTitle?" "+winner+" earned a shot at the "+contenderTitle+".":"")+stakesText};
}

type MatchBilling={sides:readonly (readonly string[])[];winnerNames:readonly string[];
 teamNames?:readonly (string|null)[]};
export function certifiedTeamNames(value:unknown,sides:readonly (readonly unknown[])[]){
 if(!Array.isArray(value)||value.length!==sides.length)return undefined;
 const names=value.map((name,i)=>sides[i]!.length===2&&typeof name==="string"&&
  name.trim()&&name.length<=160?name:null);
 return names.some(Boolean)?names:undefined;
}
export function matchSideBillings(match:MatchBilling){
 return match.sides.map((side,index)=>match.teamNames?.[index]??side.join(" & "));
}
export function matchWinnerBilling(match:MatchBilling|undefined){
 if(!match?.winnerNames.length)return "";
 const side=match.sides.findIndex(names=>names.length===match.winnerNames.length&&
  names.every((name,i)=>name===match.winnerNames[i]));
 return match.teamNames?.[side]??match.winnerNames.join(" & ");
}

export function matchWinnerTitleResult(match:MatchBilling|undefined,title:BroadcastTitle|undefined){
 const winner=matchWinnerBilling(match);
 if(!title||!winner)return null;
 if(title.changed)return title.winnerName===winner?"WON":null;
 return title.priorHolderName===winner?"RETAINED":null;
}
