import assert from "node:assert/strict";
import {writeFile} from "node:fs/promises";
import {withSqlClient} from "../../src/db/postgres.js";
import type {TransactionPool} from "../../src/db/transaction.js";
import type {OriginalGenesisSource} from "../../src/domain/original-genesis-projection.js";
import {captureFoundationsSeason} from "./living-world-season-evidence.js";
import {captureMpr8Year} from "./mpr8-annual-evidence.js";

export async function financialSnapshot(pool:TransactionPool,world:string,week:number){
 return withSqlClient(pool,async tx=>{
  await tx.query("SET TRANSACTION READ ONLY",[]);
  return {week,promotions:await tx.query(`
   SELECT p.promotion_id,p.name,p.tier,p.cash::text,p.debt::text,p.financial_distress,
    p.weekly_fixed_overhead,p.weekly_media_income,p.weekly_sponsor_income,p.media_reach,
    to_jsonb(s)-'world_id' AS standing,
    (SELECT count(*)::int FROM ppw_contracts c WHERE c.world_id=p.world_id
     AND c.promotion_id=p.promotion_id AND c.status='SIGNED') AS signed_contracts
   FROM ppw_promotions p LEFT JOIN ppw_promotion_standings s USING(world_id,promotion_id)
   WHERE p.world_id=$1 ORDER BY p.promotion_id`,[world])};
 });
}
export async function financialFinish(pool:TransactionPool,world:string,source:OriginalGenesisSource,
 snapshots:Awaited<ReturnType<typeof financialSnapshot>>[],output:string){
 const season=await captureFoundationsSeason(pool,world,source);
 assert.equal(season.finance.length,13);
 assert.ok(season.finance.every(r=>r.cash_residual===0&&r.unreconciled_events===0));
 const detail=await withSqlClient(pool,async tx=>{
  await tx.query("SET TRANSACTION READ ONLY",[]);
  const shows=await tx.query(`
   SELECT e.promotion_id,d.booking_class,count(*)::int AS shows,
    count(*) FILTER(WHERE e.net_result<0)::int AS losses,
    sum(e.attendance)::text AS attendance,sum(e.expected_demand)::text AS demand,
    sum(e.gate_revenue)::text AS gate,sum(e.ppv_revenue)::text AS ppv,
    sum(e.venue_cost)::text AS venue,sum(e.production_cost)::text AS production,
    sum(e.travel_cost)::text AS travel,sum(e.appearance_fees)::text AS appearance,
    sum(e.merchandise_gross)::text AS merchandise_gross,
    sum(e.merchandise_cost)::text AS merchandise_cost,sum(e.net_result)::text AS net,
    avg(e.net_result)::text AS mean_net,
    avg(e.attendance::float8/greatest(1,least(e.expected_demand,v.capacity))) AS demand_ratio
   FROM ppw_show_economics e JOIN ppw_booking_drafts d
    ON (d.world_id,d.draft_id)=(e.world_id,e.show_id)
   LEFT JOIN ppw_venues v ON (v.world_id,v.venue_id)=(d.world_id,d.venue_id)
   WHERE e.world_id=$1 AND e.year=1 GROUP BY 1,2 ORDER BY 1,2`,[world]);
  const ledger=await tx.query(`
   SELECT payload->>'promotionId' AS promotion_id,event_type,count(*)::int AS receipts,
    sum((payload->>'amount')::numeric)::text AS amount,
    sum((payload->>'incrementalCash')::numeric)::text AS incremental_cash,
    sum((payload->>'net')::numeric)::text AS net
   FROM ppw_ledger_events WHERE world_id=$1 AND year=1 AND payload ? 'promotionId'
   GROUP BY 1,2 ORDER BY 1,2`,[world]);
  const recurring=await tx.query(`
   SELECT week,payload FROM ppw_ledger_events WHERE world_id=$1 AND year=1
    AND event_type='PROMOTION_RECURRING_FINANCES' ORDER BY week,payload->>'promotionId'`,[world]);
  return {shows,ledger,recurring};
 });
 const roster=await captureMpr8Year(pool,world,1);
 assert.equal(snapshots.length,53);
 assert.ok(snapshots.every(s=>s.promotions.length===13));
 await writeFile(output,JSON.stringify({seed:source.world.seed,snapshots,finance:season.finance,
  receipts:season.receipts,venues:season.venues,contracts:season.contracts,roster,...detail},null,2));
}
