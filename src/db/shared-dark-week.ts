import {createHash} from "node:crypto";
import {inspectWeekConflicts} from "./week-conflicts.js";
import {applyWorldCommand} from "./world-commands.js";
import {humanCalendarOffWeekSql,humanScheduledOffWeekSql} from "./premium-only-week.js";
import type {TransactionPool} from "./transaction.js";
import {unsuspendedSql} from "./world-access-authorization.js";
import type {SqlRows} from "./world-operations.js";

export class RecoveryConsentChanged extends Error {}

export type SharedWeekReadiness={
 promotionId:string;name:string;ready:boolean;submitted:boolean;
 available:boolean;approvedByYou:boolean;approvals:number;
 scheduledOff?:boolean;confirmed?:boolean;
};

function consentEvidenceSql(year:string,week:string){
 return `md5(jsonb_build_array(
  (SELECT jsonb_agg(jsonb_build_array(d.draft_id,d.revision,d.status,d.lock_ready_fingerprint,d.show_day,d.venue_id)
    ORDER BY d.draft_id) FROM ppw_booking_drafts d WHERE d.world_id=p.world_id
    AND d.promotion_id=p.promotion_id AND d.year=${year} AND d.week=${week}
    AND d.status IN ('DRAFT','SUBMITTED')),
  (SELECT jsonb_agg(jsonb_build_array(c.promotion_id,c.player_id,m.status,${unsuspendedSql("c.world_id","c.player_id")}) ORDER BY c.promotion_id)
   FROM ppw_promotion_controls c JOIN ppw_memberships m USING(world_id,player_id)
   JOIN ppw_promotions active ON (active.world_id,active.promotion_id)=(c.world_id,c.promotion_id)
   WHERE c.world_id=p.world_id AND c.active AND active.lifecycle='ACTIVE')
 )::text)`;
}

export function sharedWeekReadinessSql(world:string,year:string,week:string,player:string,recovery="false",serverEvidence=false){
 return `
  SELECT p.promotion_id AS "promotionId", p.name, (m.status='ACTIVE' AND ${unsuspendedSql("c.world_id","c.player_id")}) AS available,
   EXISTS(SELECT FROM ppw_booking_drafts d WHERE d.world_id=p.world_id
    AND d.promotion_id=p.promotion_id AND d.year=${year} AND d.week=${week}
    AND (d.booking_class='REGULAR' OR (d.booking_class='PREMIUM' AND ${humanCalendarOffWeekSql(year,week)}))
    AND (d.status='SUBMITTED' OR (d.status='DRAFT' AND d.lock_ready_fingerprint IS NOT NULL))) AS ready,
   EXISTS(SELECT FROM ppw_booking_drafts d WHERE d.world_id=p.world_id
    AND d.promotion_id=p.promotion_id AND d.year=${year} AND d.week=${week}
    AND d.status='SUBMITTED') AS submitted,
   EXISTS(SELECT FROM ppw_booking_drafts d WHERE d.world_id=p.world_id
    AND d.promotion_id=p.promotion_id AND d.year=${year} AND d.week=${week}
    AND d.status IN ('DRAFT','SUBMITTED') AND d.lock_ready_fingerprint IS NOT NULL) AS confirmed,
   COALESCE(votes.mine,false) AS "approvedByYou",votes.approvals,
   (${humanScheduledOffWeekSql(year,week)} AND NOT EXISTS(
    SELECT FROM ppw_booking_drafts d WHERE d.world_id=p.world_id AND d.promotion_id=p.promotion_id
     AND d.year=${year} AND d.week=${week} AND d.status='SUBMITTED')) AS "scheduledOff"
   ${serverEvidence?",state.evidence":""}
  FROM ppw_promotion_controls c
  JOIN ppw_promotions p ON p.world_id=c.world_id AND p.promotion_id=c.promotion_id AND p.lifecycle='ACTIVE'
  JOIN ppw_memberships m ON m.world_id=c.world_id AND m.player_id=c.player_id
  CROSS JOIN LATERAL (SELECT ${consentEvidenceSql(year,week)} AS evidence) state
  CROSS JOIN LATERAL (
   SELECT bool_or(a.player_id=${player}) AS mine,count(DISTINCT a.player_id)::integer AS approvals
   FROM ppw_shared_dark_week_consents a
   JOIN ppw_promotion_controls voter ON voter.world_id=a.world_id AND voter.player_id=a.player_id AND voter.active
   JOIN ppw_promotions controlled ON (controlled.world_id,controlled.promotion_id)=(voter.world_id,voter.promotion_id)
    AND controlled.lifecycle='ACTIVE'
   JOIN ppw_memberships member ON (member.world_id,member.player_id)=(a.world_id,a.player_id) AND member.status='ACTIVE'
   WHERE a.world_id=p.world_id AND a.promotion_id=p.promotion_id AND a.year=${year} AND a.week=${week}
    AND ${unsuspendedSql("a.world_id","a.player_id")}
    AND a.recover_after_lock=(${recovery}) AND a.evidence=state.evidence
  ) votes
  WHERE c.world_id=${world} AND c.active ORDER BY p.promotion_id LIMIT 6`;
}

