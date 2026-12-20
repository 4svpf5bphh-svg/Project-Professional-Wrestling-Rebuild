/** Show-to-next-show leads drawn from the private completed-show receipt.
 * Historical events can link to current workspaces for a fresh decision.
 */
import {certifiedPayoffLine} from "./verified-programme-broadcast.js";
import {postShowStaffObservations} from "./post-show-staff-observations.js";
import type {CompletedShowView} from "../db/show-results-view.js";

export type NextStepDestination="home"|"roster"|"championships"|"programmes"|"planner"|"staff"|"finances"|"commercials";
export interface PostShowHighlight{
 headline:string;detail:string;
}
export interface PostShowNextStep{
 key:"medical"|"title"|"cooling"|"hot"|"programme"|"production"|"alignment"|"chemistry"|"contracts"|"manager";
 eyebrow:string;headline:string;detail:string;
 destination:NextStepDestination;action:string;
 /** Which completed match supports this suggestion; never a current booking ID. */
 evidenceSlotId?:string;
 personId?:string; // certified participant identity, not a name guess
 programmeId?:string;
 championshipId?:string;
}
export interface PostShowHandoff{
 actions:PostShowNextStep[];standout:string|null;highlights:PostShowHighlight[];
}
/** At most three actual certified concerns. PPW's existing Planner is always
 * in navigation: don't instruct the player to book their next show. */
