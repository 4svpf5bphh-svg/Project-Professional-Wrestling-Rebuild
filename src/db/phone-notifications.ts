import {pushDevice,sendPush,type PushDevice,type PushKeys,type PushMessage} from "../web/web-push.js";
import {withSqlClient} from "./postgres.js";
import type {TransactionPool} from "./transaction.js";

type Scope={worldId:string;playerId:string};
type Target=PushDevice&{playerId:string;message:PushMessage};
const MAX_DEVICES=5;

export async function savePushDevice(pool:TransactionPool,scope:Scope,input:unknown){
 const device=pushDevice(input);
 if(!device)throw Error("This phone's notification details could not be read");
 return withSqlClient(pool,async tx=>{
  const saved=await tx.query(`
   INSERT INTO ppw_push_devices(world_id,player_id,endpoint,p256dh,auth)
   SELECT $1,$2,$3,$4,$5 FROM ppw_memberships WHERE world_id=$1 AND player_id=$2 AND status='ACTIVE'
   ON CONFLICT(world_id,endpoint) DO UPDATE SET player_id=excluded.player_id,p256dh=excluded.p256dh,
    auth=excluded.auth,added_at=clock_timestamp() RETURNING endpoint`,
   [scope.worldId,scope.playerId,device.endpoint,device.p256dh,device.auth]);
  if(!saved.length)throw Error("Join the World before turning on notifications");
  await tx.query(`DELETE FROM ppw_push_devices WHERE world_id=$1 AND endpoint IN (
   SELECT endpoint FROM ppw_push_devices WHERE world_id=$1 AND player_id=$2 ORDER BY added_at DESC OFFSET $3)`,
   [scope.worldId,scope.playerId,MAX_DEVICES]);
  return {on:true};
 });
}
export async function removePushDevice(pool:TransactionPool,scope:Scope,endpoint:unknown){
 if(typeof endpoint!=="string"||endpoint.length>1000)throw Error("This phone's notification details could not be read");
 return withSqlClient(pool,async tx=>{
  await tx.query("DELETE FROM ppw_push_devices WHERE world_id=$1 AND player_id=$2 AND endpoint=$3",[scope.worldId,scope.playerId,endpoint]);
  return {on:false};
 });
}

/** Claims the send first, so a retry or a second request can never repeat it.
 * Notifications are a courtesy: no failure here reaches the player's action. */
async function deliver(pool:TransactionPool,worldId:string,keys:PushKeys,targets:Target[],transport?:typeof fetch){
 const outcomes=await Promise.all(targets.map(async target=>({target,outcome:await sendPush(target,target.message,keys,transport)})));
 const gone=outcomes.filter(item=>item.outcome==="GONE").map(item=>item.target.endpoint);
 if(gone.length)await withSqlClient(pool,tx=>tx.query(
  "DELETE FROM ppw_push_devices WHERE world_id=$1 AND endpoint=ANY($2::text[])",[worldId,gone]));
 return outcomes.filter(item=>item.outcome==="SENT").length;
}
const claimSql=`claimed AS (INSERT INTO ppw_push_sends(world_id,send_key) SELECT $1,due.key FROM due
 ON CONFLICT DO NOTHING RETURNING send_key)`;
const devicesSql=`SELECT device.player_id AS "playerId",device.endpoint,device.p256dh,device.auth,due.key,due.name,due.id
 FROM due JOIN claimed ON claimed.send_key=due.key
 JOIN ppw_push_devices device ON device.world_id=$1 AND device.player_id=due.player_id LIMIT 200`;
type DueRow={playerId:string;endpoint:string;p256dh:string;auth:string;key:string;name:string|null;id:string|null};

/** "Your show is ready to watch", once per published week. */
export async function notifyShowsReady(pool:TransactionPool,worldId:string,year:number,week:number,keys:PushKeys,transport?:typeof fetch){
 const rows=await withSqlClient(pool,tx=>tx.query<DueRow>(`
  WITH due AS (
   SELECT 'ready:'||$2::integer||':'||$3::integer||':'||control.player_id AS key,control.player_id,
    min(draft.show_name) AS name,NULL::text AS id
   FROM ppw_completed_shows show JOIN ppw_booking_drafts draft ON (draft.world_id,draft.draft_id)=(show.world_id,show.show_id)
   JOIN ppw_promotion_controls control ON (control.world_id,control.promotion_id)=(show.world_id,show.promotion_id) AND control.active
   WHERE show.world_id=$1 AND show.year=$2 AND show.week=$3 GROUP BY control.player_id
  ), ${claimSql} ${devicesSql}`,[worldId,year,week]));
 return deliver(pool,worldId,keys,rows.map(row=>({...row,message:{title:"Your show is ready",
  body:(row.name?.trim()||"This week's show")+" is ready to watch. No spoilers here.",url:"/#/results",tag:"ready"}})),transport);
}

