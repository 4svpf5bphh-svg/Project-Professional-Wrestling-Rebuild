import type {HouseStyle,Philosophy} from "./promotion-house-style.js";
import type {ShowFlowReasonCode} from "../simulation/legacy/show-pacing.js";
import {PROGRAMME_HEAT_BANDS} from "./programme-signals.js";
/** A small, deterministic adjustment to the existing crowd score. The inputs
 * are the locked card, current market and bounded certified programme form. */
export const AUDIENCE_TASTES=["TECHNIQUE","SPECTACLE","STORIES","STARS"] as const;
export const AUDIENCE_REASONS=["STYLE_FIT","STAKE","FAMILIAR","ESCALATION","UNDERDOG",
 "HEEL_HEAT","PROGRAMME_PAYOFF","PACED_CARD","TIRED_CROWD","FLAT_MAIN_EVENT"] as const;
export type AudienceTaste=typeof AUDIENCE_TASTES[number];
export type AudienceReason=typeof AUDIENCE_REASONS[number];
export const PERFORMER_REACTIONS=["RALLY","HEEL_CHEERS","PUSHBACK","COOLING","CONNECTION"] as const;
export type PerformerReaction=typeof PERFORMER_REACTIONS[number];
export interface PerformerCrowdResponse{personId:string;kind:PerformerReaction}
export interface AudienceResponse{
 taste:AudienceTaste;reason:AudienceReason;investment:number;
 supportedUnderdogIds?:string[];
 performers?:PerformerCrowdResponse[];
}
export interface AudienceProfile{
 interest:number;loyalty:number;home:boolean;
 risk:number;workrate:number;stars:number;style?:HouseStyle;philosophy?:Philosophy|null;
 eraTaste?:Partial<Record<AudienceTaste,number>>;
}
export interface AudienceTalent{
 id:string;popularity:number;recognition:number;stage:string|null;alignment:string|null;
 currentOverness?:number|null;gimmickReception?:number|null;
 localFollowing?:number|null;
}
export interface CrowdBeat{
 crowd:number;position:number;kind:"MATCH"|"SEGMENT";
 technical:number;spectacle:number;story:number;strength:number;
 title?:boolean;titlePrestige?:number;payoff?:number;mainEvent?:boolean;tag?:boolean;women?:boolean;
 heat?:number;repetition?:number;progressed?:boolean;
 dirty?:boolean;winnerIds?:readonly string[];talent?:readonly AudienceTalent[];
 certifiedPacing?:boolean;certifiedFinish?:boolean;
 finishModifier?:number;
 intent?:string;execution?:number;
 pacingReason?:ShowFlowReasonCode|null;duration?:number;
}
const clamp=(n:number,lo:number,hi:number)=>Math.min(hi,Math.max(lo,n));
const round=(n:number)=>Math.round(n*10)/10;
export const audienceTasteLabel:Record<AudienceTaste,string>={
 TECHNIQUE:"technical wrestling",SPECTACLE:"spectacle",STORIES:"ongoing stories",STARS:"recognisable stars"};
