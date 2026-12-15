import type {SqlRows} from "./world-operations.js";
import {beforeWeekClearanceSql} from "./shared-dark-week.js";

export class AdmissionError extends Error {}

export async function assertSafeAdmission(tx:SqlRows,worldId:string,lockWorld=false){
 const [gate]=await tx.query<{safe:boolean;year:number;week:number;preparation_week:number|null}>(`
  SELECT w.year,w.week,w.preparation_week,(w.phase='OPEN' AND w.next_lock_at>clock_timestamp()
   AND ${beforeWeekClearanceSql("w.world_id","w.year","w.week")}) AS safe
  FROM ppw_worlds w WHERE w.world_id=$1${lockWorld?" FOR UPDATE":""}`,[worldId]);
 if(!gate)throw new AdmissionError("The World is unavailable.");
 if(!gate.safe)throw new AdmissionError("Membership changes are available during open booking, before World Lock.");
 return gate;
}

export const activeManagerCountSql=(world:string)=>`(
 SELECT count(*)::integer FROM ppw_promotion_controls c
 JOIN ppw_memberships m USING(world_id,player_id)
 JOIN ppw_promotions p USING(world_id,promotion_id)
 WHERE c.world_id=${world} AND c.active AND m.status='ACTIVE' AND p.lifecycle='ACTIVE'
)`;

export const worldCapacitySql=(world:string)=>`coalesce((
 SELECT capacity FROM ppw_world_admission_policy WHERE world_id=${world}
),2)`;

export async function invalidateMembershipVotes(tx:SqlRows,worldId:string,year:number,week:number){
 await tx.query(`DELETE FROM ppw_shared_dark_week_consents
  WHERE world_id=$1 AND year=$2 AND week=$3`,[worldId,year,week]);
}
