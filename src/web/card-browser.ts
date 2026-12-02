import {mountPlanner,type PlannerPort} from "../ui/show-planner.js";
import {mountWorldHome,type WorldHomePort} from "../ui/world-home.js";
import "../ui/world-home.css";
import {mountWorldCalendar,type CalendarPort} from "../ui/world-calendar.js";
import "../ui/world-calendar.css";
import "../ui/show-planner.css";
import type {CardEditorPort} from "../ui/card-editor.js";
// Keep the original stylesheet cascade in the shell while deferring the
// large authoring engine until a manager opens an actual booked show.
import "../ui/choice-dialog.css";
import "../ui/booking-room.css";
import {createCardClient,type CardSessionScope} from "./card-client.js";
import type {PlayerWorldOverview} from "../db/player-world-overview.js";
import {plannerCardHash,hostSectionHash,type HostSection,type ContractFocus,
 type HomeAttentionFocus,legendsVaultHash} from "./host-navigation.js";
import type {ResultsNavigation} from "../ui/show-results.js";
import type {PremiumPressView} from "../ui/premium-press-screen.js";
import type {CompletedShowView} from "../db/show-results-view.js";
import {mountResultsArchive} from "../ui/results-archive.js";
import {mountProgrammeDesk,type ProgrammeDeskPort} from "../ui/programme-desk.js";
import {mountStableDesk,type StableDeskPort} from "../ui/stable-desk.js";
import {mountChampionshipDesk,type ChampionshipPort} from "../ui/championship-desk.js";
import {mountTournamentDesk,type TournamentPort} from "../ui/tournament-desk.js";
import {mountTagTeamDesk,type TagTeamPort} from "../ui/tag-team-desk.js";
import {mountContractDesk,type ContractDeskPort} from "../ui/contract-desk.js";
import {mountRosterMarket,type RosterMarketPort} from "../ui/roster-market.js";
import {mountCareerDesk} from "../ui/career-desk.js";
import {mountBusinessDesk,type BusinessPort} from "../ui/business-desk.js";
import {mountKayfabeDesk} from "../ui/kayfabe-desk.js";
import {mountAchievementDesk,type TrophyRoomView} from "../ui/achievements-desk.js";
import {mountStaffDesk,type StaffPort} from "../ui/staff-desk.js";
import {mountIndustryWorldHub,type IndustryHubPort} from "../ui/industry-world-hub.js";
import "../ui/industry-world-hub.css";
import "../ui/legends-vault.css";
import "../ui/legend-reveal-ceremony.css";
import {drawLegendAlbum,clearLegendRevealPortal,type LegendsVaultView,type LegendAlbumState} from "../ui/legends-vault.js";
import "../ui/staff-desk.css";
import "../ui/gorilla-desk.css";
import "../ui/business-desk.css";
import type {DirectoryFilter,DirectoryView} from "../db/wrestler-directory.js";
import "../ui/roster-market.css";
import "../ui/wrestler-card.css";
import {mountWrestlerProfile,type WrestlerProfilePort} from "../ui/wrestler-profile.js";
import "../ui/wrestler-profile.css";
import {mountWorkingConnections,type WorkingConnectionsPort} from "../ui/working-connections.js";
import {mountPersonaDesk,type PersonaDeskPort} from "../ui/persona-desk.js";
import "../ui/persona-desk.css";
import "../ui/working-connections.css";
import "../ui/stable-desk.css";
import "../ui/championship-desk.css";
import "../ui/tag-team-desk.css";
import "../ui/contract-desk.css";
import "../ui/programme-desk.css";
import "../ui/results-archive.css";
import "../ui/card-editor.css";
import "../ui/talent-filter-controls.css";
import {activateWorkspaceRoot} from "../ui/workspace-root.js";
import {cinematicScope} from "../ui/cinematic-player.js";
type Scope=CardSessionScope;
async function mountCardEditor(root:HTMLElement,port:CardEditorPort){
 const loading=document.createElement("p");
 loading.className="ppw-access-loading";loading.setAttribute("role","status");
 loading.textContent="Opening your show card…";root.replaceChildren(loading);
 try{
  const {mountCardEditor:mount}=await import("../ui/card-editor.js");
  if(loading.isConnected&&loading.parentElement===root)return mount(root,port);
 }catch{
  if(loading.isConnected&&loading.parentElement===root){
   loading.textContent="The booking editor could not open. Reload the page to retry.";
   loading.setAttribute("role","alert");
  }
 }
}
// The Results → Ratings War handoff is a one-use local navigation context.
// No completed-show ID or private user detail is placed into the URL.
type ResultsRatingsOrigin={worldId:string;promotionId:string;showId:string;
 onBack?:()=>void;historyRoute?:boolean};
let pendingResultsRatingsOrigin:ResultsRatingsOrigin|null=null;
// Ephemeral next-route focus; never expose player or wrestler IDs in a URL.
let pendingProgrammeFocusPersonId:string|null=null;
// Keep a booker-approved two-person idea private to this browser session,
// and consume it exactly once for the same World and promotion.
type BackstageRivalryFocus={worldId:string;promotionId:string;
 personId:string;opponentId:string};
let pendingBackstageRivalryFocus:BackstageRivalryFocus|null=null;
/** An earned story reply opens exactly the Programme that produced it.
 * One-use and promotion-scoped; no public hash identity and no new query.
 */
type ProgrammeDeskFocus={worldId:string;promotionId:string;programmeId:string;lane?:"PLAN"};
let pendingBackstageStoryFocus:ProgrammeDeskFocus|null=null;
let pendingChampionshipLineage:{worldId:string;promotionId:string;championshipId:string}|null=null;
export function queueBackstageStoryFocus(focus:ProgrammeDeskFocus){
 if(![focus.worldId,focus.promotionId,focus.programmeId].every(x=>
  typeof x==="string"&&x.length>0&&x.length<=200))return;
 pendingBackstageStoryFocus=focus;
}
export function consumeBackstageStoryFocus(worldId:string,promotionId:string){
 const focus=pendingBackstageStoryFocus;
 pendingBackstageStoryFocus=null;
 return focus&&focus.worldId===worldId&&focus.promotionId===promotionId?focus:null;
}
let pendingContractFocus:{worldId:string;promotionId:string;personId:string}|null=null;
function openFocusedContracts(scope:Scope,personId?:string){
 pendingContractFocus=personId?{worldId:scope.worldId,promotionId:scope.promotionId,personId}:null;
 window.location.hash=hostSectionHash("contracts");
}
/** A single private route handoff to the *existing* recruitment editor.
 * No wrestler ID in a public hash or localStorage; consume only for the
 * exact World and promotion. Server verifies person and offer eligibility.
 */
type BackstageRecruitmentFocus={worldId:string;promotionId:string;
 personId:string;name:string};
let pendingBackstageRecruitmentFocus:BackstageRecruitmentFocus|null=null;
export function queueBackstageRecruitmentFocus(focus:BackstageRecruitmentFocus){
 if(![focus.worldId,focus.promotionId,focus.personId,focus.name].every(
  x=>typeof x==="string"&&!!x&&x.length<=200))return;
 pendingBackstageRecruitmentFocus=focus;
}
export function consumeBackstageRecruitmentFocus(worldId:string,promotionId:string){
 const focus=pendingBackstageRecruitmentFocus;
 pendingBackstageRecruitmentFocus=null;
 return focus&&focus.worldId===worldId&&focus.promotionId===promotionId?focus:null;
}
export function queueBackstageRivalryFocus(focus:BackstageRivalryFocus){
 if(!focus.worldId||!focus.promotionId||!focus.personId||!focus.opponentId||
  focus.personId===focus.opponentId) return;
 pendingProgrammeFocusPersonId=null;
 pendingBackstageRivalryFocus=focus;
}
export function consumeBackstageRivalryFocus(worldId:string,promotionId:string){
 const focus=pendingBackstageRivalryFocus;
 pendingBackstageRivalryFocus=null;
 return focus&&focus.worldId===worldId&&focus.promotionId===promotionId?focus:null;
}
/** A Programme → Planner click is a real host navigation, not a silent
 * view swap that leaves the browser on #/programmes. Keep the optional
 * story focus private and one-use, scoped to exactly one manager's company.
 * Planner still discovers a real editable show; no draft is fabricated.
 */
