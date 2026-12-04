/** The authorized promotion's signed share of one canonical show.
 * The ledger remains the source for allocations and appearance charges. */
export function sharedShowShareSql(show:string,joint:string,promotion:string){
 return `LEFT JOIN LATERAL (
  SELECT l.payload FROM ppw_ledger_events l WHERE ${joint}.show_id IS NOT NULL
   AND l.world_id=${show}.world_id AND l.year=${show}.year AND l.week=${show}.week
   AND l.event_type='SHOW_EVENT_ECONOMICS' AND l.payload->>'showId'=${show}.show_id
   AND l.payload->>'promotionId'=${promotion} LIMIT 1
 ) share ON true`;
}

export function sharedShowAmountsSql(e:string){
 const items=[
  ["gateRevenue","gate_revenue"],["venueCost","venue_cost"],["ppvRevenue","ppv_revenue"],
  ["merchandiseGross","merchandise_gross"],["merchandiseCost","merchandise_cost"],
  ["productionCost","production_cost"],["travelCost","travel_cost"],["appearanceFees","appearance_fees"],
  ["eventNet","net_result"],["incrementalCash","incremental_cash"]
 ];
 return [...items.map(([key,column])=>`coalesce(share.payload->>'${key}',${e}.${column}::text) AS ${column}`),
  `coalesce((coalesce((share.payload->>'merchandiseCost')::bigint,0)+(share.payload->>'appearanceFees')::bigint+(share.payload->>'venueCost')::bigint+
   (share.payload->>'travelCost')::bigint+(share.payload->>'productionCost')::bigint)::text,${e}.total_cost::text) AS total_cost`].join(", ");
}
