export type MotionScope={worldId:string;promotionId:string;playerId?:string};
export type MotionKind="signing"|"trophy"|"news"|"challenge"|"milestone";
export type MotionAnnouncement={
 id:string;
 /** Selects the broadcast treatment: colour, art stage and entrance. */
 kind:MotionKind;
 label:string;
 title:string;
 description:string;
 /** Certified facts shown as a broadcast lower-third ledger. */
 facts?:readonly {label:string;value:string}[];
 artwork?:()=>Element|null;
 actions?:readonly {label:string;run:()=>void}[];
};

const seen=new Set<string>();
const sessionPrefix="ppw.motion.session.";
const scopeKey=(scope:MotionScope)=>JSON.stringify([scope.worldId,scope.playerId,scope.promotionId]);
function wasSeen(key:string){
 if(seen.has(key))return true;
 try{return sessionStorage.getItem(key)==="1";}catch{return false;}
}
function markSeen(key:string){
 seen.add(key);
 try{sessionStorage.setItem(key,"1");}catch{/* The tab's in-memory guard still applies. */}
}

/** Capture only an explicit destination load. An interaction while the payload
 * or overlay module is loading cancels this opportunity. No queued interrupts. */
export function motionOpportunity(scope:MotionScope|undefined){
 if(!scope?.playerId)return undefined;
 const route=location.hash;
 const controller=new AbortController();
 const events=["pointerdown","keydown","input","wheel","touchmove","hashchange","pagehide"] as const;
 for(const type of events)addEventListener(type,()=>controller.abort(),{capture:true,signal:controller.signal});
 let released=false;
 const origin=document.activeElement instanceof HTMLElement?document.activeElement:null;
 const cancel=()=>{released=true;controller.abort();};
 return {
  cancel,
  finish:()=>{if(!released)cancel();},
  show(anchor:HTMLElement,event:MotionAnnouncement){
   const key=sessionPrefix+scopeKey(scope)+"."+event.id;
   const available=()=>!controller.signal.aborted&&anchor.isConnected&&location.hash===route&&
    document.visibilityState!=="hidden"&&!document.querySelector('dialog[open], [aria-modal="true"]')&&
    !document.activeElement?.matches('input,textarea,select,[contenteditable="true"]')&&!wasSeen(key);
   if(released||!available()){cancel();return;}
   released=true;
   void import("./motion-announcement-dialog.js").then(({openMotionAnnouncement})=>{
    if(available()&&openMotionAnnouncement(anchor,origin,event))markSeen(key);
   }).catch(()=>{}).finally(cancel);
  },
 };
}

const earnedByScope=new Map<string,Set<string>>();
/** A trophy projection has no earned timestamp. Compare certified reads in
 * this browser session and seed the first visit silently. Store only keys. */
export function newlyEarnedTrophies<T extends {key:string;earned:boolean}>(scope:MotionScope|undefined,trophies:readonly T[]){
 if(!scope?.playerId)return [];
 const key=sessionPrefix+scopeKey(scope)+".trophies";
 let previous=earnedByScope.get(key);
 if(!previous){
  try{
   const raw=sessionStorage.getItem(key);
   if(raw)previous=new Set(JSON.parse(raw) as string[]);
  }catch{/* A fresh comparison starts from the current certified view. */}
 }
 const earned=trophies.filter(trophy=>trophy.earned);
 const keys=new Set([...(previous??[]),...earned.map(trophy=>trophy.key)]);
 earnedByScope.set(key,keys);
 try{sessionStorage.setItem(key,JSON.stringify([...keys]));}catch{/* In-memory fallback. */}
 return previous?earned.filter(trophy=>!previous.has(trophy.key)):[];
}
