import type {CompletedShowView,ShowResultEntry} from "../db/show-results-view.js";
import {arenaVenue} from "../domain/arena-style.js";
import {occupancy,paint,palettes} from "./arena-render.js";
import {el,decision,meter,reduced} from "./arena-moments.js";
import {promotionBrand} from "./broadcast-identity.js";
import "./arena-broadcast.css";

export function arenaBroadcast(show:CompletedShowView, portraits:(entry:ShowResultEntry,conceal:boolean)=>HTMLElement|null){
 const s=show.arenaSnapshot, attendance=show.economics?.attendance;
 if(!s||attendance===undefined)return;
 const venue=arenaVenue(s.venueId,s.capacity), f=occupancy(attendance,s.capacity,venue);
 if(f===null)return;
 const name=s.promotionName,event=s.showName,p=["LEAN","STANDARD","PREMIUM"].indexOf(s.productionLevel);
 const cache=new Map<number,Promise<HTMLCanvasElement>>();
 const premium=show.bookingClass==="PREMIUM";
 function wrap(child:HTMLElement){
  const box=el("div","arena-broadcast",child);
  box.style.setProperty("--tone",palettes[s!.style.color][1]);
  box.classList.add(premium?"premium":"weekly");
  return box;
 }
 async function background(target:HTMLElement,a:number){
  try{
   if(!cache.has(a))cache.set(a,paint({...s!.style,name,event,venue,a,p,f:f!}));
   const source=await cache.get(a)!;
   if(!target.isConnected)return false;
   const c=document.createElement("canvas");
   c.width=target.classList.contains("intro")?1600:800;c.height=c.width*9/16;
   c.getContext("2d")!.drawImage(source,0,0,c.width,c.height);
   c.setAttribute("aria-hidden","true");target.prepend(c);return true;
  }catch{cache.delete(a);target.classList.add("no-art");return false}
 }
 // MPR11.9 3.1: a PPV opens cold on its main event and gives that match
 // its own entrance before the bill. Presentation only; facts are certified.
 const main=premium?show.entries.find(e=>e.type==="MATCH"&&e.matchContext?.isMainEvent):undefined;
 const contest=(e:ShowResultEntry|undefined)=>e?.matchContext?.sides.filter(x=>x.length).map(x=>x.join(" & ")).join(" vs ")??"";
 function entrance(){
  const text=el("div","introtext",el("span","eyebrow",name),el("h1","",event),
   el("p","",s!.venueName+" · "+attendance!.toLocaleString("en-GB")+" in attendance"));
  if(main&&contest(main))text.append(el("p","coldopen","Tonight · "+contest(main)));
  return el("div","intro",text);
 }
 function mainEntrance(e:ShowResultEntry){
  const art=el("div","intro cinematic ppv-main-entrance",el("div","introtext",
   el("span","eyebrow","Main event · "+event),el("h1","",contest(e)||"The main event"),
   el("p","","The lights go down. "+attendance!.toLocaleString("en-GB")+" fans are on their feet.")));
  const box=wrap(art);
  void background(art,2).then(()=>{if(art.isConnected)art.classList.add("rolling")});
  return box;
 }
 function bill(e:ShowResultEntry,upcoming:boolean){
  const match=e.type==="MATCH",kind=e.segmentKind??"",feature=["DEBUT","VIDEO_PACKAGE","CONFRONTATION","RETURN"].includes(kind);
  const head=el("div","bill"+(upcoming?" premiere":""));
  const wall=el("span","wall",promotionBrand(name).mark);
  wall.setAttribute("aria-hidden","true");
  const title=e.matchContext?.championshipContested?e.fallout?.title?.name??"Championship match":undefined;
  const label=match?title??({"SINGLES":"Singles match","2v2":"Tag team match","3-WAY":"Three-way match"}[e.matchContext?.format??""]??e.matchContext?.format??"Match"):kind.replaceAll("_"," ")||"On air";
  head.append(wall,el("div","signal",el("i"),el("i"),el("i")),el("span","eyebrow",(e.matchContext?.isMainEvent?"Main event":"Card "+(e.position+1))+" · "+event),el("h2","",label));
  const lineup=portraits(e,upcoming);
  if(lineup)head.append(lineup);
  else if(match)head.append(el("strong","",e.matchContext?.sides.map(x=>x.join(" & ")).join(" vs ")??""));
  const box=wrap(head);
  box.classList.add(match?"bout":"angle");
  if(title)box.classList.add("gold");
  if(feature)box.classList.add("feature");
  void background(head,match?0:feature?2:1);
  return box;
 }
 return {
  cover(fallback:HTMLElement){
   const art=entrance(),box=wrap(art);box.hidden=true;
   fallback.after(box);
   void background(art,2).then(ok=>{if(ok){fallback.hidden=true;box.hidden=false}});
  },
  start(stage:HTMLElement,advance:()=>void){
   const art=entrance();art.classList.add("cinematic");
   stage.replaceChildren(wrap(art));
   void background(art,2).then(()=>{
    if(!art.isConnected)return;
    art.classList.add("rolling");
    if(!reduced())setTimeout(()=>{if(art.isConnected)advance()},4500);
   });
  },
  upcoming:(entry:ShowResultEntry)=>bill(entry,true),
  /** The PPV main event gets an entrance step first (null otherwise). */
  entrance:(entry:ShowResultEntry)=>main&&entry===main&&contest(main)?mainEntrance(entry):null,
  result(details:HTMLElement,e:ShowResultEntry,finish:string,first:boolean){
   const summary=details.querySelector("summary")!;
   const box=bill(e,false);
   const head=box.querySelector<HTMLElement>(".bill")!;
   if(e.matchContext&&e.fallout?.title?.changed&&e.fallout.title.winnerName)box.append(decision(e,finish,head,first));
   summary.prepend(box);
   summary.append(wrap(meter(e,first)));
  }
 };
}
