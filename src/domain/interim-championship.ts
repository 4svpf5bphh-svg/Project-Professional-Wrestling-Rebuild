export const INTERIM_ABSENCE_WEEKS=4;
export const UNIFICATION_WINDOW_WEEKS=6;

export type InterimContestKind="INTERIM"|"UNIFICATION";

export function readInterimContestKind(value:unknown):InterimContestKind|undefined{
 if(value===undefined||value==="INTERIM"||value==="UNIFICATION")return value;
 throw new Error("Invalid interim championship stakes");
}

export interface InterimBookingState{
 lineal:readonly string[];
 interim:readonly string[];
 cycleOpen:boolean;
 unifyByWeekIndex:number|null;
}

/** Called with exact sides, through the editor and again on certified settlement. */
export function validateInterimContest(state:InterimBookingState,
 sides:readonly (readonly string[])[],kind:InterimContestKind|undefined,
 weekIndex:number){
 if(!kind){
  if(state.cycleOpen)throw new Error("An interim championship cycle is open. Choose interim stakes or unification.");
  return;
 }
 if(!state.cycleOpen||sides.length!==2||!state.lineal.length)
  throw new Error("Interim stakes require an open cycle and two sides");
 const includesSide=(people:readonly string[])=>sides.some(side=>
  people.length===side.length&&people.every(person=>side.includes(person)));
 if(kind==="INTERIM"){
  if(sides.flat().some(person=>state.lineal.includes(person))||
   (state.interim.length>0&&!includesSide(state.interim)))
   throw new Error("Book the interim holder and an eligible challenger, apart from the lineal champion");
  return;
 }
 if(state.unifyByWeekIndex===null||weekIndex>state.unifyByWeekIndex||
  !includesSide(state.lineal)||!includesSide(state.interim))
  throw new Error("Unification requires the cleared lineal and interim champions within the announced window");
}
