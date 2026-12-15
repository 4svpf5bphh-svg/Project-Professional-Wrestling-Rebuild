import {industryEraAt,industryEraNames,upcomingIndustryEra} from "../domain/industry-era.js";
import type {AudienceTaste} from "../domain/audience-reaction.js";
import {publishedRivalResultSql,publishedShowSql} from "./published-show-sql.js";
import {approvedPromoterCharacter} from "../domain/universe-content-mapping.js";
import {fictionalPromotionOwner} from "./owner-identities.js";
/** The public Industry sheet: one World clock, standings and only finished
 * broadcasts. Unsubmitted rival card details, finances and negotiations stay
 * private. All three reads are bounded; no giant WorldState or background poll.
 */
import type {TransactionPool} from "./transaction.js";
import {withSqlClient} from "./postgres.js";
import {effectiveWrestlerAlignment} from "../domain/original-alignment.js";
import {originalPersonaBaseline} from "../domain/portable-persona.js";
import {aiPromotionIdentity,AI_IDENTITY_LABELS} from "../domain/ai-promotion-strategy.js";
export async function readIndustryWorldHub(pool:TransactionPool,input:{
 worldId:string;promotionId:string;playerId:string
}){
 const {worldId,promotionId,playerId}=input;
 if(![worldId,promotionId,playerId].every(s=>typeof s==="string"&&
  s.length>0&&s.length<=200))throw new Error("Invalid Industry viewer");
 return withSqlClient(pool,async tx=>{
  const clocks=await tx.query<{year:number;week:number;phase:string;revision:string|number;
   next_lock_epoch:string;world_name:string;own_name:string;kp_balance:string|null;seed:string|number;
   era_history:{start:number;end:number;trend:AudienceTaste;climate:number}[]}>(`
   SELECT w.year,w.week,w.phase,w.seed,w.revision,
     coalesce((SELECT jsonb_agg(to_jsonb(previous)) FROM (
      SELECT started_week_index AS start,ends_week_index AS "end",trend,climate_basis_points AS climate
      FROM ppw_industry_eras WHERE world_id=w.world_id AND ends_week_index<(w.year-1)*52+w.week-1
      ORDER BY started_week_index DESC LIMIT 8
     ) previous),'[]'::jsonb) AS era_history,
     floor(extract(epoch FROM w.next_lock_at))::text AS next_lock_epoch,
     w.name AS world_name,owned.name AS own_name,
     (SELECT balance::text FROM ppw_kp_wallets WHERE player_id=$2) AS kp_balance
   FROM ppw_worlds w JOIN ppw_promotion_controls c
    ON c.world_id=w.world_id AND c.promotion_id=$3 AND c.player_id=$2
    AND c.active
   JOIN ppw_memberships m ON m.world_id=w.world_id AND m.player_id=$2
    AND m.status='ACTIVE'
   JOIN ppw_promotions owned ON owned.world_id=w.world_id
    AND owned.promotion_id=$3 AND owned.lifecycle='ACTIVE'
   WHERE w.world_id=$1`,[worldId,playerId,promotionId]);
  if(clocks.length!==1)throw new Error("Industry access denied");
  const clock=clocks[0]!,now=(clock.year-1)*52+clock.week-1;
  const cutoff=Math.max(0,now-12);
  const lowerYear=Math.floor(cutoff/52)+1,lowerWeek=cutoff%52+1;
  // The existing (world_id,year,week,promotion_id) index can perform a
  // 13-week range scan even after decades of history. Avoid arithmetic
  // on c.year/c.week inside WHERE, which would scan the whole archive.
  const window=[worldId,lowerYear,lowerWeek,clock.year,clock.week];
  const companies=await tx.query<{promotion_id:string;name:string;
   tier:string;media_reach:number|null;home_market:string|null;
   latest_show_week:number|null;recent_avg_crowd:string|null;
   completed_events:number;management_mode:string;human_managed:boolean;
   human_owner_name:string|null;
   ai_risk_tolerance:number|null;ai_match_quality_preference:number|null;
   ai_star_preference:number|null}>(`
   WITH recent AS (
     SELECT c.promotion_id,max((c.year-1)*52+c.week-1) AS latest_show_week,
      avg(c.crowd_response)::numeric(6,1)::text AS recent_avg_crowd,
      count(*)::integer AS completed_events
     FROM ppw_completed_shows c JOIN ppw_worlds w ON w.world_id=c.world_id
     WHERE c.world_id=$1 AND ${publishedShowSql("c","w")}
       AND (c.year,c.week)>=($2::integer,$3::integer)
       AND (c.year,c.week)<=($4::integer,$5::integer)
     GROUP BY c.promotion_id
   )
   SELECT p.promotion_id,p.name,p.tier,p.media_reach,m.name AS home_market,
    p.ai_risk_tolerance,p.ai_match_quality_preference,p.ai_star_preference,
    p.management_mode,
    (SELECT profile.display_name FROM ppw_promotion_controls human
     JOIN ppw_player_profiles profile ON profile.player_id=human.player_id
     WHERE human.world_id=p.world_id AND human.promotion_id=p.promotion_id
      AND human.active LIMIT 1) AS human_owner_name,
    EXISTS(SELECT 1 FROM ppw_promotion_controls owners
     WHERE owners.world_id=p.world_id AND owners.promotion_id=p.promotion_id
      AND owners.active) AS human_managed,
    r.latest_show_week,
    r.recent_avg_crowd,coalesce(r.completed_events,0) AS completed_events
   FROM ppw_promotions p LEFT JOIN ppw_markets m ON m.world_id=p.world_id AND m.market_id=p.home_market_id
   LEFT JOIN recent r ON r.promotion_id=p.promotion_id
   WHERE p.world_id=$1 AND p.lifecycle='ACTIVE'
   ORDER BY p.media_reach DESC NULLS LAST,p.name ASC,p.promotion_id ASC
   LIMIT 129`,window);
  if(companies.length>128)throw new Error("Industry company bound exceeded");
  const broadcasts=await tx.query<{show_id:string;promotion_id:string;
   promotion_name:string;show_name:string|null;booking_class:string;
   year:number;week:number;crowd_response:string|number;
   show_day:number|null;human_managed:boolean;public_results:boolean;audience_format:string|null;tv_household_rating:string|null;ppv_buys:string|number|null}>(`
   SELECT c.show_id,c.promotion_id,p.name AS promotion_name,
    d.show_name,d.booking_class,c.year,c.week,
    c.crowd_response,d.show_day,e.audience_format,e.tv_household_rating::text,e.ppv_buys,
    ${publishedRivalResultSql("c")} AS public_results,
    EXISTS(SELECT 1 FROM ppw_promotion_controls controller
     WHERE controller.world_id=c.world_id AND controller.promotion_id=c.promotion_id
     AND controller.active) AS human_managed
   FROM ppw_completed_shows c JOIN ppw_worlds w ON w.world_id=c.world_id
   JOIN ppw_promotions p ON p.world_id=c.world_id
    AND p.promotion_id=c.promotion_id
   JOIN ppw_booking_drafts d ON d.world_id=c.world_id AND d.draft_id=c.show_id
   LEFT JOIN ppw_show_economics e ON (e.world_id,e.show_id)=(c.world_id,c.show_id)
    AND e.promotion_id=c.promotion_id AND (e.year,e.week)=(c.year,c.week)
   WHERE c.world_id=$1 AND p.lifecycle='ACTIVE' AND ${publishedShowSql("c","w")}
    AND (c.year,c.week)>=($2::integer,$3::integer)
    AND (c.year,c.week)<=($4::integer,$5::integer)
   ORDER BY c.year DESC,c.week DESC,d.show_day DESC NULLS LAST,
    c.show_id DESC LIMIT 25`,window);
  // Public Industry stories are restricted to verified, completed World
  // events. No wages, negotiation terms, or private commitments are selected.
  const stories=await tx.query<{event_id:string|number;year:number;week:number;
   event_type:string;person_id:string|null;person_name:string|null;
   promotion_id:string|null;promotion_name:string|null;from_tier:string|null;
   to_tier:string|null;career_stage:string|null;from_stage:string|null;
   significance:string|null;legend_id:string|null;legend_tier:string|null}>(`
   SELECT e.event_id::text,e.year,e.week,e.event_type,
    coalesce(e.payload->>'personId',e.payload->'personIds'->>0) AS person_id,
    coalesce(person.name,e.payload->>'name') AS person_name,
    e.payload->>'promotionId' AS promotion_id,promotion.name AS promotion_name,
    e.payload->>'fromTier' AS from_tier,e.payload->>'toTier' AS to_tier,
    e.payload->>'to' AS career_stage,e.payload->>'from' AS from_stage,
    e.payload->>'significance' AS significance,
    e.payload->>'legendId' AS legend_id,
    e.payload->>'tier' AS legend_tier
   FROM ppw_ledger_events e
   LEFT JOIN ppw_people person ON person.world_id=e.world_id
    AND person.person_id=coalesce(e.payload->>'personId',e.payload->'personIds'->>0)
   LEFT JOIN ppw_promotions promotion ON promotion.world_id=e.world_id
    AND promotion.promotion_id=e.payload->>'promotionId'
   WHERE e.world_id=$1 AND (e.year,e.week)>=($2::integer,$3::integer)
    AND (e.year,e.week)<=($4::integer,$5::integer)
    AND e.event_type IN ('WRESTLER_RETIRED','WRESTLER_DEBUTED','CAREER_BREAKTHROUGH',
     'LEGEND_ARRIVED','CAREER_STAGE_CHANGED','PROMOTION_TIER_CHANGED','PROMOTION_RESTRUCTURED',
     'PROMOTION_ENTERED_DORMANCY','PROMOTION_RECOVERED_FROM_DISTRESS')
    AND (e.event_type<>'CAREER_STAGE_CHANGED' OR
     e.payload->>'significance'='NOTABLE')
    AND (e.event_type<>'LEGEND_ARRIVED' OR EXISTS (
     SELECT 1 FROM ppw_legend_reveals_seen seen
     WHERE seen.world_id=e.world_id
      AND seen.legend_id=e.payload->>'legendId'
      AND seen.player_id=$6
    ))
   ORDER BY e.year DESC,e.week DESC,
    CASE WHEN e.event_type='LEGEND_ARRIVED' THEN 3
     WHEN e.event_type='CAREER_BREAKTHROUGH' THEN 2
     WHEN e.payload->>'significance'='MAJOR' THEN 1 ELSE 0 END DESC,
    e.event_id DESC LIMIT 12`,[...window,playerId]);
  return {worldName:clock.world_name,year:clock.year,week:clock.week,worldRevision:Number(clock.revision),
   era:{current:industryEraAt(clock.seed,now),next:upcomingIndustryEra(clock.seed,now),
    history:clock.era_history.map(era=>({...era,name:industryEraNames[era.trend]}))},
   phase:clock.phase,nextLockEpoch:Number(clock.next_lock_epoch),kpBalance:Number(clock.kp_balance??0),
   ownPromotionId:promotionId,ownPromotionName:clock.own_name,
   promotions:companies.map((p,i)=>({
    promotionId:p.promotion_id,name:p.name,tier:p.tier,
    ownerName:p.human_managed?p.human_owner_name??"Promotion owner":
      approvedPromoterCharacter(p.promotion_id,p.name,p.management_mode,p.human_managed)?.name??
      fictionalPromotionOwner(p.promotion_id),
    humanControlled:p.human_managed,
    rank:i+1,mediaReach:p.media_reach,homeMarket:p.home_market,
    managementMode:p.management_mode,
    publicIdentity:!p.human_managed&&p.management_mode==="AI"&&
     p.ai_risk_tolerance!==null&&p.ai_match_quality_preference!==null&&
     p.ai_star_preference!==null?
     AI_IDENTITY_LABELS[aiPromotionIdentity({
      riskTolerance:p.ai_risk_tolerance,
      matchQualityPreference:p.ai_match_quality_preference,
      starPreference:p.ai_star_preference
     })]:null,
    latestCompletedWeekIndex:p.latest_show_week,
    recentAverageCrowd:p.recent_avg_crowd===null?null:Number(p.recent_avg_crowd),
    recentShowCount:p.completed_events,
    isYours:p.promotion_id===promotionId
   })),
   headlines:stories.map(s=>({
    id:String(s.event_id),kind:s.event_type,year:s.year,week:s.week,
    personId:s.person_id,personName:s.person_name,
    promotionId:s.promotion_id,promotionName:s.promotion_name,
    fromTier:s.from_tier,toTier:s.to_tier,careerStage:s.career_stage,
    fromStage:s.from_stage,significance:s.significance,
    ...(s.legend_id?{legendId:s.legend_id}:{}),
    ...(s.legend_tier?{legendTier:s.legend_tier}:{})
   })),
   broadcasts:broadcasts.map(s=>({
    showId:s.show_id,promotionId:s.promotion_id,
    promotionName:s.promotion_name,
    showName:s.show_name?.trim()||(s.booking_class==="PREMIUM"?"Premium event":"Weekly show"),
    bookingClass:s.booking_class,year:s.year,week:s.week,
    day:s.show_day,crowdResponse:Number(s.crowd_response),
    audienceFormat:s.audience_format==="TV"?"TV" as const:s.audience_format==="PPV"?"PPV" as const:null,
    householdRating:s.booking_class==="REGULAR"&&s.audience_format==="TV"&&s.tv_household_rating!==null?Number(s.tv_household_rating):null,
    ppvBuys:s.booking_class==="PREMIUM"&&s.audience_format==="PPV"&&s.ppv_buys!==null?Number(s.ppv_buys):null,
    isYours:s.promotion_id===promotionId,
    humanManaged:s.human_managed,...(s.public_results?{publicResults:true}: {})
   }))
  };
 });
}

