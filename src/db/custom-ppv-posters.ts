import {createHash,randomUUID} from "node:crypto";
import type {AnnualPosterEdition,CustomPpvPoster,PpvPosterFit} from "../domain/custom-ppv-poster.js";
import {withSqlClient,withSqlEffect} from "./postgres.js";
import {publishedShowSql} from "./published-show-sql.js";
import {withWorldTransaction,type TransactionPool} from "./transaction.js";
import {applyWorldCommand,canonicalCommandFingerprint,type CommandResult} from "./world-commands.js";
import type {SqlRows} from "./world-operations.js";

export interface PosterScope {worldId:string;promotionId:string;playerId:string}
export interface PosterEvent extends PosterScope {showId:string;edition?:AnnualPosterEdition}
export function annualPosterShowId(promotionId:string,edition:AnnualPosterEdition){
 return "annual-poster-"+createHash("sha256").update(JSON.stringify([
  promotionId,edition.year,edition.week,edition.seriesId
 ])).digest("hex");
}
export const annualPosterAttachmentsSql=(year:string)=>`(
 SELECT coalesce(jsonb_agg(jsonb_build_object('year',e.year,'week',e.week,'seriesId',e.series_id,
  'showId',e.show_id,'poster',jsonb_build_object('id',a.asset_id,'fit',a.fit))
  ORDER BY e.year,e.week,e.series_id),'[]'::jsonb)
 FROM ppw_annual_ppv_posters e JOIN ppw_ppv_poster_assets a USING(world_id,show_id,asset_id)
 WHERE e.world_id=w.world_id AND e.promotion_id=p.promotion_id AND e.year BETWEEN ${year} AND ${year}+1
  AND a.state='ATTACHED'
)`;
export interface PosterEdit extends PosterEvent {requestId:string;expectedRevision:number;contentDigest?:string}
type Receipt={showId:string;poster:CustomPpvPoster|null};
type PendingPoster={id:string;fit:PpvPosterFit};
type PosterMetadata={bytes:number;width:number;height:number};
const UPLOAD="UPLOAD_CUSTOM_PPV_POSTER",REMOVE="REMOVE_CUSTOM_PPV_POSTER";

export class PosterRejection extends Error {
 constructor(readonly status:number,message:string){super(message);}
}

const args=(s:PosterEvent)=>[s.worldId,s.promotionId,s.playerId,s.showId] as const;
const controllerSql=`JOIN ppw_promotion_controls control ON control.world_id=w.world_id
 AND control.promotion_id=$2 AND control.player_id=$3 AND control.active
 JOIN ppw_memberships m ON m.world_id=control.world_id AND m.player_id=control.player_id AND m.status='ACTIVE'`;

async function posterEvent(tx:SqlRows,s:PosterEvent){
 if(s.edition){
  const {year,week,seriesId}=s.edition;
  const [event]=await tx.query<{id:string|null;revision:string;open:boolean;editable:boolean}>(`
   SELECT art.asset_id AS id,w.revision,
    w.phase='OPEN' AND w.next_lock_at>clock_timestamp() AS open,
    ($5,$6)>=(w.year,w.week) AND NOT EXISTS (
     SELECT 1 FROM ppw_booking_drafts d WHERE d.world_id=w.world_id AND d.promotion_id=$2
      AND (d.year,d.week)=($5,$6) AND d.booking_class='PREMIUM'
      AND (d.status IN ('DRAFT','SUBMITTED') OR EXISTS (
       SELECT 1 FROM ppw_completed_shows c WHERE c.world_id=d.world_id AND c.show_id=d.draft_id))
    ) AS editable
   FROM ppw_worlds w ${controllerSql}
   JOIN ppw_promotions p ON p.world_id=w.world_id AND p.promotion_id=$2 AND p.lifecycle='ACTIVE'
   JOIN ppw_annual_premium_plans plan ON plan.world_id=w.world_id AND plan.promotion_id=$2 AND plan.year=$5
    AND plan.events @> jsonb_build_array(jsonb_build_object('week',$6::integer,'seriesId',$7::text))
   JOIN ppw_show_series series ON series.world_id=w.world_id AND series.promotion_id=$2
    AND series.series_id=$7 AND series.active AND series.event_type='MAJOR'
   LEFT JOIN ppw_annual_ppv_posters art ON art.world_id=w.world_id AND art.promotion_id=$2
    AND art.show_id=$4 AND (art.year,art.week,art.series_id)=($5,$6,$7)
   WHERE w.world_id=$1 AND plan.year BETWEEN w.year AND w.year+1`,[...args(s),year,week,seriesId]);
  if(!event)throw new PosterRejection(404,"Confirm this PPV edition in the annual plan first.");
  return event;
 }
 const [event]=await tx.query<{
  id:string|null;revision:string;open:boolean;editable:boolean;
 }>(`SELECT d.custom_poster_id AS id,w.revision,
  w.phase='OPEN' AND w.next_lock_at>clock_timestamp() AS open,
  d.status='DRAFT' AND (d.year,d.week)>=(w.year,w.week)
   AND NOT EXISTS (SELECT 1 FROM ppw_completed_shows c WHERE c.world_id=d.world_id AND c.show_id=d.draft_id)
   AS editable
  FROM ppw_worlds w
  ${controllerSql}
  JOIN ppw_promotions p ON p.world_id=w.world_id AND p.promotion_id=$2 AND p.lifecycle='ACTIVE'
  JOIN ppw_booking_drafts d ON d.world_id=w.world_id AND d.promotion_id=$2 AND d.draft_id=$4
   AND d.booking_class='PREMIUM'
  WHERE w.world_id=$1`,args(s));
 if(!event)throw new PosterRejection(404,"Premium event unavailable.");
 return event;
}

