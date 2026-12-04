import {arenaPulseIcon} from "./arena-pulse-icons.js";
import type {WeeklyRecap} from "../db/weekly-recap.js";

interface RecapAction {label:string;open:()=>void}
interface RecapCard {icon:string;title:string;lines:string[];action?:RecapAction;shows?:WeeklyRecap["shows"]}
interface RecapOptions {
 results:(showId:string)=>void;
 isRevealed:(showId:string)=>boolean;
 ratings?:()=>void;
 next:RecapAction;
 advice?:string;
 dismiss:()=>void;
}
const usd=new Intl.NumberFormat("en-US",{style:"currency",currency:"USD",maximumFractionDigits:0});
const count=new Intl.NumberFormat("en-US");
const grade=(crowd:number)=>crowd>=85?"Electric crowd":crowd>=70?"Hot crowd":
 crowd>=55?"Steady crowd":crowd>=40?"Quiet crowd":"Cold crowd";

function recapCards(recap:WeeklyRecap,options:RecapOptions):RecapCard[]{
 const shows=recap.shows.filter(show=>options.isRevealed(show.showId));
 const best=shows.filter(s=>s.match).sort((a,b)=>b.match!.stars-a.match!.stars||
  b.match!.crowd-a.match!.crowd||a.showId.localeCompare(b.showId))[0];
 const audience=shows.filter(s=>s.format==="TV"||s.format==="PPV");
 const television=audience.some(s=>s.format==="TV");
 const tvBattle=audience.some(s=>s.format==="TV"&&(s.opponents??0)>0);
 const agent=shows.find(s=>s.agent?.insight)?.agent;
 const cards:RecapCard[]=[{icon:"coin",title:shows.length?"At the gate":"Completed shows",
  shows:recap.shows,lines:recap.shows.length?[]:
  ["Your promotion went dark this week."]}];
 if(best?.match)cards.push({icon:"crown",title:"Match of the week",lines:[
  best.match.names?.length?best.match.names.join(" · "):"Standout bout",
  best.name+" · "+best.match.stars.toFixed(2)+" / 5 stars · "+Math.round(best.match.crowd)+" / 100 crowd"
 ],action:{label:"View show results",open:()=>options.results(best.showId)}});
 if(audience.length)cards.push({icon:"tv",title:tvBattle?"Ratings battle":"The broadcast",lines:audience.map(s=>{
  if(s.format==="PPV")return s.name+(s.buys===null?" · PPV":" · "+count.format(s.buys)+" buys");
  const rating=s.rating===null?"":" · "+s.rating.toFixed(2)+" household rating";
  const viewers=s.viewers===null?"":" · "+count.format(s.viewers)+" viewers";
  const clash=(s.opponents??0)>0?" · "+s.opponents+" head-to-head "+
   (s.opponents===1?"rival":"rivals")+(s.ratingChange===null?"":
    s.ratingChange===0?" · No net audience transfer":
    " · "+(s.ratingChange>0?"+":"")+s.ratingChange.toFixed(2)+" rating points transferred"):"";
  return s.name+rating+viewers+clash;
 }),...(television&&options.ratings?{action:{label:"Review ratings",open:options.ratings}}:{})});
 else if(shows.length>1)cards.push({icon:"globe",title:"The crowd comparison",lines:[...shows]
  .sort((a,b)=>b.crowd-a.crowd).map(s=>s.name+" · "+grade(s.crowd))});
 if(agent)cards.push({icon:"chat",title:"From the road agent",lines:[agent.name,agent.insight]});
 cards.push({icon:"calendar",title:"Your next move",lines:options.advice?[options.advice]:
  [shows.length?"Use this week’s results to set the next card.":"Check the calendar for your next available date."],
  action:options.next});
 return cards;
}

function node(tag:string,text="",className=""){
 const result=document.createElement(tag);
 result.className=className;
 result.textContent=text;
 return result;
}
function button(label:string,run:()=>void){
 const result=document.createElement("button");
 result.type="button";
 result.textContent=label;
 result.onclick=run;
 return result;
}

