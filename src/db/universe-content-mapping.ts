/** Reusable, gated, reversible content mapping applicator for ppw_show_series.
 *
 * Strictly updates ONLY uncustomized generic show series display names in
 * ppw_show_series when explicitly approved. Never modifies user-authored names,
 * booked/confirmed drafts, completed show history, broadcast deals, cadence,
 * anchor weeks, PPV eligibility or finances.
 */
import {withWorldTransaction,type TransactionPool} from "./transaction.js";
import {
 CANONICAL_PROMOTION_PROPOSALS,
 planPromotionSeriesContentMapping,
 UNIVERSE_CONTENT_MAPPING_APPROVED,
 type PlannedSeriesRename,
 type PromotionContentProposal
} from "../domain/universe-content-mapping.js";

export interface ApplyContentMappingInput{
 worldId:string;
 /** Explicit operator/test approval flag. Must also pass live gate unless dryRun=true or allowTestOverride=true. */
 approved:boolean;
 dryRun?:boolean;
 allowTestOverride?:boolean;
 promotionIds?:readonly string[];
 proposals?:readonly PromotionContentProposal[];
}

export interface ContentMappingResult{
 applied:boolean;
 dryRun:boolean;
 planned:PlannedSeriesRename[];
 updatedCount:number;
}

export async function applyApprovedSeriesContentMapping(
 pool:TransactionPool,
 input:ApplyContentMappingInput
):Promise<ContentMappingResult>{
 if(!input.worldId||input.worldId.length>200)throw new Error("Invalid world identity");
 const dryRun=Boolean(input.dryRun);
 if(!dryRun){
  if(!input.approved)throw new Error("Universe content mapping requires explicit owner approval");
  if(!UNIVERSE_CONTENT_MAPPING_APPROVED&&!input.allowTestOverride)
   throw new Error("Universe content mapping is gated off pending owner approval");
 }
 const proposals=input.proposals??CANONICAL_PROMOTION_PROPOSALS;
 return withWorldTransaction(pool,async tx=>{
  const world=await tx.query<{world_id:string}>(
   "SELECT world_id FROM ppw_worlds WHERE world_id=$1 FOR UPDATE",[input.worldId]);
  if(world.length!==1)throw new Error("World not found");
  const rows=await tx.query<{
   promotion_id:string;series_id:string;name:string;
   event_type:"REGULAR"|"MAJOR";active:boolean;cadence_weeks:number;human_managed:boolean;canonical_name:string;
  }>(`
   SELECT s.promotion_id,s.series_id,s.name,s.event_type,s.active,s.cadence_weeks,p.name AS canonical_name,
    EXISTS(SELECT 1 FROM ppw_promotion_controls c
     WHERE c.world_id=s.world_id AND c.promotion_id=s.promotion_id AND c.active) AS human_managed
   FROM ppw_show_series s JOIN ppw_promotions p USING(world_id,promotion_id)
   WHERE s.world_id=$1
   ORDER BY s.promotion_id,s.series_id`,[input.worldId]);
  const byPromo=new Map<string,Array<(typeof rows)[number]>>();
  for(const row of rows){
   if(input.promotionIds?.length&&!input.promotionIds.includes(row.promotion_id))continue;
   if(row.human_managed||row.canonical_name!==proposals.find(p=>p.promotionId===row.promotion_id)?.canonicalName)continue;
   const list=byPromo.get(row.promotion_id)??[];
   list.push(row);byPromo.set(row.promotion_id,list);
  }
  const planned:PlannedSeriesRename[]=[];
  for(const [promotionId,list] of byPromo){
   planned.push(...planPromotionSeriesContentMapping(
    promotionId,
    list.map(r=>({seriesId:r.series_id,name:r.name,eventType:r.event_type,active:r.active,cadenceWeeks:r.cadence_weeks})),
    proposals
   ));
  }
  if(dryRun||!planned.length){
   return {applied:false,dryRun,planned,updatedCount:0};
  }
  let updatedCount=0;
  for(const step of planned){
   const updated=await tx.query<{series_id:string}>(`
    UPDATE ppw_show_series
    SET name=$4
    WHERE world_id=$1 AND promotion_id=$2 AND series_id=$3 AND name=$5 AND active
    RETURNING series_id`,
    [input.worldId,step.promotionId,step.seriesId,step.proposedName,step.previousName]);
   updatedCount+=updated.length;
  }
  return {applied:true,dryRun:false,planned,updatedCount};
 });
}

/** Exact reversible rollback of a previously applied series rename plan. */
export async function rollbackSeriesContentMapping(
 pool:TransactionPool,
 input:{worldId:string;plan:readonly PlannedSeriesRename[]}
):Promise<{revertedCount:number}>{
 if(!input.worldId||input.worldId.length>200)throw new Error("Invalid world identity");
 return withWorldTransaction(pool,async tx=>{
  let revertedCount=0;
  for(const step of input.plan){
   const reverted=await tx.query<{series_id:string}>(`
    UPDATE ppw_show_series
    SET name=$4
    WHERE world_id=$1 AND promotion_id=$2 AND series_id=$3 AND name=$5
    RETURNING series_id`,
    [input.worldId,step.promotionId,step.seriesId,step.previousName,step.proposedName]);
   revertedCount+=reverted.length;
  }
  return {revertedCount};
 });
}