export type ProgrammeBookingFocus={worldId:string;promotionId:string;
 programmeId:string;ideaKind?:string;
 blueprintBeat?:{blueprintId:string;beatId:string};
 bookedDraft?:{draftId:string;year:number;week:number}};
let pendingProgrammeBookingFocus:ProgrammeBookingFocus|null=null;
export function queueProgrammeBookingFocus(focus:ProgrammeBookingFocus){
 if(![focus.worldId,focus.promotionId,focus.programmeId]
  .every(x=>typeof x==="string"&&x.trim().length>0&&x.length<=200))return;
 if(focus.blueprintBeat&&![focus.blueprintBeat.blueprintId,focus.blueprintBeat.beatId]
  .every(x=>typeof x==="string"&&x.trim().length>0&&x.length<=80))return;
 if(focus.bookedDraft&&(
  typeof focus.bookedDraft.draftId!=="string"||
  !focus.bookedDraft.draftId.trim()||focus.bookedDraft.draftId.length>200||
  !Number.isSafeInteger(focus.bookedDraft.year)||focus.bookedDraft.year<1||
  !Number.isSafeInteger(focus.bookedDraft.week)||focus.bookedDraft.week<1||
  focus.bookedDraft.week>52))return;
 pendingProgrammeBookingFocus=focus;
}
export function consumeProgrammeBookingFocus(worldId:string,promotionId:string){
 const pending=pendingProgrammeBookingFocus;
 pendingProgrammeBookingFocus=null;
 return pending&&pending.worldId===worldId&&pending.promotionId===promotionId?
  pending:null;
}
/** One-use, private contender-to-booking route. The selected show must still
 * verify the actual contracted champion, challenger and legal title match.
 */
export type TitleChallengeFocus={worldId:string;promotionId:string;
 championshipId:string;holderId:string;holderName:string;
 challengerId:string;challengerName:string;source?:"PROMISE"};
let pendingTitleChallenge:TitleChallengeFocus|null=null;
export function clearTitleChallengeFocus(){pendingTitleChallenge=null;}
export function queueTitleChallengeFocus(focus:TitleChallengeFocus){
 if(Object.values(focus).some(x=>typeof x!=="string"||
  !x.trim()||x.length>200)||focus.holderId===focus.challengerId)return;
 pendingTitleChallenge=focus;
}
export function consumeTitleChallengeFocus(worldId:string,promotionId:string):
 Omit<TitleChallengeFocus,"worldId"|"promotionId">|null{
 const focus=pendingTitleChallenge;pendingTitleChallenge=null;
 return focus&&focus.worldId===worldId&&focus.promotionId===promotionId?{
  championshipId:focus.championshipId,holderId:focus.holderId,
  holderName:focus.holderName,challengerId:focus.challengerId,
  challengerName:focus.challengerName,source:focus.source
 }:null;
}
// Private, one-use route from a wrestler dossier to a genuine unfinished card.
// No show ID is guessed and no booking permission is assumed from the dossier.
export type FocusedBookingWrestler={personId:string;name:string;promiseSlot?:"MATCH"|"ANGLE"};
let pendingBookingFocus:({worldId:string;promotionId:string}&FocusedBookingWrestler)|null=null;
export function clearBookingFocus(){pendingBookingFocus=null;}
export function consumeBookingFocus(worldId:string,promotionId:string):FocusedBookingWrestler|null{
 const focus=pendingBookingFocus;
 pendingBookingFocus=null;
 return focus&&focus.worldId===worldId&&focus.promotionId===promotionId?
  {personId:focus.personId,name:focus.name,promiseSlot:focus.promiseSlot}:null;
}
export function consumeProgrammeFocus():string|null{
 const focus=pendingProgrammeFocusPersonId;
 pendingProgrammeFocusPersonId=null;
 return focus;
}
/** HOT TAG's booker-directed next step uses the existing programme desk.
 * Only a one-use local focus changes. Roster authority and any subsequent
 * start/change booking remain on the server's ordinary workflows. */
function openFocusedProgrammes(root:HTMLElement,scope:Scope,personId:string){
 if(typeof personId!=="string"||!personId.trim()||personId.length>200)return;
 const destination=hostSectionHash("programmes");
 if(window.location.hash===destination){
  pendingProgrammeFocusPersonId=null;
  mountProgrammePage(root,scope,personId);
 }else{
  pendingProgrammeFocusPersonId=personId;
  window.location.hash=destination;
 }
}
/** One permanent iPhone-first entrance to every completed workspace.
 * Navigating does not advance simulation or create a new World.
 */
