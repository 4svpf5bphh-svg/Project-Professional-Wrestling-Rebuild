import {DeterministicRng,deterministicSeedFromText} from "../simulation/legacy/rng.js";
import type {ContractWant} from "./contract-talk.js";

/** A dark match happens before the cameras roll. It costs nothing, uses no
 * dates or running time, and never reaches ratings, records or averages. */
export type DarkMatchKind="TRYOUT"|"RETURN";
export type DarkMatchCrowd="LOUD"|"WARM"|"QUIET";
export interface DarkMatchWrestler{
 name:string;popularity:number|null;inRingQuality:number|null;matchCraft:number|null;
 presentation:number|null;stamina:number|null;
}
export interface DarkMatchPlan{
 kind:DarkMatchKind;featured:DarkMatchWrestler;opponent:DarkMatchWrestler;featuredWins:boolean;
 /** A tryout tells you what the wrestler would want from a deal. */
 wants:ContractWant|null;
}
/** Only a wrestler who has really been left out gets a lift from it. */
export const RETURN_ABSENCE_WEEKS=3;
export const RETURN_LIFT=2;

/** Tryouts are for lower-card and enhancement talent: anyone the contract desk
 * would rate as mid card or better (see suggestedContractRole) skips them. */
export const TRYOUT_DRAW_LIMIT=56;

export interface DarkMatchCandidate{id:string;division:string|null;popularity:number|null;
 /** Left off your shows, and out of dark matches, long enough to be missed. */
 away:boolean}
/** The Right Hand's pick when the promoter hasn't booked one. Somebody who has
 * been left out comes first, otherwise it is usually a tryout. */
export function pickDarkMatch(seed:string,own:readonly DarkMatchCandidate[],trial:readonly DarkMatchCandidate[]){
 const rng=new DeterministicRng(deterministicSeedFromText("dark-pick:"+seed));
 const shuffled=(list:readonly DarkMatchCandidate[])=>list.map(p=>({p,key:rng.next()})).sort((a,b)=>a.key-b.key).map(x=>x.p);
 const mine=shuffled(own),pair=(featured:readonly DarkMatchCandidate[])=>{
  for(const f of featured){
   const facing=mine.filter(o=>o.id!==f.id&&(!f.division||!o.division||f.division===o.division));
   const opponent=facing.find(o=>o.away)??facing[0];
   if(opponent)return {f,opponent};
  }
  return null;
 };
 const comeback=()=>{const m=pair(mine.filter(p=>p.away));
  return m&&{kind:"RETURN" as const,featuredId:m.f.id,opponentId:m.opponent.id,winnerId:m.f.id};};
 const tryout=()=>{const m=pair(shuffled(trial));
  return m&&{kind:"TRYOUT" as const,featuredId:m.f.id,opponentId:m.opponent.id,
   winnerId:(m.f.popularity??40)>(m.opponent.popularity??40)?m.f.id:m.opponent.id};};
 return rng.next()<.6?comeback()??tryout():tryout()??comeback();
}

const qualities=[
 ["inRingQuality","bell to bell","in the ring"],["matchCraft","at building a match","at telling a story in a match"],
 ["presentation","at carrying themselves like a star","at looking the part"],["stamina","at keeping up the pace","at lasting the distance"]
] as const;
const wantLine:Readonly<Record<ContractWant,string>>={
 money:"Afterwards they were clear that the pay has to be right.",
 role:"Afterwards they asked where they would fit on the card. That matters most to them.",
 prestige:"Afterwards they wanted to know where this company is heading. The name matters to them.",
 schedule:"Afterwards they asked how many dates you would want. They like a lighter schedule.",
 loyalty:"Afterwards they asked how you treat your people. Being looked after matters most to them.",
 exposure:"Afterwards they asked how many people watch. They want to be seen."};

export function settleDarkMatch(seed:string,plan:DarkMatchPlan):{crowd:DarkMatchCrowd;report:string}{
 const rng=new DeterministicRng(deterministicSeedFromText("dark-match:"+seed));
 const {featured:f,opponent:o}=plan;
 const score=(f.popularity??40)*.35+(o.popularity??40)*.15+(f.inRingQuality??50)*.3+(o.inRingQuality??50)*.2+(rng.next()*16-8);
 const crowd:DarkMatchCrowd=score>=64?"LOUD":score>=47?"WARM":"QUIET";
 const known=qualities.flatMap(([key,good,poor])=>typeof f[key]==="number"?[{value:f[key]!,good,poor}]:[])
  .sort((a,b)=>b.value-a.value);
 const best=known[0],worst=known.at(-1);
 const lines=[
  plan.featuredWins?`${f.name} beat ${o.name} before the cameras rolled.`:`${o.name} beat ${f.name} before the cameras rolled.`,
  crowd==="LOUD"?`The early crowd got loud for ${f.name}.`:crowd==="WARM"?`The early crowd warmed to ${f.name} as it went on.`:
   `The early crowd stayed quiet for ${f.name}.`,
  ...(best&&best.value>=55?[`${f.name} looked strongest ${best.good}.`]:[]),
  ...(worst&&worst!==best&&worst.value<60?[`There is work to do ${worst.poor}.`]:[]),
  ...(plan.kind==="TRYOUT"&&plan.wants?[wantLine[plan.wants]]:[])
 ];
 return {crowd,report:lines.join(" ")};
}
