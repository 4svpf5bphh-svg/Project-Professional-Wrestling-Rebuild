import {promoterOwnWords} from "./own-words.js";

/** Ideas for a sign at a rival's show. A player can use one or write their own. */
export const CROWD_SIGN_IDEAS=["THIS IS AWESOME","YOU STOLE THE SHOW","HOLY SHIP","MY SHOW WAS BETTER",
 "I PAID FOR THIS?","FIRE THE BOOKER","RUN IT BACK","SEE YOU NEXT WEEK"] as const;
export const SIGN_LIMIT=40;
export const crowdSignWords=(value:unknown)=>promoterOwnWords(value,SIGN_LIMIT);
export const SIGN_DESIGNS={CARD:"Marker pen",GOLD:"Gold glitter",NEON:"Neon",FLAMES:"Flames",COMIC:"Comic book",CHALK:"Chalkboard"} as const;
export type SignDesign=keyof typeof SIGN_DESIGNS;
export interface RaisedSign{words:string;design:SignDesign}
export const isSignDesign=(value:unknown):value is SignDesign=>typeof value==="string"&&Object.hasOwn(SIGN_DESIGNS,value);

export type MainEventSide={people:readonly string[];label:string};
type Slot={slotId:string;position:number;payload:unknown};
type Payload={sides?:readonly {participants?:readonly {personId?:unknown}[]}[]};

/** The announced main event is the last match on the running order. Only who
 * is in it leaves this function: the finish and the planned winner never do. */
export function announcedMainEvent(slots:readonly Slot[]):{slotId:string;sides:string[][]}|null{
 const main=[...slots].sort((a,b)=>b.position-a.position)[0];
 if(!main)return null;
 const sides=(main.payload as Payload|null)?.sides?.map(side=>
  (side.participants??[]).map(p=>p.personId).filter((id):id is string=>typeof id==="string"&&!!id).sort())??[];
 return sides.length>=2&&sides.every(side=>side.length)?{slotId:main.slotId,sides}:null;
}
const same=(a:readonly string[],b:readonly string[])=>a.length===b.length&&a.every((id,i)=>id===b[i]);

export type CallOutcome="RIGHT"|"WRONG"|"VOID";
/** A call only counts when that side really was in the main event and somebody won. */
export function settleMainEventCall(picked:readonly string[],slots:readonly Slot[],
 receipt:{matches?:readonly {matchId?:unknown;position?:unknown;actualWinnerSide?:unknown}[]}|null):CallOutcome{
 const match=receipt?.matches?.reduce<{matchId?:unknown;position?:unknown;actualWinnerSide?:unknown}|null>(
  (main,item)=>!main||Number(item.position)>Number(main.position)?item:main,null);
 const slot=slots.find(item=>item.slotId===match?.matchId);
 const sides=(slot?.payload as (Payload&{sides?:readonly {sideId?:unknown}[]})|undefined)?.sides;
 if(!match||!sides)return "VOID";
 const ids=(side:NonNullable<Payload["sides"]>[number])=>
  (side.participants??[]).map(p=>String(p.personId)).sort();
 if(!sides.some(side=>same(ids(side),picked)))return "VOID";
 const winner=sides.find(side=>(side as {sideId?:unknown}).sideId===match.actualWinnerSide&&match.actualWinnerSide!=null);
 return !winner?"VOID":same(ids(winner),picked)?"RIGHT":"WRONG";
}
export const callRecordLine=(right:number,total:number)=>
 total?right+" called right out of "+total:"No calls settled yet";

export const FORFEITS={
 BANNER:{label:"Fly the winner's banner",clause:"The loser flies the winner's banner on their Home screen for four weeks."},
 NAME_SHOW:{label:"Winner names a show",clause:"The winner names one of the loser's upcoming shows."},
} as const;
export type Forfeit=keyof typeof FORFEITS;
export const isForfeit=(value:unknown):value is Forfeit=>typeof value==="string"&&Object.hasOwn(FORFEITS,value);
export const BANNER_WEEKS=4;

/** Plain show names only: letters, numbers and ordinary punctuation. */
export function forfeitShowName(value:unknown):string|null{
 if(typeof value!=="string")return null;
 const name=value.normalize("NFC").replace(/\s+/g," ").trim();
 return name.length>=3&&name.length<=40&&/^[\p{L}\p{N} '’!?&.,:-]+$/u.test(name)&&/\p{L}/u.test(name)?name:null;
}
