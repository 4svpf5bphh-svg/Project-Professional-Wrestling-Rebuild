import type {GuidanceTopic} from "../domain/right-hand-guidance.js";
import {bookingErrorMessage,deskErrorMessage,cardActionDomain,actionStatusMessage} from "./card-error-feedback.js";
/** Browser transport for the authenticated PPW booking and results surface.
 * The hosting app supplies a CSRF token from the verified session.
 * Neither the actor identity nor World state comes from browser payloads.
 */
export type WorldPosition={revision:number;year:number;week:number};
export interface CardSessionScope {
 worldId:string;promotionId:string;showId:string;csrfToken:string;
 /** Browser-only preference scope. Never sent in the card request. */
 playerId?:string;
 promotionName?:string;
 /** Allows a suspended editor to resume after the same manager signs in again. */
 readCsrfToken?:()=>string|undefined;
 /** Cache-backed projections report their authoritative World snapshot. */
 observeWorld?:(position:WorldPosition)=>boolean;
 onWorkspaceRead?:(method:string)=>void;
 mentorSubscreen?:(root:HTMLDialogElement,topic:GuidanceTopic,trigger:HTMLElement)=>void;
}
function worldPosition(method:string,response:Record<string,unknown>):WorldPosition|undefined{
 const value=method==="overview"?response.world as Record<string,unknown>|undefined:response;
 if(!value)return;
 const revision=method==="overview"?value.revision:value.worldRevision;
 const index=value.currentWeekIndex;
 const year=method==="wrestlerDirectory"&&typeof index==="number"?Math.floor(index/52)+1:
  method==="backstage"?value.worldYear:value.year;
 const week=method==="wrestlerDirectory"&&typeof index==="number"?index%52+1:
  method==="backstage"?value.worldWeek:value.week;
 if(typeof revision==="number"&&Number.isSafeInteger(revision)&&
  typeof year==="number"&&typeof week==="number")return {revision,year,week};
}
const worldReads=new Set(["overview","business","wrestlerDirectory","backstage","industry","programmes"]);

