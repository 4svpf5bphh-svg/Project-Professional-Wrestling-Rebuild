import {finishPropLabel} from "./bookable-match.js";
/** Succinct, result-compatible match colour when a Groq report is unavailable. */
import type {ShowResultEntry} from "../db/show-results-view.js";
const choice=(items:readonly string[],seed:string,salt:number)=>{
 let hash=(2166136261^salt)>>>0;
 for(const c of seed){hash^=c.charCodeAt(0);hash=Math.imul(hash,16777619)}
 return items[(hash>>>0)%items.length]!;
};
export function shortResultColour(entry:ShowResultEntry,showId:string):string{
 const key=showId+":"+entry.slotId;
 if(entry.type==="SEGMENT"){
  return entry.summary;
 }
 const winner=entry.matchContext?.winnerNames.join(" & ")||"The winner";

 const mood=entry.audienceReaction?.reason==="HEEL_HEAT"?"The finish gave the crowd a reason to want the heel beaten.":
  entry.crowdResponse>=80?choice(["The building erupted.","The finish drew a roar from the crowd."],key,1):
  entry.crowdResponse<46?choice(["The crowd was hard to win over.","The finish drew a muted reaction."],key,2):
  choice(["The reaction said plenty.","That gave the crowd something to talk about."],key,3);
 let story:string;
 switch(entry.outcome){
  case "CLEAN_PIN":story=winner+" seized an opening and scored the decisive three-count.";break;
  case "FLASH_PIN":story=winner+" snatched the decision with a sudden pinfall.";break;
  case "SUBMISSION":story=winner+" took the decision by submission.";break;
  case "FOREIGN_OBJECT":{
   const weapon=entry.matchContext?.finishProp?"a "+finishPropLabel(entry.matchContext.finishProp):"a concealed weapon";
   const cheater=entry.fallout?.finishCheaterName;
   story=(cheater?cheater+" used "+weapon+".":
    "The finish turned on "+weapon+".")+" "+winner+" left with the decision.";
   break;
  }
  case "PROTECTED_FINISH":story=winner+
   " got the decision, but the ending left the other side with plenty to complain about.";break;
  case "DISQUALIFICATION":story="The official called for the bell. "+
   winner+" took the win by disqualification.";break;
  case "INJURY_STOPPAGE":story=entry.matchContext?.winnerNames.length?
   "The referee waved it off when injury halted the match. "+winner+" took the decision.":
   entry.summary;break;
  case "OVER_THE_TOP_ROPE":story=winner+" survived the final elimination.";break;
  default:story=entry.summary;
 }
 const consequences:string[]=[];
 const title=entry.fallout?.title;
 if(title){
  if(title.changed)consequences.push(title.winnerName+
   " is the new "+title.name+" champion.");
  else if(!title.priorHolderName)consequences.push("The "+title.name+" remains vacant.");
  else if(title.winnerName===null||title.priorHolderName===title.winnerName)
   consequences.push(title.priorHolderName+" retained the "+title.name+".");
  else consequences.push(title.priorHolderName+" kept the "+title.name+
   " despite the result. No championship changed hands.");
 }
 const runIn=entry.fallout?.interference;
 if(runIn?.outcome==="SUCCESS")consequences.push(
  (runIn.personName??"A ringside participant")+
  " made a decisive intervention at ringside.");
 else if(runIn?.outcome==="THWARTED")consequences.push(
  "An attempted ringside intervention was stopped before it could decide the finish.");
 return [story,...consequences,mood].join(" ");
}
