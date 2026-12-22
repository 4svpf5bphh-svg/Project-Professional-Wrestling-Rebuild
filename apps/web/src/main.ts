import {mentorVisit,mentorSubscreen} from "./right-hand-guidance.js";
import type {GuidanceAction,GuidancePreferences} from "../../../src/domain/right-hand-guidance.js";
import {chooseRightHand,setActiveRightHand,showRightHandHistory} from "../../../src/ui/right-hand.js";
import type {RightHandBrief,RightHandPreference} from "../../../src/domain/right-hand.js";
import {mountWorldHomePage} from "../../../src/web/home-browser.js";
import "./workspace-styles.js";
import {consumeProgrammeFocus,consumeBackstageRivalryFocus,consumeBackstageStoryFocus,
 consumeBookingFocus,clearBookingFocus,consumeProgrammeBookingFocus,
 consumeTitleChallengeFocus,clearTitleChallengeFocus,type ProgrammeBookingFocus}
 from "../../../src/web/workspace-focus.js";
import {HOST_SECTIONS,HOST_PRIMARY_NAV,HOST_MORE_GROUPS,navTabForSection,readHostSection,hostSectionHash,
 type HostSection,type HostNavTab,contractAttentionHash,readContractFocus,
 plannerCardHash,backstageUnreadHash,businessRatingsHash,bookingHistoryState,readBookingHistory,
 type HomeAttentionFocus,legendsVaultHash,readBookingProgrammeFocus,resultsHistoryState,readResultsHistory}
 from "../../../src/web/host-navigation.js";
import {createCardClient,type CardSessionScope,type WorldPosition} from "../../../src/web/card-client.js";
import {clearLegendRevealPortal} from "../../../src/ui/legend-reveal-portal.js";
import type {LegendsVaultView} from "../../../src/ui/legends-vault.js";
import {requireSuccessfulPromotionClaim} from "../../../src/web/promotion-claim-feedback.js";
import "../screen.css";
import "../polish.css";
import "../arena.css";
import "../broadcast-art.css";
import "../presentation-recovery.css";
import "../graphic-collections.css";
import "../type-led.css";
import "../bottom-navigation.css";
import "../ringside-editorial.css";
import "../phase16.css";
import {promotionBrand} from "../../../src/ui/broadcast-identity.js";
import {createPromotionLogo,fictionalPromotionLogoSources} from "../../../src/ui/promotion-logo.js";

import "../ppw-brand.css";
import "../promoter-journey.css";
import "../premium-controls.css";
import "../arena-pulse-shell.css";
import "../arena-pulse-production.css";
import "../arena-pulse-cinematic.css";
import "../arena-pulse-broadcast.css";
import "../arena-pulse-management.css";
import "../arena-pulse-world.css";
import "../arena-pulse-talent-v22.css";
import "../arena-pulse-creative-v22.css";
import "../arena-pulse-management-v22.css";
import "../arena-pulse-rivalry.css";
import "../arena-pulse-login.css";
import "../../../src/ui/choice-dialog.css";
import "../../../src/ui/legacy-artwork.css";
import "../../../src/ui/promoter-dossier.css";
import {managementArtwork} from "../../../src/ui/v22-management-art.js";
import {closeCinematic,cinematicPreferences,cinematicsEnabled,playCinematic} from "../../../src/ui/cinematic-player.js";
import {guideStep,qualifiesForFirstShow,renderFirstShowGuide,type FirstShowProgress,type FirstShowStep} from "./first-show-guide.js";
import {readRingsideProgress} from "../../../src/ui/ringside-progress.js";
import {controlBar,controlHero,mountNotifications,unreadNotificationCount} from "../../../src/ui/control-v22.js";
import type {PlayerWorldOverview} from "../../../src/db/player-world-overview.js";
import type {AvailablePromotion} from "../../../src/db/available-promotions.js";
import {commercialCompanyName} from "../../../src/domain/commercial-offers.js";
import {formatDollars} from "../../../src/ui/money-format.js";
import {confirmAction} from "../../../src/ui/confirm-action.js";

type SessionView={
 guidance?:GuidancePreferences;
 accessGeneration?:number;controlTenure?:string|null;
 worldId:string;playerId:string;ownerName?:string|null;csrfToken:string;
 overview:PlayerWorldOverview;
 canManualAdvance?:boolean;canAiBenchmark?:boolean;phoneKey?:string|null;
 canManageInvitations?:boolean;canLeaveWorld?:boolean;
 unseenLegendReveal?:boolean;
 availablePromotions:AvailablePromotion[];
};
const game=document.querySelector<HTMLElement>("#game")!;
const account=document.querySelector<HTMLElement>("#account")!;
const navigation=document.querySelector<HTMLElement>("#navigation")!;
let session:SessionView|null=null;
let pendingLegends:LegendsVaultView|null=null;
let confirmedOwnerName:{playerId:string;displayName:string}|null=null;
// Latest session wins when overlapping requests complete out of order.
let sessionReadSequence=0;
let worldPosition:WorldPosition|null=null;
let shellWeekIndex=0;
let lastRevisionCheck=-Infinity;
let revisionProbe:Promise<boolean>|null=null;
let routeSequence=0;
// Rapid adjacent taps share a recent check. Idle time schedules no work.
const revisionCheckInterval=1500;
let drawerExpanded=false;

// Private one-shot navigation target; no wrestler IDs in URLs or storage.
let pendingBackstageThread:{personId:string;conversationId?:string;topic?:"REST"|"GIMMICK"}|null=null;
let backstageReturnSection:HostSection="home";
// Annotate only authenticated, same-promotion host entries. Preserve private
// booking/results state and never navigate back out of PPW on a direct link.
let hostVisit:{scope:string;depth:number;id:number}|null=null;
let hostVisitSequence=0;
const hostScroll=new Map<number,number>();
let cancelScrollRestore=()=>{};
history.scrollRestoration="manual";

function restoreHostScroll(root:HTMLElement,top:number){
 window.scrollTo(0,top);
 if(window.scrollY>=top-2)return;
 const stop=()=>{
  observer.disconnect();
  window.removeEventListener("touchstart",stop);
  window.removeEventListener("wheel",stop);
  window.removeEventListener("keydown",stop);
  if(cancelScrollRestore===stop)cancelScrollRestore=()=>{};
 };
 const observer=new ResizeObserver(()=>{
  if(!root.isConnected){stop();return;}
  window.scrollTo(0,top);
  if(window.scrollY>=top-2)stop();
 });
 observer.observe(root);
 window.addEventListener("touchstart",stop,{once:true,passive:true});
 window.addEventListener("wheel",stop,{once:true,passive:true});
 window.addEventListener("keydown",stop,{once:true});
 cancelScrollRestore=stop;
}
function markHostVisit(){
 if(!session?.overview.promotion)return;
 const scope=JSON.stringify([session.worldId,session.playerId,session.overview.promotion.id,
  session.accessGeneration,session.controlTenure]);
 const state=history.state??{};
 const saved=state.ppwHostVisit;
 if(saved?.scope===scope&&Number.isSafeInteger(saved.depth)&&saved.depth>=0&&
  Number.isSafeInteger(saved.id)&&saved.id>0){
  hostVisitSequence=Math.max(hostVisitSequence,saved.id);
  hostVisit={scope,depth:saved.depth,id:saved.id};return;
 }
 hostVisit={scope,depth:hostVisit?.scope===scope?hostVisit.depth+1:0,id:++hostVisitSequence};
 history.replaceState({...state,ppwHostVisit:hostVisit},"",location.href);
}
function returnToPreviousScreen(fallback:HostSection="home"){
 if(hostVisit&&hostVisit.depth>0){history.back();return;}
 openSection(fallback);
}
let pendingDelegation=false;
let lastRenderedSection:HostSection|null=null;
type DeskModule=typeof import("../../../src/web/card-browser.js");
type BookingController=NonNullable<Awaited<ReturnType<DeskModule["mountBookingPage"]>>>;
let desks:DeskModule|undefined;
type BookingWorkspace={key:string;root:HTMLElement;dirty:boolean;scroll:number;
 controller?:BookingController};
let bookingWorkspace:BookingWorkspace|null=null;
const suspendedBookings=new Map<string,BookingWorkspace>();
const retainedVisits=new Map<number,{section:HostSection;scope:string;root:HTMLElement}>();
function retainWorkspace(view:HTMLElement,section:HostSection){
 if(!hostVisit)return;
 if(retainedVisits.size>=6)retainedVisits.delete(retainedVisits.keys().next().value!);
 retainedVisits.set(hostVisit.id,{section,scope:hostVisit.scope,root:view});
}
const hasUnsavedBooking=()=>bookingWorkspace?.dirty||
 [...suspendedBookings.values()].some(workspace=>workspace.dirty);
function suspendBooking(){
 const workspace=bookingWorkspace;
 bookingWorkspace=null;
 if(!workspace)return;
 if(workspace.dirty){
  workspace.scroll=window.scrollY;
  workspace.controller?.suspend();
  suspendedBookings.set(workspace.key,workspace);
 }else workspace.controller?.destroy();
}
let renderedHash:string|null=null;
const adjacentWorldRoutes=new Set<HostSection>(["industry","promotions","broadcasts","news","records","hall-of-fame","annual-awards","world-moments"]);
let worldWorkspace:{root:HTMLElement;session:SessionView;mounted:ReturnType<DeskModule["mountIndustryPage"]>;enteredAt:number}|null=null;
const adjacentBusinessRoutes=new Set<HostSection>(["business","finances","commercials","business-standing","business-activity","business-events","business-territories"]);
let businessWorkspace:{root:HTMLElement;session:SessionView;mounted:ReturnType<DeskModule["mountBusinessPage"]>;enteredAt:number}|null=null;
function invalidateWorkspaceCaches(freshRoot?:HTMLElement){
 if(worldWorkspace?.root!==freshRoot)worldWorkspace=null;
 if(businessWorkspace?.root!==freshRoot)businessWorkspace=null;
 for(const [id,visit] of retainedVisits)
  if(visit.root!==freshRoot)retainedVisits.delete(id);
}
function observeWorld(position:WorldPosition,freshRoot?:HTMLElement){
 if(worldPosition&&position.revision<worldPosition.revision)return false;
 if(worldPosition&&position.revision>worldPosition.revision)
  invalidateWorkspaceCaches(freshRoot);
 worldPosition=position;
 lastRevisionCheck=performance.now();
 updateShellPeriod(position.year,position.week);
 return true;
}
function checkWorldRevision(current:SessionView,foreground=false){
 if(revisionProbe)return revisionProbe;
 if(!foreground&&performance.now()-lastRevisionCheck<revisionCheckInterval)
  return Promise.resolve(false);
 const sequence=sessionReadSequence;
 const request=(async()=>{
  const active=()=>session===current&&sequence===sessionReadSequence&&!signingOut;
  try{
   const response=await fetch("/api/session?view=revision",{credentials:"same-origin",cache:"no-store",
    signal:AbortSignal.timeout(2500)});
   if(!active())return false;
   if(response.status===401||response.status===403){void loadSession();return false;}
   if(!response.ok)throw new Error("World freshness is unavailable");
   const position=await response.json() as WorldPosition&{
    worldId:string;playerId:string;promotionId:string|null;accessGeneration?:number;controlTenure?:string|null
   };
   if(!active())return false;
   if(position.worldId!==current.worldId||position.playerId!==current.playerId||
    position.promotionId!==current.overview.promotion?.id||
    position.accessGeneration!==current.accessGeneration||position.controlTenure!==current.controlTenure){
    void loadSession();return false;
   }
   if(!Number.isSafeInteger(position.revision)||position.revision<0||
    !Number.isSafeInteger(position.year)||position.year<1||
    !Number.isSafeInteger(position.week)||position.week<1||position.week>52)
    throw new Error("Invalid World position");
   const changed=!worldPosition||position.revision>worldPosition.revision;
   observeWorld(position);
   return changed;
  }catch{
   if(!active())return false;
   invalidateWorkspaceCaches();
   return true;
  }
 })();
 revisionProbe=request;
 void request.finally(()=>{if(revisionProbe===request)revisionProbe=null;});
 return request;
}
function canReuseIndustry(section:HostSection,maxAge=60_000){
 return !!worldWorkspace&&adjacentWorldRoutes.has(section)&&worldWorkspace.session===session&&
  worldWorkspace.root.isConnected&&worldWorkspace.root.classList.contains("ppw-industry")&&
  Date.now()-worldWorkspace.enteredAt<maxAge&&worldWorkspace.mounted.canNavigate();
}
function canReuseBusiness(section:HostSection,maxAge=30_000){
 return !!businessWorkspace&&adjacentBusinessRoutes.has(section)&&location.hash!==businessRatingsHash&&
  businessWorkspace.session===session&&businessWorkspace.root.isConnected&&
  businessWorkspace.root.classList.contains("ppw-business")&&
  Date.now()-businessWorkspace.enteredAt<maxAge&&businessWorkspace.mounted.canNavigate();
}
function canReuseWorkspace(section:HostSection,maxAge?:number){
 const visit=retainedVisits.get(history.state?.ppwHostVisit?.id);
 return canReuseIndustry(section,maxAge)||canReuseBusiness(section,maxAge)||
  visit?.section===section&&visit.scope===hostVisit?.scope;
}
const el=(tag:string,cls="",value="")=>{
 const x=document.createElement(tag);x.className=cls;x.textContent=value;return x;
};
/** Reuse the approved Arena Pulse launch mark and the existing compact shell logo. */
function ppwLogo(cls:string,variant:"launch"|"header"="launch"){
 const img=document.createElement("img");img.className=cls;
 img.src=variant==="header"?"/branding/ppw-showcase-header.webp":
  "/branding/arena-pulse/launch-logo.svg";
 img.alt="PPW";
 img.decoding="async";return img;
}
const button=(label:string,action:()=>void)=>{
 const b=el("button","ppw-access-button",label) as HTMLButtonElement;
 b.type="button";b.onclick=action;return b;
};
function showError(target:HTMLElement,message:string){
 target.querySelector(":scope > .ppw-access-error")?.remove();
 const x=el("p","ppw-access-error",message);x.setAttribute("role","alert");
 target.prepend(x);
}
async function command(path:string,body:Record<string,unknown>,csrfToken?:string){
 const r=await fetch(path,{method:"POST",credentials:"same-origin",
  headers:{"content-type":"application/json",
   ...(csrfToken?{"x-ppw-csrf":csrfToken}:{})},
  body:JSON.stringify(body)});
 if(!r.ok){
  const payload=await r.json().catch(()=>({error:""})) as {error?:string};
  throw new Error(typeof payload.error==="string"&&payload.error.trim()?
   payload.error.slice(0,240):r.status===401?"Invalid player sign-in":
    r.status===429?"Too many requests. Try again later.":
    "Request rejected. Review and try again.");
 }
 return r.json();
}

