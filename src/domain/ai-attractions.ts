import type {AiCardInput,AiCardMatch,AiRosterCandidate} from "./ai-world-card.js";
import {sideIdAt} from "./match-sides.js";

export type Attraction="RUMBLE"|"CHAMBER"|"LADDER";
export function advertisedAttraction(promotion:string,series:string,name:string):Attraction|undefined{
 if(promotion.trim().toUpperCase()!=="WWE")return;
 // An explicitly renamed edition no longer promises the stock attraction.
 if(series==="calendar-default-ppv-royal-rumble"&&name==="Royal Rumble")return "RUMBLE";
 if(series==="calendar-default-ppv-elimination-chamber"&&name==="Elimination Chamber")return "CHAMBER";
 if(series==="calendar-default-ppv-money-in-the-bank"&&name==="Money in the Bank")return "LADDER";
}

export function premiumBilling(name:string,attraction:Attraction|undefined,matches:readonly AiCardMatch[]){
 if(attraction==="CHAMBER"){
  // No chamber rules in the simulator. Never equate them to a cage or a battle royal.
  return matches.some(m=>m.ruleset==="ELIMINATION")?
   "Four-way elimination special · Chamber unavailable":"Premium special · Chamber unavailable";
 }
 if(attraction==="RUMBLE"&&!matches.some(m=>m.matchType==="BATTLE_ROYAL"))
  return "Premium special · insufficient eligible Rumble entrants";
 if(attraction==="LADDER"&&!matches.some(m=>m.stipulation==="LADDER"))
  return "Premium special · no eligible ladder field";
 return name;
}

const featured=(m:AiCardMatch)=>!!(m.championshipId||m.programmeId||m.supportingProgrammeId);
const cost=(p:AiRosterCandidate)=>p.appearanceFee??0;
const strength=(p:AiRosterCandidate)=>p.recognition+p.momentum+p.matchCraft+p.popularity;
const rank=(a:AiRosterCandidate,b:AiRosterCandidate)=>strength(b)-strength(a)||a.personId.localeCompare(b.personId,"en");

// Called inside a single feasible date. Keep the promised payoffs and fill
// the field before spending any discretionary fees on the rest of the card.
export function stageAttraction(input:AiCardInput,matches:AiCardMatch[],available:AiRosterCandidate[],
 sceneCast:Set<string>,room:number){
 const kind=input.attraction;
 if(!kind||input.programme?.format!=="PPV")return;
 const required=matches.filter(featured);
 const committed=new Set([...sceneCast,...required.flatMap(m=>m.participants.map(p=>p.personId))]);
 const budget=room-available.reduce((n,p)=>n+(committed.has(p.personId)&&!sceneCast.has(p.personId)?cost(p):0),0);
 const max=kind==="RUMBLE"?30:4;
 const protectedPairs=input.protectedProgrammePairs??(input.protectedProgrammePair?[input.protectedProgrammePair]:[]);
 const fields=(["MEN","WOMEN"] as const).map(division=>{
  const people:AiRosterCandidate[]=[];
  let left=budget;
  for(const p of available.filter(p=>p.bookingDivision===division&&!committed.has(p.personId)&&
   (p.remainingDates??1)>0&&(p.fatigue??0)<70&&
   (kind!=="LADDER"||((p.safety??0)>=65&&(p.fatigue??0)<40&&p.matchCraft>=55)))
   .sort((a,b)=>cost(a)-cost(b)||rank(a,b))){
   if(people.length===max||cost(p)>left)break;
   if(protectedPairs.some(pair=>pair.includes(p.personId)&&people.some(other=>pair.includes(other.personId))))continue;
   people.push(p);
   left-=cost(p);
  }
  return {people:people.sort(rank),left};
 });
 const {people,left}=fields.sort((a,b)=>b.people.length-a.people.length||
  strength(b.people[0]??available[0]!)-strength(a.people[0]??available[0]!))[0]!;
 if(people.length<(kind==="RUMBLE"?6:kind==="CHAMBER"?4:3))return;
 const participants=people.map(({personId,contractId})=>({personId,contractId}));
 const sides=participants.map((p,i)=>({sideId:sideIdAt(i),participants:[p]}));
 const attraction:AiCardMatch={
  matchType:kind==="RUMBLE"?"BATTLE_ROYAL":"MULTI_PERSON",family:"INDIVIDUAL",participants,sides,
  bookingDivision:people[0]!.bookingDivision,scriptedWinner:people[0]!.personId,scriptedWinnerSide:"A",
  intent:"COMPETITIVE",mainEvent:true,plannedLengthMinutes:kind==="RUMBLE"?Math.max(22,people.length+12):24,
  plannedFinish:kind==="RUMBLE"?"OVER_THE_TOP_ROPE":kind==="LADDER"?"RETRIEVAL":"CLEAN_PIN",
  ...(kind==="LADDER"?{stipulation:"LADDER"}:{ruleset:"ELIMINATION",eliminationOrder:sides.slice(1).reverse().map(s=>s.sideId)})
 };
 const field=new Set(people.map(p=>p.personId));
 const fees=new Map(available.map(p=>[p.personId,sceneCast.has(p.personId)?0:cost(p)]));
 let cash=left,minutes=input.programme.targetMinutes-attraction.plannedLengthMinutes-
  required.reduce((n,m)=>n+m.plannedLengthMinutes,0);
 const keep=new Set(required);
 for(const m of [...matches].reverse()){
  if(featured(m)||m.participants.some(p=>field.has(p.personId)))continue;
  const charge=m.participants.reduce((n,p)=>n+fees.get(p.personId)!,0);
  if(charge>cash||m.plannedLengthMinutes>minutes+5)continue;
  keep.add(m);cash-=charge;minutes-=m.plannedLengthMinutes;
 }
 const retained=matches.filter(m=>keep.has(m));
 for(const m of retained)m.mainEvent=false;
 matches.splice(0,matches.length,...retained,attraction);
}
