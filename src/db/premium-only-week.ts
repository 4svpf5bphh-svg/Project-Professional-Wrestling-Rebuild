/** A premium show may stand alone only during a genuine off-week on a
 * promotion's own recurring regular calendar. This is not permission to
 * ignore a regular show that is actually due, or to skip another manager.
 * Fragment is embedded in existing weekly reads (no extra Neon roundtrip).
 * The default parameters are $2=year and $3=week. All expressions are trusted.
 */
export function premiumOnlyWeekSql(promotionAlias:"p",year="$2",week="$3"){
 const idx=`((${year}::integer-1)*52+${week}::integer-1)`;
 const series=`s.world_id=${promotionAlias}.world_id AND
  s.promotion_id=${promotionAlias}.promotion_id AND s.active=true
  AND s.event_type='REGULAR'`;
 return `EXISTS(SELECT 1 FROM ppw_show_series s WHERE ${series})
  AND NOT EXISTS(SELECT 1 FROM ppw_show_series s WHERE ${series}
   AND ${idx}>=s.anchor_week
   AND mod(${idx}-s.anchor_week,s.cadence_weeks)=0)`;
}

/** Only autonomous promotions can use the automatic schedule exemption. An
 * explicit regular calendar governs signed TV. Without one the signed deal
 * is weekly, while a non-TV promoter uses its current operating cadence.
 */
const autonomous = `p.management_mode='AI' AND NOT EXISTS (
 SELECT FROM ppw_promotion_controls owner
 WHERE owner.world_id=p.world_id AND owner.promotion_id=p.promotion_id AND owner.active)`;

export function aiRegularOffWeekSql() {
 const index="(($2::integer-1)*52+$3::integer-1)";
 return `(${autonomous} AND (
  ${premiumOnlyWeekSql("p")}
  OR (
   NOT EXISTS (SELECT FROM ppw_show_series s WHERE s.world_id=p.world_id
    AND s.promotion_id=p.promotion_id AND s.active AND s.event_type='REGULAR')
   AND NOT EXISTS (SELECT FROM ppw_commercial_deals deal WHERE deal.world_id=p.world_id
    AND deal.promotion_id=p.promotion_id AND deal.kind='BROADCAST' AND deal.status='ACTIVE'
    AND ${index} BETWEEN deal.start_week_index AND deal.end_week_index)
   AND mod(${index},nullif(p.event_cadence_weeks,0))<>0
  )
 ))`;
}

/** An active manager follows their saved calendar. Legacy schedules without
 * a series use the existing cadence unless a current TV deal is weekly.
 * A planned card still goes through the ordinary booking and lock checks.
 */
export function humanCalendarOffWeekSql(year="$2",week="$3") {
 const index=`((${year}::integer-1)*52+${week}::integer-1)`;
 return `(${premiumOnlyWeekSql("p",year,week)} OR (
  NOT EXISTS (SELECT FROM ppw_show_series s WHERE s.world_id=p.world_id
   AND s.promotion_id=p.promotion_id AND s.active AND s.event_type='REGULAR')
  AND p.event_cadence_weeks>1 AND upper(trim(p.name)) NOT IN ('WWE','AEW')
  AND mod(${index},nullif(p.event_cadence_weeks,0))<>0
  AND NOT EXISTS (SELECT FROM ppw_commercial_deals deal WHERE deal.world_id=p.world_id
   AND deal.promotion_id=p.promotion_id AND deal.kind='BROADCAST' AND deal.status='ACTIVE'
   AND ${index} BETWEEN deal.start_week_index AND deal.end_week_index)
 ))`;
}

export function humanScheduledOffWeekSql(year="$2",week="$3") {
 return `(${humanCalendarOffWeekSql(year,week)} AND NOT EXISTS (
  SELECT FROM ppw_booking_drafts planned WHERE planned.world_id=p.world_id
   AND planned.promotion_id=p.promotion_id AND planned.year=${year} AND planned.week=${week}
   AND (planned.status='DRAFT' OR (planned.status='SUBMITTED' AND planned.booking_class='REGULAR'))
 ))`;
}

/** An AI failure is durable evidence of a missed event, not a scheduled
 * dark week. The broadcaster audit can still register a missed delivery.
 */
export function noRegularShowRequiredSql() {
 return `(${aiRegularOffWeekSql()} OR (${humanScheduledOffWeekSql()} AND EXISTS (
  SELECT FROM ppw_promotion_controls c JOIN ppw_memberships m USING(world_id,player_id)
  WHERE c.world_id=p.world_id AND c.promotion_id=p.promotion_id AND c.active AND m.status='ACTIVE'
 )) OR EXISTS (
  SELECT FROM ppw_week_staff_fallback_runs run
  JOIN ppw_command_receipts receipt ON receipt.world_id=run.world_id
   AND receipt.request_id=run.command_request_id
   AND receipt.command_type='GENERATE_WEEK_STAFF_FALLBACK_CARDS'
  WHERE run.world_id=p.world_id AND run.year=$2 AND run.week=$3
   AND ((${autonomous} AND (receipt.result->'unavailableAi') ? p.promotion_id)
    OR (receipt.result->'scheduledOffBooker') ? p.promotion_id)
 ))`;
}
