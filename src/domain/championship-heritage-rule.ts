import type {BookableMatch} from "./bookable-match.js";

export const HERITAGE_RULES={
 OPEN_CHALLENGE:{label:"Open challenge",description:"A straight contest between two sides, open to any eligible challenger."},
 TIMED_PURE:{label:"Timed pure",description:"Up to 20 minutes with standard rules, no outside interference, a pin, submission or time-limit draw."},
 HARDCORE:{label:"Hardcore",description:"The title is contested under the established Hardcore rules."},
} as const;
export type HeritageRule=keyof typeof HERITAGE_RULES;
export const isHeritageRule=(value:unknown):value is HeritageRule=>
 typeof value==="string"&&Object.hasOwn(HERITAGE_RULES,value);

export function championshipRuleError(rule:HeritageRule|null|undefined,match:BookableMatch){
 if(rule==="OPEN_CHALLENGE"&&(match.sides.length!==2||match.ruleset==="ELIMINATION"))
  return "This open challenge needs exactly two sides";
 if(rule==="TIMED_PURE"&&(match.sides.length!==2||match.ruleset==="ELIMINATION"||match.interference||
  match.plannedLengthMinutes>20||match.stipulation||
  !["CLEAN_PIN","FLASH_PIN","SUBMISSION","TIME_LIMIT_DRAW"].includes(match.plannedFinish)))
  return "This title requires standard rules, at most 20 minutes, no run-in, and a clean finish or time-limit draw";
 if(rule==="HARDCORE"&&match.stipulation!=="HARDCORE")
  return "Select Hardcore rules for this championship";
 return null;
}
