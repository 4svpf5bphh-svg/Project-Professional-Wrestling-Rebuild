/** A premium-event press scrum built only from the certified card.
 * Smark tone, no fabricated title change, match quality or secret promises.
 * Player chooses one of three authored statements; there is no AI expense.
 */
import {finishPropLabel} from "./bookable-match.js";
import {matchSideBillings,matchWinnerBilling} from "./show-match-story.js";
import type {CompletedShowView} from "../db/show-results-view.js";
export type ScrumQuestionId="MAIN_EVENT"|"BIG_PICTURE"|"NEXT_CHAPTER";
export interface ScrumQuestion{
 id:ScrumQuestionId;journalist:string;question:string;answers:readonly [string,string,string];
}
export function premiumScrumQuestions(show:CompletedShowView):ScrumQuestion[]{
 if(show.bookingClass!=="PREMIUM")return [];
 const event=show.showName||"tonight's event";
 const matches=show.entries.filter(e=>e.type==="MATCH");
 const main=matches.at(-1);
 const opener=matches[0];
 const mainWinner=main?.matchContext?.winnerNames.join(" and ");
 const mainOpponents=main?.matchContext?.sides.filter(side=>!side.some(n=>main.matchContext!.winnerNames.includes(n))).flat().join(" and ");
 const mainSides=main?.matchContext?.sides.map(side=>side.join(" and ")).join(" against ");
 const mainContest=main?.outcome==="DISQUALIFICATION"?
  (mainWinner?`${mainWinner} took the decision by disqualification`:"The main event ended in disqualification"):
  main?.outcome==="FOREIGN_OBJECT"?
   (mainWinner?`${mainWinner} got the decision with a foreign object`:"A foreign object decided the main event"):
   mainWinner&&mainOpponents?`${mainWinner} defeated ${mainOpponents}`:
    mainSides?`The main event was ${mainSides}`:"The main event has concluded";
 const titleChange=main?.fallout?.title?.changed?main.fallout.title:null;
 const disputedTitle=main?.outcome==="FOREIGN_OBJECT"?
  " A foreign object helped settle the match.":
  main?.outcome==="DISQUALIFICATION"?" The match ended in disqualification.":"";
 const other=matches.find(m=>m!==main&&m.fallout?.title&&!m.fallout.title.changed&&!m.fallout.title.priorHolderName)
  ??matches.find(m=>m!==main&&m.fallout?.title?.changed);
 const retained=matches.find(m=>m!==main&&m!==other&&m.fallout?.title&&!m.fallout.title.changed&&
  m.fallout.title.priorHolderName&&m.fallout.title.winnerName===m.fallout.title.priorHolderName);
 return [{
  id:"MAIN_EVENT",journalist:"Mara Finch · The Final Bell",
  question:titleChange?
   `At ${event}, ${titleChange.winnerName} ${titleChange.priorHolderName?"took the "+titleChange.name+" from "+titleChange.priorHolderName:"claimed the "+titleChange.name}.${disputedTitle} ${
    disputedTitle?"How do you respond to the fans questioning the finish?":"How does that result change the title picture?"}`:
   main?
   `At ${event}, ${mainContest}. ${
    main.matchContext?.winnerNames.length===0?"What did the lack of a winner do to the crowd’s reaction?":
    main.outcome==="FOREIGN_OBJECT"?"What do you say to the fans arguing over how that result was earned?":
    main.outcome==="DISQUALIFICATION"?"What did the referee's decision do to the main event?":
    "What will people take away from the way that match ended?"}`:
   `After ${event}, how do you assess the final moments of the night?`,
  answers:[
   "What happened in that ring speaks for itself. The audience saw it.",
   "There are conversations we'll have behind closed doors. Tonight was important.",
   "No comment. You'll have to wait for the next show."
  ]
 },{
  id:"BIG_PICTURE",journalist:"Lewis Reed · Crowd Control",
  question:other?.fallout?.title?
   other.fallout.title.changed?
    other.outcome==="FOREIGN_OBJECT"?
     `${other.fallout.title.winnerName} captured the ${other.fallout.title.name} at ${event} after ${other.matchContext?.finishProp?"using the "+finishPropLabel(other.matchContext.finishProp).toLowerCase():"a controversial finish"}. How do you respond to fans who question the way that match ended?`:
     `${other.fallout.title.winnerName} captured the ${other.fallout.title.name} at ${event}. How important was that moment?`:
    `The ${other.fallout.title.name} remains vacant after ${other.fallout.title.winnerName?other.fallout.title.winnerName+"'s match":"the title match"} at ${event}. What do you say to fans about that outcome?`:
   opener?
   opener.matchContext?.sides.length?
    `${event} opened with ${opener.matchContext.sides.map(side=>side.join(" and ")).join(" against ")}. What do you want people to remember about the night?`:
    `From "${opener.headline}" onwards, ${event} gave fans plenty to discuss. What do you want people to remember?`:
   `What do you want wrestling fans to remember about ${event}?`,
  answers:[
   "The wrestlers did the talking. I couldn't be prouder of the team.",
   "Some things worked, some things didn't. We'll be even better next time.",
   "People will still be arguing about this show for weeks. Good."
  ]
 },{
  id:"NEXT_CHAPTER",journalist:"Dana Cross · Behind the Curtain",
  question:retained?.fallout?.title?
   `${retained.fallout.title.winnerName} retained the ${retained.fallout.title.name} at ${event}. What should fans expect from the title picture next?`:
   `Now that ${event} is in the books, what should the fans expect next?`,
  answers:[
   "The next chapter starts as soon as we walk through the curtain.",
   "Nothing is being announced tonight. We're keeping our plans close.",
   "Expect the unexpected. That's what a wrestling promotion should deliver."
  ]
 }];
}