/** "Booking closes soon", only for a manager whose regular show is unconfirmed. */
export async function notifyBookingClosing(pool:TransactionPool,worldId:string,keys:PushKeys,transport?:typeof fetch){
 const rows=await withSqlClient(pool,tx=>tx.query<DueRow>(`
  WITH due AS (
   SELECT 'closing:'||w.year||':'||w.week||':'||control.player_id AS key,control.player_id,
    min(draft.show_name) AS name,NULL::text AS id
   FROM ppw_worlds w JOIN ppw_booking_drafts draft ON draft.world_id=w.world_id AND (draft.year,draft.week)=(w.year,w.week)
    AND draft.status='DRAFT' AND draft.lock_ready_fingerprint IS NULL
   JOIN ppw_promotion_controls control ON (control.world_id,control.promotion_id)=(draft.world_id,draft.promotion_id) AND control.active
   WHERE w.world_id=$1 AND w.phase='OPEN' AND w.preparation_week IS NULL
    AND w.next_lock_at>clock_timestamp() AND w.next_lock_at<=clock_timestamp()+interval '3 hours'
   GROUP BY w.year,w.week,control.player_id
  ), ${claimSql} ${devicesSql}`,[worldId]));
 return deliver(pool,worldId,keys,rows.map(row=>({...row,message:{title:"Booking closes soon",
  body:(row.name?.trim()||"Your show")+" isn't confirmed yet. The World locks within three hours.",url:"/#/book",tag:"closing"}})),transport);
}

/** The three moves that sit waiting until the other player answers. */
export function rivalMove(command:Record<string,unknown>|null):{key:string;body:string;url:string;target:string|null}|null{
 const action=command?.action as Record<string,unknown>|undefined,requestId=command?.requestId;
 if(!command||!action||typeof requestId!=="string")return null;
 const partner=typeof command.partnerPromotionId==="string"?command.partnerPromotionId:null;
 const move=(body:string,url:string,target:string|null)=>({key:"move:"+requestId.slice(0,200),body,url,target});
 if(command.method==="changeRatingsChallenge"&&action.kind==="INVITE"&&typeof action.opponentId==="string")
  return move("has challenged you. Accept or decline before it runs out.","/#/business/ratings",action.opponentId);
 if(command.method==="talentPact"&&(action.kind==="PROPOSE"||action.kind==="COUNTER"))
  return move("has sent talent terms for you to answer.","/#/industry",partner);
 if(command.method==="sharedSupershowAction"&&(action.kind==="PROPOSE"||action.kind==="COUNTER"))
  return move("has sent supershow terms for you to answer.","/#/industry",partner);
 return null;
}
export async function notifyRivalMove(pool:TransactionPool,scope:Scope&{promotionId:string},
 move:NonNullable<ReturnType<typeof rivalMove>>,keys:PushKeys,transport?:typeof fetch){
 const rows=await withSqlClient(pool,tx=>tx.query<DueRow>(`
  WITH rivals AS (
   SELECT control.player_id,control.promotion_id FROM ppw_promotion_controls control
   WHERE control.world_id=$1 AND control.active AND control.player_id<>$2
    AND ($5::text IS NULL OR control.promotion_id=$5)
  ), due AS (
   SELECT $4::text AS key,rivals.player_id,own.name,NULL::text AS id FROM rivals
   JOIN ppw_promotions own ON own.world_id=$1 AND own.promotion_id=$3
   -- Without a named partner, only a two-player World leaves no doubt who it is for.
   WHERE (SELECT count(*) FROM rivals)=1
  ), ${claimSql} ${devicesSql}`,[scope.worldId,scope.playerId,scope.promotionId,move.key,move.target]));
 return deliver(pool,scope.worldId,keys,rows.map(row=>({...row,message:{title:"Your move",
  body:(row.name??"Your rival")+" "+move.body,url:move.url,tag:"move"}})),transport);
}
