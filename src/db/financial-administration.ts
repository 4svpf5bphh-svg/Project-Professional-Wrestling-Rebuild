/** In administration, keep existing plans editable and only bar a more
 * expensive hire if the same market offers a sustainable alternative. */
export function administrationVenueOverBudgetSql(promotion:string,venue:string):string{
 const ceiling=`greatest(1000,coalesce(${promotion}.weekly_fixed_overhead,0)/4)`;
 return `(${promotion}.administration_since_week IS NOT NULL
  AND ${venue}.weekly_hire_cost>${ceiling}
  AND EXISTS(SELECT FROM ppw_venues affordable
   WHERE affordable.world_id=${venue}.world_id AND affordable.market_id=${venue}.market_id
    AND affordable.status='ACTIVE' AND affordable.capacity IS NOT NULL
    AND affordable.weekly_hire_cost<=${ceiling}))`;
}
