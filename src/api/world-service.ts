import {setPromotionArenaStyle} from "../db/promotion-arena-style.js";
import {setPromotionHouseStyle} from "../db/promotion-house-style.js";
import {acceptCareerMove} from "../db/voluntary-career-moves.js";
import {changeDojoPlace,readDevelopmentalDojo} from "../db/developmental-dojo.js";
import {setBoardMandate,type BoardObjective} from "../db/board-seasons.js";
import {setSportingGoal,type SportingGoalKind} from "../db/promotion-sporting-goals.js";
import {changeInterimTitleCycle,type InterimCycleInput} from "../db/interim-championships.js";
import {vacatePromotionChampionship,type VacateChampionshipInput} from "../db/championship-vacancies.js";
import {saveCareerProject,type CareerProjectEdit} from "../db/career-projects.js";
import {readBackstagePromiseBook,type PromiseBookCursor,type PromiseBookView} from "../db/backstage-promise-book.js";
import {readTournamentWorkspace,createTournament,cancelTournament,replaceTournamentEntrant,type CreateTournamentInput,type CancelTournamentInput,type ReplaceTournamentEntrantInput}
 from "../db/tournament-workspace.js";
import {readPromotionCalendar,upsertPromotionSeries,archivePromotionSeries,
 type SeriesMutation,type ArchiveSeries} from "../db/calendar-workspace.js";
import {saveAnnualPremiumPlan,renameBookedPremiumEdition,
 type AnnualPremiumMutation,type RenameBookedPremiumInput}
 from "../db/annual-premium-calendar.js";
import {readSixWeekPlanner,planShowWeek,saveCreativeOutline,
 type PlanWeekInput,type CreativeOutlineInput}
 from "../db/planner-workspace.js";
import {readTagTeamWorkspace,createTagTeam,disbandTagTeam,nameTagTeam,createTrio,
 type CreateTagTeam,type DisbandTagTeam,type NameTagTeam,type CreateTrio}
 from "../db/tag-team-workspace.js";
import {readChampionshipDirectory,readChampionshipHistory,type ReignCursor}
 from "../db/championship-history.js";
import {setChampionshipHeritageRule,createPromotionChampionship,type CreateChampionshipInput}
 from "../db/championship-management.js";
import type { TransactionPool } from "../db/transaction.js";
import {readCompletedShowView} from "../db/show-results-view.js";
import {readPublicCompletedShow} from "../db/public-completed-show.js";
import {readCompletedShowArchive,type ShowArchiveCursor} from "../db/completed-show-archive.js";
import {readWorkingConnections} from "../db/working-connections-workspace.js";
import {readPortablePersonaWorkspace} from "../db/portable-persona-workspace.js";
import {markBackstageThreadRead} from "../db/backstage-conversations.js";
import {markWorldMailRead} from "../db/backstage-world-mail.js";
import {replyToBackstageCurveball,type CurveballReplyInput} from "../db/backstage-curveballs.js";
import {chooseBackstageStoryFollowUp,type BackstageStoryFollowUpInput}
 from "../db/backstage-story-follow-up.js";
import {replyToBroadcaster,type NetworkReplyInput} from "../db/backstage-network-replies.js";
import {respondToStaffMail,type StaffReplyInput} from "../db/backstage-staff-replies.js";
import {respondToStaffDisagreement,type DisagreementInput} from "../db/backstage-staff-disagreements.js";
import {respondToFreeAgent,type RecruitmentResponseInput} from "../db/backstage-free-agent-replies.js";
import {respondToPartnerMediation,type PartnerReplyInput} from "../db/backstage-partner-replies.js";
import {setBackstageThreadArchive} from "../db/backstage-thread-archive.js";
import {decideBackstageRequest,proposeBackstageRest,type BackstageDecisionInput,type BackstageRestProposalInput} from "../db/backstage-conversations.js";
import {requestPortablePersonaChange,type PersonaChangeInput}
 from "../db/portable-persona-change.js";
import {readStableWorkspace,readActiveStableChoices,
 createStable,addStableMember,removeStableMember,disbandStable,setStableRole,
 type CreateStableInput,type ChangeStableInput,type DisbandStableInput,type StableRoleInput}
 from "../db/stable-workspace.js";
import {readProgrammeWorkspace,startProgramme,endProgramme,chooseProgrammeDirection,chooseProgrammeFinale,
 saveProgrammeCreativeIntent,
 type StartProgrammeInput,type EndProgrammeInput,type ProgrammeDirectionInput,type ProgrammeFinaleInput,
 type ProgrammeCreativeIntentInput} from "../db/programme-workspace.js";
import { joinWorld } from "../db/membership-operations.js";
import { submitPromotionClaim } from "../db/promotion-commands.js";
import { readPlayerWorldOverview } from "../db/player-world-overview.js";
import {dismissResolvedOfferAttention,dismissResolvedAttentionBatch} from "../db/player-attention-dismissals.js";
import { listAvailablePromotions } from "../db/available-promotions.js";
import {setStaffContinuity} from "../db/staff-continuity.js";
import {readStaffWorkspace} from "../db/staff-workspace.js";
import {setGorillaPolicy,type GorillaPolicyInput} from "../db/gorilla-position.js";
import {readGorillaWorkspace,saveGorillaShowInstructions,
 type SaveGorillaShowInput} from "../db/gorilla-workspace.js";
import {hireWorldTalentManager,releaseWorldTalentManager,hireWorldStaff,releaseWorldStaff,renewWorldStaff,type StaffEmploymentInput}
 from "../db/staff-employment.js";
import {readIndustryWorldHub,readIndustryFeaturedTalent} from "../db/industry-world-hub.js";
import {readIndustryWorldNews,type NewsRequest} from "../db/industry-news.js";
import {readWorldTalentRankings,searchPublicWorldCareers} from "../db/world-records.js";
import {readLegendsVault,markLegendRevealSeen} from "../db/legends-vault.js";
import {readWorldHeritage,readOlderWorldMoments,type WorldMomentCursor}
 from "../db/world-honours.js";
import {readKayfabeWorkspace,readPromoterAchievementWorkspace,claimKayfabeWeek,applyKayfabeAction,type KpAction}
 from "../db/kayfabe-points.js";
import {readPromotionRecordBook} from "../db/promotion-record-book.js";
import {requestAdditionalDates,readPendingDateRequests,cancelDateRequest} from "../db/contract-date-requests.js";
import {setContractExpiryInstruction} from "../db/contract-expiry-instructions.js";
import {withdrawRenewal} from "../db/withdraw-contract-renewal.js";
import type {RenewalDelegation} from "../domain/delegated-renewal.js";
import {proposeSameTermsRenewal} from "../db/contract-renewals.js";
import {readContractDesk} from "../db/contract-desk-workspace.js";
import {readBusinessWorkspace} from "../db/business-workspace.js";
import {setPromotionSpendingPlan} from "../db/promotion-spending-plan.js";
import {signCommercialDeal} from "../db/commercial-deals.js";
import {requestBroadcastDay} from "../db/broadcast-day-request.js";
import {previewHumanPromotionRestructure,applyHumanPromotionRestructure}
 from "../db/human-promotion-restructuring.js";