export async function reservePpvPoster(pool:TransactionPool,s:PosterEdit,fit:PpvPosterFit):
 Promise<{pending:PendingPoster}|{result:CommandResult<Receipt>}>{
 return withWorldTransaction(pool,async tx=>{
  await tx.query("SELECT revision FROM ppw_worlds WHERE world_id=$1 FOR UPDATE",[s.worldId]);
  const event=await posterEvent(tx,s);
  const [prior]=await tx.query<{player_id:string;command_type:string;committed_revision:string;result:Receipt;
   actor_generation:number|null;actor_tenure:string|null;request_fingerprint:string|null}>(
   `SELECT player_id,command_type,committed_revision,result,actor_generation,actor_tenure::text,request_fingerprint
    FROM ppw_command_receipts
    WHERE world_id=$1 AND request_id=$2`,[s.worldId,s.requestId]);
  if(prior){
   if(prior.player_id!==s.playerId||prior.command_type!==UPLOAD||prior.result.showId!==s.showId)
    throw new PosterRejection(409,"This upload request no longer matches the event.");
   const auth=pool.authorization;
   if(auth&&(prior.actor_generation!==auth.session.generation||prior.actor_tenure!==auth.initial?.tenure_id||
    prior.request_fingerprint!==posterFingerprint(s,fit)))
    throw new PosterRejection(409,"This upload request no longer matches the current promotion or image.");
   return {result:{status:"REPLAYED",revision:Number(prior.committed_revision),result:prior.result}};
  }
  if(!event.open||!event.editable)throw new PosterRejection(409,"This event’s poster is locked.");
  const revision=Number(event.revision);
  if(revision!==s.expectedRevision)return {result:{status:"STALE",revision}};
  const id=randomUUID();
  const inserted=await tx.query<{asset_id:string}>(`WITH expired_attempts AS (
   DELETE FROM ppw_ppv_poster_assets WHERE asset_id IN (
    SELECT asset_id FROM ppw_ppv_poster_assets
    WHERE world_id=$1 AND promotion_id=$2 AND state='DELETED' AND cleanup_after<=statement_timestamp()
    ORDER BY cleanup_after,asset_id LIMIT 16)
  )
   INSERT INTO ppw_ppv_poster_assets
   (world_id,promotion_id,player_id,show_id,request_id,fit,asset_id)
   SELECT $1,$2,$3,$4,$5,$6,$7
   WHERE NOT EXISTS (SELECT 1 FROM ppw_ppv_poster_assets
    WHERE world_id=$1 AND player_id=$3 AND created_at>statement_timestamp()-interval '24 hours'
    ORDER BY created_at DESC OFFSET 15 LIMIT 1)
   AND NOT EXISTS (SELECT 1 FROM ppw_ppv_poster_assets
    WHERE world_id=$1 AND show_id=$4 AND created_at>statement_timestamp()-interval '24 hours'
    ORDER BY created_at DESC OFFSET 7 LIMIT 1)
   AND NOT EXISTS (SELECT 1 FROM ppw_ppv_poster_assets
    WHERE world_id=$1 AND show_id=$4 AND request_id=$5 AND state='PENDING'
    AND cleanup_after>clock_timestamp())
   RETURNING asset_id`,[...args(s),s.requestId,fit,id]);
  if(!inserted.length)throw new PosterRejection(429,"An upload is in progress or the daily poster upload limit was reached.");
  return {pending:{id,fit}};
 });
}

