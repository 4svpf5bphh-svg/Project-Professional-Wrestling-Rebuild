import {foundingCommercialReferenceSql,preparationMarketSql,humanCommercialOffers} from "./founding-commercial-reference.js";
import {weekDateRangeSql} from "./week-date-sql.js";
/** Phase 6 commercial deals: one World clock, existing finance projection.
 * Offers are generated from completed show evidence, never from a client price.
 */
import {randomUUID} from "node:crypto";
import {promotionCompetitionProjectionSql,type PromotionCompetitionCard}
 from "./promotion-competition.js";
import {sharedManagerMarketSql} from "./sealed-staff-market.js";
import {commercialPartnerFit} from "../domain/commercial-ai-market.js";
import {applyWorldCommand} from "./world-commands.js";
import type {BroadcasterMandate} from "../domain/broadcaster-mandates.js";
import type {TransactionPool} from "./transaction.js";
import {COMMERCIAL_COMPANIES,networkExpectsWeeklyTv,type CommercialKind,type CommercialEvidence}
 from "../domain/commercial-offers.js";

export type CommercialDeal={
 dealId:string;kind:CommercialKind;offerCode:string;
 weeklyIncome:number;baselineIncome:number;reachIncrease:number;
 startWeekIndex:number;endWeekIndex:number;source:"HUMAN"|"AI";
};
export interface CommercialSignature{
 worldId:string;promotionId:string;playerId:string;
 requestId:string;expectedRevision:number;offerCode:string;
}
export async function signCommercialDeal(pool:TransactionPool,input:CommercialSignature){
 if(![input.worldId,input.promotionId,input.playerId,input.offerCode].every(
  x=>typeof x==="string"&&x.length>0&&x.length<=200))
  throw new Error("Invalid commercial request");
 return applyWorldCommand(pool,{worldId:input.worldId,playerId:input.playerId,
  requestId:input.requestId,expectedRevision:input.expectedRevision,
  commandType:"SIGN_COMMERCIAL_DEAL",requiresOpenWeek:true,
  execute:async tx=>{
   const rows=await tx.query<CommercialEvidence&{year:number;week:number;
    management_mode:string;existing_kinds:string[];shared:boolean;preparation_week:number|null;founding:boolean;
    finishing:{kind:CommercialKind;baselineIncome:number;baselineReach:number|null;airingDay:number|null;airingHour:number|null;offerCode:string;mandateProgress:BroadcasterMandate|null}[];
    recentTvEpisodes:number;averageTvRating:number|null;
    recentPremiumShows:number;averagePpvBuys:number|null;
    competition:PromotionCompetitionCard|null}>(`
    SELECT w.year,w.week,p.management_mode,p.tier,p.media_reach AS "mediaReach",
     (w.preparation_week IS NOT NULL OR ${sharedManagerMarketSql}) AS shared,
     p.weekly_media_income::numeric::float8 AS "weeklyMediaIncome",
     p.weekly_sponsor_income::numeric::float8 AS "weeklySponsorIncome",
     ${foundingCommercialReferenceSql},${preparationMarketSql},
     coalesce(results.completed,0)::integer AS "completedShows",
     results.crowd::float8 AS "averageCrowd",
     results.tv_episodes AS "recentTvEpisodes",
     results.average_rating::float8 AS "averageTvRating",
     results.ppv_count AS "recentPremiumShows",
     results.average_ppv_buys::float8 AS "averagePpvBuys",
     ${promotionCompetitionProjectionSql("w.world_id","p.promotion_id")}
      AS competition,
      ARRAY(SELECT d.kind FROM ppw_commercial_deals d
      WHERE d.world_id=w.world_id AND d.promotion_id=p.promotion_id
       AND d.status='ACTIVE' AND d.end_week_index>(w.year-1)*52+w.week-1) AS existing_kinds,
     coalesce((SELECT jsonb_agg(jsonb_build_object('kind',d.kind,'baselineIncome',d.baseline_income,
      'baselineReach',d.baseline_reach,'offerCode',d.offer_code,'airingDay',d.airing_day,'airingHour',d.airing_hour,
      'mandateProgress',d.mandate_progress))
      FROM ppw_commercial_deals d WHERE d.world_id=w.world_id AND d.promotion_id=p.promotion_id
       AND d.status='ACTIVE' AND d.end_week_index=(w.year-1)*52+w.week-1),'[]') AS finishing
    FROM ppw_worlds w JOIN ppw_promotion_controls c
     ON c.world_id=w.world_id AND c.player_id=$2 AND c.promotion_id=$3 AND c.active
    JOIN ppw_memberships m ON m.world_id=w.world_id AND m.player_id=c.player_id
     AND m.status='ACTIVE'
    JOIN ppw_promotions p ON p.world_id=w.world_id
     AND p.promotion_id=c.promotion_id AND p.lifecycle='ACTIVE'
    LEFT JOIN LATERAL (
     SELECT count(*)::integer AS completed,avg(r.crowd_response) AS crowd,
      count(r.tv_rating)::integer AS tv_episodes,avg(r.tv_rating) AS average_rating,
      count(r.ppv_buys)::integer AS ppv_count,
      avg(r.ppv_buys) AS average_ppv_buys
     FROM (SELECT r.year,r.week,r.crowd_response,
      CASE WHEN econ.audience_format='TV' AND
       draft.booking_class='REGULAR' THEN econ.tv_household_rating END AS tv_rating,
      CASE WHEN draft.booking_class='PREMIUM' AND econ.audience_format='PPV'
       THEN econ.ppv_buys END AS ppv_buys
      FROM ppw_completed_shows r
      JOIN ppw_show_economics econ ON econ.world_id=r.world_id
       AND econ.show_id=r.show_id AND econ.promotion_id=r.promotion_id
      JOIN ppw_booking_drafts draft ON draft.world_id=r.world_id
       AND draft.draft_id=r.show_id AND draft.status='SUBMITTED'
      WHERE r.world_id=w.world_id AND r.promotion_id=p.promotion_id
      ORDER BY r.year DESC,r.week DESC,r.show_id DESC LIMIT 12) r
     WHERE (r.year-1)*52+r.week-1>=
      greatest(0,(w.year-1)*52+w.week-26)
    ) results ON TRUE
    WHERE w.world_id=$1
   `,[input.worldId,input.playerId,input.promotionId]);
   if(rows.length!==1)throw new Error("Only your promotion can sign a commercial deal");
   const p=rows[0]!,start=(p.year-1)*52+p.week-1;
   // An active agreement prevents speculative replacement/compound upgrades.
   const finishingTv=p.finishing.find(d=>d.kind==="BROADCAST");
   const finishingSponsor=p.finishing.find(d=>d.kind==="SPONSOR");
   const media=finishingTv?.baselineIncome??p.weeklyMediaIncome;
   const sponsor=finishingSponsor?.baselineIncome??p.weeklySponsorIncome;
   const reach=finishingTv?.baselineReach??p.mediaReach;
   const valid=humanCommercialOffers(p,{...p,mediaReach:reach,weeklyMediaIncome:media,
    weeklySponsorIncome:sponsor,currentWeekIndex:start,
    renewingBroadcaster:finishingTv}).find(x=>x.code===input.offerCode);
   if(!valid)throw new Error("This commercial offer is no longer available");
   if(p.existing_kinds.includes(valid.kind))
    throw new Error("A current agreement must expire before new terms are available");
   // World revision lock serializes human claims; a partial unique index
   // also protects future exclusive signings from non-command writers.
   const renewing=p.finishing.find(d=>d.kind===valid.kind);
   const sealed=p.shared||!!renewing;
   const held=await tx.query<{promotion_id:string}>(`
    SELECT promotion_id FROM ppw_commercial_deals
    WHERE world_id=$1 AND offer_code=$2 AND status='ACTIVE' AND end_week_index>=$3
    ORDER BY promotion_id LIMIT 1
   `,[input.worldId,valid.code,start+(sealed&&!p.preparation_week?1:0)]);
   if(held.length)throw new Error(
    "This partner already has an exclusive agreement in your World");
   const baselineIncome=valid.kind==="BROADCAST"?
    media!:sponsor!;
   const baselineReach=valid.kind==="BROADCAST"?
    Math.min(100,reach!):null;
   const agreedReach=valid.kind==="BROADCAST"?
    Math.min(100,baselineReach!+valid.reachIncrease):null;
   const dealId="commercial-"+randomUUID();
   const time=COMMERCIAL_COMPANIES[valid.code];
   // Advertised network terms determine the recurring TV weekday.
   const sameSlot=renewing?.offerCode===valid.code?renewing:undefined;
   const airingDay=valid.kind==="BROADCAST"?sameSlot?.airingDay??time?.preferredDay??5:null;
   const airingHour=valid.kind==="BROADCAST"?
    sameSlot?.airingHour??Number(time?.airtime.slice(0,2)??"20"):null;
   const effectiveStart=start+(sealed&&!p.preparation_week?1:0);
   if(airingDay!==null){
    // Reconcile existing TV plans before signing, never quietly move a
    // player's submitted card into an unexpected broadcast slot.
    const conflict=await tx.query<{draft_id:string}>(`
     SELECT draft_id FROM ppw_booking_drafts
     WHERE world_id=$1 AND promotion_id=$2 AND booking_class='REGULAR'
      AND status IN ('DRAFT','SUBMITTED') AND show_day IS NOT NULL
      AND ${weekDateRangeSql("","$3","$4")} AND show_day<>$5
     ORDER BY year,week LIMIT 1`,
     [input.worldId,input.promotionId,effectiveStart,effectiveStart+valid.termWeeks-1,airingDay]);
    if(conflict.length)throw new Error(
     "Your planned weekly shows must use "+
      ["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"][airingDay-1]+
     " before signing. Change their dates in Planner.");
   }
   if(sealed){
    const queued=await tx.query(`
     INSERT INTO ppw_sealed_commercial_offers(world_id,offer_id,promotion_id,player_id,
      week_index,kind,offer_code,agreed_income,reach_increase,term_weeks,
      airing_day,airing_hour,audience_fit,mandate_target)
     VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
     ON CONFLICT DO NOTHING RETURNING offer_id`,
     [input.worldId,dealId,input.promotionId,input.playerId,start,valid.kind,valid.code,
      valid.weeklyIncome,valid.reachIncrease,valid.termWeeks,airingDay,airingHour,
      commercialPartnerFit(p,valid.code),valid.mandateTarget??null]);
    if(!queued.length)throw new Error("You already submitted a private offer for this category this week");
    return {accepted:true,pending:true,offerId:dealId,kind:valid.kind,offerCode:valid.code,
     weeklyIncome:valid.weeklyIncome,reachIncrease:valid.reachIncrease,
     endWeekIndex:effectiveStart+valid.termWeeks-1,airingDay,airingHour};
   }
   await tx.query(`
    INSERT INTO ppw_commercial_deals(world_id,deal_id,promotion_id,kind,
     offer_code,status,baseline_income,agreed_income,baseline_reach,
     agreed_reach,start_week_index,end_week_index,source,exclusive_rights,
     airing_day,airing_hour,mandate_target,weekly_tv)
    VALUES($1,$2,$3,$4,$5,'ACTIVE',$6,$7,$8,$9,$10,$11,'HUMAN',true,$12,$13,$14,$15)
   `,[input.worldId,dealId,input.promotionId,valid.kind,valid.code,
    baselineIncome,valid.weeklyIncome,baselineReach,agreedReach,start,
    start+valid.termWeeks-1,airingDay,airingHour,valid.mandateTarget??null,
    valid.kind==="BROADCAST"&&networkExpectsWeeklyTv(p.tier)]);
   await tx.query(`
    UPDATE ppw_promotions SET
     weekly_media_income=CASE WHEN $3='BROADCAST' THEN $4
      ELSE weekly_media_income END,
     weekly_sponsor_income=CASE WHEN $3='SPONSOR' THEN $4
      ELSE weekly_sponsor_income END,
     media_reach=CASE WHEN $3='BROADCAST' THEN $5 ELSE media_reach END
    WHERE world_id=$1 AND promotion_id=$2
   `,[input.worldId,input.promotionId,valid.kind,valid.weeklyIncome,agreedReach]);
   await tx.query(`
    INSERT INTO ppw_ledger_events(world_id,year,week,event_type,payload)
    VALUES($1,$2,$3,'COMMERCIAL_DEAL_SIGNED',
     jsonb_build_object('promotionId',$4::text,'kind',$5::text,
      'dealId',$6::text,'income',$7::bigint,'termWeeks',$8::integer))
   `,[input.worldId,p.year,p.week,input.promotionId,valid.kind,dealId,
    valid.weeklyIncome,valid.termWeeks]);
   return {accepted:true,dealId,kind:valid.kind,offerCode:valid.code,
    weeklyIncome:valid.weeklyIncome,reachIncrease:valid.reachIncrease,
    endWeekIndex:start+valid.termWeeks-1,airingDay,airingHour};
  }});
}