export function mountWorldHomePage(root:HTMLElement,scope:Scope,
 onNavigate?:(section:HostSection,focus?:HomeAttentionFocus,personId?:string,conversationId?:string)=>void,
 onOverview?:(overview:PlayerWorldOverview|null)=>void,
 manualAdvance?:WorldHomePort["manualAdvance"],
 extendBooking?:WorldHomePort["extendBooking"],
 onWeekPublished?:WorldHomePort["onWeekPublished"],
 openCompletedShow?:(showId:string)=>void,
 openUpcomingShow?:(showId:string)=>void,
 initialOverview?:PlayerWorldOverview,
 openShowtime?:()=>void){
 const call=createCardClient(scope);
 const go=(section:HostSection,fallback:()=>void)=>onNavigate?
  ()=>onNavigate(section):fallback;
 const port:WorldHomePort={
  manualAdvance,extendBooking,onWeekPublished,openShowtime,
  setSharedDarkWeek:fields=>call("setSharedDarkWeek",fields),
  claimWeeklyKP:()=>call("kpClaimWeek") as Promise<{awarded:number;reason?:string}>,
  openKayfabe:()=>onNavigate?.("wallet"),
  openAchievements:()=>onNavigate?.("achievements"),
  openLegends:()=>{if(typeof window!=="undefined")window.location.hash=legendsVaultHash;},
  load:async()=>{
   const latest=await call("overview") as PlayerWorldOverview|null;
   onOverview?.(latest);
   return latest;
  },
  dismissAttention:attentionId=>call("dismissAttention",{attentionId}),
  dismissAttentionBatch:attentionIds=>call("dismissAttentionBatch",{attentionIds}),
  openWrestler:personId=>openWrestlerDossier(root,scope,call,personId),
  planner:go("planner",()=>mountPlannerPage(root,scope,()=>mountWorldHomePage(root,scope))),
  programmes:go("programmes",()=>mountProgrammePage(root,scope)),
  openUpcomingShow,
  openProgramme:(programmeId,lane)=>{
   if(onNavigate){
    queueBackstageStoryFocus({worldId:scope.worldId,promotionId:scope.promotionId,programmeId,lane});
    onNavigate("programmes");
   }else mountProgrammePage(root,scope,undefined,undefined,programmeId,undefined,lane);
  },
  openContract:personId=>{
   if(onNavigate)openFocusedContracts(scope,personId);
   else mountContractDesk(root,contractPort(call,root,scope),
    ()=>mountWorldHomePage(root,scope),"ATTENTION",personId);
  },
  openPromisedBooking:openUpcomingShow?(showId,promise)=>{
   if(promise.decision==="PROMISE_TITLE_MATCH"){
    const title=promise.title;
    if(!title?.holderId||!title.holderName)return;
    queueTitleChallengeFocus({worldId:scope.worldId,promotionId:scope.promotionId,
     championshipId:title.id,holderId:title.holderId,holderName:title.holderName,
     challengerId:promise.personId,challengerName:promise.name,source:"PROMISE"});
   }else{
    pendingBookingFocus={worldId:scope.worldId,promotionId:scope.promotionId,
     personId:promise.personId,name:promise.name,
     promiseSlot:promise.decision==="PROMISE_SEGMENT"?"ANGLE":"MATCH"};
   }
   openUpcomingShow(showId);
  }:undefined,
  openUnfinishedCard:onNavigate?()=>onNavigate("planner","CARD"):
   ()=>mountPlannerPage(root,scope,()=>mountWorldHomePage(root,scope),true),
  roster:go("roster",()=>mountRosterMarket(root,rosterMarketPort(root,scope,call),"ROSTER")),
  market:go("market",()=>mountRosterMarket(root,rosterMarketPort(root,scope,call),"MARKET")),
  contracts:go("contracts",()=>mountContractDesk(root,contractPort(call,root,scope),
   ()=>mountWorldHomePage(root,scope))),
  contractsExpiring:onNavigate?()=>onNavigate("contracts","EXPIRING"):
   ()=>mountContractDesk(root,contractPort(call,root,scope),
    ()=>mountWorldHomePage(root,scope),"EXPIRING"),
  contractsPending:onNavigate?()=>onNavigate("contracts","PENDING"):
   ()=>mountContractDesk(root,contractPort(call,root,scope),
    ()=>mountWorldHomePage(root,scope),"PENDING"),
  backstage:go("backstage",()=>mountPersonaDesk(root,personaPort(call,root,scope),
   ()=>mountWorldHomePage(root,scope),
   ()=>mountProgrammePage(root,scope))),
  openUnreadBackstage:onNavigate?()=>onNavigate("backstage","UNREAD"):
   ()=>mountPersonaDesk(root,personaPort(call,root,scope),
    ()=>mountWorldHomePage(root,scope),()=>mountProgrammePage(root,scope),"UNREAD"),
  openBackstageThread:(personId,unread,conversationId)=>onNavigate?
   onNavigate("backstage",unread?"UNREAD":undefined,personId,conversationId):
   mountPersonaDesk(root,personaPort(call,root,scope),
    ()=>mountWorldHomePage(root,scope),()=>mountProgrammePage(root,scope),
    unread?"UNREAD":"ALL",personId,conversationId),
  results:go("results",()=>{void mountResultsArchivePage(root,scope,
    ()=>mountWorldHomePage(root,scope));}),
   openCompletedShow:openCompletedShow??(showId=>{void mountResultsPage(root,{...scope,showId},
    ()=>mountWorldHomePage(root,scope),"home");}),
  business:go("business",()=>mountBusinessDesk(root,businessPort(root,scope,call))),
  finances:go("finances",()=>mountBusinessDesk(root,businessPort(root,scope,call),"FINANCES")),
  ratingsWar:()=>{
   if(typeof window!=="undefined")window.location.hash="#/business/ratings";
  },
  staff:go("staff",()=>mountStaffDesk(root,staffPort(root,scope,call))),
  industry:go("promotions",()=>mountIndustryWorldHub(root,industryPort(root,scope,call))),
  news:go("news",()=>mountIndustryWorldHub(root,industryPort(root,scope,call))),
  calendar:go("calendar",()=>mountCalendarPage(root,scope,()=>mountWorldHomePage(root,scope))),
  championships:go("championships",()=>{void mountChampionshipsPage(root,scope,
   ()=>mountWorldHomePage(root,scope));})
 };
 return mountWorldHome(root,port,initialOverview);
}
/** Browser fetch bridge. Auth is via host's secure same-origin session cookie. */
export function mountBookingPage(root:HTMLElement,scope:Scope,
 onReturnToPlanner?:()=>void,onDraftChange?:(dirty:boolean)=>void,
 onNavigate?:(section:HostSection)=>void,
 focusProgrammeId?:string,focusProgrammeIdeaKind?:string,
 focusWrestler?:FocusedBookingWrestler,
 focusTitleChallenge?:Omit<TitleChallengeFocus,"worldId"|"promotionId">,
 focusBlueprintBeat?:{blueprintId:string;beatId:string}){
 const call=createCardClient(scope);
 const navigate=(section:HostSection,fallback:()=>void)=>onNavigate?
  ()=>onNavigate(section):fallback;
 function openProgrammeDesk(){
  const openResults=(showId:string)=>{
   void mountResultsPage(root,{...scope,showId},()=>{openProgrammeDesk();});
  };
  return mountProgrammeDesk(root,programmePort(call,root,scope,openResults,
   ()=>{void mountResultsArchivePage(root,scope,()=>{openProgrammeDesk();});}),
   ()=>{mountCardEditor(root,port);});
 }
 const port:CardEditorPort={
  onDraftChange,
  back:onReturnToPlanner,
  focusProgrammeId,
  focusProgrammeIdeaKind:focusProgrammeIdeaKind as CardEditorPort["focusProgrammeIdeaKind"],
  focusBlueprintBeat,
  focusWrestler,
  focusTitleChallenge,
  load:()=>call("load"),
  talent:(search,cursor)=>call("talent",{search,cursor}),
  stableChoices:()=>call("stableChoices"),
  specialMoments:async()=>{
   const data=await call("kpWorkspace") as {entitlements:string[]};
   return data.entitlements;
  },
  openKayfabe:navigate("kayfabe",()=>
   mountKayfabePage(root,scope,()=>mountCardEditor(root,port))),
  save:({requestId,expectedRevision,matches,segments,runningOrder})=>
   call("save",{requestId,expectedRevision,matches,segments,runningOrder}),
  confirmReady:({requestId,expectedRevision})=>
   call("ready",{requestId,expectedRevision}),
  requestCreativeConsent:({requestId,expectedRevision,slotId,personId,proposedMatch})=>
   call("creativeConsent",{requestId,expectedRevision,slotId,personId,
    ...(proposedMatch===undefined?{}:{proposedMatch})}),
  planFinale:({requestId,expectedRevision,programmeId,showId,slotId,payoff})=>
   call("planProgrammeFinale",{requestId,expectedRevision,programmeId,
    targetShowId:showId,targetSlotId:slotId,payoff}),
  openPlanner:()=>{
   if(onNavigate){onNavigate("planner");return;}
   // A reminder can enter directly at #/planner/card. Leaving that
   // one-time action must clear the focus route or a later reload would
   // unexpectedly jump back into the same card.
   if(typeof window!=="undefined"&&window.location.hash===plannerCardHash){
    window.location.hash=hostSectionHash("planner");
    return;
   }
   mountPlannerPage(root,scope,()=>mountCardEditor(root,port));
  },
  openProgrammes:navigate("programmes",()=>{openProgrammeDesk();}),
  openChampionships:navigate("championships",()=>{void mountChampionshipsPage(root,scope,()=>mountCardEditor(root,port));}),
  openTagTeams:navigate("teams",()=>mountTagTeamDesk(root,tagTeamPort(call,root,scope),()=>mountCardEditor(root,port))),
  openContracts:navigate("contracts",()=>mountContractDesk(root,contractPort(call,root,scope),()=>mountCardEditor(root,port))),
  openRoster:navigate("roster",()=>mountRosterMarket(root,rosterMarketPort(root,scope,call),"ROSTER")),
  openMarket:navigate("market",()=>mountRosterMarket(root,rosterMarketPort(root,scope,call),"MARKET")),
  openBusiness:navigate("commercials",()=>mountBusinessDesk(root,businessPort(root,scope,call), "COMMERCIAL")),
  openStaff:navigate("staff",()=>mountStaffDesk(root,staffPort(root,scope,call))),
  openGorilla:async(showId,refresh)=>{
   const {mountGorillaDesk}=await import("../ui/gorilla-desk.js");
   if(!root.isConnected||root.querySelector(".ppw-gorilla-sheet"))return;
   const focus=document.activeElement;
   const sheet=document.createElement("dialog");
   sheet.className="ppw-gorilla-sheet";
   sheet.setAttribute("aria-label","Tactical audibles");
   const close=document.createElement("button");
   close.type="button";close.className="ppw-staff-button";close.textContent="Close";
   const body=document.createElement("div");
   let saved=false;
   sheet.append(close,body);root.append(sheet);
   const back=mountGorillaDesk(body,{showId,
    load:()=>call("gorillaWorkspace"),
    save:async input=>{
     const result=await call("saveGorillaShow",{...input,targetShowId:input.showId});
     const status=(result as {status?:string}).status;
     if(status==="APPLIED"||status==="REPLAYED")saved=true;
     return result;
    },
    back:()=>sheet.close()
   });
   close.onclick=back;
   sheet.oncancel=event=>{event.preventDefault();back();};
   sheet.onclose=()=>{
    sheet.remove();
    if(saved)refresh();
    else if(focus instanceof HTMLElement)focus.focus();
   };
   sheet.showModal();
  },
  openIndustry:navigate("industry",()=>mountIndustryWorldHub(root,industryPort(root,scope,call))),
  openStables:navigate("stables",()=>mountStableDesk(root,stablePort(call,root,scope),
   ()=>mountCardEditor(root,port))),
  openWorkingConnections:navigate("connections",()=>mountWorkingConnections(root,workingPort(call,root,scope),
   ()=>mountCardEditor(root,port))),
  openPersona:navigate("backstage",()=>mountPersonaDesk(root,personaPort(call,root,scope),
   ()=>mountCardEditor(root,port),()=>openProgrammeDesk())),
  openProfile:(personId,holder,onClose)=>mountWrestlerProfile(holder,
   wrestlerProfilePort(call,holder,scope,onClose),personId,onClose),
 };
 return mountCardEditor(root,port);
}

