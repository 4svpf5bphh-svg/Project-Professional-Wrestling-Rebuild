import {beforeWeekClearanceSql,recoverSharedDarkWeek,RecoveryConsentChanged,sharedWeekReadinessSql} from "./shared-dark-week.js";
import type {TransactionPool} from "./transaction.js";
import {withWorldTransaction} from "./transaction.js";
import {lockWorldWeek} from "./world-lock.js";
import {driveWorldResolution} from "./world-resolution-pipeline.js";

/** Explicit, resumable single-week preview test control. Never run from
 * ordinary World reads, a timer, a cron, or an unauthenticated client.
 */
export async function advancePlaytestWeek(pool:TransactionPool,worldId:string,
 expectedYear:number,expectedWeek:number,deferEditorial=false){
 if(!worldId||!Number.isSafeInteger(expectedYear)||expectedYear<1||
  !Number.isSafeInteger(expectedWeek)||expectedWeek<1||expectedWeek>52)
  throw new Error("Invalid preview week request");
 const gate=await withWorldTransaction(pool,async tx=>{
  const rows=await tx.query<{year:number;week:number;phase:string;revision:number|string;has_recovery:boolean}>(`
   SELECT year,week,phase,revision,(phase='RESOLVING' AND
    ${beforeWeekClearanceSql("w.world_id","w.year","w.week")} AND EXISTS(
    WITH managers AS MATERIALIZED (
     ${sharedWeekReadinessSql("w.world_id","w.year","w.week","NULL::text","true")}
    )
    SELECT FROM managers target WHERE NOT target.confirmed
     AND (NOT target.submitted OR (SELECT count(*) FROM managers)=2)
     AND (SELECT count(*) FROM managers) BETWEEN 2 AND 5
     AND NOT EXISTS (SELECT FROM managers WHERE NOT available)
     AND target.approvals=(SELECT count(*) FROM managers)
     AND NOT EXISTS(
      SELECT FROM ppw_playtest_dark_weeks off WHERE off.world_id=w.world_id
       AND off.year=w.year AND off.week=w.week AND off.promotion_id=target."promotionId"
     )
   )) AS has_recovery FROM ppw_worlds w WHERE world_id=$1 FOR UPDATE`,
   [worldId]);
  const w=rows[0];
  if(!w||rows.length!==1||w.year!==expectedYear||w.week!==expectedWeek||
    !["OPEN","LOCKED","RESOLVING"].includes(w.phase))
   throw new Error("The World has already progressed. Refresh Home before continuing.");
  // The existing single authoritative World Lock owns the transition.
  return {phase:w.phase,revision:Number(w.revision),hasRecovery:w.has_recovery};
 });
 const resolutionId="manual-preview:"+worldId+":"+expectedYear+":"+expectedWeek;
 if(gate.phase==="OPEN"){
  const lock=await lockWorldWeek(pool,{worldId,
   requestId:resolutionId+":lock",expectedRevision:gate.revision,manualPreview:true,checkPlayerReadiness:true});
  if(lock.status==="STALE")throw new Error("Another manager changed the World. Refresh and review.");
 }
 if(gate.hasRecovery){
  try{
   const recovery=await recoverSharedDarkWeek(pool,{worldId,year:expectedYear,week:expectedWeek,
    requestId:resolutionId+":shared-dark:"+gate.revision,expectedRevision:gate.revision});
   if(recovery.status==="STALE")throw Error("Shared World approvals changed. Refresh and compare the current week.");
  }catch(error){
   // A changed dispute can make the saved votes irrelevant. Recheck the
   // canonical plan, which either reports the current blocker or continues.
   if(!(error instanceof RecoveryConsentChanged))throw error;
  }
 }
 const result=await driveWorldResolution(pool,{worldId,resolutionId,maxStages:6,manualRecovery:true,deferEditorial});
 return {status:result.status,steps:result.steps,blockers:result.blockers,
  year:expectedYear,week:expectedWeek};
}

/** A deliberate, operator-only rescue of an expired but still OPEN test week.
 * The extension applies equally to all promotions and never simulates a card.
 * It also turns the daily lock off, which would otherwise keep a five-year deadline.
 */
export async function extendPlaytestBooking(pool:TransactionPool,worldId:string,
 expectedYear:number,expectedWeek:number):Promise<{status:"OPEN";year:number;week:number}>{
 if(!worldId||!Number.isSafeInteger(expectedYear)||expectedYear<1||
  !Number.isSafeInteger(expectedWeek)||expectedWeek<1||expectedWeek>52)
  throw new Error("Invalid booking extension scope");
 return withWorldTransaction(pool,async tx=>{
  const rows=await tx.query<{year:number;week:number;phase:string;expired:boolean}>(`
   SELECT year,week,phase,next_lock_at<=clock_timestamp() AS expired
   FROM ppw_worlds WHERE world_id=$1 FOR UPDATE`,[worldId]);
  const w=rows[0];
  if(!w||w.year!==expectedYear||w.week!==expectedWeek||
   w.phase!=="OPEN")throw new Error("Booking cannot be extended");
  const saved=await tx.query<{world_id:string}>(`
   UPDATE ppw_worlds
   SET next_lock_at=GREATEST(next_lock_at,clock_timestamp()+interval '5 years'),revision=revision+1,
    daily_lock=false,booking_opens_at=NULL
   WHERE world_id=$1 AND year=$2 AND week=$3 AND phase='OPEN'
   RETURNING world_id`,[worldId,expectedYear,expectedWeek]);
  if(saved.length!==1)throw new Error("Booking extension failed");
  return {status:"OPEN",year:expectedYear,week:expectedWeek};
 });
}
