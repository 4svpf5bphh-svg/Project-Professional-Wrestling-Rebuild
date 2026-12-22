import {humanRatingsRivalrySql,type HumanRatingsRivalry} from "./multiplayer-rivalry.js";
import {foundingCommercialReferenceSql,preparationMarketSql,humanCommercialOffers} from "./founding-commercial-reference.js";
import {isFoundingBroadcastRecovery} from "../domain/commercial-offers.js";
import {originalAnnualTier,promotionOperatingScale} from "../domain/living-career.js";
import {productionVenueScale} from "../domain/event-financial-preview.js";
import {rightHandColumn,rightHandView,type RightHandRow} from "./right-hand.js";
import type {DeliveryStatus} from "../domain/show-delivery.js";
import {careerOfferSql,type CareerOffer} from "./voluntary-career-moves.js";
import {boardCrowdFormSql,boardMandateTerms,type BoardSeason} from "./board-seasons.js";
import {seasonAudienceProgressSql,type SeasonAudienceProgress} from "./living-world-promotions.js";
import {effectiveHouseStyle,HOUSE_STYLE_WEEKS,type HouseStyleTransition,type Philosophy}
 from "../domain/promotion-house-style.js";
import {sharedShowShareSql,sharedShowAmountsSql} from "./shared-show-finance.js";
import type {SportingGoalKind} from "./promotion-sporting-goals.js";
import {sharedManagerMarketSql} from "./sealed-staff-market.js";
import {probationPay,upcomingBroadcasterMandate,type BroadcasterMandate} from "../domain/broadcaster-mandates.js";
import type {CommercialMarketReceipt} from "./sealed-commercial-market.js";
import {featuredActCost,type FeaturedActOption,type deliverFeaturedAct} from "../domain/featured-act.js";
import {featuredActOptions,featuredCandidatesSql} from "./featured-acts.js";
import {weekDateRangeSql} from "./week-date-sql.js";
/** Private promotion business desk. Original resolved finances only: current
 * canonical balances, paid commitments, settled show receipts and local market
 * strength. Four bounded SQL reads, no cloned finance snapshots or World blob.
 */
import type {TransactionPool} from "./transaction.js";
import {withSqlClient} from "./postgres.js";

import {earnedPromotionIdentity} from "../domain/earned-promotion-identity.js";
import {agreedScheduleSql} from "./broadcast-network-audit.js";
import {assessBroadcastNetwork} from "../domain/broadcast-network-review.js";
import {promotionCompetitionProjectionSql,type PromotionCompetitionCard}
 from "./promotion-competition.js";
import {readWeeklyRatingsStory,validateWeeklyStoryCopy,WEEKLY_RATINGS_STORY} from "../domain/weekly-world-editorial.js";
import {recentFinanceSql,type FinanceLine,type FinanceEntry} from "./business-financial-activity.js";
import {businessOutlook,type WeeklyBusinessCommitments} from "../domain/business-outlook.js";
import {originalProductionCost,originalTravelCost,type ShowTier} from "../domain/legacy-show-economics.js";

function operatingReview(tier:ShowTier,basis:number|null,baseline:number|null){
 const scale=promotionOperatingScale[tier];
 const retained=basis===null?Number(baseline)+scale.firstReviewIncrease:Math.round(basis*scale.units);
 const next=originalAnnualTier(tier,100);
 const expanded=Math.round((basis??retained/scale.units)*promotionOperatingScale[next].units);
 return {retained,expanded};
}