/** Public World title records; each reign page is a separate, bounded read. */
export async function mountChampionshipsPage(root:HTMLElement,scope:Scope,
 onBack?:()=>void,initialScope:"WORLD"|"MINE"="MINE"){
 const call=createCardClient(scope);
 const focus=pendingChampionshipLineage;
 pendingChampionshipLineage=null;
 const port:ChampionshipPort={
  loadDirectory:()=>call("championships"),
  createChampionship:({requestId,expectedRevision,name,kind})=>
   call("createChampionship",{requestId,expectedRevision,name,kind}),
  vacateChampionship:input=>call("vacateChampionship",input),
  loadTournaments:tournamentId=>call("tournaments",tournamentId?{tournamentId}:{}),
  createTournament:input=>call("createTournament",input),
  replaceEntrant:input=>call("replaceTournamentEntrant",input),
  cancelTournament:({requestId,expectedRevision,tournamentId})=>
   call("cancelTournament",{requestId,expectedRevision,tournamentId}),
  loadHistory:(titlePromotionId,championshipId,cursor)=>
   call("championshipHistory",{titlePromotionId,championshipId,cursor}),
  planTitleChallenge:choice=>{
   queueTitleChallengeFocus({worldId:scope.worldId,
    promotionId:scope.promotionId,...choice});
   window.location.hash=plannerCardHash;
  },
  openWrestler:(id:string)=>{
   const back=()=>void mountChampionshipsPage(root,scope,onBack,initialScope);
   return mountWrestlerProfile(root,wrestlerProfilePort(call,root,scope,back),id,back);
  }
 };
 return mountChampionshipDesk(root,port,onBack,initialScope,
  focus?.worldId===scope.worldId&&focus.promotionId===scope.promotionId?focus.championshipId:undefined);
}

/** Independent Promotion tournament route; all mutations remain server-authoritative. */
export function mountTournamentsPage(root:HTMLElement,scope:Scope,onBack:()=>void){
 const call=createCardClient(scope);
 const port:TournamentPort={
  loadTournaments:tournamentId=>call("tournaments",tournamentId?{tournamentId}:{}),
  createTournament:input=>call("createTournament",input),
  replaceEntrant:input=>call("replaceTournamentEntrant",input),
  cancelTournament:input=>call("cancelTournament",input),
  planTitleChallenge:choice=>{
   queueTitleChallengeFocus({worldId:scope.worldId,promotionId:scope.promotionId,...choice});
   location.hash=plannerCardHash;
  }
 };
 return mountTournamentDesk(root,port,onBack);
}

