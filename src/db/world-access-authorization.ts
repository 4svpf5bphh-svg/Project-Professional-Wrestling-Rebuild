import {withSqlClient} from "./postgres.js";
import type {TransactionPool} from "./transaction.js";
import type {SqlRows} from "./world-operations.js";

export type AccessAccount={worldId:string;playerId:string};
export type AccessSession=AccessAccount&{generation:number;configured:boolean;sessionId?:string};
export type AccessState={
 valid:boolean;managed:boolean;owner_id:string|null;
 promotion_id:string|null;tenure_id:string|null;
};

export class AccessChanged extends Error {
 constructor(){super("World access changed. Sign in again.");}
}

export const unsuspendedSql=(world:string,player:string)=>`NOT EXISTS (
 SELECT FROM ppw_account_suspensions s WHERE s.world_id=${world}
 AND s.player_id=${player} AND s.transfer_pending
)`;

export const unreservedPromotionSql=(world:string,promotion:string)=>`NOT EXISTS (
 SELECT FROM ppw_account_suspensions s WHERE s.world_id=${world}
 AND s.reserved_promotion_id=${promotion} AND s.transfer_pending
)`;

/** Acquired after any business locks, immediately before a write commits.
 * Suspension needs only this lock, never the World or booking locks. */
export async function lockAccessAccount(tx:SqlRows,account:AccessAccount){
 await tx.query(`SELECT pg_advisory_xact_lock(hashtextextended(
  'ppw-world-access:'||jsonb_build_array($1::text,$2::text)::text,0))`,
  [account.worldId,account.playerId]);
}

export const accessParameters=(session:AccessSession)=>[
 session.worldId,session.playerId,session.generation,session.configured,session.sessionId??null
] as const;

export async function readAccessState(tx:SqlRows,session:AccessSession,lock=false){
 const [state]=await tx.query<AccessState>(`
  SELECT valid,managed,owner_id,promotion_id,tenure_id::text
  FROM ppw_host_access($1,$2,$3,$4,$5,$6)`,[...accessParameters(session),lock]);
 return state??null;
}

export async function retireHostSession(pool:TransactionPool,actor:AccessSession,expiresAt:number){
 const {withWorldTransaction}=await import("./transaction.js");
 await withWorldTransaction(pool,async tx=>{
  await lockAccessAccount(tx,actor);
  await tx.query(`WITH retired AS (
    INSERT INTO ppw_retired_sessions(world_id,player_id,session_id,expires_at)
    VALUES($1,$2,$3,to_timestamp($4::double precision/1000)) ON CONFLICT DO NOTHING
   )
   DELETE FROM ppw_retired_sessions WHERE (world_id,player_id,session_id) IN (
    SELECT world_id,player_id,session_id FROM ppw_retired_sessions
    WHERE expires_at<=clock_timestamp() ORDER BY expires_at LIMIT 32
   )`,[actor.worldId,actor.playerId,actor.sessionId,expiresAt]);
 });
}

export async function requireCurrentAccess(tx:SqlRows,session:AccessSession,lock=false){
 const state=await readAccessState(tx,session,lock);
 if(!state?.valid)throw new AccessChanged();
 return state;
}

export function signedAccessPool(pool:TransactionPool,session:AccessSession,initial:AccessState|null,
 ownerId?:string|null):TransactionPool {
 return {
  connect:()=>pool.connect(),
  authorization:{
   session,initial,ownerId,
   async beforeCommit(tx){
    const latest=await requireCurrentAccess(tx,session,true);
    if(ownerId!==undefined&&latest.managed&&latest.owner_id!==ownerId)throw new AccessChanged();
   },
  },
 };
}

/** External effects recheck immediately before starting. The provider request
 * may already be in flight when access is subsequently suspended. */
export async function requireSignedEffect(pool:TransactionPool){
 const auth=pool.authorization;
 if(!auth)return;
 const latest=await withSqlClient(pool,tx=>requireCurrentAccess(tx,auth.session));
 if(auth.initial&&latest.tenure_id!==auth.initial.tenure_id)throw new AccessChanged();
}

/** The selected projections only execute bounded SELECTs. Materialize the
 * projection before rechecking the session, then release its rows together
 * with the result of that check. Empty projections still verify the account. */
export function signedReadPool(pool:TransactionPool,session:AccessSession,ownerId:string|null,
 observe?:(state:{managed:boolean;tenure:string|null})=>void):TransactionPool {
 let tenure:string|null|undefined;
 return {
  async connect(){
   const db=await pool.connect();
   return {
    release:()=>db.release(),
    async query<T extends Record<string,unknown>>(sql:string,params:readonly unknown[]){
     if(!/^(SELECT|WITH)\b/i.test(sql.trim()))throw new AccessChanged();
     const slot=(n:number)=>"$"+(params.length+n);
     const rows=await db.query<T&{ppw_host_valid:boolean;ppw_host_row:boolean|null;ppw_host_managed:boolean;ppw_host_tenure:string|null}>(`
      WITH payload AS MATERIALIZED (
       SELECT source.*,true AS ppw_host_row FROM (${sql}) source
      ), access AS MATERIALIZED (
       SELECT coalesce(v.valid AND (NOT v.managed OR v.owner_id=${slot(6)}::text),false) AS ppw_host_valid,
        coalesce(v.managed,false) AS ppw_host_managed,v.tenure_id::text AS ppw_host_tenure
       FROM (SELECT count(*) AS rows FROM payload) loaded
       LEFT JOIN LATERAL ppw_host_access(${slot(1)},${slot(2)},${slot(3)},${slot(4)},
        CASE WHEN loaded.rows>=0 THEN ${slot(5)}::text END) v ON true
      )
      SELECT payload.*,access.* FROM access LEFT JOIN payload ON access.ppw_host_valid`,
      [...params,...accessParameters(session),ownerId]);
     const checked=rows[0];
     if(!checked?.ppw_host_valid||(tenure!==undefined&&tenure!==checked.ppw_host_tenure))
      throw new AccessChanged();
     tenure=checked.ppw_host_tenure;
     observe?.({managed:checked.ppw_host_managed,tenure});
     return rows.filter(row=>row.ppw_host_row).map(({
      ppw_host_valid,ppw_host_row,ppw_host_managed,ppw_host_tenure,...row
     })=>row as unknown as T);
    },
   };
  },
 };
}