import {readWrestlerDirectory,type DirectoryFilter} from "../db/wrestler-directory.js";
import {readWrestlerProfile,editWrestlerRepertoire,type RepertoireEdit}
 from "../db/wrestler-profile.js";
import {readWrestlerCareer} from "../db/wrestler-career.js";
import {markPreparedShowReady} from "../db/ready-prepared-show.js";
import {submitManualContractOffer,withdrawManualContractOffer,readPendingContractOffers} from "../db/manual-contract-offers.js";
import type {OfferTerms} from "../domain/contract-economics.js";
import {chooseShowMarketAndTickets,readShowMarketOptions}
 from "../db/show-booking-commerce.js";
import type {TicketStrategy} from "../domain/legacy-show-economics.js";
import {requestMatchCreativeConsent} from "../db/match-creative-consent.js";
import {readShowCardEditor,readBookableCardTalent,saveShowCardMatches,
 type EditedMatchSlot,type EditedSegmentSlot} from "../db/show-card-editor.js";

/** Authenticated read-only finance and territory desk. No financial writes. */
export async function businessAsActor(context:WorldApiContext,
 worldId:string,promotionId:string){
 validate(context.actor.playerId,"actor");validate(worldId,"World");
 validate(promotionId,"promotion");
 return readBusinessWorkspace(context.pool,{worldId,promotionId,
  playerId:context.actor.playerId});
}
/** Owner allocations do not change finance settlement or invent spend. */
export async function setPromotionHouseStyleAsActor(context:WorldApiContext,
 input:WorldMutationInput&{promotionId:string;style:unknown}){
 validate(context.actor.playerId,"actor");validateMutation(input);validate(input.promotionId,"promotion");
 return setPromotionHouseStyle(context.pool,{...input,playerId:context.actor.playerId});
}
export async function setPromotionArenaStyleAsActor(context:WorldApiContext,
 input:WorldMutationInput&{promotionId:string;style:unknown}){
 validate(context.actor.playerId,"actor");validateMutation(input);validate(input.promotionId,"promotion");
 return setPromotionArenaStyle(context.pool,{...input,playerId:context.actor.playerId});
}
export async function dojoAsActor(context:WorldApiContext,worldId:string,promotionId:string){
 validate(worldId,"World");validate(promotionId,"promotion");validate(context.actor.playerId,"actor");
 return readDevelopmentalDojo(context.pool,{worldId,promotionId,playerId:context.actor.playerId});
}
export async function changeDojoAsActor(context:WorldApiContext,
 input:Omit<Parameters<typeof changeDojoPlace>[1],"playerId">){
 validate(context.actor.playerId,"actor");validateMutation(input);
 validate(input.promotionId,"promotion");validate(input.personId,"wrestler");
 return changeDojoPlace(context.pool,{...input,playerId:context.actor.playerId});
}
export async function acceptCareerMoveAsActor(context:WorldApiContext,
 input:Omit<Parameters<typeof acceptCareerMove>[1],"playerId">){
 validate(context.actor.playerId,"actor");validateMutation(input);
 validate(input.promotionId,"promotion");validate(input.targetPromotionId,"offered promotion");
 return acceptCareerMove(context.pool,{...input,playerId:context.actor.playerId});
}
export async function setBoardMandateAsActor(context:WorldApiContext,input:{
 worldId:string;promotionId:string;requestId:string;expectedRevision:number;objective:BoardObjective|null;
}){
 validate(context.actor.playerId,"actor");validateMutation(input);validate(input.promotionId,"promotion");
 return setBoardMandate(context.pool,{...input,playerId:context.actor.playerId});
}
export async function setSportingGoalAsActor(context:WorldApiContext,
 input:WorldMutationInput&{promotionId:string;goal:SportingGoalKind|null;targetWeeks:number}){
 validate(context.actor.playerId,"actor");validateMutation(input);validate(input.promotionId,"promotion");
 return setSportingGoal(context.pool,{...input,playerId:context.actor.playerId});
}
export async function spendingPlanAsActor(context:WorldApiContext,
 input:{worldId:string;promotionId:string;requestId:string;
 expectedRevision:number;weeklyWageLimit:number;showTalentLimit:number;
 cashReserve:number}){
 validate(context.actor.playerId,"actor");validateMutation(input);
 validate(input.promotionId,"promotion");
 return setPromotionSpendingPlan(context.pool,{...input,playerId:context.actor.playerId});
}
/** Authoritative broadcast/sponsor signing — client prices are never trusted. */
export async function signCommercialDealAsActor(context:WorldApiContext,
 input:{worldId:string;promotionId:string;requestId:string;
  expectedRevision:number;offerCode:string}){
 validate(context.actor.playerId,"actor");validateMutation(input);
 validate(input.promotionId,"promotion");validate(input.offerCode,"offer");
 return signCommercialDeal(context.pool,{...input,playerId:context.actor.playerId});
}
/** A broadcaster may approve a manager-initiated contract day amendment.
 * This uses the same membership, revision and single-World authority as sign.
 */
export async function requestBroadcastDayAsActor(context:WorldApiContext,
 input:{worldId:string;promotionId:string;requestId:string;
 expectedRevision:number;dealId:string;requestedDay:number}){
 validate(context.actor.playerId,"actor");validateMutation(input);
 validate(input.promotionId,"promotion");validate(input.dealId,"deal");
 return requestBroadcastDay(context.pool,{...input,playerId:context.actor.playerId});
}
/** Explicitly authorised human rescue, sharing revision/replay safeguards. */
export async function previewRestructureAsActor(context:WorldApiContext,
 worldId:string,promotionId:string){
 validate(context.actor.playerId,"actor");validate(worldId,"World");
 validate(promotionId,"promotion");
 return previewHumanPromotionRestructure(context.pool,{worldId,promotionId,
  playerId:context.actor.playerId});
}
export async function restructurePromotionAsActor(context:WorldApiContext,
 input:{worldId:string;promotionId:string;requestId:string;expectedRevision:number}){
 validate(context.actor.playerId,"actor");validateMutation(input);
 validate(input.promotionId,"promotion");
 return applyHumanPromotionRestructure(context.pool,{
  ...input,playerId:context.actor.playerId});
}
/** Acknowledging completed contract news never touches the World revision. */
export async function dismissAttentionAsActor(context:WorldApiContext,
 worldId:string,promotionId:string,attentionId:string){
 validate(context.actor.playerId,"actor");validate(worldId,"World");
 validate(promotionId,"promotion");
 return dismissResolvedOfferAttention(context.pool,{
  worldId,promotionId,playerId:context.actor.playerId,attentionId});
}
/** One atomic acknowledgement of published outcomes; the authenticated
 * player identity is never accepted from a browser-supplied request.
 */