export function reactToShowCard(profile:AudienceProfile,beats:readonly CrowdBeat[]){
 const tastes:Record<AudienceTaste,number>={
  TECHNIQUE:(profile.workrate-50)*.8+(profile.interest-50)*.35,
  SPECTACLE:(profile.risk-50)*.8+(50-profile.interest)*.18,
  STORIES:(profile.loyalty-50)*.55+(profile.home?6:0),
  STARS:(profile.stars-50)*.8+(profile.home?0:3),
 };
 // A balanced/unconfigured identity preserves the legacy local audience.
 // Distinctive mixes contribute continuously instead of switching one dominant taste.
 const marketTaste=AUDIENCE_TASTES.reduce((best,item)=>tastes[item]>tastes[best]?item:best);
 const style=profile.style;
 const shares:Record<AudienceTaste,number>=style?{
  TECHNIQUE:style.workrate/100,SPECTACLE:style.alternative/100,
  STORIES:style.traditional/100,STARS:style.entertainment/100,
 }:{TECHNIQUE:.25,SPECTACLE:.25,STORIES:.25,STARS:.25};
 const influence=style?Math.min(.65,AUDIENCE_TASTES.reduce((n,key)=>n+Math.abs(shares[key]-.25),0)*.65):0;
 const eraShare=Object.values(profile.eraTaste??{}).reduce((sum,share)=>sum+share,0);
 const weights=Object.fromEntries(AUDIENCE_TASTES.map(key=>[key,
  ((key===marketTaste?1-influence:0)+shares[key]*influence)*(1-eraShare)+(profile.eraTaste?.[key]??0)])) as Record<AudienceTaste,number>;
 const taste=AUDIENCE_TASTES.reduce((best,key)=>weights[key]>weights[best]?key:best,marketTaste);
 const ordered=[...beats].sort((a,b)=>a.position-b.position);
 const opener=ordered[0]?.crowd??50;
 let intensity=0,previous:CrowdBeat|null=null;
 return ordered.map((beat,index)=>{
  const performersOnScreen=beat.talent??[];
  const talents=beat.kind==="MATCH"?performersOnScreen:[];
  const featured=talents.reduce((max,p)=>Math.max(max,(p.popularity+p.recognition)/2),beat.strength);
  const localProspect=profile.home&&profile.loyalty>=60&&talents.some(p=>p.stage==="PROSPECT");
  const affinity:Record<AudienceTaste,number>={TECHNIQUE:beat.technical,
   SPECTACLE:beat.spectacle,STORIES:beat.story,STARS:featured};
  const fit=AUDIENCE_TASTES.reduce((sum,key)=>sum+weights[key]*
   clamp((affinity[key]-50)*(.065+Math.max(0,tastes[key])*.001),-4,5),0);
  const stakes=(beat.title?(beat.titlePrestige===undefined?2.5:.5+.035*beat.titlePrestige):0)+(localProspect?1.5:0)+(beat.tag?weights.TECHNIQUE:0)+
   (beat.women&&beat.spectacle>=62?weights.SPECTACLE:0)+
   (talents.some(p=>p.stage==="SPECIAL_ATTRACTION")?1.8*weights.STARS:0);
  const heatLevel=beat.heat??50;
  const memory=heatLevel>=PROGRAMME_HEAT_BANDS.mustSee?clamp((heatLevel-55)*.15,2.5,5.5):
   heatLevel>=PROGRAMME_HEAT_BANDS.hot?(heatLevel-50)*.13:
   heatLevel>=PROGRAMME_HEAT_BANDS.building?(heatLevel-50)*.07:clamp((heatLevel-50)*.12,-4,-1.2);
  const familiarity=clamp((beat.repetition??0)*.09,0,6);
  const repetition=beat.kind==="MATCH"?familiarity:0;
  const progression=beat.progressed?Math.min(repetition,3)+1.5:0;
  const winners=talents.filter(p=>beat.winnerIds?.includes(p.id));
  const strongestWinner=winners.reduce((max,p)=>Math.max(max,p.popularity),0);
  const supported=beat.kind==="MATCH"&&beat.crowd>=54&&
   (beat.story>=63||beat.title||beat.progressed)?talents.filter(p=>
    !beat.winnerIds?.includes(p.id)&&p.alignment==="FACE"&&strongestWinner-p.popularity>=18):[];
  const underdog=supported.length?(2.5+1.5*weights.STORIES):0;
  const heat=!beat.certifiedFinish&&beat.dirty&&winners.some(p=>p.alignment==="HEEL")&&
   (beat.heat!==undefined||beat.story>=60)?(3+2*weights.STORIES):0;
  const matchTransition=beat.certifiedPacing&&previous?.kind==="MATCH";
  const contrast=!matchTransition&&previous!==null&&Math.abs(previous.spectacle-beat.spectacle)>=28?1.8:0;
  const fatigue=!beat.certifiedPacing&&intensity>=2&&beat.spectacle>=67?Math.min(4,(intensity-1)*1.5):0;
  const lengthHold=beat.kind==="MATCH"&&(beat.duration??0)>25&&beat.crowd<60?
   Math.min(2,(beat.duration!-25)*.12):0;
  const opening=index===0?clamp((opener-62)*.065,-.8,1.8):
   index===1?clamp((opener-64)*.04,-.5,1):0;
  const pacing=contrast-fatigue+opening;
  intensity=beat.spectacle>=67?intensity+1:0;
  previous=beat;
  const flatMainEvent=beat.mainEvent&&beat.crowd<54;
  const expectation=flatMainEvent?clamp(memory+stakes+4,2,10):0;
  const connection=talents.length?talents.reduce((sum,p)=>sum+
   (p.currentOverness==null?0:clamp((p.currentOverness-p.popularity)*.045,-2,2))+
   (p.gimmickReception==null?0:clamp((p.gimmickReception-50)*.025,-1.25,1.25)*beat.story/100),0)/talents.length:0;
  const following=performersOnScreen.length?performersOnScreen.reduce((sum,p)=>sum+
   clamp((p.localFollowing??0)*.3,-1,1),0)/performersOnScreen.length:0;
  const philosophy=profile.philosophy;
  const identity=philosophy?clamp(
   (localProspect?philosophy.homegrown*.015:0)+(profile.home?philosophy.loyalty*.006:0)+
   (featured>=75?philosophy.stars*.008:0)+(beat.title?philosophy.prestige*.012:0)+
   (beat.technical>=65?philosophy.quality*.008:0),0,1.5):0;
  const investment=round(clamp(beat.crowd*.51+beat.story*.32+memory+stakes+progression+heat+underdog-repetition+connection+following+identity+(beat.payoff??0),0,100));
  const crowd=round(clamp(beat.crowd+clamp(fit+stakes+memory+progression-repetition+connection+following+identity+(beat.payoff??0)+
   (heat+underdog)*.55+pacing-lengthHold-expectation*.36,-10,12),0,100));
  const reason:AudienceReason=beat.payoff?"PROGRAMME_PAYOFF":heat||beat.dirty&&(beat.finishModifier??0)>0?"HEEL_HEAT":underdog?"UNDERDOG":
   fatigue>=3||beat.pacingReason==="HIGH_INTENSITY_STREAK"||lengthHold>=1.5?"TIRED_CROWD":
   flatMainEvent?"FLAT_MAIN_EVENT":
   progression&&beat.repetition?"ESCALATION":repetition>2.5?"FAMILIAR":
   beat.title?"STAKE":contrast||beat.pacingReason==="BREATHER"||beat.pacingReason==="PACE_CONTRAST"?
    "PACED_CARD":"STYLE_FIT";
  const performers=performersOnScreen.flatMap((person):PerformerCrowdResponse[]=>{
   const fresh=familiarity<=2.5||beat.progressed;
   const gotBehind=fresh&&supported.includes(person);
   const landed=crowd>=69&&investment>=54&&(beat.execution??0)>=68;
   const pushed=winners.includes(person)&&(beat.mainEvent||beat.title||beat.intent==="SHOWCASE");
   const established=(person.currentOverness??person.popularity)>=69;
   const kind=gotBehind?"RALLY":
    pushed&&beat.crowd<55&&investment<53&&!beat.dirty&&
     (person.localFollowing??0)<1?"PUSHBACK":
    !fresh&&established&&crowd<68&&investment<56?"COOLING":
    fresh&&landed&&person.alignment==="HEEL"&&!beat.dirty&&
     (person.gimmickReception??50)>=58?"HEEL_CHEERS":
    fresh&&landed&&crowd-person.popularity>=9?"CONNECTION":null;
   return kind?[{personId:person.id,kind}]:[];
  });
  return {position:beat.position,crowd,response:{taste,reason,investment,
   ...(supported.length?{supportedUnderdogIds:supported.map(p=>p.id)}:{}),
   ...(performers.length?{performers}:{})} satisfies AudienceResponse};
 });
}

