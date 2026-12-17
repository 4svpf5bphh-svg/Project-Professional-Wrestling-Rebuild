import {randomUUID} from "node:crypto";
import type {SqlRows} from "./world-operations.js";
import type {ShowTier} from "../domain/legacy-show-economics.js";
import {STAFF_ROLES,type StaffRole} from "../domain/world-staff.js";
import {STAFF_ALUMNI_SELECT,worldStaffWithAlumni} from "../domain/alumni-staff-catalog.js";
import {TIER_STAFF_TARGETS} from "../domain/staff-coverage.js";
import {seededPromotionRank} from "../domain/resource-arbitration.js";

const HUMAN_RESERVE_FLOOR:Record<StaffRole,number>={
 TALENT_MANAGER:2,
 ROAD_AGENT:4,
 MEDICAL:4,
 CREATIVE:4,
 COMMENTATOR:4,
 REFEREE:4,
 PRODUCTION:4,
 TRAINER:4,
 SCOUT:4,
};

type AiPromoRow={
 promotion_id:string;
 tier:ShowTier;
 cash:string|number;
 financial_distress:string|null;
 weekly_media_income:string|number|null;
 weekly_sponsor_income:string|number|null;
 weekly_fixed_overhead:string|number|null;
};

type ActiveEmpRow={
 employment_id:string;
 promotion_id:string;
 staff_id:string;
 role:StaffRole;
 role_slot:number;
 weekly_salary:string|number;
 expires_week_index:number;
 morale:number;
};

/** Batched 4-weekly AI staffing parity pass running inside certified World rollover
 * after sealed human staff offers settle. Never outbids pending human offers and
 * preserves a guaranteed human reserve floor per role.
 */
