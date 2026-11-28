/** A small, deterministic adjustment to the existing crowd score. The inputs
 * are the locked card, current market and bounded certified programme form. */
export const AUDIENCE_TASTES=["TECHNIQUE","SPECTACLE","STORIES","STARS"] as const;
export const AUDIENCE_REASONS=["STYLE_FIT","STAKE","FAMILIAR","ESCALATION","UNDERDOG",
 "HEEL_HEAT","PACED_CARD","TIRED_CROWD","PAYOFF","FLAT_PAYOFF"] as const;
export type AudienceTaste=typeof AUDIENCE_TASTES[number];
export type AudienceReason=typeof AUDIENCE_REASONS[number];
export interface AudienceResponse{
 taste:AudienceTaste;reason:AudienceReason;investment:number;
 supportedUnderdogIds?:string[];
}
export interface AudienceProfile{
 interest:number;loyalty:number;home:boolean;
 risk:number;workrate:number;stars:number;
}
export interface AudienceTalent{
 id:string;popularity:number;recognition:number;stage:string|null;alignment:string|null;
}
export interface CrowdBeat{
 crowd:number;position:number;kind:"MATCH"|"SEGMENT";
 technical:number;spectacle:number;story:number;strength:number;
 title?:boolean;mainEvent?:boolean;tag?:boolean;women?:boolean;
 heat?:number;repetition?:number;progressed?:boolean;finale?:boolean;
 dirty?:boolean;winnerIds?:readonly string[];talent?:readonly AudienceTalent[];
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
 const taste=AUDIENCE_TASTES.reduce((best,item)=>tastes[item]>tastes[best]?item:best);
 const ordered=[...beats].sort((a,b)=>a.position-b.position);
 let intensity=0,previous:number|null=null;
 return ordered.map((beat,index)=>{
  const talents=beat.talent??[];
  const featured=talents.reduce((max,p)=>Math.max(max,(p.popularity+p.recognition)/2),beat.strength);
  const affinity:Record<AudienceTaste,number>={TECHNIQUE:beat.technical,
   SPECTACLE:beat.spectacle,STORIES:beat.story,STARS:featured};
  const fit=clamp((affinity[taste]-50)*(.065+Math.max(0,tastes[taste])*.001),-4,5);
  const stakes=(beat.title?2.5:0)+(beat.tag&&taste==="TECHNIQUE"?1:0)+
   (beat.women&&taste==="SPECTACLE"&&beat.spectacle>=62?1:0)+
   (talents.some(p=>p.stage==="SPECIAL_ATTRACTION")&&taste==="STARS"?1.8:0);
  const memory=clamp(((beat.heat??50)-50)*.12,-3,4.5);
  const repetition=clamp((beat.repetition??0)*.09,0,6);
  const progression=beat.progressed||beat.finale?Math.min(repetition,3)+1.5:0;
  const winners=talents.filter(p=>beat.winnerIds?.includes(p.id));
  const strongestWinner=winners.reduce((max,p)=>Math.max(max,p.popularity),0);
  const supported=beat.kind==="MATCH"&&beat.crowd>=54&&
   (beat.story>=63||beat.title||beat.progressed)?talents.filter(p=>
    !beat.winnerIds?.includes(p.id)&&p.alignment==="FACE"&&strongestWinner-p.popularity>=18):[];
  const underdog=supported.length?(taste==="STORIES"?4:2.5):0;
  const heat=beat.dirty&&winners.some(p=>p.alignment==="HEEL")&&
   (beat.heat!==undefined||beat.story>=60)?(taste==="STORIES"?5:3):0;
  const contrast=previous!==null&&Math.abs(previous-beat.spectacle)>=28?1.8:0;
  const fatigue=intensity>=2&&beat.spectacle>=67?Math.min(4,(intensity-1)*1.5):0;
  const pacing=contrast-fatigue+(index===0&&beat.crowd>=62?1:0);
  intensity=beat.spectacle>=67?intensity+1:0;
  previous=beat.spectacle;
  const expectation=beat.mainEvent||beat.finale?clamp(memory+stakes+4,2,10):0;
  const investment=round(clamp(beat.crowd*.51+beat.story*.32+memory+stakes+progression+heat+underdog-repetition,0,100));
  const crowd=round(clamp(beat.crowd+clamp(fit+stakes+memory+progression-repetition+
   (heat+underdog)*.55+pacing-(beat.mainEvent&&beat.crowd<54?expectation*.36:0),-10,12),0,100));
  const reason:AudienceReason=beat.finale?(crowd>=Math.max(66,61+expectation)?"PAYOFF":"FLAT_PAYOFF"):
   heat?"HEEL_HEAT":underdog?"UNDERDOG":fatigue>=3?"TIRED_CROWD":
   progression&&beat.repetition?"ESCALATION":repetition>2.5?"FAMILIAR":
   stakes>=2.5?"STAKE":contrast?"PACED_CARD":"STYLE_FIT";
  return {position:beat.position,crowd,response:{taste,reason,investment,
   ...(supported.length?{supportedUnderdogIds:supported.map(p=>p.id)}:{})} satisfies AudienceResponse};
 });
}

export function audienceResponseNote(reaction:AudienceResponse):string{
 switch(reaction.reason){
  case "FLAT_PAYOFF":return "The closing chapter fell short of the build. Give the next story a clear turning point before asking for another payoff.";
  case "PAYOFF":return "The closing chapter rewarded the audience for following the story.";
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
