/** The exact original weekly payroll and recurring-finance postings.
 * Called exactly once from certified World advancement. Extracted so a
 * disposable multi-season test can exercise the same production SQL.
 * This adds no queries, stages or independent World advancement.
 */
import type {SqlRows} from "./world-operations.js";
import {merchandiseSale,type MerchandisePerformer} from "../domain/merchandise.js";
import {weekDateRangeSql} from "./week-date-sql.js";
import {crowdFollowingSql} from "./crowd-following.js";
export async function settleRecurringWorldFinances(
 tx:SqlRows,worldId:string,year:number,week:number,
){
 const weekIndex=(year-1)*52+week-1;
 if(!worldId||!Number.isSafeInteger(weekIndex)||weekIndex<0||
  week<1||week>52)throw new Error("Invalid weekly recurring finance context");
      // Original PPW charges wages even if limited dates are exhausted.
      // One grouped debit and ledger insert, regardless of roster size.
      const reach=await tx.query<{promotion_id:string;media_reach:number;exposure:number;performers:MerchandisePerformer[]}>(`
        WITH payroll AS (
          SELECT c.promotion_id,sum(c.weekly_guarantee)::bigint AS amount
          FROM ppw_contracts c JOIN ppw_promotions active_p
            ON active_p.world_id=c.world_id AND active_p.promotion_id=c.promotion_id
           WHERE c.world_id=$1 AND c.status='SIGNED'
            AND active_p.lifecycle NOT IN ('DORMANT','CLOSED')
            AND c.start_week_index<=$4 AND c.expires_week_index>=$4
          GROUP BY c.promotion_id
        ), charged AS (
          UPDATE ppw_promotions p SET cash=p.cash-payroll.amount
          FROM payroll WHERE p.world_id=$1 AND p.promotion_id=payroll.promotion_id
          RETURNING p.promotion_id,payroll.amount
        ), recorded_payroll AS (
         INSERT INTO ppw_ledger_events(world_id,year,week,event_type,payload)
         SELECT $1,$2,$3,'CONTRACT_GUARANTEE_PAID',
          jsonb_build_object('promotionId',promotion_id,'amount',amount)
         FROM charged
        ), prior_events AS MATERIALIZED (
         SELECT e.payload->>'promotionId' AS promotion_id,e.payload,
          ($4-((e.year-1)*52+e.week-1)) AS elapsed
         FROM ppw_ledger_events e JOIN ppw_worlds w ON w.world_id=e.world_id
         WHERE e.world_id=$1 AND w.show_economics_enabled
          AND e.event_type='SHOW_EVENT_ECONOMICS' AND e.payload ? 'merchandiseExposure'
          AND ${weekDateRangeSql("e","greatest(0,$4-4)","$4-1")}
         ORDER BY e.year DESC,e.week DESC,e.event_id LIMIT 1025
        ), reached AS (
         SELECT promotion_id,
          .18*max((payload->>'merchandiseExposure')::int*power(.68::float8,elapsed-1))+
          .07*avg((payload->>'merchandiseExposure')::int*power(.68::float8,elapsed-1)) AS exposure
         FROM prior_events GROUP BY promotion_id
        )
        SELECT p.promotion_id,p.media_reach,reached.exposure,
         coalesce(sellers.performers,'[]'::jsonb) AS performers
        FROM reached JOIN ppw_promotions p ON p.world_id=$1 AND p.promotion_id=reached.promotion_id
        LEFT JOIN LATERAL (
         SELECT jsonb_agg(jsonb_build_object('personId',person.person_id,
          'overness',coalesce(person.overness,coalesce(person.popularity,50)*.55+coalesce(person.momentum,50)*.45),
          'recognition',coalesce(person.recognition,50),'gimmickReception',coalesce(person.gimmick_reception,50),
          'momentum',coalesce(person.momentum,50),'recentFollowing',${crowdFollowingSql("fan","$4")})) AS performers
         FROM (
          SELECT item.seller->>'personId' AS person_id
          FROM prior_events event CROSS JOIN LATERAL jsonb_array_elements(event.payload->'merchandiseSellers') item(seller)
          WHERE event.promotion_id=p.promotion_id AND EXISTS (
           SELECT 1 FROM ppw_contracts c WHERE c.world_id=$1 AND c.promotion_id=p.promotion_id
            AND c.person_id=item.seller->>'personId' AND c.status='SIGNED'
            AND $4 BETWEEN c.start_week_index AND c.expires_week_index
          )
          GROUP BY item.seller->>'personId'
          ORDER BY sum((item.seller->>'amount')::int*power(.68::float8,event.elapsed-1)) DESC,person_id LIMIT 5
         ) eligible JOIN ppw_people person ON person.world_id=$1 AND person.person_id=eligible.person_id
          AND person.status<>'RETIRED'
         LEFT JOIN ppw_crowd_following fan ON (fan.world_id,fan.promotion_id,fan.person_id,fan.context)
           =($1,p.promotion_id,person.person_id,'MATCH')
        ) sellers ON true
        WHERE p.lifecycle NOT IN ('DORMANT','CLOSED') AND p.media_reach IS NOT NULL
        ORDER BY p.promotion_id LIMIT 129`,[worldId,year,week,weekIndex]);
      if(reach.length>128)throw new Error("Weekly merchandise promotion limit exceeded");
      const sales=reach.flatMap(company=>{
       const sale=merchandiseSale(company.exposure,company.media_reach,company.performers,"REMOTE");
       return sale.gross>0?[{promotion_id:company.promotion_id,...sale}]:[];
      });
      // Original packages/sim-core/src/finance.ts settles recurring media,
      // sponsors and overhead once per completed week, excluding dormant/
      // closed promotions. Only populated ORIGINAL economic profiles qualify;
      // NULL fixtures never receive fabricated finance values. One write
      // updates all promotions and records compact category totals, not a
      // historical financial-transaction row per category and promotion.
      await tx.query(`
        WITH staff AS (
         SELECT promotion_id,sum(weekly_salary)::bigint AS amount
         FROM ppw_staff_employments WHERE world_id=$1 AND status='ACTIVE'
          AND start_week_index<=$4 AND expires_week_index>=$4
         GROUP BY promotion_id
        ), sales AS (
         SELECT * FROM jsonb_to_recordset($5::jsonb) sale(promotion_id text,gross bigint,cost bigint,sellers jsonb)
        ), costs AS (
         SELECT p0.promotion_id,COALESCE(s.amount,0::bigint) AS staff_cost,
          coalesce(sales.gross,0) AS merchandise_gross,coalesce(sales.cost,0) AS merchandise_cost,sales.sellers
         FROM ppw_promotions p0 LEFT JOIN staff s ON s.promotion_id=p0.promotion_id
         LEFT JOIN sales ON sales.promotion_id=p0.promotion_id
         WHERE p0.world_id=$1
        ), credited AS (
         UPDATE ppw_promotions p SET
          cash=p.cash+p.weekly_media_income+p.weekly_sponsor_income
           -p.weekly_fixed_overhead-costs.staff_cost+costs.merchandise_gross-costs.merchandise_cost
         FROM costs WHERE p.world_id=$1 AND p.promotion_id=costs.promotion_id
           AND p.lifecycle NOT IN ('DORMANT','CLOSED')
           AND p.weekly_media_income IS NOT NULL
           AND p.weekly_sponsor_income IS NOT NULL
           AND p.weekly_fixed_overhead IS NOT NULL
         RETURNING p.promotion_id,p.weekly_media_income,p.weekly_sponsor_income,
           p.weekly_fixed_overhead,costs.staff_cost,costs.merchandise_gross,costs.merchandise_cost,costs.sellers
        )
        INSERT INTO ppw_ledger_events(world_id,year,week,event_type,payload)
         SELECT $1,$2,$3,'PROMOTION_RECURRING_FINANCES',
          jsonb_build_object('promotionId',promotion_id,
           'mediaIncome',weekly_media_income,'sponsorIncome',weekly_sponsor_income,
           'fixedOverhead',weekly_fixed_overhead,'staffCost',staff_cost,
           'net',weekly_media_income+weekly_sponsor_income-weekly_fixed_overhead-staff_cost+merchandise_gross-merchandise_cost)
          || CASE WHEN merchandise_gross>0 THEN jsonb_build_object('merchandiseGross',merchandise_gross,
           'merchandiseCost',merchandise_cost,'merchandiseSellers',sellers) ELSE '{}'::jsonb END
         FROM credited`,[worldId,year,week,weekIndex,JSON.stringify(sales)]);
}
