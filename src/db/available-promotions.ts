import {activeManagerCountSql,worldCapacitySql} from "./world-admission.js";
import {boardMandateTerms} from "./board-seasons.js";
import type {TransactionPool} from "./transaction.js";
import {withSqlClient} from "./postgres.js";

type WeeklyPosition={
 media:number;sponsor:number;overhead:number;payroll:number;health:string|null;
 mandate:string|null;target:number|null;qualified:number|null;week:number;
 expiring:number;broadcastEnd:number|null;airingDay:number|null;
};
export interface AvailablePromotion {
 weekly?:WeeklyPosition&{margin:number};
 id:string;name:string;tier:string;lifecycle:string;
 homeMarketName:string|null;rosterSize:number;
 standing:number;promotionCount:number;startingCash?:number;handover?:boolean;
 rosterHighlights:string[];championships:string[];broadcastNetwork:string|null;
}

/** Choosing a company is a one-shot, bounded read. The public home market and
 * comparison includes only eligible companies. A company with previous human
 * control keeps its finances private even when it becomes available again.
 * Claiming still rechecks eligibility and ownership in a World transaction.
 */
export async function listAvailablePromotions(
 pool:TransactionPool,worldId:string,afterId:string|null=null,limit=25,requireSeat=false,
):Promise<AvailablePromotion[]>{
 if(!worldId||worldId.length>200)throw new Error("Invalid World scope");
 if(!Number.isSafeInteger(limit)||limit<1||limit>50)
  throw new Error("Invalid page size");
 return withSqlClient(pool,async tx=>{
  const rows=await tx.query<{promotion_id:string;name:string;tier:string;
   position:WeeklyPosition|null;lifecycle:string;home_market_name:string|null;roster_size:number;
   standing:number;promotion_count:number;starting_cash:string|null;handover:boolean;
   roster_highlights:string[];championships:string[];broadcast_network:string|null}>(`
   WITH ranked AS (
    SELECT p.world_id,p.promotion_id,p.name,p.tier,p.lifecycle,p.home_market_id,
     p.takeover_eligibility,p.cash,p.weekly_media_income,p.weekly_sponsor_income,p.weekly_fixed_overhead,p.financial_distress,
     row_number() OVER(ORDER BY p.media_reach DESC NULLS LAST,p.name,p.promotion_id)::integer AS standing,
     count(*) OVER()::integer AS promotion_count
    FROM ppw_promotions p WHERE p.world_id=$1 AND p.lifecycle='ACTIVE'
   ), eligible AS (
    SELECT p.*,NOT EXISTS (SELECT 1 FROM ppw_promotion_controls previous
      WHERE previous.world_id=p.world_id AND previous.promotion_id=p.promotion_id) AS fresh FROM ranked p
    WHERE p.takeover_eligibility='STANDARD' AND p.promotion_id>$2
      AND ((SELECT preparation_week FROM ppw_worlds WHERE world_id=$1) IS NULL OR EXISTS(
       SELECT FROM ppw_founding_promotions f WHERE f.world_id=p.world_id AND f.promotion_id=p.promotion_id AND f.player_id IS NULL))
      ${requireSeat?`AND ${activeManagerCountSql("$1")}<${worldCapacitySql("$1")}`:""}
      AND NOT EXISTS (SELECT 1 FROM ppw_promotion_controls c
       WHERE c.world_id=p.world_id AND c.promotion_id=p.promotion_id AND c.active)
    ORDER BY p.promotion_id LIMIT $3
   )
   SELECT e.promotion_id,e.name,e.tier,e.lifecycle,m.name AS home_market_name,
    e.standing,e.promotion_count,roster.roster_size,roster.roster_highlights,
    (NOT e.fresh OR EXISTS (SELECT FROM ppw_completed_shows done
     WHERE done.world_id=e.world_id AND done.promotion_id=e.promotion_id)) AS handover,
    CASE WHEN e.fresh THEN e.cash END AS starting_cash,
    CASE WHEN e.fresh AND w.phase='OPEN' AND e.weekly_media_income IS NOT NULL
     AND e.weekly_sponsor_income IS NOT NULL AND e.weekly_fixed_overhead IS NOT NULL
     THEN jsonb_build_object('media',e.weekly_media_income,'sponsor',e.weekly_sponsor_income,
      'overhead',e.weekly_fixed_overhead,'week',w.week,'health',e.financial_distress,
      'payroll',roster.wages+coalesce((SELECT sum(emp.weekly_salary) FROM ppw_staff_employments emp
       WHERE emp.world_id=e.world_id AND emp.promotion_id=e.promotion_id AND emp.status='ACTIVE'
        AND (w.year-1)*52+w.week-1 BETWEEN emp.start_week_index AND emp.expires_week_index),0),
      'expiring',roster.expiring,'mandate',board.objective,'target',board.target_weeks,
      'qualified',board.qualified_weeks,'broadcastEnd',deal.end_week_index,'airingDay',deal.airing_day) END AS position,
    ARRAY(SELECT title.name FROM ppw_championships title
     WHERE title.world_id=e.world_id AND title.promotion_id=e.promotion_id AND title.status='ACTIVE'
     ORDER BY title.prestige DESC,title.championship_id LIMIT 3) AS championships,
    deal.offer_code AS broadcast_network
   FROM eligible e LEFT JOIN ppw_markets m
    ON m.world_id=e.world_id AND m.market_id=e.home_market_id
   JOIN ppw_worlds w ON w.world_id=e.world_id
   LEFT JOIN ppw_board_seasons board ON (board.world_id,board.promotion_id,board.year)=(e.world_id,e.promotion_id,w.year)
    AND board.status IN ('ACTIVE','TURNAROUND')
   LEFT JOIN ppw_commercial_deals deal ON deal.world_id=e.world_id AND deal.promotion_id=e.promotion_id
    AND deal.kind='BROADCAST' AND deal.status='ACTIVE'
    AND (w.year-1)*52+w.week-1 BETWEEN deal.start_week_index AND deal.end_week_index
   CROSS JOIN LATERAL (
    SELECT count(*) FILTER(WHERE person.status='ACTIVE')::integer AS roster_size,
     coalesce(sum(signed.wages),0) AS wages,count(*) FILTER(WHERE signed.expiring) AS expiring,
     (coalesce(array_agg(person.name ORDER BY person.popularity DESC NULLS LAST,person.name,person.person_id) FILTER(WHERE person.status='ACTIVE'),
       ARRAY[]::text[]))[1:3] AS roster_highlights
    FROM ppw_people person JOIN (
     SELECT contract.person_id,sum(contract.weekly_guarantee) AS wages,
      bool_or(contract.expires_week_index<(w.year-1)*52+w.week+3) AS expiring FROM ppw_contracts contract
     WHERE contract.world_id=e.world_id AND contract.promotion_id=e.promotion_id
      AND contract.status='SIGNED'
      AND (w.year-1)*52+w.week-1 BETWEEN contract.start_week_index AND contract.expires_week_index
    GROUP BY contract.person_id) signed ON signed.person_id=person.person_id
    WHERE person.world_id=e.world_id
   ) roster
   ORDER BY e.promotion_id
  `,[worldId,afterId??"",limit]);
  return rows.map(r=>({id:r.promotion_id,name:r.name,tier:r.tier,
   lifecycle:r.lifecycle,homeMarketName:r.home_market_name,
   rosterSize:r.roster_size,standing:r.standing,promotionCount:r.promotion_count,
   ...(r.handover?{handover:true}:{}),
   ...(r.starting_cash===null?{}:{startingCash:Number(r.starting_cash)}),
   ...(r.position?{weekly:{...r.position,
    margin:r.position.media+r.position.sponsor-r.position.overhead-r.position.payroll,
    target:r.position.target??boardMandateTerms(r.position.week,r.tier,r.position.health,null).targetWeeks}}:{}),
   rosterHighlights:r.roster_highlights,championships:r.championships,
   broadcastNetwork:r.broadcast_network}));
 });
}
