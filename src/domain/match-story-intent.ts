import {isNoWinnerMatchFinish} from "../simulation/legacy/match-finishes.js";

export const MATCH_STORY_INTENTS={SETTLE:"Settle it",KEEP_GOING:"Keep it going"} as const;
export type MatchStoryIntent=keyof typeof MATCH_STORY_INTENTS;

export function readMatchStoryIntent(value:unknown):MatchStoryIntent|undefined{
 if(value===undefined||value===null)return undefined;
 if(value==="SETTLE"||value==="KEEP_GOING")return value;
 throw new Error("Choose a supported rivalry direction");
}

export function matchStoryContinues(payload:unknown,actualFinish:unknown):boolean{
 if((payload as {storyIntent?:unknown}|null)?.storyIntent!=="KEEP_GOING")return false;
 // A successful certified run-in becomes a protected finish. A thwarted or
 // medically aborted intervention cannot supply the finish by itself.
 return isNoWinnerMatchFinish(actualFinish)||actualFinish==="COUNT_OUT"||
  actualFinish==="DISQUALIFICATION"||actualFinish==="FOREIGN_OBJECT"||
  actualFinish==="PROTECTED_FINISH"||actualFinish==="FLASH_PIN";
}