export async function dismissAttentionBatchAsActor(context:WorldApiContext,
 worldId:string,promotionId:string,attentionIds:readonly string[]){
 validate(context.actor.playerId,"actor");validate(worldId,"World");
 validate(promotionId,"promotion");
 return dismissResolvedAttentionBatch(context.pool,{
  worldId,promotionId,playerId:context.actor.playerId,attentionIds});
}
/** A single authenticated profile: public wrestler facts; contract payments remain private. */
export async function wrestlerProfileAsActor(context:WorldApiContext,
 worldId:string,promotionId:string,personId:string){
 validate(context.actor.playerId,"actor");validate(worldId,"World");
 validate(promotionId,"promotion");validate(personId,"wrestler");
 return readWrestlerProfile(context.pool,{worldId,promotionId,personId,
  playerId:context.actor.playerId});
}
export async function editWrestlerRepertoireAsActor(context:WorldApiContext,
 input:Omit<RepertoireEdit,"playerId">){
 validate(context.actor.playerId,"actor");validateMutation(input);
 validate(input.promotionId,"promotion");validate(input.personId,"wrestler");
 return editWrestlerRepertoire(context.pool,{...input,playerId:context.actor.playerId});
}
export async function editCareerProjectAsActor(context:WorldApiContext,
 input:Omit<CareerProjectEdit,"playerId">){
 validateMutation(input);
 validate(input.promotionId,"promotion");validate(input.personId,"wrestler");
 if(input.mentorId!==undefined)validate(input.mentorId,"mentor");
 return saveCareerProject(context.pool,{...input,playerId:context.actor.playerId});
}
/** A bounded wrestler career file is fetched only when the user expands it. */
export async function wrestlerCareerAsActor(context:WorldApiContext,
 worldId:string,promotionId:string,personId:string){
 validate(context.actor.playerId,"actor");validate(worldId,"World");
 validate(promotionId,"promotion");validate(personId,"wrestler");
 return readWrestlerCareer(context.pool,{worldId,promotionId,
  personId,playerId:context.actor.playerId});
}
/** Public shortlist requested for one selected promotion only. */
export async function industryFeaturedAsActor(context:WorldApiContext,
 worldId:string,promotionId:string,targetPromotionId:string){
 validate(context.actor.playerId,"actor");validate(worldId,"World");
 validate(promotionId,"promotion");validate(targetPromotionId,"public promotion");
 return readIndustryFeaturedTalent(context.pool,{worldId,promotionId,
  playerId:context.actor.playerId,targetPromotionId});
}
/** Independently loaded public World News, with no rival creative access. */
export async function industryNewsAsActor(context:WorldApiContext,
 worldId:string,promotionId:string,request?:NewsRequest){
 validate(context.actor.playerId,"actor");validate(worldId,"World");
 validate(promotionId,"promotion");
 return readIndustryWorldNews(context.pool,{...request,worldId,promotionId,
  playerId:context.actor.playerId});
}
/** A lazily loaded, public-per-World Legends Vault with account-owned cards. */
export async function legendsVaultAsActor(context:WorldApiContext,
 worldId:string,promotionId:string){
 validate(context.actor.playerId,"actor");validate(worldId,"World");validate(promotionId,"promotion");
 return readLegendsVault(context.pool,{worldId,promotionId,playerId:context.actor.playerId});
}
export async function legendRevealSeenAsActor(context:WorldApiContext,
 worldId:string,promotionId:string,legendId:string){
 validate(context.actor.playerId,"actor");validate(worldId,"World");
 validate(promotionId,"promotion");validate(legendId,"legend");
 return markLegendRevealSeen(context.pool,{worldId,promotionId,playerId:context.actor.playerId},legendId);
}
/** Year-end honours, earned Hall of Fame and historic public moments. */
export async function worldHeritageAsActor(context:WorldApiContext,
 worldId:string,promotionId:string){
 validate(context.actor.playerId,"actor");validate(worldId,"World");
 validate(promotionId,"promotion");
 return readWorldHeritage(context.pool,{worldId,promotionId,
  playerId:context.actor.playerId});
}
/** On-demand, cursor-bounded historical World Moments with actor authority. */
export async function olderWorldMomentsAsActor(context:WorldApiContext,
 worldId:string,promotionId:string,cursor:WorldMomentCursor,classicOnly=false){
 validate(context.actor.playerId,"actor");validate(worldId,"World");
 validate(promotionId,"promotion");
 return readOlderWorldMoments(context.pool,{worldId,promotionId,
  playerId:context.actor.playerId},cursor,classicOnly);
}
/** Read-only, certified public World talent leaderboard. */
export async function worldTalentRankingsAsActor(context:WorldApiContext,
 worldId:string,promotionId:string){
 validate(context.actor.playerId,"actor");validate(worldId,"World");
 validate(promotionId,"promotion");
 return readWorldTalentRankings(context.pool,{worldId,promotionId,
  playerId:context.actor.playerId});
}
/** Explicit, bounded name search; career details reuse the existing dossier. */
export async function worldCareerSearchAsActor(context:WorldApiContext,
 worldId:string,promotionId:string,search:string){
 validate(context.actor.playerId,"actor");validate(worldId,"World");
 validate(promotionId,"promotion");
 return searchPublicWorldCareers(context.pool,{worldId,promotionId,
  playerId:context.actor.playerId},search);
}
/** Promotion-private record book, loaded only after selecting Industry Records. */
export async function promotionRecordBookAsActor(context:WorldApiContext,
 worldId:string,promotionId:string){
 validate(context.actor.playerId,"actor");validate(worldId,"World");
 validate(promotionId,"promotion");
 return readPromotionRecordBook(context.pool,{worldId,promotionId,
  playerId:context.actor.playerId});
}
/** Authenticated player-facing wrestler directory, never a global
 * unguarded market read. Filtering is validated inside the query module. */
export async function wrestlerDirectoryAsActor(context:WorldApiContext,
 worldId:string,promotionId:string,filter:DirectoryFilter){
 validate(context.actor.playerId,"actor");validate(worldId,"World");
 validate(promotionId,"promotion");
 return readWrestlerDirectory(context.pool,{worldId,promotionId,
  playerId:context.actor.playerId},filter);
}
/** Authenticated identity comes from trusted middleware, NEVER request JSON.
 * This module is framework-neutral; HTTP handlers should map exceptions to
 * safe generic responses and implement rate limiting + session validation.
 */
export interface VerifiedActor { playerId:string }
export interface WorldApiContext { pool:TransactionPool; actor:VerifiedActor }
export interface WorldMutationInput { worldId:string; requestId:string; expectedRevision:number }
export interface ClaimInput extends WorldMutationInput { promotionId:string }
export interface StaffContinuityInput extends ClaimInput {
  aiHeadBooker?:boolean;
  aiHeadBookerProgrammes?:boolean;
  aiHeadBookerTone?:import("../domain/booker-note.js").HeadBookerTone|null;
  allowUnfinishedFallback:boolean;
  autoRenewSameTerms?:boolean;
  allowLogisticsFallback?:boolean;
  permittedDays?:number[];
  permittedVenueIds?:string[];
}
export interface ReadyShowInput extends ClaimInput { showId:string;confirmReadyToRun:true }

