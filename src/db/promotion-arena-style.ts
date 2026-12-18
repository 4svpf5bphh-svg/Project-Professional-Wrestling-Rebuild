import {readArenaStyle} from "../domain/arena-style.js";
import type {TransactionPool} from "./transaction.js";
import {applyWorldCommand} from "./world-commands.js";

/** Cosmetic only. The wrestling blend and its eight-week transition stay independent. */
export function setPromotionArenaStyle(pool:TransactionPool,input:{
 worldId:string;promotionId:string;playerId:string;requestId:string;expectedRevision:number;style:unknown;
}){
 const style=readArenaStyle(input.style);
 return applyWorldCommand(pool,{...input,commandType:"SET_PROMOTION_ARENA_STYLE",requiresOpenWeek:true,
  execute:async tx=>{
   const updated=await tx.query(`UPDATE ppw_promotions p SET arena_style=$4::jsonb
    FROM ppw_promotion_controls c JOIN ppw_memberships m
     ON m.world_id=c.world_id AND m.player_id=c.player_id AND m.status='ACTIVE'
    WHERE p.world_id=$1 AND p.promotion_id=$2 AND p.lifecycle='ACTIVE'
     AND c.world_id=p.world_id AND c.promotion_id=p.promotion_id AND c.active AND c.player_id=$3
    RETURNING p.promotion_id`,[input.worldId,input.promotionId,input.playerId,JSON.stringify(style)]);
   if(updated.length!==1)throw Error("Only your promotion can set its arena appearance");
   return style;
  }});
}