/** Even a successful HTTP response can contain a rejected World command.
 * Never advance from an unclaimed promotion into private workspaces.
 */
function commandAccepted(result:unknown){
 return !!result&&typeof result==="object"&&
  ["APPLIED","REPLAYED"].includes(String((result as {status?:unknown}).status));
}
/** Mobile shell is independent of the workspace root and remains accessible. */
function openSection(section:HostSection,focus?:HomeAttentionFocus,personId?:string,conversationId?:string,topic?:"REST"|"GIMMICK"){
 const wasDrawerOpen=drawerExpanded;
 drawerExpanded=false;
 if(section==="backstage"){
   const previous=readHostSection(location.hash);
   if(previous!=="backstage")backstageReturnSection=previous;
  }
  pendingBackstageThread=section==="backstage"&&personId?{personId,conversationId,topic}:null;
 const target=section==="contracts"&&(focus==="EXPIRING"||focus==="PENDING")?
  contractAttentionHash(focus):
  section==="planner"&&focus==="CARD"?plannerCardHash:
  section==="backstage"&&focus==="UNREAD"?backstageUnreadHash:
  hostSectionHash(section);
 if(location.hash!==target)location.hash=target;
 else if(section==="results"&&session?.overview.promotion&&
  readResultsHistory(history.state,session.worldId,session.overview.promotion.id)){
  history.pushState(null,"",target);
  renderSection(true);
 }else if(pendingBackstageThread)renderSection(true);
 else{
  renderNavigation(section);
  if(wasDrawerOpen)game.querySelector<HTMLElement>(".ppw-workspace")?.focus({preventScroll:true});
 }
}

/** One private browser-history entry per show; reloading the same entry keeps
 * its exact card, including a second PPV. World and promotion must still match.
 * No player, contract, or show identity appears in the shareable URL.
 */
function openBooking(showId:string,focus?:ProgrammeBookingFocus|null,replaceEntry=false){
 if(!session?.overview.promotion)return;
 const worldId=session.worldId,promotionId=session.overview.promotion.id;
 const validFocus=focus&&focus.worldId===worldId&&
  focus.promotionId===promotionId?focus:null;
 const state=bookingHistoryState(worldId,promotionId,showId,validFocus);
 if(location.hash===plannerCardHash)
  history.replaceState(history.state,"",hostSectionHash("planner"));
 if(replaceEntry)
  history.replaceState({...history.state,...state},"",hostSectionHash("card"));
 else history.pushState(state,"",hostSectionHash("card"));
 renderSection(true);
}

/** Small, self-contained 24px icons; no emoji fonts, image fetches or runtime dependency. */
function departmentIcon(name:HostNavTab):SVGSVGElement{
 const paths:Record<HostNavTab,string[]>={
  home:["M2 11 12 3l10 8","M5 10v11h14V10","M10 21v-6h4v6"],
  world:["M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Z","M2 12h20","M12 2a15.3 15.3 0 0 1 0 20","M12 2a15.3 15.3 0 0 0 0 20"],
  roster:["M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2","M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z","M22 21v-2a4 4 0 0 0-3-3.87","M16 3.13a4 4 0 0 1 0 7.75"],
  book:["M8 2v4","M16 2v4","M3 10h18","M5 4h14a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z","M8 14h3","M8 18h3","M15 14h2"],
  more:["M5 12h.01","M12 12h.01","M19 12h.01"]
 };
 const ns="http://www.w3.org/2000/svg";
 const svg=document.createElementNS(ns,"svg");
 svg.setAttribute("viewBox","0 0 24 24");svg.setAttribute("width","25");svg.setAttribute("height","25");
 svg.setAttribute("fill","none");svg.setAttribute("stroke","currentColor");
 svg.setAttribute("stroke-width",name==="more"?"3":"1.85");svg.setAttribute("stroke-linecap","round");
 svg.setAttribute("stroke-linejoin","round");svg.setAttribute("aria-hidden","true");
 svg.classList.add("ppw-department-icon");
 for(const d of paths[name]){const path=document.createElementNS(ns,"path");path.setAttribute("d",d);svg.append(path);}
 return svg;
}
function accountGlyph(kind:"profile"|"bell"){
 const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");
 svg.setAttribute("viewBox","0 0 24 24");svg.setAttribute("fill","none");
 svg.setAttribute("stroke","currentColor");svg.setAttribute("stroke-width","1.7");
 svg.setAttribute("stroke-linecap","round");svg.setAttribute("stroke-linejoin","round");
 svg.setAttribute("aria-hidden","true");
 for(const d of kind==="bell"?["M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9","M10 21h4"]:
  ["M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z","M4 21v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2Z"]){
  const p=document.createElementNS(svg.namespaceURI,"path");p.setAttribute("d",d);svg.append(p);
 }
 return svg;
}
function periodLabel(year:number,week:number,preparation?:number){
 return preparation?"Preparation · Week 1 opens next":"Season "+year+" · Week "+week;
}
function updateShellPeriod(year:number,week:number){
 const index=(year-1)*52+week;
 if(index<shellWeekIndex)return;
 shellWeekIndex=index;
 const line=account.querySelector<HTMLElement>(".ppw-shell-brand small");
 if(line&&session)line.textContent=(session.ownerName?session.ownerName+" · ":"")+
  "Y"+year+" W"+week+" · "+session.overview.world.name;
 const period=account.querySelector<HTMLElement>(".ppw-v22-period");
 if(period)period.textContent=periodLabel(year,week,session?.overview.world.preparationWeek);
}
function updateShellUnread(overview:PlayerWorldOverview,count=unreadNotificationCount(overview)){
 const control=account.querySelector<HTMLButtonElement>(".ppw-shell-inbox");
 if(!control)return;
 const badge=control.querySelector<HTMLElement>(".ppw-shell-unread");
 if(badge){
  badge.hidden=!(typeof count==="number"&&count>0);
  badge.textContent=count>99?"99+":count>0?String(count):"";
 }
 control.setAttribute("aria-label",typeof count==="number"&&count>0?
  "Notifications · "+count+(count===1?" unread item":" unread items"):"Open notifications");
}
function closeAccountProfile(){
 const dialog=document.querySelector<HTMLDialogElement>("#ppw-account-profile");
 if(dialog?.open)dialog.close();
 dialog?.remove();
}
function chooseAssistant(){
 const current=session,promotion=current?.overview.promotion;
 if(!current||!promotion||document.querySelector(".ppw-right-hand-dialog[open]"))return;
 const call=createCardClient({worldId:current.worldId,promotionId:promotion.id,
  csrfToken:current.csrfToken,showId:""});
 chooseRightHand(promotion.rightHand,async(preference:RightHandPreference)=>{
  const saved=await call("setRightHand",preference) as RightHandPreference;
  if(session!==current)return;
  promotion.rightHand={...saved,items:[],weekIndex:(current.overview.world.year-1)*52+current.overview.world.week-1};
  setActiveRightHand(saved.character);
  const updated=await call("overview").catch(()=>null) as PlayerWorldOverview|null;
  if(session!==current)return;
  if(updated?.promotion?.id===promotion.id&&observeWorld(updated.world)){
   current.overview=updated;
   setActiveRightHand(updated.promotion.rightHand?.character??saved.character);
   updateShellUnread(updated);
  }
  if(["home","settings"].includes(readHostSection(location.hash)))
   renderSection(false,current.overview);
 });
}
function openAssistantHistory(){
 const current=session,promotion=current?.overview.promotion;
 if(!current||!promotion||document.querySelector(".ppw-right-hand-dialog[open]"))return;
 const call=createCardClient({worldId:current.worldId,promotionId:promotion.id,
  csrfToken:current.csrfToken,showId:""});
 showRightHandHistory(async()=>await call("rightHandHistory") as RightHandBrief[]);
}

