import type {SqlRows} from "./world-operations.js";

// Genesis claims establish active controls without changing the imported AI mode.
export const humanPartnerManagersSql=(world:string)=>`
 SELECT controller.promotion_id,controller.player_id,controlled.name
 FROM ppw_promotion_controls controller
 JOIN ppw_memberships member ON member.world_id=controller.world_id AND member.player_id=controller.player_id AND member.status='ACTIVE'
 JOIN ppw_promotions controlled ON controlled.world_id=controller.world_id AND controlled.promotion_id=controller.promotion_id
 WHERE controller.world_id=${world} AND controller.active AND controlled.lifecycle='ACTIVE'
 ORDER BY controller.promotion_id COLLATE "C" LIMIT 3`;

export type PartnerScope={worldId:string;promotionId:string;playerId:string};
export async function readHumanPartners(tx:SqlRows,scope:PartnerScope){
 const rows=await tx.query<{promotion_id:string;player_id:string;name:string;
  week_index:number;revision:number;open:boolean}>(`
  SELECT owners.*,w.revision::double precision AS revision,
   (w.year-1)*52+w.week-1 AS week_index,
   w.phase='OPEN' AND w.next_lock_at>clock_timestamp() AS open
  FROM ppw_worlds w CROSS JOIN LATERAL (${humanPartnerManagersSql("w.world_id")}) owners
  WHERE w.world_id=$1`,[scope.worldId]);
 const own=rows.find(r=>r.promotion_id===scope.promotionId&&r.player_id===scope.playerId);
 if(!own)throw Error("Only your active human promotion can use Promoter Relations");
 const partner=rows.length===2?rows.find(r=>r!==own):undefined;
 return {own,partner};
}

export function exactHumanPartnershipSql(pact:string){
 return `EXISTS(SELECT 1 FROM (${humanPartnerManagersSql(pact+".world_id")}) owners
  HAVING count(*)=2 AND bool_or(owners.promotion_id=${pact}.promotion_a AND owners.player_id=${pact}.manager_a)
   AND bool_or(owners.promotion_id=${pact}.promotion_b AND owners.player_id=${pact}.manager_b))`;
}