export function postShowHandoff(show:CompletedShowView):PostShowHandoff{
 const entries=show.entries;
 const priorities:PostShowNextStep[]=[];
 const highlights:PostShowHighlight[]=[];
 const syble=show.assistantCharacter==="SYBLE";
 // Brick and Syble speak in their own voice, and vary week to week so the
 // same advice never reads as a repeated system notice.
 const say=(salt:string,brick:readonly string[],sybleLines:readonly string[])=>{
  const lines=syble?sybleLines:brick;
  let hash=2166136261;
  for(const c of show.showId+":"+salt){hash^=c.charCodeAt(0);hash=Math.imul(hash,16777619);}
  return lines[(hash>>>0)%lines.length]!;
 };
 const recordedPerson=(entry:CompletedShowView["entries"][number]|undefined,
  name:string):string|undefined=>{
  const members=entry?.matchContext?.sideParticipants?.flat().filter(x=>x.name===name)??[];
  return members.length===1?members[0]?.personId:undefined;
 };
 const medical=entries.flatMap(e=>e.fallout?.injuries??[]);
 if(medical.length){
  const names=[...new Set(medical.map(p=>p.personName))].slice(0,3);
  const hurt=names.join(", ")+(medical.length>3?" and others":"");
  priorities.push({key:"medical",eyebrow:"MEDICAL",
   headline:hurt+" got hurt",
   detail:say("medical",[
    hurt+" came back through the curtain hurt. Get the doctor's word on their current status before you book them again, boss.",
    "The trainers are looking at "+hurt+" now. Check their current status before you put them back on a card.",
    "Don't guess with "+hurt+", boss. Check their current status with the doctor first.",
   ],[
    hurt+" took a knock out there, darling. Check their current status before you plan another appearance.",
    "Our doctor has "+hurt+" on the table. Let's see their current status before we promise anyone a rematch.",
    "Be kind to "+hurt+" this week, darling. Check their current status before they're back on the poster.",
   ]),
   destination:"roster",action:"Check roster",
   evidenceSlotId:entries.find(e=>e.fallout?.injuries?.length)?.slotId,
   ...(medical.length===1?{
    personId:recordedPerson(entries.find(e=>e.fallout?.injuries?.some(i=>
     i.personName===medical[0]!.personName)),medical[0]!.personName)
   }:{})});
 }
 const titleEntry=entries.find(e=>e.fallout?.title?.changed);
 const title=titleEntry?.fallout?.title;
 if(title?.changed)priorities.push({key:"title",eyebrow:"TITLE HISTORY",
  headline:"New champion: "+title.winnerName,
  detail:say("title",[
   title.winnerName+" walked out with the "+title.name+(title.priorHolderName?" and "+title.priorHolderName+" will want it back":"")+". Line up the first defence before somebody else does, boss.",
   "The "+title.name+" has a new name on it. Think about who "+title.winnerName+" fights first; a first defence makes or breaks a reign.",
   title.winnerName+" is champion. Give them a challenger the crowd believes in, boss, and the belt means more next week.",
  ],[
   title.winnerName+" has the "+title.name+(title.priorHolderName?", and "+title.priorHolderName+" is not going to take that quietly":"")+". Choose the first challenger with care, darling.",
   "A new champion, darling. "+title.winnerName+"'s first defence will tell the audience what this reign is about.",
   "The "+title.name+" photographs beautifully on "+title.winnerName+". Now give them someone worth beating.",
  ]),
  destination:"championships",action:"View championships",
  evidenceSlotId:titleEntry?.slotId,
  personId:recordedPerson(titleEntry,title.winnerName),
  championshipId:title.championshipId});
 const cheers=entries.flatMap(entry=>(entry.audienceReaction?.performers??[]).flatMap(reaction=>{
  const identity=entry.performerIdentities?.find(p=>p.personId===reaction.personId);
  return reaction.kind==="HEEL_CHEERS"&&identity?[{entry,identity}]:[];
 }));
 const response=cheers[0];
 if(response){
  const {entry,identity}=response;
  const again=cheers.filter(x=>x.identity.personId===identity.personId).length>1;
  priorities.push({key:"alignment",eyebrow:"CROWD REACTION",headline:"They cheered "+identity.ringName,
   detail:(again?"The crowd backed this heel more than once on the show. ":"The crowd backed the heel here. ")+
    (syble?"You can keep the edge and play to those cheers, or test a slow turn if they keep coming back.":
     "You can work those cheers and stay heel. If they keep coming, give a face turn time to earn its pop."),
   destination:"roster",action:"Review character",personId:identity.personId,evidenceSlotId:entry.slotId});
 }
 const exactProgramme=(entry:CompletedShowView["entries"][number])=>
  entry.programmeChapters?.length===1?entry.programmeChapters[0]?.programmeId:undefined;
 const cool=entries.find(e=>e.type==="MATCH"&&
  ["COOL_PROGRAMME","PROGRAMME_REPETITION"].includes(e.fallout?.programmeSignal??""));
 if(cool)priorities.push({key:"cooling",eyebrow:"CREATIVE DIRECTION",
  headline:"A rivalry needs a fresh chapter",
  detail:cool.fallout?.programmeSignal==="PROGRAMME_REPETITION"?say("repeat",[
    "The crowd has seen "+cool.headline+" before, boss. Try a different angle or a new opponent before you run that rivalry again.",
    cool.headline+" felt like a rerun. Freshen the rivalry with a new angle or new opposition.",
   ],[
    "They've seen "+cool.headline+" already, darling. A new angle or a fresh face would wake that rivalry up.",
    "Familiar isn't the same as heated. Give "+cool.headline+" something new before booking it again.",
   ]):say("cool",[
    "The crowd went quiet on "+cool.headline+". Decide whether that rivalry needs a new direction, boss.",
    cool.headline+" didn't land like it used to. The rivalry needs a new direction or an ending.",
   ],[
    "The room cooled on "+cool.headline+", darling. Either give the rivalry a new direction or let it rest.",
    "That rivalry lost a little heat tonight. "+cool.headline+" needs a new direction.",
   ]),
  destination:"programmes",action:"Review rivalries",evidenceSlotId:cool.slotId,
  programmeId:exactProgramme(cool)});
 const hot=entries.find(e=>e.type==="MATCH"&&
  e.fallout?.programmeSignal==="HOT_PROGRAMME");
 if(hot&&!cool)priorities.push({key:"hot",eyebrow:"CREATIVE OPPORTUNITY",
  headline:"A rivalry caught fire",
  detail:say("hot",[
   "That place came alive for "+hot.headline+". Don't waste it, boss. Give the next chapter a purpose.",
   hot.headline+" has the crowd hooked. Strike while it's hot and give the next chapter a purpose.",
   "Listen to that building. "+hot.headline+" is working, so give the next chapter a purpose.",
  ],[
   "They adored "+hot.headline+", darling. Give the next chapter a purpose and they'll follow it anywhere.",
   hot.headline+" set the room alight. Give the next chapter a purpose, not just a rematch.",
   "That's a rivalry with real heat, darling. "+hot.headline+" deserves a next chapter with a purpose.",
  ]),
  destination:"programmes",action:"Develop rivalry",evidenceSlotId:hot.slotId,
  programmeId:exactProgramme(hot)});
 const delivered=entries.flatMap(e=>(e.programmeChapters??[]).flatMap(chapter=>{
  const copy=certifiedPayoffLine(chapter);
  return copy?[{headline:"The payoff landed",detail:copy}]:[];
 }));
 highlights.push(...delivered.slice(0,1));
 if(!hot&&!cool&&!delivered.length){
  const entry=entries.find(e=>e.programmeChapters?.length===1);
  const chapter=entry?.programmeChapters?.[0];
  if(entry&&chapter)priorities.push({key:"programme",eyebrow:"PROGRAMME CHAPTER",
   headline:[chapter.sideA,chapter.sideB].filter(Boolean).join(" / "),
   detail:say("chapter",[
    "Another chapter is in the books with "+(entry.type==="MATCH"?"a match":"an angle")+". Decide where the rivalry goes next, boss.",
    "The rivalry moved on tonight. Pick the next chapter while it's fresh.",
   ],[
    "Another chapter told, darling. Decide what the rivalry needs next.",
    "Tonight's "+(entry.type==="MATCH"?"match":"angle")+" moved the rivalry along. Choose the next chapter while it's fresh.",
   ]),
   destination:"programmes",action:"Open rivalry",evidenceSlotId:entry.slotId,
   programmeId:chapter.programmeId});
 }
 const strong=entries.filter(e=>e.type==="MATCH"&&
  typeof e.fallout?.ratingStars==="number"&&
  Number.isFinite(e.fallout.ratingStars)).sort((a,b)=>
   (b.fallout?.ratingStars??0)-(a.fallout?.ratingStars??0)||
   b.crowdResponse-a.crowdResponse)[0];
 const standout=strong&&strong.fallout!.ratingStars!>=4?
  say("standout",[
   strong.headline+" was the match of the night. Follow it with something new rather than running it straight back, boss.",
   "People will talk about "+strong.headline+" all week. Build on it; don't just repeat it.",
  ],[
   strong.headline+" stole the show, darling. Follow it with a new chapter rather than an instant rematch.",
   "That was the one they'll remember: "+strong.headline+". Build on it; don't repeat it straight away.",
  ]):
  null;
 const departures=show.instructedExpiries??[];
 if(departures.length)priorities.push({key:"contracts",eyebrow:"CONTRACTS",headline:"Terms ended as instructed",
  detail:departures.slice(0,3).map(x=>x.name).join(", ")+(departures.length>3?" and others":"")+
   (departures.length===1?" has reached the end of the signed term.":" have reached the end of their signed terms."),
  destination:"roster",action:"Review roster",...(departures.length===1?{personId:departures[0]!.personId}:{})});
 const notes=postShowStaffObservations(show);
 const chemistry=notes.find(n=>n.key==="chemistry");
 if(chemistry)priorities.push({key:"chemistry",eyebrow:"MATCH CHEMISTRY",headline:chemistry.headline,
  detail:chemistry.note,destination:"planner",action:"Review the next card",evidenceSlotId:chemistry.slotId});
 const manager=entries.flatMap(entry=>{
  const support=entry.managerSupport;
  if(!support||Math.abs(support.impact)<.5)return [];
  const guide=entry.performerIdentities?.find(p=>p.personId===support.managerId);
  const client=entry.performerIdentities?.find(p=>p.personId===support.clientId);
  return guide&&client?[{entry,guide,client,impact:support.impact}]:[];
 }).sort((a,b)=>Math.abs(b.impact)-Math.abs(a.impact))[0];
 if(manager){
  const {guide,client,impact,entry}=manager;
  const people=guide.ringName+" and "+client.ringName;
  if(impact>0)highlights.push({headline:"The manager helped the segment",
   detail:guide.ringName+" in the corner made "+client.ringName+" mean more to that crowd."});
  else priorities.push({key:"manager",eyebrow:"ON-SCREEN MANAGERS",headline:"The pairing lost the crowd",
   detail:"The crowd didn't buy "+people+" together. Give them a clearer role together or try the client solo.",
   destination:"roster",action:"Review the pairing",personId:client.personId,evidenceSlotId:entry.slotId});
 }
 const runtime=notes.find(n=>n.key==="overrun");
 const timing=show.economics?.programmeDelivery;
 if(runtime||timing?.status==="SHORT"||timing?.status==="OVERRUN")
  priorities.push({key:"production",eyebrow:"RUNNING TIME",headline:"Review next week's running order",
   detail:runtime?.note??"The programme ran "+timing!.deliveredMinutes+" minutes against a "+
    timing!.targetMinutes+"-minute target. Adjust the next rundown to fit the slot.",
   destination:"planner",action:"Review the next card",evidenceSlotId:runtime?.slotId});
 for(const earlier of show.careerBreakthroughs??[])highlights.push({headline:earlier.name+" earned a bigger look",
  detail:say("breakthrough:"+earlier.name,[
   "The crowd has been warming to "+earlier.name+" for weeks. Give them a rivalry with a clear next step, boss.",
   earlier.name+" keeps getting louder reactions. Time for a rivalry that goes somewhere.",
  ],[
   "They're falling for "+earlier.name+", darling. A rivalry with a clear next step would make it official.",
   earlier.name+" has been building quietly for weeks. Give them a rivalry worth the attention.",
  ])});
 if(standout)highlights.push({headline:"The match to build from",detail:standout});
 return {actions:priorities.slice(0,highlights.length?3:4),standout,highlights:highlights.slice(0,4)};
}