function contractPort(call:ReturnType<typeof createCardClient>,
 root:HTMLElement,scope:Scope):ContractDeskPort{
 return {load:()=>call("contracts"),
  requestDates:({requestId,expectedRevision,contractId,additionalDates,additionalPayment})=>
   call("requestContractDates",{requestId,expectedRevision,contractId,additionalDates,additionalPayment}),
  cancelDates:({requestId,expectedRevision,dateRequestId})=>
   call("cancelContractDates",{requestId,expectedRevision,dateRequestId}),
  renewal:({requestId,expectedRevision,contractId,delegation})=>
   call("renewContract",{requestId,expectedRevision,contractId,delegation}),
  reviseFinalOffer:({requestId,expectedRevision,personId,finalOfferId,terms})=>
   call("submitContractOffer",{requestId,expectedRevision,personId,finalOfferId,terms}),
  negotiatedRenewal:({requestId,expectedRevision,personId,sourceContractId,terms})=>
   call("submitContractOffer",{requestId,expectedRevision,personId,sourceContractId,terms}),
  withdrawRenewal:({requestId,expectedRevision,proposalId})=>
   call("withdrawContractRenewal",{requestId,expectedRevision,proposalId}),
  withdrawOffer:({requestId,expectedRevision,offerId})=>
   call("withdrawContractOffer",{requestId,expectedRevision,offerId}),
  openWrestler:personId=>openWrestlerDossier(root,scope,call,personId)};
}
function industryPort(root:HTMLElement,scope:Scope,
 call:ReturnType<typeof createCardClient>,openResults?:(showId:string)=>void,onBack?:()=>void):IndustryHubPort{
 return {
  cinematicScope:cinematicScope(scope),
  load:()=>call("industry"),
  promoterRelations:{
   load:()=>call("talentSharing"),
   loadShared:()=>call("sharedSupershow"),
   changeShared:(action,expectedRevision,requestId)=>call("sharedSupershowAction",{action,expectedRevision,requestId}),
   searchVenues:search=>call("sharedVenues",{search}),
   titles:lender=>call("sharedTitles",{lender}),
   openResults:showId=>{void mountResultsPage(root,{...scope,showId},
    ()=>mountIndustryWorldHub(root,industryPort(root,scope,call)),"industry");},
   loadMedia:()=>call("strategicMedia"),
   playMedia:(action,expectedRevision,requestId)=>call("mediaPlay",{...action,expectedRevision,requestId}),
   search:(lender,search)=>call("partnerTalent",{lender,search}),
   change:(action,expectedRevision,requestId)=>call("talentPact",{action,expectedRevision,requestId})
  },
  news:()=>call("industryNews"),
  heritage:()=>call("worldHeritage"),
  legends:()=>call("legendsVault"),
  legendSeen:legendId=>call("legendSeen",{legendId}),
  collectLegend:legendId=>call("kpAction",{kind:"COLLECT_LEGEND",legendId,requestId:crypto.randomUUID()}),
  olderMoments:cursor=>call("worldMomentsOlder",{cursor}),
  rankings:()=>call("worldRankings"),
  careers:search=>call("worldCareerSearch",{search}),
  records:()=>call("promotionRecordBook"),
  featured:targetPromotionId=>call("industryFeatured",{targetPromotionId}),
  publicResults:(targetPromotionId,targetShowId)=>call("publicResults",{targetPromotionId,targetShowId}),
  openWrestler:personId=>openWrestlerDossier(root,scope,call,personId),
  openProgrammes:personId=>openFocusedProgrammes(root,scope,personId),
  openBusiness:()=>mountBusinessDesk(root,businessPort(root,scope,call),"COMMERCIAL"),
  openMarket:()=>mountTalentMarketPage(root,scope),
  openPlanner:()=>mountPlannerPage(root,scope,
   ()=>mountIndustryWorldHub(root,industryPort(root,scope,call))),
  openOwnResults:openResults??(showId=>{void mountResultsPage(root,{...scope,showId},
   ()=>mountIndustryWorldHub(root,industryPort(root,scope,call)),"industry");}),
  back:onBack??(scope.showId?()=>mountBookingPage(root,scope):
   ()=>{window.location.hash=hostSectionHash("home");})
 };
}
export function mountIndustryPage(root:HTMLElement,scope:Scope,initialLegends?:LegendsVaultView,
 openResults?:(showId:string)=>void,onBack?:()=>void){
 const call=createCardClient(scope);
 return mountIndustryWorldHub(root,industryPort(root,scope,call,openResults,onBack),initialLegends);
}
/** Account-only card binder: one lazy Vault query, no extra World scan. */
export function mountCollectionPage(root:HTMLElement,scope:Scope){
 const call=createCardClient(scope);
 let view:LegendsVaultView|null=null,expanded:string|null=null;
 let albumState:LegendAlbumState={page:"ALL",query:"",sort:"CATALOGUE",sheet:0};
 let returnFocusId:string|null=null;
 let returnFocusFrom:"highlights"|"album"="album";
 let error="",busy=true;
 const render=()=>{
  clearLegendRevealPortal();
  activateWorkspaceRoot(root,"ppw-industry");
  root.classList.add("ppw-collection-screen");
  root.replaceChildren();
  if(error){
   const notice=document.createElement("p");notice.className="ppw-alert ppw-error";
   notice.textContent=error;root.append(notice);
  }
  if(!view){
   const note=document.createElement("p");note.className="ppw-industry-muted";
   note.textContent=busy?"Opening your personal card album…":"Collection unavailable";
   root.append(note);return;
  }
  const content=document.createElement("section");
  content.className="ppw-industry-list ppw-collection";
  content.dataset.legendAlbumPage=albumState.page;
  drawLegendAlbum(content,view,{
   showCard:id=>{
    if(!expanded){
     returnFocusId=id;
     returnFocusFrom=document.activeElement?.closest(".ppw-album-highlight-card")?
      "highlights":"album";
    }
    expanded=id;render();
   },
   closeCard:()=>{
    expanded=null;render();
    if(returnFocusId){
     const area=returnFocusFrom==="highlights"?
      ".ppw-album-highlight-card":".ppw-album-slot";
     const item=Array.from(root.querySelectorAll<HTMLElement>(area))
      .find(x=>x.dataset.legendId===returnFocusId);
     const button=returnFocusFrom==="highlights"?
      item as HTMLButtonElement|undefined:
      item?.querySelector<HTMLButtonElement>(".ppw-album-open-card");
     button?.focus({preventScroll:true});
    }
    returnFocusId=null;
   }
  },expanded,undefined,albumState,next=>{albumState=next;});
  root.append(content);
 };
 render();
 void call("legendsVault").then(data=>{view=data as LegendsVaultView;error="";})
  .catch(e=>{error=e instanceof Error?e.message:"Collection unavailable";})
  .finally(()=>{busy=false;if(root.isConnected)render();});
}
function staffPort(root:HTMLElement,scope:Scope,
 call:ReturnType<typeof createCardClient>):StaffPort{
 return {load:()=>call("staff"),
  consult:()=>call("staffConsultation"),
  save:input=>call("setStaffContinuity",input),
  saveGorilla:input=>call("setGorillaPolicy",input),
  hire:input=>call("hireStaff",input),
  release:input=>call("releaseStaff",input),
  renew:input=>call("renewStaff",input),
  openGorilla:()=>void mountGorillaPage(root,scope,()=>mountStaffDesk(root,staffPort(root,scope,call))),
  openContracts:personId=>openFocusedContracts(scope,personId),
  openRoster:()=>{window.location.hash=hostSectionHash("roster");},
  openProspect:personId=>openWrestlerDossier(root,scope,call,personId),
  openMarket:()=>{window.location.hash=hostSectionHash("market");},
  openProgrammes:programmeId=>{
   if(programmeId)queueBackstageStoryFocus({...scope,programmeId});
   window.location.hash=hostSectionHash("programmes");
  },
  openBusiness:()=>{window.location.hash=hostSectionHash("business");},
  openBackstage:(personId,conversationId)=>{
   window.dispatchEvent(new CustomEvent("ppw:open-backstage",{detail:{personId,conversationId}}));
  },
  back:scope.showId?()=>mountBookingPage(root,scope):
   ()=>mountWorldHomePage(root,scope)
 };
}
export async function mountGorillaPage(root:HTMLElement,scope:Scope,onBack?:()=>void){
 const {mountGorillaDesk}=await import("../ui/gorilla-desk.js");
 if(!root.isConnected)return;
 const call=createCardClient(scope);return mountGorillaDesk(root,{load:()=>call("gorillaWorkspace"),save:input=>call("saveGorillaShow",{...input,targetShowId:input.showId}),back:onBack??(()=>{location.hash=hostSectionHash("staff");})});
}
export function mountStaffPage(root:HTMLElement,scope:Scope){
 const call=createCardClient(scope);
 return mountStaffDesk(root,staffPort(root,scope,call));
}
/** Header KP route: fetch the wallet only when the player opens it. */
export function mountKayfabePage(root:HTMLElement,scope:Scope,onBack:()=>void,
 onAchievements:()=>void=()=>{window.location.hash=hostSectionHash("achievements");},mode:"wallet"|"cosmetics"|"legacy"="legacy"){
 const call=createCardClient(scope);
 return mountKayfabeDesk(root,{
  load:()=>call("kpWorkspace"),claim:()=>call("kpClaimWeek"),
  apply:action=>call("kpAction",{...action}),back:onBack,backLabel:"← Back",
  openAchievements:onAchievements,mode
 });
}
/** Independent lazy Trophy Room route; no extra read on World Home. */
export function mountAchievementsPage(root:HTMLElement,scope:Scope,
 onBack:()=>void,onWallet:()=>void){
 const call=createCardClient(scope);
 return mountAchievementDesk(root,{
  load:()=>call("achievements") as Promise<TrophyRoomView>,
  back:onBack,openWallet:onWallet
 });
}
function businessPort(root:HTMLElement,scope:Scope,
 call:ReturnType<typeof createCardClient>,onBack?:()=>void):BusinessPort{
 return {
  load:()=>call("business"),
  renamePromotion:async name=>{
   const response=await fetch("/api/promotion-identity",{
    method:"POST",credentials:"same-origin",
    headers:{"content-type":"application/json","x-ppw-csrf":scope.csrfToken},
    body:JSON.stringify({action:"RENAME",promotionId:scope.promotionId,name})
   });
   const body=await response.json().catch(()=>({error:"Promotion identity unavailable"})) as
    {name?:string;changed?:boolean;error?:string};
   if(!response.ok)throw new Error(body.error??"Could not rename promotion");
   if(typeof body.name!=="string")throw new Error("Invalid promotion rename response");
   return {name:body.name,changed:body.changed===true};
  },
  signCommercial:input=>call("signCommercial",input),
  requestBroadcastDay:input=>call("requestBroadcastDay",input),
  setSpendingPlan:input=>call("setSpendingPlan",{...input}),
  setSportingGoal:input=>call("setSportingGoal",input),
  previewRestructure:()=>call("previewRestructure"),
  restructure:input=>call("restructurePromotion",input),
  openKayfabe:()=>mountKayfabeDesk(root,{
   load:()=>call("kpWorkspace"),claim:()=>call("kpClaimWeek"),
   apply:action=>call("kpAction",{...action}),
   back:()=>mountBusinessDesk(root,businessPort(root,scope,call))
  }),
  openResults:showId=>{void mountResultsPage(root,{...scope,showId},
    ()=>mountBusinessDesk(root,businessPort(root,scope,call),"EVENTS"),"business");},
  openRoster:()=>mountRosterMarket(root,rosterMarketPort(root,scope,call),"ROSTER"),
  openStaff:()=>{window.location.hash=hostSectionHash("staff");},
  openContracts:()=>mountContractDesk(root,contractPort(call,root,scope),
   ()=>mountBusinessDesk(root,businessPort(root,scope,call))),
  back:onBack??(scope.showId?()=>mountBookingPage(root,scope):
   ()=>mountWorldHomePage(root,scope))
 };
}
export function businessPaneForHash(hash:string){
 const businessPanes:Record<string,"OVERVIEW"|"FINANCES"|"COMMERCIAL"|
  "RATINGS"|"STANDING"|"ACTIVITY"|"EVENTS"|"TERRITORIES">={
  "#/business":"OVERVIEW","#/finances":"FINANCES",
  "#/commercials":"COMMERCIAL","#/ratings-war":"RATINGS",
  "#/business/ratings":"RATINGS",
  "#/business-standing":"STANDING","#/business-activity":"ACTIVITY",
  "#/business-events":"EVENTS","#/business-territories":"TERRITORIES"};
 return businessPanes[hash]??"OVERVIEW";
}
export function mountBusinessPage(root:HTMLElement,scope:Scope){
 const call=createCardClient(scope);
 const isRatings=["#/business/ratings","#/ratings-war"].includes(window.location.hash);
 const startingPane=businessPaneForHash(window.location.hash);
 const origin=pendingResultsRatingsOrigin;
 pendingResultsRatingsOrigin=null;
 const returning=isRatings&&origin?.worldId===scope.worldId&&
  origin.promotionId===scope.promotionId?origin:null;
 const goBack=returning?()=>{
  if(returning.historyRoute){window.history.back();return;}
  // Embedders can open a report inside an existing workspace.
  window.history.replaceState(null,"","#/results");
  void mountResultsPage(root,{...scope,showId:returning.showId},
   returning.onBack??(()=>void mountResultsArchivePage(root,scope)),"results");
 }:undefined;
 const port=businessPort(root,scope,call,goBack);
 if(goBack)port.returnToResults=goBack;
 return mountBusinessDesk(root,port,startingPane);
}
function wrestlerProfilePort(call:ReturnType<typeof createCardClient>,
 root:HTMLElement,scope:Scope,onBack:()=>void,origin?:HTMLElement):WrestlerProfilePort{
 const openWorkspace=(section:HostSection)=>{
  // Dossier portals live outside the host page. Remove them before routing
  // so a fixed modal never traps the destination behind an old overlay.
  if(root.classList.contains("ppw-profile-overlay"))onBack();
  window.location.hash=hostSectionHash(section);
 };
 return {
  load:personId=>call("wrestlerProfile",{personId}),
  career:personId=>call("wrestlerCareer",{personId}),
  saveProject:input=>call("saveCareerProject",input),
  save:({personId,requestId,expectedRevision,primaryStyle,secondaryStyle,
   signatureMoves,finishingMoves})=>call("saveWrestlerRepertoire",{
    personId,requestId,expectedRevision,primaryStyle,secondaryStyle,
    signatureMoves,finishingMoves}),
  openBackstage:(personId,conversationId)=>{
   // Remove the dossier portal before changing the host route, otherwise
   // the old fixed overlay would trap the full-screen Messages workspace.
   if(root.classList.contains("ppw-profile-overlay"))onBack();
   window.dispatchEvent(new CustomEvent("ppw:open-backstage",{detail:{personId,conversationId}}));
  },
  openContracts:personId=>mountContractDesk(root,contractPort(call,root,scope),
   onBack,"ATTENTION",personId),
  openPlanner:()=>openWorkspace("planner"),
  // The editor's own dossier is already on a card. Do not render a button
  // which would appear actionable but merely return without navigating.
  ...(scope.showId?{}:{openBooking:(personId:string,name:string)=>{
   // Resolve the actual draft via Planner rather than guessing its identity.
   if(root.classList.contains("ppw-profile-overlay"))onBack();
   pendingBookingFocus={worldId:scope.worldId,promotionId:scope.promotionId,
    personId,name};
   window.location.hash=plannerCardHash;
  }}),
  openProgrammes:(personId,programmeId)=>{
   if(programmeId){
    if(window.location.hash===hostSectionHash("programmes")&&origin){
     onBack();mountProgrammePage(origin,scope,personId,undefined,programmeId);return;
    }
    queueBackstageStoryFocus({...scope,programmeId});
   }
   if(!programmeId&&window.location.hash!==hostSectionHash("programmes"))
    pendingProgrammeFocusPersonId=personId;
   openWorkspace("programmes");
  },
  openTagTeams:()=>openWorkspace("teams"),
  openStables:()=>openWorkspace("stables")
 };
}
function rosterMarketPort(root:HTMLElement,scope:Scope,
 call:ReturnType<typeof createCardClient>):RosterMarketPort{
 const open=(mode:DirectoryView)=>mountRosterMarket(root,
  rosterMarketPort(root,scope,call),mode);
 return {
  load:(filter:DirectoryFilter)=>call("wrestlerDirectory",{filter}),
  offer:({personId,requestId,expectedRevision,terms})=>
   call("submitContractOffer",{personId,requestId,expectedRevision,terms}),
  openContracts:(personId?:string)=>{
   if(!personId&&location.hash==="#/market"){location.hash=hostSectionHash("contracts");return;}
   mountContractDesk(root,contractPort(call,root,scope),()=>open("ROSTER"),"ATTENTION",personId);
  },
  openTagTeams:(workspace="TEAMS")=>mountTagTeamDesk(root,tagTeamPort(call,root,scope),
   ()=>open("ROSTER"),workspace,"← Back to roster"),
  openChampionships:()=>void mountChampionshipsPage(root,scope,()=>open("ROSTER"),"MINE"),
  openStables:()=>mountStableDesk(root,stablePort(call,root,scope),
   ()=>open("ROSTER")),
  backToBooking:scope.showId?()=>mountBookingPage(root,scope):undefined,
  backToHome:()=>mountWorldHomePage(root,scope),
  openBusiness:()=>mountBusinessDesk(root,businessPort(root,scope,call)),
  openStaff:()=>mountStaffDesk(root,staffPort(root,scope,call)),
  openIndustry:()=>mountIndustryWorldHub(root,industryPort(root,scope,call)),
  // A dossier opens over the current directory. Filtering, current page
  // and expanded cards survive, with no second directory read on return.
  openWrestler:(personId:string)=>openWrestlerDossier(root,scope,call,personId)
 };
}
/** Independent roster and recruitment routes. The hosting app can mount them
 * directly, while the card editor provides discoverable navigation.
 */
