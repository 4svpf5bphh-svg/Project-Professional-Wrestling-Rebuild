import {effectiveHouseStyle,HOUSE_STYLE_WEEKS,readHouseStyle,type HouseStyleTransition}
 from "../domain/promotion-house-style.js";
import type {TransactionPool} from "./transaction.js";
import {applyWorldCommand} from "./world-commands.js";

export function setPromotionHouseStyle(pool:TransactionPool,input:{
 worldId:string;promotionId:string;playerId:string;requestId:string;expectedRevision:number;style:unknown;
}){
 const target=readHouseStyle(input.style);
 return applyWorldCommand(pool,{...input,commandType:"SET_PROMOTION_HOUSE_STYLE",requiresOpenWeek:true,
  execute:async tx=>{
   const [owner]=await tx.query<{week_index:number;house_style:HouseStyleTransition|null}>(`
    SELECT (w.year-1)*52+w.week-1 AS week_index,p.house_style FROM ppw_worlds w
    JOIN ppw_promotion_controls c ON c.world_id=w.world_id AND c.active
     AND c.promotion_id=$2 AND c.player_id=$3
    JOIN ppw_memberships m ON m.world_id=c.world_id AND m.player_id=c.player_id AND m.status='ACTIVE'
    JOIN ppw_promotions p ON p.world_id=c.world_id AND p.promotion_id=c.promotion_id AND p.lifecycle='ACTIVE'
    WHERE w.world_id=$1`,[input.worldId,input.promotionId,input.playerId]);
   if(!owner)throw Error("Only your promotion can set its house style");
   if(owner.house_style&&owner.week_index-owner.house_style.week<HOUSE_STYLE_WEEKS)
    throw Error("The previous house style is still taking hold");
   const style={from:effectiveHouseStyle(owner.house_style,owner.week_index),
    target,week:owner.week_index};
   await tx.query("UPDATE ppw_promotions SET house_style=$3::jsonb WHERE world_id=$1 AND promotion_id=$2",
    [input.worldId,input.promotionId,JSON.stringify(style)]);
   return style;
  }});
}