function validate(value:string,label:string):void {
  if (typeof value!=="string" || value.length<1 || value.length>200) throw new Error("Invalid "+label);
}
function validateRevision(revision:number):void {
  if (!Number.isSafeInteger(revision) || revision<0) throw new Error("Invalid revision");
}
function validateMutation(input:WorldMutationInput):void {
  validate(input.worldId,"World");
  validate(input.requestId,"request");
  validateRevision(input.expectedRevision);
}

export async function joinWorldAsActor(context:WorldApiContext,input:WorldMutationInput) {
  validate(context.actor.playerId,"actor");
  validateMutation(input);
  return joinWorld(context.pool,{...input,playerId:context.actor.playerId});
}
export async function claimPromotionAsActor(context:WorldApiContext,input:ClaimInput & {foundingName?:unknown}) {
  validate(context.actor.playerId,"actor");
  validateMutation(input);
  validate(input.promotionId,"promotion");
  return submitPromotionClaim(context.pool,{...input,playerId:context.actor.playerId});
}
/** Account currency is never a World cash or wrestler power modifier. */
export async function kayfabeWorkspaceAsActor(context:WorldApiContext,worldId:string,promotionId:string){
 validate(context.actor.playerId,"actor");validate(worldId,"World");validate(promotionId,"promotion");
 return readKayfabeWorkspace(context.pool,{worldId,promotionId,playerId:context.actor.playerId});
}
export async function achievementsWorkspaceAsActor(context:WorldApiContext,worldId:string,promotionId:string){
 validate(context.actor.playerId,"actor");validate(worldId,"World");validate(promotionId,"promotion");
 return readPromoterAchievementWorkspace(context.pool,{worldId,promotionId,playerId:context.actor.playerId});
}
export async function claimKayfabeWeekAsActor(context:WorldApiContext,worldId:string,promotionId:string){
 validate(context.actor.playerId,"actor");validate(worldId,"World");validate(promotionId,"promotion");
 return claimKayfabeWeek(context.pool,{worldId,promotionId,playerId:context.actor.playerId});
}
export async function kayfabeActionAsActor(context:WorldApiContext,worldId:string,promotionId:string,action:KpAction){
 validate(context.actor.playerId,"actor");validate(worldId,"World");validate(promotionId,"promotion");
 return applyKayfabeAction(context.pool,{worldId,promotionId,playerId:context.actor.playerId},action);
}
/** The actor identity is injected from verified middleware, not client JSON. */
export async function industryWorldAsActor(context:WorldApiContext,
 worldId:string,promotionId:string){
 validate(context.actor.playerId,"actor");validate(worldId,"World");
 validate(promotionId,"promotion");
 return readIndustryWorldHub(context.pool,{worldId,promotionId,
  playerId:context.actor.playerId});
}
export async function staffWorkspaceAsActor(context:WorldApiContext,
 worldId:string,promotionId:string){
 validate(context.actor.playerId,"actor");validate(worldId,"World");
 validate(promotionId,"promotion");
 return readStaffWorkspace(context.pool,{worldId,promotionId,
  playerId:context.actor.playerId});
}
export async function gorillaWorkspaceAsActor(context:WorldApiContext,
 worldId:string,promotionId:string){
 validate(context.actor.playerId,"actor");validate(worldId,"World");
 validate(promotionId,"promotion");
 return readGorillaWorkspace(context.pool,{worldId,promotionId,playerId:context.actor.playerId});
}
export async function saveGorillaShowAsActor(context:WorldApiContext,
 input:Omit<SaveGorillaShowInput,"playerId">){
 validate(context.actor.playerId,"actor");validateMutation(input);
 validate(input.promotionId,"promotion");validate(input.showId,"show");
 return saveGorillaShowInstructions(context.pool,{...input,playerId:context.actor.playerId});
}
export async function setGorillaPolicyAsActor(context:WorldApiContext,
 input:Omit<GorillaPolicyInput,"playerId">){
 validate(context.actor.playerId,"actor");validateMutation(input);
 validate(input.promotionId,"promotion");
 return setGorillaPolicy(context.pool,{...input,playerId:context.actor.playerId});
}
export async function hireTalentManagerAsActor(context:WorldApiContext,
 input:Omit<StaffEmploymentInput,"playerId">&{staffId:string}){
 validate(context.actor.playerId,"actor");validateMutation(input);
 validate(input.promotionId,"promotion");validate(input.staffId,"manager");
 return hireWorldTalentManager(context.pool,{...input,playerId:context.actor.playerId});
}
export async function releaseTalentManagerAsActor(context:WorldApiContext,
 input:Omit<StaffEmploymentInput,"playerId">&{employmentId:string}){
 validate(context.actor.playerId,"actor");validateMutation(input);
 validate(input.promotionId,"promotion");validate(input.employmentId,"employment");
 return releaseWorldTalentManager(context.pool,{...input,playerId:context.actor.playerId});
}
export async function hireStaffAsActor(context:WorldApiContext,
 input:Omit<StaffEmploymentInput,"playerId">&{staffId:string;weeklySalary:number;termWeeks:52|104}){
 validate(context.actor.playerId,"actor");validateMutation(input);
 validate(input.promotionId,"promotion");validate(input.staffId,"staff member");
 return hireWorldStaff(context.pool,{...input,playerId:context.actor.playerId});
}
export async function releaseStaffAsActor(context:WorldApiContext,
 input:Omit<StaffEmploymentInput,"playerId">&{employmentId:string}){
 validate(context.actor.playerId,"actor");validateMutation(input);
 validate(input.promotionId,"promotion");validate(input.employmentId,"staff employment");
 return releaseWorldStaff(context.pool,{...input,playerId:context.actor.playerId});
}
export async function renewStaffAsActor(context:WorldApiContext,
 input:Omit<StaffEmploymentInput,"playerId">&{employmentId:string;weeklySalary:number;termWeeks:52|104}){
 validate(context.actor.playerId,"actor");validateMutation(input);
 validate(input.promotionId,"promotion");validate(input.employmentId,"staff employment");
 return renewWorldStaff(context.pool,{...input,playerId:context.actor.playerId});
}
export async function setStaffContinuityAsActor(context:WorldApiContext,input:StaffContinuityInput){
  validate(context.actor.playerId,"actor");
  validateMutation(input);
  validate(input.promotionId,"promotion");
  if(typeof input.allowUnfinishedFallback!=="boolean")throw new Error("Invalid delegation");
  return setStaffContinuity(context.pool,{...input,playerId:context.actor.playerId});
}
export async function markPreparedShowReadyAsActor(context:WorldApiContext,input:ReadyShowInput){
  validate(context.actor.playerId,"actor");
  validateMutation(input);
  validate(input.promotionId,"promotion");
  validate(input.showId,"show");
  if(input.confirmReadyToRun!==true)throw new Error("Explicit ready-to-run confirmation required");
  return markPreparedShowReady(context.pool,{...input,playerId:context.actor.playerId});
}
export async function overviewAsActor(context:WorldApiContext,worldId:string) {
  validate(context.actor.playerId,"actor");
  validate(worldId,"World");
  return readPlayerWorldOverview(context.pool,worldId,context.actor.playerId);
}
export async function availablePromotionsAsActor(
  context:WorldApiContext,worldId:string,afterId:string|null=null,limit=25,
) {
  validate(context.actor.playerId,"actor");
  validate(worldId,"World");
  if (afterId!==null) validate(afterId,"cursor");
  return listAvailablePromotions(context.pool,worldId,afterId,limit,true);
}