export function createCardClient(scope:CardSessionScope,
 transport:typeof fetch=fetch){
 if(!scope||!["worldId","promotionId","csrfToken"].every(k=>{
  const value=scope[k as keyof CardSessionScope];
  return typeof value==="string"&&value.trim().length>0&&value.length<=200;
 }))throw new Error("Authenticated booking session required");
 const {worldId,promotionId,showId,csrfToken}=scope;
 if(typeof showId!=="string"||showId.length>200)
  throw new Error("Invalid optional booking draft");
 return async function call(method:string,extra:Record<string,unknown>={}){
  const result=await request(method,extra);
  scope.onWorkspaceRead?.(method);
  if(!scope.observeWorld||!worldReads.has(method))return result;
  const position=worldPosition(method,result);
  if(!position||scope.observeWorld(position))return result;
  // A publication can overtake a workspace read already on the wire.
  // Refresh that read once. Mutations are never retried here.
  const latest=await request(method,extra);
  const refreshed=worldPosition(method,latest);
  if(refreshed&&!scope.observeWorld(refreshed))
   throw new Error("The World changed while this workspace was loading. Open it again.");
  return latest;
 };
 async function request(method:string,extra:Record<string,unknown>){
  if(!["overview","phoneNotifications","savePushDevice","removePushDevice","territoryWar","planRoadTrip","chooseWarStipulation","darkMatch","planDarkMatch","rivalNight","callMainEvent","raiseCrowdSign","nameForfeitShow","callInFavour","setRightHand","setRightHandGuidance","rightHandHistory","rightHandResults","setSharedDarkWeek","dismissAttention","dismissAttentionBatch","load","talent","previewHeadBooker","save","ready","creativeConsent","results","programmes","startProgramme","endProgramme","saveProgrammeCreativeIntent","planProgrammeFinale","chooseProgrammeDirection","standingProgrammeConsent","stables","createStable",
   "addStableMember","removeStableMember","disbandStable","setStableRole","stableChoices",
   "workingConnections","persona","requestPersona","backstage","markBackstageRead",
   "markBackstageWorldRead","chooseBackstageStoryFollowUp","respondBackstageNetwork","respondBackstageStaff","respondBackstageDisagreement","respondBackstageFreeAgent","respondPartnerMediation","respondBackstageCurveball",
   "notebook","lockerRoom","backstagePromises","backstageArchive","backstageDecision","backstageRest","resultsArchive","publicResults",
   "championships","championshipHistory","tournaments","createChampionship","vacateChampionship","changeInterimTitle","setChampionshipHeritage","createTournament","cancelTournament","replaceTournamentEntrant","tagTeams","createTagTeam","disbandTagTeam","renameTagTeam","createTrio",
   "planner","planShow","bookingSkeletons","changeBookingSkeleton","saveCreativeOutline","calendar","saveCalendar","archiveCalendar","saveAnnualPremium","renameBookedPremium","contracts","wrestlerDirectory","wrestlerProfile","wrestlerCareer","saveWrestlerRepertoire","saveCareerProject","dojo","changeDojo","submitContractOffer","business","signCommercial","requestBroadcastDay","setFeaturedAct","setSpendingPlan","setSportingGoal","setBoardMandate","acceptCareerMove","setHouseStyle","setArenaStyle","previewRestructure","restructurePromotion","staff","staffConsultation","setStaffContinuity","setGorillaPolicy","gorillaWorkspace","saveGorillaShow","hireTalentManager","releaseTalentManager","hireStaff","releaseStaff","renewStaff","industry","sharedSupershow","sharedSupershowAction","sharedVenues","sharedTitles","strategicMedia","mediaPlay","talentSharing","partnerTalent","talentPact","industryNews","ratingsChallenges","changeRatingsChallenge","confirmPromoterStatement","worldHeritage","legendsVault","legendSeen","worldMomentsOlder","kpWorkspace","achievements","kpClaimWeek","kpAction","industryFeatured","worldRankings","rivalryLedger","worldCareerSearch","promotionRecordBook","requestContractDates","cancelContractDates","renewContract",
   "setContractExpiryInstruction","withdrawContractRenewal","withdrawContractOffer","characterManagerOptions","assignCharacterManager","setWrestlerAlignment"].includes(method))
   throw new Error("Unknown card action");
  if(["load","talent","previewHeadBooker","save","ready","results"].includes(method)&&!showId)
   throw new Error("A booked show is required for this action");
  const token=scope.readCsrfToken?scope.readCsrfToken():csrfToken;
  if(!token)throw new Error("Sign in to the promotion again before continuing.");
  let response:Response;
  try{response=await transport("/api/card",{
   method:"POST",credentials:"same-origin",
   headers:{"content-type":"application/json","x-ppw-csrf":token},
   body:JSON.stringify({...extra,worldId,promotionId,showId,method}),
  });}catch{throw new Error("Network unavailable. Check your connection and retry this action.");}
  if(response.status===401&&typeof window!=="undefined")
   window.dispatchEvent(new Event("ppw:session-lost"));
  if(!response.ok){
   let correction:string|null=null;
   let reference="";
   if(response.status===400){
    try{
     const rejected:unknown=await response.json();
     if(rejected&&typeof rejected==="object"&&!Array.isArray(rejected)){
      const record=rejected as Record<string,unknown>;
      correction=cardActionDomain(method)==="booking"?
       bookingErrorMessage(record.code):deskErrorMessage(record.code);
      if(typeof record.reference==="string"&&/^[a-f0-9]{12}$/.test(record.reference))
       reference=" Support reference: "+record.reference+".";
     }
    }catch{ /* Proxy and malformed errors must not leak sensitive response bodies. */ }
   }
   throw new Error((correction??actionStatusMessage(method,response.status))+reference);
  }
  return response.json();
 }
}

/** Small rival-night commands read the revision first, so an unrelated change
 * elsewhere in the World never turns a tap into a failure. */
export async function rivalCommand(call:ReturnType<typeof createCardClient>,method:"callMainEvent"|"raiseCrowdSign"|"nameForfeitShow"|"planRoadTrip"|"chooseWarStipulation"|"planDarkMatch",
 input:Record<string,unknown>){
 const requestId=crypto.randomUUID();
 for(let attempt=0;attempt<2;attempt++){
  const overview=await call("overview") as {world:{revision:number}};
  const receipt=await call(method,{...input,requestId,expectedRevision:overview.world.revision}) as {status:string;revision:number};
  if(receipt.status!=="STALE")return receipt;
 }
 throw new Error("The World moved on for a moment. Try again.");
}
