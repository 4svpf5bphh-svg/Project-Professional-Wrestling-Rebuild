import {withSqlEffect} from "./postgres.js";
import type {GuidanceAction,GuidancePreferences} from "../domain/right-hand-guidance.js";
import type {TransactionPool} from "./transaction.js";

export async function saveRightHandGuidance(pool:TransactionPool,worldId:string,playerId:string,promotionId:string,action:GuidanceAction){
 return withSqlEffect(pool,async tx=>{
  const enable="enabled" in action?action.enabled:null;
  const topic="topic" in action?action.topic:null;
  const decision="decision" in action?action.decision:null;
  const [saved]=await tx.query<{right_hand_guidance:GuidancePreferences|null}>(`
   UPDATE ppw_players p SET right_hand_guidance=nullif(
    CASE WHEN $4::boolean IS TRUE THEN coalesce(right_hand_guidance,'{}'::jsonb)-'enabled'
     WHEN $4::boolean IS FALSE THEN coalesce(right_hand_guidance,'{}'::jsonb)||'{"enabled":false}'::jsonb
     ELSE jsonb_set(coalesce(right_hand_guidance,'{}'::jsonb),'{seen}',
      coalesce(right_hand_guidance->'seen','{}'::jsonb)||
      jsonb_build_object($5::text,CASE WHEN right_hand_guidance->'seen'->>$5::text='dismissed'
       THEN 'dismissed' ELSE $6::text END)) END,'{}'::jsonb)
   WHERE p.player_id=$2 AND EXISTS (
    SELECT FROM ppw_promotion_controls c JOIN ppw_memberships m USING(world_id,player_id)
    WHERE (c.world_id,c.player_id,c.promotion_id)=($1,p.player_id,$3) AND c.active AND m.status='ACTIVE'
   ) RETURNING right_hand_guidance`,[worldId,playerId,promotionId,enable,topic,decision]);
  if(!saved)throw new Error("Right Hand guidance is available to your active promotion");
  return saved.right_hand_guidance??{};
 });
}