/** Request only: no dates are added until a separate authoritative acceptance. */
export async function requestAdditionalDatesAsActor(
 context:WorldApiContext,
 input:WorldMutationInput & {promotionId:string;contractId:string;additionalDates:number;additionalPayment?:number},
){
 validate(context.actor.playerId,"actor");
 validateMutation(input);
 validate(input.promotionId,"promotion");
 validate(input.contractId,"contract");
 return requestAdditionalDates(context.pool,{...input,playerId:context.actor.playerId});
}

export async function pendingDateRequestsAsActor(
 context:WorldApiContext,worldId:string,promotionId:string,
){
 validate(context.actor.playerId,"actor");
 validate(worldId,"World");
 validate(promotionId,"promotion");
 return readPendingDateRequests(context.pool,worldId,context.actor.playerId,promotionId);
}

/** Single authenticated Contract Desk snapshot from the canonical World clock. */
export async function contractDeskAsActor(
 context:WorldApiContext,worldId:string,promotionId:string,
){
 validate(context.actor.playerId,"actor");validate(worldId,"World");
 validate(promotionId,"promotion");
 return readContractDesk(context.pool,worldId,context.actor.playerId,promotionId);
}
export async function cancelDateRequestAsActor(
 context:WorldApiContext,
 input:WorldMutationInput & {promotionId:string;dateRequestId:string},
){
 validate(context.actor.playerId,"actor");validateMutation(input);
 validate(input.promotionId,"promotion");validate(input.dateRequestId,"date request");
 return cancelDateRequest(context.pool,{...input,playerId:context.actor.playerId});
}

export async function proposeRenewalAsActor(
 context:WorldApiContext,
 input:WorldMutationInput & {promotionId:string;contractId:string;delegation?:RenewalDelegation},
){
 validate(context.actor.playerId,"actor");validateMutation(input);
 validate(input.promotionId,"promotion");validate(input.contractId,"contract");
 return proposeSameTermsRenewal(context.pool,{...input,playerId:context.actor.playerId});
}

export async function setContractExpiryInstructionAsActor(
 context:WorldApiContext,
 input:WorldMutationInput & {promotionId:string;contractId:string;letExpire:boolean},
){
 validate(context.actor.playerId,"actor");validateMutation(input);
 validate(input.promotionId,"promotion");validate(input.contractId,"contract");
 if(typeof input.letExpire!=="boolean")throw new Error("Invalid contract expiry instruction");
 return setContractExpiryInstruction(context.pool,{...input,playerId:context.actor.playerId});
}

export async function withdrawRenewalAsActor(
 context:WorldApiContext,
 input:WorldMutationInput & {promotionId:string;proposalId:string},
){
 validate(context.actor.playerId,"actor");validateMutation(input);
 validate(input.promotionId,"promotion");validate(input.proposalId,"proposal");
 return withdrawRenewal(context.pool,{...input,playerId:context.actor.playerId});
}

/** Original manual human recruitment/renegotiation with verified controller identity. */
export async function submitContractOfferAsActor(context:WorldApiContext,
 input:WorldMutationInput & {promotionId:string;personId:string;sourceContractId?:string|null;terms:OfferTerms;finalOfferId?:string}){
 validate(context.actor.playerId,"actor");validateMutation(input);
 validate(input.promotionId,"promotion");validate(input.personId,"wrestler");
 if(input.sourceContractId!=null)validate(input.sourceContractId,"source contract");
 if(input.finalOfferId!==undefined)validate(input.finalOfferId,"final offer");
 return submitManualContractOffer(context.pool,{...input,playerId:context.actor.playerId});
}
export async function withdrawContractOfferAsActor(context:WorldApiContext,
 input:WorldMutationInput & {promotionId:string;offerId:string}){
 validate(context.actor.playerId,"actor");validateMutation(input);
 validate(input.promotionId,"promotion");validate(input.offerId,"offer");
 return withdrawManualContractOffer(context.pool,{...input,playerId:context.actor.playerId});
}
export async function pendingContractOffersAsActor(context:WorldApiContext,worldId:string,promotionId:string){
 validate(context.actor.playerId,"actor");validate(worldId,"World");validate(promotionId,"promotion");
 return readPendingContractOffers(context.pool,worldId,context.actor.playerId,promotionId);
}

/** Authenticated promotion show calendar. */
export async function calendarAsActor(context:WorldApiContext,worldId:string,promotionId:string){
 validate(context.actor.playerId,"actor");validate(worldId,"World");validate(promotionId,"promotion");
 return readPromotionCalendar(context.pool,{worldId,promotionId,playerId:context.actor.playerId});
}
export async function upsertCalendarAsActor(context:WorldApiContext,
 input:Omit<SeriesMutation,"playerId">){
 validate(context.actor.playerId,"actor");validateMutation(input);
 validate(input.promotionId,"promotion");
 return upsertPromotionSeries(context.pool,{...input,playerId:context.actor.playerId});
}
export async function archiveCalendarAsActor(context:WorldApiContext,
 input:Omit<ArchiveSeries,"playerId">){
 validate(context.actor.playerId,"actor");validateMutation(input);
 validate(input.promotionId,"promotion");validate(input.seriesId,"series");
 return archivePromotionSeries(context.pool,{...input,playerId:context.actor.playerId});
}

export async function saveAnnualPremiumAsActor(context:WorldApiContext,
 input:Omit<AnnualPremiumMutation,"playerId">){
 validate(context.actor.playerId,"actor");validateMutation(input);
 validate(input.promotionId,"promotion");
 return saveAnnualPremiumPlan(context.pool,{...input,playerId:context.actor.playerId});
}

export async function renameBookedPremiumAsActor(context:WorldApiContext,
 input:Omit<RenameBookedPremiumInput,"playerId">){
 validate(context.actor.playerId,"actor");validateMutation(input);
 validate(input.promotionId,"promotion");validate(input.draftId,"show");
 return renameBookedPremiumEdition(context.pool,
  {...input,playerId:context.actor.playerId});
}

/** A six-week controlled promotion planner; authenticated player is trusted. */
export async function plannerAsActor(context:WorldApiContext,worldId:string,promotionId:string){
 validate(context.actor.playerId,"actor");validate(worldId,"World");
 validate(promotionId,"promotion");
 return readSixWeekPlanner(context.pool,{worldId,promotionId,playerId:context.actor.playerId});
}
export async function saveCreativeOutlineAsActor(context:WorldApiContext,
 input:Omit<CreativeOutlineInput,"playerId">){
 validate(context.actor.playerId,"actor");validateMutation(input);
 validate(input.promotionId,"promotion");
 return saveCreativeOutline(context.pool,{...input,playerId:context.actor.playerId});
}
export async function planShowAsActor(context:WorldApiContext,
 input:Omit<PlanWeekInput,"playerId">){
 validate(context.actor.playerId,"actor");validateMutation(input);
 validate(input.promotionId,"promotion");
 return planShowWeek(context.pool,{...input,playerId:context.actor.playerId});
}

