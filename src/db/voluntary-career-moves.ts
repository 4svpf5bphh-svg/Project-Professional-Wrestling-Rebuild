import {applyWorldCommand} from "./world-commands.js";
import type {TransactionPool} from "./transaction.js";

export type CareerOffer={promotionId:string;name:string;tier:string;expiresWeek:number};

const step=(alias:"p"|"target")=>`array_position(ARRAY['LOCAL','INDEPENDENT','RISING','NATIONAL','GLOBAL'],${alias}.tier)`;

/** An available office is offered only after an earned board review.
 * A promotion already controlled by another manager never enters the offer. */
export const careerOfferSql=`
 SELECT jsonb_build_object('promotionId',target.promotion_id,'name',target.name,
  'tier',target.tier,'expiresWeek',8)
 FROM ppw_promotions target
 WHERE target.world_id=p.world_id AND target.promotion_id<>p.promotion_id
  AND w.week<=8 AND w.year>=2 AND p.financial_distress='HEALTHY'
  AND p.ai_risk_tolerance IS NOT NULL AND p.ai_match_quality_preference IS NOT NULL
  AND p.ai_star_preference IS NOT NULL
  AND target.lifecycle='ACTIVE' AND target.management_mode='AI'
  AND target.takeover_eligibility='STANDARD' AND target.financial_distress='HEALTHY'
  AND ${step("target")}=${step("p")}+1
  AND EXISTS(SELECT FROM ppw_board_seasons earned WHERE
   (earned.world_id,earned.promotion_id,earned.year)=(p.world_id,p.promotion_id,w.year-1)
   AND earned.status='ACHIEVED' AND earned.confidence>=64)
  AND NOT EXISTS(SELECT FROM ppw_promotion_controls c
   WHERE (c.world_id,c.promotion_id)=(target.world_id,target.promotion_id) AND c.active)
  AND NOT EXISTS(SELECT FROM ppw_career_moves move
   WHERE (move.world_id,move.player_id,move.offered_year)=(p.world_id,$2,w.year))
 ORDER BY target.media_reach DESC NULLS LAST,target.promotion_id LIMIT 1
`;

export function acceptCareerMove(pool:TransactionPool,input:{
 worldId:string;playerId:string;promotionId:string;targetPromotionId:string;
 requestId:string;expectedRevision:number;acceptMove:true;
}){
 if(input.acceptMove!==true)throw new Error("Explicit acceptance is required for a career move");
 return applyWorldCommand(pool,{...input,commandType:"ACCEPT_BOARD_CAREER_MOVE",requiresOpenWeek:true,
  execute:async tx=>{
   const [owner]=await tx.query<{offer:CareerOffer|null;year:number;week:number;blocked:boolean}>(`
    SELECT (${careerOfferSql}) AS offer,w.year,w.week,
     EXISTS(SELECT FROM ppw_booking_drafts d WHERE d.world_id=w.world_id
      AND d.promotion_id IN ($3,$4) AND (d.year,d.week)>=(w.year,w.week)
      AND (d.status='SUBMITTED' OR (d.status='DRAFT' AND d.lock_ready_fingerprint IS NOT NULL)))
      OR EXISTS(SELECT FROM ppw_talent_pacts pact WHERE pact.world_id=w.world_id AND pact.status IN ('PROPOSED','AGREED','ACTIVE')
      AND (pact.promotion_a IN ($3,$4) OR pact.promotion_b IN ($3,$4)))
      OR EXISTS(SELECT FROM ppw_shared_supershows joint WHERE joint.world_id=w.world_id
       AND joint.status IN ('SUBMITTED','NEGOTIATING') AND (joint.year,joint.week)>=(w.year,w.week)
       AND (joint.promotion_a IN ($3,$4) OR joint.promotion_b IN ($3,$4))) AS blocked
    FROM ppw_worlds w
    JOIN ppw_promotions p ON p.world_id=w.world_id AND p.promotion_id=$3 AND p.lifecycle='ACTIVE'
    JOIN ppw_promotion_controls c ON (c.world_id,c.promotion_id,c.player_id)=(p.world_id,p.promotion_id,$2)
     AND c.active
    JOIN ppw_memberships member ON (member.world_id,member.player_id)=(c.world_id,c.player_id)
     AND member.status='ACTIVE'
    WHERE w.world_id=$1`,[input.worldId,input.playerId,input.promotionId,input.targetPromotionId]);
   if(owner?.offer?.promotionId!==input.targetPromotionId)throw new Error("This career offer is unavailable to your office");
   if(owner.blocked)throw new Error("The move needs both offices free of confirmed cards, pending shared shows and active partnerships");
   const released=await tx.query(`
    UPDATE ppw_promotion_controls SET active=false
    WHERE (world_id,player_id,promotion_id)=($1,$2,$3) AND active RETURNING promotion_id`,
    [input.worldId,input.playerId,input.promotionId]);
   if(released.length!==1)throw new Error("Your current promotion control changed");
   const claimed=await tx.query(`
    WITH claimed AS (
     INSERT INTO ppw_promotion_controls(world_id,player_id,promotion_id,active) VALUES($1,$2,$4,true)
     ON CONFLICT(world_id,player_id,promotion_id) DO UPDATE SET active=true RETURNING promotion_id
    ), management AS (
     UPDATE ppw_promotions SET management_mode=CASE WHEN promotion_id=$4 THEN 'HUMAN' ELSE 'AI' END
      WHERE world_id=$1 AND promotion_id IN ($3,$4)
    )
    INSERT INTO ppw_career_moves(world_id,player_id,offered_year,accepted_week,old_promotion_id,new_promotion_id)
    SELECT $1,$2,$5,$6,$3,promotion_id FROM claimed RETURNING new_promotion_id`,
    [input.worldId,input.playerId,input.promotionId,input.targetPromotionId,owner.year,owner.week]);
   if(claimed.length!==1)throw new Error("Career move was not recorded");
   return {previousPromotionId:input.promotionId,promotionId:input.targetPromotionId};
  }});
}
