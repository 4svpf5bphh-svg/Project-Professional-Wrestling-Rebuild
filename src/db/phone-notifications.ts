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
const claimSql=`claimed AS (INSERT INTO ppw_push_sends(world_id,send_key) SELECT DISTINCT $1,due.key FROM due
 ON CONFLICT DO NOTHING RETURNING send_key)`;
const devicesSql=`SELECT device.player_id AS "playerId",device.endpoint,device.p256dh,device.auth,due.name
 FROM due JOIN claimed ON claimed.send_key=due.key
 JOIN ppw_push_devices device ON device.world_id=$1 AND device.player_id=due.player_id LIMIT 200`;
type DueRow={playerId:string;endpoint:string;p256dh:string;auth:string;name:string|null};

/** "The World has advanced", to every manager once per published week. It is
 * called where the week is published, so it does not matter who or what
 * advanced the World. */
export async function notifyWorldAdvanced(pool:TransactionPool,worldId:string,year:number,week:number,keys:PushKeys,transport?:typeof fetch){
 const rows=await withSqlClient(pool,tx=>tx.query<DueRow>(`
  WITH due AS (
   SELECT 'world:'||$2::integer||':'||$3::integer AS key,control.player_id,NULL::text AS name
   FROM ppw_promotion_controls control
   JOIN ppw_memberships member ON (member.world_id,member.player_id)=(control.world_id,control.player_id) AND member.status='ACTIVE'
   WHERE control.world_id=$1 AND control.active GROUP BY control.player_id
  ), ${claimSql} ${devicesSql}`,[worldId,year,week]));
 return deliver(pool,worldId,keys,rows.map(row=>({...row,message:{title:"The World has advanced",
  body:"A new week is open and last week's results are in. No spoilers here.",url:"/#/home",tag:"world"}})),transport);
}

export interface PlayerMove{
 key:string;body:string;url:string;
 /** The manager is being asked for a decision, not just told. */
 answer:boolean;
 /** Only the first one each World week is sent. */
 weekly:boolean;
 /** Who hears about it: every other player, one promotion, the other side of a
  * challenge, or the promotion that ran a show. A private deal without a named
  * partner reaches somebody only when there is a single other player. */
 to:"EVERYONE"|"PARTNER"|"CHALLENGE"|"SHOW";id:string|null;
}
/** What another player may know: that a move was made, never what is in it. */
export function playerMove(command:Record<string,unknown>|null):PlayerMove|null{
 const action=command?.action as Record<string,unknown>|undefined,requestId=command?.requestId,kind=action?.kind;
 if(!command||typeof requestId!=="string")return null;
 const text=(value:unknown)=>typeof value==="string"&&value.length<=200?value:null;
 const move=(body:string,url:string,to:PlayerMove["to"],id:string|null,answer=false):PlayerMove=>
  ({key:"move:"+requestId.slice(0,200),body,url,answer,weekly:false,to,id});
 const weekly=(name:string,body:string,url:string):PlayerMove=>
  ({key:name+":"+(text(command.promotionId)??""),body,url,answer:false,weekly:true,to:"EVERYONE",id:null});
 const partner=text(command.partnerPromotionId);
 switch(command.method){
  case "ready":return weekly("confirmed","have confirmed their show.","/#/home");
  case "raiseCrowdSign":return move("held up a sign at your show.","/#/home","SHOW",text(command.targetShowId));
  case "changeRatingsChallenge":
   if(kind==="INVITE")return move("have challenged you. Accept or decline before it runs out.","/#/business/ratings","PARTNER",text(action!.opponentId),true);
   if(kind==="ACCEPT"||kind==="DECLINE")return move(kind==="ACCEPT"?"have accepted your challenge.":"have turned down your challenge.",
    "/#/business/ratings","CHALLENGE",text(action!.challengeId));
   return null;
  case "talentPact":
   if(kind==="PROPOSE"||kind==="COUNTER")return move("have sent talent terms for you to answer.","/#/industry","PARTNER",partner,true);
   if(kind==="APPROVE"||kind==="DECLINE")return move(kind==="APPROVE"?"have agreed to the talent terms.":"have turned down the talent terms.","/#/industry","PARTNER",partner);
   return null;
  case "sharedSupershowAction":
   if(kind==="PROPOSE"||kind==="COUNTER")return move("have sent supershow terms for you to answer.","/#/industry","PARTNER",partner,true);
   if(kind==="APPROVE_TERMS"||kind==="CONFIRM")return move(kind==="CONFIRM"?"have confirmed the supershow card.":"have agreed to the supershow terms.","/#/industry","PARTNER",partner);
   return null;
 }
 return null;
}
export async function notifyPlayerMove(pool:TransactionPool,scope:Scope&{promotionId:string},
 move:PlayerMove,keys:PushKeys,transport?:typeof fetch){
 const rows=await withSqlClient(pool,tx=>tx.query<DueRow>(`
  WITH rivals AS (
   SELECT control.player_id,control.promotion_id FROM ppw_promotion_controls control
   JOIN ppw_memberships member ON (member.world_id,member.player_id)=(control.world_id,control.player_id) AND member.status='ACTIVE'
   WHERE control.world_id=$1 AND control.active AND control.player_id<>$2
  ), chosen AS (
   SELECT player_id FROM rivals WHERE CASE $5::text WHEN 'EVERYONE' THEN true
    WHEN 'PARTNER' THEN promotion_id=$6 OR $6::text IS NULL AND (SELECT count(*) FROM rivals)=1
    WHEN 'CHALLENGE' THEN EXISTS(SELECT FROM ppw_ratings_challenges c WHERE c.world_id=$1 AND c.challenge_id=$6
     AND $3 IN (c.challenger_id,c.opponent_id) AND promotion_id IN (c.challenger_id,c.opponent_id))
    ELSE EXISTS(SELECT FROM ppw_completed_shows show WHERE show.world_id=$1 AND show.show_id=$6 AND show.promotion_id=rivals.promotion_id) END
  ), due AS (
   SELECT DISTINCT $4::text||CASE WHEN $7::boolean THEN ':'||w.year||':'||w.week ELSE '' END AS key,chosen.player_id,own.name
   FROM chosen JOIN ppw_worlds w ON w.world_id=$1
   JOIN ppw_promotions own ON own.world_id=$1 AND own.promotion_id=$3
  ), ${claimSql} ${devicesSql}`,[scope.worldId,scope.playerId,scope.promotionId,move.key,move.to,move.id,move.weekly]));
 return deliver(pool,scope.worldId,keys,rows.map(row=>({...row,message:{title:move.answer?"Your answer is needed":"Another player has made a move",
  body:(row.name??"A rival")+" "+move.body,url:move.url,tag:"move"}})),transport);
}
