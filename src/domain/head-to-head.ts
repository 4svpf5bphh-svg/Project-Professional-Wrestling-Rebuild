import {formatTvRating} from "./commercial-offers.js";

/** MPR12 4.1 Head-to-Head Night: two human weekly shows on the same
 * broadcast day, compared segment by segment from certified results only.
 * The rival side carries public facts: crowd per card position and the
 * published household rating. No private card, staff or contract data.
 */
export type HeadToHeadSide={
 promotionName:string;showName:string;crowd:number;
 /** Household rating when the show aired on TV, otherwise null. */
 rating:number|null;
 /** Certified crowd response per card item, in running order. */
 entries:number[];
};
export type HeadToHeadNight={
 own:HeadToHeadSide;rival:HeadToHeadSide;
 /** Running average crowd after each card position, for both shows. */
 line:{own:number;rival:number}[];
 winner:"OWN"|"RIVAL"|"TIE";measure:"TV"|"CROWD";margin:number;
 /** How many times the lead changed hands during the night. */
 swings:number;
 verdict:string;
};

const round=(value:number,places:number)=>Math.round(value*10**places)/10**places;

function running(entries:readonly number[],length:number){
 const out:number[]=[];
 let total=0;
 for(let i=0;i<length;i++){
  const index=Math.min(i,entries.length-1);
  if(i<entries.length)total+=entries[i]!;
  out.push(round(total/(index+1),1));
 }
 return out;
}

export function headToHeadNight(own:HeadToHeadSide,rival:HeadToHeadSide):HeadToHeadNight|null{
 if(!own.entries.length||!rival.entries.length)return null;
 const length=Math.max(own.entries.length,rival.entries.length);
 const a=running(own.entries,length),b=running(rival.entries,length);
 const line=a.map((value,index)=>({own:value,rival:b[index]!}));
 let swings=0,leader=0;
 for(const point of line){
  const now=Math.sign(point.own-point.rival);
  if(now!==0&&leader!==0&&now!==leader)swings++;
  if(now!==0)leader=now;
 }
 const tv=own.rating!==null&&rival.rating!==null;
 const measure=tv?"TV" as const:"CROWD" as const;
 const raw=tv?own.rating!-rival.rating!:own.crowd-rival.crowd;
 const margin=round(Math.abs(raw),tv?2:1);
 const winner=margin===0?"TIE" as const:raw>0?"OWN" as const:"RIVAL" as const;
 const name=winner==="OWN"?own.promotionName:rival.promotionName;
 const amount=tv?margin.toFixed(2)+" in the ratings":margin.toFixed(1)+" crowd points";
 const verdict=winner==="TIE"?
  (tv?"Dead heat. Both shows drew a "+formatTvRating(own.rating!)+".":"Dead heat. Both crowds finished level."):
  name+" won the night by "+amount+"."+(swings?" The lead changed hands "+(swings===1?"once":swings+" times")+".":"");
 return {own,rival,line,winner,measure,margin,swings,verdict};
}
