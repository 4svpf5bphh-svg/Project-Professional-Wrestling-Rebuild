/** Local-only playback of approved static films. No World writes, reads,
 * provider requests, achievement grants, or inferred match outcomes. */
export type CinematicKind="opening"|"legend"|"five-star"|"hall"|"retirement"|"breakthrough";
export interface CinematicScope { worldId:string;playerId:string }
const titles:Record<CinematicKind,string>={
 opening:"Entering PPW",legend:"The Awakening","five-star":"The Five-Star Club",
 hall:"Hall of Fame",retirement:"The Final Bell",breakthrough:"A Star Is Born"
};
const kinds=Object.keys(titles) as CinematicKind[];
const memory=new Set<string>();
const localPreferences=new Map<string,boolean>();
const scopeKey=(scope:CinematicScope)=>JSON.stringify([scope.worldId,scope.playerId]);
const seenKey=(scope:CinematicScope,kind:CinematicKind,event:readonly(string|number)[])=>
 "ppw-cinematic:v1:"+JSON.stringify([scope.worldId,scope.playerId,kind,...event]);
export function cinematicScope(scope:{worldId:string;playerId?:string}):CinematicScope|undefined{
 return scope.worldId&&scope.playerId?{worldId:scope.worldId,playerId:scope.playerId}:undefined;
}
export function cinematicsEnabled(scope:CinematicScope){
 const key=scopeKey(scope);
 try{const saved=localStorage.getItem("ppw-cinematic-preference:"+key);if(saved!==null)return saved!=="off";}catch{}
 return localPreferences.get(key)??true;
}
export function setCinematicsEnabled(scope:CinematicScope,enabled:boolean){
 const key=scopeKey(scope);localPreferences.set(key,enabled);
 try{localStorage.setItem("ppw-cinematic-preference:"+key,enabled?"on":"off");}catch{}
}
function seen(key:string){
 if(memory.has(key))return true;
 try{return localStorage.getItem(key)==="1";}catch{return false;}
}
function remember(key:string){
 if(memory.size>=2048)memory.delete(memory.values().next().value!);
 memory.add(key);
 try{localStorage.setItem(key,"1");}catch{}
}
let active:{cancel():void}|null=null;
export function closeCinematic(){active?.cancel();}
const el=(tag:string,css:string,label="")=>{
 const n=document.createElement(tag);n.className=css;n.textContent=label;return n;
};
const button=(label:string,action:()=>void)=>{
 const n=document.createElement("button");n.type="button";n.textContent=label;n.onclick=action;return n;
};
/** Milestone playback is selected by the player; the initial opening film
 * is the one muted autoplay exception. The report/card or splash remains
 * the fallback in every case. */