export function createWeeklyRecap(recap:WeeklyRecap,options:RecapOptions){
 const container=node("section","","panel ppw-weekly-recap");
 container.setAttribute("aria-label","Weekly recap");
 const title=node("strong","Year "+recap.year+" · Week "+recap.week+" recap","label");
 const header=node("header");
 const body=node("div","","ppw-recap-body");
 const cards=recapCards(recap,options);
 let index=0;
 let expanded=false;
 const dismiss=button("Dismiss recap",options.dismiss);
 const start=button("Read recap",()=>{
  expanded=true;
  draw();
  content.querySelector<HTMLElement>(".ppw-recap-card")?.focus({preventScroll:true});
 });
 start.dataset.ppwAction="primary";
 start.setAttribute("aria-description","Includes results you have already revealed");
 const previous=button("Previous",()=>step(-1));
 const next=button("Next",()=>step(1));
 const progress=node("span");
 const footer=node("footer");
 const content=node("div","","ppw-recap-cards");
 const status=node("span","","ppw-visually-hidden");
 status.setAttribute("aria-live","polite");
 footer.append(previous,progress,next);
 body.append(content,footer,status);
 function step(distance:number){
  const target=index+distance;
  if(target<0||target>=cards.length)return;
  index=target;
  drawCard();
 }
 function renderCard(card:RecapCard,position:number){
  const panel=node("article","","ppw-recap-card");
  panel.dataset.recapIcon=card.icon;
  panel.tabIndex=0;
  const heading=node("h3",card.title);
  heading.prepend(arenaPulseIcon(card.icon));
  panel.append(heading,...card.lines.map(line=>node("p",line)));
  for(const show of card.shows??[]){
   const details=node("div","","ppw-recap-show");
   const revealed=options.isRevealed(show.showId);
   const format=show.joint?"Joint PPV":show.format??(show.premium?"Premium event":"Live event");
   details.append(node("h4",show.name),node("p",format+(revealed?
    " · "+grade(show.crowd)+(show.attendance===null?"":" · "+count.format(show.attendance)+" in attendance"):"")));
   if(revealed&&show.gate!==null&&show.net!==null){
    const amounts=node("dl","","ppw-recap-amounts");
    for(const [label,value] of [[show.joint?"Your share of gate":"Gate",show.gate],["Net",show.net]] as const){
     const fact=node("div");fact.append(node("dt",label),node("dd",usd.format(value)));amounts.append(fact);
    }
    details.append(amounts);
   }
   const report=button(revealed?"View results":"Open show",()=>options.results(show.showId));
   report.dataset.ppwAction="primary";
   report.setAttribute("aria-label",(revealed?"View results for ":"Open show ")+show.name);
   details.append(report);panel.append(details);
  }
  if(card.action){
   const action=card.action;
   const open=button(action.label,()=>{
    if(position===cards.length-1)options.dismiss();
    action.open();
   });
   open.dataset.ppwAction="primary";
   open.className="ppw-recap-action";
   panel.append(open);
  }
  return panel;
 }
 function drawCard(){
  for(const [position,panel] of Array.from(content.children).entries()){
   const element=panel as HTMLElement;
   element.inert=position!==index;
   element.setAttribute("aria-hidden",String(element.inert));
  }
  status.textContent="Recap card "+(index+1)+" of "+cards.length;
  previous.disabled=index===0;
  next.textContent=index===cards.length-1?"Done":"Next";
  next.onclick=index===cards.length-1?options.dismiss:()=>step(1);
  progress.textContent=(index+1)+" of "+cards.length;
 }
 function draw(){
  start.setAttribute("aria-expanded",String(expanded));
  header.replaceChildren(title,expanded?dismiss:start);
  if(!expanded)header.append(dismiss);
  container.replaceChildren(header);
  if(expanded){
   content.replaceChildren(...cards.map(renderCard));
   drawCard();
   container.append(body);
  }
 }
 let touch:{x:number;y:number}|undefined;
 body.addEventListener("touchstart",event=>{
  const first=event.touches[0];
  touch=first&&event.touches.length===1?{x:first.clientX,y:first.clientY}:undefined;
 },{passive:true});
 body.addEventListener("touchcancel",()=>{touch=undefined;});
 body.addEventListener("touchend",event=>{
  const end=event.changedTouches[0];
  if(touch&&end){
   const x=end.clientX-touch.x,y=end.clientY-touch.y;
   if(Math.abs(x)>50&&Math.abs(x)>Math.abs(y)*1.5)step(x<0?1:-1);
  }
  touch=undefined;
 },{passive:true});
 body.addEventListener("keydown",event=>{
  if(event.key==="ArrowLeft"||event.key==="ArrowRight"){
   event.preventDefault();
   step(event.key==="ArrowLeft"?-1:1);
  }
 });
 draw();
 return container;
}

const dismissed=new Set<string>();
function recapKey(scope:string,recap:WeeklyRecap){
 return "ppw-weekly-recap:"+scope+":"+((recap.year-1)*52+recap.week);
}
export function weeklyRecapDismissed(scope:string,recap:WeeklyRecap){
 const key=recapKey(scope,recap);
 if(dismissed.has(key))return true;
 try{return localStorage.getItem("ppw-weekly-recap:"+scope)===key;}
 catch{return false;}
}
export function dismissWeeklyRecap(scope:string,recap:WeeklyRecap){
 const key=recapKey(scope,recap);
 dismissed.add(key);
 try{localStorage.setItem("ppw-weekly-recap:"+scope,key);}
 catch{/* The current tab still remembers the dismissal. */}
}
