import {assertSafeAdmission} from "./world-admission.js";
import {claimPromotion} from "./world-operations.js";
import {clearPrivatePromotionWorkspace,clearPromotionTenure,hasHandoverObligations} from "./promotion-handover.js";
import {applyWorldCommand,canonicalCommandFingerprint} from "./world-commands.js";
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
  requestFingerprint:canonicalCommandFingerprint({promotionId:input.promotionId,targetPromotionId:input.targetPromotionId}),
  execute:async tx=>{
   const {worldId,playerId,promotionId,targetPromotionId}=input;
   const {year,week}=await assertSafeAdmission(tx,worldId);
   const [owner]=await tx.query<{offer:CareerOffer|null}>(`
    SELECT (${careerOfferSql}) AS offer FROM ppw_worlds w
    JOIN ppw_promotions p ON p.world_id=w.world_id AND p.promotion_id=$3 AND p.lifecycle='ACTIVE'
    JOIN ppw_promotion_controls c ON (c.world_id,c.promotion_id,c.player_id)=(p.world_id,p.promotion_id,$2)
     AND c.active
    JOIN ppw_memberships member ON (member.world_id,member.player_id)=(c.world_id,c.player_id)
     AND member.status='ACTIVE'
    WHERE w.world_id=$1`,[worldId,playerId,promotionId]);
   if(owner?.offer?.promotionId!==targetPromotionId)throw new Error("This career offer is unavailable to your office");
   if(await hasHandoverObligations(tx,worldId,promotionId,year,week)||
      await hasHandoverObligations(tx,worldId,targetPromotionId,year,week))
    throw new Error("The move needs both offices free of confirmed cards and signed partnerships");
   await clearPromotionTenure(tx,worldId,promotionId,playerId,year,week);
   const result=await claimPromotion(tx,worldId,playerId,targetPromotionId);
   if(!result.claimed)throw new Error("The target office is not ready for handover");
   const [prior]=await tx.query<{player_id:string}>(`
    SELECT player_id FROM ppw_promotion_controls
    WHERE world_id=$1 AND promotion_id=$2 AND NOT active ORDER BY player_id LIMIT 1`,[worldId,targetPromotionId]);
   if(prior)await clearPrivatePromotionWorkspace(tx,worldId,targetPromotionId,prior.player_id,year,week);
   await tx.query("UPDATE ppw_promotions SET management_mode='HUMAN' WHERE world_id=$1 AND promotion_id=$2",[worldId,targetPromotionId]);
   await tx.query(`INSERT INTO ppw_career_moves(world_id,player_id,offered_year,accepted_week,old_promotion_id,new_promotion_id)
    VALUES($1,$2,$3,$4,$5,$6)`,[worldId,playerId,year,week,promotionId,targetPromotionId]);
   return {previousPromotionId:input.promotionId,promotionId:input.targetPromotionId};
  }});
}
