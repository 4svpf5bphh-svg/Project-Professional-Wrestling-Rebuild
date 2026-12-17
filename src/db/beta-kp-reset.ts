/** Trusted offline operator module. There is deliberately no host/API entry. */
import {createHash} from "node:crypto";
import {withWorldTransaction,type TransactionPool} from "./transaction.js";
import type {SqlRows} from "./world-operations.js";

const removalTables=[
 "ppw_kp_entitlements","ppw_kp_legend_cards","ppw_kp_promotion_styles",
 "ppw_kp_badge_styles","ppw_kp_staff_aliases","ppw_kp_results_skins",
 "ppw_kp_event_poster_styles","ppw_kp_staff_office_themes","ppw_kp_broadcast_packages","ppw_kp_series_posters",
] as const;
const evidenceTables=[
 ...removalTables,"ppw_kp_wallets","ppw_kp_receipts","ppw_kp_week_grants",
 "ppw_kp_playtest_grants","ppw_kp_created_talent","ppw_legend_reveals_seen",
] as const;
type Snapshot=Record<typeof evidenceTables[number],Record<string,unknown>[]>;
type Target={playerId:string;displayName:string;database:string;host:string;resetId:string};
type Receipt={reset_id:string;report:{before:Summary;after:Summary}};
type Apply={digest:string;backup:(data:unknown)=>Promise<void>};

function validate(target:Target){
 if(![target.playerId,target.displayName,target.database,target.host].every(v=>v&&v.length<=200)||
  !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(target.resetId))
  throw new Error("Explicit player ID, display name, database, host and reset UUID are required");
}

async function snapshot(tx:SqlRows,playerId:string){
 const [row]=await tx.query<{data:Snapshot}>(`SELECT jsonb_build_object(
  ${evidenceTables.map(table=>`'${table}',(SELECT coalesce(jsonb_agg(to_jsonb(t) ORDER BY to_jsonb(t)::text),'[]')
   FROM ${table} t WHERE t.${table==="ppw_kp_created_talent"?"creator_player_id":"player_id"}=$1)`).join(",")}
  ) AS data`,[playerId]);
 return row!.data;
}
function summarize(data:Snapshot){
 const wallet=data.ppw_kp_wallets[0];
 return {
  wallet:{balance:Number(wallet?.balance??0),earned:Number(wallet?.lifetime_earned??0),spent:Number(wallet?.lifetime_spent??0)},
  counts:Object.fromEntries(evidenceTables.map(table=>[table,data[table].length])),
  retiredReceipts:data.ppw_kp_receipts.filter(row=>row.retired_by_reset!=null).length,
 };
}
type Summary=ReturnType<typeof summarize>;
const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);

export async function betaKpReset(pool:TransactionPool,target:Target,apply?:Apply){
 validate(target);
 return withWorldTransaction(pool,async tx=>{
  if(!apply)await tx.query("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY",[]);
  await tx.query("SET LOCAL TIME ZONE 'UTC'",[]);
  await tx.query("SET LOCAL lock_timeout='5s'",[]);
  const [account]=await tx.query<{database:string;display_name:string;created_at:string}>(`
   SELECT current_database() AS database,profile.display_name,p.created_at::text
   FROM ppw_players p JOIN ppw_player_profiles profile USING(player_id)
   WHERE p.player_id=$1`,[target.playerId]);
  if(!account||account.database!==target.database||account.display_name!==target.displayName)
   throw new Error("Database or account identity does not match the confirmed target");
  let inserted=false;
  if(apply){
   // Same wallet lock as purchases, weekly claims and playtest grants.
   // Take it before reading the digest, including for zero-price actions.
   inserted=(await tx.query(`INSERT INTO ppw_kp_wallets(player_id) VALUES($1)
    ON CONFLICT DO NOTHING RETURNING player_id`,[target.playerId])).length===1;
   await tx.query("SELECT player_id FROM ppw_kp_wallets WHERE player_id=$1 FOR UPDATE",[target.playerId]);
  }
  const [receipt]=await tx.query<Receipt>("SELECT reset_id::text,report FROM ppw_kp_account_resets WHERE player_id=$1",[target.playerId]);
  if(receipt){
   if(receipt.reset_id!==target.resetId)throw new Error("This account already has a beta KP reset");
   return {status:"REPLAYED" as const,target,...receipt.report};
  }
  const before=await snapshot(tx,target.playerId);
  if(inserted)before.ppw_kp_wallets=[];
  const digest=createHash("sha256").update(JSON.stringify({target,createdAt:account.created_at,before})).digest("hex");
  const plan={target,digest,before:summarize(before)};
  if(!apply)return {status:"DRY_RUN" as const,...plan};
  if(apply.digest!==digest)throw new Error("The account changed or the dry-run confirmation does not match. Run a new dry run.");

  await apply.backup({target,digest,createdAt:account.created_at,before});

  for(const table of removalTables)
   await tx.query(`DELETE FROM ${table} WHERE player_id=$1`,[target.playerId]);
  await tx.query(`UPDATE ppw_kp_receipts SET retired_by_reset=$2
   WHERE player_id=$1 AND retired_by_reset IS NULL`,[target.playerId,target.resetId]);
  await tx.query(`UPDATE ppw_kp_wallets SET balance=0,lifetime_earned=0,lifetime_spent=0
   WHERE player_id=$1`,[target.playerId]);

  const after=await snapshot(tx,target.playerId);
  const summary=summarize(after);
  const expectedReceipts=before.ppw_kp_receipts.map(row=>({...row,retired_by_reset:target.resetId}));
  const byRequest=(a:Record<string,unknown>,b:Record<string,unknown>)=>String(a.request_id).localeCompare(String(b.request_id));
  if(removalTables.some(table=>after[table].length!==0)||Object.values(summary.wallet).some(value=>value!==0)||
   !same(after.ppw_kp_receipts.sort(byRequest),expectedReceipts.sort(byRequest))||
   !same(after.ppw_kp_week_grants,before.ppw_kp_week_grants)||
   !same(after.ppw_kp_playtest_grants,before.ppw_kp_playtest_grants)||
   !same(after.ppw_kp_created_talent,before.ppw_kp_created_talent)||
   !same(after.ppw_legend_reveals_seen,before.ppw_legend_reveals_seen))
   throw new Error("Account KP reset verification failed. Transaction rolled back.");
  const report={before:plan.before,after:summary};
  await tx.query("INSERT INTO ppw_kp_account_resets(player_id,reset_id,report) VALUES($1,$2,$3::jsonb)",
   [target.playerId,target.resetId,JSON.stringify(report)]);
  return {status:"APPLIED" as const,target,digest,...report};
 });
}
