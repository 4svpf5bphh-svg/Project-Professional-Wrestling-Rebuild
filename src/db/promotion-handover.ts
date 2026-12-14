import {withWorldTransaction,type TransactionPool} from "./transaction.js";
import {beforeWeekClearanceSql} from "./shared-dark-week.js";
import {AdmissionError,invalidateMembershipVotes} from "./world-admission.js";
import {jointFinalConsentSql} from "./human-promotion-partners.js";
import type {SqlRows} from "./world-operations.js";

const removableDraft=`d.world_id=$1 AND d.promotion_id=$2
 AND (d.status='CANCELLED' OR (d.status='DRAFT' AND d.lock_ready_fingerprint IS NULL))
 AND NOT EXISTS (SELECT FROM ppw_show_resolutions r WHERE (r.world_id,r.show_id)=(d.world_id,d.draft_id))
 AND NOT EXISTS (SELECT FROM ppw_completed_shows c WHERE (c.world_id,c.show_id)=(d.world_id,d.draft_id))`;

export async function hasHandoverObligations(tx:SqlRows,worldId:string,promotionId:string,year:number,week:number){
 const [row]=await tx.query<{protected:boolean}>(`
  SELECT EXISTS(SELECT FROM ppw_booking_drafts
   WHERE world_id=$1 AND promotion_id=$2 AND (year,week)>=($3,$4)
    AND (status='SUBMITTED' OR (status='DRAFT' AND lock_ready_fingerprint IS NOT NULL)))
   OR EXISTS(SELECT FROM ppw_talent_pacts
    WHERE world_id=$1 AND $2 IN (promotion_a,promotion_b) AND status IN ('AGREED','ACTIVE'))
   OR EXISTS(SELECT FROM ppw_shared_supershows j
    WHERE world_id=$1 AND $2 IN (promotion_a,promotion_b) AND (year,week)>=($3,$4)
     AND (status='SUBMITTED' OR (status='NEGOTIATING' AND ${jointFinalConsentSql("j")}))) AS protected`,[worldId,promotionId,year,week]);
 return row?.protected===true;
}

/** The caller holds the World lock and has verified the handover boundary. */
export async function clearPrivatePromotionWorkspace(tx:SqlRows,worldId:string,promotionId:string,playerId:string,year:number,week:number){
 const scope=[worldId,promotionId];
 await tx.query(`DELETE FROM ppw_programme_match_activities a USING ppw_booking_drafts d
  WHERE (a.world_id,a.draft_id)=(d.world_id,d.draft_id) AND ${removableDraft}`,scope);
 await tx.query(`DELETE FROM ppw_booking_drafts d WHERE ${removableDraft}`,scope);
 await tx.query("SELECT ppw_clear_handover_workspace($1,$2,$3,$4)",[...scope,playerId,(year-1)*52+week-1]);
 await tx.query(`UPDATE ppw_talent_pacts SET status='INVALID'
  WHERE world_id=$1 AND $2 IN (promotion_a,promotion_b) AND status='PROPOSED'`,scope);
 await tx.query(`UPDATE ppw_shared_supershows j SET status='CANCELLED',cancellation_reason='CONSENT_WITHDRAWN'
  WHERE world_id=$1 AND $2 IN (promotion_a,promotion_b) AND status='NEGOTIATING' AND NOT ${jointFinalConsentSql("j")}`,scope);
}

export async function clearPromotionTenure(tx:SqlRows,worldId:string,promotionId:string,playerId:string,year:number,week:number){
 await clearPrivatePromotionWorkspace(tx,worldId,promotionId,playerId,year,week);
 const scope=[worldId,promotionId];
 const released=await tx.query(`UPDATE ppw_promotion_controls SET active=false,
  ai_head_booker=false,ai_head_booker_programmes=false
  WHERE world_id=$1 AND promotion_id=$2 AND player_id=$3 AND active RETURNING promotion_id`,
  [...scope,playerId]);
 if(released.length!==1)throw new AdmissionError("The reserved promotion control changed. Review the handover.");
 await tx.query("UPDATE ppw_promotions SET management_mode='AI' WHERE world_id=$1 AND promotion_id=$2",scope);
 await invalidateMembershipVotes(tx,worldId,year,week);
}

/** Run after suspension commits, or when the existing publication opens a new
 * booking week. The World row is never waited on by a suspension request. */
export async function finalizePendingHandovers(tx:SqlRows,worldId:string,incrementRevision=true){
 const [clock]=await tx.query<{year:number;week:number}>(`
  SELECT w.year,w.week FROM ppw_worlds w WHERE w.world_id=$1
   AND w.phase='OPEN' AND w.next_lock_at>clock_timestamp()
   AND ${beforeWeekClearanceSql("w.world_id","w.year","w.week")}
  FOR UPDATE SKIP LOCKED`,[worldId]);
 if(!clock)return 0;
 const pending=await tx.query<{player_id:string;reserved_promotion_id:string|null}>(`
  SELECT player_id,reserved_promotion_id FROM ppw_account_suspensions
  WHERE world_id=$1 AND transfer_pending ORDER BY player_id LIMIT 64`,[worldId]);
 let transferred=0;
 for(const account of pending){
  const promotion=account.reserved_promotion_id;
  if(promotion&&await hasHandoverObligations(tx,worldId,promotion,clock.year,clock.week))continue;
  if(promotion)await clearPromotionTenure(tx,worldId,promotion,account.player_id,clock.year,clock.week);
  await tx.query("UPDATE ppw_memberships SET status='INACTIVE' WHERE world_id=$1 AND player_id=$2",
   [worldId,account.player_id]);
  await tx.query(`INSERT INTO ppw_world_access(world_id,player_id,label,status,generation)
   SELECT world_id,player_id,
    coalesce((SELECT left(display_name,48) FROM ppw_player_profiles WHERE player_id=$2),'Former manager'),
    'REVOKED',suspended_generation+1
   FROM ppw_account_suspensions WHERE world_id=$1 AND player_id=$2
   ON CONFLICT(world_id,player_id) DO NOTHING`,[worldId,account.player_id]);
  await tx.query(`UPDATE ppw_account_suspensions SET transfer_pending=false
   WHERE world_id=$1 AND player_id=$2`,[worldId,account.player_id]);
  transferred++;
 }
 if(transferred&&incrementRevision)await tx.query("UPDATE ppw_worlds SET revision=revision+1 WHERE world_id=$1",[worldId]);
 return transferred;
}

export async function finalizeAtPublishedBoundary(tx:SqlRows,worldId:string,incrementRevision=true){
 await tx.query("SAVEPOINT pending_handover",[]);
 try{await finalizePendingHandovers(tx,worldId,incrementRevision);}
 catch{
  await tx.query("ROLLBACK TO SAVEPOINT pending_handover",[]);
  console.warn("PPW suspended account handover is pending");
 }
 await tx.query("RELEASE SAVEPOINT pending_handover",[]);
}

export const tryPendingHandovers=(pool:TransactionPool,worldId:string)=>
 withWorldTransaction(pool,tx=>finalizePendingHandovers(tx,worldId));