/** Public wrestler shortlist for one chosen promotion; not part of the
 * recurring Industry overview. Private employment terms stay sealed.
 */
export async function readIndustryFeaturedTalent(pool:TransactionPool,input:{
 worldId:string;promotionId:string;playerId:string;targetPromotionId:string;
}){
 const {worldId,promotionId,playerId,targetPromotionId}=input;
 if(![worldId,promotionId,playerId,targetPromotionId].every(s=>
  typeof s==="string"&&s.length>0&&s.length<=200))
  throw new Error("Invalid featured talent scope");
 return withSqlClient(pool,async tx=>{
  const authority=await tx.query<{target_name:string;week_index:number;seed:string|number}>([
   "SELECT rival.name AS target_name,(w.year-1)*52+w.week-1 AS week_index,w.seed",
   "FROM ppw_worlds w JOIN ppw_promotion_controls control",
   "ON control.world_id=w.world_id AND control.player_id=$2",
   "AND control.promotion_id=$3 AND control.active",
   "JOIN ppw_memberships membership ON membership.world_id=w.world_id",
   "AND membership.player_id=control.player_id AND membership.status='ACTIVE'",
   "JOIN ppw_promotions owned ON owned.world_id=w.world_id",
   "AND owned.promotion_id=control.promotion_id AND owned.lifecycle='ACTIVE'",
   "JOIN ppw_promotions rival ON rival.world_id=w.world_id",
   "AND rival.promotion_id=$4 AND rival.lifecycle='ACTIVE'",
   "WHERE w.world_id=$1 LIMIT 1"
  ].join(" "),[worldId,playerId,promotionId,targetPromotionId]);
  if(authority.length!==1)throw new Error("Featured talent access denied");
  const rows=await tx.query<{person_id:string;name:string;booking_division:string|null;
   popularity:number|null;recognition:number|null;momentum:number|null;
   in_ring_quality:number|null;match_craft:number|null;presentation:number|null;
   default_alignment:string|null;portable_gimmick_id:string|null}>([
   "SELECT p.person_id,p.name,p.booking_division,p.popularity,p.recognition,",
   "p.momentum,p.in_ring_quality,p.match_craft,p.presentation,",
   "p.default_alignment,p.portable_gimmick_id",
   "FROM ppw_people p WHERE p.world_id=$1 AND p.status='ACTIVE'",
   "AND EXISTS (SELECT 1 FROM ppw_contracts c",
   "WHERE c.world_id=p.world_id AND c.person_id=p.person_id",
   "AND c.promotion_id=$2 AND c.status='SIGNED'",
   "AND c.start_week_index<=$3 AND c.expires_week_index>=$3)",
   "ORDER BY p.popularity DESC NULLS LAST,p.recognition DESC NULLS LAST,",
   "p.name ASC,p.person_id ASC LIMIT 9"
  ].join(" "),[worldId,targetPromotionId,authority[0]!.week_index]);
  return {promotionId:targetPromotionId,promotionName:authority[0]!.target_name,
   moreThanEight:rows.length>8,
   people:rows.slice(0,8).map(p=>{
    const {gimmickId,primaryStyle}=originalPersonaBaseline(p.name,p.portable_gimmick_id);
    return {personId:p.person_id,name:p.name,division:p.booking_division,
     popularity:p.popularity,recognition:p.recognition,momentum:p.momentum,
     inRingQuality:p.in_ring_quality,matchCraft:p.match_craft,
     presentation:p.presentation,
     alignment:effectiveWrestlerAlignment(authority[0]!.seed,p.person_id,p.default_alignment,null),
     gimmickId,primaryStyle};
   })};
 });
}
