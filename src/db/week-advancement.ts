import {settleMultiplayerRivalry} from "./multiplayer-rivalry.js";
import {publishAiMediaPlays,settlePromoterMediaPromises} from "./promoter-media-plays.js";
import {unreservedPromotionSql} from "./world-access-authorization.js";
import {finalizeAtPublishedBoundary} from "./promotion-handover.js";
import {closeTalentPactAfterWeek} from "./talent-sharing.js";
import {settleDevelopmentalDojoWithTrainers} from "./developmental-dojo.js";
import {settleBoardWeek} from "./board-seasons.js";
import {settleInterimTitleCycles} from "./interim-championships.js";
import {publishChampionshipVacancyNews,settleDepartedChampions} from "./championship-vacancies.js";
import {settleCareerProjects} from "./career-project-settlement.js";
import {startWorldUpdating} from "./world-updating.js";
import {dailyDeadlineSql,dailyReopeningSql} from "./daily-lock.js";
import type {TransactionPool} from "./transaction.js";
import {settleLivingWrestlerCareers} from "./living-world-career-settlement.js";
import {settleWorldHeritage} from "./world-heritage.js";
import {publishCertifiedWorldNews} from "./world-news.js";
import {publishPromoterWeek} from "./promoter-dialogue.js";
import {publishLateAiSigningNews} from "./late-world-signing-news.js";
import {settleCertifiedWorldLegends} from "./legends-settlement.js";
import {publishYearEndHallOfFame} from "./world-honours.js";
import {settleLivingMorale,settleAnnualLivingTalentTrust} from "./living-world-morale.js";
import {settleLivingPromotionSurvival,settleAnnualPromotionScale,
 recruitDistressedAiRosters}
 from "./living-world-promotions.js";
import {settleMedicalAvailabilityForNewWeek,settleWeeklyFatigueRecovery} from "./medical-availability.js";
import {applyWorldCommand} from "./world-commands.js";
import {worldStaff} from "../domain/world-staff.js";
import {worldStaffWithAlumni} from "../domain/alumni-staff-catalog.js";
import {trainerFatigueBonus} from "../domain/staff-training.js";
import {trainerDojoProgressionMultiplier} from "../domain/staff-coverage.js";
import {inspectWeekConflicts} from "./week-conflicts.js";
import {settleWeeklyPromotionHealth} from "./weekly-finance-health.js";
import {prepareAiFeaturedActs} from "./featured-acts.js";
import {settleRecurringWorldFinances} from "./weekly-recurring-finances.js";
import {queueAiMarketBids} from "./ai-market-bids.js";
import {expireAndRetainAiContracts} from "./ai-contract-continuity.js";
import {settleSealedStaffOffers} from "./sealed-staff-market.js";
import {rightHandRolloverSql} from "./right-hand.js";
import {settleAiStaffCoverage} from "./ai-staff-coverage.js";
import {settleCommercialWorldWeek} from "./weekly-commercial-settlement.js";
import {reviewWorldPromotionCompetition} from "./promotion-competition.js";
import {commitNextAiPremiumSeason} from "./annual-premium-calendar.js";
import {evaluateYearEndPromotionStandings} from "./annual-promotion-standing.js";
import {closeTerritorySeason} from "./territory-war.js";
import {settleWeekLocalMarkets} from "./market-response.js";
import {refreshWorldProgrammeSignals} from "./programme-week-signals.js";
import {settleBackstagePromises,publishBackstageRequests} from "./backstage-conversations.js";
import {publishBackstageCurveballs,settleBackstageCurveballs} from "./backstage-curveballs.js";
import {settleFactionWeek} from "./faction-development.js";
import {publishBackstageMemories} from "./backstage-memories.js";
import {publishBackstageTeamMoments} from "./backstage-team-moments.js";
import {settleBackstageMediations} from "./backstage-mediation.js";
import {closeUnavailableBackstageRequests} from "./backstage-closure.js";
import {settleBackstageContractDiscussions}
 from "./backstage-contract-followthrough.js";
import {publishBackstageTagPitches,settleBackstageTagFollowThrough}
 from "./backstage-tag-pitches.js";
import {publishBackstageRivalryPitches,settleBackstageRivalryFollowThrough}
 from "./backstage-rivalry-pitches.js";

