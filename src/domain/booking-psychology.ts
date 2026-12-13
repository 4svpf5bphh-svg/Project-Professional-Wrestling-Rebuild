export const MATCH_TEMPOS={
 BALANCED:"Balanced",SPRINT:"Sprint",SLOW_BURN:"Slow-Burn",CAR_CRASH:"Car Crash",
} as const;
export const MATCH_DIRECTIVES={
 DOMINANT_SHOWCASE:"Dominant showcase",UNDERNEATH:"Fight from underneath",
 TECHNICAL_SHOWCASE:"Technical showcase",PASSING_TORCH:"Passing the torch",
 DECISIVE_PUT_OVER:"Decisive put-over",PROTECT_LOSER:"Protect the loser",
 PROTECT_BOTH:"Protect both sides",HEAT_SEEKING:"Heat-seeking dirty finish",
} as const;
// Directions share existing execution and crowd effects. No alliance or
// individual fall attribution becomes part of the settled result.
export const THREE_WAY_DIRECTIVES={
 TECHNICAL_SHOWCASE:"Escalating exchanges",UNDERNEATH:"Fight through a two-on-one",
 PROTECT_LOSER:"Opportunistic third wrestler"
} as const;
export const AFTER_BELL={
 HANDSHAKE:{label:"Respect / handshake",minutes:1,text:"Both sides shook hands after the bell."},
 BEATDOWN:{label:"Beatdown",minutes:2,text:"The winners jumped their opponents after the bell."},
 TITLE_STAREDOWN:{label:"Title staredown",minutes:1,text:"Neither side broke the stare over the title after the bell."},
 MYSTERY_TEASE:{label:"Mystery tease",minutes:1,text:"The wrestlers held their ground as the broadcast teased an unanswered challenge."},
} as const;
export type MatchTempo=keyof typeof MATCH_TEMPOS;
export type MatchDirective=keyof typeof MATCH_DIRECTIVES;
export type AfterBell=keyof typeof AFTER_BELL;
export interface MatchPsychology {tempo?:MatchTempo;directive?:MatchDirective;afterBell?:AfterBell}
export function afterBellMinutes(beat:AfterBell|undefined):number{
 return beat===undefined?0:AFTER_BELL[beat]?.minutes??0;
}
const protectedFinish=["FLASH_PIN","PROTECTED_FINISH","COUNT_OUT","DISQUALIFICATION","FOREIGN_OBJECT"];
const decisiveFinish=["CLEAN_PIN","SUBMISSION"];
export function acceptsDirective(directive:MatchDirective,finish:string):boolean{
 if(directive==="HEAT_SEEKING")return ["DISQUALIFICATION","FOREIGN_OBJECT","PROTECTED_FINISH"].includes(finish);
 if(directive==="PROTECT_BOTH")return protectedFinish.includes(finish)||
  ["TIME_LIMIT_DRAW","DOUBLE_DISQUALIFICATION","DOUBLE_COUNT_OUT"].includes(finish);
 if(directive==="PROTECT_LOSER")return protectedFinish.includes(finish);
 if(["DOMINANT_SHOWCASE","PASSING_TORCH","DECISIVE_PUT_OVER"].includes(directive))
  return decisiveFinish.includes(finish);
 return true;
}
export function readMatchPsychology(raw:Record<string,unknown>,context:{
 format:string;size:number;elimination:boolean;finish:string;championship:boolean;winner:boolean;
}):MatchPsychology{
 const tempo=raw.tempo??"BALANCED",directive=raw.directive,afterBell=raw.afterBell;
 if(typeof tempo!=="string"||!Object.hasOwn(MATCH_TEMPOS,tempo)||
  directive!==undefined&&(typeof directive!=="string"||!Object.hasOwn(MATCH_DIRECTIVES,directive))||
  afterBell!==undefined&&(typeof afterBell!=="string"||!Object.hasOwn(AFTER_BELL,afterBell)))
  throw new Error("Invalid match psychology");
 if(tempo==="BALANCED"&&directive===undefined&&afterBell===undefined)return {};
 if(context.format==="TRIPLE_THREAT"&&!context.elimination&&context.size===1){
  if(afterBell!==undefined||directive!==undefined&&!Object.hasOwn(THREE_WAY_DIRECTIVES,directive))
   throw new Error("Choose an eligible three-way direction");
 }else if(context.elimination||!(context.format==="SINGLES"||context.format==="TAG"&&context.size===2))
  throw new Error("Match psychology requires singles, three-way or two-on-two tag rules");
 if(directive!==undefined&&!acceptsDirective(directive as MatchDirective,context.finish))
  throw new Error("This directive requires a compatible scripted finish");
 if(afterBell==="TITLE_STAREDOWN"&&!context.championship||afterBell==="BEATDOWN"&&!context.winner)
  throw new Error("The post-match beat requires a championship or a winning side");
 return {...(tempo!=="BALANCED"?{tempo:tempo as MatchTempo}:{}),
  ...(directive===undefined?{}:{directive:directive as MatchDirective}),
  ...(afterBell===undefined?{}:{afterBell:afterBell as AfterBell})};
}
const clamp=(n:number,min:number,max:number)=>Math.max(min,Math.min(max,n));
/** Effects work inside ordinary scoring and medical rules. Each number is a
 * proposed tuning value. The same profile drives the booking forecast. */
