import {sceneMerchandiseSpotlight} from "../domain/merchandise.js";
import {angleDuration,showTransitionMinutes} from "../domain/show-delivery.js";
import {settleTitleOpportunityDefences} from "./tournament-title-opportunity.js";
import {afterBellMinutes} from "../domain/booking-psychology.js";
import {premiumBookingFromMatches} from "../domain/show-audience.js";
import {resolveMatchBeats} from "../simulation/resolve-match-beats.js";
/** A single locked transaction for match scoring, authored segments,
 * receipt validation and durable result/evidence insertion.
 * Internal World resolver command only; do not route from player API.
 */
import type {TransactionPool} from "./transaction.js";
import {withWorldTransaction} from "./transaction.js";
import {previewArchivedShowMatchScoresInTransaction}
 from "./legacy-match-scoring.js";
import {readCanonicalSegmentContextsInTransaction}
 from "./canonical-segment-evaluation.js";
import {describeAuthoredSegment} from "../domain/segment-results.js";
import {authoredConsequenceIntents} from "../domain/segment-consequences.js";
import {settleCompletedProgrammeHistory} from "./programme-resolution-history.js";
import {settleCanonicalAuthoredTurns} from "./segment-alignment-settlement.js";
import {settleGimmickPresentations} from "./gimmick-lab-settlement.js";
import {settleCertifiedStableStories} from "./segment-stable-settlement.js";
import {settleCertifiedMatchStakes} from "./match-stakes-settlement.js";
import {assembleArchivedShowResolution}
 from "../simulation/assemble-archived-show-resolution.js";
import {recordCompletedShowInTransaction}
 from "./completed-show-results.js";
import {recordCompletedMatchReportFactsInTransaction}
 from "./record-match-report-facts.js";
import {applyVerifiedMedicalLoadInTransaction} from "./medical-availability.js";
import {settleCompletedShowEconomics} from "./show-economics.js";
import {settleCanonicalSinglesTitleContests} from "./championship-settlement.js";
import {settleCanonicalTagTitleContests} from "./tag-championship-settlement.js";
import {settleCertifiedPromoTitleVacancies} from "./championship-vacancies.js";
import {settleCanonicalTagCareerConsequences} from "./tag-career-settlement.js";
import {settleCanonicalSinglesCareerConsequences} from "./singles-career-settlement.js";
import {settleWorkingPartnerships} from "./working-relationship-settlement.js";
import {settleMultiIndividualCareerConsequences} from "./multi-individual-career-settlement.js";
import {deriveCompletedMatchReportFacts} from "./record-match-report-facts.js";
import {recordRoadAgentReport} from "./road-agent-report.js";
import {deriveCertifiedOvernessChanges} from "../domain/certified-overness.js";
import {settleCertifiedTalentOvernessInTransaction}
 from "./certified-overness-settlement.js";
