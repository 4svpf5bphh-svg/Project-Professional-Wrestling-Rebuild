import {rightHandPortrait} from "./right-hand.js";
import type {WorldHomePort} from "./world-home.js";
import type {PlayerWorldOverview} from "../db/player-world-overview.js";
import type {OpeningBid} from "../db/opening-night.js";
import "./opening-night.css";

const days=["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"];
const money=new Intl.NumberFormat("en-US",{style:"currency",currency:"USD",maximumFractionDigits:0});
function el<K extends keyof HTMLElementTagNameMap>(tag:K,text="",className=""){
 const element=document.createElement(tag);
 element.textContent=text;
 if(className)element.className=className;
 return element;
}
function button(label:string,onClick:()=>void,primary=false){
 const control=el("button",label,primary?"ppw-v22-button ppw-v22-primary":"ppw-right-hand-button");
 control.type="button";control.onclick=onClick;
 return control;
}

const bidLabels={TALENT:"Recruitment",STAFF:"Staff",SPONSOR:"Sponsorship",BROADCAST:"Broadcast"};
const signed=(bid:OpeningBid)=>bid.status==="SIGNED"||bid.status==="ACCEPTED";
function bidSummary(bid:OpeningBid){
 if(!signed(bid)){
  if(bid.status==="WITHDRAWN")return "Withdrawn";
  if(bid.reason==="offer utility below acceptance threshold")return "Rejected. The wrestler declined this package.";
  if(bid.reason?.includes("dates")||bid.reason?.includes("capacity"))return "Rejected. The requested dates do not fit the wrestler’s availability.";
  if(bid.rival)return "Rejected. "+bid.rival+" signed them.";
  if(bid.reason==="signing bonus exceeds current cash")return "Rejected. The signing bonus exceeded your available cash.";
  return bid.category==="TALENT"?"Rejected. No other opening bid for this wrestler was accepted.":
   bid.status==="EXPIRED"?"Bid expired":"Bid unsuccessful";
 }
 const formatWeekly=(value:number|undefined)=>value===undefined?null:money.format(value)+" / week";
 const term=bid.weeks===undefined?null:bid.weeks+" weeks";
 if(bid.category!=="TALENT")return ["Signed",formatWeekly(bid.amount),term].filter(Boolean).join(" · ");
 return ["Signed",bid.start===undefined?null:"Week "+(bid.start+1)+" start",term,
  bid.family==="EXCLUSIVE"?"Exclusive":bid.dates===undefined?null:bid.dates+" dates",
  formatWeekly(bid.guarantee),bid.appearance?money.format(bid.appearance)+" / appearance":null,
  bid.bonus?money.format(bid.bonus)+" signing bonus":null].filter(Boolean).join(" · ");
}

