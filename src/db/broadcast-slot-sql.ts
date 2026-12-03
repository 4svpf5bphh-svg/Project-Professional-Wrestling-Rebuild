/** The broadcaster in force for a specific show week, including a day change
 * agreed before it takes effect. With no fixed agreement, regular TV airs at 20:00.
 */
export function broadcastHourSql(draft:string,week:string){
 return `(SELECT CASE WHEN slot.day IS NULL OR slot.day=${draft}.show_day
                          THEN coalesce(slot.hour,20) END
  FROM (SELECT 1) basis
  LEFT JOIN LATERAL (
   SELECT coalesce((
    SELECT (change.payload->>'oldDay')::integer
    FROM ppw_ledger_events change
    WHERE change.world_id=deal.world_id AND change.event_type='BROADCAST_SLOT_CHANGED'
     AND change.payload->>'dealId'=deal.deal_id
     AND (change.payload->>'effectiveWeekIndex')::integer>${week}
    ORDER BY change.year DESC,change.week DESC LIMIT 1),deal.airing_day) AS day,
    deal.airing_hour AS hour
   FROM ppw_commercial_deals deal
   WHERE deal.world_id=${draft}.world_id AND deal.promotion_id=${draft}.promotion_id
    AND deal.kind='BROADCAST' AND ${week} BETWEEN deal.start_week_index AND deal.end_week_index
   ORDER BY deal.start_week_index DESC,deal.deal_id DESC LIMIT 1
  ) slot ON true)`;
}