/** UI-facing choices: market/venue are paired, ticket price affects demand.
 * The author cannot change event type; that belongs to the World calendar.
 */
export async function showMarketsAsActor(context:WorldApiContext,
 worldId:string,promotionId:string,afterVenueId:string|null=null,limit=25){
 validate(context.actor.playerId,"actor");
 validate(worldId,"World");validate(promotionId,"promotion");
 return readShowMarketOptions(context.pool,worldId,context.actor.playerId,
  promotionId,afterVenueId,limit);
}
export async function chooseShowMarketAsActor(context:WorldApiContext,
 input:WorldMutationInput & {promotionId:string;showId:string;marketId:string;
  venueId:string;ticketStrategy:TicketStrategy}){
 validate(context.actor.playerId,"actor");validateMutation(input);
 validate(input.promotionId,"promotion");validate(input.showId,"show");
 return chooseShowMarketAndTickets(context.pool,{...input,
  playerId:context.actor.playerId});
}

/** Card editing RPC surface; actual HTTP session identity is injected.
 * No playerId may be supplied by a browser to these operations.
 */
export async function showCardEditorAsActor(context:WorldApiContext,
 worldId:string,promotionId:string,showId:string){
 validate(context.actor.playerId,"actor");
 validate(worldId,"World");validate(promotionId,"promotion");validate(showId,"show");
 return readShowCardEditor(context.pool,{worldId,promotionId,showId,
  playerId:context.actor.playerId});
}
export async function cardTalentAsActor(context:WorldApiContext,
 worldId:string,promotionId:string,showId:string,search="",
 after:{name:string;personId:string;contractId:string}|null=null,limit=40,withPairing=false){
 validate(context.actor.playerId,"actor");
 validate(worldId,"World");validate(promotionId,"promotion");validate(showId,"show");
 return readBookableCardTalent(context.pool,{worldId,promotionId,showId,
  playerId:context.actor.playerId},search,after,limit,withPairing);
}
export async function saveCardEditorAsActor(context:WorldApiContext,
 input:WorldMutationInput & {promotionId:string;showId:string;
  matches:readonly EditedMatchSlot[];segments?:readonly EditedSegmentSlot[];runningOrder:readonly string[]}){
 validate(context.actor.playerId,"actor");validateMutation(input);
 validate(input.promotionId,"promotion");validate(input.showId,"show");
 return saveShowCardMatches(context.pool,{...input,playerId:context.actor.playerId});
}

/** Wrestler's actual contractual decision for the already saved script.
 * The controller and current World revision are rechecked on the server.
 */
export async function requestMatchConsentAsActor(context:WorldApiContext,
 input:WorldMutationInput & {promotionId:string;showId:string;slotId:string;personId:string;proposedMatch?:unknown}){
 validate(context.actor.playerId,"actor");validateMutation(input);
 validate(input.promotionId,"promotion");validate(input.showId,"show");
 validate(input.slotId,"match");validate(input.personId,"wrestler");
 return requestMatchCreativeConsent(context.pool,{...input,playerId:context.actor.playerId});
}
/** Authenticated, read-only final show broadcast. */
/** Title lineage is shared history, but access requires a verified manager. */
export async function tournamentsAsActor(context:WorldApiContext,
 worldId:string,promotionId:string,selectedId?:string){
 validate(context.actor.playerId,"actor");validate(worldId,"World");
 validate(promotionId,"promotion");
 return readTournamentWorkspace(context.pool,{
  worldId,promotionId,playerId:context.actor.playerId},selectedId);
}
export async function cancelTournamentAsActor(context:WorldApiContext,
 input:Omit<CancelTournamentInput,"playerId">){
 validate(context.actor.playerId,"actor");validateMutation(input);
 validate(input.promotionId,"promotion");validate(input.tournamentId,"tournament");
 return cancelTournament(context.pool,{...input,playerId:context.actor.playerId});
}
export async function replaceTournamentEntrantAsActor(context:WorldApiContext,
 input:Omit<ReplaceTournamentEntrantInput,"playerId">){
 validate(context.actor.playerId,"actor");validateMutation(input);
 validate(input.promotionId,"promotion");validate(input.tournamentId,"tournament");
 return replaceTournamentEntrant(context.pool,{...input,playerId:context.actor.playerId});
}
export async function createTournamentAsActor(context:WorldApiContext,
 input:Omit<CreateTournamentInput,"playerId">){
 validate(context.actor.playerId,"actor");validateMutation(input);
 validate(input.promotionId,"promotion");
 return createTournament(context.pool,{...input,playerId:context.actor.playerId});
}
export async function championshipsAsActor(context:WorldApiContext,
 worldId:string,promotionId:string){
 return readChampionshipDirectory(context.pool,worldId,context.actor.playerId,promotionId);
}
export async function createChampionshipAsActor(context:WorldApiContext,
 input:Omit<CreateChampionshipInput,"playerId">){
 validate(context.actor.playerId,"actor");validateMutation(input);
 validate(input.promotionId,"promotion");
 return createPromotionChampionship(context.pool,{...input,playerId:context.actor.playerId});
}
export async function setChampionshipHeritageAsActor(context:WorldApiContext,
 input:Omit<Parameters<typeof setChampionshipHeritageRule>[1],"playerId">){
 validate(context.actor.playerId,"actor");validateMutation(input);
 validate(input.promotionId,"promotion");validate(input.championshipId,"championship");
 return setChampionshipHeritageRule(context.pool,{...input,playerId:context.actor.playerId});
}
export async function vacateChampionshipAsActor(context:WorldApiContext,
 input:Omit<VacateChampionshipInput,"playerId">){
 validate(context.actor.playerId,"actor");validateMutation(input);
 validate(input.promotionId,"promotion");validate(input.championshipId,"championship");
 return vacatePromotionChampionship(context.pool,{...input,playerId:context.actor.playerId});
}
export async function changeInterimTitleAsActor(context:WorldApiContext,
 input:Omit<InterimCycleInput,"playerId">){
 validate(context.actor.playerId,"actor");validateMutation(input);
 validate(input.promotionId,"promotion");validate(input.championshipId,"championship");
 return changeInterimTitleCycle(context.pool,{...input,playerId:context.actor.playerId});
}
export async function championshipHistoryAsActor(context:WorldApiContext,
 worldId:string,promotionId:string,titlePromotionId:string,
 championshipId:string,cursor:ReignCursor|null=null){
 return readChampionshipHistory(context.pool,worldId,context.actor.playerId,
  promotionId,titlePromotionId,championshipId,cursor);
}
export async function completedShowAsActor(context:WorldApiContext,
 worldId:string,promotionId:string,showId:string){
 validate(context.actor.playerId,"actor");
 validate(worldId,"World");validate(promotionId,"promotion");validate(showId,"show");
 return readCompletedShowView(context.pool,{worldId,promotionId,showId,
  playerId:context.actor.playerId},true);
}

/** The audience may read completed rival broadcasts and published AI results.
 * No ownership bypass of private cards or editorial/staff datasets. */
