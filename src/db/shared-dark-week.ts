import {inspectWeekConflicts} from "./week-conflicts.js";
import {applyWorldCommand} from "./world-commands.js";
import {premiumOnlyWeekSql} from "./premium-only-week.js";
import type {TransactionPool} from "./transaction.js";
import type {SqlRows} from "./world-operations.js";

export type SharedWeekReadiness={
 promotionId:string;name:string;ready:boolean;submitted:boolean;
 available:boolean;approvedByYou:boolean;approvals:number;
};

export function sharedWeekReadinessSql(world:string,year:string,week:string,player:string,recovery="false"){
 return `
  SELECT p.promotion_id AS "promotionId", p.name, m.status='ACTIVE' AS available,
   EXISTS(SELECT FROM ppw_booking_drafts d WHERE d.world_id=p.world_id
    AND d.promotion_id=p.promotion_id AND d.year=${year} AND d.week=${week}
    AND (d.booking_class='REGULAR' OR (d.booking_class='PREMIUM' AND ${premiumOnlyWeekSql("p",year,week)}))
    AND (d.status='SUBMITTED' OR (d.status='DRAFT' AND d.lock_ready_fingerprint IS NOT NULL))) AS ready,
   EXISTS(SELECT FROM ppw_booking_drafts d WHERE d.world_id=p.world_id
    AND d.promotion_id=p.promotion_id AND d.year=${year} AND d.week=${week}
    AND d.status='SUBMITTED') AS submitted,
   EXISTS(SELECT FROM ppw_shared_dark_week_consents a WHERE a.world_id=p.world_id
    AND a.promotion_id=p.promotion_id AND a.year=${year} AND a.week=${week}
    AND a.player_id=${player} AND a.recover_after_lock=(${recovery})) AS "approvedByYou",
   (SELECT count(DISTINCT a.player_id)::integer FROM ppw_shared_dark_week_consents a
    JOIN ppw_promotion_controls voter ON voter.world_id=a.world_id AND voter.player_id=a.player_id
     AND voter.active
    JOIN ppw_promotions controlled ON controlled.world_id=voter.world_id
     AND controlled.promotion_id=voter.promotion_id AND controlled.lifecycle='ACTIVE'
    JOIN ppw_memberships member ON member.world_id=a.world_id AND member.player_id=a.player_id
     AND member.status='ACTIVE'
    WHERE a.world_id=p.world_id AND a.promotion_id=p.promotion_id
     AND a.year=${year} AND a.week=${week} AND a.recover_after_lock=(${recovery})) AS approvals
  FROM ppw_promotion_controls c
  JOIN ppw_promotions p ON p.world_id=c.world_id AND p.promotion_id=c.promotion_id AND p.lifecycle='ACTIVE'
  JOIN ppw_memberships m ON m.world_id=c.world_id AND m.player_id=c.player_id
  WHERE c.world_id=${world} AND c.active ORDER BY p.promotion_id LIMIT 3`;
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
  execute:async(tx,revision)=>{
   const [world]=await tx.query<{year:number;week:number;open:boolean;recovery:boolean;authorized:boolean}>(`
    SELECT w.year,w.week,w.phase='OPEN' AND w.next_lock_at>clock_timestamp() AS open,
     (w.phase='RESOLVING' AND ${beforeWeekClearanceSql("w.world_id","w.year","w.week")}) AS recovery,
     EXISTS(
     SELECT FROM ppw_promotion_controls c JOIN ppw_memberships m
      ON m.world_id=c.world_id AND m.player_id=c.player_id AND m.status='ACTIVE'
     JOIN ppw_promotions p ON p.world_id=c.world_id AND p.promotion_id=c.promotion_id
      AND p.lifecycle='ACTIVE'
     WHERE c.world_id=w.world_id AND c.promotion_id=$2 AND c.player_id=$3 AND c.active
    ) AS authorized FROM ppw_worlds w WHERE w.world_id=$1`,[worldId,promotionId,playerId]);
   if(!world?.authorized)throw Error("Only your active promotion can approve a dark week");
   const {year,week,recovery}=world;
   if(!world.open&&!recovery)throw Error("Dark week approval has closed for this week");
   const managers=await tx.query<SharedWeekReadiness>(
    sharedWeekReadinessSql("$1","$2","$3","$4","$5::boolean"),[worldId,year,week,playerId,recovery]);
   const target=managers.find(p=>p.promotionId===targetPromotionId);
   if(managers.length!==2||!target)throw Error("Dark weeks require two human-managed promotions");
   const report=recovery?await inspectWeekConflicts(tx,worldId):null;
   if(approve){
    if(report){
     if(!report.blockers.some(blocker=>blocker.promotionIds.includes(target.promotionId)))
      throw Error("Dark week recovery requires a current booking blocker");
    }else if(target.ready||target.submitted)throw Error("A confirmed show must be kept");
    await tx.query(`
     INSERT INTO ppw_shared_dark_week_consents(world_id,year,week,promotion_id,player_id,recover_after_lock)
     VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(world_id,year,week,promotion_id,player_id)
     DO UPDATE SET recover_after_lock=EXCLUDED.recover_after_lock`,
     [worldId,year,week,targetPromotionId,playerId,recovery]);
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
 const owners=await tx.query<SharedWeekReadiness&{player_id:string;has_draft:boolean;delegated:boolean;booker:boolean}>(`
  SELECT manager.*,c.player_id,c.ai_head_booker AND NOT EXISTS(
    SELECT FROM ppw_booking_drafts d WHERE d.world_id=$1 AND d.promotion_id=manager."promotionId"
     AND d.year=$2 AND d.week=$3 AND d.status='DRAFT' AND d.lock_ready_fingerprint IS NULL
     AND (d.skeleton_plan IS NOT NULL OR EXISTS(SELECT FROM ppw_card_slots s
      WHERE s.world_id=d.world_id AND s.draft_id=d.draft_id))) AS booker,
   EXISTS(SELECT FROM ppw_booking_drafts d WHERE d.world_id=$1
    AND d.promotion_id=manager."promotionId" AND d.year=$2 AND d.week=$3
    AND d.status IN ('DRAFT','SUBMITTED')) AS has_draft,
   EXISTS(SELECT FROM ppw_staff_continuity_settings s
    WHERE s.world_id=$1 AND s.promotion_id=manager."promotionId"
     AND s.owner_player_id=c.player_id AND s.allow_unfinished_fallback) AS delegated
  FROM (${sharedWeekReadinessSql("$1","$2","$3","NULL::text")}) manager
  JOIN ppw_promotion_controls c ON c.world_id=$1 AND c.promotion_id=manager."promotionId" AND c.active`,
  [worldId,year,week]);
 if(!owners.length||!owners.some(owner=>owner.available))
  throw Error("The World needs an active human controller to advance");
 const shared=owners.length===2&&owners[0]!.player_id!==owners[1]!.player_id;
 const dark=owners.filter(owner=>!owner.ready&&!owner.submitted&&(
  shared?owner.approvals===2:owners.length===1&&owner.available&&!owner.has_draft&&!owner.booker));
 if(owners.some(owner=>!owner.ready&&!dark.includes(owner)&&
  !(owner.available&&(owner.booker||owner.delegated&&!owner.has_draft)))){
  throw Error("A manager has an unfinished current-week show. Review the card, staff cover or dark week approvals before advancing.");
 }
 if(!dark.length)return;
 return markDarkWeeks(tx,worldId,year,week,dark,shared?"SHARED_DARK_WEEK":"SOLO_PLAYTEST_DARK_WEEK");
}

/** Explicit operator retry with two approvals after a genuine blocker.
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
   const owners=await tx.query<SharedWeekReadiness&{player_id:string}>(`
    SELECT manager.*,c.player_id
    FROM (${sharedWeekReadinessSql("$1","$2","$3","NULL::text","true")}) manager
    JOIN ppw_promotion_controls c ON c.world_id=$1 AND c.promotion_id=manager."promotionId" AND c.active
   `,[worldId,year,week]);
   if(owners.length!==2||!owners.every(owner=>owner.available)||owners[0]!.player_id===owners[1]!.player_id)
    throw Error("Both current managers must approve a dark week");
   const dark=owners.filter(owner=>owner.approvals===2&&
    report.blockers.some(blocker=>blocker.promotionIds.includes(owner.promotionId)));
   if(!dark.length)throw Error("Confirm a dark week for a promotion with a recorded booking blocker");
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
