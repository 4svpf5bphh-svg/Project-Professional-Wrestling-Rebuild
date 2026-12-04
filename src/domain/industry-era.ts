import type {AudienceTaste} from "./audience-reaction.js";

const yearsPerTrend=3;
const weeksInYear=52;
const interval=yearsPerTrend*weeksInYear;
const firstInterval=2*weeksInYear;
const noticeWeeks=13;

export const industryEraNames:Record<AudienceTaste,string>={
 TECHNIQUE:"Technical Renaissance",
 SPECTACLE:"Spectacle Boom",
 STORIES:"Rivalry Cycle",
 STARS:"Star Era",
};
const trendOrder=["TECHNIQUE","SPECTACLE","STORIES","STARS"] as const;
const climateByTrend:Record<AudienceTaste,number>={TECHNIQUE:15,SPECTACLE:55,STORIES:-15,STARS:-45};

export type IndustryEra={trend:AudienceTaste;name:string;start:number;end:number;climate:number};

function hashedSeed(seed:string|number){
 let hash=2166136261;
 for(const character of String(seed)){
  hash=Math.imul(hash^character.charCodeAt(0),16777619);
 }
 return hash>>>0;
}

export function industryEraAt(seed:string|number,weekIndex:number):IndustryEra{
 if(!Number.isSafeInteger(weekIndex)||weekIndex<0)throw new Error("Invalid industry era week");
 const era=weekIndex<firstInterval?0:1+Math.floor((weekIndex-firstInterval)/interval);
 const start=era===0?0:firstInterval+(era-1)*interval;
 const end=start+(era===0?firstInterval:interval)-1;
 const hash=hashedSeed(seed);
 const trend=trendOrder[(hash%4+era*(hash%2===0?1:3))%4]!;
 return {trend,name:industryEraNames[trend],start,end,climate:climateByTrend[trend]};
}

export function upcomingIndustryEra(seed:string|number,weekIndex:number){
 const active=industryEraAt(seed,weekIndex);
 return active.end+1-weekIndex<=noticeWeeks?industryEraAt(seed,active.end+1):null;
}

export type EraMatch={technical:number;spectacle:number;story:number;
 talent:readonly {popularity:number;recognition:number}[]};

/** Share of the live preference carried by this period's taste. */
export function industryEraAudience(seed:string|number,weekIndex:number){
 const current=industryEraAt(seed,weekIndex);
 const progress=Math.min(1,(weekIndex-current.start)/noticeWeeks);
 const prior=current.start===0?null:industryEraAt(seed,current.start-1);
 return {[current.trend]:.18*progress,
  ...(prior?{[prior.trend]:.18*(1-progress)}:{})} as Partial<Record<AudienceTaste,number>>;
}

function styleScores(match:EraMatch):Record<AudienceTaste,number>{
 return {TECHNIQUE:match.technical,SPECTACLE:match.spectacle,STORIES:match.story,
  STARS:match.talent.reduce((best,p)=>Math.max(best,(p.popularity+p.recognition)/2),50)};
}

/** Local audience, card and pricing still drive the result. Only the
 * certified top two matches shape this small supplementary demand term. */
export function industryEraDemand(seed:string|number,weekIndex:number,matches:readonly EraMatch[]){
 if(!matches.length)return 0;
 const era=industryEraAt(seed,weekIndex);
 const prior=era.start===0?null:industryEraAt(seed,era.start-1);
 const score=(trend:AudienceTaste)=>{
  const finishes=matches.slice(-2).map(match=>{
   const scores=styleScores(match);
   return scores[trend]-Object.values(scores).reduce((sum,value)=>sum+value,0)/4;
  });
  return finishes.reduce((sum,value)=>sum+value,0)/finishes.length;
 };
 // Ease from the old market across the first quarter of the new period.
 const progress=Math.min(1,(weekIndex-era.start)/noticeWeeks);
 const demand=era.climate+score(era.trend)*1.25;
 const previous=prior===null?0:prior.climate+score(prior.trend)*1.25;
 return Math.round(Math.max(-140,Math.min(140,previous*(1-progress)+demand*progress)));
}