export async function publicCompletedShowAsActor(context:WorldApiContext,
 worldId:string,promotionId:string,targetPromotionId:string,showId:string){
 validate(context.actor.playerId,"actor");validate(worldId,"World");
 validate(promotionId,"promotion");validate(targetPromotionId,"rival promotion");
 validate(showId,"completed show");
 return readPublicCompletedShow(context.pool,{worldId,playerId:context.actor.playerId,
  viewerPromotionId:promotionId,targetPromotionId,showId});
}

/** Past shows are a bounded, indexed one-read archive for this controller. */
export async function completedShowArchiveAsActor(context:WorldApiContext,
 worldId:string,promotionId:string,cursor:ShowArchiveCursor|null=null){
 validate(context.actor.playerId,"actor");
 validate(worldId,"World");validate(promotionId,"promotion");
 return readCompletedShowArchive(context.pool,{worldId,promotionId,
  playerId:context.actor.playerId,cursor});
}

import {requestStandingCreativeAgreement,
 type StandingRequest} from "../db/programme-creative-consent.js";
export async function standingCreativeAgreementAsActor(context:WorldApiContext,
 input:Omit<StandingRequest,"playerId">){
 validate(context.actor.playerId,"actor");validateMutation(input);
 validate(input.promotionId,"promotion");validate(input.programmeId,"programme");
 validate(input.personId,"wrestler");
 return requestStandingCreativeAgreement(context.pool,{
  ...input,playerId:context.actor.playerId});
}
/** Promotion-scoped programme management, with the same verified actor as booking. */
export async function programmeWorkspaceAsActor(context:WorldApiContext,
 worldId:string,promotionId:string){
 validate(context.actor.playerId,"actor");
 validate(worldId,"World");validate(promotionId,"promotion");
 return readProgrammeWorkspace(context.pool,{worldId,promotionId,playerId:context.actor.playerId});
}
export async function startProgrammeAsActor(context:WorldApiContext,
 input:Omit<StartProgrammeInput,"playerId">){
 validate(context.actor.playerId,"actor");validateMutation(input);
 validate(input.promotionId,"promotion");
 return startProgramme(context.pool,{...input,playerId:context.actor.playerId});
}
export async function endProgrammeAsActor(context:WorldApiContext,
 input:Omit<EndProgrammeInput,"playerId">){
 validate(context.actor.playerId,"actor");validateMutation(input);
 validate(input.promotionId,"promotion");
 return endProgramme(context.pool,{...input,playerId:context.actor.playerId});
}

export async function programmeFinaleAsActor(context:WorldApiContext,
 input:Omit<ProgrammeFinaleInput,"playerId">){
 validate(context.actor.playerId,"actor");validateMutation(input);
 validate(input.promotionId,"promotion");
 return chooseProgrammeFinale(context.pool,{...input,playerId:context.actor.playerId});
}

export async function programmeCreativeIntentAsActor(context:WorldApiContext,
 input:Omit<ProgrammeCreativeIntentInput,"playerId">){
 validate(context.actor.playerId,"actor");validateMutation(input);
 validate(input.promotionId,"promotion");
 return saveProgrammeCreativeIntent(context.pool,{...input,playerId:context.actor.playerId});
}

export async function programmeDirectionAsActor(context:WorldApiContext,
 input:Omit<ProgrammeDirectionInput,"playerId">){
 validate(context.actor.playerId,"actor");validateMutation(input);
 validate(input.promotionId,"promotion");
 return chooseProgrammeDirection(context.pool,{...input,playerId:context.actor.playerId});
}
/** Original stables belong to one verified promotion, never client actor JSON. */
export async function tagTeamWorkspaceAsActor(context:WorldApiContext,
 worldId:string,promotionId:string){
 validate(context.actor.playerId,"actor");validate(worldId,"World");
 validate(promotionId,"promotion");
 return readTagTeamWorkspace(context.pool,{worldId,promotionId,
  playerId:context.actor.playerId});
}
export async function createTagTeamAsActor(context:WorldApiContext,
 input:Omit<CreateTagTeam,"playerId">){
 validate(context.actor.playerId,"actor");validateMutation(input);
 validate(input.promotionId,"promotion");
 return createTagTeam(context.pool,{...input,playerId:context.actor.playerId});
}
export async function createTrioAsActor(context:WorldApiContext,
 input:Omit<CreateTrio,"playerId">){
 validate(context.actor.playerId,"actor");validateMutation(input);
 validate(input.promotionId,"promotion");
 return createTrio(context.pool,{...input,playerId:context.actor.playerId});
}
export async function disbandTagTeamAsActor(context:WorldApiContext,
 input:Omit<DisbandTagTeam,"playerId">){
 validate(context.actor.playerId,"actor");validateMutation(input);
 validate(input.promotionId,"promotion");
 return disbandTagTeam(context.pool,{...input,playerId:context.actor.playerId});
}
export async function nameTagTeamAsActor(context:WorldApiContext,
 input:Omit<NameTagTeam,"playerId">){
 validate(context.actor.playerId,"actor");validateMutation(input);
 validate(input.promotionId,"promotion");
 return nameTagTeam(context.pool,{...input,playerId:context.actor.playerId});
}
export async function stableWorkspaceAsActor(context:WorldApiContext,
 worldId:string,promotionId:string){
 validate(context.actor.playerId,"actor");validate(worldId,"World");
 validate(promotionId,"promotion");
 return readStableWorkspace(context.pool,{worldId,promotionId,playerId:context.actor.playerId});
}
export async function createStableAsActor(context:WorldApiContext,
 input:Omit<CreateStableInput,"playerId">){
 validate(context.actor.playerId,"actor");validateMutation(input);
 validate(input.promotionId,"promotion");
 return createStable(context.pool,{...input,playerId:context.actor.playerId});
}
export async function addStableMemberAsActor(context:WorldApiContext,
 input:Omit<ChangeStableInput,"playerId">){
 validate(context.actor.playerId,"actor");validateMutation(input);
 validate(input.promotionId,"promotion");
 return addStableMember(context.pool,{...input,playerId:context.actor.playerId});
}
export async function removeStableMemberAsActor(context:WorldApiContext,
 input:Omit<ChangeStableInput,"playerId">){
 validate(context.actor.playerId,"actor");validateMutation(input);
 validate(input.promotionId,"promotion");
 return removeStableMember(context.pool,{...input,playerId:context.actor.playerId});
}
export async function disbandStableAsActor(context:WorldApiContext,
 input:Omit<DisbandStableInput,"playerId">){
 validate(context.actor.playerId,"actor");validateMutation(input);
 validate(input.promotionId,"promotion");
 return disbandStable(context.pool,{...input,playerId:context.actor.playerId});
}

export async function setStableRoleAsActor(context:WorldApiContext,input:Omit<StableRoleInput,"playerId">){
 validate(context.actor.playerId,"actor");validateMutation(input);
 validate(input.promotionId,"promotion");
 return setStableRole(context.pool,{...input,playerId:context.actor.playerId});
}

