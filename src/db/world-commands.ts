import type { SqlRows } from "./world-operations.js";
import { withWorldTransaction, type TransactionPool } from "./transaction.js";

export interface WorldCommand<T> {
  worldId: string;
  playerId: string;
  requestId: string;
  commandType: string;
  expectedRevision: number;
  requiresOpenWeek?: boolean;
  requestFingerprint?: string;
  /** Optional for commands that revalidate their whole choice under the lock
   * and can commute with unrelated commands in the same booking week. */
  rebaseInBookingWeek?: number;
  execute(tx: SqlRows, revision: number): Promise<T>;
}
export type CommandResult<T> =
  | { status: "APPLIED"; revision: number; result: T }
  | { status: "REPLAYED"; revision: number; result: T }
  | { status: "STALE"; revision: number };

// Only upcoming-draft and pending-negotiation commands can write after
// certified settlement while the outgoing week's articles are being prepared.
// Each command still verifies controller, current/future scope and revision.
const updatingDraftCommands=new Set([
 "PLAN_SHOW_WEEK","CHANGE_BOOKING_SKELETON","SAVE_CREATIVE_OUTLINE","SAVE_SHOW_CARD_MATCHES",
 "REQUEST_MATCH_CREATIVE_CONSENT",
 "MARK_PREPARED_SHOW_READY","CHOOSE_SHOW_MARKET_AND_TICKETS",
 "SUBMIT_CONTRACT_OFFER","WITHDRAW_CONTRACT_OFFER","REQUEST_ADDITIONAL_DATES",
 "CANCEL_DATE_REQUEST","PROPOSE_RENEWAL","WITHDRAW_RENEWAL","SET_CONTRACT_EXPIRY_INSTRUCTION"
]);
function assertCommand<T>(command: WorldCommand<T>): void {
  if (![command.worldId, command.playerId, command.requestId, command.commandType].every(s => s && s.length <= 200)) {
    throw new Error("Invalid command identity");
  }
  if (!Number.isSafeInteger(command.expectedRevision) || command.expectedRevision < 0) throw new Error("Invalid expected revision");
  if (command.rebaseInBookingWeek !== undefined &&
    (!command.requiresOpenWeek || !Number.isSafeInteger(command.rebaseInBookingWeek) || command.rebaseInBookingWeek < 0))
    throw new Error("Invalid command booking week");
}

/** A single World lock serializes commands. Receipt lookup comes before stale
 * revision rejection so a retried successful request can return its result.
 * The caller must supply a stable requestId for retries.
 */
export async function applyWorldCommand<T>(pool: TransactionPool, command: WorldCommand<T>): Promise<CommandResult<T>> {
  assertCommand(command);
  return withWorldTransaction(pool, async tx => {
    const worlds = await tx.query<{ revision: string | number }>(
      "SELECT revision FROM ppw_worlds WHERE world_id=$1 FOR UPDATE", [command.worldId],
    );
    if (worlds.length !== 1) throw new Error("World not found");
    const revision = Number(worlds[0]!.revision);
    if (!Number.isSafeInteger(revision)) throw new Error("Invalid World revision");
    // This is the existing second read, after the World row was locked.
    // A LEFT JOIN checks the deadline AND retry receipt in one SQL round-trip.
    // clock_timestamp() is required: now() is fixed at transaction start and
    // could incorrectly accept a command queued behind a lock at the cutoff.
    const receipts = await tx.query<{
      booking_open:boolean; booking_week?:number; player_id:string|null; command_type:string|null;
      committed_revision:string|number|null; result:T|null; request_fingerprint?:string|null;
    }>(
      `SELECT (w.phase${updatingDraftCommands.has(command.commandType)?" IN ('OPEN','UPDATING')":"='OPEN'"} AND w.next_lock_at>clock_timestamp()) AS booking_open,
              r.player_id,r.command_type,r.committed_revision,r.result
              ${command.requestFingerprint===undefined?"":",r.request_fingerprint"}
              ${command.rebaseInBookingWeek===undefined?"":",(w.year-1)*52+w.week-1 AS booking_week"}
         FROM ppw_worlds w LEFT JOIN ppw_command_receipts r
           ON r.world_id=w.world_id AND r.request_id=$2
        WHERE w.world_id=$1`,
      [command.worldId,command.requestId],
    );
    if (receipts.length!==1) throw new Error("World receipt lookup failed");
    const prior=receipts[0]!;
    if (prior.player_id!==null) {
      if (prior.player_id!==command.playerId || prior.command_type!==command.commandType) throw new Error("Request ID collision");
      if(prior.request_fingerprint!=null&&prior.request_fingerprint!==command.requestFingerprint)
        throw new Error("Request ID collision");
      return {status:"REPLAYED",revision:Number(prior.committed_revision),result:prior.result as T};
    }
    // Replays are safe after lock: only NEW writes are blocked.
    if (command.requiresOpenWeek && prior.booking_open!==true) throw new Error("World booking deadline passed");
    const sameBookingWeek=command.rebaseInBookingWeek!==undefined&&prior.booking_week===command.rebaseInBookingWeek;
    if (command.rebaseInBookingWeek!==undefined&&!sameBookingWeek||
      revision!==command.expectedRevision&&(!sameBookingWeek||revision<command.expectedRevision))
      return { status: "STALE", revision };
    const result = await command.execute(tx, revision);
    const next = revision + 1;
    if (!Number.isSafeInteger(next)) throw new Error("World revision overflow");
    await tx.query("UPDATE ppw_worlds SET revision=$2 WHERE world_id=$1", [command.worldId,next]);
    const receipt=[command.worldId,command.requestId,command.playerId,command.commandType,JSON.stringify(result),next];
    if(command.requestFingerprint!==undefined){
      await tx.query(
        "INSERT INTO ppw_command_receipts(world_id,request_id,player_id,command_type,result,committed_revision,request_fingerprint) VALUES ($1,$2,$3,$4,$5::jsonb,$6,$7)",
        [...receipt,command.requestFingerprint]);
    }else{
      await tx.query(
        "INSERT INTO ppw_command_receipts(world_id,request_id,player_id,command_type,result,committed_revision) VALUES ($1,$2,$3,$4,$5::jsonb,$6)",
        receipt);
    }
    return { status: "APPLIED", revision: next, result };
  });
}
