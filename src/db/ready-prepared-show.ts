import {cardSlotAppearanceSql,foundingDateUnavailableSql,foundingHomeActiveSql,foundingSlotConflictSql} from "./founding-guest-rights.js";
import {invalidStorySql} from "./story-commitments.js";
import {championshipRuleError,type HeritageRule} from "../domain/championship-heritage-rule.js";
import {TITLE_OPPORTUNITY_WEEKS} from "./tournament-title-opportunity.js";
import {assertIncidentAvailability,worldIncidentExistsSql} from "./backstage-incident-availability.js";
import type {TransactionPool} from "./transaction.js";
import {applyWorldCommand} from "./world-commands.js";
import {validatePreparedDraft,preparedDraftFingerprint,type ReadyDraftEvidence} from "../domain/prepared-show.js";
import {snapshotPreparedShowDemand} from "./prepared-show-demand.js";
import {creativeReviewsInTransaction,creativeApprovalRequired} from "./match-creative-consent.js";
import {verifyFactionWarRosters} from "./faction-development.js";
import {normalizeBookableMatch} from "../domain/bookable-match.js";
import {appearancesFromSlots} from "../domain/card-participants.js";

export interface MarkPreparedShowInput {
  worldId:string;playerId:string;requestId:string;expectedRevision:number;
  promotionId:string;showId:string;confirmReadyToRun:true;
}
/** Explicit authenticated player confirmation BEFORE the single deadline.
 * This does not submit the show, spend dates or change authored outcomes.
 */
export async function markPreparedShowReady(pool:TransactionPool,input:MarkPreparedShowInput){
  if(!input.promotionId||input.promotionId.length>200||
     !input.showId||input.showId.length>200||input.confirmReadyToRun!==true)
     throw new Error("Player must explicitly confirm their prepared show");
  return applyWorldCommand(pool,{
    worldId:input.worldId,playerId:input.playerId,
    requestId:input.requestId,expectedRevision:input.expectedRevision,
    commandType:"MARK_PREPARED_SHOW_READY",requiresOpenWeek:true,
    execute:async tx=>{
      const ready=await checkAndPrepareShow(tx,input);
      await assertCastFreeOfConfirmedShows(tx,input);
      return ready;
    },
  });
}

/** The first confirmed card keeps a shared wrestler. Two confirmed cards that
 * need them on one day, or past their weekly limit, would stop World Lock and
 * neither may be replaced. World commands run one at a time, so the later
 * confirmation always sees the earlier one. */
async function assertCastFreeOfConfirmedShows(tx:import("./world-operations.js").SqlRows,input:Pick<MarkPreparedShowInput,"worldId"|"showId">){
  const cards=await tx.query<{draft_id:string;show_day:number;payloads:unknown[]}>(`
    SELECT d.draft_id,d.show_day,jsonb_agg(s.payload) AS payloads
    FROM ppw_booking_drafts mine JOIN ppw_booking_drafts d ON (d.world_id,d.year,d.week)=(mine.world_id,mine.year,mine.week)
    JOIN ppw_card_slots s ON (s.world_id,s.draft_id)=(d.world_id,d.draft_id)
    WHERE mine.world_id=$1 AND mine.draft_id=$2 AND (d.draft_id=mine.draft_id OR d.status='SUBMITTED' OR
     (d.status='DRAFT' AND d.lock_ready_fingerprint IS NOT NULL))
    GROUP BY d.draft_id,d.show_day`,[input.worldId,input.showId]);
  const cast=(card:{payloads:unknown[]})=>new Set(appearancesFromSlots(card.payloads).map(a=>a.personId));
  const mine=cards.find(card=>card.draft_id===input.showId);
  if(!mine||cards.length<2)return;
  const others=cards.filter(card=>card!==mine).map(card=>({day:card.show_day,people:cast(card)}));
  const shared=[...cast(mine)].map(personId=>({personId,shows:others.filter(show=>show.people.has(personId))})).filter(p=>p.shows.length);
  if(!shared.length)return;
  const limits=new Map((await tx.query<{person_id:string;capacity:number}>(
    "SELECT person_id,coalesce(weekly_service_capacity,7) AS capacity FROM ppw_people WHERE world_id=$1 AND person_id=ANY($2::text[])",
    [input.worldId,shared.map(p=>p.personId)])).map(row=>[row.person_id,row.capacity]));
  if(shared.some(p=>p.shows.some(show=>show.day===mine.show_day)||p.shows.length+1>(limits.get(p.personId)??7)))
    throw new Error("A wrestler is already on another confirmed show that day or has reached their weekly limit.");
}

