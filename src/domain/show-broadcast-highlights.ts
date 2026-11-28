
/** Original PPW broadcast principle: top two actual recorded highlights,
 * no invented action and no repeated slot in the opening.
 * Works entirely on the four-read completed result view.
 */
import type {ShowResultEntry} from "../db/show-results-view.js";
import {shortResultColour} from "./show-result-colour.js";
import {certifiedPayoffLine} from "./verified-programme-broadcast.js";
export interface BroadcastHighlight{
 slotId:string;position:number;category:"CHAMPIONSHIP"|"INJURY"|"TURN"|"ARRIVAL"|"ATTACK"|"MATCH"|"ANGLE"|"FINISH"|"PAYOFF";
 headline:string;detail:string;
}
type Rated=BroadcastHighlight&{priority:number};
export function showBroadcastHighlights(
 entries:readonly ShowResultEntry[],limit=2,
):BroadcastHighlight[]{
 if(!Number.isSafeInteger(limit)||limit<0||limit>5)throw new Error("Invalid broadcast highlight limit");
 const candidates:Rated[]=[];
 let strongest:ShowResultEntry|undefined;
 let strongestScore=-1;
 for(const entry of entries){
  const payoff=entry.programmeChapters?.find(chapter=>chapter.finaleCrowd!==undefined);
  if(payoff)candidates.push({slotId:entry.slotId,position:entry.position,priority:97,
   category:"PAYOFF",headline:entry.headline,detail:certifiedPayoffLine(payoff)!});
  if(entry.type==="MATCH"){
   // A rated match is chosen by the simulation's critical score, not
   // the potentially contradictory audience reaction. Legacy receipts use
   // audience score until there is a persisted critic rating.
   const score=entry.fallout?.ratingStars===undefined?
    entry.crowdResponse/20:entry.fallout.ratingStars;
   if(score>strongestScore){strongest=entry;strongestScore=score;}
   if(entry.fallout?.title?.changed){
    const t=entry.fallout.title;
    candidates.push({slotId:entry.slotId,position:entry.position,priority:110,
     category:"CHAMPIONSHIP",headline:t.winnerName+" wins the "+t.name,
     detail:t.winnerName+" captures "+t.name+
      (t.priorHolderName?" from "+t.priorHolderName:"")});
   }
   if(entry.fallout?.injuries.length){
    const injured=entry.fallout.injuries.map(x=>x.personName).join(" & ");
    candidates.push({slotId:entry.slotId,position:entry.position,priority:99,
     category:"INJURY",headline:"Medical news from ringside",
     detail:injured+" — "+entry.fallout.injuries.map(x=>
      x.severity.toLowerCase()+" injury").join(", ")});
   }
   if(entry.fallout?.interference?.outcome==="SUCCESS"||
    ["FOREIGN_OBJECT","PROTECTED_FINISH","FLASH_PIN"].includes(entry.outcome)){
    const winner=entry.matchContext?.winnerNames.join(" & ");
    const headline=winner&&entry.outcome==="FOREIGN_OBJECT"?winner+" takes a controversial win":
     winner&&entry.outcome==="FLASH_PIN"?winner+" snatches a sudden pinfall":entry.headline;
    candidates.push({slotId:entry.slotId,position:entry.position,
     category:"FINISH",priority:entry.crowdResponse>=75?94:70,
     headline,detail:shortResultColour(entry,entry.slotId)});
   }
   continue;
  }
  // A refusal is an authored event, but never a successful attack,
  // debut or turn. Highlighting it as such would rewrite the player's story.
  if(entry.outcome!=="HAPPENS")continue;
  const intent=entry.intent??"";
  if(intent==="TURN_OCCURRED")
   candidates.push({slotId:entry.slotId,position:entry.position,priority:100,
    category:"TURN",headline:entry.headline,detail:entry.summary});
  else if(intent==="DEBUT_OCCURRED")
   candidates.push({slotId:entry.slotId,position:entry.position,priority:96,
    category:"ARRIVAL",headline:entry.headline,detail:entry.summary});
  else if(intent==="ATTACK_OCCURRED"||entry.segmentContext?.scriptedActions?.some(x=>x.action==="ATTACK"))
   candidates.push({slotId:entry.slotId,position:entry.position,priority:92,
    category:"ATTACK",headline:entry.headline,detail:entry.summary});
  else if(entry.crowdResponse>=70||entry.segmentContext?.scriptedActions?.length)
   candidates.push({slotId:entry.slotId,position:entry.position,priority:entry.crowdResponse>=80?84:64,
    category:"ANGLE",headline:entry.headline,detail:entry.summary});
 }
 if(strongest)
  candidates.push({slotId:strongest.slotId,position:strongest.position,
   category:"MATCH",priority:strongest.crowdResponse>=75?86:55,
   headline:strongest.headline,
   detail:(strongest.fallout?.ratingStars===undefined?"":("★ "+
    strongest.fallout.ratingStars.toFixed(2)+" · "))+strongest.summary});
 const used=new Set<string>();
 return candidates.sort((a,b)=>b.priority-a.priority||a.position-b.position)
  .filter(c=>{if(used.has(c.slotId))return false;used.add(c.slotId);return true;})
  .slice(0,limit).map(({priority:_priority,...item})=>item);
}