export function beforeWeekClearanceSql(world:string,year:string,week:string){
 return `NOT EXISTS(SELECT FROM ppw_week_resource_clearances c
  WHERE c.world_id=${world} AND c.year=${year} AND c.week=${week})
  AND NOT EXISTS(SELECT FROM ppw_week_resolution_seals s
   WHERE s.world_id=${world} AND s.year=${year} AND s.week=${week})
  AND NOT EXISTS(SELECT FROM ppw_show_resolutions r WHERE r.world_id=${world}
   AND r.resolved_week_index=((${year}::integer-1)*52+${week}::integer-1))
  AND NOT EXISTS(SELECT FROM ppw_completed_shows s
   WHERE s.world_id=${world} AND s.year=${year} AND s.week=${week})`;
}

export async function setSharedDarkWeekConsent(pool:TransactionPool,input:{
 worldId:string;promotionId:string;playerId:string;targetPromotionId:string;
 expectedRevision:number;requestId:string;approve:boolean;
}){
 const {worldId,promotionId,playerId,targetPromotionId,approve}=input;
 return applyWorldCommand(pool,{...input,commandType:"SET_SHARED_DARK_WEEK_CONSENT",
  requestFingerprint:createHash("sha256").update(JSON.stringify({promotionId,targetPromotionId,approve})).digest("hex"),
  execute:async(tx,revision)=>{
   const [world]=await tx.query<{year:number;week:number;open:boolean;recovery:boolean;authorized:boolean}>(`
    SELECT w.year,w.week,w.phase='OPEN' AND w.next_lock_at>clock_timestamp() AS open,
     (w.phase='RESOLVING' AND ${beforeWeekClearanceSql("w.world_id","w.year","w.week")}) AS recovery,
     EXISTS(
     SELECT FROM ppw_promotion_controls c JOIN ppw_memberships m
      ON m.world_id=c.world_id AND m.player_id=c.player_id AND m.status='ACTIVE'
     JOIN ppw_promotions p ON p.world_id=c.world_id AND p.promotion_id=c.promotion_id
      AND p.lifecycle='ACTIVE'
     WHERE c.world_id=w.world_id AND c.promotion_id=$2 AND c.player_id=$3 AND c.active AND ${unsuspendedSql("c.world_id","c.player_id")}
    ) AS authorized FROM ppw_worlds w WHERE w.world_id=$1`,[worldId,promotionId,playerId]);
   if(!world?.authorized)throw Error("Only your active promotion can approve a dark week");
   const {year,week,recovery}=world;
   if(!world.open&&!recovery)throw Error("Dark week approval has closed for this week");
   const managers=await tx.query<SharedWeekReadiness&{evidence:string}>(
    sharedWeekReadinessSql("$1","$2","$3","$4","$5::boolean",true),[worldId,year,week,playerId,recovery]);
   const target=managers.find(p=>p.promotionId===targetPromotionId);
   if(managers.length<2||managers.length>5||!target)
    throw Error("Exceptional cancellation requires the current World managers");
   if(approve&&!managers.every(manager=>manager.available))
    throw Error("An unavailable manager cannot approve exceptional cancellation");
   const report=recovery?await inspectWeekConflicts(tx,worldId):null;
   if(approve){
    if(target.confirmed||(!recovery||managers.length>2)&&target.submitted)
     throw Error("A confirmed show must be kept");
    if(report){
     if(!report.blockers.some(blocker=>blocker.promotionIds.includes(target.promotionId)))
      throw Error("Dark week recovery requires a current booking blocker");
    }else if(target.scheduledOff)throw Error("The calendar already has this promotion off this week");
    else if(target.ready)throw Error("A confirmed show must be kept");
    await tx.query(`
     INSERT INTO ppw_shared_dark_week_consents
      (world_id,year,week,promotion_id,player_id,recover_after_lock,evidence,recovery_evidence)
     VALUES($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT(world_id,year,week,promotion_id,player_id)
     DO UPDATE SET recover_after_lock=excluded.recover_after_lock,evidence=excluded.evidence,
      recovery_evidence=excluded.recovery_evidence`,
     [worldId,year,week,targetPromotionId,playerId,recovery,target.evidence,report?.stateFingerprint??null]);
   }else{
    await tx.query(`
     DELETE FROM ppw_shared_dark_week_consents
     WHERE world_id=$1 AND year=$2 AND week=$3 AND promotion_id=$4 AND player_id=$5
      AND recover_after_lock=$6`,[worldId,year,week,targetPromotionId,playerId,recovery]);
   }
   // A consent changes the World revision but leaves the locked card
   // evidence untouched. Keep a matching provisional proposal usable.
   if(report)await tx.query(`
    UPDATE ppw_week_arbitration_proposals SET source_revision=$5
    WHERE world_id=$1 AND year=$2 AND week=$3 AND state_fingerprint=$4`,
    [worldId,year,week,report.stateFingerprint,revision+1]);
   return {year,week,promotionId:targetPromotionId,approved:approve};
  }
 });
}