/** Shared checks for an explicit confirmation or a locked Head Booker mandate. */
export async function checkAndPrepareShow(tx:import("./world-operations.js").SqlRows,input:Pick<MarkPreparedShowInput,"worldId"|"playerId"|"promotionId"|"showId">){
      const control=await tx.query<{draft_id:string;year:number;week:number;show_day:number|null;
        venue_id:string|null;show_economics_enabled:boolean;has_incidents:boolean}>(
        `SELECT d.draft_id,d.year,d.week,d.show_day,d.venue_id,w.show_economics_enabled,
          ${worldIncidentExistsSql("d.world_id","(d.year-1)*52+d.week-1")} AS has_incidents
          FROM ppw_booking_drafts d
          JOIN ppw_worlds w ON w.world_id=d.world_id
          JOIN ppw_promotions p ON p.world_id=d.world_id AND p.promotion_id=d.promotion_id
          JOIN ppw_promotion_controls c ON c.world_id=d.world_id AND c.promotion_id=d.promotion_id
          JOIN ppw_memberships m ON m.world_id=c.world_id AND m.player_id=c.player_id
         WHERE d.world_id=$1 AND d.draft_id=$2 AND d.promotion_id=$3
           AND d.status='DRAFT' AND p.lifecycle='ACTIVE'
           AND (d.year-1)*52+d.week-1 BETWEEN (w.year-1)*52+w.week-1 AND (w.year-1)*52+w.week+5
           AND c.player_id=$4 AND c.active AND m.status='ACTIVE'`,
        [input.worldId,input.showId,input.promotionId,input.playerId],
      );
      if(control.length!==1)throw new Error("Show is not an editable draft in the advance booking window");
      const draft=control[0]!;
      const slots=await tx.query<{slot_id:string;position:number;kind:string;payload:unknown;invalid_story:boolean;founding_conflict?:boolean;founding_dates?:boolean;invalid_interim_stakes:boolean;invalid_opportunity:boolean;heritage_rule:HeritageRule|null}>(
        `SELECT s.slot_id,s.position,s.kind,s.payload,
          CASE WHEN ${foundingSlotConflictSql("$1","$2","(($4::integer-1)*52+$5::integer-1)","s.payload")} THEN true END AS founding_conflict,
          CASE WHEN ($4::integer=1 AND $5::integer<=10) AND EXISTS (
           SELECT 1 FROM ppw_contracts f WHERE f.world_id=$1 AND f.promotion_id=$3
            AND f.founding_home_contract_id IS NOT NULL AND ${cardSlotAppearanceSql("s.payload","f.person_id")}
            AND s.payload->'participants' @> jsonb_build_array(jsonb_build_object('contractId',f.contract_id))
            AND (f.status<>'SIGNED' OR NOT ${foundingHomeActiveSql("f","($5::integer-1)")} OR
             ${foundingDateUnavailableSql("f","$2")})
          ) THEN true END AS founding_dates,
          ${invalidStorySql("$3","(($4::integer-1)*52+$5::integer-1)")} AS invalid_story,
          s.kind='MATCH' AND s.payload->>'championshipId' IS NOT NULL AND
           (((s.payload->>'championshipContest' IS NOT NULL) IS DISTINCT FROM EXISTS(
            SELECT FROM ppw_interim_title_cycles i WHERE
             (i.world_id,i.promotion_id,i.championship_id)=($1,$3,s.payload->>'championshipId')
             AND i.closed_week_index IS NULL
           )) OR (s.payload->>'championshipContest' IS NOT NULL AND EXISTS(
            SELECT FROM ppw_booking_drafts other JOIN ppw_card_slots booked
             ON (booked.world_id,booked.draft_id)=(other.world_id,other.draft_id)
            WHERE (other.world_id,other.promotion_id,other.year,other.week)=($1,$3,$4,$5)
             AND other.draft_id<>$2 AND (other.status='SUBMITTED' OR other.lock_ready_fingerprint IS NOT NULL)
             AND booked.kind='MATCH' AND booked.payload->>'championshipId'=s.payload->>'championshipId'
           ))) AS invalid_interim_stakes,
          s.kind='MATCH' AND s.payload->>'titleOpportunityId' IS NOT NULL AND
           (NOT EXISTS(SELECT FROM ppw_tournaments t
             WHERE (t.world_id,t.promotion_id,t.tournament_id)=($1,$3,s.payload->>'titleOpportunityId')
              AND (s.payload->>'titleOpportunityDefence'='true' OR t.championship_id=s.payload->>'championshipId')
              AND t.contract_prize AND t.status='COMPLETE'
              AND s.payload->'participants' @>
               jsonb_build_array(jsonb_build_object('personId',coalesce(t.opportunity_holder_id,t.winner_person_id)))
              AND t.opportunity_redeemed_show_id IS NULL
              AND ($4::integer-1)*52+$5::integer-1 BETWEEN
               t.opportunity_expires_week-${TITLE_OPPORTUNITY_WEEKS}+1 AND t.opportunity_expires_week)
            OR EXISTS(SELECT FROM ppw_booking_drafts other JOIN ppw_card_slots booked
              ON (booked.world_id,booked.draft_id)=(other.world_id,other.draft_id)
             WHERE (other.world_id,other.promotion_id)=($1,$3)
              AND (other.year,other.week)>=($4,$5) AND other.draft_id<>$2
              AND (other.status='SUBMITTED' OR (other.status='DRAFT' AND other.lock_ready_fingerprint IS NOT NULL))
              AND booked.kind='MATCH' AND booked.payload->>'titleOpportunityId'=s.payload->>'titleOpportunityId')
           ) AS invalid_opportunity,c.heritage_rule
          FROM ppw_card_slots s LEFT JOIN ppw_championships c
           ON (c.world_id,c.promotion_id,c.championship_id)=($1,$3,s.payload->>'championshipId')
          WHERE s.world_id=$1 AND s.draft_id=$2 ORDER BY s.position LIMIT 101`,
        [input.worldId,input.showId,input.promotionId,draft.year,draft.week],
      );
      if(slots.some(s=>s.founding_dates))throw Error("The guest agreement or its dates are unavailable. Replace them or release a previously confirmed date.");
      if(slots.some(s=>s.founding_conflict))throw Error("A wrestler has a confirmed booking or needs a travel day. Change the show date or replace them before confirming.");
      if(slots.some(s=>s.invalid_story))throw Error("Story terms changed. Review the title match and save it again.");
      if(slots.some(s=>s.invalid_interim_stakes))
       throw new Error("The title stakes have changed. Review and save this match before confirming the card.");
      if(slots.some(s=>s.invalid_opportunity))
       throw new Error("This title opportunity has expired, been redeemed or is reserved on another confirmed card.");
      for(const slot of slots)if(slot.kind==="MATCH"&&slot.heritage_rule){
       const invalid=championshipRuleError(slot.heritage_rule,normalizeBookableMatch(slot.payload));
       if(invalid)throw new Error(invalid);
      }
      const evidence:ReadyDraftEvidence={
        worldId:input.worldId,promotionId:input.promotionId,showId:input.showId,
        year:draft.year,week:draft.week,day:draft.show_day,venueId:draft.venue_id,
        slots:slots.map(({slot_id,position,kind,payload})=>({slot_id,position,kind,payload})),
      };
      const bad=validatePreparedDraft(evidence);
      if(bad)throw new Error("Prepared show is incomplete: "+bad);
      await verifyFactionWarRosters(tx,input,slots.flatMap(slot=>slot.kind==="MATCH"&&
       (slot.payload as {stipulation?:string}|null)?.stipulation==="FACTION_WAR"?
       [{payload:normalizeBookableMatch(slot.payload)}]:[]));
      if(draft.has_incidents)await assertIncidentAvailability(tx,input.worldId,(draft.year-1)*52+draft.week-1,slots.map(slot=>slot.payload));
      const concerns=await creativeReviewsInTransaction(tx,input.worldId,[{
       showId:input.showId,promotionId:input.promotionId,
       weekIndex:(draft.year-1)*52+draft.week-1,slots
      }]);
      if(creativeApprovalRequired(concerns).length)
       throw new Error("A wrestler's creative agreement is required before confirming the card");
      const venue=await tx.query<{venue_id:string}>(
        "SELECT venue_id FROM ppw_venues WHERE world_id=$1 AND venue_id=$2 AND status='ACTIVE'",
        [input.worldId,evidence.venueId],
      );
      if(venue.length!==1)throw new Error("Prepared show venue unavailable");
      const snapshot=draft.show_economics_enabled?
        await snapshotPreparedShowDemand(tx,input.worldId,input.promotionId,input.showId,slots):undefined;
      if(snapshot)evidence.commercial=snapshot;
      const fingerprint=preparedDraftFingerprint(evidence);
      await tx.query(
        `UPDATE ppw_booking_drafts SET lock_ready_by_player_id=$3,
           lock_ready_fingerprint=$4,
           booking_expected_demand=$5,booking_ticket_yield=$6,
           booking_snapshot_fingerprint=$7,capacity_production_budget=$8,revision=revision+1
          WHERE world_id=$1 AND draft_id=$2 AND status='DRAFT'`,
        [input.worldId,input.showId,input.playerId,fingerprint,
         snapshot?.expectedDemand??null,snapshot?.ticketYield??null,
         snapshot?fingerprint:null,snapshot?.capacityProductionBudget===true],
      );
      return {showId:input.showId,promotionId:input.promotionId,
        preparedForLock:true,fingerprint,
        ...(snapshot?{expectedDemand:snapshot.expectedDemand,
         ticketYield:snapshot.ticketYield}:{})};
  }