/** Only the next regular show can benefit from a timely reply. Two or more
 * positive choices still share the same weekly demand ceiling as media plays. */
export function pressDemandReaction(show:CompletedShowView,id:ScrumQuestionId,index:number):number{
 const main=show.entries.filter(e=>e.type==="MATCH").at(-1);
 if(id==="MAIN_EVENT"){
  const contentious=Boolean(main&&(["FOREIGN_OBJECT","DISQUALIFICATION","COUNT_OUT"].includes(main.outcome)||
   main.matchContext?.winnerNames.length===0));
  return index===0?(contentious?0:1):index===2?-1:0;
 }
 if(id==="BIG_PICTURE")return index===0?1:index===2?-1:0;
 return index===1?1:0;
}

export type PressChoice={text:string;effect:"PROMOTE"|"PRAISE"|"COMMENT";people?:string[]};
/** One public promotional hook or credit for one certified side. Players
 * can still comment on the performance without committing to a future card. */
export function pressChoices(show:CompletedShowView,id:ScrumQuestionId):PressChoice[]{
 const matches=show.entries.filter(e=>e.type==="MATCH");
 const main=matches.at(-1);
 const other=matches.find(m=>m!==main&&m.fallout?.title?.changed)??matches.find(m=>m!==main);
 const retained=matches.find(m=>m!==main&&m!==other&&m.fallout?.title?.priorHolderName&&
  !m.fallout.title.changed&&m.fallout.title.winnerName===m.fallout.title.priorHolderName);
 const subject=id==="MAIN_EVENT"?main:id==="BIG_PICTURE"?other??main:retained??other??main;
 const context=subject?.matchContext;
 const sides=context?matchSideBillings(context):[];
 const wanted=matchWinnerBilling(context);
 const winner=context?.sides.findIndex(side=>side.length===context.winnerNames.length&&
  side.every((name,i)=>name===context.winnerNames[i]))??-1;
 const praise=(side:number):PressChoice|undefined=>{
  const cast=context?.sideParticipants?.[side];
  const name=sides[side];
  if(!cast?.length||!name)return undefined;
  return {text:"Give "+name+" the credit. They earned their share of the spotlight.",
   effect:"PRAISE",people:cast.map(person=>person.personId)};
 };
 const promote:PressChoice={effect:"PROMOTE",text:id==="MAIN_EVENT"&&main?
  "The finish gave people something to talk about. Follow the fallout on our next broadcast.":
  id==="BIG_PICTURE"?"If tonight caught your eye, come see what this roster can do on our next regular show.":
  "Keep an eye on the next show. There's more to see from this division."};
 const lead=winner<0?0:winner;
 const choices=[promote,...[praise(lead),praise(lead===0?1:0)].filter((choice):choice is PressChoice=>!!choice)];
 if(choices.length<3)choices.push({effect:"COMMENT",text:wanted&&id==="MAIN_EVENT"?
  "The decision stands. We'll let the result speak for itself.":
  "Tonight belongs to the wrestlers who made it happen. No announcements at this table."});
 return choices;
}

export type TerraPressQuestionTails=Partial<Record<ScrumQuestionId,string>>;
/** Terra writes only the question ending; PPW owns the factual lead and
 * the existing three answers. A rejected ending leaves the canonical
 * question intact. No new result, promise or participant can be asserted. */
export function readTerraPressQuestionTails(input:unknown):TerraPressQuestionTails{
 const value=input&&typeof input==="object"&&!Array.isArray(input)?input as Record<string,unknown>:{};
 const themes:Record<ScrumQuestionId,RegExp>={
  MAIN_EVENT:/\b(?:finish|result|main event|championship|match|title|ending)\b/i,
  BIG_PICTURE:/\b(?:event|night|audience|show|performance|card|fans)\b/i,
  NEXT_CHAPTER:/\b(?:next|future|follow|direction|title picture|moving forward)\b/i
 };
 const safe:TerraPressQuestionTails={};
 for(const id of ["MAIN_EVENT","BIG_PICTURE","NEXT_CHAPTER"] as const){
  const raw=value[id];if(typeof raw!=="string")continue;
  const t=raw.trim();
  if(t.length<18||t.length>155||! /^(?:How|What|Why|Do|Does|Where|Would|Is|Can|Should|Will)\b/.test(t)||
   !/^[^.!?]+\?$/.test(t)||/[\u0000-\u001f<>0-9“”"@]/.test(t)||
   /\b(?:won|lost|defeated|retained|signed|released|injured|injury|medical|arrested|backstage|sources?|rumou?r|confirmed|announced|booked|guarantee|promise|simulation|game|player|contract|fired|leak|already|yesterday|told|said)\b/i.test(t)||
   /\b[A-Z][a-z]+\b/.test(t.slice(1))||!themes[id].test(t))continue;
  safe[id]=t;
 }
 return safe;
}
export function applyTerraPressQuestions(show:CompletedShowView,candidate:unknown):ScrumQuestion[]{
 const safe=readTerraPressQuestionTails(candidate);
 return premiumScrumQuestions(show).map(q=>{
  const tail=safe[q.id];if(!tail)return q;
  // Keep every certified contextual sentence, including who took a title
  // and the exact event. Where the fallback is a single question, anchor
  // the AI ending explicitly to this completed show.
  const stem=q.question.match(/^(.*[.!])\s+[^.!?]+\?$/)?.[1];
  const event=show.showName||"the premium event";
  return {...q,question:stem?stem+" "+tail:"After "+event+", "+tail[0]!.toLowerCase()+tail.slice(1)};
 });
}
