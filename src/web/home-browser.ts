import {rememberTerritoryWarVisit} from "../ui/territory-war-visit.js";
import type {WrestlerDirectoryData} from "../ui/roster-market.js";
import {mountWorldHome,type WorldHomePort} from "../ui/world-home.js";
import "../ui/world-home.css";
import {createCardClient,type CardSessionScope,rivalCommand} from "./card-client.js";
import {businessRatingsHash,hostSectionHash,legendsVaultHash,type HostSection,type HomeAttentionFocus} from "./host-navigation.js";
import {openFocusedContracts,queueBackstageStoryFocus,queueBookingFocus,queueTitleChallengeFocus} from "./workspace-focus.js";
import type {PlayerWorldOverview} from "../db/player-world-overview.js";

/** Home loads its compact overview and links to the host's scoped workspaces. */
export function mountWorldHomePage(root:HTMLElement,scope:CardSessionScope,
 onNavigate:(section:HostSection,focus?:HomeAttentionFocus,personId?:string,conversationId?:string)=>void,
 onOverview:(overview:PlayerWorldOverview|null)=>void,
 manualAdvance:WorldHomePort["manualAdvance"],
 extendBooking:WorldHomePort["extendBooking"],
 onWeekPublished:WorldHomePort["onWeekPublished"],
 openCompletedShow:(showId:string)=>void,
 openUpcomingShow:(showId:string)=>void,
 initialOverview:PlayerWorldOverview|undefined,
 openShowtime:WorldHomePort["openShowtime"],
 chooseAssistant?:()=>void,openAssistantHistory?:()=>void){
 const call=createCardClient(scope);
 const go=(section:HostSection,focus?:HomeAttentionFocus)=>()=>onNavigate(section,focus);
 const port:WorldHomePort={
  ringsideScope:scope.playerId?{worldId:scope.worldId,playerId:scope.playerId}:undefined,
  manualAdvance,extendBooking,onWeekPublished,openShowtime,chooseAssistant,openAssistantHistory,
  setSharedDarkWeek:fields=>call("setSharedDarkWeek",fields),
  claimWeeklyKP:()=>call("kpClaimWeek"),
  openKayfabe:go("wallet"),
  openAchievements:go("achievements"),
  openLegends:()=>{window.location.hash=legendsVaultHash;},
  load:async()=>{
   const latest=await call("overview") as PlayerWorldOverview|null;
   onOverview(latest);
   return latest;
  },
  dismissAttention:attentionId=>call("dismissAttention",{attentionId}),
  dismissAttentionBatch:attentionIds=>call("dismissAttentionBatch",{attentionIds}),
  onAttentionRead:onOverview,
  openWrestler:personId=>{
   void import("./card-browser.js").then(({openWrestlerDossier})=>{
    if(root.isConnected)openWrestlerDossier(root,scope,call,personId);
   }).catch(()=>{
    if(!root.isConnected)return;
    const notice=document.createElement("p");
    notice.className="ppw-access-error";notice.setAttribute("role","alert");
    notice.textContent="The dossier could not open. Check your connection and try again.";
    root.querySelector(".ppw-access-error")?.remove();root.prepend(notice);
   });
  },
  planner:go("planner"),
  programmes:go("programmes"),
  openUpcomingShow,
  openProgramme:(programmeId,lane)=>{
   queueBackstageStoryFocus({worldId:scope.worldId,promotionId:scope.promotionId,programmeId,lane});
   onNavigate("programmes");
  },
  openContract:(personId,contractId)=>openFocusedContracts(scope,personId,contractId),
  openPromisedBooking:(showId,promise)=>{
   if(promise.decision==="PROMISE_TITLE_MATCH"){
    const title=promise.title;
    if(!title?.holderId||!title.holderName)return;
    queueTitleChallengeFocus({worldId:scope.worldId,promotionId:scope.promotionId,
     championshipId:title.id,holderId:title.holderId,holderName:title.holderName,
     challengerId:promise.personId,challengerName:promise.name,source:"PROMISE"});
   }else queueBookingFocus(scope,{personId:promise.personId,name:promise.name,
    promiseSlot:promise.decision==="PROMISE_SEGMENT"?"ANGLE":"MATCH"});
   openUpcomingShow(showId);
  },
  openUnfinishedCard:go("planner","CARD"),
  roster:go("roster"),
  market:go("market"),
  contracts:go("contracts"),
  contractsExpiring:go("contracts","EXPIRING"),
  contractsPending:go("contracts","PENDING"),
  backstage:go("backstage"),
  openUnreadBackstage:go("backstage","UNREAD"),
  openBackstageThread:(personId,unread,conversationId)=>
   onNavigate("backstage",unread?"UNREAD":undefined,personId,conversationId),
  results:go("results"),
  openCompletedShow,
  business:go("business"),commercials:go("commercials"),
  favour:fields=>call("callInFavour",fields),
  finances:go("finances"),
  tryoutRoster:async()=>(await call("wrestlerDirectory",{filter:{view:"ROSTER",sort:"POPULARITY",limit:40}}) as WrestlerDirectoryData).people,
  rivalNight:{load:()=>call("rivalNight"),
   call:(targetShowId,picked)=>rivalCommand(call,"callMainEvent",{targetShowId,picked}),
   raiseSign:(targetShowId,sign)=>rivalCommand(call,"raiseCrowdSign",{targetShowId,sign:sign.words,design:sign.design}),
   nameShow:(challengeId,name)=>rivalCommand(call,"nameForfeitShow",{challengeId,name})},
  ratingsWar:()=>{window.location.hash=businessRatingsHash;},
  territoryWar:()=>{rememberTerritoryWarVisit();window.location.hash=hostSectionHash("business-territories");},
  staff:go("staff"),
  industry:go("promotions"),
  news:go("news"),
  calendar:go("calendar"),
  championships:go("championships"),
 };
 return mountWorldHome(root,port,initialOverview);
}
