export type WrestlerPersonality="LEADER"|"POLITICIAN"|"LOYALIST"|"VOLATILE"|"CRAFT_PURIST";

function identityHash(personId:string){
 let value=2166136261;
 for(const char of personId)value=Math.imul(value^char.charCodeAt(0),16777619);
 return value>>>0;
}

const personalities=["LEADER","POLITICIAN","LOYALIST","VOLATILE","CRAFT_PURIST"] as const;
export function wrestlerPersonality(personId:string):WrestlerPersonality{
 return personalities[identityHash(personId)%personalities.length]!;
}

export const wrestlerTraitLabels={
 COMPANY_SOLDIER:"Company Soldier",WORKHORSE:"Workhorse",POLITICIAN:"Politician",
 HOTHEAD:"Hothead",MENTOR:"Mentor",SPOTLIGHT_HUNGRY:"Spotlight Hungry",
 LOYALIST:"Loyalist",MERCENARY:"Mercenary",
} as const;
export type WrestlerTrait=keyof typeof wrestlerTraitLabels;
const traitCombinations={
 LEADER:["COMPANY_SOLDIER",["MENTOR","LOYALIST","WORKHORSE"]],
 POLITICIAN:["POLITICIAN",["SPOTLIGHT_HUNGRY","LOYALIST","MERCENARY"]],
 LOYALIST:["LOYALIST",["COMPANY_SOLDIER","WORKHORSE","MENTOR"]],
 VOLATILE:["HOTHEAD",["SPOTLIGHT_HUNGRY","MERCENARY","WORKHORSE"]],
 CRAFT_PURIST:["WORKHORSE",["MENTOR","SPOTLIGHT_HUNGRY","MERCENARY"]],
} as const satisfies Record<WrestlerPersonality,readonly [WrestlerTrait,readonly WrestlerTrait[]]>;

export function wrestlerTraits(personId:string):readonly [WrestlerTrait,WrestlerTrait]{
 const [primary,secondary]=traitCombinations[wrestlerPersonality(personId)];
 return [primary,secondary[(identityHash(personId)>>>12)%secondary.length]!];
}

export function personalityMoraleReaction(traits:readonly WrestlerTrait[],
 evidence:{booked:boolean;omitted:boolean;featured:boolean;mentoring:boolean;ambition?:CareerAmbition|null}){
 const {booked,omitted,featured,mentoring,ambition}=evidence;
 const reacted=(booked&&traits.includes("COMPANY_SOLDIER")?.2:0)+
  (omitted&&traits.includes("HOTHEAD")?-.2:0)+
  (omitted&&traits.includes("POLITICIAN")?-.3:0)+
  (featured&&(traits.includes("SPOTLIGHT_HUNGRY")||ambition==="HEADLINE")?.2:0)+
  (mentoring&&(traits.includes("MENTOR")||ambition==="MENTORSHIP")?.2:0);
 return Math.max(-.3,Math.min(.3,reacted));
}

export type CareerAmbition="CHAMPIONSHIP"|"HEADLINE"|"INTERNATIONAL"|"MENTORSHIP"|"STABILITY";
export const careerAmbitionNotes:Record<CareerAmbition,{label:string;detail:string}>={
 CHAMPIONSHIP:{label:"Championship opportunity",detail:"A credible title programme can give this run a purpose."},
 HEADLINE:{label:"Headline major shows",detail:"Featured matches and a leading role in negotiations carry extra weight."},
 INTERNATIONAL:{label:"Build an international profile",detail:"Reach and the freedom to take other dates matter when weighing offers."},
 MENTORSHIP:{label:"Mentor the next generation",detail:"A career project can pair this veteran with a prospect for certified match or coaching work."},
 STABILITY:{label:"Find a stable home",detail:"A longer agreement with reliable guaranteed pay carries extra weight."},
};

export function wrestlerCareerAmbition(traits:readonly WrestlerTrait[],career:{
 stage:string|null;recognition:number|null;fatigue:number|null;
}):CareerAmbition|null{
 if(!career.stage)return null;
 if(career.stage==="VETERAN"||career.stage==="SPECIAL_ATTRACTION")
  return traits.includes("MENTOR")||(traits.includes("WORKHORSE")&&!traits.includes("MERCENARY"))?"MENTORSHIP":"STABILITY";
 if((career.fatigue??0)>=75)return "STABILITY";
 if(career.stage==="PROSPECT")return traits.includes("LOYALIST")?"STABILITY":
  traits.includes("SPOTLIGHT_HUNGRY")?"HEADLINE":"INTERNATIONAL";
 if(career.stage!=="PRIME")return null;
 if(traits.includes("SPOTLIGHT_HUNGRY"))return "HEADLINE";
 return (career.recognition??0)>=55?"CHAMPIONSHIP":"INTERNATIONAL";
}

export function ambitionOfferAdjustment(ambition:CareerAmbition|null,terms:{
 role:number;reach:number;money:number;termWeeks:number;exclusive:boolean;guaranteed:boolean;
}){
 const {role,reach,money,termWeeks,exclusive,guaranteed}=terms;
 switch(ambition){
  case "CHAMPIONSHIP":return (role-55)*.017;
  case "HEADLINE":return (role-55)*.025;
  case "INTERNATIONAL":return (reach-50)*.013+(exclusive?-.35:.35);
  case "MENTORSHIP":return role>=45&&role<=76?.45:0;
  case "STABILITY":return guaranteed&&termWeeks>=13?.35+(money-35)*.013:-.35;
  case null:return 0;
 }
}

export function personalityContractAdjustment(
 personality:WrestlerPersonality,trust:number,hasHistory:boolean,role:number,control:number,
){
 switch(personality){
  case "LEADER":return hasHistory?(trust-50)*.04:0;
  case "POLITICIAN":return (role-45)*.035+control*.05;
  case "LOYALIST":return hasHistory?1.2+(trust-50)*.07:0;
  case "VOLATILE":return control*.08;
  case "CRAFT_PURIST":return control*.08+(trust-50)*.025;
 }
}
