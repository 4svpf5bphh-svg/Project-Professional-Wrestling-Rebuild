/** MPR11.9: the Wire always covers the player-run promotions. Two pure
 * additions from certified, public results only: a "who won the week"
 * headline between player promotions, and a spotlight for any player
 * promotion the rest of the edition left out. No private card data.
 */
export interface HumanWeekShow{
 showId:string;promotionId:string;promotionName:string;showName:string;
 crowd:number;averageStars:number|null;premium:boolean;
}
export interface HumanWeekStory{
 key:string;desk:"OFFICIAL";certainty:"CONFIRMED";promotionId:string;promotionName:string;
 showId:string;title:string;summary:string;sourceKind:"EVENT";
}
const score=(s:HumanWeekShow)=>s.crowd+(s.averageStars??0)*7;
const describe=(s:HumanWeekShow)=>s.showName+" drew a "+Math.round(s.crowd)+"/100 crowd"+
 (s.averageStars===null?"":" with "+s.averageStars.toFixed(2)+"-star matches on average");
export function humanWeekNews(input:{weekIndex:number;shows:readonly HumanWeekShow[];
 coveredPromotionIds:ReadonlySet<string>}):HumanWeekStory[]{
 const best=new Map<string,HumanWeekShow>();
 for(const show of [...input.shows].sort((a,b)=>score(b)-score(a)||a.showId.localeCompare(b.showId))){
  if(!best.has(show.promotionId))best.set(show.promotionId,show);
 }
 const ranked=[...best.values()].sort((a,b)=>score(b)-score(a)||a.promotionId.localeCompare(b.promotionId));
 const stories:HumanWeekStory[]=[];
 const [winner,runnerUp]=ranked;
 if(winner&&runnerUp){
  const margin=score(winner)-score(runnerUp);
  const verdict=margin<2?" edges ":margin>=12?" runs away with ":" wins ";
  stories.push({key:"rivals:week:"+input.weekIndex,desk:"OFFICIAL",certainty:"CONFIRMED",
   promotionId:winner.promotionId,promotionName:winner.promotionName,showId:winner.showId,
   title:"Who won the week? "+winner.promotionName+verdict+"it over "+
    (ranked.length>2?"the other promoters":runnerUp.promotionName),
   summary:(winner.promotionName+"'s "+describe(winner)+". "+
    ranked.slice(1).map(s=>s.promotionName+"'s "+describe(s)+".").join(" ")).slice(0,600),
   sourceKind:"EVENT"});
 }
 for(const show of ranked){
  if(input.coveredPromotionIds.has(show.promotionId))continue;
  stories.push({key:"spotlight:"+show.promotionId+":"+show.showId,desk:"OFFICIAL",certainty:"CONFIRMED",
   promotionId:show.promotionId,promotionName:show.promotionName,showId:show.showId,
   title:show.promotionName+" "+(show.premium?"stages ":"presents ")+show.showName,
   summary:(describe(show)+"."+(show.crowd>=75?" The crowd was up for it.":
    show.crowd<50?" A quiet night, with room to build.":"")).slice(0,600),sourceKind:"EVENT"});
 }
 return stories;
}
