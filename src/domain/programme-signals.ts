/** Original PPW programme-signals.ts, adapted to bounded completed show rows.
 * Ten-week heat, eight-week repeated-content pressure and six-week density.
 * No invented story consequences and no World JSON hydration.
 */
export interface ResolvedProgrammeActivity{
 programmeId:string;weekIndex:number;signature:string;impact:number;
}
export interface ProgrammeSignal{
 heat:number|null;repetition:number;recentActivityCount:number;
 latestActivityAgeWeeks:number|null;
}
export const PROGRAMME_HEAT_BANDS={
 building:40,hot:58,mustSee:72,payoffReady:53,
 // These gates control existing booking and scoring policies, separate from the public bands.
 reservePremiumBooking:70,protectMainEvent:85,personalMemory:55,
 debutDisruption:60,debutReignite:65,
} as const;
export const PROGRAMME_BUILD_WINDOW={weeks:8,distinctWeeks:2,distinctChapters:2,matchCrowd:58,segmentImpact:57} as const;
export const PROGRAMME_REPETITION_FATIGUE=35;
export const RIVALRY_LOAD_GUIDANCE_LIMIT=3;

export function crowdedRivalryCardPenalty(chapters:number):number{
 return Math.min(3,Math.max(0,chapters-3));
}

export function weeklyRivalryMorale(signal:ProgrammeSignal):number{
 if(signal.heat===null)return 0;
 if(signal.heat>=PROGRAMME_HEAT_BANDS.hot&&signal.latestActivityAgeWeeks===0)return 1;
 if(signal.heat<PROGRAMME_HEAT_BANDS.building&&(signal.latestActivityAgeWeeks??Infinity)>=4)return -1;
 return 0;
}
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
const round2=(n:number)=>Math.round(n*100)/100;
const recency=(age:number,window:number)=>age<0||age>=window?0:(window-age)/window;
export function evaluateProgrammeSignals(
 activities:readonly ResolvedProgrammeActivity[],currentWeekIndex:number,
):ProgrammeSignal{
 if(!Number.isSafeInteger(currentWeekIndex)||currentWeekIndex<0||
  activities.length>4000)throw new Error("Invalid programme signal window");
 if(!activities.length)return {heat:null,repetition:0,recentActivityCount:0,
  latestActivityAgeWeeks:null};
 const ages=activities.map(a=>{
  if(!a.programmeId||!a.signature||a.signature.length>1200||
   !Number.isSafeInteger(a.weekIndex)||a.weekIndex<0||a.weekIndex>currentWeekIndex||
   !Number.isFinite(a.impact)||a.impact<0||a.impact>100)
   throw new Error("Invalid completed programme activity");
  return {activity:a,age:currentWeekIndex-a.weekIndex};
 });
 const latest=Math.min(...ages.map(x=>x.age));
 const repeated=ages.filter(x=>x.age<8).sort((a,b)=>b.age-a.age);
 const seen=new Map<string,number>();
 let repeatPressure=0;
 for(const {activity,age} of repeated){
  const prior=seen.get(activity.signature)??0;
  if(prior>0)repeatPressure+=14*recency(age,8);
  seen.set(activity.signature,prior+1);
 }
 const appearancesThisWeek=ages.filter(x=>x.age===0).length;
 // Weekly visibility carries no repetition cost. Multiple chapters on one
 // card still create modest saturation, and identical beats age out slowly.
 const repetition=clamp(repeatPressure+Math.max(0,appearancesThisWeek-2)*3,0,100);
 const recent=ages.filter(x=>x.age<10);
 let weight=0,total=0;
 for(const {activity,age} of recent){
  const w=recency(age,10);weight+=w;total+=activity.impact*w;
 }
 if(weight===0)return {heat:10,repetition:0,recentActivityCount:0,
  latestActivityAgeWeeks:latest};
 const bonus=Math.min(14,weight*4);
 const inactivity=latest<=1?0:Math.min(30,(latest-1)*5);
 const heat=clamp(15+(total/weight)*.62+bonus-repetition*.27-inactivity,0,100);
 return {heat:round2(heat),repetition:round2(repetition),
  recentActivityCount:recent.length,latestActivityAgeWeeks:latest};
}


export function programmeHeatBand(heat:number|null):"Unproven"|"Cold"|"Building"|"Hot"|"Must-see"{
 return heat===null?"Unproven":
  heat<PROGRAMME_HEAT_BANDS.building?"Cold":
  heat<PROGRAMME_HEAT_BANDS.hot?"Building":
  heat<PROGRAMME_HEAT_BANDS.mustSee?"Hot":"Must-see";
}

export function programmeHeatBrief(input:{
 heat:number|null;repetition:number;currentWeekIndex:number;finaleKind?:"MATCH"|"SEGMENT";
 payoffBuild?:{match:boolean;angle:boolean}|null;
 recentActivity:readonly {weekIndex:number;crowdResponse:number;kind:string;
  segmentKind?:string|null;signature?:string|null}[];
}){
 const latest=input.recentActivity[0];
 const quietWeeks=latest?Math.max(0,input.currentWeekIndex-latest.weekIndex-1):0;
 const tired=input.repetition>=PROGRAMME_REPETITION_FATIGUE;
 const built=input.finaleKind==="MATCH"?input.payoffBuild?.match:
  input.finaleKind==="SEGMENT"?input.payoffBuild?.angle:
  input.payoffBuild?.match||input.payoffBuild?.angle;
 const hotEnough=(input.heat??0)>=PROGRAMME_HEAT_BANDS.payoffReady;
 const ready=Boolean(built&&hotEnough);
 const reasons:string[]=[];
 if(latest){
  const chapter=latest.kind==="MATCH"?"match":
   latest.segmentKind==="ATTACK"||latest.segmentKind==="POST_MATCH_ASSAULT"?"attack":
   latest.segmentKind==="TURN"?"turn":"angle";
  reasons.push(latest.crowdResponse>=75?"The latest "+chapter+" drew a strong reaction.":
   latest.crowdResponse<45?"The latest "+chapter+" struggled to draw a reaction.":
   "The latest "+chapter+" kept the rivalry in front of the crowd.");
 }else reasons.push("The rivalry is waiting for its first aired chapter.");
 if(input.repetition>0){
  const repeats=latest?.signature&&input.recentActivity.slice(1).some(beat=>beat.signature===latest.signature);
  const busy=latest&&input.recentActivity.filter(beat=>beat.weekIndex===latest.weekIndex).length>2;
  reasons.push(repeats?"The latest chapter revisited familiar material.":
   busy?"Several chapters on the same show put pressure on the crowd’s interest.":
   "Familiar material has put pressure on the crowd’s interest.");
 }
 if(quietWeeks>0)reasons.push(quietWeeks===1?"A week without a chapter let some of the heat fade.":
  quietWeeks+" weeks without a chapter let some of the heat fade.");
 return {ready,reasons,
  payoff:ready?"Ready for the payoff":built?"Needs more heat before the payoff":
   "Needs more strong chapters before the payoff",
  fanPulse:tired?"Fans want a different kind of chapter.":
   quietWeeks>=2?"Fans need a reason to get invested again.":
   ready?"Fans want to see this settled on a big show.":
   latest?"Fans want another reason to care about the next meeting.":
   "Fans are waiting to see why these wrestlers are at odds."};
}
