import {createHash} from "node:crypto";
import {AccessChanged,accessParameters} from "./world-access-authorization.js";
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
// Preparation shares the Week 1 calendar, never its competition or weekly rewards.
const preparationCommands=new Set(["JOIN_WORLD","CLAIM_PROMOTION","ISSUE_WORLD_INVITATION",
 "SET_INVITED_CAPACITY","SIGN_COMMERCIAL_DEAL","HIRE_WORLD_STAFF","CALL_IN_FAVOUR","ADVANCE_PREPARATION",
 "CREATE_CHAMPIONSHIP","SET_CHAMPIONSHIP_HERITAGE","UPSERT_SHOW_SERIES","ARCHIVE_SHOW_SERIES",
 "SET_PROMOTION_HOUSE_STYLE","SET_PROMOTION_ARENA_STYLE","SET_PRIVATE_PORTRAIT","SET_SPENDING_PLAN","SET_BOARD_MANDATE","SUBMIT_PRESS_PLAY",
 "SUBMIT_CONTRACT_OFFER","WITHDRAW_CONTRACT_OFFER"]);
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
export function canonicalCommandFingerprint(value:unknown){
 const order=(part:unknown):unknown=>{
  if(Array.isArray(part))return part.map(order);
  if(part===null||typeof part!=="object")return part;
  return Object.fromEntries(Object.entries(part).sort(([a],[b])=>a.localeCompare(b))
   .map(([key,entry])=>[key,order(entry)]));
 };
 return createHash("sha256").update(JSON.stringify(order(value))).digest("hex");
}

export async function applyWorldCommand<T>(pool: TransactionPool, command: WorldCommand<T>): Promise<CommandResult<T>> {
  assertCommand(command);
  const authorization=pool.authorization;
  const fingerprint=command.requestFingerprint??authorization?.payloadFingerprint;
  if(authorization&&(authorization.session.worldId!==command.worldId||
   (command.playerId!=="system"&&authorization.session.playerId!==command.playerId)))throw new AccessChanged();
  // The receipt insertion performs the last access check and takes the
  // account lock immediately before commit. The World lock still owns the
  // entire business decision. A failed fence rolls back every business write.
  const connectionPool=authorization?{connect:()=>pool.connect()}:pool;
  return withWorldTransaction(connectionPool, async tx => {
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
      preparation_week?:number|null; booking_open:boolean; booking_week?:number; player_id:string|null; command_type:string|null;
      committed_revision:string|number|null; result:T|null; request_fingerprint?:string|null;
      actor_generation?:number|null;actor_tenure?:string|null;
      authorized?:boolean|null;current_tenure?:string|null;
    }>(
      `SELECT (w.phase${updatingDraftCommands.has(command.commandType)?" IN ('OPEN','UPDATING')":"='OPEN'"} AND w.next_lock_at>clock_timestamp()) AS booking_open,w.preparation_week,
              r.player_id,r.command_type,r.committed_revision,r.result
              ${fingerprint===undefined?"":",r.request_fingerprint"}
              ${authorization?`,r.actor_generation,r.actor_tenure::text,
               access.valid AND (NOT access.managed OR access.owner_id=$8) AS authorized,
               access.tenure_id::text AS current_tenure`:""}
              ${command.rebaseInBookingWeek===undefined?"":",(w.year-1)*52+w.week-1 AS booking_week"}
         FROM ppw_worlds w LEFT JOIN ppw_command_receipts r
           ON r.world_id=w.world_id AND r.request_id=$2
         ${authorization?"LEFT JOIN LATERAL ppw_host_access($3,$4,$5,$6,$7) access ON true":""}
        WHERE w.world_id=$1`,
      [command.worldId,command.requestId,...(authorization?[...accessParameters(authorization.session),authorization.ownerId??null]:[])],
    );
    if (receipts.length!==1) throw new Error("World receipt lookup failed");
    const prior=receipts[0]!;
    if(authorization&&(!prior.authorized||(authorization.initial&&prior.current_tenure!==authorization.initial.tenure_id)))
      throw new AccessChanged();
    if (prior.player_id!==null) {
      if (prior.player_id!==command.playerId || prior.command_type!==command.commandType) throw new Error("Request ID collision");
      if(prior.request_fingerprint!=null&&prior.request_fingerprint!==fingerprint)
        throw new Error("Request ID collision");
      if(authorization&&command.playerId!=="system"&&(prior.actor_generation!==authorization.session.generation||
       prior.actor_tenure!==prior.current_tenure||(fingerprint!==undefined&&prior.request_fingerprint===null)))
        throw new Error("This receipt belongs to a different session or promotion tenure");
      await authorization?.beforeCommit(tx);
      return {status:"REPLAYED",revision:Number(prior.committed_revision),result:prior.result as T};
    }
    if(prior.preparation_week&&!preparationCommands.has(command.commandType))
      throw Error("Competitive play opens when preparation closes.");
    // Replays are safe after lock: only NEW writes are blocked.
    if (command.requiresOpenWeek && prior.booking_open!==true) throw new Error("World booking deadline passed");
    const sameBookingWeek=command.rebaseInBookingWeek!==undefined&&prior.booking_week===command.rebaseInBookingWeek;
    if (command.rebaseInBookingWeek!==undefined&&!sameBookingWeek||
      revision!==command.expectedRevision&&(!sameBookingWeek||revision<command.expectedRevision)){
      await authorization?.beforeCommit(tx);
      return { status: "STALE", revision };
    }
    const result = await command.execute(tx, revision);
    const next = revision + 1;
    if (!Number.isSafeInteger(next)) throw new Error("World revision overflow");
    await tx.query("UPDATE ppw_worlds SET revision=$2 WHERE world_id=$1", [command.worldId,next]);
    const receipt=[command.worldId,command.requestId,command.playerId,command.commandType,JSON.stringify(result),next];
    if(authorization){
      const {session,ownerId}=authorization;
      const inserted=await tx.query(`INSERT INTO ppw_command_receipts
       (world_id,request_id,player_id,command_type,result,committed_revision,request_fingerprint,actor_generation,actor_tenure)
       SELECT $1,$2,$3,$4,$5::jsonb,$6,$7,
        CASE WHEN $3='system' THEN NULL ELSE $8::integer END,
        CASE WHEN $3='system' THEN NULL ELSE access.tenure_id END
       FROM ppw_host_access($1,$9,$8,$10,$11,true) access
       WHERE access.valid AND (NOT access.managed OR access.owner_id=$12)
       RETURNING request_id`,[...receipt,fingerprint??null,session.generation,session.playerId,session.configured,session.sessionId??null,ownerId??null]);
      if(!inserted.length)throw new AccessChanged();
    }else if(fingerprint!==undefined){
      await tx.query(
        "INSERT INTO ppw_command_receipts(world_id,request_id,player_id,command_type,result,committed_revision,request_fingerprint) VALUES ($1,$2,$3,$4,$5::jsonb,$6,$7)",
        [...receipt,fingerprint]);
    }else{
      await tx.query(
        "INSERT INTO ppw_command_receipts(world_id,request_id,player_id,command_type,result,committed_revision) VALUES ($1,$2,$3,$4,$5::jsonb,$6)",
        receipt);
    }
    return { status: "APPLIED", revision: next, result };
  });
}