export function performerCrowdNote(kind:PerformerReaction,performer?:string):string{
 switch(kind){
  case "RALLY":return "The crowd rallied behind "+(performer??"them")+" in defeat.";
  case "HEEL_CHEERS":return "The crowd cheered "+(performer??"the villain")+"'s performance.";
  case "PUSHBACK":return "The crowd pushed back against the spotlight"+(performer?" on "+performer:"")+".";
  case "COOLING":return (performer??"The familiar act")+" is losing the crowd.";
  case "CONNECTION":return (performer?performer+"'s":"Their")+" performance won over more of the room.";
 }
}

export function audienceResponseNote(reaction:AudienceResponse):string{
 switch(reaction.reason){
  case "PROGRAMME_PAYOFF":return "The earlier chapters gave this finish a payoff the crowd could follow.";
  case "FLAT_MAIN_EVENT":return "The main event left the crowd quiet. Give the next closer clearer stakes or bring a livelier pairing up the card.";
  case "HEEL_HEAT":return "The shortcut gave the crowd a reason to want the heel beaten next time.";
  case "UNDERDOG":return "The underdog earned more of the crowd in defeat. Give that support a reason to carry into the next appearance.";
  case "FAMILIAR":return "The crowd recognised the pairing. Change the stakes or move the issue forward before coming back to it.";
  case "ESCALATION":return "The crowd knew the pairing. This chapter gave them a fresh reason to watch it.";
  case "TIRED_CROWD":return "The hard-hitting stretches ran together. Give the next big match a quieter lead-in.";
  case "PACED_CARD":return "The change of pace gave this part of the card room to land.";
  case "STAKE":return "The championship gave the crowd a reason to care about the outcome.";
  case "STYLE_FIT":return "This crowd tends to respond to "+audienceTasteLabel[reaction.taste]+".";
 }
}
