import {publishPromoterWeek} from "../../src/db/promoter-dialogue.js";
import {withWorldTransaction,type TransactionPool} from "../../src/db/transaction.js";
import type {SqlRows} from "../../src/db/world-operations.js";
import {promotionId,rivalPromotionId} from "./milestone8-local-world.js";

export const pressAiA="rival-2";
export const pressAiB="rival-3";

export async function seedPressTopics(tx:SqlRows,world:string,week:number,subjects:readonly string[]){
 await tx.query("INSERT INTO ppw_world_news_weeks(world_id,year,week) VALUES($1,1,$2) ON CONFLICT DO NOTHING",[world,week]);
 await tx.query(`
  INSERT INTO ppw_world_news_items(world_id,year,week,story_key,desk,certainty,promotion_id,promotion_name,title,summary,source_kind)
  SELECT $1,1,$2,'breakthrough:'||p.promotion_id,'OFFICIAL','CONFIRMED',p.promotion_id,p.name,
   p.name||' celebrates a breakout','The certified broadcast featured a breakout performance for '||p.name||'.','EVENT'
  FROM ppw_promotions p WHERE p.world_id=$1 AND p.promotion_id=ANY($3::text[])
  ON CONFLICT DO NOTHING`,[world,week,subjects]);
}
export async function closePressFixtureWeek(pool:TransactionPool,world:string,week:number,subjects:readonly string[],updating=false){
 await withWorldTransaction(pool,async tx=>{
  await seedPressTopics(tx,world,week,subjects);
  await publishPromoterWeek(tx,{worldId:world,year:1,week});
  await tx.query(`UPDATE ppw_worlds SET week=$2+1,phase=$3,
   next_lock_at=clock_timestamp()+interval '1 hour',revision=revision+1 WHERE world_id=$1`,[world,week,updating?"UPDATING":"OPEN"]);
  if(updating)await tx.query(`
   INSERT INTO ppw_world_update_runs(world_id,year,week,state,public_state,public_claim_token,public_claim_until)
   VALUES($1,1,$2,'ACTIVE','PROCESSING',$3,clock_timestamp()+interval '10 minutes')`,[world,week,"fixture-lease-"+week]);
 });
}
export const firstPressSubjects=[promotionId,rivalPromotionId];