export async function settleAiStaffCoverage(
 tx:SqlRows,
 worldId:string,
 year:number,
 week:number,
 worldSeed:string,
 opening=false,
):Promise<{renewed:number;hired:number}>{
 const weekIndex=(year-1)*52+week-1;
 if(!opening&&(weekIndex+1)%4!==0)return {renewed:0,hired:0};

 const [state]=await tx.query<{
  legacy_ids:string[];
  alumni:unknown[];
  promotions:AiPromoRow[];
  employments:ActiveEmpRow[];
  pending_staff_ids:string[];
 }>(`
  SELECT
   ARRAY(SELECT staff_id FROM ppw_staff_legacy_identities WHERE world_id=$1) AS legacy_ids,
   COALESCE((SELECT jsonb_agg(to_jsonb(member)) FROM (
    ${STAFF_ALUMNI_SELECT} WHERE a.world_id=$1 ORDER BY a.person_id
   ) member),'[]'::jsonb) AS alumni,
   COALESCE((
    SELECT jsonb_agg(jsonb_build_object(
     'promotion_id',p.promotion_id,'tier',p.tier,'cash',p.cash,
     'financial_distress',p.financial_distress,
     'weekly_media_income',p.weekly_media_income,
     'weekly_sponsor_income',p.weekly_sponsor_income,
     'weekly_fixed_overhead',p.weekly_fixed_overhead
    ) ORDER BY p.promotion_id)
    FROM ppw_promotions p
    WHERE p.world_id=$1 AND p.management_mode='AI' AND p.lifecycle='ACTIVE'
     AND p.tier IN ('RISING','NATIONAL','GLOBAL')
     AND p.weekly_media_income IS NOT NULL
     AND NOT EXISTS(
      SELECT 1 FROM ppw_promotion_controls c
      WHERE c.world_id=p.world_id AND c.promotion_id=p.promotion_id AND c.active
     )
   ),'[]'::jsonb) AS promotions,
   COALESCE((
    SELECT jsonb_agg(jsonb_build_object(
     'employment_id',e.employment_id,'promotion_id',e.promotion_id,
     'staff_id',e.staff_id,'role',e.role,'role_slot',e.role_slot,
     'weekly_salary',e.weekly_salary,'expires_week_index',e.expires_week_index,
     'morale',e.morale
    ) ORDER BY e.promotion_id,e.role,e.role_slot)
    FROM ppw_staff_employments e
    WHERE e.world_id=$1 AND e.status='ACTIVE'
   ),'[]'::jsonb) AS employments,
   ARRAY(
    SELECT b.staff_id FROM ppw_sealed_staff_offers b
    WHERE b.world_id=$1 AND b.status='PENDING'
   ) AS pending_staff_ids
 `, [worldId]);

 if(!state||!state.promotions.length)return {renewed:0,hired:0};

 const catalog=worldStaffWithAlumni(worldSeed,state.legacy_ids??[],state.alumni??[]);
 const taken=new Set<string>([
  ...(state.employments??[]).map(e=>e.staff_id),
  ...(state.pending_staff_ids??[]),
 ]);
 const freeByRole=new Map<StaffRole, typeof catalog>();
 for(const role of STAFF_ROLES){
  freeByRole.set(role,catalog.filter(member=>member.role===role&&!taken.has(member.staffId)));
 }

 const activeByPromo=new Map<string, ActiveEmpRow[]>();
 for(const emp of state.employments??[]){
  const list=activeByPromo.get(emp.promotion_id)??[];
  list.push(emp);
  activeByPromo.set(emp.promotion_id,list);
 }

 const renewals:{employment_id:string;promotion_id:string;staff_id:string;weekly_salary:number;new_expiry:number}[]=[];
 const hires:{
  employment_id:string;staff_id:string;promotion_id:string;role:StaffRole;
  role_slot:number;weekly_salary:number;morale:number;
 }[]=[];

 const nextWeekIndex=opening?0:weekIndex+1;
 const rankContext={worldId,worldSeed,year,week};

 for(const promo of state.promotions){
  if(promo.financial_distress!=="HEALTHY")continue;
  const cash=Number(promo.cash);
  const netBase=Number(promo.weekly_media_income??0)+Number(promo.weekly_sponsor_income??0)-Number(promo.weekly_fixed_overhead??0);
  const myStaff=activeByPromo.get(promo.promotion_id)??[];
  let payroll=myStaff.reduce((sum,e)=>sum+Number(e.weekly_salary),0);

  for(const emp of opening?[]:myStaff){
   const salary=Number(emp.weekly_salary);
   if(emp.expires_week_index<=weekIndex+4&&cash>=Math.max(25_000,salary*12)){
    renewals.push({
     employment_id:emp.employment_id,
     promotion_id:promo.promotion_id,
     staff_id:emp.staff_id,
     weekly_salary:salary,
     new_expiry:nextWeekIndex+51,
    });
   }
  }

  const targets=TIER_STAFF_TARGETS[promo.tier];
  let hiredForPromo=0;
  for(const [role,requiredCount] of Object.entries(targets) as [StaffRole,number][]){
   if(opening?hires.length>=2||hiredForPromo>=1:hiredForPromo>=3)break;
   const required=requiredCount??0;
   if(required<=0)continue;
   const occupiedSlots=new Set(myStaff.filter(e=>e.role===role).map(e=>e.role_slot));
   for(let slot=1;slot<=required;slot++){
    if(opening?hires.length>=2||hiredForPromo>=1:hiredForPromo>=3)break;
    if(occupiedSlots.has(slot))continue;
    const pool=freeByRole.get(role)??[];
    if(pool.length<=HUMAN_RESERVE_FLOOR[role])break;
    const affordable=pool.filter(cand=>{
     const reserve=Math.max(25_000,cand.weeklySalary*12);
     const marginAfter=netBase-(payroll+cand.weeklySalary);
     return cash>=reserve&&marginAfter> -Math.max(15_000,cash*0.015);
    });
    if(!affordable.length)continue;
    const ranked=affordable.map(cand=>({
     cand,
     key:seededPromotionRank("ppw-ai-staff-v1",rankContext,`${role}:${slot}`,cand.staffId,promo.promotion_id),
    })).sort((a,b)=>a.key.localeCompare(b.key)||a.cand.staffId.localeCompare(b.cand.staffId));
    const chosen=ranked[0]!.cand;
    freeByRole.set(role,pool.filter(c=>c.staffId!==chosen.staffId));
    taken.add(chosen.staffId);
    occupiedSlots.add(slot);
    payroll+=chosen.weeklySalary;
    hiredForPromo++;
    hires.push({
     employment_id:opening?"opening-staff:"+promo.promotion_id+":"+role+":"+slot:"ai-staff-"+randomUUID(),
     staff_id:chosen.staffId,
     promotion_id:promo.promotion_id,
     role,
     role_slot:slot,
     weekly_salary:chosen.weeklySalary,
     morale:68,
    });
   }
  }
 }

 if(renewals.length){
  await tx.query(`
   WITH renewed AS (
    UPDATE ppw_staff_employments e SET
     expires_week_index=x.new_expiry,
     term_weeks=52,
     morale=least(100,e.morale+3)
    FROM jsonb_to_recordset($2::jsonb) x(
     employment_id text,promotion_id text,staff_id text,weekly_salary bigint,new_expiry integer)
    WHERE e.world_id=$1 AND e.employment_id=x.employment_id AND e.status='ACTIVE'
    RETURNING e.promotion_id,e.staff_id,e.employment_id,e.weekly_salary,e.term_weeks
   )
   INSERT INTO ppw_ledger_events(world_id,year,week,event_type,payload)
   SELECT $1,$3,$4,'STAFF_RENEWED',jsonb_build_object(
    'promotionId',promotion_id,'staffId',staff_id,'employmentId',employment_id,
    'weeklySalary',weekly_salary,'termWeeks',term_weeks)
   FROM renewed`,
   [worldId,JSON.stringify(renewals),year,week]);
 }

 if(hires.length){
  await tx.query(`
   WITH signed AS (
    INSERT INTO ppw_staff_employments(
     world_id,employment_id,staff_id,promotion_id,role,role_slot,
     status,weekly_salary,start_week_index,term_weeks,expires_week_index,morale)
    SELECT $1,x.employment_id,x.staff_id,x.promotion_id,x.role,x.role_slot,
     'ACTIVE',x.weekly_salary,$2,52,$3,x.morale
    FROM jsonb_to_recordset($4::jsonb) x(
     employment_id text,staff_id text,promotion_id text,role text,
     role_slot smallint,weekly_salary bigint,morale smallint)
    ON CONFLICT DO NOTHING
    RETURNING promotion_id,staff_id,employment_id,role,role_slot,weekly_salary,term_weeks
   )
   INSERT INTO ppw_ledger_events(world_id,year,week,event_type,payload)
   SELECT $1,$5,$6,'STAFF_HIRED',jsonb_build_object(
    'promotionId',promotion_id,'staffId',staff_id,'employmentId',employment_id,
    'role',role,'roleSlot',role_slot,'weeklySalary',weekly_salary,'termWeeks',term_weeks)
   FROM signed`,
   [worldId,nextWeekIndex,nextWeekIndex+51,JSON.stringify(hires),year,week]);
 }

 return {renewed:renewals.length,hired:hires.length};
}
