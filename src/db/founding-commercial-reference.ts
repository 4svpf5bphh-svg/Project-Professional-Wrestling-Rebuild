/** Used by Business reads, signing and AI rollover alike.
 * A broadcaster's genuine cancellation suppresses the initial quote basis.
 * The existing earned live-stream recovery path remains available; an
 * eventually completed new agreement can restore access to normal quotes.
 * NULL legacy rows add no new commercial eligibility.
 * The caller's promotion alias is p in all three existing bounded queries.
 */
export const foundingCommercialReferenceSql=`
 CASE WHEN p.founding_media_reference IS NOT NULL AND NOT coalesce((
  SELECT d.mandate_progress->>'stage'='CANCELLED'
  FROM ppw_commercial_deals d
  WHERE d.world_id=p.world_id AND d.promotion_id=p.promotion_id
   AND d.kind='BROADCAST'
  ORDER BY d.start_week_index DESC,d.deal_id DESC LIMIT 1
 ),false) THEN p.founding_media_reference::float8 END AS "foundingMediaReference",
 p.founding_sponsor_reference::float8 AS "foundingSponsorReference"`;