/** Called only by the explicit operator's lock command, inside its transaction.
 * Zero dates are charged and no draft is rewritten. A saved show takes priority
 * if a manager confirms it after the approvals were recorded. */
export async function prepareManualWeekContinuity(tx:SqlRows,worldId:string,year:number,week:number){
 const owners=await tx.query<SharedWeekReadiness&{player_id:string}>(`
  SELECT manager.*,c.player_id
  FROM (${sharedWeekReadinessSql("$1","$2","$3","NULL::text")}) manager
  JOIN ppw_promotion_controls c ON c.world_id=$1 AND c.promotion_id=manager."promotionId" AND c.active`,
  [worldId,year,week]);
 if(!owners.length||!owners.some(owner=>owner.available))
  throw Error("The World needs an active human controller to advance");
 const shared=owners.length>=2&&owners.length<=5&&owners.every(owner=>owner.available)&&
  new Set(owners.map(owner=>owner.player_id)).size===owners.length;
 const dark=owners.filter(owner=>!owner.scheduledOff&&!owner.ready&&!owner.submitted&&
  shared&&owner.approvals===owners.length&&!owner.confirmed);
 // An unbooked or half-finished show never holds the World up: saved matches
 // run as they are, and the Right Hand books anything left empty.
 if(owners.some(owner=>!owner.scheduledOff&&!owner.ready&&!dark.includes(owner)&&!owner.available)){
  throw Error("A manager who can't play right now has an unfinished current-week show. Review their place in the World before advancing.");
 }
 if(!dark.length)return;
 await lockCurrentElectorate(tx,worldId,owners.map(owner=>owner.player_id));
 return markDarkWeeks(tx,worldId,year,week,dark,"SHARED_DARK_WEEK");
}

/** Explicit operator retry with the current electorate's approval after a genuine blocker.
 * Frozen shows stay in the audit record. A week that has cleared resources or
 * charged any appearance is already past the recovery boundary. */
export async function recoverSharedDarkWeek(pool:TransactionPool,input:{
 worldId:string;year:number;week:number;requestId:string;expectedRevision:number;
}){
 const {worldId,year,week}=input;
 return applyWorldCommand(pool,{...input,playerId:"system",commandType:"RECOVER_SHARED_DARK_WEEK",
  execute:async tx=>{
   const [gate]=await tx.query<{eligible:boolean}>(`
    SELECT (w.phase='RESOLVING' AND w.year=$2 AND w.week=$3 AND
     ${beforeWeekClearanceSql("w.world_id","$2","$3")}) AS eligible
    FROM ppw_worlds w WHERE w.world_id=$1`,[worldId,year,week]);
   if(!gate?.eligible)throw Error("The World has passed the dark week recovery boundary");
   const report=await inspectWeekConflicts(tx,worldId);
   const owners=await tx.query<SharedWeekReadiness&{player_id:string;matching:number}>(`
    SELECT manager.*,c.player_id,
     (SELECT count(*)::integer FROM ppw_shared_dark_week_consents a
      JOIN ppw_promotion_controls voter USING(world_id,player_id)
      JOIN ppw_memberships member USING(world_id,player_id)
      JOIN ppw_promotions p ON (p.world_id,p.promotion_id)=(voter.world_id,voter.promotion_id)
      WHERE a.world_id=$1 AND a.year=$2 AND a.week=$3 AND a.promotion_id=manager."promotionId"
       AND a.recover_after_lock AND a.evidence=manager.evidence AND a.recovery_evidence=$4
       AND voter.active AND ${unsuspendedSql("a.world_id","a.player_id")} AND p.lifecycle='ACTIVE' AND member.status='ACTIVE') AS matching
    FROM (${sharedWeekReadinessSql("$1","$2","$3","NULL::text","true",true)}) manager
    JOIN ppw_promotion_controls c ON c.world_id=$1 AND c.promotion_id=manager."promotionId" AND c.active
   `,[worldId,year,week,report.stateFingerprint]);
   if(owners.length<2||owners.length>5||!owners.every(owner=>owner.available)||
    new Set(owners.map(owner=>owner.player_id)).size!==owners.length)
    throw Error("All current managers must approve a dark week");
   const dark=owners.filter(owner=>owner.matching===owners.length&&!owner.confirmed&&
    (owners.length===2||!owner.submitted)&&
    report.blockers.some(blocker=>blocker.promotionIds.includes(owner.promotionId)));
   if(!dark.length)throw new RecoveryConsentChanged("Confirm a dark week for a promotion with a current booking blocker");
   await lockCurrentElectorate(tx,worldId,owners.map(owner=>owner.player_id));
   await markDarkWeeks(tx,worldId,year,week,dark,"SHARED_DARK_WEEK_RECOVERY");
   const promotionIds=dark.map(row=>row.promotionId);
   const cancelled=await tx.query<{draft_id:string}>(`
    UPDATE ppw_booking_drafts SET status='CANCELLED',revision=revision+1
    WHERE world_id=$1 AND year=$2 AND week=$3 AND promotion_id=ANY($4::text[])
     AND status='SUBMITTED'
    RETURNING draft_id`,[worldId,year,week,promotionIds]);
   // New eligibility must be recorded against the amended set of shows.
   await tx.query(`
    DELETE FROM ppw_week_arbitration_proposals WHERE world_id=$1 AND year=$2 AND week=$3`,
    [worldId,year,week]);
   return {year,week,promotionIds,cancelledShowIds:cancelled.map(row=>row.draft_id).sort()};
  }
 });
}

