import {readArenaStyle,type ArenaSnapshot} from "../domain/arena-style.js";

/** Capture inside the existing submitted-draft lock. No extra round trip.
 * STANDARD is stored as SQL NULL by the planner. Attendance and custom
 * poster ID already live on the certified economics and completion rows. */
export const arenaSnapshotSql=`
 CASE WHEN member.player_id IS NOT NULL AND venue.capacity>0 THEN
  jsonb_build_object('version',1,'venueId',venue.venue_id,'venueName',venue.name,
   'capacity',venue.capacity,'productionLevel',coalesce(d.production_level,'STANDARD'),
   'style',coalesce(promotion.arena_style,$6::jsonb),
   'promotionName',CASE WHEN partner.name IS NULL THEN promotion.name
     ELSE promotion.name||' & '||partner.name END,
   'showName',coalesce(d.show_name,CASE WHEN d.booking_class='PREMIUM'
    THEN 'Premium event' ELSE 'Weekly show' END),
   'cosmetics',jsonb_strip_nulls(jsonb_build_object('tenure',control.tenure_id,
    'skin',skin.style,'poster',poster.style,'package',tv.style)))
 END AS arena_snapshot`;
export const arenaJoinsSql=`
 LEFT JOIN ppw_promotion_controls control ON control.world_id=d.world_id
  AND control.promotion_id=d.promotion_id AND control.active
 LEFT JOIN ppw_memberships member ON member.world_id=d.world_id
  AND member.player_id=control.player_id AND member.status='ACTIVE'
 LEFT JOIN ppw_promotions promotion ON promotion.world_id=d.world_id
  AND promotion.promotion_id=control.promotion_id
 LEFT JOIN ppw_venues venue ON venue.world_id=d.world_id AND venue.venue_id=d.venue_id
 LEFT JOIN ppw_shared_supershows joint ON joint.world_id=d.world_id
  AND joint.show_id=d.draft_id AND joint.status IN ('SUBMITTED','CERTIFIED')
 LEFT JOIN ppw_promotions partner ON partner.world_id=d.world_id AND partner.promotion_id=joint.promotion_b
 LEFT JOIN ppw_kp_results_skins skin ON skin.player_id=member.player_id
 LEFT JOIN ppw_kp_broadcast_packages tv ON tv.player_id=member.player_id
 LEFT JOIN ppw_kp_series_posters poster ON d.booking_class='PREMIUM' AND poster.world_id=d.world_id
  AND poster.promotion_id=d.promotion_id AND poster.series_id=d.show_series_id AND poster.player_id=member.player_id`;

/** A snapshot never grants an entitlement. A co-promoter, new controller
 * or older show retains the existing viewer-specific presentation. */
export function certifiedCosmeticSql(key:"poster"|"skin"|"package"){
 const [prefix,current]={
  poster:["POSTER_","series_art.style"],skin:["RESULTS_","skin.style"],package:["BROADCAST_","bpack.style"]
 }[key];
 const saved=`c.arena_snapshot->'cosmetics'->>'${key}'`;
 return `CASE WHEN c.arena_snapshot->'cosmetics'->>'tenure'=p.tenure_id::text
  AND ${saved} IS NOT NULL AND EXISTS(
   SELECT 1 FROM ppw_kp_entitlements owned WHERE owned.player_id=$2
   AND owned.sku='${prefix}'||(${saved})) THEN ${saved} ELSE ${current} END`;
}

/** Unknown formats or damaged cosmetic data must not block the report.
 * Explicit allowlist keeps account-specific metadata off the wire. */
export function arenaSnapshot(value:unknown):ArenaSnapshot|undefined{
 if(!value||typeof value!=="object")return;
 const s=value as Partial<ArenaSnapshot>;
 if(s.version!==1||typeof s.capacity!=="number"||!Number.isSafeInteger(s.capacity)||s.capacity<=0||
  (s.productionLevel!=="LEAN"&&s.productionLevel!=="STANDARD"&&s.productionLevel!=="PREMIUM")||
  typeof s.venueId!=="string"||typeof s.venueName!=="string"||
  typeof s.promotionName!=="string"||typeof s.showName!=="string")return;
 try{
  return {version:1,capacity:s.capacity,productionLevel:s.productionLevel,venueId:s.venueId,
   venueName:s.venueName,promotionName:s.promotionName,showName:s.showName,style:readArenaStyle(s.style)};
 }catch{return;}
}