export function openingNight(overview:PlayerWorldOverview,port:WorldHomePort,book:()=>void){
 const promotion=overview.promotion!;
 const opening=promotion.openingNight!;
 const character=promotion.rightHand?.character;
 const regular=promotion.upcomingShows?.find(s=>s.year===1&&s.week===1&&s.bookingClass==="REGULAR");
 const tv=opening.broadcastDay!=null;
 const day=tv?days[opening.broadcastDay!-1]:regular?.showDay?days[regular.showDay-1]:null;
 const time=tv&&opening.broadcastHour!=null?" · "+String(opening.broadcastHour).padStart(2,"0")+":00":"";
 const format=(tv?"TV premiere":"House show")+" · "+(day?day+time:"Choose a date in Planner");
 const card=el("section","","ppw-opening-card");
 const replay=button("View Opening Night",()=>show(false));
 replay.setAttribute("aria-haspopup","dialog");
 card.append(el("div","", "ppw-opening-card-copy"),replay);
 card.firstElementChild!.append(el("strong","Opening Night"),el("small",format));
 const key=JSON.stringify(["ppw-opening-night",overview.world.id,port.ringsideScope?.playerId,promotion.id]);
 const autoKey=key;
 const canOpen=overview.world.phase==="OPEN"&&overview.world.nextLockEpoch>overview.world.serverEpoch;
 function show(auto:boolean){
  if(!card.isConnected||document.querySelector("dialog[open]"))return;
  const dialog=el("dialog","","ppw-opening-dialog");
  const close=()=>dialog.close();
  const take=(action:()=>void)=>()=>{close();action();};
  dialog.setAttribute("aria-labelledby","ppw-opening-title");
  const hero=el("header","","ppw-opening-masthead");
  const logo=el("img");logo.src="/branding/arena-pulse/launch-logo.svg";logo.alt="PPW";logo.width=112;logo.height=72;
  const title=el("h2","Opening Night");title.id="ppw-opening-title";
  hero.append(button("Close",close),logo,el("p","YEAR 1 · WEEK 1","ppw-opening-kicker"),title,
   el("p",promotion.name,"ppw-opening-promotion"),el("p",format,"ppw-opening-date"));
  if(!tv)hero.append(el("p","The opening show goes ahead on live gates. Qualifying shows can unlock future broadcast offers."));
  const gains=opening.bids.filter(signed).length;
  const misses=opening.bids.filter(bid=>!signed(bid)&&bid.status!=="WITHDRAWN").length;
  const summary=opening.bidCount>opening.bids.length?opening.bidCount+" sealed bids decided":
   opening.bidCount?[gains+" signed",misses+" unsuccessful",
    ...opening.bids.some(bid=>bid.status==="WITHDRAWN")?
     [opening.bids.filter(bid=>bid.status==="WITHDRAWN").length+" withdrawn"]:[]].join(" · "):
   "No sealed bids submitted";
  hero.append(el("p",summary,"ppw-opening-settlement"));
  const primary=button(regular?"Open your card":"Plan your opening show",take(book),true);
  if(canOpen)hero.append(primary);

  const briefing=el("section","","ppw-opening-brief");
  const heading=el("h3",character?(character==="BRICK"?"Brick":"Syble")+"’s debrief":"Preparation budget");
  if(character)briefing.append(rightHandPortrait(character,"ppw-right-hand-avatar"));
  const cash=money.format(opening.cash),payroll=money.format(opening.payroll);
  const advice=character==="BRICK"?
   (gains?"Boss, put the new deals to work. ":"Boss, start with the roster you’ve got. ")+
   (misses?"Leave the bids that fell through at the desk. ":"")+
   cash+" left after preparation and signings. "+(tv?"Build a main event the TV crowd will stick around for.":"Give the paying crowd a main event worth coming back for."):
   character==="SYBLE"?
    (gains?"Darling, give those new deals a purpose. ":"Darling, there’s a debut to make with the talent already in the room. ")+
    (misses?"The bids we missed can wait until we have opening-night evidence. ":"")+
    "We’re working with "+cash+". "+(tv?"Give viewers a reason to tune in again next week.":"Sell the live crowd a story they’ll want to follow."):
   "Cash after preparation and signings: "+cash+".";
  const memo=el("div","","ppw-opening-memo");
  memo.append(heading,el("p",advice),el("small","Preparation payroll paid · "+payroll),
   button("Review Roster",take(port.roster)));
  briefing.append(memo);

  const decisions=el("section","","ppw-opening-outcomes");
  decisions.append(el("h3","Your sealed bids"));
  for(const category of ["TALENT","STAFF","BROADCAST","SPONSOR"] as const){
   const bids=opening.bids.filter(bid=>bid.category===category);
   const detail=el("details");
   detail.open=true;
   detail.append(el("summary",bidLabels[category]+(bids.length?" · "+bids.length:" · No bid")));
   if(bids.length){
    const list=el("ul");
    for(const bid of bids){
     const entry=el("li");
     entry.dataset.outcome=signed(bid)?"signed":"closed";
     entry.append(el("strong",bid.name),el("span",bidSummary(bid)));
     list.append(entry);
    }
    detail.append(list);
   }
   const action={TALENT:port.contracts,STAFF:port.staff,BROADCAST:port.commercials??port.business,
    SPONSOR:port.commercials??port.business}[category];
   detail.append(button(category==="TALENT"?"Review Contracts":category==="STAFF"?"Open Staff Office":"Open Commercials",take(action)));
   decisions.append(detail);
  }
  if(opening.bidCount>opening.bids.length)
   decisions.append(el("p","Showing "+opening.bids.length+" of "+opening.bidCount+" opening bids. Open the relevant desk for the rest."));
  const press=el("section","","ppw-opening-press");
  press.append(el("h3","The PPW Wire"));
  for(const story of opening.headlines.filter(story=>story.desk==="OFFICIAL"&&story.promotionId!==promotion.id).slice(0,5))
   press.append(el("p",story.title));
  press.append(button("Read the opening edition",take(port.news??port.industry)));
  dialog.append(hero,briefing,decisions,press);
  dialog.addEventListener("close",()=>{
   dialog.remove();
   if(replay.isConnected)replay.focus({preventScroll:true});
  },{once:true});
  document.body.append(dialog);
  dialog.showModal();
  sessionSeen.add(autoKey);
  try{localStorage.setItem(key,"1");}catch{/* Browser storage is optional. */}
  if(auto)dialog.querySelector("button")?.focus({preventScroll:true});
 }
 let seen=sessionSeen.has(autoKey);
 try{seen||=localStorage.getItem(key)==="1";}catch{/* Browser storage is optional. */}
 return {card,offer:()=>{if(!seen&&canOpen)show(true);}};
}

const sessionSeen=new Set<string>();
