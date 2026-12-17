/** Local-only playback of approved static films. No World writes, reads,
 * provider requests, achievement grants, or inferred match outcomes. */
import type {BroadcastIntroId,BroadcastIntroKind} from "../domain/broadcast-intros.js";

export type CinematicKind="opening"|"legend"|"five-star"|"hall"|"retirement"|"breakthrough";
export interface CinematicScope { worldId:string;playerId:string }
const titles:Record<CinematicKind,string>={
 opening:"Entering PPW",legend:"The Awakening","five-star":"The Five-Star Club",
 hall:"Hall of Fame",retirement:"The Final Bell",breakthrough:"A Star Is Born"
};
const kinds=Object.keys(titles) as CinematicKind[];
const memory=new Set<string>();
const localPreferences=new Map<string,boolean>();
const legendPreferences=new Map<string,boolean>();
const broadcastPreferences=new Map<string,boolean>();
const broadcastPreferenceKey=(scope:CinematicScope,kind:BroadcastIntroKind)=>
 "ppw-broadcast-intro-preference:"+JSON.stringify([scope.worldId,scope.playerId,kind]);
const seenKey=(scope:CinematicScope,kind:CinematicKind,event:readonly(string|number)[])=>
 "ppw-cinematic:v1:"+JSON.stringify([scope.worldId,scope.playerId,kind,...event]);
