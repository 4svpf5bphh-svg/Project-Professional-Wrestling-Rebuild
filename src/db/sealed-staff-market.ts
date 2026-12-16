import {unsuspendedSql} from "./world-access-authorization.js";
import {seededPromotionRank} from "../domain/resource-arbitration.js";
import type {StaffRole} from "../domain/world-staff.js";
import type {SqlRows} from "./world-operations.js";

export type StaffMarketReceipt={
 staffId:string;name:string;role:StaffRole;roleSlot?:number;weeklySalary:number;termWeeks:52|104;
 weekIndex:number;status:"PENDING"|"SIGNED"|"UNAVAILABLE"|"EXPIRED";
};

/** Another configured owner still gets a fair bid window during an absence. */
export const sharedManagerMarketSql=`EXISTS(
 SELECT FROM ppw_promotion_controls rival
 JOIN ppw_promotions company ON company.world_id=rival.world_id
  AND company.promotion_id=rival.promotion_id AND company.lifecycle='ACTIVE'
 WHERE rival.world_id=w.world_id AND rival.active AND rival.player_id<>$2)`;

export async function settleSealedStaffOffers(tx:SqlRows,worldId:string,year:number,week:number,founding=false){
 const index=(year-1)*52+week-1;
 // Run once in the certified rollover after payroll and staff expiry.
 // Terms and offer results are only loaded for this World's pending bid batch.
 const pending=await tx.query<{offer_id:string;promotion_id:string;staff_id:string;
  role:StaffRole;role_slot:number;weekly_salary:number;term_weeks:number;morale:number;eligible:boolean;world_seed:string}>(`
  SELECT b.offer_id,b.promotion_id,b.staff_id,b.role,b.role_slot,b.weekly_salary::integer,
   b.term_weeks,b.morale,w.seed::text AS world_seed,(b.week_index=$2 AND p.lifecycle='ACTIVE'
   AND EXISTS(SELECT FROM ppw_promotion_controls c
    JOIN ppw_memberships m ON m.world_id=c.world_id AND m.player_id=c.player_id AND m.status='ACTIVE'
    WHERE c.world_id=b.world_id AND c.promotion_id=b.promotion_id AND c.player_id=b.player_id AND c.active
     AND (NOT $3::boolean OR EXISTS(SELECT FROM ppw_founding_promotions f
      WHERE (f.world_id,f.promotion_id,f.player_id,f.tenure_id)=(c.world_id,c.promotion_id,c.player_id,c.tenure_id))))
   AND NOT EXISTS(SELECT FROM ppw_staff_employments e
    WHERE e.world_id=b.world_id AND e.status='ACTIVE'
     AND (e.staff_id=b.staff_id OR (e.promotion_id=b.promotion_id AND e.role=b.role AND e.role_slot=b.role_slot)))
   AND p.cash>=4*(SELECT sum(other.weekly_salary) FROM ppw_sealed_staff_offers other
    WHERE other.world_id=b.world_id AND other.promotion_id=b.promotion_id
     AND other.week_index=b.week_index AND other.status='PENDING')) AS eligible
  FROM ppw_sealed_staff_offers b
  JOIN ppw_worlds w ON w.world_id=b.world_id
  LEFT JOIN ppw_promotions p ON p.world_id=b.world_id AND p.promotion_id=b.promotion_id
  WHERE b.world_id=$1 AND b.status='PENDING' AND b.week_index<=$2
   AND ${unsuspendedSql("b.world_id","b.player_id")}
  ORDER BY b.staff_id,b.weekly_salary DESC,b.term_weeks DESC
  LIMIT 129`,[worldId,index,founding]);
 if(!pending.length){
  if(founding)await tx.query("UPDATE ppw_sealed_staff_offers SET status='UNAVAILABLE' WHERE world_id=$1 AND week_index=$2 AND status='PENDING'",[worldId,index]);
  return;
 }
 if(pending.length>128)throw new Error("Staff bid batch exceeded");
 const context={worldId,worldSeed:pending[0]!.world_seed,year,week};
 const ranked=pending.filter(offer=>offer.eligible).map(offer=>({
  ...offer,rank:seededPromotionRank("ppw-sealed-market-v1",context,"STAFF",offer.staff_id,offer.promotion_id)
 })).sort((a,b)=>a.staff_id.localeCompare(b.staff_id)||b.weekly_salary-a.weekly_salary||
  b.term_weeks-a.term_weeks||a.rank.localeCompare(b.rank));
 const winners=new Set<string>();
 const filledSlots=new Set<string>();
 const awards=ranked.filter(offer=>{
  const slotKey=`${offer.promotion_id}:${offer.role}:${offer.role_slot}`;
  if(winners.has(offer.staff_id)||filledSlots.has(slotKey))return false;
  winners.add(offer.staff_id);
  filledSlots.add(slotKey);
  return true;
 });
 if(awards.length)await tx.query(`
  WITH signed AS (
   INSERT INTO ppw_staff_employments(world_id,employment_id,staff_id,promotion_id,
    role,role_slot,status,weekly_salary,start_week_index,term_weeks,expires_week_index,morale)
   SELECT $1,offer_id,staff_id,promotion_id,role,role_slot,'ACTIVE',weekly_salary,$4+CASE WHEN $6::boolean THEN 0 ELSE 1 END,
    term_weeks,$4+term_weeks-CASE WHEN $6::boolean THEN 1 ELSE 0 END,morale
   FROM jsonb_to_recordset($5::jsonb) AS award(offer_id text,promotion_id text,
    staff_id text,role text,role_slot smallint,weekly_salary bigint,term_weeks integer,morale smallint)
   ON CONFLICT DO NOTHING
   RETURNING employment_id,promotion_id,staff_id,role,role_slot,weekly_salary,term_weeks
  )
  INSERT INTO ppw_ledger_events(world_id,year,week,event_type,payload)
  SELECT $1,$2,$3,'STAFF_HIRED',jsonb_build_object(
   'promotionId',promotion_id,'staffId',staff_id,'employmentId',employment_id,
   'role',role,'roleSlot',role_slot,'weeklySalary',weekly_salary,'termWeeks',term_weeks)
  FROM signed`,[worldId,year,week,index,JSON.stringify(awards),founding]);
 await tx.query(`
  UPDATE ppw_sealed_staff_offers b SET status=CASE WHEN offer_id=ANY($3::text[]) THEN 'SIGNED'
   WHEN week_index<$2 THEN 'EXPIRED' ELSE 'UNAVAILABLE' END
  WHERE world_id=$1 AND week_index<=$2 AND status='PENDING'
   AND ($4::boolean OR ${unsuspendedSql("b.world_id","b.player_id")})`,
  [worldId,index,awards.map(award=>award.offer_id),founding]);
}