/** A suspension concurrent with an exceptional cancellation either commits
 * first and invalidates consent, or waits for this short authorized write. */
async function lockCurrentElectorate(tx:SqlRows,worldId:string,players:string[]){
 await tx.query(`SELECT pg_advisory_xact_lock(hashtextextended(
  'ppw-world-access:'||jsonb_build_array($1::text,ordered.player_id)::text,0))
  FROM (SELECT player_id FROM unnest($2::text[]) voter(player_id) ORDER BY player_id) ordered`,
  [worldId,players]);
 const [state]=await tx.query<{available:boolean}>(`
  SELECT NOT EXISTS(SELECT FROM ppw_account_suspensions
   WHERE world_id=$1 AND player_id=ANY($2::text[]) AND transfer_pending) AS available`,[worldId,players]);
 if(!state?.available)throw new RecoveryConsentChanged("The current electorate changed. Review the affected promotion.");
}

/** The last resort at World Lock: the Right Hand could not staff a legal card,
 * so the promotion sits the week out instead of stopping everybody else. */
export async function markUncoveredWeeks(tx:SqlRows,worldId:string,year:number,week:number,promotionIds:readonly string[]){
 if(!promotionIds.length)return [];
 const dark=await tx.query<{promotionId:string;player_id:string}>(`
  SELECT c.promotion_id AS "promotionId",c.player_id FROM ppw_promotion_controls c
  WHERE c.world_id=$1 AND c.active AND c.promotion_id=ANY($4::text[])
   AND NOT EXISTS(SELECT FROM ppw_booking_drafts d WHERE d.world_id=c.world_id AND d.promotion_id=c.promotion_id
    AND d.year=$2 AND d.week=$3 AND d.status='SUBMITTED')
  ORDER BY c.promotion_id`,[worldId,year,week,promotionIds]);
 if(dark.length)await markDarkWeeks(tx,worldId,year,week,dark,"UNCOVERED_DARK_WEEK");
 return dark.map(owner=>owner.promotionId);
}

async function markDarkWeeks(tx:SqlRows,worldId:string,year:number,week:number,
 dark:readonly {promotionId:string;player_id:string}[],event:string){
 const remaining=await tx.query(`
  SELECT 1 FROM ppw_promotions p WHERE p.world_id=$1 AND p.lifecycle='ACTIVE'
   AND NOT(p.promotion_id=ANY($4::text[]))
   AND NOT EXISTS(SELECT FROM ppw_playtest_dark_weeks prior WHERE prior.world_id=p.world_id
    AND prior.promotion_id=p.promotion_id AND prior.year=$2 AND prior.week=$3)
  LIMIT 1`,[worldId,year,week,dark.map(owner=>owner.promotionId)]);
 if(!remaining.length)throw Error("The week needs at least one promotion in the running order");
 await tx.query(`
  WITH marked AS (
   INSERT INTO ppw_playtest_dark_weeks(world_id,year,week,promotion_id,operator_player_id)
   SELECT $1,$2,$3,x."promotionId",x.player_id
   FROM jsonb_to_recordset($4::jsonb) AS x("promotionId" text,player_id text)
   ON CONFLICT DO NOTHING RETURNING promotion_id
  )
  INSERT INTO ppw_ledger_events(world_id,year,week,event_type,payload)
  SELECT $1,$2,$3,$5,jsonb_build_object('promotionId',promotion_id,'noShowBooked',true)
  FROM marked`,[worldId,year,week,JSON.stringify(dark),event]);
}