export function cinematicScope(scope:{worldId:string;playerId?:string}):CinematicScope|undefined{
 return scope.worldId&&scope.playerId?{worldId:scope.worldId,playerId:scope.playerId}:undefined;
}
function readAccountFilmPreference(prefix:string,scope:CinematicScope,memory:Map<string,boolean>){
 const key=prefix+"account:"+JSON.stringify(scope.playerId);
 try{
  const saved=localStorage.getItem(key);
  if(saved==="on"||saved==="off")return saved==="on";
  const remembered=memory.get(scope.playerId);
  if(remembered!==undefined)return remembered;
  // Existing builds saved selections per World. Keep the current World’s
  // choice when present. An explicit opt-out elsewhere carries forward
  // when the account enters a new World on this device.
  const current=localStorage.getItem(prefix+JSON.stringify([scope.worldId,scope.playerId]));
  let legacy=current==="on"||current==="off"?current:null;
  if(legacy===null){
   for(let i=0;i<localStorage.length;i++){
    const item=localStorage.key(i);
    if(!item?.startsWith(prefix+"["))continue;
    let tuple:unknown;
    try{tuple=JSON.parse(item.slice(prefix.length));}catch{continue;}
    if(!Array.isArray(tuple)||tuple.length!==2||tuple[1]!==scope.playerId)continue;
    const value=localStorage.getItem(item);
    if(value==="off"){legacy=value;break;}
    if(value==="on")legacy=value;
   }
  }
  memory.set(scope.playerId,legacy!=="off");
  if(legacy!==null)localStorage.setItem(key,legacy);
 }catch{/* Browser storage is optional. */}
 return memory.get(scope.playerId)??true;
}
function saveAccountFilmPreference(prefix:string,scope:CinematicScope,memory:Map<string,boolean>,enabled:boolean){
 memory.set(scope.playerId,enabled);
 try{localStorage.setItem(prefix+"account:"+JSON.stringify(scope.playerId),enabled?"on":"off");}
 catch{/* Browser storage is optional. */}
}
export function cinematicsEnabled(scope:CinematicScope){
 return readAccountFilmPreference("ppw-cinematic-preference:",scope,localPreferences);
}
export function setCinematicsEnabled(scope:CinematicScope,enabled:boolean){
 saveAccountFilmPreference("ppw-cinematic-preference:",scope,localPreferences,enabled);
}
function legendAutoplayEnabled(scope:CinematicScope){
 return readAccountFilmPreference("ppw-legend-autoplay:",scope,legendPreferences);
}
function setLegendAutoplay(scope:CinematicScope,enabled:boolean){
 saveAccountFilmPreference("ppw-legend-autoplay:",scope,legendPreferences,enabled);
}
export function broadcastIntrosEnabled(scope:CinematicScope,kind:BroadcastIntroKind){
 const key=broadcastPreferenceKey(scope,kind);
 try{const saved=localStorage.getItem(key);if(saved!==null)return saved==="on";}catch{}
 return broadcastPreferences.get(key)??true;
}
function setBroadcastIntrosEnabled(scope:CinematicScope,kind:BroadcastIntroKind,enabled:boolean){
 const key=broadcastPreferenceKey(scope,kind);
 broadcastPreferences.set(key,enabled);
 try{localStorage.setItem(key,enabled?"on":"off");}catch{}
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
type BroadcastBranding={id:BroadcastIntroId;promotion:string;show:string};

function broadcastName(css:string,name:string){
 const paragraph=el("p",css);
 for(const part of name.split(/(\s+)/u)){
  if(!part)continue;
  paragraph.append(/^\s/u.test(part)?part:el("span","ppw-broadcast-intro-word",part));
 }
 return paragraph;
}

/** Fit the rendered type, including fallback glyphs, tracking and wrapped lines. */
function fitBroadcastNames(frame:HTMLElement,names:HTMLElement,promotion:HTMLElement,show:HTMLElement){
 const text=show.parentElement!;
 const scale=(element:HTMLElement,value:number)=>element.style.setProperty("--ppw-intro-fit",String(value));
 const largestFit=(fits:(value:number)=>boolean)=>{
  if(fits(1))return 1;
  let low=0,high=1;
  for(let step=0;step<9;step++){
   const middle=(low+high)/2;
   if(fits(middle))low=middle;else high=middle;
  }
  return low;
 };
 const fitWidth=(element:HTMLElement)=>largestFit(value=>{
  scale(element,value);
  return element.scrollWidth<=element.clientWidth;
 });
 const fit=()=>{
  if(!frame.clientWidth||!names.clientHeight)return;
  const promotionFit=fitWidth(promotion);
  const showFit=fitWidth(show);
  const setScale=(value:number)=>{
   scale(promotion,promotionFit*value);
   scale(show,showFit*value);
  };
  const size=largestFit(value=>{
   setScale(value);
   return text.getBoundingClientRect().height<=names.clientHeight;
  });
  setScale(size);
  names.dataset.fitted="";
 };
 // The overlay is out of flow. Fitting it never resizes the observed frame.
 const resize=new ResizeObserver(fit);
 resize.observe(frame);
 document.fonts.addEventListener("loadingdone",fit);
 document.fonts.addEventListener("loadingerror",fit);
 return ()=>{
  resize.disconnect();
  document.fonts.removeEventListener("loadingdone",fit);
  document.fonts.removeEventListener("loadingerror",fit);
 };
}

function cinematicPath(kind:CinematicKind){
 const version=kind==="five-star"?"?v=2bc56882":kind==="legend"?"?v=60835692":"";
 return "/cinematics/"+kind+".mp4"+version;
}

export function playCinematic(kind:CinematicKind,onFinish?:(fallback:boolean)=>void){
 return playFilm(titles[kind],cinematicPath(kind),onFinish,kind);
}

export function playLegendDiscovery(scope:CinematicScope|undefined,
 discovery:readonly [string,number,number],onFinish:(fallback:boolean)=>void){
 if(active||!scope||!cinematicsEnabled(scope)||!legendAutoplayEnabled(scope)||
  window.matchMedia("(prefers-reduced-motion: reduce)").matches)return false;
 const key=seenKey(scope,"legend",discovery);
 if(seen(key))return false;
 // Consume this attempt before attaching the film, including when navigation
 // interrupts it. Vault acknowledgement remains the existing explicit action.
 remember(key);
 return playFilm(titles.legend,cinematicPath("legend"),onFinish,"legend",undefined,true);
}

export function playBroadcastIntro(branding:BroadcastBranding,onFinish?:(fallback:boolean)=>void){
 if(window.matchMedia("(prefers-reduced-motion: reduce)").matches)return false;
 const version=branding.id==="premium-live"?"?v=2":"";
 return playFilm("Broadcast introduction","/cinematics/broadcast-v1/intro-"+branding.id+".mp4"+version,
  onFinish,undefined,branding);
}

function playFilm(title:string,source:string,onFinish?:((fallback:boolean)=>void),
 kind?:CinematicKind,branding?:BroadcastBranding,legendDiscovery=false){
 if(active)return false;
 const previous=document.activeElement instanceof HTMLElement?document.activeElement:null;
 const dialog=document.createElement("dialog");dialog.className="ppw-cinematic-dialog";
 if(kind)dialog.dataset.cinematicKind=kind;
 if(branding)dialog.dataset.broadcastIntro=branding.id;
 dialog.setAttribute("aria-label",title+(kind?" cinematic":""));
 if(branding)dialog.setAttribute("aria-description",branding.promotion+" · "+branding.show);
 const video=document.createElement("video");
 video.playsInline=true;video.defaultMuted=true;video.muted=true;video.preload="none";
 video.setAttribute("aria-label",title);
 const status=el("p","ppw-cinematic-status","Preparing the film…");status.setAttribute("role","status");
 let settled=false,timer:ReturnType<typeof setTimeout>|undefined,stopFitting:(()=>void)|undefined;
 const finish=(fallback:boolean,notify=true)=>{
  if(settled)return;settled=true;
  clearTimeout(timer);
  stopFitting?.();
  active=null;video.pause();video.removeAttribute("src");video.load();
  if(dialog.open)dialog.close();
  dialog.remove();
  if(previous?.isConnected)previous.focus({preventScroll:true});
  if(notify)onFinish?.(fallback);
 };
 const skip=button(kind==="opening"?"Skip intro ›":branding?"Skip intro":"Skip cinematic",()=>finish(false));
 skip.className="ppw-cinematic-skip";
 const sound=button("Sound off",()=>{
  video.muted=!video.muted;sound.textContent=video.muted?"Sound off":"Sound on";
  sound.setAttribute("aria-pressed",String(!video.muted));
 });
 sound.setAttribute("aria-pressed","false");sound.className="ppw-cinematic-sound";
 const play=button(kind==="opening"?"Play opening":"Play video",()=>{
  if(legendDiscovery){play.hidden=true;timeOut(5000);}
  void video.play().catch(()=>{
   if(settled)return;
   if(legendDiscovery){finish(true);return;}
   status.textContent="Playback unavailable. You can skip.";play.hidden=false;
  });
 });
 play.hidden=true;play.className="ppw-cinematic-play";
 const controls=el("div","ppw-cinematic-controls");
 controls.append(sound,play,skip);
 const heading=el("h2","ppw-cinematic-title",title);
 if(branding){
  const frame=el("div","ppw-broadcast-intro-frame");
  const names=el("div","ppw-broadcast-intro-names");
  const text=el("div","ppw-broadcast-intro-type");
  const promotion=broadcastName("ppw-broadcast-intro-promotion",branding.promotion);
  const showName=broadcastName("ppw-broadcast-intro-show",branding.show);
  text.append(promotion,showName);names.append(text);
  frame.append(video,names);dialog.append(heading,frame,status,controls);
  stopFitting=fitBroadcastNames(frame,names,promotion,showName);
  const updateNames=()=>{
   names.toggleAttribute("data-on-air",Number.isFinite(video.duration)&&video.currentTime>=Math.max(0,video.duration-3));
  };
  video.addEventListener("loadedmetadata",updateNames);
  video.addEventListener("timeupdate",updateNames);
 }else dialog.append(heading,video,status,controls);
 if(kind==="opening"){const track=el("div","ppw-cinematic-progress");track.setAttribute("aria-hidden","true");const fill=el("span","");track.append(fill);dialog.append(track);video.addEventListener("timeupdate",()=>{if(Number.isFinite(video.duration)&&video.duration>0)fill.style.width=(100*video.currentTime/video.duration)+"%";});}
 const timeOut=(ms:number)=>{clearTimeout(timer);timer=setTimeout(()=>finish(true),ms);};
 active={cancel:()=>finish(false,false)};
 dialog.addEventListener("cancel",e=>{e.preventDefault();finish(false);});
 dialog.addEventListener("close",()=>finish(false));
 video.addEventListener("playing",()=>{
  if(settled)return;
  status.textContent="";play.hidden=true;
  if(branding||legendDiscovery)clearTimeout(timer);
 });
 if(branding||legendDiscovery)video.addEventListener("waiting",()=>{
  if(!settled&&play.hidden)timeOut(5000);
 });
 video.addEventListener("ended",()=>finish(false));
 video.addEventListener("error",()=>finish(true));
 dialog.tabIndex=-1;
 document.body.append(dialog);
 try{dialog.showModal();}catch{finish(true);return true;}
 (branding?skip:dialog).focus({preventScroll:true});
 // Standalone MP4s are outside the PWA shell and /assets caches.
 timeOut(branding||legendDiscovery?5000:25000);
 video.src=source;
 void video.play().catch(error=>{
  if(settled)return;
  if((branding||legendDiscovery)&&error instanceof DOMException&&error.name==="NotSupportedError"){finish(true);return;}
  if(legendDiscovery)clearTimeout(timer);
  status.textContent=branding?"Tap Play video or skip the intro.":"Tap Play video or skip to the reveal.";
  play.hidden=false;
 });
 return true;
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
 panel.append(label,el("p","","Your device’s reduced-motion setting suppresses milestone offers and discovery autoplay."));
 const legendLabel=el("label","ppw-cinematic-preference");
 const legend=document.createElement("input");legend.type="checkbox";
 legend.checked=legendAutoplayEnabled(scope);legend.disabled=!check.checked;
 legend.onchange=()=>setLegendAutoplay(scope,legend.checked);
 check.addEventListener("change",()=>{legend.disabled=!check.checked;});
 legendLabel.append(legend,document.createTextNode("Autoplay Legend discoveries"));
 panel.append(legendLabel);
 const previews=el("div","ppw-cinematic-previews");
 for(const kind of kinds){
  const preview=button("Preview · "+titles[kind],()=>{
   notice.textContent="";
   playCinematic(kind,fallback=>{
    if(panel.isConnected&&fallback)notice.textContent="The film could not play. Your game is unchanged.";
   });
  });
  preview.className="ppw-pulse-secondary";
  previews.append(preview);
 }
 const notice=el("p","ppw-cinematic-note");notice.setAttribute("role","status");
 for(const [kind,caption] of [["TV","Play weekly TV introductions"],["PPV","Play PPV introductions"]] as const){
  const label=el("label","ppw-cinematic-preference");
  const check=document.createElement("input");check.type="checkbox";
  check.checked=broadcastIntrosEnabled(scope,kind);
  check.onchange=()=>setBroadcastIntrosEnabled(scope,kind,check.checked);
  label.append(check,document.createTextNode(caption));panel.append(label);
 }
 panel.append(previews,notice);return panel;
}
