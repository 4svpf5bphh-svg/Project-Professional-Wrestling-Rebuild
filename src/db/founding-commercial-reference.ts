import {commercialOffers,foundingCommercialOffers,type CommercialEvidence} from "../domain/commercial-offers.js";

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

const founderTenureSql=`EXISTS(SELECT FROM ppw_founding_promotions founder
 WHERE founder.world_id=c.world_id AND founder.promotion_id=c.promotion_id
 AND founder.player_id=c.player_id AND founder.tenure_id=c.tenure_id)`;

// Used only in the two controller-scoped queries. Nullable quote references
// alone never unlock pre-season bidding on a legacy or transferred company.
export const preparationMarketSql=`w.preparation_week,
 CASE WHEN w.preparation_week IS NOT NULL THEN ${founderTenureSql} ELSE false END AS founding`;

export function humanCommercialOffers(row:{preparation_week:number|null;founding:boolean},e:CommercialEvidence){
 if(!row.preparation_week)return commercialOffers(e);
 if(!row.founding||!e.mediaReach||!e.foundingMediaReference||!e.foundingSponsorReference)return [];
 return foundingCommercialOffers({mediaReach:e.mediaReach,weeklyMediaReference:e.foundingMediaReference,
  weeklySponsorReference:e.foundingSponsorReference});
}
