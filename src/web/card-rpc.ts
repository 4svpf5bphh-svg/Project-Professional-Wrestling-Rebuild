import {isGuidanceTopic} from "../domain/right-hand-guidance.js";
import {saveRightHandGuidance} from "../db/right-hand-guidance.js";
import {callInFavour} from "../db/founding-preparation.js";
import {previewHeadBooker} from "../db/head-booker.js";
import {isHeadBookerTone} from "../domain/booker-note.js";
import {readNotebook} from "../db/bookers-notebook-sql.js";
import {readLockerRoom} from "../db/locker-room.js";
import {PRODUCTION_LEVELS} from "../domain/staff-production.js";
import {changeBookingSkeleton,readBookingSkeletons} from "../db/booking-skeletons.js";
import {removePushDevice,savePushDevice} from "../db/phone-notifications.js";
import {pushKeys} from "./web-push.js";
import {planDarkMatch,readDarkMatch} from "../db/dark-match.js";
import {chooseWarStipulation,planRoadTrip,readTerritoryWar} from "../db/territory-war.js";
import {callMainEvent,nameForfeitShow,raiseCrowdSign,readRivalNight} from "../db/rival-night.js";
import {changeRatingsChallenge,readRatingsChallenges} from "../db/ratings-challenges.js";
import {setFeaturedAct} from "../db/featured-acts.js";
import {confirmPromoterStatement} from "../db/promoter-dialogue.js";
import {isRightHandCharacter} from "../domain/right-hand.js";
import {saveRightHandPreference,readRightHandHistory,readRightHandResults} from "../db/right-hand.js";
import {readRivalryLedger} from "../db/rivalry-ledger.js";
import {assignCharacterManager,readCharacterManagerOptions} from "../db/character-managers.js";
import {setWrestlerAlignment} from "../db/wrestler-alignment.js";
import {TOURNAMENT_FORMATS,type TournamentFormat} from "../domain/tournament-bracket.js";
import {readSharedSupershow,changeSharedSupershow,sharedVenueChoices,sharedTitleChoices} from "../db/shared-supershow.js";
import {readStrategicMedia,submitMediaPlay} from "../db/strategic-media.js";
import {changeTalentPact,readTalentSharing,searchPartnerTalent} from "../db/talent-sharing.js";
import {replyToBackstageCurveballAsActor,setStableRoleAsActor,setSportingGoalAsActor,dojoAsActor,changeDojoAsActor,acceptCareerMoveAsActor,setBoardMandateAsActor,setPromotionHouseStyleAsActor,setPromotionArenaStyleAsActor} from "../api/world-service.js";
import {isFactionRole} from "../domain/faction-development.js";
import {isHeritageRule} from "../domain/championship-heritage-rule.js";
import {titleVacancyReasons} from "../db/championship-vacancies.js";
import {setSharedDarkWeekConsent} from "../db/shared-dark-week.js";
import {isCareerApproach} from "../domain/career-project.js";
import {readRenewalDelegation} from "../domain/delegated-renewal.js";
import {PROGRAMME_PAYOFFS} from "../domain/programme-finales.js";
import type {WorldApiContext} from "../api/world-service.js";
import {readStaffConsultation} from "../db/staff-consultation.js";
import {BACKSTAGE_LABELS,type BackstageDecision}
 from "../domain/backstage-conversations.js";
import {overviewAsActor,dismissAttentionAsActor,dismissAttentionBatchAsActor} from "../api/world-service.js";
import {calendarAsActor,upsertCalendarAsActor,archiveCalendarAsActor,
 saveAnnualPremiumAsActor,renameBookedPremiumAsActor,
 plannerAsActor,planShowAsActor,saveCreativeOutlineAsActor,contractDeskAsActor,wrestlerDirectoryAsActor,wrestlerProfileAsActor,wrestlerCareerAsActor,editCareerProjectAsActor,editWrestlerRepertoireAsActor,businessAsActor,
 previewRestructureAsActor,restructurePromotionAsActor,signCommercialDealAsActor,
 requestBroadcastDayAsActor,
 spendingPlanAsActor,
 staffWorkspaceAsActor,promotionRecordBookAsActor,setStaffContinuityAsActor,setGorillaPolicyAsActor,gorillaWorkspaceAsActor,saveGorillaShowAsActor,hireTalentManagerAsActor,releaseTalentManagerAsActor,hireStaffAsActor,releaseStaffAsActor,renewStaffAsActor,industryWorldAsActor,industryFeaturedAsActor,industryNewsAsActor,worldHeritageAsActor,legendsVaultAsActor,legendRevealSeenAsActor,olderWorldMomentsAsActor,kayfabeWorkspaceAsActor,achievementsWorkspaceAsActor,claimKayfabeWeekAsActor,kayfabeActionAsActor,worldTalentRankingsAsActor,worldCareerSearchAsActor,
 submitContractOfferAsActor,requestAdditionalDatesAsActor,cancelDateRequestAsActor,
 proposeRenewalAsActor,setContractExpiryInstructionAsActor,withdrawRenewalAsActor,withdrawContractOfferAsActor,
 backstagePromisesAsActor,portablePersonaAsActor,requestPersonaAsActor,backstageDecisionAsActor,proposeBackstageRestAsActor,markBackstageReadAsActor,markBackstageWorldMailReadAsActor,chooseBackstageStoryFollowUpAsActor,replyToBroadcasterAsActor,respondBackstageStaffAsActor,respondStaffDisagreementAsActor,respondBackstageFreeAgentAsActor,respondPartnerMediationAsActor,backstageArchiveAsActor,
 tagTeamWorkspaceAsActor,createTagTeamAsActor,disbandTagTeamAsActor,nameTagTeamAsActor,createTrioAsActor,
 workingConnectionsAsActor,stableChoicesAsActor,stableWorkspaceAsActor,createStableAsActor,addStableMemberAsActor,
 removeStableMemberAsActor,disbandStableAsActor,
 programmeWorkspaceAsActor,startProgrammeAsActor,endProgrammeAsActor,programmeFinaleAsActor,programmeDirectionAsActor,programmeCreativeIntentAsActor,standingCreativeAgreementAsActor,
 completedShowAsActor,completedShowArchiveAsActor,publicCompletedShowAsActor,championshipsAsActor,createChampionshipAsActor,setChampionshipHeritageAsActor,vacateChampionshipAsActor,changeInterimTitleAsActor,tournamentsAsActor,createTournamentAsActor,cancelTournamentAsActor,replaceTournamentEntrantAsActor,championshipHistoryAsActor,showCardEditorAsActor,cardTalentAsActor,saveCardEditorAsActor,requestMatchConsentAsActor,markPreparedShowReadyAsActor} from "../api/world-service.js";

/** Framework-independent authenticated RPC router. Caller must verify the session,
 * origin, CSRF and request size before invoking. Browser-supplied actor IDs are ignored.
 */
