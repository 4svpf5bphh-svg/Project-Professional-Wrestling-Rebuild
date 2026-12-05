/** Shared active agreement selection for booking, AI and certification.
 * Existing broadcasts continue to use their signed day and hour. */
export function broadcastAgreementSql(world:string,promotion:string,week:string){
 return `SELECT deal.offer_code,deal.airing_day,coalesce(deal.airing_hour,20) AS airing_hour
  FROM ppw_commercial_deals deal
  WHERE deal.world_id=${world} AND deal.promotion_id=${promotion}
   AND deal.kind='BROADCAST' AND deal.status='ACTIVE'
   AND ${week} BETWEEN deal.start_week_index AND deal.end_week_index
  ORDER BY deal.start_week_index DESC,deal.deal_id DESC LIMIT 1`;
}