import {settleCertifiedTournamentBouts} from "./tournament-booking.js";
import {calculateGorillaShow,recordGorillaShow} from "./gorilla-position.js";
import {settleCrowdFollowing} from "./crowd-following.js";
import {onScreenSegmentPeople} from "../simulation/legacy/segment-crowd.js";
export interface ResolveCanonicalShowInput {
 worldId:string;promotionId:string;showId:string;
 year:number;week:number;resolutionId:string;
}
export async function resolveCanonicalShow(
 pool:TransactionPool,input:ResolveCanonicalShowInput,
):Promise<"RECORDED"|"IDENTICAL_RETRY">{
 return withWorldTransaction(pool,async tx=>{
  // World row serialization makes the prior-result check race-safe.
  const world=await tx.query<{year:number;week:number;phase:string;seed:string|number;
  show_economics_enabled:boolean}>(
   "SELECT year,week,phase,seed,show_economics_enabled FROM ppw_worlds WHERE world_id=$1 FOR UPDATE",
   [input.worldId]);
  if(world.length!==1||world[0]!.year!==input.year||
   world[0]!.week!==input.week||world[0]!.phase!=="RESOLVING")
   throw new Error("World is not resolving the requested week");
  const existing=await tx.query<{resolution_id:string}>(
   "SELECT resolution_id FROM ppw_completed_shows WHERE world_id=$1 AND show_id=$2",
   [input.worldId,input.showId]);
  if(existing.length){
   if(existing.length!==1||existing[0]!.resolution_id!==input.resolutionId)
    throw new Error("Conflicting completed show resolution");
   return "IDENTICAL_RETRY";
  }
  const projection=await previewArchivedShowMatchScoresInTransaction(tx,input,true);
  if(projection.year!==input.year||projection.week!==input.week)
   throw new Error("Canonical show week differs from World resolution");
  const segments=await readCanonicalSegmentContextsInTransaction(tx,input);
  const completed=assembleArchivedShowResolution(projection,segments,input.resolutionId);
  const facts=deriveCompletedMatchReportFacts(projection,completed.ratings);
  const precedingMatch=new Map(completed.receipt.matches.map(match=>[match.position+1,match]));
  const participants=new Map(facts.map(fact=>[fact.matchId,new Set(fact.personIds)]));
  const aftermathByMatch=new Map(segments.flatMap(({segment})=>{
   const match=precedingMatch.get(segment.position);
   if(!match)return [];
   const follows=segment.kind==="POST_MATCH_ASSAULT"&&segment.sourceMatchSlotId===match.matchId||
    segment.kind==="CELEBRATION"&&segment.actorIds.length>0&&
    segment.actorIds.every(id=>participants.get(match.matchId)?.has(id));
   return follows?[[match.matchId,segment.slotId] as const]:[];
  }));
  const bookedMatchMinutes=facts.reduce((total,fact)=>total+(fact.plannedMinutes??fact.actualMinutes),0);
  const bookedAngleMinutes=segments.reduce((sum,item)=>sum+angleDuration(item.segment),0);
  const bookedAfterBell=[...projection.psychologyByMatch.values()].reduce(
   (sum,item)=>sum+afterBellMinutes(item.afterBell),0);
  const bookedMinutes=bookedMatchMinutes+bookedAngleMinutes+bookedAfterBell;
  const segmentOutcome=new Map(completed.receipt.segments.map(scene=>[scene.slotId,scene.outcome]));
  const deliveredAngles=segments.filter(({segment})=>segmentOutcome.get(segment.slotId)!=="REFUSED");
  const angleMinutes=deliveredAngles.reduce((sum,item)=>sum+angleDuration(item.segment),0);
  const afterBell=completed.evidence.reduce((sum,item)=>sum+(item.afterBell?.minutes??0),0);
  const gorilla=await calculateGorillaShow(tx,world[0]!.seed,completed.receipt,facts,{
   bookingClass:projection.bookingClass,seed:world[0]!.seed,slotMinutes:projection.programme.slotMinutes,
   veteranMatches:projection.veteranMatches,aftermathByMatch,
   afterBellCrowd:new Map(completed.evidence.flatMap(item=>{
    const match=completed.receipt.matches.find(m=>m.matchId===item.matchId);
    return item.afterBell&&!item.afterBell.held&&match?[[item.matchId,match.crowdResponse] as const]:[];
   })),
   angleMinutes:angleMinutes+afterBell,
   extendableMatches:new Set(projection.projections.filter(p=>
    p.stipulation==="STANDARD"&&!p.multi&&
    (!p.tag||p.tag.layout.sides.length===2&&p.tag.layout.sides.every(s=>s.participants.length===2))&&
    ["CLEAN_PIN","FLASH_PIN","SUBMISSION"].includes(p.authoredFinish)&&
    !(p.tag?.result.final??p.interferencePreview)?.interference
   ).map(p=>p.slotId)),
  });
  // Career effects and runtime share the single certified settlement.
  const decisions=new Map(gorilla?.audibles?.map(audible=>[audible.matchId,audible]));
  const beatEffects=new Map(completed.evidence.map(item=>[item.matchId,item.afterBell]));
  for(const [index,bout] of projection.projections.entries()){
   const physical=projection.physicalByMatch.get(bout.slotId);
   const audible=decisions.get(bout.slotId);
   const beat=beatEffects.get(bout.slotId);
   const fatigue=(physical?.fatigue??0)+(audible?.extraFatigue??0)+
    (beat&&!beat.held?(beat.beat==="BEATDOWN"?.6:.2):0);
   const wear=physical?.wear??0;
   const fact=facts[index]!;
   if(audible?.extraMinutes){
    fact.actualMinutes+=audible.extraMinutes;
    fact.ratingStars=completed.rateMatch(index,fact.actualMinutes);
   }
   if(!fatigue&&!wear)continue;
   for(const wrestler of bout.multi?.result.members??bout.tag?.result.members??bout.consequencesPreview?.performers??[]){
    wrestler.after.fatigue=Math.max(0,Math.min(100,Math.round((wrestler.after.fatigue+fatigue)*10)/10));
    wrestler.after.wear=Math.min(100,Math.round((wrestler.after.wear+wear)*10)/10);
    if("delta" in wrestler){
     wrestler.delta.fatigue=Math.round((wrestler.after.fatigue-wrestler.before.fatigue)*10)/10;
     wrestler.delta.wear=Math.round((wrestler.after.wear-wrestler.before.wear)*10)/10;
    }
   }
  }
  const receipt=gorilla?{...completed.receipt,crowdResponse:gorilla.crowdAfter}:completed.receipt;
  const certifiedReturns=new Map(receipt.segments.flatMap(s=>s.certifiedReturn?[[s.slotId,s.certifiedReturn] as const]:[]));
  const certifiedReveals=new Map(receipt.segments.flatMap(s=>s.certifiedReveal?[[s.slotId,s.certifiedReveal] as const]:[]));
  const stories=segments.map(({segment,performers,authorityName})=>{
   const names=new Map(performers.map(p=>[p.personId,p.name??p.personId]));
   const story=describeAuthoredSegment(segment,names,true,
    certifiedReturns.get(segment.slotId)??null,certifiedReveals.get(segment.slotId)??null,authorityName??null);
   const intent=authoredConsequenceIntents(segment)[0]?.intent??null;
   return {...story,intent};
  });
  const beatsByMatch=new Map(projection.matchBeatContexts.map(beat=>[beat.slotId,beat]));
  const factsByMatch=new Map(facts.map(fact=>[fact.matchId,fact]));
  const certifiedByMatch=new Map(receipt.matches.map(match=>[match.matchId,match]));
  const evidence=completed.evidence.map(item=>{
   const context=beatsByMatch.get(item.matchId)!;
   const fact=factsByMatch.get(item.matchId)!;
   const narration=resolveMatchBeats({...context,match:certifiedByMatch.get(item.matchId)!,
    minutes:fact.actualMinutes,execution:fact.executionQuality,repertoire:projection.repertoires});
   const teamNames=projection.teamNamesByMatch.get(item.matchId);
   return {...item,narration,...(teamNames?{teamNames}:{})};
  });
  const recorded=await recordCompletedShowInTransaction(tx,receipt,evidence,stories);
  if(recorded==="RECORDED"){
   // One immutable batch in the same World transaction as completed results.
   const certifiedInjuries=await recordCompletedMatchReportFactsInTransaction(tx,projection,facts);
   await recordRoadAgentReport(tx,world[0]!.seed,receipt,facts);
   if(gorilla)await recordGorillaShow(tx,receipt,gorilla);
   const turns=await settleCanonicalAuthoredTurns(tx,input,segments);
   await settleCertifiedStableStories(tx,input,segments,receipt.segments);
   const currentWeekIndex=(input.year-1)*52+input.week-1;
   const mysteryAttacks=segments.filter(({segment})=>
    segment.scene?.purpose==="MYSTERY_ATTACK"&&segmentOutcome.get(segment.slotId)==="HAPPENS"&&
    segment.actorIds[0]&&segment.targetIds[0]);
   if(mysteryAttacks.length){
    await tx.query(`
     INSERT INTO ppw_rivalry_mystery_attacks(
      world_id,promotion_id,attack_show_id,attack_slot_id,attack_week_index,
      programme_id,attacker_person_id,victim_person_id)
     SELECT $1,$2,$3,item.slot_id,$4,
      (SELECT l.programme_id FROM ppw_programme_match_activities l
       WHERE l.world_id=$1 AND l.promotion_id=$2 AND l.draft_id=$3
        AND l.slot_id=item.slot_id AND l.kind='SEGMENT' ORDER BY l.programme_id LIMIT 1),
      item.attacker_id,item.victim_id
     FROM jsonb_to_recordset($5::jsonb) AS item(slot_id text,attacker_id text,victim_id text)
     ON CONFLICT (world_id,promotion_id,attack_show_id,attack_slot_id) DO NOTHING`,
     [input.worldId,input.promotionId,input.showId,currentWeekIndex,JSON.stringify(
      mysteryAttacks.map(({segment})=>({
       slot_id:segment.slotId,attacker_id:segment.actorIds[0]!,victim_id:segment.targetIds[0]!,
      })))]);
   }
   if(certifiedReveals.size){
    await tx.query(`
     UPDATE ppw_rivalry_mystery_attacks ma
     SET revealed_show_id=$3,revealed_slot_id=rev.slot_id,
      revealed_week_index=$4,reveal_bonus=rev.bonus
     FROM jsonb_to_recordset($5::jsonb) AS rev(
      slot_id text,attack_show_id text,attack_slot_id text,bonus integer)
     WHERE ma.world_id=$1 AND ma.promotion_id=$2
      AND ma.attack_show_id=rev.attack_show_id AND ma.attack_slot_id=rev.attack_slot_id
      AND ma.revealed_show_id IS NULL`,
     [input.worldId,input.promotionId,input.showId,currentWeekIndex,JSON.stringify(
      [...certifiedReveals.entries()].map(([slotId,rev])=>({
       slot_id:slotId,attack_show_id:rev.attackShowId,attack_slot_id:rev.attackSlotId,
       bonus:rev.rivalryImpactBonus,
      })))]);
   }
   if(projection.titleBookings.length){
    const owners=new Set(projection.titleBookings.map(b=>b.promotionId??receipt.promotionId));
    for(const promotionId of owners)
     await settleCanonicalSinglesTitleContests(tx,{...receipt,promotionId},
      projection.titleBookings.filter(b=>(b.promotionId??receipt.promotionId)===promotionId));
   }
   if(projection.tagTitleBookings.length){
    const owners=new Set(projection.tagTitleBookings.map(b=>b.promotionId??receipt.promotionId));
    for(const promotionId of owners)
     await settleCanonicalTagTitleContests(tx,{...receipt,promotionId},
      projection.tagTitleBookings.filter(b=>(b.promotionId??receipt.promotionId)===promotionId));
   }
   await settleCertifiedPromoTitleVacancies(tx,receipt,segments);
   await settleTitleOpportunityDefences(tx,receipt,projection.titleOpportunityDefences);
   await settleCertifiedTournamentBouts(tx,receipt);
   // The original singles match effects were previewed but not persisted.
   await settleCanonicalSinglesCareerConsequences(tx,projection);
   await settleCanonicalTagCareerConsequences(tx,projection);
   await settleMultiIndividualCareerConsequences(tx,projection);
   await settleCertifiedMatchStakes(tx,receipt,projection.stakesMatches,
    segments.map(s=>({slotId:s.segment.slotId,segment:s.segment})));
   await settleCompletedProgrammeHistory(tx,{
    ...input,eventImportance:projection.eventImportance,
    matches:projection.projections.map(p=>({
     slotId:p.slotId,executionQuality:p.score.executionQuality})),
   },receipt);
   // A genuine recorded audience reaction changes performer overness in the
   // same transaction, AFTER the original career simulation. No fame/momentum
   // rules are replaced, and an absent promo target never receives credit.
   const matchLayout=new Map(projection.projections.map(x=>[
    x.slotId,x.multi?.layout??x.tag?.layout??null] as const));
   const changeSet=deriveCertifiedOvernessChanges(
    receipt.matches.map(m=>{
     const layout=matchLayout.get(m.matchId);
     const projectionMatch=projection.projections.find(p=>p.slotId===m.matchId);
     if(!projectionMatch)throw new Error("Certified overness match missing projection");
     const people=layout?.participants.map(x=>x.personId)??projectionMatch.personIds;
     const winners=layout?.sides.find(x=>x.sideId===m.actualWinnerSide)
      ?.participants.map(x=>x.personId)??(m.actualWinnerSide==="A"?
        [projectionMatch.personIds[0]!]:
       m.actualWinnerSide==="B"?[projectionMatch.personIds[1]!]:[]);
     return {slotId:m.matchId,personIds:people,
      crowdResponse:m.crowdResponse,ratingStars:factsByMatch.get(m.matchId)!.ratingStars,
      audienceReaction:m.audienceReaction,
      supportedUnderdogIds:m.audienceReaction?.supportedUnderdogIds,
      ...(winners.length?{winnerIds:winners}:{})};
    }),
    receipt.segments.filter(s=>s.outcome!=="REFUSED").flatMap(s=>{
     const booked=segments.find(x=>x.segment.slotId===s.slotId)?.segment;
     if(!booked)throw new Error("Certified overness segment missing booking");
     const visible=onScreenSegmentPeople(booked,s.certifiedReveal);
     if(!visible.length)return [];
     return [{slotId:s.slotId,actorIds:booked.actorIds.filter(id=>visible.includes(id)),
      targetIds:booked.targetIds.filter(id=>visible.includes(id)),
      crowdResponse:s.crowdResponse,ratingStars:s.ratingStars??2.5,
      audienceReaction:s.audienceReaction}];
    })
   );
   const reinventions=await settleGimmickPresentations(tx,input,segments,receipt.segments,turns.changedPeople);
   for(const change of changeSet){
    const launch=reinventions.get(change.personId);
    if(launch)change.gimmickDelta=Math.max(-3,Math.min(3.5,change.gimmickDelta+launch));
   }
   await settleCertifiedTalentOvernessInTransaction(tx,input.worldId,changeSet);
   await settleCrowdFollowing(tx,input,changeSet);
   await settleWorkingPartnerships(tx,{
    ...input,opponents:projection.projections.flatMap(p=>p.tag||p.multi?[]:[{
     matchId:p.slotId,executionQuality:p.score.executionQuality,personIds:p.personIds,
    }]),matches:projection.projections.flatMap(p=>{
     const sides=p.tag?.layout.sides;
     if(!sides||sides.length!==2||![2,3,4].includes(sides[0]?.participants.length??0)||
      sides[0]!.participants.length!==sides[1]!.participants.length)
      return [];
     return [{matchId:p.slotId,executionQuality:p.score.executionQuality,
      sideA:sides[0]!.participants.map(x=>x.personId),
      sideB:sides[1]!.participants.map(x=>x.personId)}];
    })
   });
   // A match consequence already applies the injury floor and wear once.
   // Mark the medical status without doubling that physical load.
   const careerApplied=projection.projections.flatMap(p=>
    p.tag?.result.members.map(m=>m.personId)??
    p.multi?.result.members.map(m=>m.personId)??
    p.consequencesPreview?.performers.map(m=>m.personId)??[]);
   await applyVerifiedMedicalLoadInTransaction(tx,input.worldId,certifiedInjuries,careerApplied);
  }
  if(recorded==="RECORDED"&&world[0]!.show_economics_enabled){
   const merchandiseAppearances=new Map<string,number>();
   for(const fact of facts){
    const match=receipt.matches.find(m=>m.matchId===fact.matchId);
    for(const id of fact.personIds??[]){
     const backed=match?.audienceReaction?.performers?.some(p=>p.personId===id&&p.kind==="RALLY");
     const spotlight=fact.ratingStars>=4.5&&(match?.crowdResponse??0)>=75?.8:backed?.55:0;
     merchandiseAppearances.set(id,Math.max(spotlight,merchandiseAppearances.get(id)??0));
    }
   }
   for(const {segment} of segments){
    const certified=receipt.segments.find(s=>s.slotId===segment.slotId);
    if(!certified||certified.outcome==="REFUSED"||segment.kind==="VIDEO_PACKAGE")continue;
    for(const id of onScreenSegmentPeople(segment,certified.certifiedReveal)){
     const spotlight=sceneMerchandiseSpotlight({
      delivered:certified.outcome==="HAPPENS",crowd:certified.crowdResponse,specialMoment:Boolean(segment.specialMoment),
      clientSupport:certified.managerSupport?.clientId===id?certified.managerSupport.impact:undefined,
     });
     merchandiseAppearances.set(id,Math.max(spotlight,merchandiseAppearances.get(id)??0));
    }
   }
   const billing=premiumBookingFromMatches(projection.audienceMatches.slice(-2).map(bout=>({
    talent:bout.talent,programmeHeat:bout.memory?.heat,titlePrestige:bout.titlePrestige,
   })),0);
   await settleCompletedShowEconomics(tx,{
     ...input,merchandiseAppearances,eraMatches:projection.audienceMatches,
     deliveredProgramme:{
      programme:projection.programme,bookedMinutes,
      matchMinutes:facts.reduce((sum,fact)=>sum+fact.actualMinutes,0),angleMinutes,
      afterBellMinutes:afterBell+(gorilla?.audibles?.reduce((sum,audible)=>sum+(audible.aftermathMinutes??0),0)??0),
      transitionMinutes:gorilla?.transitionMinutes??showTransitionMinutes(projection.programme.slotMinutes,bookedMinutes),
      crowd:receipt.crowdResponse,
      variety:new Set([...projection.projections.map(match=>match.tag?"TAG":match.multi?"MULTI":"SINGLES"),
       ...deliveredAngles.map(({segment})=>segment.kind)]).size,
     },certifiedBooking:{
      people:[...new Set(facts.flatMap(f=>f.personIds??[]))],
      titleShare:(projection.titleBookings.length+projection.tagTitleBookings.length)/facts.length,
      headliners:billing.headliners,programmeHeat:billing.programmeHeat,
      titlePrestige:billing.titlePrestige,
     },
     averageMatchRating:Math.round(facts.reduce((sum,m)=>sum+m.ratingStars,0)/facts.length*100)/100,
   });
  }
  return recorded;
 });
}
