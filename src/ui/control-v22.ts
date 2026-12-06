/** Shared V22 control layout. Existing authenticated ports remain authoritative. */
import "./control-v22.css";
import {COMMERCIAL_COMPANIES} from "../domain/commercial-offers.js";
import type {PlayerWorldOverview} from "../db/player-world-overview.js";
import {removeReadAttention} from "./attention-read-state.js";
import {publishedPostShowPeriod,readPostShowUpdatesRevealed,writePostShowUpdatesRevealed,
 type RingsideScope} from "./ringside-progress.js";
import type {HostSection,HomeAttentionFocus} from "../web/host-navigation.js";
const el=(tag:string,cls="",label="")=>{const n=document.createElement(tag);n.className=cls;n.textContent=label;return n;};
const button=(label:string,fn:()=>void,cls="ct-btn")=>{const n=el("button",cls,label) as HTMLButtonElement;n.type="button";n.onclick=fn;return n;};
export function controlBar(back:()=>void,tag="ACCESS & CONTROL"){const bar=el("div","ct-head");bar.append(button("‹ Back",back),el("span","","PPW / "+tag));return bar;}
export function controlHero(kicker:string,title:string,description:string,accessibleTitle=title.replaceAll("\n"," ")){const hero=el("section","ct-hero");const h=el("h1");const lines=title.split("\n");lines.forEach((line,i)=>{if(i)h.append(document.createElement("br"));h.append(document.createTextNode(line));});h.setAttribute("aria-label",accessibleTitle);hero.append(el("span","ct-kicker",kicker),h,el("p","",description));return hero;}
type Alert={
 key:string;id?:string;unread:number;kind:"Action"|"Moment"|"Results";
 title:string;copy:string;route:HostSection;focus?:HomeAttentionFocus;spoiler?:boolean;
};
type NotificationsPort={
 initial:PlayerWorldOverview;load():Promise<unknown>;dismiss(ids:string[]):Promise<unknown>;
 open(route:HostSection,focus?:HomeAttentionFocus):void;back():void;
 onOverview?(overview:PlayerWorldOverview):void;
 scope?:RingsideScope;
};
function notificationAlerts(overview:PlayerWorldOverview):Alert[]{
 const p=overview.promotion,a=p?.attention;
 if(!p||!a)return [];
 const list:Alert[]=[];
 const add=(key:string,kind:Alert["kind"],title:string,copy:string,route:HostSection,
  options:{id?:string;unread?:number;focus?:HomeAttentionFocus;spoiler?:boolean}={})=>{
  const {id,unread=id?1:0,focus,spoiler}=options;
  list.push({key,id,unread,kind,title,copy,route,focus,spoiler});
 };
 if(a.unpreparedShow&&overview.world.phase==="OPEN")
  add("card","Action","Card needs attention","Prepare and confirm your scheduled show.","book");
 const backstageUnread=a.backstageUnreadCount??0;
 if(backstageUnread||a.pendingBackstage)
  add("backstage","Action","Backstage inbox",backstageUnread>0?
   backstageUnread+(backstageUnread===1?" unread message":" unread messages"):"Review pending backstage matters.",
   "backstage",{unread:backstageUnread,focus:backstageUnread>0?"UNREAD":undefined});
 for(const contract of a.contractAlerts??[]){
  if(contract.waiting)continue;
  if(contract.kind==="OUTSIDE_APPROACH"&&contract.responseWeek!==undefined){
   add("contract:"+contract.contractId,"Action",contract.name+" has an outside approach",
    "Reply by World Lock · Y"+(Math.floor(contract.responseWeek/52)+1)+" W"+(contract.responseWeek%52+1),"contracts");
   continue;
  }
  const noDates=contract.kind==="DATES_EXHAUSTED";
  const detail=noDates?contract.nextTermStart==null?"Contract dates exhausted":
   "Current dates exhausted. The agreed term starts in Year "+(Math.floor(contract.nextTermStart/52)+1)+
    ", Week "+(contract.nextTermStart%52+1)+".":contract.weeksRemaining<=1?
   "Contract expires this week":contract.weeksRemaining+" weeks remaining";
  add("contract:"+contract.contractId,"Action",contract.name,detail,"contracts",
   {focus:noDates?undefined:"EXPIRING"});
 }
 if(a.expiringTalent&&!a.contractAlerts?.length)
  add("expiry","Action","Contract renewals","Review expiring deals.","contracts",{focus:"EXPIRING"});
 if(a.pendingContractOffers)
  add("offers","Action","Contract negotiations","Review pending offers.","contracts",{focus:"PENDING"});
 if(a.kpClaimAvailable)add("kp","Action","Kayfabe Points available","Claim your certified weekly reward.","wallet");
 if(a.unseenLegends)add("legend","Moment","New Legend discovery",a.unseenLegends+" unseen discoveries.","legends");
 for(const bid of a.marketResults??[]){
  const staff=bid.category==="STAFF";
  const name=staff?bid.name:COMMERCIAL_COMPANIES[bid.name]?.name??bid.name;
  const result=bid.status==="SIGNED"?"Agreement signed":
   bid.status==="EXPIRED"?"Offer expired":"Offer unavailable at settlement";
  add(bid.id,"Results",name,result,staff?"staff":"commercials",{id:bid.id});
 }
 for(const x of a.offerResults??[])
  add(x.id,"Results",x.name+(x.renewal?" · Renewal":" · Contract"),
   x.status==="ACCEPTED"?"Offer accepted":x.counteroffer?"Counteroffer received":"Offer rejected","contracts",{id:x.id});
 for(const x of a.dateDecisions??[])
  add(x.id,"Results",x.name+" · Dates",x.status==="ACCEPTED"?"Extra dates accepted":"Extra dates declined","contracts",{id:x.id});
 for(const x of a.injuryNews??[])
  add(x.id,"Moment",x.name+" · Injury",x.severity.toLowerCase()+" · "+x.originalWeeksOut+" weeks estimated","roster",{id:x.id,spoiler:true});
 for(const x of a.medicalClearances??[])
  add(x.id,"Moment",x.name+" · Cleared","Medical clearance recorded","roster",{id:x.id,spoiler:true});
 for(const x of a.titleNews??[])
  add(x.id,"Moment",x.titleName,x.winnerName+" · Championship result","championships",{id:x.id,spoiler:true});
 for(const x of a.backstageResults??[])
  add(x.id,"Results",x.name+" · Promise",x.status.toLowerCase(),"backstage",{id:x.id});
 for(const x of a.businessUpdates??[]){
  if(x.kind==="COMMERCIAL_EXPIRED"||((overview.world.year-x.year)*52+overview.world.week-x.week)>2)continue;
  add(x.id,"Results",x.kind.replaceAll("_"," "),
   [x.before,x.after].filter(Boolean).join(" → ")||"Published business update","business",{id:x.id});
 }
 for(const x of a.worldStories??[])
  add("world:"+x.eventId,"Moment",x.personName??x.promotionName??"World update",
   x.kind.replaceAll("_"," ").toLowerCase(),"news",{spoiler:true});
 if(p.latestShows?.length){
  const latest=p.latestShows[0]!;
  add("results:"+latest.year+":"+latest.week,"Results","Certified show results",
   p.latestShows.length+(p.latestShows.length===1?" completed show":" completed shows"),"results");
 }
 return list;
}
export function unreadNotificationCount(overview:PlayerWorldOverview){
 return notificationAlerts(overview).reduce((count,alert)=>count+alert.unread,0);
}
export function mountNotifications(root:HTMLElement,port:NotificationsPort){
 let overview=port.initial,filter="All",busy=false,error="";
 let revealedPeriodKey:string|null=null;
 let refreshSequence=0;
 async function mark(ids:string[]){
  if(busy||!ids.length)return;
  refreshSequence++;busy=true;error="";draw();
  try{
   await port.dismiss(ids);
   removeReadAttention(overview,ids);
   port.onOverview?.(overview);
  }catch(e){error=e instanceof Error?e.message:"Could not mark updates read";}
  finally{busy=false;draw();}
 }
 function draw(){
  root.classList.add("ppw-v22-control");
  root.replaceChildren(controlBar(port.back),
   controlHero("YOUR PROMOTION","NOTIFICATIONS","Decisions, updates and certified results."));
  const tabs=el("nav","ct-tabs");
  tabs.setAttribute("aria-label","Notification filters");
  for(const label of ["All","Unread","Action","Moment","Results"]){
   const b=button(label,()=>{filter=label;draw();
    root.querySelector<HTMLButtonElement>('.ct-tabs [aria-pressed="true"]')?.focus({preventScroll:true});
   });
   b.setAttribute("aria-pressed",String(label===filter));tabs.append(b);
  }
  root.append(tabs);
  const panel=el("section","ct-panel");
  panel.append(el("h2","","Inbox"));
  const all=notificationAlerts(overview);
  const dismissible=all.flatMap(item=>item.id?[item.id]:[]);
  const markAll=button(dismissible.length>10?"Mark 10 read":"Mark all read",
   ()=>void mark(dismissible.slice(0,10)));
  markAll.disabled=busy||!dismissible.length;
  markAll.classList.add("ct-mark-all");
  markAll.title="Completed updates can be marked read. Active decisions remain until resolved.";
  panel.append(markAll);
  if(error)panel.append(el("p","ct-alert",error));
  const shown=all.filter(x=>filter==="All"||filter==="Unread"&&x.unread>0||x.kind===filter);
  const postShowPeriod=publishedPostShowPeriod(overview);
  const periodKey=postShowPeriod?
   postShowPeriod.publishedYear+":"+postShowPeriod.publishedWeek+":"+
   postShowPeriod.worldYear+":"+postShowPeriod.worldWeek:null;
  const revealPostShow=postShowPeriod!==null&&(port.scope?
   readPostShowUpdatesRevealed(port.scope,postShowPeriod):
   revealedPeriodKey===periodKey);
  if(!revealPostShow&&shown.some(x=>x.spoiler))panel.append(button("Reveal post-show updates",()=>{
   if(!postShowPeriod)return;
   if(port.scope)writePostShowUpdatesRevealed(port.scope,postShowPeriod,true);
   else revealedPeriodKey=periodKey;
   draw();
   root.querySelector<HTMLElement>(".ct-post-show-update button")?.focus();
  }));
  for(const x of shown){
   if(x.spoiler&&!revealPostShow)continue;
   const row=el("article","ct-row"),copy=el("div");
   if(x.spoiler)row.classList.add("ct-post-show-update");
   row.dataset.notice=x.key;
   copy.append(el("strong","",x.title),el("small","",(x.unread?"Unread":x.kind)+" · "+x.copy));
   row.append(copy,button("Open",()=>port.open(x.route,x.focus)));
   if(x.id){
    const read=button("Read",()=>void mark([x.id!]));
    read.disabled=busy;read.setAttribute("aria-label","Mark "+x.title+" read");row.append(read);
   }
   panel.append(row);
  }
  if(!shown.length)panel.append(el("p","ct-muted","No notifications in this selection."));
  root.append(panel);
 }
 draw();
 const sequence=++refreshSequence;
 void port.load().then(data=>{
  if(!root.isConnected||sequence!==refreshSequence)return;
  const next=data as PlayerWorldOverview;
  if(next?.promotion){overview=next;port.onOverview?.(overview);draw();}
 }).catch(e=>{
  if(root.isConnected&&sequence===refreshSequence){
   error=e instanceof Error?e.message:"Unable to refresh notifications";draw();
  }
 });
}
