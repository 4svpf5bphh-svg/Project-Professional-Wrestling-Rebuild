export const careerApproaches = {
 MENTORSHIP: {
  title:"Learn from a veteran",
  opportunity:"Book them together or opposite each other. A strong bout and an established working relationship can help the younger wrestler learn match craft."
 },
 TELEVISION: {
  title:"Build a television presence",
  opportunity:"Use a televised match, promo or interview that gives the wrestler a clear role. Watch whether the crowd responds across several broadcasts."
 },
 PROVING_GROUND: {
  title:"Test them against established talent",
  opportunity:"Book a singles match against a seasoned wrestler. A close, well-received loss can move this project forward."
 },
 CHARACTER: {
  title:"Find a character that connects",
  opportunity:"Give the wrestler the microphone or a featured role in an angle. Test what connects after an agreed change and give the crowd time to respond."
 }
} as const;
export type CareerApproach = keyof typeof careerApproaches;
export const isCareerApproach = (value:unknown):value is CareerApproach =>
 typeof value==="string" && Object.hasOwn(careerApproaches,value);

export interface CareerObservation {
 weekIndex:number;
 showId:string;
 showName:string;
 slotId:string;
 kind:"MATCH"|"ANGLE";
 crowd:number;
 stars:number|null;
 result:"WIN"|"LOSS"|null;
 response:"CONNECTED"|"MIXED"|"COOL";
 matchCraftLesson:boolean;
 development?:Exclude<CareerApproach,"MENTORSHIP">;
}
export const careerDevelopmentLabel={
 TELEVISION:"Wider recognition",PROVING_GROUND:"In-ring lesson",CHARACTER:"Stronger presentation"
} as const;

export function earnedCareerDevelopment(approach:CareerApproach,observation:CareerObservation,execution:number|null){
 if(approach==="MENTORSHIP")return observation.matchCraftLesson?approach:null;
 if(approach==="PROVING_GROUND")return observation.result==="LOSS"&&observation.crowd>=60&&
  (observation.stars??0)>=2.75&&(execution??0)>=64?approach:null;
 if(observation.response!=="CONNECTED")return null;
 return approach==="CHARACTER"&&observation.kind!=="ANGLE"?null:approach;
}
export interface CareerProject {
 approach:CareerApproach;
 paused:boolean;
 startedWeekIndex:number;
 mentorId:string|null;
 mentorName:string|null;
 observations:CareerObservation[];
}
export const careerReviewWeeks=8;
export function careerProjectReview(project:CareerProject,currentWeek:number){
 const weeks=project.observations.filter(o=>o.weekIndex>=currentWeek-careerReviewWeeks);
 const connected=weeks.filter(o=>o.response==="CONNECTED").length;
 const latest=weeks.at(-1);
 const state=project.paused?"Paused":connected>=3?"Finding an audience":
  latest?.response==="COOL"?"The crowd cooled":
  currentWeek-(latest?.weekIndex??project.startedWeekIndex)>=3?"Waiting for a better opening":
  latest?"Building experience":"Awaiting the first opportunity";
 return {weeks,connected,latest,state};
}

export function developmentRead(input:{
 ring:number|null;craft:number|null;presentation:number|null;aptitude:number|null;
 popularity:number|null;recognition?:number|null;
}){
 const ability=[{label:"In-ring ability",value:input.ring,role:"competitive singles match"},
  {label:"Match craft",value:input.craft,role:"structured match with a veteran"},
  {label:"Presentation",value:input.presentation,role:"short TV interview"}]
  .filter((item):item is {label:string;value:number;role:string}=>typeof item.value==="number"&&Number.isFinite(item.value))
  .sort((a,b)=>b.value-a.value);
 const strength=ability[0],gap=ability.at(-1);
 return {
  strength:strength?strength.label+" is the strongest recorded skill.":"No skill assessment is on file.",
  risk:strength&&gap&&strength.value-gap.value>=12?
   "Work on "+gap.label.toLowerCase()+" before asking for a bigger spot.":null,
  firstOpportunity:strength?"Try a "+strength.role+".":null,
  potential:input.aptitude===null?null:input.aptitude>=72?
   "Shows a strong aptitude for learning through matches.":input.aptitude<45?
   "Allow time for match experience to translate into new skills.":"Regular match experience should reveal where they can improve.",
  reach:input.popularity!==null&&input.popularity<40?
   "Introduce them to the audience before building a card around them.":
   input.recognition!=null&&input.recognition>=65?"Already familiar to a broad audience.":null
 };
}
