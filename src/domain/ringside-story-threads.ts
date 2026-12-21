/** Small, slot-specific certified history for Ringside editorial.
 * No inference from heat, no future developments, no requests to a model.
 * Any claim of a previous match is based on two current participants sharing
 * a historical certified card, not merely appearing in the same promotion.
 */
import type {CompletedShowView,ShowResultEntry} from "../db/show-results-view.js";
import type {RingsideMemory} from "../db/ringside-continuity.js";
import {certifiedPreviousChapterLine} from "./verified-programme-broadcast.js";

export interface RingsideStoryThread{
 rivalry?:{
  pairing:string;previousMatches:number;previousAngles:number;
  lastMatch:string|null;lastWinner:string|null;
 };
 characterStory?:{format:"SOLO"|"RELATIONSHIP"|"FACTION";cast:string;
  priorChapters:number};
 previousSharedMatch?:{when:string;winner:string|null;finish:string};
 earlierOnThisCard?:{card:number;kind:"MATCH"|"SEGMENT"};
 previousChapter?:string;
}
const name=(v:string)=>v.trim().slice(0,160);
const same=(a:string,b:string)=>name(a).toLocaleLowerCase("en-US")===
 name(b).toLocaleLowerCase("en-US");
const priorWeek=(i:number)=>"Year "+(Math.floor(i/52)+1)+", Week "+(i%52+1);
const historicalIndex=(when:string)=>{
 const parts=/^Y(\d{1,4}) W(\d{1,2})$/.exec(when);
 if(!parts)return null;
 const year=Number(parts[1]),week=Number(parts[2]);
 return year>=1&&week>=1&&week<=52?(year-1)*52+week-1:null;
};
function currentOppositeSides(entry:ShowResultEntry):string[][]{
 if(entry.type==="MATCH")return (entry.matchContext?.sides??[]).map(x=>x.map(name));
 const ctx=entry.segmentContext;
 return ctx?[ctx.actorNames.map(name),ctx.targetNames.map(name)]:[];
}
/** A prior card mentioning both names is not enough: they may have been
 * partners. A callback requires an opposing pair in BOTH certified layouts. */
function sameOpposingPair(entry:ShowResultEntry,
 historicalSides:readonly (readonly string[])[]):boolean{
 const current=currentOppositeSides(entry);
 if(current.length<2||historicalSides.length<2)return false;
 return current.some((side,i)=>historicalSides.some((past,j)=>
  side.some(name=>past.some(old=>same(name,old)))&&
  current.some((other,k)=>k!==i&&historicalSides.some((otherPast,l)=>
   l!==j&&other.some(name=>otherPast.some(old=>same(name,old)))))));
}
export function verifiedSlotStoryThreads(
 show:CompletedShowView,memory:RingsideMemory,
):Array<RingsideStoryThread|null>{
 const used=new Map<string,{card:number;kind:"MATCH"|"SEGMENT"}>();
 const showWeekIndex=(show.year-1)*52+show.week-1;
 const result:Array<RingsideStoryThread|null>=[];
 for(const [index,entry] of show.entries.entries()){
  const chapters=entry.segmentContext?.mysteryAttack?[]:entry.programmeChapters??[];
  const chapter=chapters[0];
  const prev=chapter?used.get(chapter.programmeId):undefined;
  const thread:RingsideStoryThread={};
  if(chapter){
   const previous=certifiedPreviousChapterLine(chapter,showWeekIndex);
   if(previous)thread.previousChapter=previous;
   if(chapter.programmeFormat&&chapter.programmeFormat!=="RIVALRY"){
    thread.characterStory={format:chapter.programmeFormat,
     cast:name(chapter.sideA),priorChapters:
      chapter.precedingMatches+chapter.precedingAngles};
   }else{
    const lastWinner=chapter.previousWinner==="A"?name(chapter.sideA):
     chapter.previousWinner==="B"?name(chapter.sideB):null;
    thread.rivalry={
     pairing:name(chapter.sideA)+" vs "+name(chapter.sideB),
     previousMatches:chapter.precedingMatches,
     previousAngles:chapter.precedingAngles,
     lastMatch:chapter.previousMatchWeek===null?null:
      priorWeek(chapter.previousMatchWeek),
     lastWinner
    };
   }
   if(prev)thread.earlierOnThisCard=prev;
  }
  // The old history feed is deliberately unlinked. It can show a shared
  // match only when BOTH sides of this current encounter are represented.
  // That is not evidence of a feud or of a previous head-to-head result.
  if(!chapter||chapter.precedingMatches===0){
   const previous=memory.priorMatches.find(x=>
    (historicalIndex(x.when)??Infinity)<showWeekIndex&&
    Array.isArray(x.sides)&&sameOpposingPair(entry,x.sides)&&
    x.wrestlers.length<=12&&x.winners.length<=6);
   if(previous){
    thread.previousSharedMatch={
     when:name(previous.when),
     winner:previous.winners.length===1?name(previous.winners[0]!):null,
     finish:name(previous.finish)
    };
   }
  }
  result.push(Object.keys(thread).length?thread:null);
  // Only a *certified* programme link can join chapters within this
  // broadcast. An unrelated promo never becomes storyline evidence.
  for(const link of chapters){
   used.set(link.programmeId,{card:index+1,kind:entry.type});
  }
 }
 return result;
}

/** Model-facing history removes game counters and week indices. A count of
 * angles alone does not prove what anyone said, did or filmed. The only
 * reportable previous result is one backed by a completed-match record.
 */
export function ringsideViewerCallback(thread:RingsideStoryThread|null):string|null{
 if(!thread)return null;
 const notes:string[]=[];
 if(thread.previousChapter)notes.push(thread.previousChapter);
 const r=thread.rivalry;
 if(r&&r.previousMatches>0){
  notes.push(r.lastWinner?
   "These sides competed previously; "+r.lastWinner+" won the last recorded meeting.":
   "These sides have met before; no specific prior finish is supplied.");
 }else if(thread.previousSharedMatch){
  const m=thread.previousSharedMatch;
  notes.push(m.winner?
   "A previous encounter between opposing sides was won by "+m.winner+".":
   "These opposing sides shared a previous match; no winner is supplied.");
 }else if(r&&r.previousAngles>0){
  notes.push("The pairing has an established on-air story; no specific past incident is supplied.");
 }
 const character=thread.characterStory;
 if(character&&character.priorChapters>0)
  notes.push("An existing "+character.format.toLowerCase()+
   " story centres on "+character.cast+"; prior events are not specified.");
 if(thread.earlierOnThisCard)
  notes.push("An earlier scene on this broadcast belongs to the same story; do not invent its details.");
 return notes.length?notes.join(" ").slice(0,310):null;
}