export async function stableChoicesAsActor(context:WorldApiContext,
 worldId:string,promotionId:string){
 validate(context.actor.playerId,"actor");validate(worldId,"World");
 validate(promotionId,"promotion");
 return readActiveStableChoices(context.pool,{
  worldId,promotionId,playerId:context.actor.playerId});
}

/** Global wrestler relationship evidence is visible only via a verified roster controller. */
export async function workingConnectionsAsActor(context:WorldApiContext,
 worldId:string,promotionId:string,personId?:string){
 validate(context.actor.playerId,"actor");validate(worldId,"World");
 validate(promotionId,"promotion");
 if(personId!==undefined)validate(personId,"wrestler");
 return readWorkingConnections(context.pool,{
  worldId,promotionId,playerId:context.actor.playerId,personId});
}

/** Original PPW wrestler-owned career persona. Actor is verified by the host. */
export async function portablePersonaAsActor(context:WorldApiContext,
 worldId:string,promotionId:string,personId?:string,inboxOnly=false){
 validate(context.actor.playerId,"actor");
 validate(worldId,"World");validate(promotionId,"promotion");
 if(personId!==undefined)validate(personId,"wrestler");
 return readPortablePersonaWorkspace(context.pool,{
  worldId,promotionId,playerId:context.actor.playerId,personId,inboxOnly});
}
export async function backstagePromisesAsActor(context:WorldApiContext,worldId:string,promotionId:string,
 view:PromiseBookView,cursor?:PromiseBookCursor){
 return readBackstagePromiseBook(context.pool,{worldId,promotionId,playerId:context.actor.playerId,view,cursor});
}
export async function requestPersonaAsActor(context:WorldApiContext,
 input:Omit<PersonaChangeInput,"playerId">){
 validate(context.actor.playerId,"actor");validateMutation(input);
 validate(input.promotionId,"promotion");
 return requestPortablePersonaChange(context.pool,{
  ...input,playerId:context.actor.playerId});
}

/** A private, revision-guarded Backstage reply from the authenticated booker. */
export async function backstageDecisionAsActor(context:WorldApiContext,
 input:Omit<BackstageDecisionInput,"playerId">){
 validate(context.actor.playerId,"actor");validateMutation(input);
 validate(input.promotionId,"promotion");validate(input.conversationId,"conversation");
 return decideBackstageRequest(context.pool,{...input,playerId:context.actor.playerId});
}

/** Manager-initiated Backstage rest agreement reusing existing AGREE_REST rules. */
export async function proposeBackstageRestAsActor(context:WorldApiContext,
 input:Omit<BackstageRestProposalInput,"playerId">){
 validate(context.actor.playerId,"actor");validateMutation(input);
 validate(input.promotionId,"promotion");validate(input.personId,"wrestler");
 return proposeBackstageRest(context.pool,{...input,playerId:context.actor.playerId});
}

export async function markBackstageReadAsActor(context:WorldApiContext,
 worldId:string,promotionId:string,personId:string){
 validate(context.actor.playerId,"actor");validate(worldId,"World");
 validate(promotionId,"promotion");validate(personId,"wrestler");
 return markBackstageThreadRead(context.pool,{worldId,promotionId,personId,
  playerId:context.actor.playerId});
}

/** A certified broadcaster/staff/scout message can be acknowledged only by
 * its controlling manager; no World simulation write or new AI output. */
export async function markBackstageWorldMailReadAsActor(context:WorldApiContext,
 worldId:string,promotionId:string,mailId:string){
 validate(context.actor.playerId,"actor");validate(worldId,"World");
 validate(promotionId,"promotion");
 return markWorldMailRead(context.pool,{worldId,promotionId,playerId:context.actor.playerId,
  mailId});
}

export async function replyToBackstageCurveballAsActor(context:WorldApiContext,
 input:Omit<CurveballReplyInput,"playerId">){
 validate(context.actor.playerId,"actor");validateMutation(input);
 validate(input.promotionId,"promotion");validate(input.mailId,"message");
 return replyToBackstageCurveball(context.pool,{...input,playerId:context.actor.playerId});
}

/** Real broadcaster answer: authenticated, serialized and revision guarded. */
export async function replyToBroadcasterAsActor(context:WorldApiContext,
 input:Omit<NetworkReplyInput,"playerId">){
 validate(context.actor.playerId,"actor");validateMutation(input);
 validate(input.promotionId,"promotion");validate(input.mailId,"message");
 return replyToBroadcaster(context.pool,{...input,playerId:context.actor.playerId});
}

/** Certified character-story reply; actor and revision are server-owned. */
export async function chooseBackstageStoryFollowUpAsActor(context:WorldApiContext,
 input:Omit<BackstageStoryFollowUpInput,"playerId">){
 validate(context.actor.playerId,"actor");validateMutation(input);
 validate(input.promotionId,"promotion");validate(input.mailId,"message");
 return chooseBackstageStoryFollowUp(context.pool,{...input,
  playerId:context.actor.playerId});
}

/** Authenticated staff promise on a genuine current personnel concern. */
export async function respondBackstageStaffAsActor(context:WorldApiContext,
 input:Omit<StaffReplyInput,"playerId">){
 validate(context.actor.playerId,"actor");validateMutation(input);
 validate(input.promotionId,"promotion");validate(input.mailId,"message");
 return respondToStaffMail(context.pool,{...input,playerId:context.actor.playerId});
}

/** Owner-only decision in a verifiable Medical/Creative workload disagreement. */
export async function respondStaffDisagreementAsActor(context:WorldApiContext,
 input:Omit<DisagreementInput,"playerId">){
 validate(context.actor.playerId,"actor");validateMutation(input);
 validate(input.promotionId,"promotion");validate(input.mailId,"message");
 return respondToStaffDisagreement(context.pool,{...input,
  playerId:context.actor.playerId});
}

/** Direct answer to genuine free-agent outreach. Not a contract or offer. */
export async function respondBackstageFreeAgentAsActor(context:WorldApiContext,
 input:Omit<RecruitmentResponseInput,"playerId">){
 validate(context.actor.playerId,"actor");validateMutation(input);
 validate(input.promotionId,"promotion");validate(input.mailId,"message");
 return respondToFreeAgent(context.pool,{...input,playerId:context.actor.playerId});
}

/** Partner-owned voice following an original authenticated working-team mediation.
 * Consent is a conversation, not a chemistry or match-result change. */
export async function respondPartnerMediationAsActor(context:WorldApiContext,
 input:Omit<PartnerReplyInput,"playerId">){
 validate(context.actor.playerId,"actor");validateMutation(input);
 validate(input.promotionId,"promotion");validate(input.mailId,"message");
 return respondToPartnerMediation(context.pool,{...input,playerId:context.actor.playerId});
}

/** Archive/restore is private presentation state, never a booking decision. */
export async function backstageArchiveAsActor(context:WorldApiContext,
 input:{worldId:string;promotionId:string;personId:string;archived:boolean}){
 validate(context.actor.playerId,"actor");validate(input.worldId,"World");
 validate(input.promotionId,"promotion");validate(input.personId,"wrestler");
 return setBackstageThreadArchive(context.pool,{...input,
  playerId:context.actor.playerId});
}