export function mountRosterPage(root:HTMLElement,scope:Scope){
 const call=createCardClient(scope);
 return mountRosterMarket(root,rosterMarketPort(root,scope,call),"ROSTER");
}
export function mountCareerPage(root:HTMLElement,scope:Scope){
 const call=createCardClient(scope);
 return mountCareerDesk(root,{directory:filter=>call("wrestlerDirectory",{filter}),profile:personId=>call("wrestlerProfile",{personId}),save:input=>call("saveCareerProject",input),dossier:personId=>openWrestlerDossier(root,scope,call,personId)});
}
export function mountTalentMarketPage(root:HTMLElement,scope:Scope){
 const call=createCardClient(scope);
 const focus=consumeBackstageRecruitmentFocus(scope.worldId,scope.promotionId);
 return mountRosterMarket(root,rosterMarketPort(root,scope,call),"MARKET",
  focus??undefined);
}
/** Contracts are promotion-private and require a real verified session. */
export function mountContractsPage(root:HTMLElement,scope:Scope,
 focus:ContractFocus="ATTENTION",onBack?:()=>void){
 const call=createCardClient(scope);
 const pending=pendingContractFocus;
 pendingContractFocus=null;
 const personId=pending?.worldId===scope.worldId&&pending.promotionId===scope.promotionId?pending.personId:undefined;
 return mountContractDesk(root,contractPort(call,root,scope),onBack,focus,personId);
}

function tagTeamPort(call:ReturnType<typeof createCardClient>,
 root:HTMLElement,scope:Scope):TagTeamPort{
 return {load:()=>call("tagTeams"),
  create:({requestId,expectedRevision,name,personIds})=>
   call("createTagTeam",{requestId,expectedRevision,name,personIds}),
  createTrio:({requestId,expectedRevision,name,personIds})=>
   call("createTrio",{requestId,expectedRevision,name,personIds}),
  rename:({requestId,expectedRevision,name,teamId})=>
   call("renameTagTeam",{requestId,expectedRevision,name,teamId}),
  openWrestler:personId=>openWrestlerDossier(root,scope,call,personId)};
}
/** Independent tag-team roster route, without a current booking draft. */
export function mountTagTeamsPage(root:HTMLElement,scope:Scope){
 return mountTagTeamDesk(root,tagTeamPort(createCardClient(scope),root,scope));
}

/** A history route independent of particular rivalries or show cards. */
export async function mountResultsArchivePage(root:HTMLElement,scope:Scope,onBack?:()=>void,
 openShow?:(showId:string)=>void){
 const call=createCardClient(scope);
 return mountResultsArchive(root,{
  load:(cursor)=>call("resultsArchive",cursor?{cursor}:{}),
  open:openShow??(showId=>{void mountResultsPage(root,{...scope,showId},
   ()=>{void mountResultsArchivePage(root,scope,onBack);},"results archive");}),
  back:onBack,
 });
}

/** One explicit media scrum request when a manager opens a premium report.
 * Signed actor comes from the existing cookie, never browser-provided IDs.
 */