function posterFingerprint(s:PosterEdit,fit?:PpvPosterFit){
 return canonicalCommandFingerprint({promotionId:s.promotionId,showId:s.showId,
  edition:s.edition??null,fit:fit??null,contentDigest:s.contentDigest??null});
}

export async function savePpvPoster(pool:TransactionPool,s:PosterEdit,pending?:PendingPoster&PosterMetadata){
 // Check the current controller even when applyWorldCommand replays a receipt.
 await withSqlClient(pool,tx=>posterEvent(tx,s));
 const result=await applyWorldCommand<Receipt>(pool,{
  ...s,commandType:pending?UPLOAD:REMOVE,requiresOpenWeek:true,
  requestFingerprint:posterFingerprint(s,pending?.fit),
  async execute(tx){
   const event=await posterEvent(tx,s);
   if(!event.editable)throw new PosterRejection(409,"This event’s poster is locked.");
   const id=pending?.id??null;
   if(pending){
    const attached=await tx.query<{asset_id:string}>(`UPDATE ppw_ppv_poster_assets
     SET state='ATTACHED',cleanup_after=NULL,bytes=$6,width=$7,height=$8
     WHERE world_id=$1 AND promotion_id=$2 AND player_id=$3 AND show_id=$4 AND asset_id=$5
      AND state='PENDING' AND cleanup_after>clock_timestamp() RETURNING asset_id`,
    [...args(s),id,pending.bytes,pending.width,pending.height]);
    if(!attached.length)throw new PosterRejection(409,"This upload expired. Choose the poster again.");
   }
   const replaced=s.edition?(id?
    `INSERT INTO ppw_annual_ppv_posters(world_id,promotion_id,year,week,series_id,show_id,asset_id)
     VALUES($1,$2,$6,$7,$8,$3,$4)
     ON CONFLICT(world_id,promotion_id,year,week,series_id) DO UPDATE SET asset_id=EXCLUDED.asset_id`:
    `DELETE FROM ppw_annual_ppv_posters WHERE world_id=$1 AND promotion_id=$2 AND show_id=$3
     AND (year,week,series_id)=($6,$7,$8) AND $4::uuid IS NULL`):
    `UPDATE ppw_booking_drafts SET custom_poster_id=$4
     WHERE world_id=$1 AND promotion_id=$2 AND draft_id=$3`;
   const edition=s.edition?[s.edition.year,s.edition.week,s.edition.seriesId]:[];
   await tx.query(`WITH changed AS (${replaced})
    UPDATE ppw_ppv_poster_assets SET state='QUEUED',cleanup_after=clock_timestamp()
    WHERE world_id=$1 AND show_id=$3 AND asset_id=$5`,
   [s.worldId,s.promotionId,s.showId,id,event.id,...edition]);
   return {showId:s.showId,poster:pending?{id:pending.id,fit:pending.fit}:null};
  }
 });
 if(result.status!=="STALE"&&result.result.showId!==s.showId)
  throw new PosterRejection(409,"This poster change no longer matches the event.");
 return result;
}

export async function abandonPpvPoster(pool:TransactionPool,s:PosterEvent,id:string,mayHaveObject:boolean){
 return withSqlClient(pool,tx=>tx.query(`UPDATE ppw_ppv_poster_assets
  SET state=CASE WHEN $4 THEN 'QUEUED' ELSE 'DELETED' END,
   cleanup_after=CASE WHEN $4 THEN clock_timestamp()+interval '2 minutes'
    ELSE created_at+interval '24 hours' END
  WHERE world_id=$1 AND show_id=$2 AND asset_id=$3 AND state='PENDING'`,
 [s.worldId,s.showId,id,mayHaveObject]));
}

