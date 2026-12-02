import type {TransactionPool} from "./transaction.js";
import {withSqlClient} from "./postgres.js";

export interface AvailablePromotion {
 id:string;name:string;tier:string;lifecycle:string;
 homeMarketName:string|null;rosterSize:number;
 standing:number;promotionCount:number;startingCash?:number;
 rosterHighlights:string[];championships:string[];broadcastNetwork:string|null;
}

/** Choosing a company is a one-shot, bounded read. The public home market and
 * comparison includes only eligible companies. A company with previous human
 * control keeps its finances private even when it becomes available again.
 * Claiming still rechecks eligibility and ownership in a World transaction.
 */
export async function listAvailablePromotions(
 pool:TransactionPool,worldId:string,afterId:string|null=null,limit=25,
):Promise<AvailablePromotion[]>{
 if(!worldId||worldId.length>200)throw new Error("Invalid World scope");
 if(!Number.isSafeInteger(limit)||limit<1||limit>50)
  throw new Error("Invalid page size");
 return withSqlClient(pool,async tx=>{
  const rows=await tx.query<{promotion_id:string;name:string;tier:string;
   lifecycle:string;home_market_name:string|null;roster_size:number;
   standing:number;promotion_count:number;starting_cash:string|null;
   roster_highlights:string[];championships:string[];broadcast_network:string|null}>(`
   WITH ranked AS (
    SELECT p.world_id,p.promotion_id,p.name,p.tier,p.lifecycle,p.home_market_id,
     p.takeover_eligibility,p.cash,
     row_number() OVER(ORDER BY p.media_reach DESC NULLS LAST,p.name,p.promotion_id)::integer AS standing,
     count(*) OVER()::integer AS promotion_count
    FROM ppw_promotions p WHERE p.world_id=$1 AND p.lifecycle='ACTIVE'
   ), eligible AS (
    SELECT p.* FROM ranked p
    WHERE p.takeover_eligibility='STANDARD' AND p.promotion_id>$2
      AND NOT EXISTS (SELECT 1 FROM ppw_promotion_controls c
       WHERE c.world_id=p.world_id AND c.promotion_id=p.promotion_id AND c.active)
    ORDER BY p.promotion_id LIMIT $3
   )
   SELECT e.promotion_id,e.name,e.tier,e.lifecycle,m.name AS home_market_name,
    e.standing,e.promotion_count,roster.roster_size,roster.roster_highlights,
    CASE WHEN NOT EXISTS (SELECT 1 FROM ppw_promotion_controls previous
     WHERE previous.world_id=e.world_id AND previous.promotion_id=e.promotion_id)
     THEN e.cash END AS starting_cash,
    ARRAY(SELECT title.name FROM ppw_championships title
     WHERE title.world_id=e.world_id AND title.promotion_id=e.promotion_id AND title.status='ACTIVE'
     ORDER BY title.prestige DESC,title.championship_id LIMIT 3) AS championships,
    (SELECT deal.offer_code FROM ppw_commercial_deals deal
     WHERE deal.world_id=e.world_id AND deal.promotion_id=e.promotion_id
      AND deal.kind='BROADCAST' AND deal.status='ACTIVE'
      AND (w.year-1)*52+w.week-1 BETWEEN deal.start_week_index AND deal.end_week_index) AS broadcast_network
   FROM eligible e LEFT JOIN ppw_markets m
    ON m.world_id=e.world_id AND m.market_id=e.home_market_id
   JOIN ppw_worlds w ON w.world_id=e.world_id
   CROSS JOIN LATERAL (
    SELECT count(*)::integer AS roster_size,
     (coalesce(array_agg(person.name ORDER BY person.popularity DESC NULLS LAST,person.name,person.person_id),
       ARRAY[]::text[]))[1:3] AS roster_highlights
    FROM ppw_people person JOIN (
     SELECT DISTINCT contract.person_id FROM ppw_contracts contract
     WHERE contract.world_id=e.world_id AND contract.promotion_id=e.promotion_id
      AND contract.status='SIGNED'
      AND (w.year-1)*52+w.week-1 BETWEEN contract.start_week_index AND contract.expires_week_index
    ) signed ON signed.person_id=person.person_id
    WHERE person.world_id=e.world_id AND person.status='ACTIVE'
   ) roster
   ORDER BY e.promotion_id
  `,[worldId,afterId??"",limit]);
  return rows.map(r=>({id:r.promotion_id,name:r.name,tier:r.tier,
   lifecycle:r.lifecycle,homeMarketName:r.home_market_name,
   rosterSize:r.roster_size,standing:r.standing,promotionCount:r.promotion_count,
   ...(r.starting_cash===null?{}:{startingCash:Number(r.starting_cash)}),
   rosterHighlights:r.roster_highlights,championships:r.championships,
   broadcastNetwork:r.broadcast_network}));
 });
}