export function playCinematic(kind:CinematicKind,onFinish?:(fallback:boolean)=>void){
 if(active)return;
 const previous=document.activeElement instanceof HTMLElement?document.activeElement:null;
 const dialog=document.createElement("dialog");dialog.className="ppw-cinematic-dialog";
 dialog.dataset.cinematicKind=kind;
 dialog.setAttribute("aria-label",titles[kind]+" cinematic");
 const video=document.createElement("video");
 video.playsInline=true;video.muted=true;video.preload="none";
 video.setAttribute("aria-label",titles[kind]);
 const status=el("p","ppw-cinematic-status","Preparing the film…");status.setAttribute("role","status");
 let settled=false,timer:ReturnType<typeof setTimeout>|undefined;
 const finish=(fallback:boolean,notify=true)=>{
  if(settled)return;settled=true;
  if(timer!==undefined)clearTimeout(timer);
  active=null;video.pause();video.removeAttribute("src");video.load();
  if(dialog.open)dialog.close();
  dialog.remove();
  if(previous?.isConnected)previous.focus({preventScroll:true});
  if(notify)onFinish?.(fallback);
 };
 const skip=button(kind==="opening"?"Skip intro ›":"Skip cinematic",()=>finish(false));skip.className="ppw-cinematic-skip";
 const sound=button("Sound off",()=>{
  video.muted=!video.muted;sound.textContent=video.muted?"Sound off":"Sound on";
  sound.setAttribute("aria-pressed",String(!video.muted));
 });
 sound.setAttribute("aria-pressed","false");sound.className="ppw-cinematic-sound";
 const play=button(kind==="opening"?"Play opening":"Play video",()=>{
  void video.play().catch(()=>{if(!settled){status.textContent="Playback unavailable. Skip to the reveal.";play.hidden=false;}});
 });
 play.hidden=true;play.className="ppw-cinematic-play";
 const controls=el("div","ppw-cinematic-controls");
 controls.append(sound,play,skip);
 dialog.append(el("h2","ppw-cinematic-title",titles[kind]),video,status,controls);
 if(kind==="opening"){const track=el("div","ppw-cinematic-progress");track.setAttribute("aria-hidden","true");const fill=el("span","");track.append(fill);dialog.append(track);video.addEventListener("timeupdate",()=>{if(Number.isFinite(video.duration)&&video.duration>0)fill.style.width=(100*video.currentTime/video.duration)+"%";});}
 active={cancel:()=>finish(false,false)};
 dialog.addEventListener("cancel",e=>{e.preventDefault();finish(false);});
 dialog.addEventListener("close",()=>finish(false));
 video.addEventListener("playing",()=>{if(!settled){status.textContent="";play.hidden=true;}});
 video.addEventListener("ended",()=>finish(false));
 video.addEventListener("error",()=>finish(true));
 document.body.append(dialog);
 try{dialog.showModal();}catch{finish(true);return;}
 skip.focus();
 // Files are standalone static MP4s outside the service-worker /assets cache.
 video.src="/cinematics/"+kind+".mp4";
 timer=setTimeout(()=>finish(true),25000);
 void video.play().catch(()=>{if(!settled){status.textContent="Tap Play video or skip to the reveal.";play.hidden=false;}});
}
/** Scoped once-only offer. No repeat playback when reopening the same
 * certified moment; explicit profile previews are deliberately separate. */
export function cinematicOffer(scope:CinematicScope|undefined,kind:CinematicKind,
 event:readonly(string|number)[],label:string,onFinish?:()=>void):HTMLElement|null{
 if(!scope||!cinematicsEnabled(scope)||window.matchMedia("(prefers-reduced-motion: reduce)").matches)return null;
 const key=seenKey(scope,kind,event);if(seen(key))return null;
 const wrap=el("div","ppw-cinematic-offer");
 const note=el("span","ppw-cinematic-note");
 const offer=button(label,()=>{
  if(active||seen(key))return;
  offer.disabled=true;
  playCinematic(kind,fallback=>{
   remember(key);
   if(wrap.isConnected){
    offer.remove();note.textContent=fallback?"Film unavailable · certified moment shown":"Cinematic viewed";
    note.tabIndex=-1;note.focus({preventScroll:true});
    onFinish?.();
   }
  });
 });
 offer.className="ppw-cinematic-watch";
 wrap.append(offer,note);return wrap;
}
export function cinematicPreferences(scope:CinematicScope){
 const panel=el("section","ppw-pulse-panel");
 panel.append(el("h2","","Cinematic experience"));
 const label=el("label","ppw-cinematic-preference");
 const check=document.createElement("input");check.type="checkbox";check.checked=cinematicsEnabled(scope);
 check.onchange=()=>setCinematicsEnabled(scope,check.checked);
 label.append(check,document.createTextNode("Offer milestone videos"));
 panel.append(label,el("p","","Plays only when selected. Your device's reduced-motion setting also suppresses event video offers."));
 const previews=el("div","ppw-cinematic-previews");
 for(const kind of kinds){
  const preview=button("Preview · "+titles[kind],()=>{
   notice.textContent="";
   playCinematic(kind,fallback=>{
    if(panel.isConnected&&fallback)notice.textContent="The film could not play. Your game is unchanged.";
   });
  });
  previews.append(preview);
 }
 const notice=el("p","ppw-cinematic-note");notice.setAttribute("role","status");
 panel.append(previews,notice);return panel;
}
