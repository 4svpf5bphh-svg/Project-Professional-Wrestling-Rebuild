import { applyWorldCommand, canonicalCommandFingerprint, type CommandResult } from "./world-commands.js";
import { claimPromotion, type ClaimOutcome } from "./world-operations.js";
import {normalisePromotionName,renamePromotionInTransaction} from "./owner-identities.js";
import {AdmissionError} from "./world-admission.js";
import type { TransactionPool } from "./transaction.js";

export interface ClaimPromotionCommand {
  worldId: string;
  playerId: string;
  promotionId: string;
  requestId: string;
  expectedRevision: number;
  foundingName?: unknown;
}

/** Authenticated caller identity must be bound by the API, not trusted from
 * client JSON. A rejected claim is still an idempotent command receipt.
 */
export async function submitPromotionClaim(
  pool: TransactionPool, input: ClaimPromotionCommand,
): Promise<CommandResult<ClaimOutcome>> {
  if (!input.promotionId || input.promotionId.length > 200) throw new Error("Invalid promotion");
  const name=input.foundingName===undefined?undefined:normalisePromotionName(input.foundingName);
  return applyWorldCommand(pool, {
    worldId:input.worldId,
    playerId:input.playerId,
    requestId:input.requestId,
    expectedRevision:input.expectedRevision,
    commandType:"CLAIM_PROMOTION",requiresOpenWeek:true,
    requestFingerprint:name===undefined?input.promotionId:canonicalCommandFingerprint([input.promotionId,name]),
    async execute(tx){
      const outcome=await claimPromotion(tx,input.worldId,input.playerId,input.promotionId);
      if(outcome.claimed&&name!==undefined){
        const [founder]=await tx.query<{name:string;year:number;week:number}>(`
          SELECT p.name,w.year,w.week FROM ppw_worlds w
          JOIN ppw_promotions p ON p.world_id=w.world_id AND p.promotion_id=$2
          WHERE w.world_id=$1 AND w.preparation_week IS NOT NULL`,[input.worldId,input.promotionId]);
        if(!founder)throw new AdmissionError("Promotion naming on this screen is available during preparation.");
        try{await renamePromotionInTransaction(tx,{...input,name},founder);}
        catch(error){
          if(error instanceof Error&&error.message==="Another promotion already uses that name")
            throw new AdmissionError(error.message);
          throw error;
        }
      }
      return outcome;
    },
  });
}