export function psychologyEffect(psychology:MatchPsychology,context:{
 minutes:number;stamina:number;craft:number;ring:number;presentation:number;fatigue:number;
 chemistry:number;starGap:number;veteranHandoff:boolean;
}){
 const c=context;
 const tempo=psychology.tempo??"BALANCED";
 const direction=psychology.directive;
 const execution=tempo==="SPRINT"?(c.stamina-60)/14-(Math.max(0,c.minutes-13)/6):
  tempo==="SLOW_BURN"?(c.craft-60)/13+(c.minutes-18)/8:
  tempo==="CAR_CRASH"?(c.stamina+c.presentation-125)/19-c.fatigue/32:0;
 const crowd=tempo==="SPRINT"&&c.minutes<=12?1:
  tempo==="SLOW_BURN"&&c.minutes<14?-1.5:tempo==="CAR_CRASH"?1:0;
 const directiveExecution=direction==="TECHNICAL_SHOWCASE"?(c.ring-65)/12:
  direction==="UNDERNEATH"?c.chemistry/5:
  direction==="PASSING_TORCH"?(c.veteranHandoff?1:-2):0;
 const directiveCrowd=direction==="DOMINANT_SHOWCASE"?c.starGap/14-(c.minutes>14?1.5:0):
  direction==="UNDERNEATH"?(c.presentation-60)/12:
  direction==="PASSING_TORCH"?(c.veteranHandoff?1.5:-1):
  direction==="DECISIVE_PUT_OVER"?(c.craft-60)/12:
  direction==="PROTECT_LOSER"||direction==="PROTECT_BOTH"?(c.craft-60)/19:
  direction==="HEAT_SEEKING"?(c.presentation-68)/10:0;
 return {execution:clamp(execution+directiveExecution,-5,4),crowd:clamp(crowd+directiveCrowd,-3,3),
  injuryRate:tempo==="CAR_CRASH"?1.16:tempo==="SPRINT"?1.05:1,
  fatigue:tempo==="CAR_CRASH"?1.2:tempo==="SPRINT"?.5:tempo==="SLOW_BURN"&&c.minutes>=20?.4:0};
}

export function recentStipulationEffects(repetitions:number){
 const repeat=Math.min(3,Math.max(0,repetitions));
 return {crowd:1.2-repeat*1.3,injuryRate:1+repeat*.035,wear:.35+repeat*.15};
}

export interface CertifiedAfterBell {beat:AfterBell;minutes:number;crowdDelta:number;held:boolean}
export function resolveAfterBell(beat:AfterBell,crowd:number,medical:boolean):CertifiedAfterBell{
 if(medical)return {beat,minutes:0,crowdDelta:0,held:true};
 const thresholds:Record<AfterBell,number>={HANDSHAKE:60,BEATDOWN:74,TITLE_STAREDOWN:68,MYSTERY_TEASE:72};
 const change=(crowd-thresholds[beat])/12;
 const crowdDelta=Math.round(clamp(change,beat==="BEATDOWN"?-2:-1.2,1.4)*10)/10;
 return {beat,minutes:AFTER_BELL[beat].minutes,crowdDelta,held:false};
}
