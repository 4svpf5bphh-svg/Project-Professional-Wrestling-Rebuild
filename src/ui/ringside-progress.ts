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
