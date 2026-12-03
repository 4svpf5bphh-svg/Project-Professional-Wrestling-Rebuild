import {estimateViewersForRating} from "./show-audience.js";

/** One World-wide, zero-sum television audience contest between certified
 * programmes airing in the same weekly day/hour window. The original PPW
 * show score, local attendance, PPV receipts and broadcaster guarantees stay
 * authoritative. No random calls, new polls or wrestler-stat shortcuts.
 */
export interface RatingsWarEpisode{
 showId:string;promotionId:string;day:number;hour:number|null;
 householdRating:number;estimatedViewers:number;crowdResponse:number;
}
export interface RatingsWarResult{
 showId:string;promotionId:string;
 householdRating:number;estimatedViewers:number;
 baseRating:number;baseViewers:number;
 opponents:number;change:number;
}
const units=(rating:number)=>Math.round(rating*100);
const safe=(x:number)=>Number.isFinite(x);
const byPromotion=(a:RatingsWarEpisode,b:RatingsWarEpisode)=>
 a.promotionId<b.promotionId?-1:a.promotionId>b.promotionId?1:0;

function apportion(total:number,weights:readonly number[]):number[]{
 if(total===0)return weights.map(()=>0);
 const weightSum=weights.reduce((sum,weight)=>sum+weight,0);
 const shares=weights.map((weight,index)=>{
  const numerator=total*weight;
  return {index,amount:Math.floor(numerator/weightSum),remainder:numerator%weightSum};
 });
 const unallocated=total-shares.reduce((sum,share)=>sum+share.amount,0);
 // Exact fractional ties use the already sorted promotion IDs.
 const remainderOrder=[...shares].sort((a,b)=>b.remainder-a.remainder||a.index-b.index);
 for(const share of remainderOrder.slice(0,unallocated))share.amount++;
 return shares.map(share=>share.amount);
}
/** Fans can switch programmes during genuinely overlapping broadcasts;
 * general league rankings from different days are NOT direct competition.
 *
 * A programme can gain or lose up to 0.30 household rating points once
 * per slot, bounded by 20% of its baseline and the rating range. Ratings
 * settle in whole hundredths and the slot conserves its original viewer count.
 */
export function projectRatingsWarWeek(episodes:readonly RatingsWarEpisode[]):RatingsWarResult[]{
 if(episodes.length>128)throw new Error("Ratings War exceeds bounded World promotion population");
 const seen=new Set<string>();
 for(const e of episodes){
  if(typeof e.showId!=="string"||!e.showId||e.showId.length>200||
   typeof e.promotionId!=="string"||!e.promotionId||e.promotionId.length>200||
   seen.has(e.promotionId)||!Number.isSafeInteger(e.day)||e.day<1||e.day>7||
   (e.hour!==null&&(!Number.isSafeInteger(e.hour)||e.hour<0||e.hour>23))||
   !safe(e.householdRating)||e.householdRating<0||e.householdRating>10||
   Math.abs(e.householdRating*100-units(e.householdRating))>0.000001||
   !Number.isSafeInteger(e.estimatedViewers)||e.estimatedViewers<0||
   !safe(e.crowdResponse)||e.crowdResponse<0||e.crowdResponse>100)
   throw new Error("Invalid certified Ratings War episode");
  seen.add(e.promotionId);
 }
 const ordered=[...episodes].sort(byPromotion).map(episode=>({
  episode,rating:units(episode.householdRating),change:0,
  viewers:episode.estimatedViewers,opponents:0
 }));
 const slots=new Map<string,typeof ordered>();
 for(const e of ordered){
  const {day,hour}=e.episode;
  if(hour===null)continue;
  const key=day+":"+hour;
  const members=slots.get(key)??[];members.push(e);slots.set(key,members);
 }
 for(const slot of slots.values()){
  const count=slot.length;
  if(count<2)continue;
  // Traction in fifths of the original score keeps the verdict exact.
  const traction=slot.map(x=>2*x.rating+5*Math.round((x.episode.crowdResponse-65)/5));
  const totalTraction=traction.reduce((sum,score)=>sum+score,0);
  const gainCapacity:number[]=[],lossCapacity:number[]=[];
  for(const [index,broadcast] of slot.entries()){
   broadcast.opponents=count-1;
   // Twice the distance from the slot mean gives the original gap for two shows.
   const margin=2*(traction[index]!*count-totalTraction);
   const capacity=Math.abs(margin)<20*count?0:
    Math.min(30,Math.floor(broadcast.rating/5),10*Math.ceil(Math.abs(margin)/(80*count)));
   gainCapacity.push(margin>0?Math.min(capacity,1000-broadcast.rating):0);
   lossCapacity.push(margin<0?capacity:0);
  }
  const transfer=Math.min(gainCapacity.reduce((sum,n)=>sum+n,0),lossCapacity.reduce((sum,n)=>sum+n,0));
  if(transfer===0)continue;
  const gains=apportion(transfer,gainCapacity);
  const losses=apportion(transfer,lossCapacity);
  const viewersLost=slot.map((broadcast,index)=>
   Math.min(broadcast.viewers,estimateViewersForRating(losses[index]!/100)));
  const viewersGained=apportion(viewersLost.reduce((sum,n)=>sum+n,0),gains);
  for(const [index,broadcast] of slot.entries()){
   broadcast.change=gains[index]!-losses[index]!;
   broadcast.viewers+=viewersGained[index]!-viewersLost[index]!;
  }
 }
 return ordered.map(({episode,rating,change,viewers,opponents})=>({
  showId:episode.showId,promotionId:episode.promotionId,
  householdRating:(rating+change)/100,estimatedViewers:viewers,
  baseRating:episode.householdRating,baseViewers:episode.estimatedViewers,
  opponents,change:change/100
 }));
}