export async function dispatchCardRpc(context:WorldApiContext,method:string,input:unknown){
 if(!input||typeof input!=="object"||Array.isArray(input))
  throw new Error("Invalid booking request");
 const p=input as Record<string,unknown>;
 const id=(name:string)=>{const x=p[name];if(typeof x!=="string"||!x||x.length>200)throw new Error("Invalid "+name);return x;};
 const worldId=id("worldId"),promotionId=id("promotionId");
 const showId=["load","talent","previewHeadBooker","save","ready","creativeConsent","results"].includes(method)?
  id("showId"):"";
 if(method==="overview")return overviewAsActor(context,worldId);
 if(method==="setSharedDarkWeek"){
  if(typeof p.approve!=="boolean"||!Number.isSafeInteger(p.expectedRevision))
   throw new Error("Invalid dark week approval");
  return setSharedDarkWeekConsent(context.pool,{worldId,promotionId,playerId:context.actor.playerId,
   targetPromotionId:id("targetPromotionId"),expectedRevision:p.expectedRevision as number,
   requestId:id("requestId"),approve:p.approve});
 }
 if(method==="dismissAttention")return dismissAttentionAsActor(context,
  worldId,promotionId,id("attentionId"));
 if(method==="dismissAttentionBatch"){
  if(!Array.isArray(p.attentionIds)||p.attentionIds.length<1||
   p.attentionIds.length>10||p.attentionIds.some(x=>typeof x!=="string"))
   throw new Error("Invalid resolved updates");
  return dismissAttentionBatchAsActor(context,worldId,promotionId,p.attentionIds);
 }
 if(method==="planner")return plannerAsActor(context,worldId,promotionId);
 if(method==="calendar")return calendarAsActor(context,worldId,promotionId);
 if(method==="championships")return championshipsAsActor(context,worldId,promotionId);
 if(method==="tournaments")return tournamentsAsActor(context,worldId,promotionId,
  p.tournamentId===undefined?undefined:id("tournamentId"));
 if(method==="championshipHistory"){
  const cursor=p.cursor??null;
  if(cursor!==null&&(typeof cursor!=="object"||Array.isArray(cursor)||
   !Number.isSafeInteger((cursor as Record<string,unknown>).startWeekIndex)||
   typeof (cursor as Record<string,unknown>).reignId!=="string"))
   throw new Error("Invalid championship cursor");
  return championshipHistoryAsActor(context,worldId,promotionId,
   id("titlePromotionId"),id("championshipId"),
   cursor as {startWeekIndex:number;reignId:string}|null);
 }
 if(method==="contracts")return contractDeskAsActor(context,worldId,promotionId);
 if(method==="staff")return staffWorkspaceAsActor(context,worldId,promotionId);
 if(method==="staffConsultation"){
  if(Object.keys(p).some(k=>!["method","worldId","promotionId","showId"].includes(k)))
   throw Error("Invalid staff consultation request");
  return readStaffConsultation(context.pool,{worldId,promotionId,playerId:context.actor.playerId});
 }
 if(method==="gorillaWorkspace")return gorillaWorkspaceAsActor(context,worldId,promotionId);
 const partnerScope={worldId,promotionId,playerId:context.actor.playerId,
  partnerPromotionId:p.partnerPromotionId===undefined?undefined:id("partnerPromotionId")};
 if(method==="setRightHand"){
  if(!isRightHandCharacter(p.character)||typeof p.editorialOptIn!=="boolean")
   throw Error("Invalid assistant preference");
  return saveRightHandPreference(context.pool,partnerScope,{character:p.character,editorialOptIn:p.editorialOptIn});
 }
 if(method==="setRightHandGuidance"){
  const scope=[context.pool,worldId,context.actor.playerId,promotionId] as const;
  if(typeof p.enabled==="boolean"&&p.topic===undefined&&p.decision===undefined)
   return saveRightHandGuidance(...scope,{enabled:p.enabled});
  if(p.enabled===undefined&&isGuidanceTopic(p.topic)&&(p.decision==="read"||p.decision==="dismissed"))
   return saveRightHandGuidance(...scope,{topic:p.topic,decision:p.decision});
  throw new Error("Invalid Right Hand guidance preference");
 }
 if(method==="rightHandHistory")return readRightHandHistory(context.pool,partnerScope);
 if(method==="rightHandResults")return readRightHandResults(context.pool,partnerScope,id("showId"));
 if(method==="sharedSupershow")return readSharedSupershow(context.pool,partnerScope);
 if(method==="sharedSupershowAction")return changeSharedSupershow(context.pool,{...partnerScope,
  requestId:id("requestId"),expectedRevision:Number(p.expectedRevision),action:p.action});
 if(method==="sharedVenues"){
  if(typeof p.search!=="string")throw Error("Invalid venue search");
  return sharedVenueChoices(context.pool,partnerScope,p.search);
 }
 if(method==="sharedTitles")return sharedTitleChoices(context.pool,partnerScope,id("lender"));
 if(method==="strategicMedia")return readStrategicMedia(context.pool,partnerScope);
 if(method==="mediaPlay")return submitMediaPlay(context.pool,{...partnerScope,
  requestId:id("requestId"),expectedRevision:Number(p.expectedRevision),kind:p.kind,
  personA:p.personA,personB:p.personB,evidenceShow:p.evidenceShow,targetShow:p.targetShow,pressOption:p.pressOption,preview:p.preview});
 if(method==="talentSharing")return readTalentSharing(context.pool,partnerScope);
 if(method==="partnerTalent"){
  if(typeof p.search!=="string")throw Error("Invalid wrestler search");
  return searchPartnerTalent(context.pool,partnerScope,id("lender"),p.search);
 }
 if(method==="talentPact")return changeTalentPact(context.pool,{...partnerScope,
  requestId:id("requestId"),expectedRevision:Number(p.expectedRevision),action:p.action});
 if(method==="industry")return industryWorldAsActor(context,worldId,promotionId);
 if(method==="bookingSkeletons")return readBookingSkeletons(context.pool,{...partnerScope,showId:id("showId")});
 if(method==="changeBookingSkeleton")return changeBookingSkeleton(context.pool,{...partnerScope,showId:id("showId")},{
  requestId:id("requestId"),expectedRevision:Number(p.expectedRevision),action:p.action});
 if(method==="phoneNotifications")return {publicKey:pushKeys(process.env)?.publicKey??null};
 if(method==="savePushDevice"){
  if(!pushKeys(process.env))throw Error("Phone notifications are not switched on yet");
  return savePushDevice(context.pool,partnerScope,p.device);
 }
 if(method==="removePushDevice")return removePushDevice(context.pool,partnerScope,p.endpoint);
 if(method==="territoryWar")return readTerritoryWar(context.pool,partnerScope);
 if(method==="planRoadTrip"||method==="chooseWarStipulation"){
  const command={...partnerScope,requestId:id("requestId"),expectedRevision:Number(p.expectedRevision)};
  return method==="planRoadTrip"?planRoadTrip(context.pool,{...command,marketId:p.marketId,personId:p.personId}):
   chooseWarStipulation(context.pool,{...command,stipulation:p.stipulation});
 }
 if(method==="darkMatch")return readDarkMatch(context.pool,{...partnerScope,showId:id("targetShowId"),
  search:typeof p.search==="string"?p.search.trim().slice(0,60):""});
 if(method==="planDarkMatch")return planDarkMatch(context.pool,{...partnerScope,requestId:id("requestId"),
  expectedRevision:Number(p.expectedRevision),showId:id("targetShowId"),featuredId:p.featuredId,opponentId:p.opponentId,winnerId:p.winnerId});
 if(method==="rivalNight")return readRivalNight(context.pool,partnerScope);
 if(["callMainEvent","raiseCrowdSign","nameForfeitShow"].includes(method)){
  const command={requestId:id("requestId"),expectedRevision:Number(p.expectedRevision)};
  if(method==="callMainEvent")return callMainEvent(context.pool,partnerScope,{...command,showId:id("targetShowId"),picked:p.picked});
  if(method==="raiseCrowdSign")return raiseCrowdSign(context.pool,partnerScope,{...command,showId:id("targetShowId"),sign:p.sign});
  return nameForfeitShow(context.pool,partnerScope,{...command,challengeId:id("challengeId"),name:p.name});
 }
 if(method==="ratingsChallenges")return readRatingsChallenges(context.pool,partnerScope);
 if(method==="changeRatingsChallenge")return changeRatingsChallenge(context.pool,partnerScope,{
  requestId:id("requestId"),expectedRevision:Number(p.expectedRevision),action:p.action});
 if(method==="industryNews")return industryNewsAsActor(context,worldId,promotionId,{
  desk:(p.desk??"OFFICIAL") as import("../db/industry-news.js").NewsRequest["desk"],
  edition:p.edition as import("../db/industry-news.js").NewsRequest["edition"],
  page:p.page as number|undefined
 });
 if(method==="confirmPromoterStatement")return confirmPromoterStatement(context.pool,partnerScope,{
  year:p.year as number,week:p.week as number,storyId:id("storyId"),targetId:id("targetId"),
  parentId:p.parentId===null?null:id("parentId"),option:p.option as number,
  text:typeof p.text==="string"?p.text:"",revision:p.revision as number,bookingWeek:p.bookingWeek as number,
  requestId:id("requestId"),
 });
 if(method==="worldHeritage")return worldHeritageAsActor(context,worldId,promotionId);
 if(method==="legendsVault")return legendsVaultAsActor(context,worldId,promotionId);
 if(method==="legendSeen")return legendRevealSeenAsActor(context,worldId,promotionId,id("legendId"));
 if(method==="kpWorkspace")return kayfabeWorkspaceAsActor(context,worldId,promotionId);
 if(method==="achievements")return achievementsWorkspaceAsActor(context,worldId,promotionId);
 if(method==="kpClaimWeek")return claimKayfabeWeekAsActor(context,worldId,promotionId);
 if(method==="kpAction"){
  const requestId=id("requestId");
  if(typeof p.kind!=="string")throw new Error("Invalid Kayfabe action");
  return kayfabeActionAsActor(context,worldId,promotionId,{
   ...p,requestId} as unknown as import("../db/kayfabe-points.js").KpAction);
 }
 if(method==="worldMomentsOlder"){
  const cursor=p.cursor as Record<string,unknown>|null;
  if(!cursor||typeof cursor!=="object"||Array.isArray(cursor)||
   !Number.isSafeInteger(cursor.year)||!Number.isSafeInteger(cursor.week)||
   typeof cursor.key!=="string")
   throw new Error("Invalid World Moments cursor");
  return olderWorldMomentsAsActor(context,worldId,promotionId,
   cursor as unknown as import("../db/world-honours.js").WorldMomentCursor,p.classicOnly===true);
 }
 if(method==="rivalryLedger")return readRivalryLedger(context.pool,
  {worldId,promotionId,playerId:context.actor.playerId},id("rivalId"),Number(p.year));
 if(method==="worldRankings")return worldTalentRankingsAsActor(context,worldId,promotionId);
 if(method==="worldCareerSearch"){
  if(typeof p.search!=="string")throw new Error("Invalid World career search");
  return worldCareerSearchAsActor(context,worldId,promotionId,p.search);
 }
 if(method==="promotionRecordBook")return promotionRecordBookAsActor(context,worldId,promotionId);
 if(method==="industryFeatured")return industryFeaturedAsActor(context,
  worldId,promotionId,id("targetPromotionId"));
 if(method==="dojo")return dojoAsActor(context,worldId,promotionId);
 if(method==="business")return businessAsActor(context,worldId,promotionId);
 if(method==="previewRestructure")return previewRestructureAsActor(context,worldId,promotionId);
 if(method==="wrestlerDirectory"){
  const f=p.filter;
  if(!f||typeof f!=="object"||Array.isArray(f))
   throw new Error("Invalid directory filter");
  return wrestlerDirectoryAsActor(context,worldId,promotionId,
   f as import("../db/wrestler-directory.js").DirectoryFilter);
 }
 if(method==="wrestlerProfile")return wrestlerProfileAsActor(context,
  worldId,promotionId,id("personId"));
 if(method==="characterManagerOptions")return readCharacterManagerOptions(context.pool,{...partnerScope,personId:id("personId")});
 if(method==="wrestlerCareer")return wrestlerCareerAsActor(context,
  worldId,promotionId,id("personId"));
 if(method==="programmes")return programmeWorkspaceAsActor(context,worldId,promotionId);
 if(method==="stables")return stableWorkspaceAsActor(context,worldId,promotionId);
 if(method==="tagTeams")return tagTeamWorkspaceAsActor(context,worldId,promotionId);
 if(method==="notebook")return readNotebook(context.pool,partnerScope);
 if(method==="lockerRoom")return readLockerRoom(context.pool,partnerScope);
 if(method==="backstagePromises"){
  if(p.view!=="OUTSTANDING"&&p.view!=="HISTORY")throw new Error("Invalid Backstage Promises view");
  return backstagePromisesAsActor(context,worldId,promotionId,p.view,
   p.cursor as import("../db/backstage-promise-book.js").PromiseBookCursor|undefined);
 }
 if(method==="persona"||method==="backstage"){
  if(p.personId!==undefined&&typeof p.personId!=="string")
   throw new Error("Invalid wrestler");
  if(p.inboxOnly!==undefined&&typeof p.inboxOnly!=="boolean")
   throw new Error("Invalid inbox request");
  return portablePersonaAsActor(context,worldId,promotionId,
   p.personId as string|undefined,p.inboxOnly===true);
 }
 if(method==="markBackstageRead")return markBackstageReadAsActor(context,
  worldId,promotionId,id("personId"));
 if(method==="markBackstageWorldRead")return markBackstageWorldMailReadAsActor(context,
  worldId,promotionId,id("mailId"));
 if(method==="respondBackstageCurveball"){
  if(p.decision!=="COMMIT"&&p.decision!=="PASS"&&p.decision!=="NEGOTIATE")throw new Error("Invalid curveball reply");
  if(!Number.isSafeInteger(p.expectedRevision)||Number(p.expectedRevision)<0)
   throw new Error("Invalid World revision");
  return replyToBackstageCurveballAsActor(context,{worldId,promotionId,mailId:id("mailId"),
   requestId:id("requestId"),expectedRevision:p.expectedRevision as number,decision:p.decision});
 }
 if(method==="respondBackstageNetwork"){
  if(p.decision!=="COMMIT_RECOVERY"&&p.decision!=="COMMIT_STANDARDS"&&
    p.decision!=="STAND_FIRM")
   throw new Error("Invalid broadcaster reply");
  if(!Number.isSafeInteger(p.expectedRevision)||Number(p.expectedRevision)<0)
   throw new Error("Invalid World revision");
  return replyToBroadcasterAsActor(context,{worldId,promotionId,mailId:id("mailId"),
   requestId:id("requestId"),expectedRevision:p.expectedRevision as number,
   decision:p.decision});
 }
 if(method==="chooseBackstageStoryFollowUp"){
  if(!["BUILD_ON_REACTION","CHANGE_PRESENTATION","SLOW_BURN"].includes(String(p.choice)))
   throw new Error("Invalid story follow-up choice");
  if(!Number.isSafeInteger(p.expectedRevision)||Number(p.expectedRevision)<0)
   throw new Error("Invalid World revision");
  return chooseBackstageStoryFollowUpAsActor(context,{worldId,promotionId,
   mailId:id("mailId"),requestId:id("requestId"),expectedRevision:p.expectedRevision as number,
   choice:p.choice as import("../domain/programme-story-follow-up.js").StoryFollowUpChoice});
 }
 if(method==="respondBackstageStaff"){
  if(p.decision!=="COMMIT"&&p.decision!=="DEFER")
   throw new Error("Invalid staff response");
  if(!Number.isSafeInteger(p.expectedRevision)||Number(p.expectedRevision)<0)
   throw new Error("Invalid World revision");
  return respondBackstageStaffAsActor(context,{worldId,promotionId,
   mailId:id("mailId"),requestId:id("requestId"),
   expectedRevision:p.expectedRevision as number,decision:p.decision});
 }
 if(method==="respondBackstageDisagreement"){
  if(p.decision!=="PRIORITISE_HEALTH"&&p.decision!=="REFRESH_PROGRAMME"&&p.decision!=="DEFER")
   throw new Error("Invalid staff disagreement decision");
  if(!Number.isSafeInteger(p.expectedRevision)||Number(p.expectedRevision)<0)
   throw new Error("Invalid World revision");
  return respondStaffDisagreementAsActor(context,{worldId,promotionId,
   mailId:id("mailId"),requestId:id("requestId"),
   expectedRevision:p.expectedRevision as number,decision:p.decision});
 }
 if(method==="respondBackstageFreeAgent"){
  if(p.decision!=="INVITE"&&p.decision!=="PASS")
   throw new Error("Invalid free-agent reply");
  if(!Number.isSafeInteger(p.expectedRevision)||Number(p.expectedRevision)<0)
   throw new Error("Invalid World revision");
  return respondBackstageFreeAgentAsActor(context,{worldId,promotionId,
   mailId:id("mailId"),requestId:id("requestId"),
   expectedRevision:p.expectedRevision as number,decision:p.decision});
 }
 if(method==="respondPartnerMediation"){
  if(p.decision!=="INVITE"&&p.decision!=="LEAVE")
   throw new Error("Invalid partner mediation reply");
  if(!Number.isSafeInteger(p.expectedRevision)||Number(p.expectedRevision)<0)
   throw new Error("Invalid World revision");
  return respondPartnerMediationAsActor(context,{worldId,promotionId,
   mailId:id("mailId"),requestId:id("requestId"),
   expectedRevision:p.expectedRevision as number,decision:p.decision});
 }
 if(method==="backstageArchive"){
  if(typeof p.archived!=="boolean")throw new Error("Invalid archive choice");
  return backstageArchiveAsActor(context,{worldId,promotionId,
   personId:id("personId"),archived:p.archived});
 }
 if(method==="workingConnections"){
  const personId=p.personId;
  if(personId!==undefined&&typeof personId!=="string")
   throw new Error("Invalid wrestler");
  return workingConnectionsAsActor(context,worldId,promotionId,personId);
 }
 if(method==="stableChoices")return stableChoicesAsActor(context,worldId,promotionId);
 if(method==="results")return completedShowAsActor(context,worldId,promotionId,showId);
 if(method==="publicResults")return publicCompletedShowAsActor(context,
  worldId,promotionId,id("targetPromotionId"),id("targetShowId"));
 if(method==="resultsArchive"){
  const cursor=p.cursor??null;
  if(cursor!==null&&(typeof cursor!=="object"||Array.isArray(cursor)||
   typeof (cursor as Record<string,unknown>).showId!=="string"||
   !Number.isSafeInteger((cursor as Record<string,unknown>).year)||
   !Number.isSafeInteger((cursor as Record<string,unknown>).week)))
   throw new Error("Invalid results cursor");
  return completedShowArchiveAsActor(context,worldId,promotionId,
   cursor as {year:number;week:number;showId:string}|null);
 }
 if(method==="load")return showCardEditorAsActor(context,worldId,promotionId,showId);
 if(method==="talent"){
  const search=p.search??"";
  if(typeof search!=="string")throw new Error("Invalid search");
  const cursor=p.cursor??null;
  if(cursor!==null&&(typeof cursor!=="object"||Array.isArray(cursor)||
   !["name","personId","contractId"].every(k=>typeof (cursor as Record<string,unknown>)[k]==="string")))
   throw new Error("Invalid cursor");
  return cardTalentAsActor(context,worldId,promotionId,showId,search,
   cursor as {name:string;personId:string;contractId:string}|null,40,p.withPairing===true);
 }
 const requestId=id("requestId"),expectedRevision=p.expectedRevision;
 if(typeof expectedRevision!=="number"||!Number.isSafeInteger(expectedRevision)||expectedRevision<0)
  throw new Error("Invalid revision");
 if(method==="replaceTournamentEntrant")return replaceTournamentEntrantAsActor(context,{
  worldId,promotionId,requestId,expectedRevision,tournamentId:id("tournamentId"),
  outgoingId:id("outgoingId"),incomingId:id("incomingId")});
 if(method==="cancelTournament")return cancelTournamentAsActor(context,{
  worldId,promotionId,requestId,expectedRevision,tournamentId:id("tournamentId")});
 if(method==="changeInterimTitle"){
  if(p.action!=="OPEN"&&p.action!=="CANCEL")throw new Error("Choose an interim championship action");
  return changeInterimTitleAsActor(context,{worldId,promotionId,requestId,expectedRevision,
   championshipId:id("championshipId"),action:p.action});
 }
 if(method==="setChampionshipHeritage"){
  if(p.rule!==null&&!isHeritageRule(p.rule))throw new Error("Choose a championship rule");
  return setChampionshipHeritageAsActor(context,{worldId,promotionId,requestId,expectedRevision,
   championshipId:id("championshipId"),rule:p.rule});
 }
 if(method==="vacateChampionship"){
  const reason=titleVacancyReasons.find(reason=>reason===p.reason);
  if(!reason)throw new Error("Choose why the reign is ending");
  return vacateChampionshipAsActor(context,{worldId,promotionId,requestId,expectedRevision,
   championshipId:id("championshipId"),reason});
 }
 if(method==="createChampionship"){
  if(typeof p.name!=="string"||
   !["SECONDARY_MEN","WOMEN_SINGLES"].includes(String(p.kind)))
   throw new Error("Invalid championship creation");
  return createChampionshipAsActor(context,{worldId,promotionId,
   requestId,expectedRevision,name:p.name,
   kind:p.kind as "SECONDARY_MEN"|"WOMEN_SINGLES"});
 }
 if(method==="createTournament"){
  if(typeof p.name!=="string"||!["MEN","WOMEN"].includes(String(p.division))||
   p.format!==undefined&&!TOURNAMENT_FORMATS.includes(p.format as TournamentFormat)||
   !Array.isArray(p.entrants)||![4,6,8,16].includes(p.entrants.length)||
   p.entrants.some(x=>typeof x!=="string"||!x||x.length>200)||
   (p.interimPrize!==undefined&&p.interimPrize!==true)||
   (p.annual!==undefined&&p.annual!==true)||(p.contractPrize!==undefined&&p.contractPrize!==true)||
   !(p.championshipId===undefined||p.championshipId===null||
    typeof p.championshipId==="string"))
   throw new Error("Invalid tournament draw");
  return createTournamentAsActor(context,{
   worldId,promotionId,requestId,expectedRevision,
   name:p.name,division:p.division as "MEN"|"WOMEN",
   entrants:p.entrants as string[],format:p.format as TournamentFormat|undefined,
   championshipId:p.championshipId as string|null|undefined,interimPrize:p.interimPrize,
   annual:p.annual,contractPrize:p.contractPrize});
 }
 if(method==="saveCareerProject"){
  const action=p.action;
  if(action!=="SET"&&action!=="PAUSE"&&action!=="RESUME"&&action!=="ABANDON")
   throw new Error("Invalid career project action");
  if(action==="SET"&&!isCareerApproach(p.approach))throw new Error("Choose a career approach");
  return editCareerProjectAsActor(context,{worldId,promotionId,requestId,expectedRevision,
   personId:id("personId"),action,approach:isCareerApproach(p.approach)?p.approach:undefined,
   mentorId:p.mentorId===undefined?undefined:id("mentorId")});
 }
 if(method==="setWrestlerAlignment"){
  if(p.alignment!=="FACE"&&p.alignment!=="HEEL"&&p.alignment!=="TWEENER")throw new Error("Choose face, heel or tweener");
  return setWrestlerAlignment(context.pool,{worldId,promotionId,playerId:context.actor.playerId,
   personId:id("personId"),alignment:p.alignment,requestId,expectedRevision});
 }
 if(method==="assignCharacterManager")return assignCharacterManager(context.pool,{...partnerScope,
  personId:id("personId"),managerId:p.managerId===null?null:id("managerId"),requestId,expectedRevision});
 if(method==="saveWrestlerRepertoire"){
  if(!Array.isArray(p.signatureMoves)||!Array.isArray(p.finishingMoves))
   throw new Error("Invalid wrestler move lists");
  if(p.primaryStyle!==null&&typeof p.primaryStyle!=="string"||
     p.secondaryStyle!==null&&typeof p.secondaryStyle!=="string")
   throw new Error("Invalid wrestler style");
  return editWrestlerRepertoireAsActor(context,{worldId,promotionId,
   personId:id("personId"),requestId,expectedRevision,
   primaryStyle:p.primaryStyle as string|null,
   secondaryStyle:p.secondaryStyle as string|null,
   signatureMoves:p.signatureMoves as string[],
   finishingMoves:p.finishingMoves as string[]});
 }
 if(method==="saveCalendar"){
  const series=p.series;
  if(!series||typeof series!=="object"||Array.isArray(series))
   throw new Error("Invalid calendar series");
  return upsertCalendarAsActor(context,{worldId,promotionId,requestId,expectedRevision,
   series:series as import("../domain/show-calendar.js").ShowSeries});
 }
 if(method==="archiveCalendar")
  return archiveCalendarAsActor(context,{worldId,promotionId,requestId,
   expectedRevision,seriesId:id("seriesId")});
 if(method==="saveAnnualPremium"){
  if(!Number.isSafeInteger(p.year)||!Array.isArray(p.events)||
   p.events.length>52||p.events.some(e=>
    !e||typeof e!=="object"||Array.isArray(e)||
    typeof (e as {seriesId?:unknown}).seriesId!=="string"||
    !Number.isSafeInteger((e as {week?:unknown}).week)))
   throw new Error("Invalid annual PPV dates");
  return saveAnnualPremiumAsActor(context,{
   worldId,promotionId,requestId,expectedRevision,year:p.year as number,
   events:p.events as import("../domain/annual-premium-plan.js").AnnualPremiumEvent[]
  });
 }
 if(method==="renameBookedPremium"){
  if(!Number.isSafeInteger(p.year)||!Number.isSafeInteger(p.week)||
   typeof p.name!=="string"||!p.name.trim()||p.name.trim().length>80)
   throw new Error("Invalid booked premium rename");
  return renameBookedPremiumAsActor(context,{worldId,promotionId,requestId,
   expectedRevision,draftId:id("draftId"),year:p.year as number,
   week:p.week as number,name:p.name as string});
 }
 if(method==="saveCreativeOutline"){
  if(!Array.isArray(p.notes)||p.notes.length>7||
   p.notes.some(n=>!n||typeof n!=="object"||Array.isArray(n)||
    !Number.isSafeInteger((n as {year?:unknown}).year)||
    !Number.isSafeInteger((n as {week?:unknown}).week)||
    typeof (n as {note?:unknown}).note!=="string"))
   throw new Error("Invalid creative outline");
  return saveCreativeOutlineAsActor(context,{worldId,promotionId,
   requestId,expectedRevision,notes:p.notes as
    import("../domain/creative-outline.js").CreativeWeekOutline[]});
 }
 if(method==="planShow"){
  const level=PRODUCTION_LEVELS.find(value=>value===p.productionLevel);
  if(p.productionLevel!==undefined&&!level)throw new Error("Invalid planner request");
  if(!Number.isSafeInteger(p.year)||!Number.isSafeInteger(p.week)||
   !Number.isSafeInteger(p.day)||typeof p.ticketStrategy!=="string"||
   !["ACCESSIBLE","STANDARD","PREMIUM","PRESTIGE"].includes(p.ticketStrategy)||
   typeof p.eventType!=="string"||
   !["REGULAR","MAJOR"].includes(p.eventType)||
   (p.draftId!==undefined&&typeof p.draftId!=="string")||
   (p.showSeriesId!==undefined&&(typeof p.showSeriesId!=="string"||
    p.showSeriesId.length===0||p.showSeriesId.length>200)))
   throw new Error("Invalid planner request");
  return planShowAsActor(context,{worldId,promotionId,requestId,expectedRevision,
   year:p.year as number,week:p.week as number,day:p.day as number,
   marketId:id("marketId"),venueId:id("venueId"),
   ...(level?{productionLevel:level}:{}),
   ticketStrategy:p.ticketStrategy as "ACCESSIBLE"|"STANDARD"|"PREMIUM"|"PRESTIGE",
   eventType:p.eventType as "REGULAR"|"MAJOR",
   ...(p.draftId===undefined?{}:{draftId:p.draftId as string}),
   ...(p.showSeriesId===undefined?{}:{showSeriesId:p.showSeriesId as string})});
 }
 if(method==="restructurePromotion")
  return restructurePromotionAsActor(context,{worldId,promotionId,requestId,expectedRevision});
 if(method==="setArenaStyle")
  return setPromotionArenaStyleAsActor(context,{worldId,promotionId,requestId,expectedRevision,style:p.style});
 if(method==="setHouseStyle")
  return setPromotionHouseStyleAsActor(context,{worldId,promotionId,requestId,expectedRevision,style:p.style});
 if(method==="changeDojo"){
  if(p.action!=="ENROL"&&p.action!=="GRADUATE"&&p.action!=="RELEASE")
   throw new Error("Choose a Dojo action");
  return changeDojoAsActor(context,{worldId,promotionId,requestId,expectedRevision,action:p.action,personId:id("personId")});
 }
 if(method==="acceptCareerMove"){
  if(p.acceptMove!==true)throw new Error("Explicit acceptance is required for a career move");
  return acceptCareerMoveAsActor(context,{worldId,promotionId,targetPromotionId:id("targetPromotionId"),
   requestId,expectedRevision,acceptMove:true});
 }
 if(method==="setBoardMandate"){
  if(p.objective!==null&&p.objective!=="AUDIENCE"&&p.objective!=="OPERATING_SURPLUS")
   throw new Error("Choose a board mandate");
  return setBoardMandateAsActor(context,{worldId,promotionId,requestId,expectedRevision,objective:p.objective});
 }
 if(method==="setSportingGoal"){
  if((p.goal!==null&&p.goal!=="TV"&&p.goal!=="GATE")||typeof p.targetWeeks!=="number")
   throw new Error("Invalid sporting goal");
  return setSportingGoalAsActor(context,{worldId,promotionId,requestId,expectedRevision,
   goal:p.goal,targetWeeks:p.targetWeeks});
 }
 if(method==="setFeaturedAct"){
  if(typeof p.expectedRevision!=="number"||!Number.isSafeInteger(p.expectedRevision))
   throw new Error("Invalid featured-act revision");
  return setFeaturedAct(context.pool,{...partnerScope,personId:p.personId===null?null:id("personId"),
   requestId:id("requestId"),expectedRevision:p.expectedRevision});
 }
 if(method==="setSpendingPlan"){
  const values=[p.weeklyWageLimit,p.showTalentLimit,p.cashReserve];
  if(values.some(v=>typeof v!=="number"||!Number.isSafeInteger(v)||
   v<0||v>1000000000))throw new Error("Invalid spending allocations");
  return spendingPlanAsActor(context,{worldId,promotionId,requestId,
   expectedRevision,weeklyWageLimit:p.weeklyWageLimit as number,
   showTalentLimit:p.showTalentLimit as number,cashReserve:p.cashReserve as number});
 }
 if(method==="callInFavour"){
  if(Object.keys(p).some(k=>!["method","worldId","promotionId","showId","personId","requestId","expectedRevision"].includes(k)))
   throw Error("Invalid founding guest request");
  return callInFavour(context.pool,{worldId,promotionId,playerId:context.actor.playerId,
   requestId,expectedRevision,personId:id("personId")});
 }
 if(method==="signCommercial")
  return signCommercialDealAsActor(context,{worldId,promotionId,requestId,
   expectedRevision,offerCode:id("offerCode")});
 if(method==="requestBroadcastDay"){
  if(typeof p.requestedDay!=="number"||!Number.isInteger(p.requestedDay)||
   p.requestedDay<1||p.requestedDay>7)
   throw new Error("Choose a valid weekly broadcast day");
  return requestBroadcastDayAsActor(context,{
   worldId,promotionId,requestId,expectedRevision,dealId:id("dealId"),
   requestedDay:p.requestedDay as number});
 }
 if(method==="hireStaff"||method==="renewStaff"){
   const salary=p.weeklySalary,term=p.termWeeks;
   if(typeof salary!=="number"||!Number.isSafeInteger(salary)||
    (term!==52&&term!==104))throw new Error("Invalid staff contract terms");
   if(method==="hireStaff")return hireStaffAsActor(context,{worldId,promotionId,
    requestId,expectedRevision,staffId:id("staffId"),weeklySalary:salary,termWeeks:term});
   return renewStaffAsActor(context,{worldId,promotionId,requestId,
    expectedRevision,employmentId:id("employmentId"),weeklySalary:salary,termWeeks:term});
  }
  if(method==="releaseStaff")return releaseStaffAsActor(context,{
   worldId,promotionId,requestId,expectedRevision,employmentId:id("employmentId")});
  if(method==="hireTalentManager")return hireTalentManagerAsActor(context,{
  worldId,promotionId,requestId,expectedRevision,staffId:id("staffId")});
 if(method==="releaseTalentManager")return releaseTalentManagerAsActor(context,{
  worldId,promotionId,requestId,expectedRevision,employmentId:id("employmentId")});
 if(method==="saveGorillaShow"){
  if(!Array.isArray(p.matches)||p.matches.length>100||
   p.matches.some(x=>!x||typeof x!=="object"||Array.isArray(x)))
   throw new Error("Invalid Gorilla match decisions");
  return saveGorillaShowAsActor(context,{worldId,promotionId,requestId,
   expectedRevision,showId:id("targetShowId"),
   matches:p.matches as unknown as import("../domain/gorilla-position.js").GorillaMatchInstruction[]});
 }
 if(method==="setGorillaPolicy"){
  if(!["STICK_TO_CARD","USE_JUDGEMENT","FOLLOW_THE_CROWD","PROTECT_KEY_PLANS"].includes(String(p.policy)))
   throw new Error("Invalid Gorilla policy");
  return setGorillaPolicyAsActor(context,{worldId,promotionId,requestId,
   expectedRevision,policy:p.policy as import("../domain/gorilla-position.js").GorillaPolicy});
 }
 if(method==="setStaffContinuity"){
  const fallback=p.allowUnfinishedFallback,logistics=p.allowLogisticsFallback;
  const renew=p.autoRenewSameTerms;
  if(p.aiHeadBooker!==undefined&&typeof p.aiHeadBooker!=="boolean")throw Error("Invalid Head Booker consent");
  const manageProgrammes=p.aiHeadBookerProgrammes;
  if(manageProgrammes!==undefined&&typeof manageProgrammes!=="boolean")throw Error("Invalid programme management consent");
  const tone=p.aiHeadBookerTone;
  if(tone!==undefined&&tone!==null&&!["BUILD_TO_PPV","WORKRATE","PROTECT_CHAMPION"].includes(String(tone)))
   throw Error("Invalid Head Booker approach");
  const days=p.permittedDays,venues=p.permittedVenueIds;
  if(typeof fallback!=="boolean"||typeof logistics!=="boolean"||
   (renew!==undefined&&typeof renew!=="boolean")||
   !Array.isArray(days)||days.some(x=>!Number.isSafeInteger(x))||
   !Array.isArray(venues)||venues.some(x=>typeof x!=="string"))
   throw new Error("Invalid staff delegation");
  return setStaffContinuityAsActor(context,{worldId,promotionId,
   requestId,expectedRevision,allowUnfinishedFallback:fallback,aiHeadBooker:p.aiHeadBooker,aiHeadBookerProgrammes:manageProgrammes,
   ...(tone!==undefined?{aiHeadBookerTone:tone as import("../domain/booker-note.js").HeadBookerTone|null}:{}),
   allowLogisticsFallback:logistics,autoRenewSameTerms:renew as boolean|undefined,
   permittedDays:days as number[],permittedVenueIds:venues as string[]});
 }
 if(method==="submitContractOffer"){
  const terms=p.terms;
  if(!terms||typeof terms!=="object"||Array.isArray(terms))
   throw new Error("Invalid contract offer");
  // Keep the signed source agreement. Otherwise the service mistakes
  // a next-term renewal for recruitment starting in the current week.
  const source=p.sourceContractId;
  if(source!==undefined&&source!==null&&
   (typeof source!=="string"||!source||source.length>200))
   throw new Error("Invalid renewal source contract");
  return submitContractOfferAsActor(context,{worldId,promotionId,requestId,
   expectedRevision,personId:id("personId"),
   sourceContractId:source as string|null|undefined,
   finalOfferId:p.finalOfferId===undefined?undefined:id("finalOfferId"),
   terms:terms as import("../domain/contract-economics.js").OfferTerms});
 }
 if(method==="requestContractDates"){
  if(!Number.isSafeInteger(p.additionalDates)||typeof p.additionalDates!=="number"||
    !Number.isSafeInteger(p.additionalPayment??0)||typeof (p.additionalPayment??0)!=="number")
   throw new Error("Invalid additional-dates proposal");
  return requestAdditionalDatesAsActor(context,{worldId,promotionId,requestId,
   expectedRevision,contractId:id("contractId"),additionalDates:p.additionalDates,
   additionalPayment:(p.additionalPayment??0) as number});
 }
 if(method==="cancelContractDates")
  return cancelDateRequestAsActor(context,{worldId,promotionId,requestId,
   expectedRevision,dateRequestId:id("dateRequestId")});
 if(method==="renewContract")
  return proposeRenewalAsActor(context,{worldId,promotionId,requestId,
   expectedRevision,contractId:id("contractId"),
   ...(p.delegation===undefined?{}:{delegation:readRenewalDelegation(p.delegation)})});
 if(method==="setContractExpiryInstruction"){
  if(typeof p.letExpire!=="boolean")throw new Error("Invalid contract expiry instruction");
  return setContractExpiryInstructionAsActor(context,{worldId,promotionId,requestId,
   expectedRevision,contractId:id("contractId"),letExpire:p.letExpire});
 }
 if(method==="withdrawContractRenewal")
  return withdrawRenewalAsActor(context,{worldId,promotionId,requestId,
   expectedRevision,proposalId:id("proposalId")});
 if(method==="withdrawContractOffer")
  return withdrawContractOfferAsActor(context,{worldId,promotionId,requestId,
   expectedRevision,offerId:id("offerId")});
 if(method==="backstageDecision"){
  // Reuse the domain's canonical reply vocabulary. Never maintain a
  // second API-only allowlist that can silently block a new wrestler reply.
  if(typeof p.decision!=="string"||!Object.hasOwn(BACKSTAGE_LABELS,p.decision))
   throw new Error("Invalid Backstage decision");
  return backstageDecisionAsActor(context,{worldId,promotionId,requestId,
   expectedRevision,conversationId:id("conversationId"),decision:p.decision as BackstageDecision});
 }
 if(method==="backstageRest"){
  if(p.weeks!==1&&p.weeks!==2)throw new Error("Invalid rest duration");
  return proposeBackstageRestAsActor(context,{worldId,promotionId,requestId,
   expectedRevision,personId:id("personId"),weeks:p.weeks});
 }
 if(method==="requestPersona")return requestPersonaAsActor(context,{
  worldId,promotionId,requestId,expectedRevision,
  personId:id("personId"),gimmickId:id("gimmickId")});
 if(method==="disbandTagTeam")return disbandTagTeamAsActor(context,{
  worldId,promotionId,requestId,expectedRevision,teamId:id("teamId")});
 if(method==="renameTagTeam"){
  if(typeof p.name!=="string")throw new Error("Invalid tag team name");
  return nameTagTeamAsActor(context,{worldId,promotionId,requestId,
   expectedRevision,name:p.name,teamId:id("teamId")});
 }
 if(method==="createTagTeam"){
  if(typeof p.name!=="string"||!Array.isArray(p.personIds)||
   p.personIds.some(x=>typeof x!=="string"))
   throw new Error("Invalid tag team pairing");
  return createTagTeamAsActor(context,{worldId,promotionId,requestId,
   expectedRevision,name:p.name,personIds:p.personIds as string[]});
 }
 if(method==="createTrio"){
  if(typeof p.name!=="string"||!Array.isArray(p.personIds)||
   p.personIds.length!==3||
   p.personIds.some(x=>typeof x!=="string"||!x||x.length>200))
   throw new Error("Invalid trio members");
  return createTrioAsActor(context,{worldId,promotionId,requestId,
   expectedRevision,name:p.name,personIds:p.personIds as string[]});
 }
 if(method==="createStable"){
  if(typeof p.name!=="string"||!Array.isArray(p.personIds)||
   p.personIds.some(x=>typeof x!=="string"))
   throw new Error("Invalid stable founders");
  return createStableAsActor(context,{worldId,promotionId,requestId,
   expectedRevision,name:p.name,personIds:p.personIds as string[]});
 }
 if(method==="addStableMember"||method==="removeStableMember"){
  const input={worldId,promotionId,requestId,expectedRevision,
   stableId:id("stableId"),personId:id("personId")};
  return method==="addStableMember"?
   addStableMemberAsActor(context,input):removeStableMemberAsActor(context,input);
 }
 if(method==="disbandStable")return disbandStableAsActor(context,{
  worldId,promotionId,requestId,expectedRevision,stableId:id("stableId")});
 if(method==="setStableRole"){
  if(p.role!==null&&!isFactionRole(p.role))throw new Error("Invalid faction role");
  return setStableRoleAsActor(context,{worldId,promotionId,requestId,expectedRevision,
   stableId:id("stableId"),personId:id("personId"),role:p.role});
 }
 if(method==="startProgramme"){
  const programmeFormat=p.programmeFormat??"RIVALRY";
  if(!["RIVALRY","SOLO","RELATIONSHIP","FACTION"].includes(String(programmeFormat)))
   throw new Error("Invalid programme format");
  const check=(v:unknown):v is {kind:"PERSON"|"TEAM";refId:string}[]=>
   Array.isArray(v)&&v.length<=5&&v.every(x=>
    x&&typeof x==="object"&&
    (x.kind==="PERSON"||x.kind==="TEAM")&&
    typeof x.refId==="string"&&x.refId.length>0&&x.refId.length<=200);
  if(!check(p.sideA)||!check(p.sideB)||!(
   p.championshipId===undefined||p.championshipId===null||
   typeof p.championshipId==="string"))
   throw new Error("Invalid programme cast");
  if(p.civilWar!==undefined&&typeof p.civilWar!=="boolean")throw new Error("Invalid faction programme");
  return startProgrammeAsActor(context,{worldId,promotionId,requestId,
   expectedRevision,sideA:p.sideA,sideB:p.sideB,
   programmeFormat:programmeFormat as import("../domain/programme-lifecycle.js").ProgrammeFormat,
   championshipId:p.championshipId as string|null|undefined,
   factionStableId:p.factionStableId===undefined?undefined:id("factionStableId"),civilWar:p.civilWar,
   followUpTo:p.followUpTo===undefined?undefined:id("followUpTo")});
 }
 if(method==="saveProgrammeCreativeIntent"){
  const payload=p.creativeIntent;
  if(payload!==null&&(!payload||typeof payload!=="object"||Array.isArray(payload)))
   throw new Error("Invalid Programme creative direction");
  return programmeCreativeIntentAsActor(context,{worldId,promotionId,requestId,
   expectedRevision,programmeId:id("programmeId"),
   creativeIntent:payload as import("../domain/programme-creative-intent.js").ProgrammeCreativeIntent|null});
 }
 if(method==="standingProgrammeConsent"){
  if(!["SINGLES","TAG"].includes(String(p.matchType))||
   !["WIN_ONLY","WIN_OR_PROTECTED_LOSS"].includes(String(p.permittedOutcome))||
   !Number.isSafeInteger(p.termWeeks))
   throw new Error("Invalid rivalry agreement terms");
  return standingCreativeAgreementAsActor(context,{
   worldId,promotionId,requestId,expectedRevision,
   programmeId:id("programmeId"),personId:id("personId"),
   matchType:p.matchType as "SINGLES"|"TAG",
   permittedOutcome:p.permittedOutcome as "WIN_ONLY"|"WIN_OR_PROTECTED_LOSS",
   termWeeks:p.termWeeks as number
  });
 }
 if(method==="chooseProgrammeDirection"){
  if(!["PURSUE_REMATCH","PLAN_RETALIATION","LET_STAND"].includes(String(p.choice)))
   throw new Error("Invalid creative direction");
  return programmeDirectionAsActor(context,{worldId,promotionId,requestId,
   expectedRevision,programmeId:id("programmeId"),showId:id("sourceShowId"),
   slotId:id("sourceSlotId"),choice:p.choice as import("../db/programme-workspace.js").ProgrammeDirectionChoice});
 }
 if(method==="planProgrammeFinale"){
  const payoff=p.payoff;
  if(payoff!==null&&(typeof payoff!=="string"||!Object.hasOwn(PROGRAMME_PAYOFFS,payoff)))
   throw new Error("Invalid rivalry payoff");
  if((p.targetShowId!==null&&typeof p.targetShowId!=="string")||
     (p.targetSlotId!==null&&typeof p.targetSlotId!=="string")||
     payoff===undefined||p.targetShowId===undefined||p.targetSlotId===undefined)
   throw new Error("Invalid finale target");
  return programmeFinaleAsActor(context,{worldId,promotionId,requestId,
   expectedRevision,programmeId:id("programmeId"),
   showId:p.targetShowId as string|null,
   slotId:p.targetSlotId as string|null,
   payoff:payoff as import("../db/programme-workspace.js").ProgrammePayoff|null});
 }
 if(method==="endProgramme")return endProgrammeAsActor(context,{
  worldId,promotionId,requestId,expectedRevision,programmeId:id("programmeId")});
 if(method==="previewHeadBooker")return previewHeadBooker(context.pool,{
  worldId,promotionId,showId,requestId,expectedRevision,playerId:context.actor.playerId,
  tone:p.tone===undefined||p.tone===null?null:(()=>{
   if(!isHeadBookerTone(p.tone))throw new Error("Invalid Head Booker tone");return p.tone;})()});
 if(method==="save"){
  if(!Array.isArray(p.matches)||!Array.isArray(p.runningOrder)||
   (p.segments!==undefined&&!Array.isArray(p.segments)))
   throw new Error("Invalid booking card");
  return saveCardEditorAsActor(context,{worldId,promotionId,showId,requestId,
   expectedRevision,matches:p.matches,
   ...(p.segments===undefined?{}:{segments:p.segments as never[]}),
   runningOrder:p.runningOrder as string[]});
 }
 if(method==="creativeConsent")return requestMatchConsentAsActor(context,{
  worldId,promotionId,showId,requestId,expectedRevision,
  slotId:id("slotId"),personId:id("personId"),
   ...(p.proposedMatch===undefined?{}:{proposedMatch:p.proposedMatch})});
 if(method==="ready")return markPreparedShowReadyAsActor(context,{
  worldId,promotionId,showId,requestId,expectedRevision,confirmReadyToRun:true});
 throw new Error("Unknown booking action");
}