async function scrumRequest(scope:Scope,fields:Record<string,unknown>){
 const response=await fetch("/api/media-scrum",{
  method:"POST",credentials:"same-origin",
  headers:{"content-type":"application/json","x-ppw-csrf":scope.csrfToken},
  body:JSON.stringify({...fields,promotionId:scope.promotionId,showId:scope.showId})
 });
 const body=await response.json().catch(()=>({error:"Press conference unavailable"}));
 if(!response.ok)throw new Error(body.error??"Press conference unavailable");
 return body;
}
/** Host may open the resolved-show broadcast without any write capability. */
export async function mountResultsPage(root:HTMLElement,scope:Scope,onBack?:()=>void,
 backLabel="programmes",navigation?:ResultsNavigation){
 let openingPress=false;
 const pressPort={
  read:()=>scrumRequest(scope,{action:"READ"}) as Promise<PremiumPressView>,
  answer:(questionId:import("../domain/premium-media-scrum.js").ScrumQuestionId,
   answerIndex:number)=>scrumRequest(scope,{
    action:"ANSWER",questionId,answerIndex}) as Promise<{answerIndex:number}>,
  dismiss:()=>scrumRequest(scope,{action:"DISMISS"}) as Promise<{dismissed:boolean}>
 };
 async function openPress(source:HTMLButtonElement){
  if(openingPress)return;
  openingPress=true;source.disabled=true;
  source.parentElement?.querySelector(".ppw-ringside-press-error")?.remove();
  try{
   const [{mountPremiumPressScrum},session]=await Promise.all([
    import("../ui/premium-press-screen.js"),pressPort.read(),
   ]);
   if(!source.isConnected)return;
   const scroll=window.scrollY;
   const press=document.createElement("div");
   press.className="ppw-ringside-press";press.tabIndex=-1;
   root.dataset.pressActive="true";root.append(press);
   mountPremiumPressScrum(press,pressPort,session,()=>{
    press.remove();delete root.dataset.pressActive;
    window.scrollTo({top:scroll,behavior:"instant"});
    source.focus({preventScroll:true});
   });
   window.scrollTo({top:0,behavior:"instant"});press.focus({preventScroll:true});
  }catch(e){
   if(!source.isConnected)return;
   const error=document.createElement("p");
   error.className="ppw-ringside-press-error ppw-alert ppw-error";
   error.setAttribute("role","alert");
   error.textContent=e instanceof Error?e.message:"Press conference unavailable";
   source.after(error);
  }finally{
   openingPress=false;source.disabled=false;
  }
 }
 const loading=document.createElement("p");
 loading.className="ppw-access-loading";loading.textContent="Opening Ringside…";
 root.replaceChildren(loading);
 let mountShowResults:typeof import("../ui/show-results.js").mountShowResults;
 try{({mountShowResults}=await import("../ui/show-results.js"));}
 catch{
  if(root.isConnected)loading.textContent="Ringside could not open. Reload the page to retry.";
  return;
 }
 if(!root.isConnected)return;
 await mountShowResults(root,{
  cinematicScope:cinematicScope(scope),
  load:()=>createCardClient(scope)("results") as Promise<CompletedShowView>,
  openPress:source=>void openPress(source),
  openNext:(destination,focus)=>{
   if(destination==="programmes"&&focus?.programmeId)
    queueBackstageStoryFocus({...scope,programmeId:focus.programmeId});
   if(destination==="championships"&&focus?.championshipId)
    pendingChampionshipLineage={...scope,championshipId:focus.championshipId};
   window.location.hash=hostSectionHash(destination);
  },
  openRatings:()=>{
   if(scope.showId)pendingResultsRatingsOrigin={
    worldId:scope.worldId,promotionId:scope.promotionId,
    showId:scope.showId,onBack,historyRoute:!!navigation?.openShow};
   window.location.hash="#/business/ratings";
  },
  openWrestler:personId=>openWrestlerDossier(root,scope,createCardClient(scope),personId),
  openProgrammes:personId=>openFocusedProgrammes(root,scope,personId),
  navigation:{...navigation,back:onBack,openArchive:navigation?.openArchive??(()=>void mountResultsArchivePage(root,scope,onBack,navigation?.openShow))},
  commentary:async()=>{
   const res=await fetch("/api/results-commentary",{
    method:"POST",credentials:"same-origin",
    headers:{"content-type":"application/json","x-ppw-csrf":scope.csrfToken},
    body:JSON.stringify({worldId:scope.worldId,promotionId:scope.promotionId,
     showId:scope.showId})
   });
   if(!res.ok)return {status:"unavailable" as const};
   return res.json();
  }
 });
 if(onBack){
  const back=document.createElement("button");
  back.type="button";back.textContent="← Back";
  back.className="ppw-programme-action";
  back.onclick=onBack;
  root.prepend(back);
 }
}

/** A modal dossier preserves the working card, negotiation or rivalry underneath.
 * Its two reads (profile + opt-in career) never run on list render.
 */
function openWrestlerDossier(root:HTMLElement,scope:Scope,
 call:ReturnType<typeof createCardClient>,personId:string):void{
 const previouslyFocused=document.activeElement instanceof HTMLElement?
  document.activeElement:null;
 const overlay=document.createElement("div");
 overlay.className="ppw-profile-overlay";
 overlay.setAttribute("role","dialog");
 overlay.setAttribute("aria-modal","true");
 overlay.setAttribute("aria-label","Wrestler dossier");
 overlay.tabIndex=-1;
 overlay.scrollTop=0;
 const close=()=>{
  overlay.remove();
  if(previouslyFocused?.isConnected)previouslyFocused.focus({preventScroll:true});
 };
 // Portal outside transformed and scrolled ancestors so iOS Safari's
  // fixed-position dossier remains visible and independently scrollable.
  document.body.append(overlay);
  mountWrestlerProfile(overlay,wrestlerProfilePort(call,overlay,scope,close,root),
  personId,close);
 overlay.focus({preventScroll:true});
 overlay.scrollTop=0;
}

function programmePort(call:ReturnType<typeof createCardClient>,
 root:HTMLElement,scope:Scope,
 openResults?:(showId:string)=>void,openArchive?:()=>void):ProgrammeDeskPort{
 return {
  load:()=>call("programmes"),openResults,openArchive,
  openPlanner:(programmeId,ideaKind,blueprintBeat,bookedDraft)=>{
   // The authenticated host owns #/planner and #/card history. In contrast
   // to mounting a Planner over #/programmes, a real hash navigation lets
   // iPhone Back/reload, the bottom drawer and selected-card recovery agree.
   // Keep the optional wrestler-created story context off the public URL.
   if(programmeId)queueProgrammeBookingFocus({
    worldId:scope.worldId,promotionId:scope.promotionId,programmeId,ideaKind,
    blueprintBeat,bookedDraft});
   const destination=hostSectionHash("planner");
   if(window.location.hash!==destination)window.location.hash=destination;
   else{
    // No hashchange fires for a repeat navigation to the same section.
    const focus=consumeProgrammeBookingFocus(scope.worldId,scope.promotionId);
    const backToProgrammes=()=>{window.location.hash=hostSectionHash("programmes");};
    const openSelectedCard=(draftId:string,programmeId?:string)=>{
     mountBookingPage(root,{...scope,showId:draftId},
      ()=>mountPlannerPage(root,scope,backToProgrammes,false,undefined,openSelectedCard),
      undefined,undefined,programmeId??focus?.programmeId,focus?.ideaKind,
      undefined,undefined,focus?.blueprintBeat);
    };
    mountPlannerPage(root,scope,backToProgrammes,!!focus,undefined,
     openSelectedCard,focus?.programmeId);
   }
  },
  openWrestler:personId=>openWrestlerDossier(root,scope,call,personId),
  start:({requestId,expectedRevision,sideA,sideB,programmeFormat,championshipId})=>
   call("startProgramme",{requestId,expectedRevision,sideA,sideB,
    programmeFormat,championshipId}),
  end:({requestId,expectedRevision,programmeId})=>
   call("endProgramme",{requestId,expectedRevision,programmeId}),
  saveCreativeIntent:({requestId,expectedRevision,programmeId,creativeIntent})=>
   call("saveProgrammeCreativeIntent",{requestId,expectedRevision,
    programmeId,creativeIntent}),
  planFinale:({requestId,expectedRevision,programmeId,showId,slotId,payoff})=>
   call("planProgrammeFinale",{requestId,expectedRevision,programmeId,
    targetShowId:showId,targetSlotId:slotId,payoff}),

  standingConsent:({requestId,expectedRevision,programmeId,
   personId,matchType,permittedOutcome,termWeeks})=>
   call("standingProgrammeConsent",{requestId,expectedRevision,programmeId,
    personId,matchType,permittedOutcome,termWeeks}),
  chooseDirection:({requestId,expectedRevision,programmeId,showId,slotId,choice})=>
   call("chooseProgrammeDirection",{requestId,expectedRevision,
    programmeId,sourceShowId:showId,sourceSlotId:slotId,choice}),
 };
}
export function mountProgrammePage(root:HTMLElement,scope:Scope,
 focusPersonId?:string,focusOpponentId?:string,focusProgrammeId?:string,
 navigation?:{openShow(showId:string):void;openArchive():void},focusLane?:"PLAN"){
 const call=createCardClient(scope);
 const showResult=navigation?.openShow??((showId:string)=>{void mountResultsPage(root,{...scope,showId},
  ()=>mountProgrammePage(root,scope,focusPersonId));});
 return mountProgrammeDesk(root,programmePort(call,root,scope,showResult,
  navigation?.openArchive??(()=>{void mountResultsArchivePage(root,scope,
   ()=>mountProgrammePage(root,scope,focusPersonId));})),
  undefined,focusPersonId,focusOpponentId,focusProgrammeId,focusLane);
}