export async function readBusinessWorkspace(pool:TransactionPool,scope:{
 worldId:string;promotionId:string;playerId:string
}){
 const {worldId,promotionId,playerId}=scope;
 if(![worldId,promotionId,playerId].every(v=>typeof v==="string"&&
  v.length>0&&v.length<=200))throw new Error("Invalid business scope");
 return withSqlClient(pool,async tx=>{
  const rows=await tx.query<{
   year:number;week:number;revision:number|string;phase:string;shared:boolean;preparation_week:number|null;founding:boolean;name:string;tier:ShowTier;kp_style:string|null;
   home_market_name:string|null;media_reach:number|null;
   cash:string;debt:string;weekly_media_income:string|null;
   weekly_sponsor_income:string|null;weekly_fixed_overhead:string|null;
   foundingMediaReference:number|null;foundingSponsorReference:number|null;
   last_weekly_net:string|null;runway_weeks:number|null;
   overhead_basis:number|null;first_review_overhead:number|null;
   remaining_roster_potential:string;remaining_roster_guaranteed:string;
   financial_distress:string|null;guarantees:string;staff_payroll:string;
   administration_since_week:number|null;administration_loss_weeks:number;administration_recovery_weeks:number;
   finance_horizon:(WeeklyBusinessCommitments&{regular:number;major:number;away:number;crew?:number})[]|null;
   spending_plan:{weeklyWageLimit:number;showTalentLimit:number;cashReserve:number}|null;
   standing_prestige:number|null;standing_fan:number|null;
   standing_business:number|null;standing_talent:number|null;
   standing_year:number|null;board:BoardSeason|null;career_offer:CareerOffer|null;
   board_form:number|null;season_audience:SeasonAudienceProgress|null;
   cp:PromotionCompetitionCard|null;right_hand:RightHandRow|null;
   ratings_editorial:{year:number;week:number;story:unknown;copy:unknown}|null;
   finance_event_count:number;finance_categories:FinanceLine[];
   finance_recent:FinanceEntry[];
   last_remote_merchandise:string|null;merchandise_sellers:{personId:string;name:string;amount:number}[];
   feature_options:{personId:string;name:string;exposure:number}[]|null;
   featured_commitment:Omit<FeaturedActOption,"cost">|null;
   latest_featured_act:{year:number;week:number;name:string|null;receipt:ReturnType<typeof deliverFeaturedAct>["receipt"]}|null;
   commercial_deals:{dealId:string;kind:"BROADCAST"|"SPONSOR";offerCode:string;
    weeklyIncome:number;baselineIncome:number;reachIncrease:number;agreedReach:number|null;
    startWeekIndex:number;endWeekIndex:number;source:"HUMAN"|"AI";
    airingDay:number|null;airingHour:number|null;
    lastBonus?:number|null;lastSlotChange:number|null;weeklyTv:boolean;baselineReach:number|null;mandateTarget?:number|null;mandateProgress?:BroadcasterMandate|null;
    regularSchedule:{cadenceWeeks:number;anchorWeek:number}[]|null}[];
   commercial_bids:CommercialMarketReceipt[];mandate_cancellation:string|null;
   arena_style?:import("../domain/arena-style.js").ArenaStyle|null;house_style?:HouseStyleTransition|null;booking_philosophy?:Philosophy|null;
   sporting_goal:{kind:SportingGoalKind;startWeekIndex:number;targetWeeks:number;completedWeeks:number}|null;
   human_ratings:HumanRatingsRivalry[]|null;
   world_partner_claims:{offerCode:string;promotionId:string;promotionName:string;
    airingDay:number|null;airingHour:number|null;startWeekIndex:number;
    endWeekIndex:number;kind:"BROADCAST"|"SPONSOR"}[];
  }>(`
   SELECT w.year,w.week,w.revision,w.phase,
    (${humanRatingsRivalrySql("w.world_id","p.promotion_id","$2")}) AS human_ratings,
    ${rightHandColumn("w","p.promotion_id","$2","'FINANCE'")},(w.preparation_week IS NOT NULL OR ${sharedManagerMarketSql}) AS shared,p.name,p.tier,p.cash::text,p.debt::text,
    (SELECT k.style FROM ppw_kp_promotion_styles k WHERE k.world_id=p.world_id
     AND k.promotion_id=p.promotion_id AND k.player_id=$2) AS kp_style,
     p.media_reach,p.arena_style,p.house_style,p.booking_philosophy,
     (SELECT market.name FROM ppw_markets market
      WHERE market.world_id=p.world_id
       AND market.market_id=p.home_market_id) AS home_market_name,
     p.weekly_media_income::text,p.weekly_sponsor_income::text,
     ${foundingCommercialReferenceSql},${preparationMarketSql},
     p.weekly_fixed_overhead::text,p.last_weekly_net::text,
     CASE WHEN w.show_economics_enabled THEN survival.overhead_scale_basis::float8 END AS overhead_basis,
     CASE WHEN w.show_economics_enabled AND survival.overhead_scale_basis IS NULL
      THEN coalesce(survival.baseline_weekly_fixed_overhead,p.weekly_fixed_overhead)::float8 END AS first_review_overhead,
     p.runway_weeks,p.financial_distress,p.administration_since_week,
     p.administration_loss_weeks,p.administration_recovery_weeks,
     -- A remaining-term commitment is a scenario, not a payable liability.
     -- The same signed contract rows already indexed for the owner are
     -- projected in SQL; never sum past bonuses or invent future income.
     coalesce((SELECT sum(
      greatest(0,contract.expires_week_index-
       greatest(contract.start_week_index,(w.year-1)*52+w.week-1)+1)
       *contract.weekly_guarantee +
      CASE WHEN contract.remaining_dates IS NULL THEN 0 ELSE
       least(greatest(0,contract.remaining_dates),
        greatest(0,contract.expires_week_index-
         greatest(contract.start_week_index,(w.year-1)*52+w.week-1)+1))
        *contract.appearance_fee END
     )::text FROM ppw_contracts contract
      WHERE contract.world_id=p.world_id AND contract.promotion_id=p.promotion_id
       AND contract.status='SIGNED'),'0') AS remaining_roster_potential,
     coalesce((SELECT sum(
      greatest(0,contract.expires_week_index-
       greatest(contract.start_week_index,(w.year-1)*52+w.week-1)+1)
       *contract.weekly_guarantee
     )::text FROM ppw_contracts contract
      WHERE contract.world_id=p.world_id AND contract.promotion_id=p.promotion_id
       AND contract.status='SIGNED'),'0') AS remaining_roster_guaranteed,
     standing.prestige AS standing_prestige,
     standing.fan_reputation AS standing_fan,
     standing.business_reputation AS standing_business,
     standing.talent_reputation AS standing_talent,
     standing.last_evaluated_year AS standing_year,
     ${seasonAudienceProgressSql} AS season_audience,
     CASE WHEN w.week<=39 AND standing.world_id IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM ppw_board_seasons b WHERE (b.world_id,b.promotion_id,b.year)=(p.world_id,p.promotion_id,w.year)
     ) THEN (${boardCrowdFormSql}) END AS board_form,
     (${careerOfferSql}) AS career_offer,
     (SELECT jsonb_build_object('year',b.year,'objective',b.objective,'status',b.status,
      'startedWeek',b.started_week,'targetWeeks',b.target_weeks,'qualifiedWeeks',b.qualified_weeks,
      'audienceFloor',b.audience_floor,'confidence',b.confidence)
      FROM ppw_board_seasons b WHERE (b.world_id,b.promotion_id)=(p.world_id,p.promotion_id)
       AND b.year BETWEEN w.year-1 AND w.year ORDER BY b.year DESC LIMIT 1) AS board,
     ${promotionCompetitionProjectionSql("w.world_id","p.promotion_id")}
      AS cp,
     (SELECT jsonb_build_object('year',b.year,'week',b.week,'story',b.rating_story,'copy',b.copy_json->($4::text))
      FROM ppw_weekly_world_editorial b WHERE b.world_id=w.world_id
       AND (b.year,b.week)<(w.year,w.week)
       AND NOT EXISTS(SELECT 1 FROM ppw_world_update_runs r
        WHERE w.phase='UPDATING' AND r.world_id=b.world_id AND r.year=b.year AND r.week=b.week AND r.state='ACTIVE')
      ORDER BY b.year DESC,b.week DESC LIMIT 1) AS ratings_editorial,
     financial.finance_event_count,financial.finance_categories,financial.finance_recent,
     financial.last_remote_merchandise,financial.merchandise_sellers,financial.latest_featured_act,
     CASE WHEN w.phase='OPEN' AND w.show_economics_enabled AND p.weekly_media_income IS NOT NULL
      AND p.weekly_sponsor_income IS NOT NULL AND p.weekly_fixed_overhead IS NOT NULL THEN
      (SELECT jsonb_agg(to_jsonb(act)-'performer') FROM (
       ${featuredCandidatesSql("p.world_id","p.promotion_id","((w.year-1)*52+w.week-1)")}) act)
     END AS feature_options,
     (SELECT jsonb_build_object('personId',person.person_id,'name',person.name,'contacts',p.featured_act_contacts)
      FROM ppw_people person WHERE person.world_id=p.world_id AND person.person_id=p.featured_act_person_id
       AND w.phase='OPEN' AND p.featured_act_week_index=(w.year-1)*52+w.week-1) AS featured_commitment,
     (SELECT jsonb_build_object('kind',goal.goal,'startWeekIndex',goal.start_week_index,
      'targetWeeks',goal.target_weeks,'completedWeeks',(
       SELECT count(DISTINCT (e.year,e.week)) FROM ppw_show_economics e
       JOIN ppw_booking_drafts d ON d.world_id=e.world_id AND d.draft_id=e.show_id
        AND d.promotion_id=e.promotion_id AND d.status='SUBMITTED'
       JOIN ppw_completed_shows result ON result.world_id=e.world_id AND result.show_id=e.show_id
        AND result.promotion_id=e.promotion_id AND result.year=e.year AND result.week=e.week
       WHERE e.world_id=goal.world_id AND e.promotion_id=goal.promotion_id
        AND (e.year,e.week) BETWEEN
         (goal.start_week_index/52+1,goal.start_week_index%52+1)
         AND ((goal.start_week_index+12)/52+1,(goal.start_week_index+12)%52+1)
        AND (e.year,e.week)<(w.year,w.week)
        AND CASE WHEN goal.goal='GATE' THEN e.net_result>0
         ELSE d.booking_class='REGULAR' AND e.audience_format='TV' AND result.crowd_response>=70 END))
      FROM ppw_promotion_sporting_goals goal
      WHERE goal.world_id=p.world_id AND goal.promotion_id=p.promotion_id) AS sporting_goal,
     CASE WHEN plan.world_id IS NULL THEN NULL ELSE jsonb_build_object(
      'weeklyWageLimit',plan.weekly_wage_limit::double precision,
      'showTalentLimit',plan.show_talent_limit::double precision,
      'cashReserve',plan.cash_reserve::double precision) END AS spending_plan,
     COALESCE((SELECT jsonb_agg(to_jsonb(agreement)) FROM (
      SELECT d.deal_id AS "dealId",d.kind,d.offer_code AS "offerCode",
       d.agreed_income::double precision AS "weeklyIncome",
       d.baseline_income::double precision AS "baselineIncome",
       coalesce(d.agreed_reach-d.baseline_reach,0) AS "reachIncrease",d.agreed_reach AS "agreedReach",
       d.start_week_index AS "startWeekIndex",d.end_week_index AS "endWeekIndex",
       d.source,d.airing_day AS "airingDay",d.airing_hour AS "airingHour",
       d.baseline_reach AS "baselineReach",d.mandate_target AS "mandateTarget",
       d.mandate_progress AS "mandateProgress",
       (SELECT bonus.amount::float8 FROM ppw_commercial_bonus_receipts bonus
        WHERE bonus.world_id=d.world_id AND bonus.deal_id=d.deal_id AND bonus.promotion_id=d.promotion_id
        AND (bonus.year,bonus.week)=
         (CASE WHEN w.week=1 THEN w.year-1 ELSE w.year END,CASE WHEN w.week=1 THEN 52 ELSE w.week-1 END)
        AND w.phase='OPEN') AS "lastBonus",
       d.weekly_tv AS "weeklyTv",
       ${agreedScheduleSql("d",`(SELECT jsonb_agg(jsonb_build_object(
        'cadenceWeeks',series.cadence_weeks,'anchorWeek',series.anchor_week)
        ORDER BY series.series_id)
        FROM (SELECT series_id,cadence_weeks,anchor_week FROM ppw_show_series
         WHERE world_id=d.world_id AND promotion_id=d.promotion_id
          AND active AND event_type='REGULAR'
         ORDER BY series_id LIMIT 16) series)`)} AS "regularSchedule",
       (SELECT max((e.payload->>'effectiveWeekIndex')::integer)
        FROM ppw_ledger_events e
        WHERE e.world_id=d.world_id AND e.event_type='BROADCAST_SLOT_CHANGED'
         AND e.payload->>'dealId'=d.deal_id) AS "lastSlotChange"
      FROM ppw_commercial_deals d
      WHERE d.world_id=p.world_id AND d.promotion_id=p.promotion_id
       AND d.status='ACTIVE'
      ORDER BY d.kind,d.deal_id LIMIT 2
     ) agreement),'[]'::jsonb) AS commercial_deals,
     (SELECT d.offer_code FROM ppw_commercial_deals d
      WHERE d.world_id=p.world_id AND d.promotion_id=p.promotion_id
       AND d.status='EXPIRED' AND d.kind='BROADCAST'
       AND d.end_week_index BETWEEN greatest(0,(w.year-1)*52+w.week-5) AND (w.year-1)*52+w.week-2
       AND d.mandate_progress->>'stage'='CANCELLED'
      ORDER BY d.end_week_index DESC LIMIT 1) AS mandate_cancellation,
     COALESCE((SELECT jsonb_agg(to_jsonb(receipt)) FROM(
      SELECT b.kind,b.offer_code AS "offerCode",b.agreed_income AS "weeklyIncome",
       b.term_weeks AS "termWeeks",b.airing_day AS "airingDay",b.airing_hour AS "airingHour",
       b.week_index AS "weekIndex",b.status
      FROM ppw_sealed_commercial_offers b
      WHERE b.world_id=w.world_id AND b.promotion_id=$3 AND b.player_id=$2
       AND b.week_index BETWEEN (w.year-1)*52+w.week-2 AND (w.year-1)*52+w.week-1
      ORDER BY b.week_index DESC,b.kind LIMIT 4
     ) receipt),'[]'::jsonb) AS commercial_bids,
     COALESCE((SELECT jsonb_agg(to_jsonb(claim)) FROM(
      SELECT d.offer_code AS "offerCode",d.promotion_id AS "promotionId",
       other.name AS "promotionName",d.end_week_index AS "endWeekIndex",
       d.airing_day AS "airingDay",d.airing_hour AS "airingHour",
       d.start_week_index AS "startWeekIndex",
       d.kind
      FROM ppw_commercial_deals d
      JOIN ppw_promotions other ON other.world_id=d.world_id
       AND other.promotion_id=d.promotion_id
      WHERE d.world_id=w.world_id AND d.status='ACTIVE'
      ORDER BY d.kind,d.offer_code,d.promotion_id LIMIT 34
     ) claim),'[]'::jsonb) AS world_partner_claims,
     COALESCE((SELECT sum(c.weekly_guarantee)
      FROM ppw_contracts c WHERE c.world_id=p.world_id
       AND c.promotion_id=p.promotion_id AND c.status='SIGNED'
       AND c.start_week_index <= (w.year-1)*52+w.week-1
       AND c.expires_week_index >= (w.year-1)*52+w.week-1),0)::text AS guarantees,
     COALESCE((SELECT sum(e.weekly_salary)
      FROM ppw_staff_employments e WHERE e.world_id=p.world_id
       AND e.promotion_id=p.promotion_id AND e.status='ACTIVE'
       AND e.start_week_index <= (w.year-1)*52+w.week-1
       AND e.expires_week_index >= (w.year-1)*52+w.week-1),0)::text AS staff_payroll,
     CASE WHEN w.phase='OPEN' AND p.weekly_media_income IS NOT NULL
      AND p.weekly_sponsor_income IS NOT NULL AND p.weekly_fixed_overhead IS NOT NULL
     THEN (
      SELECT jsonb_agg(jsonb_build_object('weekIndex',calendar.week_index,
       'wrestlerWages',coalesce(wrestlers.wages,0),
       'staffWages',coalesce(staff.wages,0),
       'plannedVenueHire',coalesce(events.hire,0),'regular',events.regular,
       'major',events.major,'away',events.away)||CASE WHEN events.crew>0
        THEN jsonb_build_object('crew',events.crew) ELSE '{}'::jsonb END ORDER BY calendar.week_index)
      FROM generate_series((w.year-1)*52+w.week-1,(w.year-1)*52+w.week+4) calendar(week_index)
      LEFT JOIN LATERAL (
       SELECT sum(CASE WHEN calendar.week_index<=c.expires_week_index THEN c.weekly_guarantee
        ELSE (renewal.proposed_terms->>'weeklyGuarantee')::bigint END) AS wages
       FROM ppw_contracts c
       LEFT JOIN ppw_contract_renewal_proposals renewal ON renewal.world_id=c.world_id
        AND renewal.contract_id=c.contract_id AND renewal.status='ACCEPTED'
        AND calendar.week_index>c.expires_week_index
        AND (renewal.proposed_terms->>'family') IN ('EXCLUSIVE','LIMITED_NON_EXCLUSIVE')
        AND (renewal.proposed_terms->>'termWeeks')::integer BETWEEN 1 AND 52
        AND (renewal.proposed_terms->>'dateEntitlement')::integer BETWEEN 1 AND 104
       WHERE c.world_id=p.world_id AND c.promotion_id=p.promotion_id AND c.status='SIGNED'
        AND calendar.week_index BETWEEN c.start_week_index AND c.expires_week_index+
         coalesce((renewal.proposed_terms->>'termWeeks')::integer,0)
      ) wrestlers ON true
      LEFT JOIN LATERAL (
       SELECT sum(e.weekly_salary) AS wages FROM ppw_staff_employments e
       WHERE e.world_id=p.world_id AND e.promotion_id=p.promotion_id AND e.status='ACTIVE'
        AND calendar.week_index BETWEEN e.start_week_index AND e.expires_week_index
      ) staff ON true
      LEFT JOIN LATERAL (
       SELECT sum(v.weekly_hire_cost) AS hire,
        coalesce(sum(CASE d.production_level WHEN 'LEAN' THEN .85 WHEN 'PREMIUM' THEN 1.2 ELSE 1 END)
         FILTER(WHERE d.event_type='REGULAR'),0) AS regular,
        coalesce(sum(CASE d.production_level WHEN 'LEAN' THEN .85 WHEN 'PREMIUM' THEN 1.2 ELSE 1 END)
         FILTER(WHERE d.event_type='MAJOR'),0) AS major,
        count(*) FILTER(WHERE d.market_id<>p.home_market_id AND d.event_type IS NOT NULL) AS away,
        sum(round(least(scale.maximum,greatest(0,v.capacity-scale."includedSeats")*scale."perSeat")*
          CASE d.production_level WHEN 'LEAN' THEN .85 WHEN 'PREMIUM' THEN 1.2 ELSE 1 END))
         FILTER(WHERE d.event_type IS NOT NULL AND v.capacity IS NOT NULL AND
          (d.capacity_production_budget OR d.booking_expected_demand IS NULL)) AS crew
       FROM ppw_booking_drafts d
       JOIN ppw_venues v ON v.world_id=d.world_id AND v.venue_id=d.venue_id
        AND v.market_id=d.market_id AND v.status='ACTIVE'
       CROSS JOIN LATERAL jsonb_to_record(('${JSON.stringify(productionVenueScale)}'::jsonb)->p.tier)
        scale("includedSeats" integer,"perSeat" integer,maximum integer)
       WHERE w.show_economics_enabled AND d.world_id=p.world_id AND d.promotion_id=p.promotion_id
        AND ${weekDateRangeSql("d","calendar.week_index","calendar.week_index")}
        AND d.status IN ('DRAFT','SUBMITTED')
      ) events ON true
     ) END AS finance_horizon
   FROM ppw_worlds w JOIN ppw_promotion_controls c
    ON c.world_id=w.world_id AND c.player_id=$2 AND c.promotion_id=$3 AND c.active
   JOIN ppw_memberships m ON m.world_id=w.world_id
    AND m.player_id=c.player_id AND m.status='ACTIVE'
   JOIN ppw_promotions p ON p.world_id=w.world_id AND p.promotion_id=c.promotion_id
    AND p.lifecycle='ACTIVE'
   LEFT JOIN ppw_promotion_survival survival ON (survival.world_id,survival.promotion_id)=(p.world_id,p.promotion_id)
   LEFT JOIN ppw_promotion_standings standing
    ON standing.world_id=p.world_id AND standing.promotion_id=p.promotion_id
   LEFT JOIN ppw_promotion_spending_plans plan
    ON plan.world_id=p.world_id AND plan.promotion_id=p.promotion_id
   ${recentFinanceSql}
   WHERE w.world_id=$1`,[worldId,playerId,promotionId,WEEKLY_RATINGS_STORY]);
  if(rows.length!==1)throw new Error("Business access denied");
  const w=rows[0]!;
  // A bounded SQL candidate set must never masquerade as a full activity total.
  if(w.finance_event_count>500)throw new Error("Four-week activity exceeds reporting bounds");
  const activity=w.finance_categories;
  const merchandiseGross=activity.find(line=>line.category==="MERCHANDISE_SALES")?.amount??0;
  const merchandiseCost=-(activity.find(line=>line.category==="MERCHANDISE_COST")?.amount??0);
  const featuredSpend=-(activity.find(line=>line.category==="FEATURED_ACT_COST")?.amount??0);
  const earned=activity.reduce((sum,line)=>sum+Math.max(0,line.amount),0);
  const spent=activity.reduce((sum,line)=>sum+Math.max(0,-line.amount),0);
  const shows=await tx.query<{
   show_id:string;year:number;week:number;show_day:number|null;
   show_name:string|null;booking_class:string;
   attendance:number;expected_demand:number;
   gate_revenue:string;ppv_revenue?:string|null;venue_cost:string;production_cost:string;
   merchandise_gross?:string;merchandise_cost?:string;
   travel_cost:string;appearance_fees:string;total_cost:string;
   net_result:string;incremental_cash:string;crowd_response:string|number;
   audience_format:string|null;tv_household_rating:string|null;
   estimated_viewers:string|null;ppv_buys:string|null;
   ratings_war_base_rating:string|null;ratings_war_opponents:number|null;programme_status:DeliveryStatus|null;
   creative_workrate:number;creative_spectacle:number;
   creative_stars:number;creative_stories:number;
  }>(`
   WITH events AS (
    (SELECT e.show_id FROM ppw_show_economics e WHERE e.world_id=$1 AND e.promotion_id=$2
     ORDER BY e.year DESC,e.week DESC,e.show_id DESC LIMIT 13)
    UNION ALL
    (SELECT j.show_id FROM ppw_shared_supershows j WHERE j.world_id=$1 AND j.promotion_b=$2 AND j.status='CERTIFIED'
     ORDER BY j.year DESC,j.week DESC,j.show_id DESC LIMIT 13)
   )
   SELECT e.show_id,e.year,e.week,d.show_name,d.booking_class,d.show_day,
    e.attendance,e.expected_demand,${sharedShowAmountsSql("e")},cs.crowd_response,
    e.audience_format,e.tv_household_rating::text,
    e.estimated_viewers::text,e.ppv_buys::text,
    e.ratings_war_base_rating::text,e.ratings_war_opponents,
    CASE WHEN e.programme_delivery->>'format'='TV'
     THEN e.programme_delivery->>'status' END AS programme_status,
    style.workrate AS creative_workrate,style.spectacle AS creative_spectacle,
    style.stars AS creative_stars,style.stories AS creative_stories
   FROM events JOIN ppw_show_economics e ON e.world_id=$1 AND e.show_id=events.show_id
   JOIN ppw_completed_shows cs
    ON cs.world_id=e.world_id AND cs.show_id=e.show_id
   JOIN ppw_booking_drafts d
    ON d.world_id=e.world_id AND d.draft_id=e.show_id
   LEFT JOIN ppw_shared_supershows j ON j.world_id=e.world_id AND j.show_id=e.show_id AND j.status='CERTIFIED'
   ${sharedShowShareSql("e","j","$2")}
   LEFT JOIN LATERAL (
    SELECT
     count(*) FILTER (WHERE slot.payload->>'intent'
      IN ('TECHNICAL','COMPETITIVE'))::integer AS workrate,
     count(*) FILTER (WHERE slot.payload->>'intent'
      IN ('HIGH_RISK','EPIC'))::integer AS spectacle,
     count(*) FILTER (WHERE slot.payload->>'intent'='SHOWCASE')::integer AS stars,
     count(*) FILTER (WHERE slot.payload->>'intent'
      IN ('STORY','PROTECTIVE'))::integer AS stories
    FROM ppw_card_slots slot
    JOIN ppw_completed_show_matches result
     ON result.world_id=slot.world_id AND result.show_id=slot.draft_id
     AND result.match_id=slot.slot_id
    WHERE slot.world_id=e.world_id AND slot.draft_id=e.show_id
     AND slot.kind='MATCH'
   ) style ON true
   ORDER BY e.year DESC,e.week DESC,e.show_id DESC LIMIT 13`,
   [worldId,promotionId]);
  if(shows.length>13)throw new Error("Event receipt read exceeded limit");
  const territories=await tx.query<{
   market_id:string;name:string;
   awareness:number;live_strength:number;loyalty:number;is_home:boolean;
   rival_name:string|null;rival_live_strength:number|null;
  }>(`
   SELECT s.market_id,m.name,s.awareness,s.live_strength,s.loyalty,
    (p.home_market_id=s.market_id) AS is_home,
    opponent.name AS rival_name,opponent.live_strength AS rival_live_strength
   FROM ppw_promotion_market_states s
   JOIN ppw_markets m ON m.world_id=s.world_id AND m.market_id=s.market_id
   JOIN ppw_promotions p ON p.world_id=s.world_id AND p.promotion_id=s.promotion_id
   LEFT JOIN LATERAL (
    SELECT rival_p.name,rival_s.live_strength
    FROM ppw_promotion_market_states rival_s
    JOIN ppw_promotions rival_p ON rival_p.world_id=rival_s.world_id
     AND rival_p.promotion_id=rival_s.promotion_id AND rival_p.lifecycle='ACTIVE'
    WHERE rival_s.world_id=s.world_id AND rival_s.market_id=s.market_id
     AND rival_s.promotion_id<>s.promotion_id
    ORDER BY rival_s.live_strength DESC,rival_s.promotion_id LIMIT 1
   ) opponent ON true
   WHERE s.world_id=$1 AND s.promotion_id=$2
   ORDER BY is_home DESC,s.live_strength DESC,s.market_id LIMIT 41`,
   [worldId,promotionId]);
  if(territories.length>40)throw new Error("Territory reporting limit reached");
  // Pick the latest certified regular TV episode, then read at most six
  // episodes per displayed broadcaster from the same bounded archive.
  const competitorBroadcasts=await tx.query<{
   promotion_id:string;promotion_name:string;show_name:string|null;
   show_day:number|null;year:number;week:number;household_rating:string;
   estimated_viewers:string|null;network_offer_code:string|null;
   human_managed:boolean;ratings_war_base_rating:string|null;
   ratings_war_opponents:number|null;airing_hour:number|null;
   history:{showId:string;showName:string;year:number;week:number;
    householdRating:number;estimatedViewers:number|null}[];
  }>(`
   WITH episodes AS MATERIALIZED (
    SELECT e.world_id,e.show_id,e.promotion_id,d.show_name,d.show_day,e.year,e.week,
     e.tv_household_rating AS household_rating,e.estimated_viewers,
     e.ratings_war_base_rating,e.ratings_war_opponents,
     (e.year-1)*52+e.week-1 AS week_index
    FROM ppw_show_economics e
    JOIN ppw_booking_drafts d ON d.world_id=e.world_id AND d.draft_id=e.show_id
     AND d.promotion_id=e.promotion_id AND d.status='SUBMITTED' AND d.booking_class='REGULAR'
    JOIN ppw_completed_shows certified ON certified.world_id=e.world_id
     AND certified.show_id=e.show_id AND certified.promotion_id=e.promotion_id
     AND (certified.year,certified.week)=(e.year,e.week)
    WHERE e.world_id=$1 AND e.audience_format='TV' AND e.tv_household_rating IS NOT NULL
     AND ${weekDateRangeSql("e","greatest(0,$2-25)","$2")}
   ), histories AS (
    SELECT e.*,row_number() OVER (PARTITION BY e.promotion_id
     ORDER BY e.year DESC,e.week DESC,e.show_day DESC NULLS LAST,e.show_id DESC) AS episode_number
    FROM episodes e
   ), recent AS (
    SELECT h.*,p.name AS promotion_name
    FROM histories h JOIN ppw_promotions p ON p.world_id=h.world_id
     AND p.promotion_id=h.promotion_id AND p.lifecycle='ACTIVE'
    WHERE h.episode_number=1 AND (h.week_index >= $2-5 OR h.promotion_id=$3 OR h.promotion_id=$4)
    ORDER BY (h.promotion_id=$3) DESC,(h.promotion_id=$4) DESC,
     h.household_rating DESC,p.name,h.promotion_id LIMIT 20
   ), grouped_history AS (
    SELECT h.promotion_id,jsonb_agg(jsonb_build_object(
     'showId',h.show_id,'showName',coalesce(h.show_name,'Weekly show'),'year',h.year,'week',h.week,
     'householdRating',h.household_rating,'estimatedViewers',h.estimated_viewers)
     ORDER BY h.episode_number) AS history
    FROM histories h JOIN recent r USING(promotion_id)
    WHERE h.episode_number<=6 GROUP BY h.promotion_id
   )
   SELECT recent.*,agreement.offer_code AS network_offer_code,
    CASE WHEN coalesce(slot.old_day,agreement.airing_day) IS NOT NULL
     AND coalesce(slot.old_day,agreement.airing_day)<>recent.show_day THEN NULL
     ELSE coalesce(agreement.airing_hour,20) END AS airing_hour,
    history.history,EXISTS(SELECT 1 FROM ppw_promotion_controls controller
     WHERE controller.world_id=$1 AND controller.promotion_id=recent.promotion_id
      AND controller.active) AS human_managed
   FROM recent
   JOIN grouped_history history USING(promotion_id)
   LEFT JOIN LATERAL (
    SELECT d.deal_id,d.offer_code,d.airing_day,d.airing_hour FROM ppw_commercial_deals d
    WHERE d.world_id=recent.world_id AND d.promotion_id=recent.promotion_id AND d.kind='BROADCAST'
     AND recent.week_index BETWEEN d.start_week_index AND d.end_week_index
    ORDER BY d.start_week_index DESC,d.deal_id DESC LIMIT 1
   ) agreement ON true
   LEFT JOIN LATERAL (
    SELECT (change.payload->>'oldDay')::integer AS old_day FROM ppw_ledger_events change
    WHERE change.world_id=recent.world_id AND change.event_type='BROADCAST_SLOT_CHANGED'
     AND change.payload->>'dealId'=agreement.deal_id
     AND (change.payload->>'effectiveWeekIndex')::integer>recent.week_index
    ORDER BY change.year DESC,change.week DESC LIMIT 1
   ) slot ON true
   ORDER BY (recent.week_index >= $2-5) DESC,recent.household_rating DESC,
    recent.promotion_name,recent.promotion_id`,
   [worldId,(w.year-1)*52+w.week-1,promotionId,w.cp?.promotionId??null]);
  const number=(v:string|null)=>v===null?null:Number(v);
  const weeklyMedia=number(w.weekly_media_income);
  const weeklySponsor=number(w.weekly_sponsor_income);
  const weeklyOverhead=number(w.weekly_fixed_overhead);
  const guarantees=Number(w.guarantees),staffPayroll=Number(w.staff_payroll);
  const now=(w.year-1)*52+w.week-1;
  const certified=shows.filter(show=>
   (show.year-1)*52+show.week-1>=Math.max(0,now-25)&&
   (show.year-1)*52+show.week-1<=now).slice(0,12);
  const creative=shows.slice(0,12).reduce((a,row)=>{
   const counts=[row.creative_workrate,row.creative_spectacle,
    row.creative_stars,row.creative_stories];
   if(counts.some(n=>!Number.isSafeInteger(n)||n<0))
    throw new Error("Invalid certified match style counts");
   return {workrate:a.workrate+counts[0]!,spectacle:a.spectacle+counts[1]!,
    stars:a.stars+counts[2]!,stories:a.stories+counts[3]!,
    knownMatches:a.knownMatches+counts.reduce((x,y)=>x+y,0),
    completedShows:a.completedShows+(counts.some(n=>n>0)?1:0)};
  },{workrate:0,spectacle:0,stars:0,stories:0,
   knownMatches:0,completedShows:0});
  const creativeIdentity=earnedPromotionIdentity(creative);
  // A streamed PLE can have measured viewers without becoming a weekly
  // Nielsen broadcast. Keep the Business preview identical to the signing
  // and AI-bid rules: only certified REGULAR television affects TV terms.
  const tvReceipts=certified.filter(show=>show.booking_class==="REGULAR"&&
   show.audience_format==="TV"&&show.tv_household_rating!==null);
  const averageTvRating=tvReceipts.length?tvReceipts.reduce((n,show)=>
   n+Number(show.tv_household_rating),0)/tvReceipts.length:null;
  const premiumReceipts=certified.filter(show=>
   show.booking_class==="PREMIUM"&&show.audience_format==="PPV"&&
   show.ppv_buys!==null);
  const averagePpvBuys=premiumReceipts.length?
   premiumReceipts.reduce((n,show)=>n+Number(show.ppv_buys),0)/
    premiumReceipts.length:null;
  const finishingTv=w.commercial_deals.find(d=>d.kind==="BROADCAST"&&d.endWeekIndex===now);
  const finishingSponsor=w.commercial_deals.find(d=>d.kind==="SPONSOR"&&d.endWeekIndex===now);
  const allQualified=humanCommercialOffers(w,{
   tier:w.tier,mediaReach:finishingTv?.baselineReach??w.media_reach,
   weeklyMediaIncome:finishingTv?.baselineIncome??weeklyMedia,
   weeklySponsorIncome:finishingSponsor?.baselineIncome??weeklySponsor,completedShows:certified.length,
   foundingMediaReference:w.foundingMediaReference,foundingSponsorReference:w.foundingSponsorReference,
   averageCrowd:certified.length?
    certified.reduce((n,show)=>n+Number(show.crowd_response),0)/certified.length:null,
   recentTvEpisodes:tvReceipts.length,averageTvRating,
   recentPremiumShows:premiumReceipts.length,averagePpvBuys,
   competition:w.cp,currentWeekIndex:now,renewingBroadcaster:finishingTv
  });
  const earnedOffers=allQualified.filter(offer=>
   !w.commercial_deals.some(d=>d.kind===offer.kind&&d.endWeekIndex>now)&&
   !w.commercial_bids.some(b=>b.kind===offer.kind&&b.status==="PENDING")&&
   !w.world_partner_claims.some(held=>held.offerCode===offer.code&&
    held.endWeekIndex>=now+Number(!w.preparation_week&&(w.shared||!!(offer.kind==="BROADCAST"?finishingTv:finishingSponsor)))));
  const edition=w.ratings_editorial;
  const ratingStory=edition?readWeeklyRatingsStory(edition.story,edition.year,edition.week):null;
  const ratingCopy=ratingStory&&edition?validateWeeklyStoryCopy(ratingStory,edition.copy):null;
  const ratingsEditorial:{ratingsEditorial?:{year:number;week:number;title:string;summary:string;headline?:string;commentary?:string}}=
   ratingStory?{ratingsEditorial:{year:ratingStory.year,week:ratingStory.week,title:ratingStory.title,summary:ratingStory.summary,
    ...(ratingCopy?.headline?{headline:ratingCopy.headline}:{}),
    ...(ratingCopy?.commentary?{commentary:ratingCopy.commentary}:{})}}:{};
  return {
   ...ratingsEditorial,...rightHandView(w.right_hand),
   ...(w.preparation_week?{preparationWeek:w.preparation_week}:{}),
   name:w.name,tier:w.tier,year:w.year,week:w.week,phase:w.phase,
   competition:w.cp??null,
   ...(w.human_ratings?.length?{humanRatings:w.human_ratings}:{}),
   kpBrandStyle:w.kp_style,creativeIdentity,
   ...(w.arena_style?{arenaStyle:w.arena_style}:{}),
   ...(w.house_style?{houseStyle:{current:effectiveHouseStyle(w.house_style,now),target:w.house_style.target,
    weeksRemaining:Math.max(0,w.house_style.week+HOUSE_STYLE_WEEKS-now)}}:{}),
   ...(w.booking_philosophy?{philosophy:w.booking_philosophy}:{}),
   worldRevision:Number(w.revision),
   homeMarketName:w.home_market_name,mediaReach:w.media_reach,
   standing:w.standing_prestige===null||w.standing_fan===null
    ||w.standing_business===null||w.standing_talent===null
    ||w.standing_year===null?null:{
     prestige:w.standing_prestige,fanReputation:w.standing_fan,
     businessReputation:w.standing_business,talentReputation:w.standing_talent,
     lastEvaluatedYear:w.standing_year
    },
   cash:Number(w.cash),debt:Number(w.debt),
   weeklyMediaIncome:weeklyMedia,weeklySponsorIncome:weeklySponsor,
   weeklyFixedOverhead:weeklyOverhead,weeklyGuarantees:guarantees,
   ...((w.overhead_basis!==null||Number(w.first_review_overhead)>0)&&{
    annualOverhead:operatingReview(w.tier,w.overhead_basis,w.first_review_overhead),
   }),
   remainingRosterPotential:Number(w.remaining_roster_potential),
   remainingRosterGuaranteed:Number(w.remaining_roster_guaranteed),
   weeklyStaffPayroll:staffPayroll,
   recurringMargin:weeklyMedia===null||weeklySponsor===null||
    weeklyOverhead===null?null:
    weeklyMedia+weeklySponsor-weeklyOverhead-guarantees-staffPayroll,
   ...(w.finance_horizon&&weeklyMedia!==null&&weeklySponsor!==null&&weeklyOverhead!==null?{
    outlook:businessOutlook({cash:Number(w.cash),media:weeklyMedia,sponsor:weeklySponsor,
     lastRemoteMerchandise:Number(w.last_remote_merchandise??0),
     overhead:weeklyOverhead,deals:w.commercial_deals,
     weeks:w.finance_horizon.map(({regular,major,away,crew=0,...week})=>{
      const cost=Math.round(regular*originalProductionCost(w.tier,"REGULAR")+major*originalProductionCost(w.tier,"MAJOR"))+
       away*originalTravelCost(w.tier,0,true)+crew;
      return {...week,...(cost?{plannedBaseShowCosts:cost}:{}),
       ...(week.weekIndex===now&&w.featured_commitment?{
        featuredActCost:featuredActCost(w.featured_commitment.contacts)}:{})};
     })})
   }:{}),
   lastWeeklyNet:number(w.last_weekly_net),runwayWeeks:w.runway_weeks,
   financialDistress:w.financial_distress,
   administration:w.administration_since_week!==null||w.administration_loss_weeks>=3?{
    sinceWeek:w.administration_since_week,lossWeeks:w.administration_loss_weeks,
    recoveryWeeks:w.administration_recovery_weeks}:null,
   spendingPlan:w.spending_plan,mandateCancellation:w.mandate_cancellation,sportingGoal:w.sporting_goal,board:w.board,careerOffer:w.career_offer,
   seasonAudience:w.season_audience,boardTerms:w.week<=39&&w.board?.year!==w.year?
    boardMandateTerms(w.week,w.tier,w.financial_distress,w.board_form):null,
   commercialAgreements:w.commercial_deals.map(deal=>{
    // The same twelve certified results already loaded for this dashboard
    // are sufficient to assess the latest five contracted weeks.
    const lastWeek=now-1;
    const networkReview=deal.kind!=="BROADCAST"||lastWeek<0?null:
     assessBroadcastNetwork({
      dealId:deal.dealId,offerCode:deal.offerCode,tier:w.tier,
      startWeekIndex:Math.max(deal.startWeekIndex,
       deal.lastSlotChange??deal.startWeekIndex),
      endWeekIndex:deal.endWeekIndex,
      airingDay:deal.airingDay,airingHour:deal.airingHour,agreedReach:deal.agreedReach,
      regularSchedule:deal.regularSchedule??undefined
     },shows.filter(show=>show.booking_class==="REGULAR"&&
      (show.year-1)*52+show.week-1>=Math.max(deal.startWeekIndex,
       deal.lastSlotChange??deal.startWeekIndex,lastWeek-52)&&
      (show.year-1)*52+show.week-1<=lastWeek).map(show=>({
       weekIndex:(show.year-1)*52+show.week-1,
       showId:show.show_id,showDay:show.show_day,
       audienceFormat:show.audience_format==="TV"?"TV" as const:
        show.audience_format==="PPV"?"PPV" as const:null,
       rating:show.tv_household_rating===null?null:Number(show.tv_household_rating),
       programmeStatus:show.programme_status,
       gainedAudience:(show.ratings_war_opponents??0)>0&&
        show.ratings_war_base_rating!==null&&Number(show.tv_household_rating)>Number(show.ratings_war_base_rating)
      })),lastWeek);
    return {...deal,networkReview,...(deal.mandateTarget?{
     upcomingReview:upcomingBroadcasterMandate({progress:deal.mandateProgress??null,
      now,start:deal.startWeekIndex,end:deal.endWeekIndex,schedule:deal.regularSchedule??undefined}),
     currentWeeklyIncome:probationPay(deal.weeklyIncome,deal.baselineIncome,deal.mandateProgress?.stage??"ON_TRACK")}:{})};
   }),commercialOffers:earnedOffers,commercialBids:w.commercial_bids,
   partnerInventory:w.world_partner_claims,commercialMarketShared:w.shared,averageTvRating,
   recentTvEpisodes:tvReceipts.length,
   recentPremiumShows:premiumReceipts.length,averagePpvBuys,
   recentAverageCrowd:certified.length?Math.round(
    certified.reduce((n,show)=>n+Number(show.crowd_response),0)/
     certified.length*10)/10:null,
   commercialQualified:allQualified,
   ...(!w.preparation_week&&isFoundingBroadcastRecovery({weeklyMediaIncome:finishingTv?.baselineIncome??weeklyMedia,foundingMediaReference:w.foundingMediaReference})?
    {foundingBroadcastRecovery:{completedShows:certified.length}}:{}),
   competitorBroadcasts:competitorBroadcasts.map(e=>({
    promotionId:e.promotion_id,name:e.promotion_name,showName:e.show_name??"Weekly show",
    day:e.show_day,year:e.year,week:e.week,householdRating:Number(e.household_rating),
    estimatedViewers:e.estimated_viewers===null?null:Number(e.estimated_viewers),
    networkOfferCode:e.network_offer_code,isYours:e.promotion_id===promotionId,
    humanManaged:e.human_managed,airingHour:e.airing_hour,
    ratingsWarChange:e.ratings_war_base_rating===null?null:
     Math.round((Number(e.household_rating)-Number(e.ratings_war_base_rating))*100)/100,
    ratingsWarOpponents:e.ratings_war_opponents,history:e.history,
    isRecent:(e.year-1)*52+e.week-1>=now-5
   })),
   rollingFourWeeks:{income:earned,spending:spent,net:earned-spent,
    byCategory:activity},
   merchandise:merchandiseGross||featuredSpend?{gross:merchandiseGross,cost:merchandiseCost,
    ...(featuredSpend?{featuredSpend}:{}),net:merchandiseGross-merchandiseCost-featuredSpend,sellers:w.merchandise_sellers}:null,
   ...(w.feature_options?.length||w.featured_commitment||w.latest_featured_act?{featuredAct:{
    options:featuredActOptions(w.feature_options??[]),
    commitment:w.featured_commitment?{...w.featured_commitment,cost:featuredActCost(w.featured_commitment.contacts)}:null,
    lastReceipt:w.phase==="OPEN"?w.latest_featured_act:null,
   }}:{}),
   recentTransactions:w.finance_recent,
   shows:shows.slice(0,12).map(s=>({
    showId:s.show_id,year:s.year,week:s.week,showDay:s.show_day,
    name:s.show_name??(s.booking_class==="PREMIUM"?"Premium event":"Weekly show"),
    bookingClass:s.booking_class,attendance:s.attendance,expectedDemand:s.expected_demand,
    gateRevenue:Number(s.gate_revenue),venueCost:Number(s.venue_cost),
    ...(s.ppv_revenue==null?{}:{ppvRevenue:Number(s.ppv_revenue)}),
    ...(Number(s.merchandise_gross)>0?{merchandiseGross:Number(s.merchandise_gross),
     merchandiseCost:Number(s.merchandise_cost)}:{}),
    productionCost:Number(s.production_cost),travelCost:Number(s.travel_cost),
    appearanceFees:Number(s.appearance_fees),totalCost:Number(s.total_cost),
    netResult:Number(s.net_result),incrementalCash:Number(s.incremental_cash),
    audience:s.audience_format==="TV"?{format:"TV" as const,
     householdRating:s.tv_household_rating===null?null:Number(s.tv_household_rating),
     estimatedViewers:s.estimated_viewers===null?null:Number(s.estimated_viewers),
     ratingsWarChange:s.ratings_war_base_rating===null?null:
      Math.round((Number(s.tv_household_rating)-Number(s.ratings_war_base_rating))*100)/100,
     ratingsWarOpponents:s.ratings_war_opponents,
     ppvBuys:null}:
     s.audience_format==="PPV"?{format:"PPV" as const,
      householdRating:null,estimatedViewers:null,
      ppvBuys:s.ppv_buys===null?null:Number(s.ppv_buys)}:null
   })),
   territories:territories.map(t=>({
    marketId:t.market_id,name:t.name,awareness:t.awareness,
    liveStrength:t.live_strength,loyalty:t.loyalty,isHome:t.is_home,
    strongestRival:t.rival_name,rivalLiveStrength:t.rival_live_strength
   }))
  };
 });
}
