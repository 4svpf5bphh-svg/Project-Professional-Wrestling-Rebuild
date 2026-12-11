import {randomUUID} from "node:crypto";
import {bookingSkeletonSlots,type BookingSkeletonPlan} from "../domain/booking-skeleton.js";
import {withSqlClient} from "./postgres.js";
import type {TransactionPool} from "./transaction.js";
import type {SqlRows} from "./world-operations.js";
import {applyWorldCommand} from "./world-commands.js";

type Scope={worldId:string;promotionId:string;playerId:string;showId:string};
type SkeletonAction={kind:"SAVE";name:string}|{kind:"APPLY"|"DELETE";id:string}|{kind:"CLEAR"};

async function authorise(tx:SqlRows,scope:Scope){
 const [row]=await tx.query<{revision:number;editable:boolean;empty:boolean;plan:BookingSkeletonPlan|null}>(`
  SELECT w.revision::float8 AS revision,CASE WHEN d.skeleton_owner_player_id=$3 THEN d.skeleton_plan END AS plan,
   (d.status='DRAFT' AND w.phase IN ('OPEN','UPDATING') AND w.next_lock_at>clock_timestamp()) AS editable,
   NOT EXISTS(SELECT FROM ppw_card_slots s WHERE (s.world_id,s.draft_id)=(d.world_id,d.draft_id)) AS empty
  FROM ppw_booking_drafts d JOIN ppw_worlds w USING(world_id)
  JOIN ppw_promotion_controls owner ON (owner.world_id,owner.promotion_id)=(d.world_id,d.promotion_id)
   AND owner.player_id=$3 AND owner.active
  JOIN ppw_memberships member ON (member.world_id,member.player_id)=(owner.world_id,owner.player_id)
   AND member.status='ACTIVE'
  JOIN ppw_promotions p ON (p.world_id,p.promotion_id)=(d.world_id,d.promotion_id) AND p.lifecycle='ACTIVE'
  WHERE (d.world_id,d.promotion_id,d.draft_id)=($1,$2,$4)
   AND (d.year-1)*52+d.week-1 BETWEEN (w.year-1)*52+w.week-1 AND (w.year-1)*52+w.week+5`,
  [scope.worldId,scope.promotionId,scope.playerId,scope.showId]);
 if(!row)throw Error("Booking skeleton access denied");
 return row;
}

export async function readBookingSkeletons(pool:TransactionPool,scope:Scope){
 return withSqlClient(pool,async tx=>{
  const show=await authorise(tx,scope);
  const skeletons=await tx.query<BookingSkeletonPlan&{id:string}>(`
   SELECT skeleton_id AS id,name,slots FROM ppw_booking_skeletons
   WHERE (world_id,promotion_id,owner_player_id)=($1,$2,$3)
   ORDER BY name,skeleton_id LIMIT 6`,[scope.worldId,scope.promotionId,scope.playerId]);
  return {...show,skeletons};
 });
}

export async function changeBookingSkeleton(pool:TransactionPool,scope:Scope,input:{
 requestId:string;expectedRevision:number;action:unknown;
}){
 const action=input.action as SkeletonAction|null;
 if(!action||!["SAVE","APPLY","DELETE","CLEAR"].includes(action.kind)||
  (action.kind==="SAVE"&&(typeof action.name!=="string"||action.name.trim().length<1||action.name.trim().length>48))||
  ((action.kind==="APPLY"||action.kind==="DELETE")&&(typeof action.id!=="string"||!action.id||action.id.length>200)))
  throw Error("Invalid booking skeleton action");
 return applyWorldCommand(pool,{...scope,requestId:input.requestId,expectedRevision:input.expectedRevision,
  requiresOpenWeek:true,commandType:"CHANGE_BOOKING_SKELETON",
  execute:async tx=>{
   const show=await authorise(tx,scope);
   if(!show.editable)throw Error("Open an editable draft to manage booking skeletons");
   const owner=[scope.worldId,scope.promotionId,scope.playerId];
   if(action.kind==="SAVE"){
    const rows=await tx.query<{slot_id:string;kind:string;payload:unknown}>(`
     SELECT slot_id,kind,payload FROM ppw_card_slots WHERE world_id=$1 AND draft_id=$2
     ORDER BY position,slot_id LIMIT 25`,[scope.worldId,scope.showId]);
    const slots=bookingSkeletonSlots(rows),name=action.name.trim();
    const [stored]=await tx.query<{id:string}>(`
     INSERT INTO ppw_booking_skeletons(world_id,promotion_id,owner_player_id,skeleton_id,name,slots)
     SELECT $1,$2,$3,$4,$5,$6::jsonb WHERE (SELECT count(*) FROM ppw_booking_skeletons
      WHERE (world_id,promotion_id,owner_player_id)=($1,$2,$3))<6
     RETURNING skeleton_id AS id`,[...owner,randomUUID(),name,JSON.stringify(slots)]);
    if(!stored)throw Error("Remove a saved skeleton before adding another");
    return {id:stored.id};
   }
   if(action.kind==="DELETE"){
    await tx.query(`DELETE FROM ppw_booking_skeletons WHERE
     (world_id,promotion_id,owner_player_id,skeleton_id)=($1,$2,$3,$4)`,[...owner,action.id]);
    return {id:action.id};
   }
   let plan:BookingSkeletonPlan|null=null;
   if(action.kind==="APPLY"){
    if(!show.empty||show.plan)throw Error("A skeleton can only be applied to an empty draft");
    const [selected]=await tx.query<BookingSkeletonPlan>(`
     SELECT name,slots FROM ppw_booking_skeletons
     WHERE (world_id,promotion_id,owner_player_id,skeleton_id)=($1,$2,$3,$4)`,[...owner,action.id]);
    if(!selected)throw Error("Saved skeleton unavailable");
    plan={name:selected.name,slots:selected.slots};
   }
   await tx.query(`UPDATE ppw_booking_drafts SET skeleton_plan=$3::jsonb,
    skeleton_owner_player_id=CASE WHEN $3::jsonb IS NOT NULL THEN $4 END,revision=revision+1
    WHERE world_id=$1 AND draft_id=$2 AND status='DRAFT'`,[scope.worldId,scope.showId,plan?JSON.stringify(plan):null,scope.playerId]);
   return {plan};
  },
 });
}