function stablePort(call:ReturnType<typeof createCardClient>,
 root:HTMLElement,scope:Scope):StableDeskPort{
 return {
  load:()=>call("stables"),
  create:({requestId,expectedRevision,name,personIds})=>
   call("createStable",{requestId,expectedRevision,name,personIds}),
  add:({requestId,expectedRevision,stableId,personId})=>
   call("addStableMember",{requestId,expectedRevision,stableId,personId}),
  remove:({requestId,expectedRevision,stableId,personId})=>
   call("removeStableMember",{requestId,expectedRevision,stableId,personId}),
  disband:({requestId,expectedRevision,stableId})=>
   call("disbandStable",{requestId,expectedRevision,stableId}),
  openWrestler:personId=>openWrestlerDossier(root,scope,call,personId),
 };
}
/** Routed stable roster component for the eventual Roster > Stables tab. */
export function mountStablesPage(root:HTMLElement,scope:Scope){
 return mountStableDesk(root,stablePort(createCardClient(scope),root,scope));
}

function workingPort(call:ReturnType<typeof createCardClient>,
 root:HTMLElement,scope:Scope):WorkingConnectionsPort{
 return {load:(personId)=>call("workingConnections",
  personId?{personId}:{}),
  openWrestler:personId=>openWrestlerDossier(root,scope,call,personId)};
}
/** The Roster > Singles / Working Connections page, without draft writes. */
export function mountWorkingConnectionsPage(root:HTMLElement,scope:Scope){
 return mountWorkingConnections(root,workingPort(createCardClient(scope),root,scope));
}

function personaPort(call:ReturnType<typeof createCardClient>,
 root:HTMLElement,scope:Scope):PersonaDeskPort{
 return {
  load:personId=>call("backstage",personId?{personId}:{inboxOnly:true}),
  promises:(view,cursor)=>call("backstagePromises",{view,cursor}),
  consultStaff:()=>call("staffConsultation"),
  markRead:personId=>call("markBackstageRead",{personId}),
  markWorldRead:mailId=>call("markBackstageWorldRead",{mailId}),
  chooseStoryFollowUp:input=>call("chooseBackstageStoryFollowUp",input),
  openContract:personId=>openFocusedContracts(scope,personId),
  openStoryProgramme:programmeId=>{
   queueBackstageStoryFocus({worldId:scope.worldId,
    promotionId:scope.promotionId,programmeId});
   window.location.hash=hostSectionHash("programmes");
  },
  respondNetwork:input=>call("respondBackstageNetwork",input),
  respondStaff:input=>call("respondBackstageStaff",input),
  respondDisagreement:input=>call("respondBackstageDisagreement",input),
  respondPartner:input=>call("respondPartnerMediation",input),
  respondFreeAgent:input=>call("respondBackstageFreeAgent",input),
  openRecruitment:(personId,name)=>{
   queueBackstageRecruitmentFocus({worldId:scope.worldId,
    promotionId:scope.promotionId,personId,name});
   window.location.hash=hostSectionHash("market");
  },
  openDepartment:destination=>{window.location.hash=hostSectionHash(({
   COMMERCIALS:"commercials",CONTRACTS:"contracts",PROGRAMMES:"programmes",
   STAFF:"staff",MARKET:"market"} as const)[destination]);},
  archiveThread:(personId,archived)=>call("backstageArchive",{personId,archived}),
  decide:({conversationId,decision,requestId,expectedRevision})=>
   call("backstageDecision",{conversationId,decision,requestId,expectedRevision}),
  request:({personId,gimmickId,requestId,expectedRevision})=>
   call("requestPersona",{personId,gimmickId,requestId,expectedRevision}),
  openWrestler:personId=>openWrestlerDossier(root,scope,call,personId),
  openPlanner:()=>{window.location.hash=hostSectionHash("planner");},
 };
}
/** Direct wrestler-directory route; display never edits a booked card. */
export function mountPersonaPage(root:HTMLElement,scope:Scope,
 filter:"ALL"|"UNREAD"="ALL",initialPersonId?:string,onBack?:()=>void,conversationId?:string){
 return mountPersonaDesk(root,personaPort(createCardClient(scope),root,scope),
  onBack,(personId,opponentId)=>{
   queueBackstageRivalryFocus({worldId:scope.worldId,
    promotionId:scope.promotionId,personId,opponentId});
   window.location.hash=hostSectionHash("programmes");
  },filter,initialPersonId,conversationId);
}

/** Host-level planner entry point. The existing card editor remains the
 * authoritative booking surface, with the selected draft's ID in scope.
 */
export function mountPlannerPage(root:HTMLElement,scope:Scope,onBack?:()=>void,
 openUnfinishedCard=false,initialTarget?:import("../ui/world-calendar.js").CalendarPlanningTarget,
 onOpenBooking?:(draftId:string,programmeId?:string,replaceEntry?:boolean)=>void,
 focusedProgrammeId?:string,bookThisWeek=false){
 const call=createCardClient(scope);
 const port:PlannerPort={
  load:()=>call("planner"),
  openSupershow:trigger=>{
   const relations=industryPort(root,scope,call).promoterRelations;
   if(!relations)return;
   void import("../ui/promoter-relations.js").then(m=>m.openPromoterRelations(relations,trigger,"SHARED"));
  },
  save:input=>call("planShow",input),
  saveCreativeOutline:input=>call("saveCreativeOutline",input),
  // Resume the same booked date after a broadcaster detour, with fresh
  // contract terms rather than returning the player to World Home.
  openDeals:target=>mountBusinessDesk(root,businessPort(root,scope,call,
   ()=>mountPlannerPage(root,scope,onBack,false,target,onOpenBooking)),"COMMERCIAL"),
  openCard:(draftId,programmeId,replaceEntry)=>onOpenBooking?onOpenBooking(draftId,programmeId,replaceEntry):
   mountBookingPage(root,{...scope,showId:draftId},
    undefined,undefined,undefined,programmeId),
  openCalendar:()=>mountCalendarPage(root,scope,
   ()=>mountPlannerPage(root,scope,onBack,false,undefined,onOpenBooking),onOpenBooking)
 };
 return mountPlanner(root,port,onBack,openUnfinishedCard,initialTarget,
  focusedProgrammeId,bookThisWeek);
}

/** Show identity recurrence editor; no private rival draft plans are exposed. */
export function mountCalendarPage(root:HTMLElement,scope:Scope,onBack?:()=>void,
 onOpenBooking?:(draftId:string)=>void){
 const call=createCardClient(scope);
 const port:CalendarPort={
  load:()=>call("calendar"),
  save:input=>call("saveCalendar",input),
  archive:input=>call("archiveCalendar",input),
  saveAnnual:input=>call("saveAnnualPremium",input),
  renameBooked:input=>call("renameBookedPremium",input),
  openCard:draftId=>onOpenBooking?onOpenBooking(draftId):
   mountBookingPage(root,{...scope,showId:draftId}),
  openPlanner:target=>mountPlannerPage(root,scope,
   ()=>mountCalendarPage(root,scope,onBack,onOpenBooking),false,target,onOpenBooking)
 };
 return mountWorldCalendar(root,port,onBack??(()=>mountPlannerPage(root,scope)));
}