export interface AdvanceResolvedWeekInput {
  worldId:string; requestId:string; expectedRevision:number;
  /** Explicit trusted Admin recovery only, never an ordinary clock rollover. */
  manualRecovery?:boolean;
  deferEditorial?:boolean;
}

/** Trusted scheduler/recovery entry point, NOT a player API.
 * All active promotions must have submitted AND resolved their shows. The
 * future arbitration/AI/staff pipeline must then certify the week separately.
 * A missing resolution or seal fails closed; never silently skip a promotion.
 */
export async function advanceResolvedWorldWeek(pool:TransactionPool,input:AdvanceResolvedWeekInput) {
  return applyWorldCommand(pool,{
    worldId:input.worldId,playerId:"system",requestId:input.requestId,
    expectedRevision:input.expectedRevision,commandType:"ADVANCE_RESOLVED_WORLD_WEEK",
    execute:async tx=>{
      const states=await tx.query<{year:number;week:number;phase:string;seed:string|number;projects:boolean;staffBids:boolean;aiFinals:boolean;closing_pact:boolean;interim_cycles:boolean;board_seasons:boolean;dojo:boolean}>(`
        SELECT year,week,phase,seed,EXISTS(
         SELECT 1 FROM ppw_career_projects p WHERE p.world_id=w.world_id AND NOT p.paused
        ) AS projects,EXISTS (
         SELECT FROM ppw_sealed_staff_offers b WHERE b.world_id=w.world_id
          AND b.status='PENDING' AND b.week_index<=(w.year-1)*52+w.week-1
        ) AS "staffBids",EXISTS(
         SELECT FROM ppw_contract_offers o WHERE o.world_id=w.world_id
          AND o.status='PENDING' AND o.ai_bid AND o.final_week_index=(w.year-1)*52+w.week
        ) AS "aiFinals", EXISTS(
         SELECT 1 FROM ppw_talent_pacts p WHERE p.world_id=w.world_id AND p.status='ACTIVE'
          AND (p.ends_week<=(w.year-1)*52+w.week-1 OR p.cancellation_by='BOTH')
        ) AS closing_pact,EXISTS(
         SELECT FROM ppw_interim_title_cycles i WHERE i.world_id=w.world_id AND i.closed_week_index IS NULL
         UNION ALL SELECT FROM ppw_medical_absences a WHERE a.world_id=w.world_id AND a.status='ACTIVE'
          AND a.weeks_out>=6 AND a.cleared_week_index>=((w.year-1)*52+w.week)+5
        ) AS interim_cycles,EXISTS(
         SELECT FROM ppw_board_seasons b WHERE (b.world_id,b.year)=(w.world_id,w.year)
          AND b.status IN ('ACTIVE','TURNAROUND')
        ) AS board_seasons,EXISTS(
         SELECT FROM ppw_dojo_enrolments d WHERE d.world_id=w.world_id AND d.status IN ('TRAINING','READY')
        ) AS dojo FROM ppw_worlds w WHERE world_id=$1`,[input.worldId],
      );
      if(states.length!==1 || states[0]!.phase!=="RESOLVING") throw new Error("World is not resolving");
      const {year,week}=states[0]!;
      if(!Number.isSafeInteger(year)||year<1||year>=2147483647
        ||!Number.isSafeInteger(week)||week<1||week>52) throw new Error("Invalid World clock");
      const weekIndex=(year-1)*52+week-1;
      if(!Number.isSafeInteger(weekIndex)) throw new Error("Invalid World week");
      // The existing World+promotion index and unique submitted-week index
      // bound this read to current shows, not the accumulated World history.
      // There is intentionally NO player-scoped access to these internals.
      const ready=await tx.query<{
        required_promotions:number;submitted_shows:number;resolved_promotions:number;
        certified_promotions:number|null;cleared_promotions:number|null;
        has_active_human_manager:boolean;
      }>(
        `SELECT count(DISTINCT p.promotion_id)::integer AS required_promotions,
                count(d.draft_id)::integer AS submitted_shows,
                count(r.show_id)::integer AS resolved_promotions,
                (SELECT s.certified_promotions FROM ppw_week_resolution_seals s
                  WHERE s.world_id=$1 AND s.year=$2 AND s.week=$3) AS certified_promotions,
                (SELECT c.eligible_promotions FROM ppw_week_resource_clearances c
                  WHERE c.world_id=$1 AND c.year=$2 AND c.week=$3) AS cleared_promotions,
                EXISTS (SELECT 1 FROM ppw_promotion_controls owner
                  JOIN ppw_memberships member ON member.world_id=owner.world_id
                    AND member.player_id=owner.player_id AND member.status='ACTIVE'
                  WHERE owner.world_id=$1 AND owner.active) AS has_active_human_manager
           FROM ppw_promotions p
           LEFT JOIN ppw_booking_drafts d
             ON d.world_id=p.world_id AND d.promotion_id=p.promotion_id
             AND d.year=$2 AND d.week=$3 AND d.status='SUBMITTED'
           LEFT JOIN ppw_show_resolutions r
             ON r.world_id=d.world_id AND r.show_id=d.draft_id
             AND r.promotion_id=p.promotion_id AND r.resolved_week_index=$4
          WHERE p.world_id=$1 AND p.lifecycle='ACTIVE' AND NOT EXISTS (SELECT 1 FROM ppw_playtest_dark_weeks off_week
  WHERE off_week.world_id=p.world_id
   AND off_week.promotion_id=p.promotion_id
   AND off_week.year=$2 AND off_week.week=$3)`,
        [input.worldId,year,week,weekIndex],
      );
      if(ready.length!==1) throw new Error("World readiness lookup failed");
      const {required_promotions:required,submitted_shows:submitted,resolved_promotions:resolved,
        certified_promotions:certified,cleared_promotions:cleared,
        has_active_human_manager:hasActiveHumanManager}=ready[0]!;
      if(required<1) throw new Error("World has no active promotions");
      if(submitted>required*2||resolved!==submitted)
       throw new Error("World week incomplete: active promotions need resolved shows; all submitted PPVs also require matching receipts");
      if(cleared!==required) throw new Error("World week has no valid pre-resolution resource clearance");
      if(certified!==required) throw new Error("World week has no valid resolution certification");
      // The new detailed results are a second mandatory durable layer.
      // Legacy date-charge receipts alone cannot certify published results.
      const detailed=await tx.query<{completed_promotions:number;invalid_results:number;
        missing_economics:number}>(
        `SELECT count(c.show_id)::integer AS completed_promotions,
                count(*) FILTER (WHERE c.show_id IS NOT NULL AND
                  (c.year<>$2 OR c.week<>$3 OR c.promotion_id<>p.promotion_id))::integer
                  AS invalid_results,
                count(*) FILTER (WHERE w.show_economics_enabled AND
                  c.show_id IS NOT NULL AND econ.show_id IS NULL)::integer
                  AS missing_economics
           FROM ppw_promotions p
           JOIN ppw_worlds w ON w.world_id=p.world_id
           LEFT JOIN ppw_booking_drafts d
             ON d.world_id=p.world_id AND d.promotion_id=p.promotion_id
             AND d.year=$2 AND d.week=$3 AND d.status='SUBMITTED'
           LEFT JOIN ppw_completed_shows c
             ON c.world_id=d.world_id AND c.show_id=d.draft_id
           LEFT JOIN ppw_show_economics econ
             ON econ.world_id=c.world_id AND econ.show_id=c.show_id
           WHERE p.world_id=$1 AND p.lifecycle='ACTIVE' AND NOT EXISTS (SELECT 1 FROM ppw_playtest_dark_weeks off_week
  WHERE off_week.world_id=p.world_id
   AND off_week.promotion_id=p.promotion_id
   AND off_week.year=$2 AND off_week.week=$3)`,
        [input.worldId,year,week],
      );
      if(detailed.length!==1||detailed[0]!.completed_promotions!==submitted||
       detailed[0]!.invalid_results!==0||
       detailed[0]!.missing_economics!==0)
        throw new Error("World week incomplete: detailed show results missing or mismatched");
      // A detailed receipt is not sufficient without its legacy resource
      // charge. Both records must point to the same submitted canonical show.
      const paired=await tx.query<{paired_promotions:number;orphan_results:number}>(
        `SELECT count(*) FILTER (WHERE c.show_id IS NOT NULL AND
             r.show_id IS NOT NULL)::integer AS paired_promotions,
           count(*) FILTER (WHERE c.show_id IS NOT NULL AND
             r.show_id IS NULL)::integer AS orphan_results
         FROM ppw_promotions p
         LEFT JOIN ppw_booking_drafts d
           ON d.world_id=p.world_id AND d.promotion_id=p.promotion_id
           AND d.year=$2 AND d.week=$3 AND d.status='SUBMITTED'
         LEFT JOIN ppw_completed_shows c
           ON c.world_id=d.world_id AND c.show_id=d.draft_id
           AND c.promotion_id=p.promotion_id
         LEFT JOIN ppw_show_resolutions r
           ON r.world_id=d.world_id AND r.show_id=d.draft_id
           AND r.promotion_id=p.promotion_id AND r.resolved_week_index=$4
         WHERE p.world_id=$1 AND p.lifecycle='ACTIVE' AND NOT EXISTS (SELECT 1 FROM ppw_playtest_dark_weeks off_week
  WHERE off_week.world_id=p.world_id
   AND off_week.promotion_id=p.promotion_id
   AND off_week.year=$2 AND off_week.week=$3)`,
        [input.worldId,year,week,weekIndex],
      );
      if(paired.length!==1||paired[0]!.paired_promotions!==submitted||
       paired[0]!.orphan_results!==0)
        throw new Error("World week incomplete: detailed results and resource receipts disagree");
      // A certificate alone is not enough: re-check submitted cards in this
      // SAME locked World transaction, so stale approvals cannot skip collisions.
      const conflicts=await inspectWeekConflicts(tx,input.worldId);
      if(!conflicts.provisionalClear || conflicts.activePromotions!==required)
        throw new Error("World week has unresolved schedule conflicts");
      // No certified World can bypass unsettled wrestler negotiations.
      const outstanding=await tx.query<{pending:boolean}>(`
       SELECT (EXISTS(SELECT 1 FROM ppw_contract_offers bid WHERE world_id=$1 AND status='PENDING'
      AND ${unreservedPromotionSql("bid.world_id","bid.promotion_id")}
        AND coalesce(final_week_index,submitted_week_index)<=$2)
        OR EXISTS(SELECT 1 FROM ppw_contract_renewal_proposals bid WHERE world_id=$1 AND status='PENDING'
      AND ${unreservedPromotionSql("bid.world_id","bid.promotion_id")})
        OR EXISTS(SELECT 1 FROM ppw_contract_date_requests bid WHERE world_id=$1 AND status='PENDING'
      AND ${unreservedPromotionSql("bid.world_id","bid.promotion_id")}))
        AS pending`,[input.worldId,weekIndex]);
      if(outstanding[0]!.pending)throw new Error("Contract desk negotiations must resolve before World rollover");
      // One atomic, idempotent publication of completed World news; no new cron.
      // If news publishing fails the entire Week rollover rolls back.
      const careerDevelopment=new Map<string,import("../domain/career-project.js").CareerApproach|"DOJO">(
       states[0]!.projects?await settleCareerProjects(tx,input.worldId,year,week):[]);
      const dojoMultipliers=new Map<string,number>();
      if(states[0]!.dojo){
       const dojoResult=await settleDevelopmentalDojoWithTrainers(tx,input.worldId,year,week);
       for(const personId of dojoResult.trained){
        if(!careerDevelopment.has(personId))careerDevelopment.set(personId,"DOJO");
       }
       if(dojoResult.trainersByPerson.size){
        const trainerCatalog=worldStaffWithAlumni(states[0]!.seed,[],[...dojoResult.trainersByPerson.values()]
         .flatMap(entry=>entry.alumnus?[entry.alumnus]:[]));
        for(const [personId,entry] of dojoResult.trainersByPerson){
         const trainer=trainerCatalog.find(s=>s.staffId===entry.staffId)??null;
         if(trainer)dojoMultipliers.set(personId,trainerDojoProgressionMultiplier(trainer));
        }
       }
      }
      await settleFactionWeek(tx,input.worldId,year,week);
      await publishCertifiedWorldNews(tx,input.worldId,year,week);
      if(states[0]!.closing_pact)await closeTalentPactAfterWeek(tx,input.worldId,weekIndex);
      // The original simulator decays inactive rivalries every week, not only
      // when a segment was booked. One indexed, bounded global history read.
      await refreshWorldProgrammeSignals(tx,input.worldId,weekIndex);
      // Market response must update while the World is still RESOLVING;
      // the eventual clock move/payroll/health writes share this transaction.
      await settleWeekLocalMarkets(tx,input.worldId,year,week);
      await closeTerritorySeason(tx,input.worldId,weekIndex);
      // Retain the canonical daily cadence (a 52-week year, 1 real day/week).
      // If the resolver misses a whole day, do not reopen with a deadline
      // already in the past; this needs an explicit recovery policy.
      const moved=await tx.query<{year:number;week:number;handover_pending:boolean}>(
        `UPDATE ppw_worlds
           SET year=CASE WHEN week=52 THEN year+1 ELSE year END,
               week=CASE WHEN week=52 THEN 1 ELSE week+1 END,
               day=1,phase='OPEN',
               booking_opens_at=CASE WHEN daily_lock THEN ${dailyReopeningSql()} END,
               next_lock_at=CASE WHEN daily_lock THEN ${dailyDeadlineSql}
                WHEN $4::boolean
                THEN GREATEST(next_lock_at+interval '1 day',clock_timestamp()+interval '5 years')
                ELSE next_lock_at+interval '1 day' END
         WHERE world_id=$1 AND phase='RESOLVING'
           AND year=$2 AND week=$3
           AND ($4::boolean OR daily_lock OR next_lock_at+interval '1 day'>clock_timestamp())
         RETURNING year,week,EXISTS(
          SELECT FROM ppw_account_suspensions s WHERE s.world_id=$1 AND s.transfer_pending
         ) AS handover_pending`,
        [input.worldId,year,week,input.manualRecovery===true],
      );
      if(moved.length!==1) throw new Error("World rollover deadline expired; recovery required");
       await settleMedicalAvailabilityForNewWeek(tx,input.worldId,
        weekIndex+1,moved[0]!.year,moved[0]!.week);
       await settleWeeklyFatigueRecovery(tx,input.worldId,weekIndex,
        worldStaff(states[0]!.seed).filter(s=>s.role==="TRAINER")
         .map(s=>({staffId:s.staffId,bonus:trainerFatigueBonus(s.craft)})));
      // Identical two SQL postings, exercised by disposable long-run testing.
      await settleRecurringWorldFinances(tx,input.worldId,year,week);
      // Complete original week P&L after ALL monetary movements have been
      // recorded. One indexed current-week aggregate and one batched update;
      // no per-promotion historical ledger scan or added player polling.
      // Apply exact-once commercial rewards after regular income but before
      // calculating weekly financial health and the saved promotion net.
      await settleBackstageCurveballs(tx,input.worldId,year,week);
      await settleCommercialWorldWeek(tx,input.worldId,year,week);
      await settleWeeklyPromotionHealth(tx,input.worldId,year,week);
      await prepareAiFeaturedActs(tx,input.worldId,weekIndex+1);
      // Staff morale responds once to the current week's audited finances.
      // Staff cannot independently alter player creative decisions or resign.
      await tx.query(`
       UPDATE ppw_staff_employments e
       SET morale=greatest(0,least(100,e.morale+
        CASE WHEN p.last_weekly_net<0 THEN -2
             WHEN p.last_weekly_net>0 THEN 1 ELSE 0 END))
       FROM ppw_promotions p
       WHERE e.world_id=$1 AND p.world_id=e.world_id
        AND p.promotion_id=e.promotion_id AND e.status='ACTIVE'
        AND e.start_week_index<=$2 AND e.expires_week_index>=$2
      `,[input.worldId,weekIndex]);
      // Contract expiry also withdraws any former Talent Manager's consent:
      // hiring a replacement must require a fresh player authorisation.
      await tx.query(`
       UPDATE ppw_staff_continuity_settings s SET auto_renew_same_terms=false
       WHERE s.world_id=$1 AND s.auto_renew_same_terms
        AND EXISTS(SELECT 1 FROM ppw_staff_employments e
         WHERE e.world_id=s.world_id AND e.promotion_id=s.promotion_id
         AND e.role='TALENT_MANAGER' AND e.status='ACTIVE'
         AND e.expires_week_index<=$2)
      `,[input.worldId,weekIndex]);
      // Expiry follows the final eligible week's payroll, within the same
      // atomic World rollover. No daily cron or repeated salary debit.
      await tx.query(`
       UPDATE ppw_staff_employments SET status='ENDED',ended_week_index=$2+1
       WHERE world_id=$1 AND status='ACTIVE' AND expires_week_index<=$2
      `,[input.worldId,weekIndex]);
      if(states[0]!.staffBids)await settleSealedStaffOffers(tx,input.worldId,year,week);
      if((weekIndex+1)%4===0)
       await settleAiStaffCoverage(tx,input.worldId,year,week,String(states[0]!.seed));
      // Record booking opportunity before roster restructures or contract rollover rewrite service windows.
      await settleBackstagePromises(tx,input.worldId,weekIndex);
      // Original long-term World systems: one atomic certified-week mutation.
      // Careers and vacancies settle after the recorded show finishes, and
      // before contract expiry and next week's player planning rights.
      await settleLivingPromotionSurvival(tx,input.worldId,year,week);
      const emergencyRecruits=await recruitDistressedAiRosters(tx,input.worldId,year,week);
      if(emergencyRecruits.signed>0)
       await publishLateAiSigningNews(tx,input.worldId,year,week);
      await settleLivingWrestlerCareers(tx,input.worldId,year,week,careerDevelopment,dojoMultipliers);
      // The current roster settles first; legends enter NEXT week as ordinary free agents.
      await settleCertifiedWorldLegends(tx,input.worldId,year,week);
      // Hall of Fame induction follows the actual retirement ledger,
      // including wrestlers retiring in Week 52, with no new scheduler.
      if(week===52)await publishYearEndHallOfFame(tx,input.worldId,year,week);
      await settleLivingMorale(tx,input.worldId,year,week);
      // Certified title results and recurring show editions earn heritage once per World Lock.
      await settleWorldHeritage(tx,input.worldId,year,week);
      // At the end of each 52-week year, evaluate original company standing
      // from actual completed shows, roster appearances, titles and renewals.
      // This returns immediately on weeks 1–51 and shares the World transaction.
      // Run before contract expiry so "current roster" is the year-end roster.
      if(week===52){
       await settleAnnualLivingTalentTrust(tx,input.worldId,year,week);
       await evaluateYearEndPromotionStandings(tx,input.worldId,year,week);
       await settleAnnualPromotionScale(tx,input.worldId,year,week);
      }
      if(states[0]!.board_seasons)await settleBoardWeek(tx,input.worldId,year,week);
      // Make the competitor a living promotion-level relationship rather
      // than a weekly TV-only selector. After Year 52 tier changes, the
      // next circuit review sees the actual promotion size. The review is
      // batched and runs only on first/each eighth certified World week
      // and the annual transition; all outcomes stay in this World txn.
      await reviewWorldPromotionCompetition(tx,input.worldId,year,week);
      await settlePromoterMediaPromises(tx,input.worldId,year,week);
      await publishPromoterWeek(tx,{worldId:input.worldId,year,week});
      await settleMultiplayerRivalry(tx,input.worldId,year,week);
      await publishAiMediaPlays(tx,input.worldId,String(states[0]!.seed),weekIndex+1);
      // Apply accepted renewals only at the end of the paid current term.
      await tx.query(`UPDATE ppw_contracts c SET
          start_week_index=c.expires_week_index+1,
          expires_week_index=c.expires_week_index+(r.proposed_terms->>'termWeeks')::integer,
          family=r.proposed_terms->>'family',
          date_entitlement=(r.proposed_terms->>'dateEntitlement')::integer,
          remaining_dates=CASE WHEN r.proposed_terms->>'family'='EXCLUSIVE' THEN NULL
           ELSE (r.proposed_terms->>'dateEntitlement')::integer END,
          weekly_guarantee=(r.proposed_terms->>'weeklyGuarantee')::bigint,
          appearance_fee=(r.proposed_terms->>'appearanceFee')::bigint,
          role_expectation=r.proposed_terms->>'roleExpectation',
          creative_control=r.proposed_terms->>'creativeControl',
          signing_bonus=0,revision=c.revision+1
         FROM ppw_contract_renewal_proposals r
         WHERE c.world_id=$1 AND c.expires_week_index=$2 AND c.status='SIGNED'
           AND r.world_id=c.world_id AND r.contract_id=c.contract_id AND r.status='ACCEPTED'
           AND (r.proposed_terms->>'family') IN ('EXCLUSIVE','LIMITED_NON_EXCLUSIVE')
           AND (r.proposed_terms->>'termWeeks')::integer BETWEEN 1 AND 52
           AND (r.proposed_terms->>'dateEntitlement')::integer BETWEEN 1 AND 104`,
           [input.worldId,weekIndex]);
      // An accepted proposal activates exactly once, never on every rollover.
      await tx.query(`UPDATE ppw_contract_renewal_proposals r SET status='ACTIVATED'
        FROM ppw_contracts c WHERE r.world_id=$1 AND r.status='ACCEPTED'
        AND c.world_id=r.world_id AND c.contract_id=r.contract_id
        AND c.start_week_index=$2+1`,[input.worldId,weekIndex]);
      await expireAndRetainAiContracts(tx,input.worldId,year,week);
      if(week===52)await commitNextAiPremiumSeason(tx,input.worldId,year);
      if((weekIndex+1)%4===0||states[0]!.aiFinals)
       await queueAiMarketBids(tx,input.worldId,weekIndex,String(states[0]!.seed));
      await settleDepartedChampions(tx,input.worldId,year,week);
      await publishChampionshipVacancyNews(tx,input.worldId,year,week);
      if(states[0]!.interim_cycles)await settleInterimTitleCycles(tx,input.worldId,weekIndex+1);
      await tx.query(`UPDATE ppw_contract_renewal_proposals r SET status='REJECTED'
        FROM ppw_contracts c WHERE r.world_id=$1 AND r.status='PENDING'
        AND c.world_id=r.world_id AND c.contract_id=r.contract_id
        AND c.status='EXPIRED'`,[input.worldId]);
      // One atomic, certified-week reconciliation. No background polling.
      await settleBackstageContractDiscussions(tx,input.worldId,weekIndex);
      await settleBackstageMediations(tx,input.worldId,weekIndex);
      await settleBackstageTagFollowThrough(tx,input.worldId,weekIndex);
      await settleBackstageRivalryFollowThrough(tx,input.worldId,weekIndex);
      // Expired unanswered requests become an automatic historical closure,
      // not a forged booker decision or a permanent full inbox.
      await closeUnavailableBackstageRequests(tx,input.worldId,weekIndex+1);
      // New private creative pitches are only authored for active human bookers.
      // The readiness query already knows whether one exists; do not run four
      // historic card scans for an AI-only World every week. Keep memory and
      // follow-through settlement independent so old human records survive.
      if(hasActiveHumanManager){
       await publishBackstageTagPitches(tx,input.worldId,weekIndex+1);
       await publishBackstageRivalryPitches(tx,input.worldId,weekIndex+1);
      }
      // Evidence-backed recollections are certified before choosing new requests.
      await publishBackstageMemories(tx,input.worldId,weekIndex+1);
      if(hasActiveHumanManager){
       await publishBackstageRequests(tx,input.worldId,weekIndex+1);
       await publishBackstageTeamMoments(tx,input.worldId,weekIndex+1);
      }
      await publishBackstageCurveballs(tx,input.worldId,year,week,String(states[0]!.seed));
      await tx.query(
        rightHandRolloverSql,
        [input.worldId,year,week,JSON.stringify({resolvedPromotions:resolved}),
         input.manualRecovery===true&&input.deferEditorial===true],
      );
      if(input.manualRecovery&&input.deferEditorial)await startWorldUpdating(tx,{worldId:input.worldId,year,week});
      else if(moved[0]!.handover_pending)await finalizeAtPublishedBoundary(tx,input.worldId,false);
      return {completedYear:year,completedWeek:week,
        nextYear:moved[0]!.year,nextWeek:moved[0]!.week,resolvedPromotions:resolved};
    },
  });
}
