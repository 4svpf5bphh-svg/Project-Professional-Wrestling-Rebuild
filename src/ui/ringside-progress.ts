export interface RingsideScope {worldId:string;playerId:string}

export type RingsideProgress={revealed:number;full:boolean;introHandled?:true};
const fallback=new Map<string,RingsideProgress>();
const keyFor=(scope:RingsideScope,showId:string)=>
 "ppw-ringside:v1:"+JSON.stringify([scope.worldId,scope.playerId,showId]);

export function readRingsideProgress(scope:RingsideScope|undefined,showId:string):RingsideProgress{
 const initial={revealed:0,full:false};
 if(!scope)return initial;
 const key=keyFor(scope,showId);
 const inTab=fallback.get(key);
 if(inTab)return inTab;
 try{
  const saved=JSON.parse(localStorage.getItem(key)??"null") as Partial<RingsideProgress>|null;
  if(saved&&typeof saved.revealed==="number"&&Number.isSafeInteger(saved.revealed)&&saved.revealed>=0)
   return {revealed:saved.revealed,full:saved.full===true,
    ...(saved.introHandled===true?{introHandled:true}:{})};
 }catch{/* Restricted browsers can still resume within this tab. */}
 return initial;
}

export function writeRingsideProgress(scope:RingsideScope|undefined,showId:string,progress:RingsideProgress){
 if(!scope)return;
 const key=keyFor(scope,showId);
 try{localStorage.setItem(key,JSON.stringify(progress));fallback.delete(key);}
 catch{fallback.set(key,progress);}
}

export interface PostShowPeriod{
 publishedYear:number;publishedWeek:number;
 worldYear:number;worldWeek:number;
}

interface PostShowOverviewLike{
 world:{year:number;week:number};
 promotion?:{
  latestShow?:{year:number;week:number}|null;
  latestShows?:readonly {year:number;week:number}[];
  attention?:{
   titleNews?:readonly {year:number;week:number}[];
   injuryNews?:readonly {year:number;week:number}[];
   medicalClearances?:readonly {year:number;week:number}[];
   worldStories?:readonly {year:number;week:number}[];
  };
 }|null;
}

const validPeriod=(item:{year:number;week:number}|null|undefined)=>
 !!item&&Number.isSafeInteger(item.year)&&item.year>=1&&
 Number.isSafeInteger(item.week)&&item.week>=1&&item.week<=52;
const periodIndex=(year:number,week:number)=>(year-1)*52+(week-1);

/** Derive the latest published post-show week within the current World period.
 * Returns null if no published post-show period exists or any spoiler item is
 * from a future/unpublished week, ensuring persisted disclosure never unlocks
 * unpublished or next-week material.
 */
export function publishedPostShowPeriod(overview:PostShowOverviewLike|null|undefined):PostShowPeriod|null{
 if(!overview||!validPeriod(overview.world)||!overview.promotion)return null;
 const worldYear=overview.world.year,worldWeek=overview.world.week;
 const worldIndex=periodIndex(worldYear,worldWeek);
 const attention=overview.promotion.attention;
 const spoilers=[
  ...(attention?.titleNews??[]),
  ...(attention?.injuryNews??[]),
  ...(attention?.medicalClearances??[]),
  ...(attention?.worldStories??[]),
 ];
 for(const item of spoilers){
  if(!validPeriod(item)||periodIndex(item.year,item.week)>worldIndex)return null;
 }
 const candidates=[
  ...spoilers,
  ...(overview.promotion.latestShows??[]),
  ...(overview.promotion.latestShow?[overview.promotion.latestShow]:[]),
 ];
 let best:PostShowPeriod|null=null,bestIndex=-1;
 for(const item of candidates){
  if(!validPeriod(item))continue;
  const idx=periodIndex(item.year,item.week);
  if(idx<=worldIndex&&idx>bestIndex){
   bestIndex=idx;
   best={publishedYear:item.year,publishedWeek:item.week,worldYear,worldWeek};
  }
 }
 return best;
}

const postShowFallback=new Map<string,boolean>();
const postShowKeyFor=(scope:RingsideScope,period:PostShowPeriod)=>
 "ppw-postshow-updates:v1:"+JSON.stringify([
  scope.worldId,scope.playerId,
  period.publishedYear,period.publishedWeek,
  period.worldYear,period.worldWeek,
 ]);

export function readPostShowUpdatesRevealed(
 scope:RingsideScope|undefined,period:PostShowPeriod|null,
):boolean{
 if(!scope||!period)return false;
 const key=postShowKeyFor(scope,period);
 const inTab=postShowFallback.get(key);
 if(inTab!==undefined)return inTab;
 try{return localStorage.getItem(key)==="1";}
 catch{return false;}
}

export function writePostShowUpdatesRevealed(
 scope:RingsideScope|undefined,period:PostShowPeriod|null,revealed:boolean,
){
 if(!scope||!period)return;
 const key=postShowKeyFor(scope,period);
 try{
  if(revealed)localStorage.setItem(key,"1");
  else localStorage.removeItem(key);
  postShowFallback.delete(key);
 }catch{
  if(revealed)postShowFallback.set(key,true);
  else postShowFallback.delete(key);
 }
}