export async function authorisedPpvPoster(pool:TransactionPool,s:PosterEvent,id:string){
 return withSqlClient(pool,async tx=>{
  const [asset]=await tx.query<{bytes:number}>(`SELECT a.bytes FROM ppw_worlds w
   ${controllerSql}
   JOIN ppw_ppv_poster_assets a ON a.world_id=w.world_id AND a.show_id=$4 AND a.asset_id=$5 AND a.state='ATTACHED'
   LEFT JOIN ppw_booking_drafts d ON d.world_id=a.world_id AND d.draft_id=a.show_id
    AND d.booking_class='PREMIUM'
   LEFT JOIN ppw_annual_ppv_posters early ON early.world_id=a.world_id AND early.promotion_id=$2
    AND early.show_id=a.show_id AND early.asset_id=a.asset_id
   LEFT JOIN ppw_completed_shows c ON c.world_id=a.world_id AND c.show_id=a.show_id
   LEFT JOIN ppw_shared_supershows shared ON shared.world_id=c.world_id AND shared.show_id=c.show_id
    AND shared.status='CERTIFIED'
   WHERE w.world_id=$1 AND (
    (c.show_id IS NULL AND d.promotion_id=$2 AND d.custom_poster_id=a.asset_id
     AND d.status IN ('DRAFT','SUBMITTED') AND EXISTS (
      SELECT 1 FROM ppw_promotions p WHERE p.world_id=w.world_id AND p.promotion_id=$2 AND p.lifecycle='ACTIVE'
     ))
    OR (early.asset_id IS NOT NULL AND EXISTS (
     SELECT 1 FROM ppw_promotions p WHERE p.world_id=w.world_id AND p.promotion_id=$2 AND p.lifecycle='ACTIVE'
    ))
    OR (c.custom_poster_id=a.asset_id AND (c.promotion_id=$2 OR shared.promotion_b=$2)
     AND ${publishedShowSql("c","w")})
   )`,[...args(s),id]);
  return asset?.bytes??null;
 });
}

export async function claimPpvPosterCleanup(pool:TransactionPool,s:PosterScope){
 return withSqlEffect(pool,async tx=>{
  const [result]=await tx.query<{permitted:boolean;ids:string[]}>(`
  WITH permitted AS (
   SELECT w.world_id FROM ppw_worlds w ${controllerSql} WHERE w.world_id=$1
  ), expired_attempts AS (
   SELECT a.asset_id FROM permitted p JOIN ppw_ppv_poster_assets a ON a.world_id=p.world_id
   WHERE a.promotion_id=$2 AND a.state='DELETED' AND a.cleanup_after<=statement_timestamp()
   ORDER BY a.cleanup_after,a.asset_id LIMIT 16
  ), pruned AS (
   DELETE FROM ppw_ppv_poster_assets a USING expired_attempts p WHERE a.asset_id=p.asset_id
  ), eligible AS (
   SELECT a.asset_id FROM permitted p JOIN ppw_ppv_poster_assets a ON a.world_id=p.world_id
   WHERE a.promotion_id=$2 AND a.cleanup_after<=statement_timestamp() AND a.state IN ('PENDING','QUEUED')
    AND NOT EXISTS (SELECT 1 FROM ppw_booking_drafts d WHERE d.world_id=a.world_id
     AND d.draft_id=a.show_id AND d.custom_poster_id=a.asset_id)
    AND NOT EXISTS (SELECT 1 FROM ppw_completed_shows c WHERE c.world_id=a.world_id
     AND c.show_id=a.show_id AND c.custom_poster_id=a.asset_id)
    AND NOT EXISTS (SELECT 1 FROM ppw_annual_ppv_posters e WHERE e.world_id=a.world_id
     AND e.show_id=a.show_id AND e.asset_id=a.asset_id)
   ORDER BY a.cleanup_after,a.asset_id LIMIT 4 FOR UPDATE OF a SKIP LOCKED
  ), claimed AS (
   UPDATE ppw_ppv_poster_assets a SET state='QUEUED',cleanup_after=clock_timestamp()+interval '5 minutes'
   FROM eligible e WHERE a.asset_id=e.asset_id RETURNING a.asset_id
  )
  SELECT EXISTS(SELECT 1 FROM permitted) AS permitted,ARRAY(SELECT asset_id FROM claimed) AS ids`,
  [s.worldId,s.promotionId,s.playerId]);
  if(!result?.permitted)throw new PosterRejection(404,"Promotion artwork unavailable.");
  return result.ids;
 });
}

export async function completePpvPosterCleanup(pool:TransactionPool,s:PosterScope,ids:string[]){
 if(!ids.length)return;
 await withSqlClient(pool,tx=>tx.query(`UPDATE ppw_ppv_poster_assets
  SET state='DELETED',cleanup_after=greatest(clock_timestamp(),created_at+interval '24 hours')
  WHERE world_id=$1 AND promotion_id=$2 AND asset_id=ANY($3::uuid[]) AND state='QUEUED'`,
 [s.worldId,s.promotionId,ids]));
}
