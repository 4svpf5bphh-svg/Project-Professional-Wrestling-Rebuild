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
 const recordedPerson=(entry:CompletedShowView["entries"][number]|undefined,
  name:string):string|undefined=>{
  const members=entry?.matchContext?.sideParticipants?.flat().filter(x=>x.name===name)??[];
  return members.length===1?members[0]?.personId:undefined;
 };
 const medical=entries.flatMap(e=>e.fallout?.injuries??[]);
 if(medical.length){
  const names=[...new Set(medical.map(p=>p.personName))].slice(0,3);
  priorities.push({key:"medical",eyebrow:"MEDICAL RECORD",
   headline:"Check today's availability",
   detail:"This show recorded "+names.join(", ")+
    (medical.length>3?" and others":"")+
    " as injured. Review their current status before planning another appearance.",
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
  headline:"A new champion was crowned",
  detail:title.winnerName+" won "+title.name+(title.priorHolderName?" from "+title.priorHolderName:"")+
   ". Review who holds it now before planning a defence.",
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
  detail:cool.fallout?.programmeSignal==="PROGRAMME_REPETITION"?
   "The verified result flagged repetition in "+cool.headline+
   ". Consider a different angle or opposition before booking that story again.":
   cool.headline+" produced a cooling rivalry signal. Decide whether the programme needs a new direction.",
  destination:"programmes",action:"Review programmes",evidenceSlotId:cool.slotId,
  programmeId:exactProgramme(cool)});
 const hot=entries.find(e=>e.type==="MATCH"&&
  e.fallout?.programmeSignal==="HOT_PROGRAMME");
 if(hot&&!cool)priorities.push({key:"hot",eyebrow:"CREATIVE OPPORTUNITY",
  headline:"A rivalry caught fire",
  detail:hot.headline+" had a verified hot-programme signal. If you continue it, give the next chapter a purpose.",
  destination:"programmes",action:"Develop programme",evidenceSlotId:hot.slotId,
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
   detail:"The programme recorded "+(entry.type==="MATCH"?"a match":"an angle")+
    " on this show. Open its file to choose the next chapter.",
   destination:"programmes",action:"Open programme",evidenceSlotId:entry.slotId,
   programmeId:chapter.programmeId});
 }
 const strong=entries.filter(e=>e.type==="MATCH"&&
  typeof e.fallout?.ratingStars==="number"&&
  Number.isFinite(e.fallout.ratingStars)).sort((a,b)=>
   (b.fallout?.ratingStars??0)-(a.fallout?.ratingStars??0)||
   b.crowdResponse-a.crowdResponse)[0];
 const standout=strong&&strong.fallout!.ratingStars!>=4?
  strong.headline+" earned "+strong.fallout!.ratingStars!.toFixed(2)+
  " verified stars. Consider how to follow that performance, rather than repeating the same match immediately.":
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
  const points=Math.abs(impact).toFixed(1)+" points of crowd response";
  if(impact>0)highlights.push({headline:"The manager helped the segment",
   detail:guide.ringName+" added "+points+" alongside "+client.ringName+"."});
  else priorities.push({key:"manager",eyebrow:"ON-SCREEN MANAGERS",headline:"The pairing lost the crowd",
   detail:people+" cost the segment "+points+". Give them a clearer role together or try the client solo.",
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
  detail:"The crowd has responded over several weeks. Give that momentum a programme with a clear next step."});
 if(standout)highlights.push({headline:"The match to build from",detail:standout});
 return {actions:priorities.slice(0,highlights.length?3:4),standout,highlights:highlights.slice(0,4)};
}
