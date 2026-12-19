/** MPR11.9: when a promotion is renamed, its stock show names follow the
 * brand. Only names the game generated for the old name change; any name the
 * player chose keeps its wording. Stable series IDs and history are unchanged.
 */
import {authenticShowSeries,defaults} from "./show-calendar.js";

const GENERIC=/\s+(?:Championship Wrestling|Pro Wrestling|Wrestling|Pro|Entertainment|Alliance|Federation|Combat)$/i;
const stem=(name:string)=>name.trim().replace(GENERIC,"").trim()||name.trim();
const initials=(name:string)=>name.trim().split(/\s+/).map(word=>word[0]!.toUpperCase()).join("");

/** The new show name, or null when the old name doesn't carry the brand. */
export function rebrandShowName(show:string,oldName:string,newName:string):string|null{
 const swap=(prefix:string,replacement:string)=>
  show.length>prefix.length&&show.startsWith(prefix+" ")?replacement+show.slice(prefix.length):null;
 const short=initials(oldName);
 const next=swap(oldName.trim(),newName.trim())??swap(stem(oldName),stem(newName))??
  (short.length>=2?swap(short,initials(newName)):null);
 return next&&next.length<=80&&next!==show?next:null;
}

/** Stock names generated for this promotion under its old name. */
export function stockShowNames(promotionId:string,oldName:string):Set<string>{
 const series=authenticShowSeries(promotionId,oldName,1,4)??defaults(oldName,1,4);
 return new Set([...series,...defaults(oldName,1,4)].map(s=>s.name));
}

export function rebrandStockShows(promotionId:string,oldName:string,newName:string,
 series:readonly {seriesId:string;name:string}[]){
 const stock=stockShowNames(promotionId,oldName);
 return series.flatMap(s=>{
  if(!stock.has(s.name))return [];
  const name=rebrandShowName(s.name,oldName,newName);
  return name?[{seriesId:s.seriesId,from:s.name,name}]:[];
 });
}
