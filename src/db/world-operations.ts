import {activeManagerCountSql,assertSafeAdmission,AdmissionError,invalidateMembershipVotes,worldCapacitySql} from "./world-admission.js";

/** Minimal persistence surface: no aggregate loading and no hidden reads. */
export interface SqlRows {
  query<T extends Record<string, unknown>>(sql: string, params: readonly unknown[]): Promise<readonly T[]>;
}
export interface WorldInput { id: string; name: string; seed: number; rulesetVersion: string }
export interface PromotionInput { id: string; name: string; tier: string }
export interface ClaimOutcome { claimed: boolean; reason?: "PLAYER_HAS_PROMOTION" | "PROMOTION_TAKEN" | "NOT_MEMBER" | "WORLD_FULL" | "HANDOVER_PENDING" }

export async function createWorld(sql: SqlRows, world: WorldInput): Promise<void> {
  if (!world.id || !world.name || !Number.isSafeInteger(world.seed)) throw new Error("invalid World");
  await sql.query("INSERT INTO ppw_worlds(world_id,name,seed,ruleset_version) VALUES ($1,$2,$3,$4)", [world.id,world.name,world.seed,world.rulesetVersion]);
}

export async function addPromotion(sql: SqlRows, worldId: string, promotion: PromotionInput): Promise<void> {
  await sql.query(
    "INSERT INTO ppw_promotions(world_id,promotion_id,name,tier,staff_grace_until_week_index) SELECT $1,$2,$3,$4,CASE WHEN $4 IN ('RISING','NATIONAL','GLOBAL') THEN GREATEST(0,(year-1)*52+week+3) ELSE NULL END FROM ppw_worlds WHERE world_id=$1",
    [worldId,promotion.id,promotion.name,promotion.tier],
  );
}

/** Caller must wrap this entire function in a DB transaction. The World row
 * lock serializes claims and protects uniqueness across simultaneous players. */
export async function claimPromotion(
  sql: SqlRows, worldId: string, playerId: string, promotionId: string,
): Promise<ClaimOutcome> {
  const {year,week,preparation_week}=await assertSafeAdmission(sql,worldId,true);
  const membership = await sql.query<{ player_id: string }>(
    "SELECT player_id FROM ppw_memberships WHERE world_id=$1 AND player_id=$2 AND status='ACTIVE'",
    [worldId,playerId],
  );
  if (!membership.length) return { claimed: false, reason: "NOT_MEMBER" };
  const existing = await sql.query<{ player_id: string; promotion_id: string }>(
    "SELECT player_id,promotion_id FROM ppw_promotion_controls WHERE world_id=$1 AND active=true AND (player_id=$2 OR promotion_id=$3)",
    [worldId,playerId,promotionId],
  );
  if (existing.some(row => row.player_id === playerId)) return { claimed:false, reason:"PLAYER_HAS_PROMOTION" };
  if (existing.length) return { claimed:false, reason:"PROMOTION_TAKEN" };
  const [eligibility]=await sql.query<{mode:string;full:boolean;unsafe:boolean}>(`
    SELECT p.management_mode AS mode,${activeManagerCountSql("$1")}>=${worldCapacitySql("$1")} AS full,
     EXISTS(SELECT FROM ppw_booking_drafts d WHERE d.world_id=p.world_id AND d.promotion_id=p.promotion_id
      AND (d.year,d.week)>=($3,$4) AND (d.status='SUBMITTED' OR
      (d.status='DRAFT' AND (d.lock_ready_fingerprint IS NOT NULL OR d.booking_origin<>'AI')))) AS unsafe
    FROM ppw_promotions p WHERE p.world_id=$1 AND p.promotion_id=$2
     AND p.takeover_eligibility='STANDARD' AND p.lifecycle='ACTIVE'`,
    [worldId,promotionId,year,week]);
  if(!eligibility)throw new AdmissionError("Promotion not found or unavailable for takeover.");
  if(eligibility.full)return {claimed:false,reason:"WORLD_FULL"};
  // A first-time independent can have a seeded blank draft. A running AI
  // company with a private or confirmed card switches after that card settles.
  if(eligibility.mode==="AI"&&eligibility.unsafe)return {claimed:false,reason:"HANDOVER_PENDING"};
  await sql.query(`INSERT INTO ppw_promotion_controls(world_id,player_id,promotion_id)
    VALUES ($1,$2,$3) ON CONFLICT (world_id,player_id,promotion_id) DO UPDATE
    SET active=true,tenure_id=gen_random_uuid(),ai_head_booker=false,ai_head_booker_programmes=false`,[worldId,playerId,promotionId]);
  if(preparation_week){
    const assigned=await sql.query(`UPDATE ppw_founding_promotions f
      SET player_id=c.player_id,tenure_id=c.tenure_id FROM ppw_promotion_controls c
      WHERE f.world_id=$1 AND f.promotion_id=$3 AND f.player_id IS NULL
       AND c.world_id=f.world_id AND c.promotion_id=f.promotion_id AND c.player_id=$2 AND c.active
      RETURNING f.promotion_id`,[worldId,playerId,promotionId]);
    if(!assigned.length)throw new AdmissionError("Only unclaimed founding companies are available during preparation.");
  }
  await invalidateMembershipVotes(sql,worldId,year,week);
  return { claimed:true };
}
