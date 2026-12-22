import type {TerritoryView,TerritoryWarView} from "../db/territory-war.js";
import {createChoiceDialog} from "./choice-dialog.js";
import {drawTerritoryMap,mapPlayers} from "./territory-map.js";
import {createWrestlerPortrait} from "./wrestler-portrait.js";
import "./territory-war.css";

export interface TerritoryWarPort{
 load():Promise<TerritoryWarView>;
 send(marketId:string,personId:string):Promise<unknown>;
 callOff():Promise<unknown>;
 chooseRules(stipulation:string):Promise<unknown>;
}
const el=(tag:string,cls="",...children:(string|Node)[])=>{
 const node=document.createElement(tag);node.className=cls;node.append(...children);return node;
};
const button=(label:string,action:()=>void,secondary=false)=>{
 const node=el("button","ppw-war-button"+(secondary?" is-secondary":""),label) as HTMLButtonElement;
 node.type="button";node.onclick=action;return node;
};
const FIRST_LOOK=6;

/** The season map, and every other week, the road trip that moves it. */
export function mountTerritoryWar(root:HTMLElement,port:TerritoryWarPort){
 let view:TerritoryWarView|null=null,selected:string|null=null,choosing=false,everyone=false,busy=false,notice="";
 const place=(id:string)=>view!.territories.find(t=>t.marketId===id);
 const nameOf=(id:string)=>id===view!.you.id?"You":view!.rivals.find(r=>r.id===id)?.name??"A rival";
 /** You first, then the others in an order that never changes. */
 const players=()=>mapPlayers([view!.you.id,...view!.rivals.map(r=>r.id).sort()]);
 const list=(names:string[])=>names.length<2?names.join(""):names.slice(0,-1).join(", ")+" and "+names.at(-1);
 const state=(t:TerritoryView)=>t.holder===view!.you.id?"You hold it":t.holder?nameOf(t.holder)+" hold it":
  t.contested?"Too close to call between "+list([...t.contenders].sort((a,b)=>Number(b===view!.you.id)-Number(a===view!.you.id)).map(id=>id===view!.you.id?"you":nameOf(id))):"Nobody has made a move";
 async function run(work:()=>Promise<unknown>,done:string){
  if(busy)return;
  busy=true;notice="";render();
  try{await work();view=await port.load();choosing=false;everyone=false;notice=done;}
  catch(error){notice=error instanceof Error&&error.message?error.message:"That didn't go through. Try again.";}
  finally{busy=false;render();}
 }
 function score(){
  const board=el("dl","ppw-war-score");
  const held=(id:string)=>view!.held[id]??0;
  for(const {id,colour,mark} of players().sort((a,b)=>held(b.id)-held(a.id))){
   const badge=el("span","ppw-war-mark",mark);badge.setAttribute("aria-hidden","true");
   const line=el("div","",el("dt","",badge,nameOf(id)),el("dd","",String(held(id))));line.style.setProperty("--side",colour);board.append(line);
  }
  return board;
 }
 function lastSeason(){
  const last=view!.lastSeason;
  if(!last)return null;
  const box=el("section","ppw-war-last",el("strong","",last.winner?(last.youWon?"You won":last.winner+" won")+" season "+last.season:"Season "+last.season+" ended level"));
  if(last.choices.length){
   box.append(el("p","","Your prize: you set the main event rules for your next supershow."+(last.stipulation?" You chose "+last.stipulation+".":"")));
   box.append(createChoiceDialog("Main event rules",last.choices.find(c=>c.label===last.stipulation)?.value??"",
    [{value:"",label:"Choose the rules"},...last.choices.map(({value,label})=>({value,label}))],
    value=>{if(value)void run(()=>port.chooseRules(value),"The rules are set.");},busy));
  }else if(last.stipulation)box.append(el("p","","Their prize: their next supershow main event is under "+last.stipulation+" rules."));
  return box;
 }
 function road(){
  if(!view!.roadWeek)return el("p","ppw-war-week",view!.week===view!.weeks?"Final week. Your show this week still counts.":
   "Road trips leave next week. A show this week wins a little ground where you hold it.");
  const box=el("div","ppw-war-week"),trip=view!.trip;
  box.append(el("strong","",trip?trip.name+" is going to "+(place(trip.marketId)?.name??"the road"):"It's a road week"),
   el("p","",trip?"You can change your mind until World Lock.":"Send one wrestler to win fans. Pick a territory on the map."+(view!.hasShow?" You have a show this week too, and whoever travels misses it.":"")));
  if(trip&&view!.canAct)box.append(button("Call off the trip",()=>void run(()=>port.callOff(),"The trip is off. "+trip.name+" can be booked again."),true));
  const rivals=view!.rivals;
  if(rivals.length>3)box.append(el("small","",rivals.filter(r=>r.decided).length+" of "+rivals.length+" rivals have decided."));
  else for(const rival of rivals)box.append(el("small","",rival.name+": "+(rival.decided?"decided":"still deciding")));
  return box;
 }
 function candidates(t:TerritoryView){
  const list=el("div","ppw-war-people"),people=everyone?view!.candidates:view!.candidates.filter(p=>!p.unavailable).slice(0,FIRST_LOOK);
  for(const person of people){
   const choice=el("button","ppw-war-person",el("span","",el("strong","",person.name),el("small","",person.unavailable??person.reason))) as HTMLButtonElement;
   choice.type="button";choice.disabled=busy||!!person.unavailable;
   const face=createWrestlerPortrait(person.name,96,person.personId);
   if(face){face.alt="";face.onerror=()=>face.remove();choice.prepend(face);}
   choice.onclick=()=>void run(()=>port.send(t.marketId,person.personId),person.name+" is on the road.");
   list.append(choice);
  }
  if(!people.length)list.append(el("p","","Nobody on your roster can travel this week."));
  if(!everyone&&view!.candidates.length>people.length)list.append(button("See everyone",()=>{everyone=true;render();},true));
  return list;
 }
 function detail(){
  const t=selected?place(selected):null;
  if(!t)return el("p","ppw-war-hint","Tap a territory to see who is winning it. Stripes mean it's close. A solid colour means someone is well ahead.");
  const box=el("section","ppw-war-detail");box.setAttribute("aria-label",t.name);
  box.append(el("h3","",t.name),el("p","",state(t)+"."+(t.home.length?" Home of "+t.home.join(" and ")+".":"")));
  const gains=el("dl","ppw-war-gains");
  const ranked=[view!.you.id,...view!.rivals.filter(r=>view!.rivals.length<=3||(t.gains[r.id]??0)>0).map(r=>r.id)].sort((a,b)=>(t.gains[b]??0)-(t.gains[a]??0));
  for(const id of ranked)gains.append(el("div","",el("dt","",nameOf(id)),el("dd","","+"+(t.gains[id]??0))));
  box.append(gains,el("small","","Ground gained this season. "+(t.known>=60?"You're a household name here.":t.known>=30?"Plenty of people here know you.":
   t.known>=12?"A few people here know you.":"Hardly anyone here knows you yet.")));
  if(view!.roadWeek&&view!.canAct){
   if(choosing)box.append(el("h4","","Who's going to "+t.name+"?"),
    el("p","","If anyone else sends someone here too, the best night counts double and the rest win less. Going back to the same place counts for less."),
    candidates(t),button("Back",()=>{choosing=false;everyone=false;render();},true));
   else box.append(button(view!.trip?"Send someone here instead":"Send someone here",()=>{choosing=true;render();}));
  }
  return box;
 }
 function render(focus?:string){
  if(!view)return;
  const status=el("p","ppw-war-notice",notice);status.setAttribute("role","status");
  const last=lastSeason();
  const flag=view.lastSeason?.winner?view.territories.find(t=>t.home.includes(view!.lastSeason!.winner!))?.marketId??null:null;
  const alone=!view.rivals.length;
  root.replaceChildren(el("h2","","Territory War"),
   el("p","ppw-war-season","Season "+view.season+" · Week "+view.week+" of "+view.weeks),
   ...(alone?[el("p","ppw-war-week","The war starts when a second player joins. Until then, the map shows the ground you've gained.")]:[]),
   score(),...(last?[last]:[]),road(),status,
   drawTerritoryMap({territories:view.territories,players:players(),selected,trip:view.trip?.marketId??null,flag,
    describe:t=>t.name+". "+state(t)+".",select:id=>{selected=id;choosing=false;everyone=false;notice="";render(id);root.querySelector(".ppw-war-detail")?.scrollIntoView({block:"nearest"});}}),
   detail());
  if(view.stories.length){
   const tales=el("section","ppw-war-stories",el("h3","","From the road"));
   for(const story of view.stories)tales.append(el("article","",el("strong","",story.name+" in "+story.place),el("small","",story.promotionName+
    (story.clash==="WON"?" · won the clash":story.clash==="LOST"?" · lost the clash":"")),el("p","",story.story)));
   root.append(tales);
  }
  if(focus)root.querySelector<HTMLElement>('[data-market="'+CSS.escape(focus)+'"]')?.focus({preventScroll:true});
 }
 async function load(){
  root.replaceChildren(el("p","","Unrolling the map…"));
  try{view=await port.load();}
  catch{if(root.isConnected)root.replaceChildren(el("p","","The map didn't load."),button("Try again",()=>void load()));return;}
  if(root.isConnected)render();
 }
 void load();
}
