import {withSqlEffect} from "./postgres.js";
import {unsuspendedSql} from "./world-access-authorization.js";
import type {GuidanceAction,GuidancePreferences} from "../domain/right-hand-guidance.js";
import type {TransactionPool} from "./transaction.js";

export const guidancePreferencesSql=(player:string,membership:string)=>`
 nullif(jsonb_strip_nulls(jsonb_build_object(
  'enabled',${player}.right_hand_guidance->'enabled','seen',${membership}.right_hand_guidance_seen)), '{}'::jsonb)`;

export async function saveRightHandGuidance(pool:TransactionPool,worldId:string,playerId:string,promotionId:string,action:GuidanceAction){
 return withSqlEffect(pool,async tx=>{
  const rights=`FROM ppw_promotion_controls c JOIN ppw_memberships m USING(world_id,player_id)
   JOIN ppw_promotions p USING(world_id,promotion_id)
   WHERE (c.world_id,c.player_id,c.promotion_id)=($1,$2,$3) AND c.active
    AND m.status='ACTIVE' AND p.lifecycle='ACTIVE' AND ${unsuspendedSql("c.world_id","c.player_id")}`;
  const [saved]="enabled" in action?await tx.query<{guidance:GuidancePreferences|null}>(`
   WITH permitted AS (SELECT m.right_hand_guidance_seen ${rights}),
   changed AS (
    UPDATE ppw_players p SET right_hand_guidance=nullif(
     CASE WHEN $4::boolean THEN coalesce(right_hand_guidance,'{}'::jsonb)-'enabled'
      ELSE coalesce(right_hand_guidance,'{}'::jsonb)||'{"enabled":false}'::jsonb END,'{}'::jsonb)
    WHERE p.player_id=$2 AND EXISTS(SELECT FROM permitted) RETURNING right_hand_guidance
   )
   SELECT ${guidancePreferencesSql("changed","permitted")} AS guidance FROM changed CROSS JOIN permitted
  `,[worldId,playerId,promotionId,action.enabled]):await tx.query<{guidance:GuidancePreferences|null}>(`
   WITH changed AS (
    UPDATE ppw_memberships m SET right_hand_guidance_seen=
     coalesce(right_hand_guidance_seen,'{}'::jsonb)||
     jsonb_build_object($4::text,CASE WHEN right_hand_guidance_seen->>$4::text='dismissed'
      THEN 'dismissed' ELSE $5::text END)
    WHERE (m.world_id,m.player_id)=($1,$2) AND EXISTS(SELECT ${rights}) RETURNING right_hand_guidance_seen
   )
   SELECT ${guidancePreferencesSql("p","changed")} AS guidance
   FROM changed JOIN ppw_players p ON p.player_id=$2
  `,[worldId,playerId,promotionId,action.topic,action.decision]);
  if(!saved)throw new Error("Right Hand guidance is available to your active promotion");
  return saved.guidance??{};
 });
}
