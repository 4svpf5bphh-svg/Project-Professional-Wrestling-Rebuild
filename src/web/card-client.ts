import {bookingErrorMessage,deskErrorMessage,cardActionDomain,actionStatusMessage} from "./card-error-feedback.js";
/** Browser transport for the authenticated PPW booking and results surface.
 * The hosting app supplies a CSRF token from the verified session.
 * Neither the actor identity nor World state comes from browser payloads.
 */
export interface CardSessionScope {
 worldId:string;promotionId:string;showId:string;csrfToken:string;
 /** Browser-only preference scope. Never sent in the card request. */
 playerId?:string;
 /** Allows a suspended editor to resume after the same manager signs in again. */
 readCsrfToken?:()=>string|undefined;
}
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
  if(!["overview","setSharedDarkWeek","dismissAttention","dismissAttentionBatch","load","talent","save","ready","creativeConsent","results","programmes","startProgramme","endProgramme","saveProgrammeCreativeIntent","planProgrammeFinale","chooseProgrammeDirection","standingProgrammeConsent","stables","createStable",
   "addStableMember","removeStableMember","disbandStable","setStableRole","stableChoices",
   "workingConnections","persona","requestPersona","backstage","markBackstageRead",
   "markBackstageWorldRead","chooseBackstageStoryFollowUp","respondBackstageNetwork","respondBackstageStaff","respondBackstageDisagreement","respondBackstageFreeAgent","respondPartnerMediation","respondBackstageCurveball",
   "backstagePromises","backstageArchive","backstageDecision","resultsArchive","publicResults",
   "championships","championshipHistory","tournaments","createChampionship","vacateChampionship","changeInterimTitle","setChampionshipHeritage","createTournament","cancelTournament","replaceTournamentEntrant","tagTeams","createTagTeam","renameTagTeam","createTrio",
   "planner","planShow","saveCreativeOutline","calendar","saveCalendar","archiveCalendar","saveAnnualPremium","renameBookedPremium","contracts","wrestlerDirectory","wrestlerProfile","wrestlerCareer","saveWrestlerRepertoire","saveCareerProject","dojo","changeDojo","submitContractOffer","business","signCommercial","requestBroadcastDay","setSpendingPlan","setSportingGoal","setBoardMandate","acceptCareerMove","setHouseStyle","previewRestructure","restructurePromotion","staff","staffConsultation","setStaffContinuity","setGorillaPolicy","gorillaWorkspace","saveGorillaShow","hireTalentManager","releaseTalentManager","hireStaff","releaseStaff","renewStaff","industry","sharedSupershow","sharedSupershowAction","sharedVenues","sharedTitles","strategicMedia","mediaPlay","talentSharing","partnerTalent","talentPact","industryNews","worldHeritage","legendsVault","legendSeen","worldMomentsOlder","kpWorkspace","achievements","kpClaimWeek","kpAction","industryFeatured","worldRankings","rivalryLedger","worldCareerSearch","promotionRecordBook","requestContractDates","cancelContractDates","renewContract",
   "withdrawContractRenewal","withdrawContractOffer"].includes(method))
   throw new Error("Unknown card action");
  if(["load","talent","save","ready","results"].includes(method)&&!showId)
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
 };
}
