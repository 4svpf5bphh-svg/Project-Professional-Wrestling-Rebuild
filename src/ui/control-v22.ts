/** Shared V22 control layout. Existing authenticated ports remain authoritative. */
import "./control-v22.css";
import {COMMERCIAL_COMPANIES} from "../domain/commercial-offers.js";
import type {PlayerWorldOverview} from "../db/player-world-overview.js";
import type {HostSection} from "../web/host-navigation.js";
const el=(tag:string,cls="",label="")=>{const n=document.createElement(tag);n.className=cls;n.textContent=label;return n;};
const button=(label:string,fn:()=>void,cls="ct-btn")=>{const n=el("button",cls,label) as HTMLButtonElement;n.type="button";n.onclick=fn;return n;};
export function controlBar(back:()=>void,tag="ACCESS & CONTROL"){const bar=el("div","ct-head");bar.append(button("‹ Back",back),el("span","","PPW / "+tag),el("strong","","V22"));return bar;}
export function controlHero(kicker:string,title:string,description:string,accessibleTitle=title.replaceAll("\n"," ")){const hero=el("section","ct-hero");const h=el("h1");const lines=title.split("\n");lines.forEach((line,i)=>{if(i)h.append(document.createElement("br"));h.append(document.createTextNode(line));});h.setAttribute("aria-label",accessibleTitle);hero.append(el("span","ct-kicker",kicker),h,el("p","",description));return hero;}
type Alert={key:string;id?:string;unread:boolean;kind:"Action"|"Moment"|"Results";title:string;copy:string;route:HostSection};
type NotificationsPort={initial:PlayerWorldOverview;load():Promise<unknown>;dismiss(ids:string[]):Promise<unknown>;open(route:HostSection):void;back():void;onUnread?(count:number):void};
function notificationAlerts(overview:PlayerWorldOverview):Alert[]{
  const p=overview.promotion,a=p?.attention;if(!p||!a)return [];
  const list:Alert[]=[];const add=(key:string,kind:Alert["kind"],title:string,copy:string,route:HostSection,id?:string,unread=Boolean(id))=>list.push({key,id,kind,title,copy,route,unread});
  if(a.unpreparedShow)add("card","Action","Card needs attention","Prepare and submit your scheduled show.","planner");
  if(a.backstageUnreadCount||a.pendingBackstage)add("backstage","Action","Backstage inbox",(a.backstageUnreadCount??0)>0?a.backstageUnreadCount+" unread messages":"Review pending backstage matters.","backstage",undefined,(a.backstageUnreadCount??0)>0);
  for(const x of a.contractAlerts??[])add("contract:"+x.contractId,"Action",x.name,x.kind==="DATES_EXHAUSTED"?"Contract dates exhausted":x.weeksRemaining+" weeks remaining","contracts");
  if(a.expiringTalent&&!a.contractAlerts?.length)add("expiry","Action","Contract renewals","Review expiring deals.","contracts");
  if(a.pendingContractOffers)add("offers","Action","Contract negotiations","Review pending offers.","contracts");
  if(a.kpClaimAvailable)add("kp","Action","Kayfabe Points available","Claim your certified weekly reward.","wallet");
  if(a.unseenLegends)add("legend","Moment","New Legend discovery",a.unseenLegends+" unseen discoveries.","legends");
  for(const bid of a.marketResults??[]){
   const staff=bid.category==="STAFF";
   const name=staff?bid.name:COMMERCIAL_COMPANIES[bid.name]?.name??bid.name;
   const result=bid.status==="SIGNED"?"Agreement signed":
    bid.status==="EXPIRED"?"Offer expired":"Offer unavailable at settlement";
   add(bid.id,"Results",name,result,staff?"staff":"commercials",bid.id);
  }
  for(const x of a.offerResults??[])add(x.id,"Results",x.name+(x.renewal?" · Renewal":" · Contract"),x.status==="ACCEPTED"?"Offer accepted":"Offer rejected","contracts",x.id);
  for(const x of a.dateDecisions??[])add(x.id,"Results",x.name+" · Dates",x.status==="ACCEPTED"?"Extra dates accepted":"Extra dates declined","contracts",x.id);
  for(const x of a.injuryNews??[])add(x.id,"Moment",x.name+" · Injury",x.severity.toLowerCase()+" · "+x.originalWeeksOut+" weeks estimated","roster",x.id);
  for(const x of a.medicalClearances??[])add(x.id,"Moment",x.name+" · Cleared","Medical clearance recorded","roster",x.id);
  for(const x of a.titleNews??[])add(x.id,"Moment",x.titleName,x.winnerName+" · Championship result","championships",x.id);
  for(const x of a.backstageResults??[])add("promise:"+x.id,"Results",x.name+" · Promise",x.status.toLowerCase(),"backstage");
  for(const x of a.businessUpdates??[])if(x.kind!=="COMMERCIAL_EXPIRED"&&((overview.world.year-x.year)*52+overview.world.week-x.week)<=2)add(x.id,"Results",x.kind.replaceAll("_"," "),[x.before,x.after].filter(Boolean).join(" → ")||"Published business update","business",x.id);
  for(const x of a.worldStories??[])add("world:"+x.eventId,"Moment",x.personName??x.promotionName??"World update",x.kind.replaceAll("_"," ").toLowerCase(),"news");
  if(p.latestShows?.length)add("results:"+overview.world.year+":"+overview.world.week,"Results","Certified show results",p.latestShows.length+" completed show(s)","results");
  return list;
 }
