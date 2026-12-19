import type {SqlRows} from "./world-operations.js";
import {lockAccessAccount,unsuspendedSql} from "./world-access-authorization.js";

export type PartnerScope={worldId:string;promotionId:string;playerId:string;partnerPromotionId?:string};

// Genesis claims establish active controls without changing the imported AI mode.
export async function readHumanPartners(tx:SqlRows,scope:PartnerScope){
 const rows=await tx.query<{promotion_id:string;player_id:string;name:string;
  week_index:number;revision:number;open:boolean;available:boolean}>(`
  SELECT c.promotion_id,c.player_id,p.name,w.revision::double precision AS revision,
   (w.year-1)*52+w.week-1 AS week_index,
   w.phase='OPEN' AND w.next_lock_at>clock_timestamp() AS open,
   ${unsuspendedSql("c.world_id","c.player_id")} AS available
  FROM ppw_worlds w JOIN ppw_promotion_controls c USING(world_id)
  JOIN ppw_memberships m ON (m.world_id,m.player_id)=(c.world_id,c.player_id) AND m.status='ACTIVE'
  JOIN ppw_promotions p ON (p.world_id,p.promotion_id)=(c.world_id,c.promotion_id) AND p.lifecycle='ACTIVE'
  WHERE w.world_id=$1 AND c.active ORDER BY c.promotion_id LIMIT 6`,[scope.worldId]);
 const own=rows.find(r=>r.promotion_id===scope.promotionId&&r.player_id===scope.playerId&&r.available);
 if(!own)throw Error("Only your active human promotion can use Promoter Relations");
 const others=rows.filter(r=>r!==own);
 const partners=others.filter(r=>r.available);
 const partner=scope.partnerPromotionId?partners.find(r=>r.promotion_id===scope.partnerPromotionId):
  partners.length===1?partners[0]:undefined;
 return {own,partner,partners,others};
}

export const partnerLabel=(p:{promotion_id:string;name:string})=>({id:p.promotion_id,name:p.name});

export async function lockActivePartner(tx:SqlRows,scope:PartnerScope,partner:{player_id:string;promotion_id:string}){
 await lockAccessAccount(tx,{worldId:scope.worldId,playerId:partner.player_id});
 const [row]=await tx.query<{available:boolean}>(`
  SELECT ${unsuspendedSql("$1","$2")} AS available
  FROM ppw_promotion_controls c JOIN ppw_memberships m USING(world_id,player_id)
  WHERE c.world_id=$1 AND c.player_id=$2 AND c.promotion_id=$3 AND c.active AND m.status='ACTIVE'`,
  [scope.worldId,partner.player_id,partner.promotion_id]);
 if(!row?.available)throw Error("Choose an active human partner");
}

/** The agreed parties and their retained controls are sufficient for signed
 * obligations. Unsigned decisions additionally require both active managers. */
export function exactHumanPartnershipSql(pact:string,requireAvailable="false"){
 const party=(side:"a"|"b")=>`EXISTS(SELECT FROM ppw_promotion_controls c
  JOIN ppw_memberships m USING(world_id,player_id)
  JOIN ppw_promotions controlled USING(world_id,promotion_id)
  WHERE (c.world_id,c.promotion_id,c.player_id)=(${pact}.world_id,${pact}.promotion_${side},${pact}.manager_${side})
   AND c.active AND m.status='ACTIVE' AND controlled.lifecycle='ACTIVE'
   AND (NOT (${requireAvailable}) OR ${unsuspendedSql("c.world_id","c.player_id")}))`;
 return `(${party("a")} AND ${party("b")})`;
}

export const partnershipActorSql=(pact:string,promotion:string,player:string)=>`
 ((${pact}.promotion_a,${pact}.manager_a)=(${promotion},${player}) OR
  (${pact}.promotion_b,${pact}.manager_b)=(${promotion},${player}))`;

export const jointFinalConsentSql=(joint:string)=>`coalesce(
 ${joint}.approved_a AND ${joint}.approved_b AND ${joint}.confirmed_a=${joint}.card_version
 AND ${joint}.confirmed_b=${joint}.card_version,false)`;

export interface UpcomingSharedSupershow{name:string;status:"NEGOTIATING"|"SUBMITTED";year:number;week:number;partnerName:string|null}
/** MPR11.8: the player's next agreed joint supershow from the given week on,
 * as one jsonb value, so Home, Planner and Calendar show it before its week. */
export const upcomingSharedSupershowSql=(world:string,promotion:string,player:string,year:string,week:string)=>`(
 SELECT jsonb_build_object('name',j.name,'status',j.status,'year',j.year,'week',j.week,
  'partnerName',(SELECT other.name FROM ppw_promotions other WHERE other.world_id=j.world_id
   AND other.promotion_id=CASE WHEN j.promotion_a=${promotion} THEN j.promotion_b ELSE j.promotion_a END))
 FROM ppw_shared_supershows j
 WHERE j.world_id=${world} AND (j.year,j.week)>=(${year},${week})
  AND j.status IN ('NEGOTIATING','SUBMITTED')
  AND (j.promotion_a=${promotion} AND j.manager_a=${player}
   OR j.promotion_b=${promotion} AND j.manager_b=${player})
  AND ${exactHumanPartnershipSql("j")}
 ORDER BY j.year,j.week LIMIT 1)`;
