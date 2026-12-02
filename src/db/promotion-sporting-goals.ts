import type {TransactionPool} from "./transaction.js";
import {applyWorldCommand} from "./world-commands.js";

export type SportingGoalKind="TV"|"GATE";
export function setSportingGoal(pool:TransactionPool,input:{
 worldId:string;promotionId:string;playerId:string;requestId:string;expectedRevision:number;
 goal:SportingGoalKind|null;targetWeeks:number;
}){
 if(input.goal!==null&&(!["TV","GATE"].includes(input.goal)||
  !Number.isInteger(input.targetWeeks)||input.targetWeeks<1||input.targetWeeks>13))
  throw new Error("Choose a goal of 1 to 13 qualifying weeks");
 return applyWorldCommand(pool,{...input,commandType:"SET_SPORTING_GOAL",requiresOpenWeek:true,
  execute:async tx=>{
   const [owner]=await tx.query<{week_index:number}>(`
    SELECT (w.year-1)*52+w.week-1 AS week_index FROM ppw_worlds w
    JOIN ppw_promotion_controls c ON c.world_id=w.world_id AND c.active
     AND c.promotion_id=$2 AND c.player_id=$3
    JOIN ppw_memberships m ON m.world_id=c.world_id AND m.player_id=c.player_id AND m.status='ACTIVE'
    JOIN ppw_promotions p ON p.world_id=c.world_id AND p.promotion_id=c.promotion_id AND p.lifecycle='ACTIVE'
    WHERE w.world_id=$1`,[input.worldId,input.promotionId,input.playerId]);
   if(!owner)throw new Error("Only your promotion can set a sporting goal");
   if(input.goal===null)await tx.query(`DELETE FROM ppw_promotion_sporting_goals
    WHERE world_id=$1 AND promotion_id=$2`,[input.worldId,input.promotionId]);
   else await tx.query(`
    INSERT INTO ppw_promotion_sporting_goals(world_id,promotion_id,goal,start_week_index,target_weeks)
    VALUES($1,$2,$3,$4,$5) ON CONFLICT(world_id,promotion_id) DO UPDATE SET
     goal=excluded.goal,start_week_index=excluded.start_week_index,target_weeks=excluded.target_weeks
   `,[input.worldId,input.promotionId,input.goal,owner.week_index,input.targetWeeks]);
   return {goal:input.goal,startWeekIndex:owner.week_index};
  }});
}