export function unreadNotificationCount(overview:PlayerWorldOverview){
 return notificationAlerts(overview).filter(alert=>alert.unread).length;
}
export function mountNotifications(root:HTMLElement,port:NotificationsPort){
 let overview=port.initial,filter="All",busy=false,error="";
 const reviewed=new Set<string>();

 async function mark(ids:string[]){if(busy||!ids.length)return;busy=true;error="";draw();try{await port.dismiss(ids);for(const id of ids)reviewed.add(id);}catch(e){error=e instanceof Error?e.message:"Could not mark updates read";}finally{busy=false;draw();}}
 function draw(){root.classList.add("ppw-v22-control");root.replaceChildren(controlBar(port.back),controlHero("YOUR PROMOTION / ATTENTION","NOTIFICATIONS","One place to find the matters that need your attention."));
  const tabs=el("nav","ct-tabs");tabs.setAttribute("aria-label","Notification filters");for(const label of ["All","Unread","Action","Moment","Results"]){const b=button(label,()=>{filter=label;draw();});b.setAttribute("aria-pressed",String(label===filter));tabs.append(b);}root.append(tabs);
  const panel=el("section","ct-panel");panel.append(el("h2","","Inbox"));const all=notificationAlerts(overview);port.onUnread?.(all.filter(x=>x.unread&&!reviewed.has(x.key)).length);const dismissible=all.filter(x=>x.id&&!reviewed.has(x.key)).map(x=>x.id!).slice(0,10);
  const markAll=button("Mark all read",()=>void mark(dismissible));markAll.disabled=busy||!dismissible.length;markAll.classList.add("ct-mark-all");markAll.title="Completed updates can be marked read. Active decisions remain until resolved.";panel.append(markAll);
  if(error)panel.append(el("p","ct-alert",error));
  const shown=all.filter(x=>filter==="All"||filter==="Unread"&&x.unread&&!reviewed.has(x.key)||x.kind===filter);
  for(const x of shown){const row=el("article","ct-row");const copy=el("div");copy.append(el("strong","",x.title),el("small","",(reviewed.has(x.key)?"Read":x.unread?"Unread":x.kind)+" · "+x.copy));const open=button("Open",()=>port.open(x.route));row.append(copy,open);if(x.id&&!reviewed.has(x.key)){const read=button("Read",()=>void mark([x.id!]));read.disabled=busy;read.setAttribute("aria-label","Mark "+x.title+" read");row.append(read);}panel.append(row);}
  if(!shown.length)panel.append(el("p","ct-muted","No notifications in this selection."));
  root.append(panel);
 }
 draw();
 void port.load().then(data=>{if(!root.isConnected)return;const next=data as PlayerWorldOverview;if(next?.promotion){overview=next;draw();}}).catch(e=>{if(root.isConnected){error=e instanceof Error?e.message:"Unable to refresh notifications";draw();}});
}
