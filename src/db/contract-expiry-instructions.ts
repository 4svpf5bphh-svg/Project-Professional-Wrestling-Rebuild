import type {TransactionPool} from "./transaction.js";
import {applyWorldCommand} from "./world-commands.js";
import {agreedNextTermSql} from "./contract-renewal-status-sql.js";

export async function setContractExpiryInstruction(pool:TransactionPool,input:{
 worldId:string;playerId:string;promotionId:string;contractId:string;
 requestId:string;expectedRevision:number;letExpire:boolean;
}){
 return applyWorldCommand(pool,{
  worldId:input.worldId,playerId:input.playerId,requestId:input.requestId,
  expectedRevision:input.expectedRevision,commandType:"SET_CONTRACT_EXPIRY_INSTRUCTION",
  requiresOpenWeek:true,execute:async tx=>{
   const [contract]=await tx.query<{agreed:boolean;start_week_index:number}>(`
    SELECT c.start_week_index,EXISTS(${agreedNextTermSql("c")})
      OR EXISTS(SELECT 1 FROM ppw_contract_renewal_proposals r
       WHERE r.world_id=c.world_id AND r.contract_id=c.contract_id AND r.status='ACCEPTED') AS agreed
    FROM ppw_contracts c
    JOIN ppw_worlds w ON w.world_id=c.world_id
    JOIN ppw_promotion_controls owner ON owner.world_id=c.world_id AND owner.promotion_id=c.promotion_id
     AND owner.player_id=$4 AND owner.active
    JOIN ppw_memberships m ON m.world_id=owner.world_id AND m.player_id=owner.player_id AND m.status='ACTIVE'
    JOIN ppw_promotions p ON p.world_id=c.world_id AND p.promotion_id=c.promotion_id AND p.lifecycle='ACTIVE'
    WHERE c.world_id=$1 AND c.promotion_id=$2 AND c.contract_id=$3
     AND c.status='SIGNED' AND c.family<>'ONE_OFF' AND c.contract_id NOT LIKE 'favour:%'
     AND (w.year-1)*52+w.week-1 BETWEEN c.start_week_index AND c.expires_week_index
   `,[input.worldId,input.promotionId,input.contractId,input.playerId]);
   if(!contract)throw new Error("Current contract unavailable or promotion access denied");
   const key=[input.worldId,input.promotionId,input.contractId,input.playerId,contract.start_week_index];
   if(!input.letExpire){
    await tx.query(`DELETE FROM ppw_contract_expiry_instructions
     WHERE world_id=$1 AND promotion_id=$2 AND contract_id=$3
      AND owner_player_id=$4 AND source_start_week_index=$5`,key);
    return {contractId:input.contractId,letExpire:false,withdrawn:0};
   }
   if(contract.agreed)throw new Error("The next term is already signed or agreed");
   // Use the ordinary withdrawal states. Rival bids and date requests are
   // independent negotiations and stay in place.
   const [receipt]=await tx.query<{withdrawn:number}>(`
    WITH instruction AS (
     INSERT INTO ppw_contract_expiry_instructions
      (world_id,promotion_id,contract_id,owner_player_id,source_start_week_index)
     VALUES ($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING
    ), queued AS (
     UPDATE ppw_delegated_contract_renewals SET status='WITHDRAWN'
     WHERE world_id=$1 AND promotion_id=$2 AND contract_id=$3
      AND source_start_week_index=$5 AND status='QUEUED' RETURNING 1
    ), proposals AS (
     UPDATE ppw_contract_renewal_proposals SET status='WITHDRAWN',withdrawn_for_expiry=true
     WHERE world_id=$1 AND promotion_id=$2 AND contract_id=$3 AND status='PENDING'
     RETURNING 1
    ), offers AS (
     UPDATE ppw_contract_offers SET status='WITHDRAWN'
     WHERE world_id=$1 AND promotion_id=$2 AND source_contract_id=$3 AND status='PENDING'
     RETURNING 1
    )
    SELECT ((SELECT count(*) FROM queued)+(SELECT count(*) FROM proposals)
     +(SELECT count(*) FROM offers))::integer AS withdrawn
   `,key);
   return {contractId:input.contractId,letExpire:true,withdrawn:receipt!.withdrawn};
  },
 });
}
