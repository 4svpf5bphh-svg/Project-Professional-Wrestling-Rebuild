import {arenaVenue,DEFAULT_ARENA_STYLE,type ArenaStyle} from "../domain/arena-style.js";
import {PRODUCTION_LEVELS,type ProductionLevel} from "../domain/staff-production.js";
import {paint,palettes,occupancy} from "./arena-render.js";
import "./arena-preferences.css";

const cameras=["Hardcam","Ringside","Entrance"];
function action(label:string,click:()=>void){
 const b=document.createElement("button");
 b.type="button";b.textContent=label;b.onclick=click;b.className="ppw-business-action";
 return b;
}

interface VenuePreview{
 name:string;event:string;venueId:string;capacity:number;level:ProductionLevel;
 style?:ArenaStyle;attendance?:number;angle:number;changeAngle?:(index:number)=>void;
}

/** Bound to the active control only. The network and renderer never gate a booking. */
export function venuePreview(options:VenuePreview){
 const root=document.createElement("section");
 root.className="ppw-arena-preview";
 const image=document.createElement("div");
 image.className="ppw-arena-screen";
 const controls=document.createElement("div");
 controls.className="ppw-arena-cameras";
 const note=document.createElement("small");
 root.append(image,controls,note);
 const venue=arenaVenue(options.venueId,options.capacity);
 let current=options.angle,revision=0,visible=false;
 async function update(){
  const token=++revision;
  const {name,event,style,level,attendance,capacity}=options;
  note.textContent=attendance==null?"Style preview · Illustrative crowd":
   "Preview · "+attendance.toLocaleString("en-GB")+" projected attendance";
  Array.from(controls.children).forEach((b,i)=>b.setAttribute("aria-pressed",String(current===i)));
  if(!visible)return;
  image.setAttribute("aria-busy","true");
  try{
   const f=attendance==null?75:occupancy(attendance,capacity,venue);
   const frame=await paint({...style??DEFAULT_ARENA_STYLE,name,event,venue,a:current,p:PRODUCTION_LEVELS.indexOf(level),f:f??75});
   if(token!==revision||!root.isConnected){frame.width=1;return;}
   frame.setAttribute("role","img");
   frame.setAttribute("aria-label",[name,event,cameras[current],level,"Arena preview"].join(" · "));
   const old=image.querySelector("canvas");
   image.replaceChildren(frame);
   if(old)old.width=1;
  }catch{
   if(token===revision)image.replaceChildren(action("Retry arena preview",()=>void update()));
  }finally{if(token===revision)image.setAttribute("aria-busy","false");}
 }
 function select(i:number){current=i;options.changeAngle?.(i);void update();}
 cameras.forEach((name,i)=>controls.append(action(name,()=>select(i))));
 void update();
 // Company Standing builds hidden panels too. Don't decode layers until the preview approaches.
 const start=()=>{visible=true;void update();};
 if(typeof IntersectionObserver==="undefined")queueMicrotask(start);
 else{
  const observer=new IntersectionObserver(entries=>{
   if(entries.some(entry=>entry.isIntersecting)){observer.disconnect();start();}
  },{rootMargin:"300px"});
  observer.observe(root);
 }
 return {root,select,setAttendance:(n:number)=>{options.attendance=n;void update();}};
}

export function arenaPreferences(input:{
 name:string;style?:ArenaStyle;disabled:boolean;save:(style:ArenaStyle)=>Promise<void>;
}){
 const panel=document.createElement("section");
 panel.className="ppw-business-standing-card ppw-arena-editor";
 const heading=document.createElement("h3");heading.textContent="Arena presentation";
 const copy=document.createElement("p");copy.className="ppw-business-muted";
 copy.textContent="Set the look of future shows. Venue and production still determine the stage. Lean shows use a plain canvas.";
 const original={...input.style??DEFAULT_ARENA_STYLE},draft={...original};
 const preview=venuePreview({name:input.name,event:"Style preview",venueId:"preview",capacity:8000,style:draft,level:"PREMIUM",angle:0});
 const choices=document.createElement("fieldset");choices.disabled=input.disabled;
 const colours=document.createElement("div");colours.className="ppw-arena-presets";
 const fields=document.createElement("div");fields.className="ppw-arena-fields";
 const buttons=document.createElement("div");buttons.className="ppw-arena-actions";
 const status=document.createElement("p");status.setAttribute("role","status");
 status.className="ppw-business-muted";
 const revert=action("Revert",()=>{Object.assign(draft,original);sync();preview.select(0);});
 const save=action("Save appearance",async()=>{
  choices.disabled=true;status.textContent="Saving appearance…";
  try{
   await input.save({...draft});
   Object.assign(original,draft);
   status.textContent="Appearance saved";save.disabled=revert.disabled=true;
  }catch(error){status.textContent=error instanceof Error?error.message:"Unable to save. Try again.";}
  finally{choices.disabled=input.disabled;}
 });
 save.dataset.ppwAction="primary";
 const values:Record<keyof ArenaStyle,string[]>={
  color:[],ropes:[],stage:[],lights:[],mat:["Round mark","Plain canvas","Boxed initials"],eventApron:["Promotion","Event"]
 };
 const selects=new Map<keyof ArenaStyle,HTMLSelectElement>();
 function sync(){
  const changed=[...selects.keys()].some(k=>original[k]!==draft[k]);
  save.disabled=revert.disabled=!changed;
  status.textContent=changed?"Previewing unsaved changes":input.disabled?"Changes available during an open week.":"Changes apply to future shows only.";
  selects.forEach((control,key)=>{control.selectedIndex=Number(draft[key]);});
  Array.from(colours.children).forEach((b,i)=>b.setAttribute("aria-pressed",String(
   [draft.color,draft.ropes,draft.stage,draft.lights].every(n=>n===i))));
 }
 for(const [i,[label,tone,base]] of palettes.entries()){
  const b=action("",()=>{draft.color=draft.ropes=draft.stage=draft.lights=i;sync();preview.select(0);});
  b.title=label;b.setAttribute("aria-label",label);
  b.style.setProperty("--swatch-tone",tone);b.style.setProperty("--swatch-base",base);
  colours.append(b);
 }
 for(const [key,label,angle] of [
  ["color","Ring apron",0],["ropes","Ropes",1],["stage","Entrance stage",2],["lights","Lighting",2],
  ["mat","Mat styling",0],["eventApron","Apron lettering",0]
 ] as const){
  const field=document.createElement("label");field.textContent=label;
  const control=document.createElement("select");
  for(const text of values[key].length?values[key]:palettes.map(p=>p[0]))control.add(new Option(text));
  control.onchange=()=>{
   if(key==="eventApron")draft.eventApron=Boolean(control.selectedIndex);
   else draft[key]=control.selectedIndex;
   sync();preview.select(angle);
  };
  selects.set(key,control);field.append(control);fields.append(field);
 }
 sync();buttons.append(revert,save);choices.append(colours,fields,status,buttons);
 panel.append(heading,copy,preview.root,choices);
 return panel;
}