function openAccountProfile(){
 if(!session?.overview.promotion||session.overview.membership!=="ACTIVE"||session.ownerName===null)return;
 if(document.querySelector("#ppw-account-profile")||drawerExpanded)return;
 const promotion=session.overview.promotion;
 const current=session,sequence=sessionReadSequence;
 const dialog=document.createElement("dialog");
 let promotionRenamed=false;
 dialog.id="ppw-account-profile";dialog.classList.add("ppw-v22-account");dialog.setAttribute("aria-labelledby","ppw-account-profile-title");
 const top=el("header","ppw-pulse-profile-head");
 const close=button("‹ Back",()=>dialog.close());close.setAttribute("aria-label","Close");
 close.className="ppw-pulse-secondary";
 const title=el("h1","","Promoter profile");title.id="ppw-account-profile-title";
 top.className="ct-head";top.append(close,el("span","","PPW / ACCESS & CONTROL"));
 const hero=controlHero("YOUR WORLD / ACCOUNT","PROMOTER\nPROFILE","Your private identity and presentation preferences.","Promoter profile");hero.querySelector("h1")!.id=title.id;
 const profile=el("section","ppw-pulse-panel");
 profile.append(el("h2","","Account identity"),
  el("span","ct-kicker","SIGNED-IN ACCOUNT"),el("strong","ct-profile-name",current.ownerName??promotion.name),
  el("p","",promotion.name+" · "+current.overview.world.name+" · Y"+current.overview.world.year+" W"+current.overview.world.week));
 const form=document.createElement("form");
 form.className="ppw-access-form";
 const label=el("label","","Display name");label.setAttribute("for","ppw-profile-display-name");
 const name=document.createElement("input");name.id="ppw-profile-display-name";
 name.type="text";name.required=true;name.maxLength=48;name.autocomplete="name";
 name.value=current.ownerName??"";
 const save=document.createElement("button");save.type="submit";save.className="ppw-access-button";
 save.textContent="Save display name";
 const notice=el("p","ppw-pulse-notice");notice.setAttribute("role","status");
 form.append(label,name,save,notice);
 profile.append(form,el("p","","Your private sign-in code and promotion ownership do not change."));
 form.onsubmit=async e=>{
  e.preventDefault();
  if(save.disabled||session!==current||sequence!==sessionReadSequence)return;
  save.disabled=true;notice.textContent="";name.disabled=true;
  profile.querySelector(":scope > .ppw-access-error")?.remove();
  try{
   const result=await command("/api/profile",{action:"SET_NAME",name:name.value.trim()},current.csrfToken) as {displayName?:unknown};
   if(session!==current||sequence!==sessionReadSequence)return;
   if(typeof result.displayName!=="string"||!result.displayName.trim())throw Error("Display name was not confirmed.");
   current.ownerName=result.displayName;confirmedOwnerName={playerId:current.playerId,displayName:result.displayName};
   const line=account.querySelector<HTMLElement>(".ppw-shell-brand small");
   if(line)line.textContent=current.ownerName+" · Y"+current.overview.world.year+" W"+current.overview.world.week+" · "+current.overview.world.name;
   name.value=result.displayName;profile.querySelector(".ct-profile-name")!.textContent=result.displayName;notice.textContent="Display name saved.";
  }catch(error){if(dialog.isConnected)showError(profile,error instanceof Error?error.message:"Name could not be saved");}
  finally{save.disabled=false;name.disabled=false;}
 };
 const settings=el("section","ppw-pulse-panel");
 settings.append(el("h2","","Promotion settings"));
 const rename=document.createElement("form");
 rename.className="ppw-access-form";
 const renameLabel=el("label","","Promotion name") as HTMLLabelElement;
 renameLabel.htmlFor="ppw-profile-promotion-name";
 const promotionName=document.createElement("input");
 promotionName.id=renameLabel.htmlFor;promotionName.type="text";promotionName.required=true;
 promotionName.minLength=3;promotionName.maxLength=56;promotionName.value=promotion.name;
 const savePromotion=document.createElement("button");
 savePromotion.type="submit";savePromotion.className="ppw-access-button";
 savePromotion.textContent="Save promotion name";
 const renameStatus=el("p","ppw-pulse-notice");renameStatus.setAttribute("role","status");
 rename.append(renameLabel,promotionName,savePromotion,renameStatus);
 settings.append(rename);
 rename.onsubmit=async event=>{
  event.preventDefault();
  if(savePromotion.disabled||session!==current||sequence!==sessionReadSequence)return;
  savePromotion.disabled=true;promotionName.disabled=true;
  renameStatus.textContent="";
  settings.querySelector(":scope > .ppw-access-error")?.remove();
  try{
   const result=await command("/api/promotion-identity",{
    action:"RENAME",promotionId:promotion.id,name:promotionName.value.trim()
   },current.csrfToken) as {name?:unknown;changed?:boolean;renamedShows?:{from:string;to:string}[]};
   if(session!==current||sequence!==sessionReadSequence)return;
   if(typeof result.name!=="string")throw new Error("Promotion name could not be confirmed.");
   promotionName.value=result.name;
   const shows=Array.isArray(result.renamedShows)?result.renamedShows:[];
   renameStatus.textContent=result.changed?"Promotion name saved."+
    (shows.length?" Shows renamed: "+shows.map(s=>s.from+" → "+s.to).join(", ")+".":""):"Promotion name unchanged.";
   if(result.changed){
    promotionRenamed=true;
    promotion.name=result.name;
    const brand=account.querySelector(".ppw-shell-brand strong");
    if(brand)brand.textContent=result.name;
   }
  }catch(error){if(dialog.isConnected)showError(settings,error instanceof Error?error.message:"Unable to rename promotion");}
  finally{savePromotion.disabled=false;promotionName.disabled=false;}
 };
 const links=el("section","ppw-pulse-panel");
 links.append(el("h2","","Your account"));
 const wallet=button("KP Wallet",()=>{dialog.close();openSection("wallet");});
 const cosmetics=button("Presentation Studio",()=>{dialog.close();openSection("kayfabe");});
 const achievements=button("Trophy Room",()=>{dialog.close();openSection("achievements");});
 const signout=button("Sign out",()=>void signOut());
 signout.className="ppw-shell-signout ppw-pulse-secondary";
 links.append(wallet,cosmetics,achievements,button("Game Settings",()=>{dialog.close();openSection("settings");}),signout);
 if(current.canManualAdvance||current.canAiBenchmark)links.append(button("Control Room",()=>{dialog.close();openSection("admin");}));
 dialog.append(top,hero,profile,settings,links);
 dialog.addEventListener("close",()=>{
  dialog.remove();
  if(promotionRenamed&&session===current)void loadSession();
 },{once:true});
 document.body.append(dialog);dialog.showModal();close.focus();
}
function sectionLink(label:string,section:HostSection,cls:string){
 const link=document.createElement("a");
 link.href=hostSectionHash(section);
 link.className=cls;link.textContent=label;
 link.onclick=event=>{
  if(event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
  event.preventDefault();openSection(section);
 };
 return link;
}
function decorateTab(tab:HTMLElement,key:HostNavTab,label:string){
 tab.dataset.tab=key;tab.setAttribute("aria-label",label);
 const art=el("span","ppw-bottom-tab-glyph");
 art.append(departmentIcon(key));
 tab.replaceChildren(art,el("span","ppw-bottom-tab-label",label));
}
function renderBottomNavigation(section:HostSection){
 document.querySelector(".ppw-bottom-navigation")?.remove();
 if(!session?.overview.promotion||session.overview.membership!=="ACTIVE")return;
 const bar=el("nav","ppw-bottom-navigation");
 bar.setAttribute("aria-label","Promotion navigation");
 for(const tab of HOST_PRIMARY_NAV){
  // The Book tab stays on the open running order, including its unsaved edits.
  const target=tab.key==="book"&&section==="card"?"card":tab.landing;
  const link=sectionLink(tab.label,target,"ppw-bottom-tab");
  decorateTab(link,tab.key,tab.label);bar.append(link);
 }
 const more=button("More",()=>{
  drawerExpanded=true;renderNavigation(readHostSection(location.hash));
  navigation.querySelector<HTMLButtonElement>(".ppw-nav-drawer-close")?.focus();
 });
 more.className="ppw-bottom-tab";more.setAttribute("aria-haspopup","dialog");
 more.setAttribute("aria-controls","navigation");
 decorateTab(more,"more","More");bar.append(more);
 document.body.append(bar);lastDockScroll=window.scrollY;dockTravel=0;
}
let lastDockScroll=0,dockTravel=0;
window.addEventListener("scroll",()=>{
 const y=Math.max(0,window.scrollY),delta=y-lastDockScroll;lastDockScroll=y;
 const bar=document.querySelector<HTMLElement>(".ppw-bottom-navigation");
 if(!bar||drawerExpanded||document.querySelector("dialog[open],.ppw-card-edit-shade,.ppw-sheet-shade")){dockTravel=0;return;}
 if(y<35){bar.classList.remove("ppw-dock-compact");dockTravel=0;return;}
 if(Math.sign(delta)!==Math.sign(dockTravel))dockTravel=0;
 dockTravel+=delta;
 if(dockTravel>22){bar.classList.add("ppw-dock-compact");dockTravel=0;}
 else if(dockTravel< -18){bar.classList.remove("ppw-dock-compact");dockTravel=0;}
},{passive:true});
function renderNavigation(section:HostSection){
 navigation.replaceChildren();
 document.querySelector("#ppw-drawer-backdrop")?.remove();
 navigation.classList.toggle("ppw-navigation-open",drawerExpanded);
 navigation.hidden=!drawerExpanded;
 document.body.classList.toggle("ppw-drawer-active",drawerExpanded);
 account.inert=game.inert=drawerExpanded;
 const bar=document.querySelector<HTMLElement>(".ppw-bottom-navigation");
 if(bar){
  bar.inert=drawerExpanded;
  const selected=navTabForSection(section);
  for(const tab of bar.querySelectorAll<HTMLElement>("[data-tab]")){
   const active=tab.dataset.tab===(drawerExpanded?"more":selected);
   tab.classList.toggle("ppw-bottom-tab-active",active);
   if(tab instanceof HTMLAnchorElement){
    if(active)tab.setAttribute("aria-current",readHostSection(tab.hash)===section?"page":"location");
    else tab.removeAttribute("aria-current");
   }else tab.setAttribute("aria-expanded",String(drawerExpanded));
  }
 }
 if(!drawerExpanded)return;
 const close=()=>{
  drawerExpanded=false;renderNavigation(section);
  bar?.querySelector<HTMLElement>('[data-tab="more"]')?.focus();
 };
 const backdrop=el("div","ppw-drawer-backdrop");
 backdrop.id="ppw-drawer-backdrop";backdrop.setAttribute("aria-hidden","true");backdrop.onclick=close;
 document.body.append(backdrop);
 const drawer=el("section","ppw-nav-drawer");
 drawer.setAttribute("role","dialog");drawer.setAttribute("aria-modal","true");
 drawer.setAttribute("aria-labelledby","ppw-more-title");
 const head=el("header","ppw-nav-drawer-heading");
 const headingCopy=el("div","ppw-v22-hub-heading");headingCopy.append(el("span","ppw-v22-hub-kicker","PROMOTER’S OFFICE / "+(session?.overview.promotion?.name??"PPW").toUpperCase()));
 const title=el("h2","","Management hub");title.id="ppw-more-title";title.setAttribute("aria-label","More");headingCopy.append(title);head.append(headingCopy);
 const closeButton=button("×",close);
 closeButton.className="ppw-nav-drawer-close";
 closeButton.setAttribute("aria-label","Close menu");
 head.append(closeButton);drawer.append(head);
 const search=el("div","ppw-v22-hub-search");const input=document.createElement("input");input.type="search";input.placeholder="Find a department or tool";input.setAttribute("aria-label","Search management destinations");search.append(el("span","ppw-v22-search-icon"),input);drawer.append(search);
 const essentials=el("div","ppw-v22-hub-essentials");
 const sectionHead=(label:string,caption:string)=>{const line=el("div","ppw-v22-hub-sectionhead");line.append(el("strong","",label),el("small","",caption));return line;};
 essentials.append(sectionHead("QUICK ACCESS","Weekly essentials"));
 const quick=el("div","ppw-v22-hub-quick");
 for(const [id,label,glyph] of [["backstage","Backstage","☷"],["results","Last show","▣"],["finances","Finances","$"]] as const){const shortcut=button("",()=>openSection(id));shortcut.className="ppw-v22-hub-shortcut";shortcut.setAttribute("aria-label","Quick access: "+label);shortcut.append(managementArtwork(glyph),el("strong","",label));quick.append(shortcut);}
 essentials.append(quick,sectionHead("DEPARTMENTS",""));
 const tiles=el("div","ppw-v22-hub-tiles");essentials.append(tiles);drawer.append(essentials);
 const groups=el("div","ppw-nav-groups");
 const definitions=[
  {label:"Show production",description:"Creative & live events",icon:"▤",tone:"cyan",ids:["planner","gorilla","results","calendar","programmes"]},
  {label:"Backstage",description:"People & staff",icon:"◉",tone:"violet",ids:["backstage","staff"]},
  {label:"Talent & titles",description:"Roster & championships",icon:"♛",tone:"gold",ids:HOST_MORE_GROUPS[2]!.destinations.map(x=>x[0])},
  {label:"Business",description:"Money & growth",icon:"↗",tone:"green",ids:HOST_MORE_GROUPS[1]!.destinations.map(x=>x[0])},
  {label:"The industry",description:"News & competition",icon:"◎",tone:"blue",ids:HOST_MORE_GROUPS[3]!.destinations.map(x=>x[0])},
  {label:"Legacy & rewards",description:"Prestige & collections",icon:"★",tone:"bronze",ids:HOST_MORE_GROUPS[4]!.destinations.filter(x=>x[0]!=="admin").map(x=>x[0])},
  {label:"Administration",description:"Game settings",icon:"⚙",tone:"blue",ids:["settings","admin"]}
 ];
 const destinations=HOST_MORE_GROUPS.flatMap(group=>group.destinations);
 for(const group of definitions){
  const sectionGroup=el("section","ppw-nav-group");
  const heading=el("h3","ppw-nav-department");
  const icon=el("span","ppw-nav-department-icon",group.icon);
  icon.setAttribute("aria-hidden","true");
  heading.append(icon,document.createTextNode(group.label));
  sectionGroup.append(heading);
  const entries=el("div","ppw-nav-drawer-entries");
  for(const [id,label] of destinations.filter(([id])=>group.ids.includes(id))){
   if(id==="admin"&&!session?.canManualAdvance&&!session?.canAiBenchmark)continue;
   if(id==="showtime"&&!session?.canManualAdvance)continue;
   const link=sectionLink(label,id,"ppw-nav-drawer-entry");
   if(id===section)link.setAttribute("aria-current","page");
   const aliases:Partial<Record<HostSection,string>>={results:"Tape Library Ringside archive previous shows",planner:"Book production board schedule",gorilla:"pre-show contingencies crew",news:"Media Dirt Sheets Official News PPW Wire Hot Tag",records:"Record Book Hall of Fame Annual Awards World Moments Classic Match Vault certified history Rivalry Ledger Rankings Find a Career",
    finances:"Financial activity event accounts",commercials:"Broadcasters sponsors territories",career:"Making Stars Developmental Dojo",settings:"Assistant preference right hand Brick Syble videos cinematic playback"};
   link.dataset.search=(label+" "+group.label+" "+group.description+" "+(aliases[id]??"")).toLowerCase();entries.append(link);
  }
  if(!entries.childElementCount)continue;
  sectionGroup.dataset.department=group.label;sectionGroup.append(entries);groups.append(sectionGroup);
  const tile=button("",()=>{
   essentials.hidden=true;
   for(const child of groups.children)(child as HTMLElement).hidden=child!==sectionGroup;
   listHeading.firstElementChild!.textContent=group.label.toUpperCase();
   listHeading.lastElementChild!.textContent=entries.childElementCount+(entries.childElementCount===1?" destination":" destinations");
   groups.hidden=listHeading.hidden=hubBack.hidden=false;
   navigation.scrollTop=0;sectionGroup.querySelector<HTMLElement>("a")?.focus({preventScroll:true});
  });
  tile.className="ppw-v22-hub-tile";tile.dataset.tone=group.tone;tile.setAttribute("aria-label",group.label+", "+entries.childElementCount+(entries.childElementCount===1?" destination":" destinations"));
  const iconWell=el("span","ppw-v22-hub-tile-icon");iconWell.append(managementArtwork(group.icon));tile.append(managementArtwork(group.tone,true),iconWell,el("strong","",group.label),el("small","",group.description),el("span","ppw-v22-hub-arrow","›"));
  if(group.label==="Administration"){tile.classList.add("ppw-v22-hub-admin");essentials.append(tile);}else tiles.append(tile);
 }
 const listHeading=sectionHead("SEARCH RESULTS","");
 const hubBack=button("‹ Departments",()=>{
  input.value="";input.dispatchEvent(new Event("input",{bubbles:true}));navigation.scrollTop=0;
  input.focus({preventScroll:true});
 });
 hubBack.className="ppw-v22-hub-back";
 drawer.append(hubBack,listHeading,groups);
 input.oninput=()=>{
  const q=input.value.trim().toLowerCase();
  hubBack.hidden=listHeading.hidden=groups.hidden=!q;
  essentials.hidden=!!q;
  let count=0;
  for(const group of groups.querySelectorAll<HTMLElement>(".ppw-nav-group")){
   let visible=0;
   for(const link of group.querySelectorAll<HTMLElement>("a")){
    link.hidden=!!q&&!link.dataset.search?.includes(q);
    if(!link.hidden)visible++;
   }
   group.hidden=visible===0;count+=visible;
  }
  listHeading.firstElementChild!.textContent="SEARCH RESULTS";
  listHeading.lastElementChild!.textContent=count+" destinations";
 };
 input.dispatchEvent(new Event("input"));
 navigation.append(drawer);
 navigation.scrollTop=0;
 navigation.onkeydown=event=>{
  if(event.key==="Escape"){event.preventDefault();close();return;}
  if(event.key!=="Tab")return;
  const links=Array.from(navigation.querySelectorAll<HTMLElement>("button:not(:disabled),a[href],input:not(:disabled)")).filter(element=>!element.closest("[hidden]")&&element.getClientRects().length>0);
  const first=links[0],last=links[links.length-1];
  if(event.shiftKey&&document.activeElement===first){
   event.preventDefault();last?.focus();
  }else if(!event.shiftKey&&document.activeElement===last){
   event.preventDefault();first?.focus();
  }
 };
}
/** One Vault query only after real World publication or an observed change.
 * The pending unlock is per-player and never read through background polling.
 */
async function offerUnseenLegendReveals(scope:CardSessionScope,view:HTMLElement){
 try{
  const newest=await createCardClient(scope)("legendsVault") as LegendsVaultView;
  if(!view.isConnected||!session?.overview.promotion||
   session.worldId!==scope.worldId||
   session.overview.promotion.id!==scope.promotionId)return;
  if(newest.entries.some(e=>e.unlocked&&!e.revealSeen)){
   pendingLegends=newest;
   if(location.hash!==legendsVaultHash)location.hash=legendsVaultHash;
   else renderSection();
  }
 }catch{
  // A failed optional check cannot undo World certification. The next
  // authenticated sign-in retries it without a provider call or timer.
 }
}
const guideMemory=new Map<string,FirstShowProgress>();
const guideKeyFor=(scope:SessionView,promotionId:string)=>
 JSON.stringify(["ppw-first-show",scope.worldId,scope.playerId,promotionId]);
function storeGuide(key:string,progress:FirstShowProgress){
 guideMemory.set(key,progress);
 try{localStorage.setItem(key,JSON.stringify(progress));}catch{/* Browser storage is optional. */}
}
function readGuide(key:string){
 const local=guideMemory.get(key);
 if(local)return local;
 try{
  const data=JSON.parse(localStorage.getItem(key)??"null") as FirstShowProgress|null;
  if(data&&Number.isSafeInteger(data.start)&&typeof data.done==="boolean"&&Array.isArray(data.visited)){
   guideMemory.set(key,data);return data;
  }
 }catch{/* Browser storage is optional. */}
 return null;
}
function showFirstShowGuideFor(promotionId:string){
 if(!session)return;
 const key=guideKeyFor(session,promotionId);
 const {year,week}=session.overview.world;
 if(!readGuide(key))storeGuide(key,{start:(year-1)*52+week,visited:[],done:false});
}
let activeMentor:ReturnType<typeof mentorVisit>=null;
function saveGuidance(current:SessionView,action:GuidanceAction){
 const call=createCardClient({worldId:current.worldId,promotionId:current.overview.promotion!.id,
  showId:"",csrfToken:current.csrfToken});
 return call("setRightHandGuidance",action).then(saved=>{current.guidance=saved as GuidancePreferences;});
}

function renderSection(moveFocus=false,initialOverview?:PlayerWorldOverview){
 if(!session?.overview?.promotion)return;
 const currentSession=session,promotion=session.overview.promotion;
 activeMentor?.stop();activeMentor=null;
 for(const dialog of document.querySelectorAll<HTMLDialogElement>(".ppw-mentor-dialog[open]"))dialog.close();
 closeCinematic();closeAccountProfile();
 for(const dialog of document.querySelectorAll<HTMLDialogElement>(
  "#game dialog[open], body > dialog:is(.ppw-choice-dialog,.ppw-v22-sort-sheet,.ppw-v22-compare-dialog,.ppw-right-hand-dialog,.ppw-opening-dialog)[open]"))
  dialog.close();
 document.querySelector(".ppw-launch-splash")?.remove();
 document.documentElement.dataset.ppwPromotion=promotionBrand(session.overview.promotion.name).key;
 let section=readHostSection(location.hash);
 if(session.overview.world.preparationWeek&&promotion.founding&&!promotion.rightHand&&
  ["business","commercials","staff","market","contracts"].includes(section)){
  history.replaceState(null,"",hostSectionHash("home"));
  section="home";
 }
 if(section==="card"&&!readBookingHistory(history.state,session.worldId,session.overview.promotion.id)){
  history.replaceState(null,"",hostSectionHash("planner"));section="planner";
 }
 // Deep links can originate from another desk without going through the
 // drawer. Preserve that origin just as openSection does for a direct action.
 if(section==="backstage"&&lastRenderedSection&&lastRenderedSection!=="backstage")
  backstageReturnSection=lastRenderedSection;
 if((section==="admin"&&!session.canManualAdvance&&!session.canAiBenchmark)||
  (section==="showtime"&&!session.canManualAdvance)){
  history.replaceState(null,"",hostSectionHash("home"));section="home";
 }else if(section==="showtime"){
  // Old bookmarks remain valid for an authorised operator; there is no
  // separate player-facing World advancement workspace.
  history.replaceState(history.state,"",hostSectionHash("admin"));section="admin";
 }
 if(location.hash==="#/news/hot")history.replaceState(history.state,"",hostSectionHash("news"));
 cancelScrollRestore();
 const priorVisit=hostVisit;
 if(priorVisit)hostScroll.set(priorVisit.id,window.scrollY);
 if(hostScroll.size>100)hostScroll.delete(hostScroll.keys().next().value!);
 suspendBooking();
 markHostVisit();
 const priorScroll=hostVisit&&hostVisit.id!==priorVisit?.id?hostScroll.get(hostVisit.id)??0:0;
 renderedHash=location.hash;
 lastRenderedSection=section;
 if(section!=="card"&&section!=="planner"&&section!=="book"){
  clearBookingFocus();clearTitleChallengeFocus();
 }
 const backstageThread=section==="backstage"?pendingBackstageThread:null;
 pendingBackstageThread=null;
 clearLegendRevealPortal();
 document.querySelectorAll(".ppw-profile-overlay").forEach(overlay=>overlay.remove());
 const help=account.querySelector<HTMLButtonElement>(".ppw-shell-assistance");
 const character=promotion.rightHand?.character;
 const mentorOptions=character?{
  character,preferences:()=>currentSession.guidance??{},save:(action:GuidanceAction)=>saveGuidance(currentSession,action),
  active:()=>session===currentSession&&!drawerExpanded&&readHostSection(location.hash)===section,
 }:null;
 const installMentor=(root:HTMLElement,ready=false)=>{
  const drillDown=section==="card"||location.hash===plannerCardHash||!!backstageThread||
   section==="results"&&!!readResultsHistory(history.state,currentSession.worldId,promotion.id);
  activeMentor=help&&mentorOptions?mentorVisit(root,section,mentorOptions,help,
   {ready,manualOnly:drillDown,preparing:()=>!!currentSession.overview.world.preparationWeek}):null;
  if(help)help.hidden=!activeMentor;
 };
 const scope:CardSessionScope={worldId:session.worldId,playerId:session.playerId,
  promotionId:session.overview.promotion.id,promotionName:session.overview.promotion.name,showId:"",
  csrfToken:session.csrfToken,
  onWorkspaceRead:method=>{if(activeMentor?.root===view)activeMentor.read(method);},
  mentorSubscreen:(dialog,topic,trigger)=>{
   if(mentorOptions)mentorSubscreen(dialog,topic,trigger,{
    ...mentorOptions,active:()=>session===currentSession&&!drawerExpanded&&dialog.open&&dialog.isConnected,
   });
  },
  observeWorld:position=>session!==currentSession||!view.isConnected||observeWorld(position,view)};
 document.documentElement.dataset.ppwScreen=section;
 account.querySelector(".ppw-shell-brand strong")?.classList.toggle("ppw-home-promotion-name",section==="home");
 renderBottomNavigation(section);
 renderNavigation(section);
 // Reuse only an uninterrupted read-only World visit (not Vault, account,
 // another promotion, another department or a long-lived snapshot).
 if(worldWorkspace&&canReuseIndustry(section)){
  const view=worldWorkspace.root;
  view.setAttribute("aria-label",HOST_SECTIONS.find(entry=>entry.id===section)!.label);
  worldWorkspace.mounted.navigate(location.hash);
  installMentor(view,section!=="news");
  restoreHostScroll(view,priorScroll);if(moveFocus)view.focus({preventScroll:true});return;
 }
 worldWorkspace=null;
 if(businessWorkspace&&desks&&canReuseBusiness(section)){
  const view=businessWorkspace.root;
  view.setAttribute("aria-label",HOST_SECTIONS.find(entry=>entry.id===section)!.label);
  businessWorkspace.mounted.navigate(desks.businessPaneForHash(location.hash));
  installMentor(view,true);
  restoreHostScroll(view,priorScroll);if(moveFocus)view.focus({preventScroll:true});return;
 }
 businessWorkspace=null;
 const retained=hostVisit?retainedVisits.get(hostVisit.id):undefined;
 if(retained&&retained.section===section&&retained.scope===hostVisit?.scope&&!backstageThread){
  game.replaceChildren(retained.root);
  installMentor(retained.root,true);
  restoreHostScroll(retained.root,priorScroll);
  if(moveFocus)retained.root.focus({preventScroll:true});
  return;
 }
 // A fresh mounted viewport prevents slow replies from an abandoned desk
 // replacing the next screen. No extra RPC or global store is involved.
 const view=el("div","ppw-workspace");
 view.tabIndex=-1;
 view.setAttribute("role","region");
 view.setAttribute("aria-label",HOST_SECTIONS.find(entry=>entry.id===section)!.label);
 // Only a real department change gets a broadcast cut. No extra fetches,
 // delays, timers or effects for ordinary UI rerenders.
 const reduced=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
 // Mount synchronously. Native document transitions can retain old page
 // snapshots above new buttons during rapid mobile navigation.
 game.replaceChildren(view);
 installMentor(view,section==="settings"||section==="home"&&!!initialOverview||section==="notifications");
 if(!reduced&&section!=="card")view.classList.add("ppw-route-arrive");
 const back=()=>returnToPreviousScreen();
 const openShowtime=session.canManualAdvance?()=>openSection("admin"):undefined;
 const openResults=(showId:string)=>{
  if(location.hash===hostSectionHash("results")&&
   readResultsHistory(history.state,scope.worldId,scope.promotionId)===showId)return;
  history.pushState(resultsHistoryState(scope.worldId,scope.promotionId,showId),"",hostSectionHash("results"));
  renderSection(true);
 };
 const guideKey=guideKeyFor(session,scope.promotionId);
 const completeGuideVisit=(step:FirstShowStep)=>{
  const progress=readGuide(guideKey);
  if(progress&&!progress.done&&!progress.visited.includes(step))
   storeGuide(guideKey,{...progress,visited:[...progress.visited,step]});
 };
 if(section==="business"||section==="roster"||section==="contracts"||section==="programmes")
  completeGuideVisit(section);
 const guide=el("aside");
 const completeGuideFromResults=(show:{year:number;week:number})=>{
  const progress=readGuide(guideKey);
  if(progress&&qualifiesForFirstShow(progress,show)){
   storeGuide(guideKey,{...progress,done:true});
   guide.remove();
  }
 };
 const recoverGuideFromResults=(shows:readonly {showId:string;year:number;week:number}[])=>{
  const progress=readGuide(guideKey);
  if(!progress||progress.done)return;
  const read=shows.find(show=>qualifiesForFirstShow(progress,show)&&
   readRingsideProgress(currentSession,show.showId).full);
  if(read)completeGuideFromResults(read);
 };
 const updateGuide=(overview:PlayerWorldOverview)=>{
  if(overview.world.preparationWeek){guide.remove();return;}
  recoverGuideFromResults(overview.promotion?.latestShows??[]);
  const progress=readGuide(guideKey);
  if(!progress||progress.done)return;
  if(!guide.isConnected)view.before(guide);
  renderFirstShowGuide(guide,overview,progress,{
   open:openSection,results:openResults,canCheckReadiness:!!openShowtime,
   skipProgramme:()=>{
    completeGuideVisit("programmes");
    const step=guideStep(overview,{...progress,visited:[...progress.visited,"programmes"]});
    openSection(step?.section==="planner"?"planner":"book");
   },
   dismiss:()=>{
    storeGuide(guideKey,{...progress,done:true});
    guide.remove();view.focus({preventScroll:true});
   }
  });
 };
 if(!backstageThread)restoreHostScroll(view,priorScroll);
 else{cancelScrollRestore();window.scrollTo(0,0);}
 if(moveFocus)view.focus({preventScroll:true});
 switch(section){
  case "home":{
   if(initialOverview)updateGuide(initialOverview);
   mountWorldHomePage(view,scope,openSection,updated=>{
   // An explicit World status check can update the shell without another read.
   if(!updated||!view.isConnected||session!==currentSession||
    updated.promotion?.id!==scope.promotionId||!observeWorld(updated.world,view))return;
   const changed=updated.world.year!==session.overview.world.year||
    updated.world.week!==session.overview.world.week;
   session.overview=updated;
   updateShellPeriod(updated.world.year,updated.world.week);
   updateShellUnread(updated);
   updateGuide(updated);
   // No repeated World polling. One Vault check if a shared week's
   // change was already observed by the current Home request.
   if(changed)void offerUnseenLegendReveals(scope,view);
  },
   session.canManualAdvance?async(year,week)=>{
    for(let batch=0;batch<24;batch++){
     const response=await command("/api/playtest-week",{
      confirm:"ADVANCE_SHARED_WORLD",year,week
     },session?.csrfToken) as {
      status:"PUBLISHED"|"BLOCKED"|"LIMIT_REACHED";
      blockers:string[];steps:{action:string;status:string}[]
     };
     if(response.status!=="LIMIT_REACHED")
      return {status:response.status,blockers:response.blockers??[]};
     if(!response.steps?.length)
      return {status:"BLOCKED" as const,blockers:["World made no progress. Check Admin diagnostics."]};
    }
    return {status:"LIMIT_REACHED" as const,blockers:[]};
   }:undefined,
   session.canManualAdvance?async(year,week)=>command("/api/playtest-booking",{
    confirm:"EXTEND_SHARED_BOOKING",year,week
   },session?.csrfToken):undefined,
   async()=>{await offerUnseenLegendReveals(scope,view);},openResults,
   openBooking,initialOverview,openShowtime,chooseAssistant,openAssistantHistory);return;
  }
  case "settings":{
   const heading=controlHero("YOUR WORLD / PREFERENCES","GAME\nSETTINGS","Personalise your wrestling experience.","Game Settings");
   const assistant=el("section","ppw-pulse-panel");
   assistant.append(el("h2","","Your right hand"),
    el("p","",promotion.rightHand?"Current adviser: "+(promotion.rightHand.character==="BRICK"?"Brick":"Syble"):"Choose your veteran adviser."),
    el("p","","AI advice is included when available. Your own promotion's advice stays separate from other managers."),
    button(promotion.rightHand?"Change assistant preference":"Choose your right hand",chooseAssistant));
   if(promotion.rightHand)assistant.append(button("Past briefings",openAssistantHistory));
   const helpSetting=el("label","ppw-guidance-setting");
   const toggle=document.createElement("input");toggle.type="checkbox";toggle.checked=currentSession.guidance?.enabled!==false;
   const settingError=el("p");settingError.setAttribute("role","alert");
   helpSetting.append(toggle,document.createTextNode("Automatic Right Hand briefings"));
   assistant.append(helpSetting,settingError);
   toggle.onchange=async()=>{
    const enabled=toggle.checked;
    toggle.disabled=true;settingError.textContent="";
    try{await saveGuidance(currentSession,{enabled});}
    catch{toggle.checked=!enabled;settingError.textContent="Couldn’t save your preference. Try again.";}
    finally{toggle.disabled=false;}
   };
   const presentation=cinematicPreferences({worldId:currentSession.worldId,playerId:currentSession.playerId});
   presentation.prepend(el("p","","Video preferences apply to this player on this device. Disable the TV and PPV introductions or milestone videos individually."));
   presentation.append(button("Replay opening cinematic",()=>playCinematic("opening")));
   view.classList.add("ppw-game-settings");
   const phone=el("section","ppw-pulse-panel");phone.hidden=true;
   // The key arrives with the session, so Settings needs no read of its own.
   if(currentSession.phoneKey)void import("../../../src/ui/phone-notifications.js").then(({mountPhoneNotifications})=>
    mountPhoneNotifications(phone,currentSession.phoneKey!,createCardClient({worldId:currentSession.worldId,promotionId:promotion.id,showId:"",csrfToken:currentSession.csrfToken})))
    .catch(()=>undefined);
   view.append(button("‹ Back",back),heading,assistant,phone,presentation);
   if(currentSession.canManageInvitations){
    const panel=el("section","ppw-pulse-panel");
    view.append(panel);
    void import("./invitation-desk.js").then(({mountInvitationDesk})=>{
     if(panel.isConnected&&session===currentSession)
      mountInvitationDesk(panel,(path,body)=>command(path,body,currentSession.csrfToken));
    }).catch(()=>showError(panel,"World invitations could not open. Reopen Game Settings."));
   }
   if(currentSession.canLeaveWorld){
    const panel=el("section","ppw-pulse-panel");
    const leave=button("Leave World",async()=>{
     if(!await confirmAction("Your promotion returns to AI. Unconfirmed cards and unsigned bids are cleared. Signed deals, championships and certified results stay with the company. Rejoining requires a fresh invitation.",
      {title:"Leave the World?",confirm:"Leave World"}))return;
     leave.disabled=true;
     try{
      await checkWorldRevision(currentSession,true);
      if(session!==currentSession)return;
      const result=await command("/api/join?membership=leave",{requestId:crypto.randomUUID(),
       expectedRevision:worldPosition?.revision??currentSession.overview.world.revision,confirm:true},currentSession.csrfToken);
      if(!commandAccepted(result))throw new Error("The World changed. Review your promotion and try again.");
      suspendedBookings.clear();
      await loadSession();
     }catch(error){showError(panel,error instanceof Error?error.message:"Unable to leave the World.");}
     finally{leave.disabled=false;}
    });
    panel.append(el("h2","","World membership"),leave);view.append(panel);
   }
   return;
  }
  case "admin":{
   const context={csrfToken:session.csrfToken,back,
    onWorldPeriod:(year:number,week:number,preparation?:number)=>{
     if(!view.isConnected||session!==currentSession)return;
     const world=currentSession.overview.world;
     if(year!==world.year||week!==world.week||preparation!==world.preparationWeek)invalidateWorkspaceCaches();
     world.preparationWeek=preparation;
     activeMentor?.read("");
     updateShellPeriod(year,week);
    },
    benchmarkOnly:!session.canManualAdvance&&!!session.canAiBenchmark,
    worldNavigation:session.canManualAdvance?{book:()=>openSection("planner"),results:()=>openSection("results"),home:()=>openSection("home")}:undefined};
   view.append(el("p","ppw-access-loading","Checking World readiness…"));
   void import("./operator-desks.js").then(({mountAdminCentre})=>{
    if(view.isConnected)return mountAdminCentre(view,context);
   }).catch(()=>{
    if(view.isConnected)view.replaceChildren(el("p","ppw-access-error",
     "This desk could not open. Reload the page to retry."));
   });
   return;
  }
  case "notifications":{
   const call=createCardClient(scope);
   mountNotifications(view,{
    initial:currentSession.overview,load:()=>call("overview"),
    scope:scope.playerId?{worldId:scope.worldId,playerId:scope.playerId}:undefined,
    dismiss:ids=>ids.length===1?call("dismissAttention",{attentionId:ids[0]}):
     call("dismissAttentionBatch",{attentionIds:ids}),
    open:openSection,back,onOverview:updated=>{
     if(!view.isConnected||session!==currentSession||updated.promotion?.id!==scope.promotionId||
      !observeWorld(updated.world,view))return;
     currentSession.overview=updated;
     updateShellUnread(updated);
    },
   });
   return;
  }
 }
 const showWorldPeriod=(year:number,week:number)=>{
  if(view.isConnected&&session===currentSession)updateShellPeriod(year,week);
 };
 const mountDesks=(workspace:DeskModule)=>{
  if(!view.isConnected||session!==currentSession)return;
  const {mountPlannerPage,mountRosterPage,mountCareerPage,
 mountTalentMarketPage,mountContractsPage,mountPersonaPage,
 mountResultsArchivePage,mountResultsPage,mountBusinessPage,businessPaneForHash,mountStaffPage,mountGorillaPage,mountIndustryPage,mountCollectionPage,mountKayfabePage,mountAchievementsPage,
 mountCalendarPage,mountProgrammePage,mountChampionshipsPage,mountTournamentsPage,
 mountTagTeamsPage,mountStablesPage,mountWorkingConnectionsPage,
 mountBookingPage:mountBookingPageForHost}=workspace;
  switch(section){
   case "book":case "planner":{
    const storyFocus=section==="planner"?consumeProgrammeBookingFocus(scope.worldId,scope.promotionId):null;
    mountPlannerPage(view,scope,back,
     location.hash===plannerCardHash||!!storyFocus,
     storyFocus?.bookedDraft?{...storyFocus.bookedDraft,seriesId:""}:undefined,
     (showId,programmeId,replaceEntry)=>{
      if(!view.isConnected)return;
      openBooking(showId,storyFocus&&(!programmeId||storyFocus.programmeId===programmeId)?
       storyFocus:programmeId?{worldId:scope.worldId,
        promotionId:scope.promotionId,programmeId}:null,replaceEntry);
     },storyFocus?.programmeId,section==="book");
    break;
   }
   case "card":{
    const showId=readBookingHistory(history.state,scope.worldId,scope.promotionId);
    if(!showId)break;
    const key=JSON.stringify([scope.worldId,scope.playerId,scope.promotionId,showId]);
    const stored=suspendedBookings.get(key);
    if(stored){
     suspendedBookings.delete(key);
     bookingWorkspace=stored;
     game.replaceChildren(stored.root);
     if(moveFocus)stored.root.focus({preventScroll:true});
     stored.controller?.resume();
     restoreHostScroll(stored.root,stored.scroll);
     break;
    }
    const storyFocus=readBookingProgrammeFocus(history.state,scope.worldId,scope.promotionId);
    const workspace:BookingWorkspace={key,root:view,dirty:false,scroll:0};
    bookingWorkspace=workspace;
    const readCsrfToken=()=>session?.worldId===scope.worldId&&session.playerId===scope.playerId&&
     session.overview.promotion?.id===scope.promotionId?session.csrfToken:undefined;
    void mountBookingPageForHost(view,{...scope,showId,readCsrfToken},()=>returnToPreviousScreen("planner"),
     dirty=>{workspace.dirty=dirty;},(section,delegation)=>{pendingDelegation=!!delegation;openSection(section);},storyFocus?.programmeId,
     storyFocus?.ideaKind,
     consumeBookingFocus(scope.worldId,scope.promotionId)??undefined,
     consumeTitleChallengeFocus(scope.worldId,scope.promotionId)??undefined,
     storyFocus?.blueprintBeat).then(controller=>{workspace.controller=controller;});
    break;
   }
   case "roster":case "market":{
    retainWorkspace(view,section);
    if(section==="roster")mountRosterPage(view,scope);else mountTalentMarketPage(view,scope);
    break;
   }
   case "career":void mountCareerPage(view,scope,back);break;
   case "backstage":{
    const visit=hostVisit?.id;
    void mountPersonaPage(view,scope,
    location.hash===backstageUnreadHash?"UNREAD":"ALL",
    backstageThread?.personId,()=>returnToPreviousScreen(backstageReturnSection),backstageThread?.conversationId,()=>{
     if(session!==currentSession)return;
     const attention=currentSession.overview.promotion?.attention;
     const count=attention?.backstageUnreadCount??0;
     if(attention&&count>0&&count<99)attention.backstageUnreadCount=count-1;
     updateShellUnread(currentSession.overview);
    },showId=>openBooking(showId),backstageThread?.topic).then(mounted=>{
     if(mounted&&view.isConnected&&hostVisit?.id===visit)retainWorkspace(view,section);
    });
    break;
   }
   case "contracts":mountContractsPage(view,scope,readContractFocus(location.hash),back);break;
   case "business":case "finances":case "commercials":case "ratings-war":
   case "business-standing":case "business-activity":case "business-events":
   case "business-territories":{
    const mounted=mountBusinessPage(view,scope,back,openResults);
    if(adjacentBusinessRoutes.has(section)&&location.hash!==businessRatingsHash)
     businessWorkspace={root:view,session:currentSession,mounted,enteredAt:Date.now()};
    break;
   }
   case "staff":mountStaffPage(view,scope,back,pendingDelegation);pendingDelegation=false;break;
   case "gorilla":mountGorillaPage(view,scope,back);break;
   case "industry":
   case "promotions":
   case "broadcasts":
   case "records":
   case "legends":
   case "hall-of-fame":
   case "annual-awards":
   case "world-moments":
    {
     const mounted=mountIndustryPage(view,scope,pendingLegends??undefined,openResults,back,showWorldPeriod);
     if(adjacentWorldRoutes.has(section))worldWorkspace={root:view,session:currentSession,mounted,enteredAt:Date.now()};
     pendingLegends=null;break;
    }
    case "collection":mountCollectionPage(view,scope);break;
    case "achievements":mountAchievementsPage(view,scope,back,()=>openSection("wallet"));break;
    case "news":{
     const mounted=mountIndustryPage(view,scope,undefined,openResults,back,showWorldPeriod);
    worldWorkspace={root:view,session:currentSession,mounted,enteredAt:Date.now()};break;
    }
   case "wallet":case "kayfabe":mountKayfabePage(view,scope,back,()=>openSection("achievements"),section==="wallet"?"wallet":"cosmetics");break;
   case "calendar":mountCalendarPage(view,scope,back,openBooking);break;
   case "results":{
     const showId=readResultsHistory(history.state,scope.worldId,scope.promotionId);
     if(showId)void mountResultsPage(view,{...scope,showId},back,"previous screen",{
      weekShows:promotion.latestShows,openShow:openResults,openArchive:()=>openSection("results"),
    },completeGuideFromResults);
     else void mountResultsArchivePage(view,scope,back,openResults,recoverGuideFromResults);
     break;
    }
   case "programmes":{
    const dossierFocus=consumeProgrammeFocus();
    const pitchFocus=consumeBackstageRivalryFocus(scope.worldId,scope.promotionId);
    const storyFocus=consumeBackstageStoryFocus(scope.worldId,scope.promotionId);
    mountProgrammePage(view,scope,
     pitchFocus?.personId??dossierFocus??undefined,pitchFocus?.opponentId,
     storyFocus?.programmeId,
     {openShow:openResults,openArchive:()=>openSection("results")},storyFocus?.lane);
    break;
   }
   case "championships":void mountChampionshipsPage(view,scope,back,"MINE");break;
   case "tournaments":void mountTournamentsPage(view,scope,()=>returnToPreviousScreen("roster"));break;
   case "teams":mountTagTeamsPage(view,scope);break;
   case "stables":mountStablesPage(view,scope);break;
   case "connections":mountWorkingConnectionsPage(view,scope);break;
  }
 };
 if(desks){mountDesks(desks);return;}
 view.append(el("p","ppw-access-loading","Opening "+view.getAttribute("aria-label")+"…"));
 void import("../../../src/web/card-browser.js").then(workspace=>{
  desks=workspace;
  if(!view.isConnected)return;
  view.replaceChildren();
  mountDesks(workspace);
 }).catch(()=>{
  if(!view.isConnected)return;
  const retry=button("Reload PPW",()=>location.reload());
  view.replaceChildren(el("p","ppw-access-error","This workspace could not open. Check your connection."),retry);
 });
}

async function restoreHistoryRoute(){
 const route=++routeSequence,current=session,hash=location.hash;
 drawerExpanded=false;
 if(current?.overview.promotion&&canReuseWorkspace(readHostSection(hash)))
  await checkWorldRevision(current);
 if(route===routeSequence&&session===current&&hash===location.hash)renderSection(true);
}
window.addEventListener("hashchange",()=>void restoreHistoryRoute());
async function checkForeground(){
 const current=session;
 if(document.visibilityState!=="visible"||!current?.overview.promotion||signingOut)return;
 const route=routeSequence,view=game.firstElementChild;
 const cached=renderedHash===location.hash&&canReuseWorkspace(readHostSection(location.hash),Infinity);
 // Revalidate the scope on return. Keep editors, open dialogs and drafts
 // intact, even when publication invalidates their cached neighbours.
 if(await checkWorldRevision(current,true)&&cached&&session===current&&route===routeSequence&&
  game.firstElementChild===view&&!document.querySelector("dialog[open]")&&!drawerExpanded)renderSection();
}
document.addEventListener("visibilitychange",()=>void checkForeground());
window.addEventListener("pageshow",event=>{if(event.persisted)void checkForeground();});
// History entries with different cards or Results may share a public URL.
// Other workspaces have no history state to restore.
// For a different URL the hashchange listener already handles restoration.
window.addEventListener("popstate",()=>{
 const section=readHostSection(location.hash);
 if(location.hash===renderedHash&&(section==="card"||section==="results"))restoreHistoryRoute();
});
window.addEventListener("beforeunload",event=>{
 if(hasUnsavedBooking()){event.preventDefault();event.returnValue="";}
});
window.addEventListener("ppw:session-lost",()=>{void loadSession();});
window.addEventListener("ppw:open-backstage",event=>{
 const {personId,conversationId,topic}=(event as CustomEvent<{personId?:unknown;conversationId?:unknown;topic?:unknown}>).detail??{};
 const validTopic=topic==="REST"||topic==="GIMMICK"?topic:undefined;
 if(typeof personId==="string"&&personId.length>0&&personId.length<=128)
  openSection("backstage",undefined,personId,typeof conversationId==="string"?conversationId:undefined,validTopic);
});

async function loadSession(joinAfterName=false){
 const sequence=++sessionReadSequence;
 const previous=session;
 session=null;worldPosition=null;revisionProbe=null;shellWeekIndex=0;setActiveRightHand(null);
 closeCinematic();closeAccountProfile();
 document.querySelector(".ppw-launch-splash")?.remove();
 document.querySelectorAll<HTMLDialogElement>("dialog[open]").forEach(dialog=>dialog.close());
 pendingBackstageThread=null;pendingLegends=null;
 suspendBooking();retainedVisits.clear();
 lastRenderedSection=null;backstageReturnSection="home";hostVisit=null;worldWorkspace=null;businessWorkspace=null;
 clearBookingFocus();clearTitleChallengeFocus();clearLegendRevealPortal();
 document.querySelectorAll(".ppw-profile-overlay").forEach(overlay=>overlay.remove());
 drawerExpanded=false;account.inert=game.inert=false;
 document.querySelector("#ppw-drawer-backdrop")?.remove();
 document.body.classList.remove("ppw-drawer-active");
 account.replaceChildren();navigation.replaceChildren();navigation.hidden=true;
 document.querySelector('.ppw-bottom-navigation')?.remove();
 delete document.documentElement.dataset.ppwScreen;
 const loading=el("section","ppw-launch-loading");loading.setAttribute("role","status");const mark=document.createElement("img");mark.src="/branding/arena-pulse/launch-logo.svg";mark.alt="PPW";loading.append(mark,el("span","ppw-launch-edition","ARENA PULSE EDITION"),el("p","","Opening your promotion…"),el("span","ppw-launch-loading-track"));game.replaceChildren(loading);
 try{
  const r=await fetch("/api/session",{credentials:"same-origin",
   cache:"no-store"});
  if(sequence!==sessionReadSequence)return;
  if(r.status===401){
   for(const workspace of suspendedBookings.values())workspace.controller?.destroy();
   session=null;confirmedOwnerName=null;suspendedBookings.clear();setActiveRightHand(null);showLogin();return;
  }
  if(!r.ok)throw new Error("Your promotion is unavailable. Check your connection.");
  const incoming=await r.json() as SessionView;
  if(sequence!==sessionReadSequence)return;
  if(previous&&(previous.worldId!==incoming.worldId||previous.playerId!==incoming.playerId||
   previous.accessGeneration!==incoming.accessGeneration||previous.controlTenure!==incoming.controlTenure)){
   for(const workspace of suspendedBookings.values())workspace.controller?.destroy();
   suspendedBookings.clear();confirmedOwnerName=null;
  }
  if(incoming.ownerName==null&&confirmedOwnerName?.playerId===incoming.playerId)
   incoming.ownerName=confirmedOwnerName.displayName;
  if(incoming.ownerName)confirmedOwnerName={
   playerId:incoming.playerId,displayName:incoming.ownerName
  };
  session=incoming;
  incoming.guidance=incoming.overview?.rightHandGuidance;
  if(!session||!session.csrfToken||!session.worldId||!session.overview)
   throw new Error("Incomplete game session");
  setActiveRightHand(session.overview.promotion?.rightHand?.character??null);
  worldPosition=session.overview.world;
  shellWeekIndex=(worldPosition.year-1)*52+worldPosition.week;
  lastRevisionCheck=performance.now();
  const banner=el("div","ppw-account-banner");
  const identity=el("div","ppw-shell-identity");
  const logo=ppwLogo("ppw-shell-logo","header");
   logo.width=56;logo.height=38;
  const brand=el("span","ppw-shell-brand");
  brand.append(el("strong","",session.overview.promotion?.name??"WORLD CONTROL"),
   el("small","",(session.ownerName?session.ownerName+" · ":"")+
    "Y"+session.overview.world.year+" W"+
    session.overview.world.week+" · "+session.overview.world.name));
  const homePeriod=el("span","ppw-v22-period",periodLabel(session.overview.world.year,session.overview.world.week,session.overview.world.preparationWeek));
  brand.append(homePeriod);
  identity.append(logo,el("span","ppw-v22-wordmark","PPW"),brand);
  const actions=el("div","ppw-shell-actions");
  const signout=button("Sign out",()=>void signOut());
  signout.className="ppw-shell-signout";
  if(session.overview.membership==="ACTIVE"&&session.overview.promotion){
   const kp=button("★ KP",()=>openSection("wallet"));
   kp.className="ppw-shell-kp";kp.setAttribute("aria-label","Open your KP wallet");
   const help=button("?",()=>activeMentor?.manual());
   help.className="ppw-shell-icon ppw-shell-assistance";
   help.setAttribute("aria-label","Right Hand help");help.setAttribute("aria-haspopup","dialog");help.hidden=true;
   actions.append(kp,help);
   if(session.ownerName!==null){
    const inbox=button("",()=>openSection("notifications"));
    inbox.className="ppw-shell-inbox ppw-shell-icon";inbox.append(accountGlyph("bell"));
    const unread=el("span","ppw-shell-unread");unread.hidden=true;unread.setAttribute("aria-hidden","true");inbox.append(unread);
    const profile=button("",openAccountProfile);profile.className="ppw-shell-icon ppw-shell-profile";
    profile.setAttribute("aria-label","Promoter profile");profile.setAttribute("aria-haspopup","dialog");profile.append(accountGlyph("profile"));
    actions.append(inbox,profile);
   }else actions.append(signout);
  }else actions.append(signout);
  banner.append(identity,actions);
  account.append(banner);
  updateShellUnread(session.overview);
  if(session.ownerName===null){showOwnerName();return;}
  if(session.overview.membership!=="ACTIVE"){await showJoin(joinAfterName);return;}
  if(!session.overview.promotion){showClaim();return;}
  if(session.unseenLegendReveal){
   // A human booker can return after another manager advances the World.
   // Deliver the actual one-time tier ceremony, never just a news badge.
   // A redirect never acknowledges the reveal; Continue/Skip does.
   if(location.hash!==legendsVaultHash)location.hash=legendsVaultHash;
   else renderSection();
  }else{
   // This response already contains the current owner-scoped Home projection.
   // Reuse it once and let subsequent navigation read current game state.
   const overview=session.overview;
   renderSection(false,overview.world.id===session.worldId&&
    !!overview.promotion?.attention?overview:undefined);
   if(!overview.promotion?.openingNight)presentOpening();
  }
 }catch(e){
  if(sequence!==sessionReadSequence)return;
  game.replaceChildren();
  showError(game,e instanceof Error?e.message:"Could not open PPW");
  game.append(button("Retry",()=>void loadSession()));
 }
}
/** Opening film, then the approved composited PPW splash.
 * Only a real app launch gets this sequence; deep links and repeat visits
 * remain immediately interactive. The film starts muted and may be skipped.
 */
function presentOpening(){
 if(window.matchMedia("(prefers-reduced-motion: reduce)").matches||
  !session?.overview.promotion||readHostSection(location.hash)!=="home"||
  (location.hash!==""&&location.hash!=="#/"))return;
 const scope={worldId:session.worldId,playerId:session.playerId};
 const promotionId=session.overview.promotion.id;
 const key="ppw-opening:"+scope.worldId+":"+promotionId;
 try{if(sessionStorage.getItem(key))return;sessionStorage.setItem(key,"1");}catch{return;}
 const showSplash=()=>{
  // A changed route or signed-in owner must not receive a stale splash.
  if(!session||session.worldId!==scope.worldId||session.playerId!==scope.playerId||
   session.overview.promotion?.id!==promotionId||
   (location.hash!==""&&location.hash!=="#/"))return;
  const scene=document.createElement("dialog");scene.className="ppw-launch-splash";
  scene.setAttribute("aria-label","PPW opening");
  const artwork=document.createElement("img");artwork.className="ppw-launch-logo";
  artwork.src="/branding/arena-pulse/launch-logo.svg";artwork.alt="PPW — Project Professional Wrestling";artwork.decoding="async";
  const finish=()=>{if(scene.open)scene.close();scene.remove();document.querySelector<HTMLElement>("#game > .ppw-workspace")?.focus({preventScroll:true});activeMentor?.read("overview");};
  const enter=button("Enter PPW →",finish);enter.className="ppw-launch-enter";
  scene.append(el("div","ppw-launch-note","THE PROMOTER EXPERIENCE"),artwork,el("div","ppw-launch-edition","ARENA PULSE EDITION"),el("h1","ppw-launch-tagline","Your promotion.\nYour wrestling world."),el("p","ppw-launch-subline","The next great show starts here."),enter);
  document.body.append(scene);
  scene.addEventListener("cancel",event=>{event.preventDefault();finish();});
  try{scene.showModal();enter.focus({preventScroll:true});}catch{finish();}
 };
 // Start the approved film before creating the splash. Muted inline
 // playback is attempted on launch; the player already has a manual Play
 // control, Skip and a bounded error/timeout fallback when autoplay fails.
 if(cinematicsEnabled(scope))playCinematic("opening",showSplash);
 else showSplash();
}
function showLogin(){
 game.replaceChildren();
 document.documentElement.dataset.ppwScreen="login";
 const card=el("section","ppw-login");
 const brand=el("header","ppw-login-brand");
 brand.append(ppwLogo("ppw-login-logo"));
 const hero=el("div","ppw-login-hero");
 hero.append(el("h1","","Manager access"));
 const form=document.createElement("form");form.className="ppw-login-form";
 const formHead=el("div","ppw-login-form-head");
 formHead.append(el("h2","","Manager sign in"));
 const identity=document.createElement("input");
 identity.type="text";identity.name="username";identity.autocomplete="username";identity.maxLength=200;
 identity.placeholder="Your player ID";identity.required=true;identity.autocapitalize="none";identity.spellcheck=false;
 const secret=document.createElement("input");
 secret.type="password";secret.name="password";secret.autocomplete="current-password";
 secret.placeholder="Access code";secret.required=true;secret.autocapitalize="none";secret.spellcheck=false;
 const password=el("div","ppw-login-password");
 const toggle=button("Show",()=>setCodeVisibility(secret.type==="password"));
 toggle.className="ppw-login-toggle";
 const setCodeVisibility=(visible:boolean)=>{
  secret.type=visible?"text":"password";
  toggle.textContent=visible?"Hide":"Show";
  toggle.setAttribute("aria-label",visible?"Hide access code":"Show access code");
 };
 setCodeVisibility(false);
 password.append(secret,toggle);
 const submit=document.createElement("button");
 submit.type="submit";submit.className="ppw-login-submit";submit.textContent="Sign in";
 const arrow=el("span","","→");arrow.setAttribute("aria-hidden","true");submit.append(arrow);
 const idLabel=el("label","","Player ID");identity.id="ppw-login-id";idLabel.setAttribute("for",identity.id);
 const codeLabel=el("label","","Private access code");secret.id="ppw-login-code";codeLabel.setAttribute("for",secret.id);
 let accessMode:"CONFIGURED"|"INVITED"|"ACTIVATE"="CONFIGURED";
 const invitation=document.createElement("input");
 invitation.id="ppw-login-invitation";invitation.type="password";invitation.maxLength=64;
 invitation.setAttribute("aria-label","Invitation code");
 invitation.autocomplete="off";invitation.hidden=true;
 const keyCopy=button("Copy my sign-in key",async()=>{
  try{await navigator.clipboard.writeText(secret.value);status.textContent="Sign-in key copied.";}
  catch{secret.focus();secret.select();status.textContent="Copy the selected sign-in key.";}
 });
 keyCopy.className="ppw-pulse-secondary";keyCopy.hidden=true;
 const invitationLabel=el("label","","Invitation code");invitationLabel.setAttribute("for",invitation.id);invitationLabel.hidden=true;
 const instructions=el("p","ppw-login-instructions");
 const errorMessage=el("p","ppw-login-error");errorMessage.setAttribute("role","alert");
 const status=el("span","ppw-visually-hidden");status.setAttribute("role","status");
 const mode=(next:typeof accessMode)=>{
  accessMode=next;
  for(const option of accessButtons)option.setAttribute("aria-pressed",String(option.dataset.accessMode===next));
  identity.hidden=idLabel.hidden=next!=="CONFIGURED";
  identity.required=next==="CONFIGURED";
  invitation.hidden=invitationLabel.hidden=keyCopy.hidden=next!=="ACTIVATE";
  invitation.required=next==="ACTIVATE";
  secret.readOnly=next==="ACTIVATE";
  secret.value=next==="ACTIVATE"?Array.from(crypto.getRandomValues(new Uint8Array(32)),
   octet=>octet.toString(16).padStart(2,"0")).join(""):"";
  invitation.value="";
  setCodeVisibility(false);
  secret.autocomplete=next==="ACTIVATE"?"new-password":"current-password";
  codeLabel.textContent=next==="CONFIGURED"?"Private access code":"Private sign-in key";
  submit.textContent=next==="ACTIVATE"?"Accept invitation":"Sign in";
  formHead.querySelector("h2")!.textContent=next==="ACTIVATE"?"Accept your invitation":"Manager sign in";
  instructions.textContent=next==="CONFIGURED"?"":
   next==="ACTIVATE"?"Enter your invitation code. Save your generated sign-in key for future visits.":
   "Enter the sign-in key you saved when you accepted your invitation.";
  errorMessage.textContent="";
  (next==="ACTIVATE"?invitation:next==="INVITED"?secret:identity).focus();
 };
 const accessOptions=el("div","ppw-login-access-options");
 const accessButtons:HTMLButtonElement[]=[];
 for(const [label,next] of [["Use player ID","CONFIGURED"],["Use sign-in key","INVITED"],
  ["I have an invitation","ACTIVATE"]] as const){
  const option=button(label,()=>mode(next));option.className="ppw-pulse-secondary";
  option.dataset.accessMode=next;option.setAttribute("aria-pressed",String(next===accessMode));
  accessButtons.push(option);accessOptions.append(option);
 }
 form.append(formHead,instructions,idLabel,identity,invitationLabel,invitation,codeLabel,password,keyCopy,submit,errorMessage,status,accessOptions);
 form.onsubmit=async e=>{
  e.preventDefault();
  if(submit.disabled)return;
  submit.disabled=toggle.disabled=keyCopy.disabled=true;
  accessButtons.forEach(option=>{option.disabled=true;});
  form.setAttribute("aria-busy","true");status.textContent="Signing in…";errorMessage.textContent="";
  const accessCode=secret.value;
  setCodeVisibility(false);
  try{
   const credentials=accessMode==="CONFIGURED"?{playerId:identity.value.trim(),accessCode}:
    accessMode==="INVITED"?{invited:true,accessCode:accessCode.trim()}:
     {activationCode:invitation.value.trim(),accessCode};
   await command("/api/auth",credentials);
   secret.value="";await loadSession();
  }catch(error){
   if(accessMode!=="ACTIVATE")secret.value="";
   errorMessage.textContent=error instanceof Error?error.message:"Sign in failed";
   (accessMode==="ACTIVATE"?invitation:secret).focus();
  }finally{
   submit.disabled=toggle.disabled=keyCopy.disabled=false;
   accessButtons.forEach(option=>{option.disabled=false;});
   form.removeAttribute("aria-busy");status.textContent="";
  }
 };
 card.append(brand,hero,form);
 game.append(card);
}
function onboardingPanel(worldName:string,title:string,detail:string){
 document.documentElement.dataset.ppwScreen="onboarding";
 const card=el("section","ppw-access-panel ppw-v22-access");
 const hero=controlHero(worldName,title,detail);
 hero.querySelector("h1")?.removeAttribute("aria-label");
 hero.prepend(ppwLogo("ppw-access-mark"));
 card.append(hero);
 return card;
}
/** First-time identity is a display name, never a replacement for the signed-in player ID. */
function showOwnerName(){
 if(!session)return;
 const card=onboardingPanel(session.overview.world.name,"Set your manager name","This name appears on your promoter profile.");
 const form=document.createElement("form");form.className="ppw-access-form";
 const name=document.createElement("input");
 name.type="text";name.required=true;name.maxLength=48;
 name.autocomplete="name";name.placeholder="Manager name";
 name.setAttribute("aria-label","Your manager name");
 const submit=document.createElement("button");submit.type="submit";
 submit.className="ppw-access-button";submit.textContent="Enter the wrestling world";
 form.append(name,submit);
 form.onsubmit=async e=>{
  e.preventDefault();
  if(submit.disabled)return;
  submit.disabled=true;
  try{
   const saved=await command("/api/profile",{action:"SET_NAME",name:name.value},
    session!.csrfToken) as {displayName:string};
   confirmedOwnerName={playerId:session!.playerId,displayName:saved.displayName};
   const promotion=session!.overview.promotion;
   if(promotion&&!promotion.latestShow&&!(promotion.latestShows?.length))
    showFirstShowGuideFor(promotion.id);
   await loadSession(true);
  }catch(error){showError(card,error instanceof Error?error.message:"Name could not be saved");}
  finally{submit.disabled=false;}
 };
 card.append(form);game.replaceChildren(card);
}
/** Rebranding is optional and never alters the immutable promotion ID. */
function showTakeoverBrand(promotionId:string,originalName:string){
 if(!session)return;
 const card=onboardingPanel(session.overview.world.name,"Name your promotion","You can keep "+originalName+" or choose a new name.");
 const form=document.createElement("form");form.className="ppw-access-form";
 const name=document.createElement("input");name.type="text";name.maxLength=56;
 name.required=true;name.value=originalName;
 name.setAttribute("aria-label","Promotion name");
 const submit=document.createElement("button");submit.type="submit";
 submit.className="ppw-access-button";submit.textContent="Save promotion name";
 const keep=button("Keep "+originalName,()=>{
  if(keep.disabled||submit.disabled)return;
  keep.disabled=submit.disabled=true;
  void loadSession();
 });
 keep.className="ppw-pulse-secondary";
 form.append(name,submit,keep);
 form.onsubmit=async e=>{
  e.preventDefault();
  if(submit.disabled||keep.disabled)return;
  submit.disabled=true;keep.disabled=true;
  try{
   await command("/api/promotion-identity",{
    action:"RENAME",promotionId,name:name.value
   },session!.csrfToken);
   await loadSession();
  }catch(error){
   showError(card,error instanceof Error?error.message:"Promotion name not changed");
   submit.disabled=false;keep.disabled=false;
  }
 };
 card.append(form);game.replaceChildren(card);
}
async function showJoin(joinAfterName:boolean){
 if(!session)return;
 const card=onboardingPanel(session.overview.world.name,"Join the World","Your invitation is verified. Join to choose a promotion.");
 const joinWorld=async()=>{
  if(join.disabled)return;
  join.disabled=true;
  try{
   const outcome=await command("/api/join",{requestId:crypto.randomUUID(),
    expectedRevision:session!.overview.world.revision},session!.csrfToken);
   if(!commandAccepted(outcome))
    throw new Error("The World changed before you joined. Refresh and try again.");
   await loadSession();
  }catch(e){
   join.disabled=false;
   showError(card,e instanceof Error?e.message:"Join failed");
   if(!card.querySelector(".ppw-access-refresh")){
    const refresh=button("Refresh World",()=>void loadSession());
    refresh.className+=" ppw-access-refresh";card.append(refresh);
   }
  }
 };
 const join=button("Join World",joinWorld);
 card.append(join);
 game.replaceChildren(card);
 if(joinAfterName&&session.overview.world.preparationWeek&&session.overview.membership==="NONE")
  await joinWorld();
}
function showClaim(){
 if(!session)return;
 const founding=!!session.overview.world.preparationWeek;
 const card=onboardingPanel(session.overview.world.name,"Choose your promotion",founding?
  "Pick a roster and choose the name you’ll take into Opening Night.":"Compare the available promotions before taking over.");
 if(!session.availablePromotions.length){
  card.append(el("p","ppw-access-muted","There is no available manager seat. Ask the World owner about capacity or check again later."),
   button("Refresh World",()=>void loadSession()));
 }
 let choosing=false;
 for(const p of session.availablePromotions){
  const item=document.createElement("form");
  item.className="ppw-access-promotion";
  const brand=promotionBrand(p.name);
  const crest=el("div","ppw-access-promotion-crest",brand.mark);
  crest.setAttribute("aria-hidden","true");
  if(fictionalPromotionLogoSources[brand.key]){
   const logo=createPromotionLogo(brand.key,64);
   if(logo){logo.onload=()=>crest.replaceChildren(logo);}
  }
  item.append(crest);
  const identity=el("div","ppw-access-promotion-info");
  identity.append(el("strong","",p.name),
   el("small","",p.tier.replaceAll("_"," ").toLowerCase()));
  const facts=el("div","ppw-access-promotion-facts");
  if(p.homeMarketName)facts.append(el("span","","Home territory · "+p.homeMarketName));
  if(typeof p.rosterSize==="number"&&p.rosterSize>=0)
   facts.append(el("span","",p.rosterSize.toLocaleString("en-GB")+" signed wrestlers"));
  if(!founding&&p.standing>0)facts.append(el("span","","World standing · "+p.standing+" of "+p.promotionCount));
  if(p.handover)facts.append(el("span","","Take over the current roster, signed deals, finances and history."));
  if(typeof p.startingCash==="number")facts.append(el("span","",(p.handover?"Current cash":"Starting cash")+" · "+formatDollars(p.startingCash)));
  if(p.rosterHighlights?.length)facts.append(el("span","","Featured talent · "+p.rosterHighlights.join(", ")));
  if(!founding&&p.championships?.length)facts.append(el("span","","Championships · "+p.championships.join(", ")));
  if(p.broadcastNetwork)facts.append(el("span","","Broadcast · Signed with "+commercialCompanyName(p.broadcastNetwork)));
  if(p.weekly){
   const q=p.weekly;
   const baseline=el("strong","ppw-access-margin","Weekly margin · "+(q.margin<0?"−":q.margin>0?"+":"")+formatDollars(Math.abs(q.margin)));
   baseline.dataset.risk=q.margin<0?"short":"covered";
   if(!founding)identity.append(baseline);
   const budget=el("details","ppw-access-budget");
   budget.append(el("summary","","Weekly finances & obligations"),
    el("p","","Recurring income "+formatDollars(q.media+q.sponsor)+" · Media "+formatDollars(q.media)+
     " · Sponsors "+formatDollars(q.sponsor)),
    el("p","","Talent & staff payroll "+formatDollars(q.payroll)+" · Fixed overhead "+formatDollars(q.overhead)),
    el("p","",q.broadcastEnd!==null?"Broadcast through Y"+(Math.floor(q.broadcastEnd/52)+1)+" W"+(q.broadcastEnd%52+1)+
     (q.airingDay?" · "+["","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"][q.airingDay]:""):
     q.media>0?"Inherited media income · no signed broadcaster":"No signed broadcaster"),
    el("p","",q.expiring+" wrestlers with deals ending in the next four weeks · "+
     (q.mandate?"Board · "+q.mandate.toLowerCase().replaceAll("_"," ")+" · "+q.qualified+"/"+q.target+" weeks":
     "New board goal · "+q.target+" qualifying weeks if chosen now")));
   if(!founding&&q.health)facts.append(el("span","","Financial health · "+q.health.toLowerCase().replaceAll("_"," ")));
   facts.append(budget);
  }else if(!founding&&!p.handover)facts.append(el("span","","Weekly margin unavailable · incomplete recurring figures."));
  if(facts.childElementCount)identity.append(facts);
  item.append(identity);
  const name=document.createElement("input");
  if(founding){
   const rename=document.createElement("details");
   rename.className="ppw-access-rename";
   rename.append(el("summary","","Use a different promotion name"));
   name.id="founding-name-"+p.id;name.type="text";name.minLength=3;name.maxLength=56;
   name.value=p.name;name.disabled=true;
   rename.ontoggle=()=>{name.disabled=!rename.open;};
   const label=el("label","","Promotion name");label.setAttribute("for",name.id);
   rename.append(label,name);item.append(rename);
  }
  const submit=document.createElement("button");
  submit.type="submit";submit.className="ppw-access-button";submit.textContent="Run this promotion";
  item.append(submit);
  item.onsubmit=async event=>{
   event.preventDefault();
   if(choosing)return;
   choosing=true;
   card.querySelectorAll<HTMLButtonElement>("button").forEach(b=>{b.disabled=true;});
   try{
    const outcome=await command("/api/claim",{promotionId:p.id,requestId:crypto.randomUUID(),
     expectedRevision:session!.overview.world.revision,
     ...(founding&&name.closest("details")?.open&&{foundingName:name.value})},session!.csrfToken);
    requireSuccessfulPromotionClaim(outcome);
    if(founding||p.handover){
     if(founding)history.replaceState(null,"",hostSectionHash("home"));
     await loadSession();
    }else{
     showFirstShowGuideFor(p.id);
     showTakeoverBrand(p.id,p.name);
    }
   }catch(e){
    choosing=false;
    card.querySelectorAll<HTMLButtonElement>("button").forEach(b=>{b.disabled=false;});
    showError(item,e instanceof Error?e.message:"Claim failed");
    const alert=item.querySelector<HTMLElement>(".ppw-access-error");
    if(alert){alert.tabIndex=-1;alert.focus();}
    if(!card.querySelector(".ppw-access-refresh")){
     const refresh=button("Refresh available promotions",()=>void loadSession());
     refresh.className+=" ppw-access-refresh";card.append(refresh);
    }
   }
  };
  card.append(item);
 }
 game.replaceChildren(card);
}
let signingOut=false;
async function signOut(){
 if(signingOut)return;
 signingOut=true;
 const control=document.querySelector<HTMLButtonElement>("#ppw-account-profile .ppw-shell-signout")??account.querySelector<HTMLButtonElement>(".ppw-shell-signout");
 if(control)control.disabled=true;
 try{
  if(hasUnsavedBooking()&&!await confirmAction("Signing out will discard your unsaved show edits.",{
   title:"Sign out and discard edits?",confirm:"Sign out",destructive:true,
  }))return;
  if(session){
   const response=await fetch("/api/auth",{method:"DELETE",credentials:"same-origin",
    headers:{"x-ppw-csrf":session.csrfToken}});
   if(!response.ok&&response.status!==401)
    throw new Error("Sign-out was not confirmed. Your promotion is still signed in.");
  }
  bookingWorkspace?.controller?.destroy();bookingWorkspace=null;
  for(const workspace of suspendedBookings.values())workspace.controller?.destroy();
  suspendedBookings.clear();
  await loadSession();
 }catch{
  // Do not claim logout or hide an active account on network/host errors.
  showError(document.querySelector<HTMLElement>("#ppw-account-profile")??account,"Could not confirm sign-out. Check your connection and try again.");
 }finally{
  signingOut=false;
  if(control?.isConnected)control.disabled=false;
 }
}
void loadSession();
if("serviceWorker" in navigator){
 window.addEventListener("load",()=>{void navigator.serviceWorker.register("/sw.js")
  .catch(()=>{/* Authenticated PPW still works when install caching is unavailable. */});});
}
