import type {WeeklyRecap} from "../db/weekly-recap.js";

interface RecapAction {label:string;open:()=>void}
interface RecapCard {title:string;lines:string[];action?:RecapAction;shows?:WeeklyRecap["shows"]}
interface RecapOptions {
 results:(showId:string)=>void;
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
 const shows=recap.shows;
 const best=shows.filter(s=>s.match).sort((a,b)=>b.match!.stars-a.match!.stars||
  b.match!.crowd-a.match!.crowd||a.showId.localeCompare(b.showId))[0];
 const audience=shows.filter(s=>s.format==="TV"||s.format==="PPV");
 const television=audience.some(s=>s.format==="TV");
 const tvBattle=audience.some(s=>s.format==="TV"&&(s.opponents??0)>0);
 const agent=shows.find(s=>s.agent?.insight)?.agent;
 const cards:RecapCard[]=[{title:"At the gate",shows,lines:shows.length?[]:
  ["Your promotion went dark this week."]}];
 if(best?.match)cards.push({title:"Match of the week",lines:[
  best.match.names?.length?best.match.names.join(" · "):"Standout bout",
  best.name+" · "+best.match.stars.toFixed(2)+" / 5 stars · "+Math.round(best.match.crowd)+" / 100 crowd"
 ],action:{label:"Read Ringside",open:()=>options.results(best.showId)}});
 if(audience.length)cards.push({title:tvBattle?"Ratings battle":"The broadcast",lines:audience.map(s=>{
  if(s.format==="PPV")return s.name+(s.buys===null?" · PPV":" · "+count.format(s.buys)+" buys");
  const rating=s.rating===null?"":" · "+s.rating.toFixed(2)+" household rating";
  const viewers=s.viewers===null?"":" · "+count.format(s.viewers)+" viewers";
  const clash=(s.opponents??0)>0?" · "+s.opponents+" head-to-head "+
   (s.opponents===1?"rival":"rivals")+(s.ratingChange===null?"":
    s.ratingChange===0?" · No net audience transfer":
    " · "+(s.ratingChange>0?"+":"")+s.ratingChange.toFixed(2)+" rating points transferred"):"";
  return s.name+rating+viewers+clash;
 }),...(television&&options.ratings?{action:{label:"Review ratings",open:options.ratings}}:{})});
 else if(shows.length>1)cards.push({title:"The crowd comparison",lines:[...shows]
  .sort((a,b)=>b.crowd-a.crowd).map(s=>s.name+" · "+grade(s.crowd))});
 if(agent)cards.push({title:"From the road agent",lines:[agent.name,agent.insight]});
 cards.push({title:"Your next move",lines:options.advice?[options.advice]:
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
 const title=node("strong","Week "+recap.week+" recap","label");
 const header=node("header");
 const body=node("div","","ppw-recap-body");
 const cards=recapCards(recap,options);
 let index=0;
 let expanded=false;
 const dismiss=button("Dismiss recap",options.dismiss);
 const start=button("Read recap",()=>{
  expanded=true;
  draw();
  next.focus();
 });
 start.setAttribute("aria-description","Includes certified show results");
 const previous=button("Previous",()=>step(-1));
 const next=button("Next",()=>step(1));
 const progress=node("span");
 const footer=node("footer");
 const content=node("article");
 content.setAttribute("aria-live","polite");
 footer.append(previous,progress,next);
 body.append(content,footer);
 function step(distance:number){
  const target=index+distance;
  if(target<0||target>=cards.length)return;
  index=target;
  drawCard();
 }
 function drawCard(){
  const card=cards[index]!;
  content.replaceChildren(node("h3",card.title),...card.lines.map(line=>node("p",line)));
  for(const show of card.shows??[]){
   const details=node("div","","ppw-recap-show");
   details.append(node("h4",show.name),node("p",(show.joint?"Joint PPV":show.format??
    (show.premium?"Premium event":"Live event"))+" · "+grade(show.crowd)+
    (show.attendance===null?"":" · "+count.format(show.attendance)+" in attendance")));
   if(show.gate!==null&&show.net!==null)details.append(node("p",
    (show.joint?"Your share · ":"")+usd.format(show.gate)+" gate · "+usd.format(show.net)+" net"));
   const report=button("View results",()=>options.results(show.showId));
   report.setAttribute("aria-label","View results for "+show.name);
   details.append(report);content.append(details);
  }
  if(card.action){
   const action=card.action;
   const open=button(action.label,()=>{
    if(index===cards.length-1)options.dismiss();
    action.open();
   });
   open.className="primary ppw-recap-action";
   content.append(open);
  }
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
