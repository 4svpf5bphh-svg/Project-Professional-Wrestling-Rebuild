import {markUncoveredWeeks} from "./shared-dark-week.js";
import {seededPromotionRank} from "../domain/resource-arbitration.js";
import {PROGRAMME_HEAT_BANDS} from "../domain/programme-signals.js";
import {cardSlotAppearanceSql} from "./founding-guest-rights.js";
import {unsuspendedSql} from "./world-access-authorization.js";
import {prepareHeadBooker,type HeadCard} from "./head-booker.js";
import {inauguralPair} from "../domain/ai-world-card.js";
import {regularNight} from "../domain/show-calendar.js";
import {advertisedAttraction,premiumBilling} from "../domain/ai-attractions.js";
import {appearancesFromSlots,readCardParticipants} from "../domain/card-participants.js";
import {evaluateStaffCoverage} from "../domain/staff-coverage.js";
import {worldStaff} from "../domain/world-staff.js";
import {aiTouringPlan} from "../domain/ai-touring.js";
import {type LocalAudience,type LocalShowVisit,type ShowMarket}
 from "../domain/legacy-show-economics.js";
import {localShowHistorySql} from "./local-show-history-sql.js";
import {showProgramme} from "../domain/show-delivery.js";
import {broadcastAgreementSql} from "./show-programme-sql.js";
import type {BookedSegmentPayload} from "../domain/segment-booking.js";
import {incidentRestrictedSql} from "./backstage-incident-availability.js";
import {aiRegularOffWeekSql} from "./premium-only-week.js";
import type {TransactionPool} from "./transaction.js";
import {applyWorldCommand} from "./world-commands.js";
import {chooseEmergencyStaffCard,orderStaffPromotions,type StaffWrestlerCandidate}
  from "../domain/staff-fallback-card.js";
import type {ExistingShowBooking} from "../domain/staff-show-schedule.js";
import {inspectWeekConflicts} from "./week-conflicts.js";
import {defaults,seriesDue,regularRole} from "../domain/show-calendar.js";
import {suggestedAnnualPremiumEvents} from "../domain/annual-premium-plan.js";
import type {StandingTier} from "../domain/annual-promotion-standing.js";
import {readWorldAiBookingContext} from "./ai-booking-context.js";
import {crowdFollowingSql} from "./crowd-following.js";
import {characterManagerScene} from "../domain/character-managers.js";
import {characterManagerRights,maxManagerClients} from "./character-managers.js";
import {chooseAiManagedPromo,chooseAiTelevisionCard,chooseAiWorldCard,programmeAiCard,fitAiTelevisionSlot,chooseAiTitleChallenger,type AiRosterCandidate,type AiScreenGuide,type AiCardMatch,type AiCardInput} from "../domain/ai-world-card.js";
import {aiPromotionStrategy} from "../domain/ai-promotion-strategy.js";
import {aiTagPairKey,bookAiProgrammeAngle,planAiProgrammeBeat,startAiProgramme,type AiProgramme,type AiProgrammeAngle} from "../domain/ai-programmes.js";
import {buildAiWorldCardSlots} from "../domain/ai-world-card-slots.js";
import {insertAiProgrammes,planAiFinales,readAiFactionCasts,readAiProgrammes,readAiTagSeparations,retireAiProgrammes}
 from "./ai-programmes.js";

export interface GenerateStaffFallbackCardsInput{
  worldId:string;requestId:string;expectedRevision:number;
}
type Delegated={
  promotion_id:string;show_id:string|null;controller_player_id:string|null;
  owner_player_id:string|null;current_controller:string|null;
  ai_head_booker:boolean;ai_head_booker_programmes:boolean;delegated:boolean|null;status:string;management_mode:string;
  promotion_name:string;cadence:number;tier:StandingTier;
  recent_nights:Record<string,number>|null;contracted_day:number|null;contracted_hour:number|null;offer_code:string|null;legacy_tv:boolean;premium_only_week:boolean;
  financial_distress:string|null;media_reach:number|null;
  financial_caution:number|null;appearance_room:number|null;prefer_home:boolean|null;
  home_market_id:string|null;prestige:number|null;fan_reputation:number|null;
  cash:number;commercial_support:number;home_under_pressure:boolean;public_tv_pressure_slots:number[];
  ai_risk_tolerance:number|null;ai_match_quality_preference:number|null;ai_star_preference:number|null;
  fixed_overhead:number;weekly_net:number|null;recent_travel:number;recent_road_loss:number;
  markets:Record<string,LocalAudience & ShowMarket>|null;
  recent_visits:LocalShowVisit[]|null;losing_markets:string[];
  staff_grace_until_week_index:number|null;producer:string|null;production_ended:number|null;
  incident:AiCardInput["incident"];
};
type SignedCandidate={
  fatigue:number|null;safety:number|null;
  promotion_id:string;person_id:string;contract_id:string;
  booking_division:"MEN"|"WOMEN"|null;manager_only:boolean;weekly_service_capacity:number|null;
  momentum:number|null;recognition:number|null;popularity:number|null;
  presentation:number|null;match_craft:number|null;
  remaining_dates:number|null;expires_week_index:number;appearance_fee:number;
  person_status:string;career_stage:string|null;role_expectation:string;
  local_following:number;
  own_contract:boolean;screen_manager_id:string|null;managed_clients:number|null;
};
type Generated={promotionId:string;showId:string;day:number;venueId:string;
  participants:{personId:string;contractId:string}[];
  scriptedWinner:string;bookingDivision:"MEN"|"WOMEN";origin:"STAFF_FALLBACK"|"AI";
  matches?:AiCardMatch[];angle?:AiProgrammeAngle;secondaryAngle?:AiProgrammeAngle;supportPromo?:BookedSegmentPayload;bookingClass:"REGULAR"|"PREMIUM";
  programming?:BookedSegmentPayload[];
  managedPromo?:NonNullable<ReturnType<typeof chooseAiManagedPromo>>;
  eventType:"REGULAR"|"MAJOR";importance:number;
  seriesId:string|null;showName:string|null};
type Unfilled={promotionId:string;reason:string};
type AiFeaturedPair=NonNullable<AiCardInput["featuredPairs"]>[number];
/** A single World-locked, server-only STAFF fallback BATCH.
 * Every eligible promotion is processed in a seed-derived order to prevent
 * first worker, first request ID or submission timing determining scarce
 * resources. Never player callable. Does not resolve the match or spend dates.
 */
export async function generateWeekStaffFallbackCards(pool:TransactionPool,input:GenerateStaffFallbackCardsInput){
  return applyWorldCommand(pool,{
    worldId:input.worldId,playerId:"system",requestId:input.requestId,
    expectedRevision:input.expectedRevision,commandType:"GENERATE_WEEK_STAFF_FALLBACK_CARDS",
    execute:async tx=>{
      const worlds=await tx.query<{year:number;week:number;phase:string;seed:string|number;
        show_economics_enabled:boolean;major_event_interval_weeks:number|null;
        premium_plan_start_year:number;founding_guest_window:boolean}>(
        `SELECT year,week,phase,seed,show_economics_enabled,major_event_interval_weeks,premium_plan_start_year,
          CASE WHEN year=1 AND week<=11 THEN EXISTS(SELECT FROM ppw_contracts f
           WHERE f.world_id=$1 AND f.founding_home_contract_id IS NOT NULL
            AND f.status IN ('SIGNED','EXPIRED')) ELSE false END AS founding_guest_window
         FROM ppw_worlds WHERE world_id=$1`,[input.worldId],
      );
      if(worlds.length!==1||worlds[0]!.phase!=="RESOLVING")
        throw new Error("Staff fallback requires World resolution");
      const {year,week}=worlds[0]!,weekIndex=(year-1)*52+week-1;
      if(!Number.isSafeInteger(weekIndex)||weekIndex<0)throw new Error("Invalid PPW week");
      const gating=await tx.query<{
        finalised:boolean;prior:boolean;cleared:boolean;resolved:boolean;
      }>(
        `SELECT
          EXISTS(SELECT 1 FROM ppw_week_prepared_finalizations
            WHERE world_id=$1 AND year=$2 AND week=$3) AS finalised,
          EXISTS(SELECT 1 FROM ppw_week_staff_fallback_runs
            WHERE world_id=$1 AND year=$2 AND week=$3) AS prior,
          EXISTS(SELECT 1 FROM ppw_week_resource_clearances
            WHERE world_id=$1 AND year=$2 AND week=$3) AS cleared,
          EXISTS(SELECT 1 FROM ppw_show_resolutions
            WHERE world_id=$1 AND resolved_week_index=$4) AS resolved`,
        [input.worldId,year,week,weekIndex],
      );
      if(gating.length!==1||!gating[0]!.finalised||gating[0]!.cleared||gating[0]!.resolved)
        throw new Error("Staff card generation must precede weekly resource clearance");
      if(gating[0]!.prior)throw new Error("Staff card fallback already evaluated this week");
      const all=await tx.query<Delegated>(
        `WITH public_tv_slots AS MATERIALIZED (
          SELECT news.promotion_id,parts[1]::integer*24+parts[2]::integer AS slot
          FROM ppw_world_news_items news
          JOIN ppw_world_news_weeks edition USING(world_id,year,week)
          CROSS JOIN LATERAL regexp_match(news.story_key,'^media:.*:tv-slot-([1-7])-([01][0-9]|2[0-3])$') AS matched(parts)
          WHERE news.world_id=$1 AND news.desk='OFFICIAL'
           AND (news.year,news.week)=(($2::integer-1)+CASE WHEN $3::integer>1 THEN 1 ELSE 0 END,
            CASE WHEN $3::integer>1 THEN $3::integer-1 ELSE 52 END)
         )
         SELECT a.promotion_id,a.show_id,a.controller_player_id,a.ai_head_booker,a.ai_head_booker_programmes,
          s.owner_player_id,s.allow_unfinished_fallback AS delegated,
          m.player_id AS current_controller,p.management_mode,a.status,
           p.name AS promotion_name,p.event_cadence_weeks AS cadence,p.tier,
           p.financial_distress,p.media_reach,p.home_market_id,p.ai_financial_caution AS financial_caution,
           p.ai_risk_tolerance,p.ai_match_quality_preference,p.ai_star_preference,
           coalesce(p.weekly_fixed_overhead,0)::float8 AS fixed_overhead,p.last_weekly_net::float8 AS weekly_net,
           recent.losing_markets,coalesce(recent.travel,0)::float8 AS recent_travel,coalesce(recent.road_loss,0)::float8 AS recent_road_loss,
           standing.prestige,standing.fan_reputation,p.staff_grace_until_week_index,
           (SELECT staff_id FROM ppw_staff_employments emp WHERE emp.world_id=p.world_id
             AND emp.promotion_id=p.promotion_id AND emp.role='PRODUCTION' AND emp.status='ACTIVE'
             AND ($2-1)*52+$3-1 BETWEEN emp.start_week_index AND emp.expires_week_index LIMIT 1) AS producer,
           (SELECT max(ended_week_index) FROM ppw_staff_employments emp WHERE emp.world_id=p.world_id
             AND emp.promotion_id=p.promotion_id AND emp.role='PRODUCTION' AND emp.status='ENDED'
             AND ended_week_index BETWEEN ($2-1)*52+$3-4 AND ($2-1)*52+$3-1) AS production_ended,
           ARRAY(SELECT DISTINCT slot.slot FROM public_tv_slots slot
            WHERE slot.promotion_id<>p.promotion_id) AS public_tv_pressure_slots,
           (SELECT jsonb_build_object('kind',i.kind,'personId',i.person_id,'partnerId',i.partner_id)
            FROM ppw_backstage_curveballs i WHERE a.status='AI_MANAGED'
             AND i.world_id=p.world_id AND i.promotion_id=p.promotion_id AND i.status='COMMITTED'
             AND NOT (i.kind='MEDIA_APPEARANCE' AND i.response='COMMIT')
             AND i.opened_week_index BETWEEN greatest(0,($2-1)*52+$3-2) AND ($2-1)*52+$3-1
             AND i.due_week_index>=($2-1)*52+$3-1
             ORDER BY i.opened_week_index DESC,i.curveball_id LIMIT 1) AS incident,
           p.cash::float8 AS cash,
           (coalesce(p.weekly_media_income,0)+coalesce(p.weekly_sponsor_income,0))::float8 AS commercial_support,
           CASE WHEN (a.status='AI_MANAGED' OR a.ai_head_booker) AND $4::boolean THEN (
            SELECT jsonb_object_agg(local.market_id,jsonb_build_object(
             'awareness',local.awareness,'liveStrength',local.live_strength,'loyalty',local.loyalty,
             'audiencePotential',market.audience_potential,'wrestlingInterest',market.wrestling_interest,
             'spendingIndex',market.spending_index))
            FROM ppw_promotion_market_states local JOIN ppw_markets market USING(world_id,market_id)
            WHERE local.world_id=p.world_id AND local.promotion_id=p.promotion_id
           ) END AS markets,
           CASE WHEN (a.status='AI_MANAGED' OR a.ai_head_booker) AND $4::boolean THEN (
            SELECT jsonb_agg(jsonb_build_object('marketId',visited.market_id,
             'weekIndex',visited.week_index,'premium',visited.premium))
            FROM (${localShowHistorySql("p.world_id","p.promotion_id","(($2::integer-1)*52+$3::integer-1)")}) visited
           ) END AS recent_visits,
           EXISTS(
            SELECT FROM ppw_show_economics e
            JOIN ppw_booking_drafts d ON d.world_id=e.world_id AND d.draft_id=e.show_id
            WHERE e.world_id=p.world_id AND e.promotion_id=rival.promotion_id
             AND d.market_id=p.home_market_id AND rival.home_market_id<>p.home_market_id
             AND (e.year,e.week)<($2,$3) AND (e.year,e.week)>=(
              greatest(0,(($2-1)*52+$3-5))/52+1,
              mod(greatest(0,(($2-1)*52+$3-5)),52)+1)
           ) AS home_under_pressure,
           CASE WHEN recent.net_result IS NOT NULL AND (p.tier IN ('LOCAL','INDEPENDENT') OR
            p.financial_distress IN ('DISTRESSED','CRISIS')) THEN least(greatest(0,p.cash),greatest(0,
            CASE WHEN p.financial_distress IN ('DISTRESSED','CRISIS') THEN recent.latest_margin
             ELSE coalesce(recent.home_margin,recent.average_margin) END))::float8
           WHEN p.financial_distress IN ('DISTRESSED','CRISIS') THEN 0::float8
           END AS appearance_room,
           (p.financial_distress IN ('DISTRESSED','CRISIS') OR p.tier IN ('LOCAL','INDEPENDENT') AND recent.net_result<0) AS prefer_home,
           recent.nights AS recent_nights,broadcaster.airing_day AS contracted_day,broadcaster.airing_hour AS contracted_hour,
           broadcaster.offer_code,coalesce(p.weekly_media_income,0)>0 AS legacy_tv,
           (${aiRegularOffWeekSql()}) AS premium_only_week
         FROM ppw_week_continuity_assessments a
         JOIN ppw_promotions p ON p.world_id=a.world_id AND p.promotion_id=a.promotion_id
         LEFT JOIN LATERAL (
          ${broadcastAgreementSql("p.world_id","p.promotion_id","(($2::integer-1)*52+$3::integer-1)")}
         ) broadcaster ON true
         LEFT JOIN ppw_promotion_standings standing
          ON standing.world_id=p.world_id AND standing.promotion_id=p.promotion_id
         LEFT JOIN ppw_promotion_competition competition ON competition.world_id=p.world_id
          AND competition.promotion_id=p.promotion_id
          AND competition.reviewed_week_index>=greatest(0,($2-1)*52+$3-10)
         LEFT JOIN ppw_promotions rival ON rival.world_id=p.world_id
          AND rival.promotion_id=competition.rival_promotion_id AND rival.lifecycle='ACTIVE'
         LEFT JOIN ppw_promotion_controls c ON c.world_id=a.world_id
            AND c.promotion_id=a.promotion_id AND c.active
         LEFT JOIN ppw_memberships m ON m.world_id=c.world_id AND m.player_id=c.player_id
            AND m.status='ACTIVE'
         LEFT JOIN ppw_staff_continuity_settings s ON s.world_id=a.world_id
            AND s.promotion_id=a.promotion_id
         LEFT JOIN LATERAL (
          -- A road loss or a poor gate last week should not set the entire
          -- next card's fee budget. Use a bounded run of actual regular shows,
          -- preferring home economics. Keep the latest result for venue policy
          -- and use the latest margin when the company is in financial trouble.
          WITH receipts AS MATERIALIZED (
           SELECT e.year,e.week,e.show_id,d.market_id,d.booking_class,d.show_series_id,d.show_day,e.gate_revenue,e.net_result,e.travel_cost,
            e.gate_revenue-e.venue_cost-e.production_cost-e.travel_cost AS margin
           FROM ppw_show_economics e
           JOIN ppw_booking_drafts d ON d.world_id=e.world_id AND d.draft_id=e.show_id
           WHERE (a.status='AI_MANAGED' OR a.ai_head_booker) AND e.world_id=p.world_id AND e.promotion_id=p.promotion_id
            AND (e.year,e.week)<($2,$3)
            AND (e.year,e.week)>= (greatest(0,(($2-1)*52+$3-14))/52+1,mod(greatest(0,(($2-1)*52+$3-14)),52)+1)
          )
          SELECT jsonb_object_agg(coalesce(event.show_series_id,''),event.show_day
            ORDER BY event.year,event.week,event.show_id) FILTER (WHERE event.show_day IS NOT NULL) AS nights,
           (array_agg(event.gate_revenue ORDER BY event.year DESC,event.week DESC,event.show_id DESC))[1] AS gate_revenue,
           (array_agg(event.net_result ORDER BY event.year DESC,event.week DESC,event.show_id DESC))[1] AS net_result,
           (array_agg(event.margin ORDER BY event.year DESC,event.week DESC,event.show_id DESC))[1] AS latest_margin,
           avg(event.margin) FILTER(WHERE event.market_id=p.home_market_id) AS home_margin,
           avg(event.margin) AS average_margin,
           ARRAY(SELECT market_id FROM receipts WHERE market_id<>p.home_market_id
             AND booking_class='REGULAR' GROUP BY market_id HAVING sum(net_result)<0 ORDER BY market_id) AS losing_markets,
           (SELECT sum(travel_cost) FROM receipts WHERE (year-1)*52+week-1>=($2-1)*52+$3-7) AS travel,
           (SELECT sum(greatest(0,-net_result)) FROM receipts WHERE market_id<>p.home_market_id
             AND (year-1)*52+week-1>=($2-1)*52+$3-7) AS road_loss
          FROM (
           SELECT * FROM receipts WHERE booking_class='REGULAR'
           ORDER BY year DESC,week DESC,show_id DESC LIMIT 4
          ) event
         ) recent ON true
         WHERE a.world_id=$1 AND a.year=$2 AND a.week=$3
          AND NOT EXISTS(SELECT FROM ppw_playtest_dark_weeks off
           WHERE off.world_id=a.world_id AND off.year=a.year AND off.week=a.week
            AND off.promotion_id=a.promotion_id)
           AND p.lifecycle='ACTIVE'
           AND (a.controller_player_id IS NULL OR ${unsuspendedSql("a.world_id","a.controller_player_id")})
           AND ((a.ai_head_booker AND a.controller_player_id=m.player_id)
           OR (a.show_id IS NULL
           AND (a.status='STAFF_FALLBACK_ELIGIBLE' OR
             (a.status='AI_MANAGED' AND p.management_mode='AI'
              AND NOT EXISTS(SELECT 1 FROM ppw_promotion_controls active_c
               WHERE active_c.world_id=p.world_id AND active_c.promotion_id=p.promotion_id
                AND active_c.active)))))
         ORDER BY a.promotion_id LIMIT 129`,
        [input.worldId,year,week,worlds[0]!.show_economics_enabled],
      );
      if(all.length>128)throw new Error("Too many AI/delegated missing-card shows");
      if(all.length===0)throw new Error("No missing AI or delegated staff show required");
      const priority=orderStaffPromotions(input.worldId,String(worlds[0]!.seed),year,week,
        all.map(x=>x.promotion_id));
      const delegations=new Map(all.map(x=>[x.promotion_id,x]));
      const draftRows=await tx.query<{promotion_id:string;booking_class:"REGULAR"|"PREMIUM";titles:string[]}>(
        `SELECT d.promotion_id,d.booking_class,ARRAY(
           SELECT DISTINCT s.payload->>'championshipId' FROM ppw_card_slots s
           WHERE s.world_id=d.world_id AND s.draft_id=d.draft_id AND s.kind='MATCH'
            AND s.payload->>'championshipId' IS NOT NULL
         ) AS titles FROM ppw_booking_drafts d
          WHERE d.world_id=$1 AND d.year=$2 AND d.week=$3 AND d.status IN ('DRAFT','SUBMITTED')
            AND d.promotion_id=ANY($4::text[]) LIMIT 257`,
        [input.worldId,year,week,priority],
      );
      if(draftRows.length>256)throw new Error("Too many draft records");
      const existingDrafts=new Set(draftRows.filter(x=>x.booking_class==="REGULAR").map(x=>x.promotion_id));
      const existingPremiums=new Set(draftRows.filter(x=>x.booking_class==="PREMIUM").map(x=>x.promotion_id));
      const reservedTitles=new Map(priority.map(id=>[id,new Set<string>()]));
      for(const draft of draftRows)
       for(const title of draft.titles)reservedTitles.get(draft.promotion_id)!.add(title);
      const titleAvailable=(promotionId:string,championshipId:string)=>!reservedTitles.get(promotionId)!.has(championshipId);
      const candidates=await tx.query<SignedCandidate>(
        `SELECT booking.promotion_id,c.person_id,c.contract_id,p.booking_division,
                p.fatigue,p.safety,p.weekly_service_capacity,p.momentum,p.recognition,p.popularity,
                p.presentation,COALESCE(p.wrestling_manager_skill,p.match_craft) AS match_craft,p.manager_only,c.remaining_dates,c.expires_week_index,
                p.status AS person_status,p.career_stage,c.role_expectation,c.appearance_fee::float8,
                ${crowdFollowingSql("fan","$3")} AS local_following,c.promotion_id=booking.promotion_id AS own_contract,
                pair.manager_id AS screen_manager_id,managers.clients AS managed_clients
           FROM ppw_promotions booking
           JOIN ppw_contracts c ON c.world_id=booking.world_id
            AND (c.promotion_id=booking.promotion_id OR
             (c.promotion_id=booking.parent_promotion_id AND EXISTS (
              SELECT 1 FROM ppw_wrestler_promotion_affiliations affiliation
               WHERE affiliation.world_id=c.world_id
                AND affiliation.person_id=c.person_id
                AND affiliation.promotion_id=booking.promotion_id
                AND affiliation.basis='PARENT_COMPANY')))
           JOIN ppw_people p ON p.world_id=c.world_id AND p.person_id=c.person_id
           LEFT JOIN ppw_crowd_following fan ON (fan.world_id,fan.promotion_id,fan.person_id,fan.context)
            =(p.world_id,booking.promotion_id,p.person_id,'MATCH')
           LEFT JOIN ppw_character_managers pair ON (pair.world_id,pair.promotion_id,pair.client_id)
            =(p.world_id,booking.promotion_id,p.person_id)
           LEFT JOIN (SELECT promotion_id,manager_id,count(*)::integer AS clients FROM ppw_character_managers
            WHERE world_id=$1 GROUP BY 1,2) managers ON (managers.promotion_id,managers.manager_id)=(booking.promotion_id,p.person_id)
          WHERE booking.world_id=$1 AND booking.promotion_id=ANY($2::text[])
            AND c.status='SIGNED' AND c.expires_week_index >= $3
            AND c.start_week_index <= $3
            AND (c.remaining_dates>0 OR (c.family='EXCLUSIVE' AND c.remaining_dates IS NULL))
            AND p.status IN ('ACTIVE','INJURED') AND (p.booking_division IS NOT NULL OR p.manager_only)
            AND NOT ${incidentRestrictedSql("p.world_id","p.person_id","$3")}
            AND NOT EXISTS (SELECT 1 FROM ppw_rivalry_exiles ex
                 WHERE ex.world_id=c.world_id AND ex.promotion_id=booking.promotion_id
                   AND ex.person_id=c.person_id AND ex.returned_show_id IS NULL
                   AND ex.until_week_index >= $3)
            AND NOT EXISTS (SELECT 1 FROM ppw_contracts x
                 WHERE x.world_id=c.world_id AND x.person_id=c.person_id
                   AND x.promotion_id<>c.promotion_id AND x.status='SIGNED'
                   AND x.family='EXCLUSIVE' AND x.start_week_index <= $3
                   AND x.expires_week_index >= $3)
          ORDER BY booking.promotion_id,c.person_id,c.contract_id LIMIT 10001`,
        [input.worldId,priority.filter(id=>!delegations.get(id)!.ai_head_booker),weekIndex],
      );
      if(candidates.length>10000)throw new Error("Staff roster eligibility batch too large");
      const byPromotion=new Map<string,StaffWrestlerCandidate[]>();
      const aiRoster=new Map<string,AiRosterCandidate[]>();
      const dedicatedManagers=new Map<string,SignedCandidate[]>();
      const injuredByPromotion=new Map<string,Set<string>>();
      for(const c of candidates){
        if(c.manager_only){
          if(c.person_status==="ACTIVE"&&c.own_contract&&c.presentation!==null&&c.recognition!==null&&c.match_craft!==null){
            const managers=dedicatedManagers.get(c.promotion_id)??[];
            managers.push(c);dedicatedManagers.set(c.promotion_id,managers);
          }
          continue;
        }
        if(!c.booking_division)continue;
        if(c.person_status==="INJURED"){
          const injured=injuredByPromotion.get(c.promotion_id)??new Set<string>();
          injured.add(c.person_id);
          injuredByPromotion.set(c.promotion_id,injured);
          continue;
        }
        const list=byPromotion.get(c.promotion_id)??[];
        if(list.length>=256)throw new Error("Staff fallback roster limit exceeded");
        list.push({personId:c.person_id,contractId:c.contract_id,
          bookingDivision:c.booking_division,weeklyCapacity:c.weekly_service_capacity??7});
        byPromotion.set(c.promotion_id,list);
        if([c.momentum,c.recognition,c.popularity,c.presentation,c.match_craft]
          .every(v=>v!==null)){
          const ranked=aiRoster.get(c.promotion_id)??[];
          ranked.push({personId:c.person_id,contractId:c.contract_id,
           bookingDivision:c.booking_division,weeklyCapacity:c.weekly_service_capacity??7,
           fatigue:c.fatigue??undefined,safety:c.safety??undefined,momentum:c.momentum!,recognition:c.recognition!,popularity:c.popularity!,
           presentation:c.presentation!,matchCraft:c.match_craft!,careerStage:c.career_stage,localFollowing:c.local_following,
           contractExpires:c.expires_week_index,remainingDates:c.remaining_dates,appearanceFee:c.appearance_fee,roleExpectation:c.role_expectation,
           ownContract:c.own_contract,screenManagerId:c.screen_manager_id,managedClients:c.managed_clients??0});
          aiRoster.set(c.promotion_id,ranked);
        }
      }
      const venueRows=await tx.query<{venue_id:string;market_id:string|null;hire_cost:number|null;capacity:number|null}>(
        "SELECT venue_id,market_id,weekly_hire_cost::float8 AS hire_cost,capacity FROM ppw_venues WHERE world_id=$1 AND status='ACTIVE' AND ($2::boolean=false OR (market_id IS NOT NULL AND capacity IS NOT NULL AND weekly_hire_cost IS NOT NULL)) ORDER BY venue_id LIMIT 257",
        [input.worldId,worlds[0]!.show_economics_enabled],
      );
      if(venueRows.length>256)throw new Error("Venue catalogue limit exceeded");
      // Reserve an available day first. Keep a home fallback on that day,
      // then compare free rooms with the actual cast before reserving it.
      const homeVenues=(company:Delegated)=>company.markets?
       venueRows.filter(v=>v.market_id===company.home_market_id).map(v=>v.venue_id):undefined;
      let before=await inspectWeekConflicts(tx,input.worldId);
      // Saved matches nobody confirmed can go stale: an expired contract, an
      // injury, a double booking. Hand those shows to the Right Hand rather
      // than stop the World. A confirmed card is never replaced, and when saved
      // cards only clash with each other, one of them still runs.
      const suspect=[...new Set(before.blockers.flatMap(b=>b.showIds))];
      const saved=new Map(suspect.length?(await tx.query<{draft_id:string;promotion_id:string;confirmed:boolean}>(`
        SELECT d.draft_id,d.promotion_id,d.lock_ready_fingerprint IS NOT NULL AS confirmed
        FROM ppw_booking_drafts d JOIN ppw_week_continuity_assessments a
         ON (a.world_id,a.year,a.week,a.promotion_id)=(d.world_id,d.year,d.week,d.promotion_id) AND a.ai_head_booker
        WHERE d.world_id=$1 AND d.year=$2 AND d.week=$3 AND d.draft_id=ANY($4::text[])
         AND d.status='SUBMITTED' AND d.booking_origin='PLAYER'`,[input.worldId,year,week,suspect]))
       .map(d=>[d.draft_id,d]):[]);
      const stale=new Set<string>();
      for(const blocker of before.blockers){
       const cards=blocker.showIds.flatMap(id=>saved.get(id)??[]),open=cards.filter(card=>!card.confirmed);
       const rank=(card:{promotion_id:string})=>seededPromotionRank("ppw-saved-card-v1",
        {worldId:input.worldId,worldSeed:before.worldSeed,year,week},blocker.code,blocker.resourceId??"",card.promotion_id);
       open.sort((a,b)=>rank(a).localeCompare(rank(b))||a.draft_id.localeCompare(b.draft_id));
       const keepOne=blocker.showIds.length>1&&open.length===cards.length;
       for(const card of keepOne?open.slice(1):open)stale.add(card.draft_id);
      }
      const reopened=stale.size?await tx.query<{draft_id:string}>(`
        UPDATE ppw_booking_drafts SET status='DRAFT',revision=revision+1,booking_expected_demand=NULL,
         booking_ticket_yield=NULL,booking_snapshot_fingerprint=NULL
        WHERE world_id=$1 AND draft_id=ANY($2::text[]) RETURNING draft_id`,[input.worldId,[...stale]]):[];
      if(reopened.length)before=await inspectWeekConflicts(tx,input.worldId);
      const existing=new Map<string,ExistingShowBooking>();
      for(const claim of before.arbitrationClaims){
        if(claim.kind==="VENUE")existing.set(claim.showId,{
          showId:claim.showId,day:claim.day,venueId:claim.resourceId,personIds:[],
          promotionId:claim.promotionId,foundingGuestPeople:before.foundingGuestShows?.get(claim.showId),
        });
      }
      for(const claim of before.arbitrationClaims){
        if(claim.kind==="WRESTLER"){
          const item=existing.get(claim.showId);
          if(!item)throw new Error("Existing wrestler claim lacks scheduled venue");
          (item.personIds as string[]).push(claim.resourceId);
        }
      }
      const booked=[...existing.values()];
      // Only a confirmed guest on the adjacent Sunday/Monday can constrain
      // an AI show at the edge of this week. Read the pair of dates in one
      // World batch, with no payload transfer for ordinary Worlds.
      if(year===1&&week<=11&&worlds[0]!.founding_guest_window){
       const boundaries=await tx.query<{show_id:string;promotion_id:string;day:number;people:string[]}>(`
        SELECT d.draft_id AS show_id,d.promotion_id,
         CASE WHEN d.week<$2 THEN 0 ELSE 8 END AS day,array_agg(DISTINCT f.person_id) AS people
        FROM ppw_contracts f JOIN ppw_booking_drafts d
         ON (d.world_id,d.promotion_id)=(f.world_id,f.promotion_id)
        WHERE f.world_id=$1 AND f.founding_home_contract_id IS NOT NULL AND f.status IN ('SIGNED','EXPIRED')
         AND d.year=1 AND ((d.week=$2-1 AND d.show_day=7) OR (d.week=$2+1 AND d.show_day=1))
         AND (d.status='SUBMITTED' OR (d.status='DRAFT' AND d.lock_ready_fingerprint IS NOT NULL))
         AND EXISTS(SELECT 1 FROM ppw_card_slots s WHERE (s.world_id,s.draft_id)=(d.world_id,d.draft_id)
          AND ${cardSlotAppearanceSql("s.payload","f.person_id")})
        GROUP BY d.draft_id,d.promotion_id,d.week ORDER BY d.draft_id
       `,[input.worldId,week]);
       for(const d of boundaries)booked.push({showId:d.show_id,promotionId:d.promotion_id,day:d.day,
        venueId:"",personIds:d.people,foundingGuestPeople:new Set(d.people)});
      }
      const participants=all.filter(x=>x.status==="AI_MANAGED"||x.ai_head_booker).map(x=>x.promotion_id);
      const headCards:HeadCard[]=[],scheduledOffBooker:string[]=[];
      const bookers=new Map<string,Awaited<ReturnType<typeof prepareHeadBooker>>>();
      const profilesByPromotion=new Map(all.filter(x=>x.status==="AI_MANAGED").map(x=>[x.promotion_id,x]));
      const headIds=all.filter(x=>x.ai_head_booker&&x.current_controller===x.controller_player_id)
       .map(x=>x.promotion_id);
      const context=participants.length?await readWorldAiBookingContext(tx,input.worldId,
        participants,weekIndex,headIds):null;
      const generated:Generated[]=[];
      const unfilled:Unfilled[]=[];
      const unavailableAi=new Set<string>();
      const contractBalances=new Map(candidates.map(c=>[c.contract_id,c.remaining_dates]));
      const reservedDates=before.reservedContractDates;
      const hasDate=(p:{contractId:string})=>{
        const balance=contractBalances.get(p.contractId);
        return balance===null||(balance!==undefined&&balance>(reservedDates.get(p.contractId)??0));
      };
      const availableAiRoster=(promotionId:string)=>
        (aiRoster.get(promotionId)??[]).filter(hasDate).map(p=>p.remainingDates==null?p:{
          ...p,remainingDates:p.remainingDates-(reservedDates.get(p.contractId)??0),
        });
      const reserveDates=(participants:readonly {contractId:string}[])=>{
        for(const id of new Set(participants.map(p=>p.contractId)))
          reservedDates.set(id,(reservedDates.get(id)??0)+1);
      };
      const nextPremium=new Map<string,number>();
      const duePremium=new Map<string,ReturnType<typeof defaults>[number]>();
      const aiCompanyIds=all.filter(d=>d.status==="AI_MANAGED"&&
       d.current_controller===null).map(d=>d.promotion_id);
      // Optional saved annual commitments follow a promotion through human
      // departure/AI takeover. One year-wide batch for every AI company.
      const savedPlans=aiCompanyIds.length?await tx.query<{
       promotion_id:string;events:unknown}>(`
       SELECT promotion_id,events FROM ppw_annual_premium_plans
       WHERE world_id=$1 AND year=$2 AND promotion_id=ANY($3::text[])
       ORDER BY promotion_id LIMIT 129`,
       [input.worldId,year,aiCompanyIds]):[];
      if(savedPlans.length>128)throw new Error("AI annual plan batch limit exceeded");
      const byPlan=new Map(savedPlans.map(p=>[p.promotion_id,p.events]));
      const configuredSeries=aiCompanyIds.length?await tx.query<{
       promotion_id:string;series_id:string;name:string;role:"FLAGSHIP"|
        "SECONDARY"|"DEVELOPMENTAL"|"SPECIAL"|"PREMIUM";
       event_type:"REGULAR"|"MAJOR";cadence_weeks:number;anchor_week:number;
       importance:number;active:boolean;earned_prestige:number}>(`
        SELECT promotion_id,series_id,name,role,event_type,
         cadence_weeks,anchor_week,importance,active,earned_prestige FROM ppw_show_series
        WHERE world_id=$1 AND promotion_id=ANY($2::text[]) AND active
        ORDER BY promotion_id,series_id LIMIT 2049`,
       [input.worldId,aiCompanyIds]):[];
      if(configuredSeries.length>2048)throw new Error("AI calendar series batch exceeded");
      const productionStaff=all.some(c=>c.producer)?worldStaff(worlds[0]!.seed):[];
      const byContract=new Map(candidates.map(c=>[c.contract_id,c]));
      const routeGeneratedCard=(company:Delegated,show:Generated)=>{
       if(!company.markets||company.media_reach===null||company.financial_caution===null)return;
       const slots=[...show.matches??[],show.angle?.payload,show.secondaryAngle?.payload,
        show.supportPromo,...show.programming??[]].filter(Boolean);
       const live=new Set(appearancesFromSlots(slots).map(p=>p.personId));
       const cast=[...new Map(slots.flatMap(readCardParticipants).map(p=>[p.personId,p])).values()].map(p=>{
        const person=byContract.get(p.contractId)!;
        return {recognition:person.recognition!,popularity:person.popularity!,presentation:person.presentation!,
         appearanceFee:live.has(p.personId)?person.appearance_fee:0};
       });
       const choice=forecastRoute(company,show,cast,live.size);
       if(choice)show.venueId=choice.venueId;
      };
      const forecastRoute=(company:Delegated,show:Pick<Generated,"day"|"promotionId"|"seriesId"|"eventType"|"bookingClass">&{
       matches?:readonly {championshipId?:string|null}[]},cast:Parameters<typeof aiTouringPlan>[3],
       participants:number,allowed?:ReadonlySet<string>,prestige?:number)=>{
       if(!company.markets||company.media_reach===null||company.financial_caution===null)return;
       const occupied=new Set(booked.filter(b=>b.day===show.day).map(b=>b.venueId));
       const titles=[...context?.championships.get(show.promotionId)??[],...context?.tagChampionships.get(show.promotionId)??[]];
       const producer=productionStaff.find(p=>p.staffId===company.producer)??null;
       const coverage=producer?null:evaluateStaffCoverage({tier:company.tier,weekIndex,activeRoles:[],
        staffGraceUntilWeekIndex:company.staff_grace_until_week_index,recentVacancies:company.production_ended===null?
         []:[{role:"PRODUCTION",endedWeekIndex:company.production_ended}]});
       return aiTouringPlan({
        id:company.promotion_id,tier:company.tier,home:company.home_market_id,reach:company.media_reach,
        markets:company.markets,caution:company.financial_caution,ambition:company.ai_risk_tolerance??50,
        cash:company.cash,overhead:company.fixed_overhead,support:company.commercial_support,
        healthy:company.financial_distress==="HEALTHY",recentTravel:company.recent_travel,
        recentRoadLoss:company.recent_road_loss,weeklyNet:company.weekly_net,homeUnderPressure:company.home_under_pressure,
        losingMarkets:company.losing_markets,participants,producer,productionSurchargeRate:coverage?.productionSurchargeRate,
        titlePrestige:Math.max(0,...titles.filter(t=>show.matches?.some(m=>m.championshipId===t.championshipId)).map(t=>t.heat)),
        eventPrestige:prestige??configuredSeries.find(s=>s.promotion_id===show.promotionId&&s.series_id===show.seriesId)?.earned_prestige,
       },venueRows.filter(v=>!occupied.has(v.venue_id)&&(!allowed||allowed.has(v.venue_id))),company.recent_visits??[],cast,show.eventType,
       show.bookingClass==="PREMIUM",weekIndex);
      };
      const identitiesByPromotion=new Map<string,ReturnType<typeof defaults>>();
      for(const row of configuredSeries){
       const list=identitiesByPromotion.get(row.promotion_id)??[];
       list.push({seriesId:row.series_id,name:row.name,role:row.role,
        eventType:row.event_type,cadenceWeeks:row.cadence_weeks,
        anchorWeek:row.anchor_week,importance:row.importance,active:row.active});
       identitiesByPromotion.set(row.promotion_id,list);
      }
      for(const d of all){
        if(d.status!=="AI_MANAGED"||d.current_controller!==null)continue;
        // Reuse original promotion event identities and a deterministic
        // year plan. No 52 cloned World rows, no LLM scheduling and no
        // per-AI-promotion database calls. An AI's tier sets its real PPVs,
        // not a fabricated special match on every fourth television show.
        const identities=identitiesByPromotion.get(d.promotion_id)??
         defaults(d.promotion_name,d.cadence,
          worlds[0]!.major_event_interval_weeks??4);
        const oldYear=year<worlds[0]!.premium_plan_start_year;
        const saved=byPlan.get(d.promotion_id);
        if(saved!==undefined&&!Array.isArray(saved))
         throw new Error("Invalid AI annual PPV plan");
        const proposed=oldYear?
         identities.filter(s=>!regularRole(s.role)&&seriesDue(s,weekIndex))
          .map(s=>({seriesId:s.seriesId,week})):
         suggestedAnnualPremiumEvents(identities,d.tier,year,d.promotion_name);
        const annual=Array.isArray(saved)?saved:proposed;
        const due=annual.find(e=>e&&typeof e==="object"&&
         "week" in e&&e.week===week);
        const ppvIdentity=identities.find(s=>s.eventType==="MAJOR"&&s.active&&
         s.seriesId===due?.seriesId);
        const edition=typeof due?.name==="string"&&due.name.trim()?
         due.name.trim():null;
        const ppv=ppvIdentity&&edition?
         {...ppvIdentity,name:edition}:ppvIdentity;
        // Legacy generic AI never created optional dedicated PPV cards;
        // don't rewrite the currently published year on existing saves.
        if(oldYear&&saved===undefined&&
         !["WWE","AEW"].includes(d.promotion_name.trim().toUpperCase()))continue;
        const upcoming=annual.filter(e=>e&&Number.isInteger(e.week)&&e.week>=week&&
         identities.some(s=>s.active&&s.eventType==="MAJOR"&&s.seriesId===e.seriesId))
         .map(e=>e.week as number).sort((a,b)=>a-b)[0];
        if(upcoming!==undefined)nextPremium.set(d.promotion_id,weekIndex+upcoming-week);
        if(ppv&&!existingPremiums.has(d.promotion_id))
          duePremium.set(d.promotion_id,ppv);
      }
      const creativeEnabled=worlds[0]!.show_economics_enabled&&aiCompanyIds.length>0;
      const delegatedCreative=all.filter(x=>x.ai_head_booker_programmes&&headIds.includes(x.promotion_id))
       .map(x=>x.promotion_id);
      const creativeIds=[...creativeEnabled?aiCompanyIds:[],...delegatedCreative];
      const creativeContext=creativeIds.length?
       await readAiProgrammes(tx,input.worldId,creativeIds,weekIndex):null;
      const factions=creativeIds.length?
       await readAiFactionCasts(tx,input.worldId,creativeIds):new Map<string,string[][]>();
      const separations=creativeEnabled||all.some(d=>d.ai_head_booker)?
       await readAiTagSeparations(tx,input.worldId,participants,weekIndex):new Map<string,Set<string>>();
      const stories=new Map(creativeContext?.active);
      const starts=new Map<string,AiProgramme>();
      const retired:{promotionId:string;programmeId:string;reason:string}[]=[];
      const strategyFor=(promotionId:string)=>{
       const profile=profilesByPromotion.get(promotionId)!;
       const company=delegations.get(promotionId)!;
       return aiPromotionStrategy({
        worldSeed:String(worlds[0]!.seed),promotionId,year,week,
        riskTolerance:profile.ai_risk_tolerance!,
        matchQualityPreference:profile.ai_match_quality_preference!,
        starPreference:profile.ai_star_preference!,
        circumstances:{tier:company.tier,distress:company.financial_distress,
         mediaReach:company.media_reach,prestige:company.prestige,fanReputation:company.fan_reputation,
         financialCaution:company.financial_caution,roster:aiRoster.get(promotionId)??[],
         recentForm:context?.recentSingles.get(promotionId)??[],
         premiumSoon:(nextPremium.get(promotionId)??Infinity)-weekIndex<=3,
         broadcast:company.contracted_day!==null},
       });
      };
      const titleFor=(promotionId:string,programme:AiProgramme)=>
       context?.championships.get(promotionId)?.find(title=>title.championshipId===programme.championshipId);
      const chaseTitle=(promotionId:string)=>stories.get(promotionId)
       ?.find(programme=>programme.championshipId)?.championshipId;
      const titleReserved=(promotionId:string,title:{championshipId:string;holderId:string|null})=>
       title.holderId!==null&&stories.get(promotionId)?.some(programme=>
        title.championshipId===programme.championshipId&&title.holderId===programme.sideB[0]);
      const interimChallengers=(promotionId:string,roster:readonly AiRosterCandidate[],
       premium:boolean):AiFeaturedPair[]=>{
       const people=new Map(roster.map(person=>[person.personId,person]));
       return (context?.interimSingles.get(promotionId)??[]).flatMap<AiFeaturedPair>(title=>{
        if(!titleAvailable(promotionId,title.championshipId))return [];
        const {holderId,championshipId,heat,linealId}=title;
        const holder=holderId?people.get(holderId):null;
        const lineal=people.get(linealId);
        if(title.unificationOpen&&holder&&lineal&&holder.bookingDivision===lineal.bookingDivision)
         return [{aId:holder.personId,bId:lineal.personId,holderId:holder.personId,
          kind:"SINGLES_TITLE",championshipId,heat,championshipContest:"UNIFICATION"}];
        if(!premium&&(duePremium.has(promotionId)||holderId!==null&&weekIndex%4!==0))return [];
        const eligible=roster.filter(person=>person.personId!==linealId&&
         (!title.bookingDivision||person.bookingDivision===title.bookingDivision));
        if(holderId===null){
         const pair=inauguralPair(eligible,title.bookingDivision);
         return pair?[{...pair,kind:"VACANT_SINGLES_TITLE",championshipId,heat,championshipContest:"INTERIM"}]:[];
        }
        if(!holder)return [];
        const challenger=chooseAiTitleChallenger({
         roster:eligible,holderId,championshipId,worldSeed:String(worlds[0]!.seed),promotionId,year,week,
         certifiedLineups:context?.lineups.get(promotionId),recentResults:context?.recentSingles.get(promotionId)??[]
        });
        return challenger?[{aId:holderId,bId:challenger.personId,holderId,
         kind:"SINGLES_TITLE",championshipId,heat,championshipContest:"INTERIM"}]:[];
       });
      };
      if(creativeEnabled&&creativeContext)for(const promotionId of aiCompanyIds){
       const company=delegations.get(promotionId)!;
       const roster=aiRoster.get(promotionId)??[];
       const healthy=new Set(roster.map(p=>p.personId));
       const ongoing=(stories.get(promotionId)??[]).filter(programme=>{
        const staleTitle=programme.championshipId&&
         titleFor(promotionId,programme)?.holderId!==programme.sideB[0];
        const cast=staleTitle?programme.sideA:[...programme.sideA,...programme.sideB];
        const missing=cast.filter(id=>!healthy.has(id));
        const injured=injuredByPromotion.get(promotionId);
        const idle=weekIndex-(programme.lastWeek??programme.started);
        const reason=missing.some(id=>!injured?.has(id))?"CAST_DEPARTURE":
         missing.length&&idle>=6?"MEDICAL_HIATUS":
         idle>=14||weekIndex-programme.started>=22?"STALLED":null;
        if(reason)retired.push({promotionId,programmeId:programme.programmeId,reason});
        return !reason;
       });
       stories.set(promotionId,ongoing);
       const capacity=company.prefer_home?1:
        company.tier==="GLOBAL"&&healthy.size>=18?3:
         (company.tier==="GLOBAL"||company.tier==="NATIONAL")&&healthy.size>=10?2:
         company.tier==="RISING"&&company.financial_distress==="HEALTHY"&&healthy.size>=18?2:1;
       const history=creativeContext.history.get(promotionId)??[];
       if(ongoing.length>=capacity||existingDrafts.has(promotionId)||
        !ongoing.length&&(history.some(x=>weekIndex-x.ended<=1)||context?.programmes.get(promotionId)?.length)||
        ongoing.some(p=>weekIndex-p.started<2))continue;
       const profile=profilesByPromotion.get(promotionId);
       if(!profile||profile.ai_risk_tolerance===null||profile.ai_match_quality_preference===null||
        profile.ai_star_preference===null)continue;
       const next=nextPremium.get(promotionId);
       const occupied=new Set(ongoing.flatMap(p=>[...p.sideA,...p.sideB]));
       const programme=startAiProgramme({seed:String(worlds[0]!.seed),promotionId,week:weekIndex,
        roster:roster.filter(p=>!occupied.has(p.personId)),strategy:strategyFor(promotionId),
        titles:(context?.championships.get(promotionId)??[]).filter(t=>!titleReserved(promotionId,t)),
        contenders:context?.recentSingles.get(promotionId)??[],
        teams:(context?.teams??[]).filter(team=>!separations.get(promotionId)?.has(aiTagPairKey(team.aId,team.bId))),
        factions:factions.get(promotionId)??[],history,premiumSoon:next!==undefined&&next-weekIndex<=4});
       if(programme){
        starts.set(promotionId,programme);
        ongoing.push(programme);
       }
      }
      const staged=new Set<string>();
      const creativeBeats=(promotionId:string,roster:AiRosterCandidate[],premium:boolean,hold?:string)=>{
       const next=nextPremium.get(promotionId)??null;
       const beats=(stories.get(promotionId)??[]).flatMap(programme=>{
        if(staged.has(programme.programmeId)||programme.programmeId===hold||
         programme.championshipId&&!titleAvailable(promotionId,programme.championshipId))return [];
        const beat=planAiProgrammeBeat({programme,roster,week:weekIndex,nextPremium:next,
         strategy:strategyFor(promotionId),results:context?.recentSingles.get(promotionId)??[],
         title:titleFor(promotionId,programme),premium});
        return beat?[beat]:[];
       });
       return beats.sort((a,b)=>Number(!!b.payoff)-Number(!!a.payoff)||
        (a.programme.lastWeek??a.programme.started-3)-(b.programme.lastWeek??b.programme.started-3)||
        a.programme.programmeId.localeCompare(b.programme.programmeId));
      };
      const creativeFor=(promotionId:string,roster:AiRosterCandidate[],premium:boolean,hold?:string)=>
       creativeBeats(promotionId,roster,premium,hold)[0]??null;
      const protectedPairs=(promotionId:string):[string,string][]=>(stories.get(promotionId)??[])
       .filter(p=>p.format==="RIVALRY"&&p.sideA.length===1&&p.sideB.length===1)
       .map(p=>[p.sideA[0]!,p.sideB[0]!]);
      const secondaryAngle=(promotionId:string,roster:AiRosterCandidate[],
       card:Extract<ReturnType<typeof chooseAiWorldCard>,{status:"READY"}>,
       programme:NonNullable<Parameters<typeof chooseAiWorldCard>[0]["programme"]>,premium:boolean,hold?:string)=>{
       if(programme.targetMinutes<60||(stories.get(promotionId)?.length??0)<2)return undefined;
       const featured=new Set(card.matches.filter(m=>m.programmeId||m.supportingProgrammeId||m.championshipId)
        .flatMap(m=>m.participants.map(p=>p.personId)));
       for(const p of card.angle?.payload.participants??[])featured.add(p.personId);
       const contracts=new Map(card.matches.flatMap(m=>m.participants.map(p=>[p.personId,p.contractId] as const)));
       const available=new Map(roster.filter(p=>contracts.get(p.personId)===p.contractId&&!featured.has(p.personId))
        .map(p=>[p.personId,p]));
       const minutes=card.matches.reduce((n,m)=>n+m.plannedLengthMinutes,
        card.angle?.payload.durationMinutes??card.incidentPromo?.durationMinutes??0);
       const limit=programme.slotMinutes===null?programme.limitMinutes??Infinity:programme.slotMinutes-4;
       for(const beat of creativeBeats(promotionId,roster,premium,hold)){
        if(beat.kind!=="ANGLE"||beat.programme.programmeId===card.angle?.programmeId||
         [...beat.programme.sideA,...beat.programme.sideB].some(id=>featured.has(id)))continue;
        const scene=bookAiProgrammeAngle(beat,available,1);
        if(!scene||minutes+(scene.payload.durationMinutes??0)>limit)continue;
        staged.add(scene.programmeId);
        return {...scene,payload:{...scene.payload,slotId:"ai-secondary-programme-angle"}};
       }
       return undefined;
      };
      const registerCreative=(promotionId:string,card:Extract<ReturnType<typeof chooseAiWorldCard>,{status:"READY"}>)=>{
       const participants=[...card.matches.flatMap(m=>m.participants),...(card.angle?.payload.participants??[])];
       // Both cards are locked before either title result exists.
       for(const match of card.matches){
        if(match.championshipId)reservedTitles.get(promotionId)!.add(match.championshipId);
        if(match.programmeId)staged.add(match.programmeId);
        if(match.supportingProgrammeId)staged.add(match.supportingProgrammeId);
       }
       if(card.angle)staged.add(card.angle.programmeId);
       return participants;
      };
      for(const promotionId of priority){
        const d=delegations.get(promotionId)!;
        if(d.ai_head_booker&&d.current_controller&&d.current_controller===d.controller_player_id){
         const book=await prepareHeadBooker(tx,{...input,promotionId,playerId:d.current_controller},{
          booked,reserved:reservedDates,context:context!,separated:separations.get(promotionId),
          creative:d.ai_head_booker_programmes?{
           active:creativeContext?.active.get(promotionId)??[],
           history:creativeContext?.history.get(promotionId)??[],
           factions:factions.get(promotionId)??[],
          }:undefined,
          tour:({day,cast,seriesId,premium,matches,allowed,cash,prestige})=>forecastRoute({...d,cash},
           {day,promotionId,seriesId,matches,eventType:premium?"MAJOR":"REGULAR",bookingClass:premium?"PREMIUM":"REGULAR"},
           cast,cast.length,allowed,prestige)});
         bookers.set(promotionId,book);
         const result=await book(false);
         headCards.push(...result.cards);
         if(result.off)scheduledOffBooker.push(promotionId);
         for(const reason of result.reasons)unfilled.push({promotionId,reason});
         continue;
        }
        const ai=d.status==="AI_MANAGED"&&d.management_mode==="AI"&&
          d.current_controller===null;
        const delegated=d.status==="STAFF_FALLBACK_ELIGIBLE"&&
          !!d.controller_player_id&&d.controller_player_id===d.current_controller&&
          d.owner_player_id===d.current_controller&&d.delegated===true;
        if(!ai&&!delegated){
          unfilled.push({promotionId,reason:"OWNER_PERMISSION_CHANGED"});continue;
        }
        if(existingDrafts.has(promotionId)){
          unfilled.push({promotionId,reason:"EXISTING_DRAFT_PRESERVED"});continue;
        }
        // The committed PPV can satisfy continuity on a real TV off-week.
        if(ai&&d.premium_only_week)continue;
        const showId=(ai?"ai-week-":"staff-fallback-")+year+"-"+week+"-"+promotionId;
        if(ai){
          const profile=profilesByPromotion.get(promotionId);
          if(!profile||profile.ai_risk_tolerance===null||
            profile.ai_match_quality_preference===null||profile.ai_star_preference===null)
            throw new Error("Original AI booking profile missing");
          const majorInterval=worlds[0]!.major_event_interval_weeks;
          if(worlds[0]!.show_economics_enabled&&!majorInterval)
            throw new Error("Original major-event schedule missing");
          const branded=["WWE","AEW"].includes(d.promotion_name.trim().toUpperCase());
          const tv=(identitiesByPromotion.get(promotionId)??
            defaults(d.promotion_name,d.cadence,majorInterval??4))
            .find(s=>regularRole(s.role)&&seriesDue(s,weekIndex));
          // Standard weekly television no longer masquerades as a PPV on
          // each global interval. A real MAJOR card is generated separately
          // on a tier-appropriate yearly date below.
          const oldYear=year<worlds[0]!.premium_plan_start_year;
          const eventType:"REGULAR"|"MAJOR"=oldYear&&!branded&&
           majorInterval&&((weekIndex+1)%majorInterval===0)?"MAJOR":"REGULAR";
          const importance=branded?tv?.importance??70:eventType==="MAJOR"?85:58;
          const programme=showProgramme({bookingClass:"REGULAR",tier:d.tier,
           seriesName:tv?.name,offerCode:d.offer_code,hasLegacyTv:d.legacy_tv});
          const eligible=availableAiRoster(promotionId);
          const premiumFinale=duePremium.has(promotionId)?creativeFor(promotionId,eligible,true):null;
          const premiumCast=new Set(premiumFinale?.payoff?
           premiumFinale.kind==="ANGLE"?[...premiumFinale.angle.actorIds,...premiumFinale.angle.targetIds]:
            [...premiumFinale.programme.sideA,...premiumFinale.programme.sideB]:[]);
          const card=chooseAiTelevisionCard(eligible,premiumCast,roster=>{
           const byId=new Map(roster.map(p=>[p.personId,p]));
           const rivals=context?.programmes.get(promotionId)??[];
           const creative=d.premium_only_week?null:creativeFor(promotionId,roster,false,
            premiumFinale?.payoff?premiumFinale.programme.programmeId:undefined);
           // Vacant titles can still be crowned on periodic television.
           // Defences are focused on title programmes and true PPVs rather
           // than pseudo-premium regular broadcasts.
           const titles=(context?.championships.get(promotionId)??[]).filter(t=>
            titleAvailable(promotionId,t.championshipId)&&!titleReserved(promotionId,t)).filter(t=>{
             const vacancy=t.holderId===null&&t.championshipId===chaseTitle(promotionId);
             if(vacancy)return !duePremium.has(promotionId);
             return (eventType==="MAJOR"&&year<worlds[0]!.premium_plan_start_year)||
              (t.holderId===null&&weekIndex%4===0&&!rivals.some(r=>r.heat>=PROGRAMME_HEAT_BANDS.protectMainEvent));
            });
           const challengers=titles.flatMap<AiFeaturedPair>(t=>{
             if(t.holderId===null){
               const pair=inauguralPair(roster,t.bookingDivision);
               return pair?[{...pair,kind:"VACANT_SINGLES_TITLE" as const,
                championshipId:t.championshipId,heat:t.heat}]:[];
             }
             const champ=byId.get(t.holderId);
             if(!champ)return [];
             const candidate=chooseAiTitleChallenger({
               roster,holderId:t.holderId,championshipId:t.championshipId,
               worldSeed:String(worlds[0]!.seed),promotionId,year,week,
               certifiedLineups:context?.lineups.get(promotionId),
              recentResults:[...(context?.recentSingles.get(promotionId)??[]),
                 ...(context?.recentTags.get(promotionId)??[])],
             });
             return candidate?[{kind:"SINGLES_TITLE" as const,
               aId:t.holderId,bId:candidate.personId,holderId:t.holderId,
               championshipId:t.championshipId,heat:t.heat}]:[];
           });
           const establishedPartners=[...byId.keys()].flatMap(aId=>
             (context?.partners.get(aId)??[]).filter(bId=>aId<bId)
               .map(bId=>({aId,bId})));
           const counterProgram=eventType==="REGULAR"&&d.status==="AI_MANAGED"&&d.financial_distress==="HEALTHY"&&
            d.contracted_day!==null&&d.contracted_hour!==null&&
            d.public_tv_pressure_slots.includes(d.contracted_day*24+d.contracted_hour);
           return chooseAiWorldCard({
              allowMultiWay:roster.length>=14,
              contractedDay:regularNight(d.promotion_name,tv?.seriesId,d.contracted_day,d.recent_nights),
              incident:d.incident,programme,tier:d.tier,cadence:d.cadence,
             worldId:input.worldId,worldSeed:String(worlds[0]!.seed),year,week,
             promotionId,showId,roster,
             activeVenues:venueRows.map(x=>x.venue_id),bookedShows:booked,
             eventType,appearanceRoom:d.appearance_room??undefined,preferredVenueIds:homeVenues(d),riskTolerance:profile.ai_risk_tolerance!,
             matchQualityPreference:Math.min(100,profile.ai_match_quality_preference!+(counterProgram?6:0)),
             starPreference:Math.min(100,profile.ai_star_preference!+(counterProgram?8:0)),
             strategy:strategyFor(promotionId),creative,
             protectedProgrammePairs:protectedPairs(promotionId),
             certifiedLineups:context?.lineups.get(promotionId),
              recentResults:[...(context?.recentSingles.get(promotionId)??[]),
                 ...(context?.recentTags.get(promotionId)??[])],
             featuredPairs:[...interimChallengers(promotionId,roster,false),...challengers,...rivals],
             establishedPartners,
             establishedTeams:context?.teams,separatedTagPairs:separations.get(promotionId),
             tagTitles:context?.tagChampionships.get(promotionId)?.filter(t=>titleAvailable(promotionId,t.championshipId)),
           });
          },programme);
          if(card.status==="UNFILLED"){
            unfilled.push({promotionId,reason:card.reason});
            // Exhausting every venue on the due night is a missed episode,
            // just like exhausting the eligible cast. Never move a signed slot.
            unavailableAi.add(promotionId);
            continue;
          }
          const main=card.matches[card.matches.length-1]!;
          const managerRoster=dedicatedManagers.get(promotionId)??[];
          const matchFees=managerRoster.length&&d.appearance_room!==null?
           [...new Set(card.matches.flatMap(m=>m.participants.map(p=>p.contractId)))]
            .reduce((sum,id)=>sum+(eligible.find(p=>p.contractId===id)?.appearanceFee??0),0):0;
          const dedicated:AiScreenGuide[]=managerRoster.flatMap(guide=>{
           const bookedShows=booked.filter(show=>show.personIds.includes(guide.person_id));
           if(!hasDate({contractId:guide.contract_id})||bookedShows.some(show=>show.day===card.schedule.day)||
            bookedShows.length>=(guide.weekly_service_capacity??1)||
            (d.appearance_room!==null&&guide.appearance_fee>Math.max(0,d.appearance_room-matchFees)))return [];
           return [{personId:guide.person_id,contractId:guide.contract_id,presentation:guide.presentation!,
            matchCraft:guide.match_craft!,recognition:guide.recognition!,managedClients:guide.managed_clients??0,
            ownContract:true,managerOnly:true}];
          });
          const managedPromo=(!card.angle&&!card.incidentPromo)?chooseAiManagedPromo({
           seed:String(worlds[0]!.seed),promotionId,weekIndex,matches:card.matches,roster:eligible,dedicated,
          })??undefined:undefined;
          const supportPromo=card.incidentPromo??managedPromo?.scene;
          const primary=card.angle?.payload??supportPromo;
          const matches=fitAiTelevisionSlot(card.matches,programme,primary);
          const second=secondaryAngle(promotionId,eligible,{...card,matches},programme,false,
           premiumFinale?.payoff?premiumFinale.programme.programmeId:undefined);
          const programming=programmeAiCard({programme,matches,primary,secondary:second?.payload,roster:eligible});
          const show:Generated={promotionId,showId,day:card.schedule.day,
            venueId:card.schedule.venueId,participants:main.participants,
            scriptedWinner:main.scriptedWinner,bookingDivision:main.bookingDivision,
            origin:"AI",matches,angle:card.angle,secondaryAngle:second,supportPromo,programming,
            managedPromo,bookingClass:"REGULAR",
            eventType,importance,seriesId:tv?.seriesId??null,showName:tv?.name??null};
          routeGeneratedCard(d,show);
          generated.push(show);
          const performers=registerCreative(promotionId,card);
          performers.push(...managedPromo?.scene.participants??[]);
          reserveDates(performers);
          booked.push({showId,day:card.schedule.day,venueId:show.venueId,
            personIds:performers.map(p=>p.personId)});
        }else{
          const choice=chooseEmergencyStaffCard({
             contractedDay:d.contracted_day,
            worldId:input.worldId,worldSeed:String(worlds[0]!.seed),year,week,
            promotionId,showId,roster:(byPromotion.get(promotionId)??[]).filter(hasDate),
            activeVenues:venueRows.map(v=>v.venue_id),bookedShows:booked,
          });
          if(choice.status==="UNFILLED"){
            unfilled.push({promotionId,reason:choice.reason});continue;
          }
          const [a,b]=choice.performers;
          // Delegated staff rescue remains a normal TV broadcast. Only
          // old grandfathered Worlds retain the legacy fourth-week label;
          // an actual yearly PPV requires its own committed PREMIUM card.
          const legacyStaffMajor=year<worlds[0]!.premium_plan_start_year&&
           worlds[0]!.major_event_interval_weeks!==null&&
           (weekIndex+1)%(worlds[0]!.major_event_interval_weeks??1)===0;
          generated.push({promotionId,showId,day:choice.schedule.day,
            venueId:choice.schedule.venueId,
            participants:[{personId:a.personId,contractId:a.contractId},
              {personId:b.personId,contractId:b.contractId}],
            scriptedWinner:choice.scriptedWinner,bookingDivision:a.bookingDivision,
            origin:"STAFF_FALLBACK",bookingClass:"REGULAR",
            eventType:legacyStaffMajor?"MAJOR":"REGULAR",
            importance:legacyStaffMajor?85:58,
            seriesId:null,showName:null});
          reserveDates([a,b]);
          booked.push({showId,day:choice.schedule.day,venueId:choice.schedule.venueId,
            personIds:[a.personId,b.personId]});
        }
      }
      // The AI books its PPV after normal shows, with no second World Lock.
      // Fallback to no PPV when there is no feasible roster or venue.
      for(const promotionId of priority){
        const book=bookers.get(promotionId);
        if(book){
         const result=await book(true);
         headCards.push(...result.cards);
         for(const reason of result.reasons)unfilled.push({promotionId,reason});
         continue;
        }
        const ppv=duePremium.get(promotionId);
        if(!ppv)continue;
        const profile=profilesByPromotion.get(promotionId);
        if((!delegations.get(promotionId)!.premium_only_week&&!unavailableAi.has(promotionId)&&
          !generated.some(g=>g.promotionId===promotionId&&g.bookingClass==="REGULAR"))||
          !profile||profile.ai_risk_tolerance===null||
          profile.ai_match_quality_preference===null||profile.ai_star_preference===null)
          continue;
        const roster=availableAiRoster(promotionId);
        // World-scoped title-holder context is already in the single AI
        // preparation batch. A premium show should prioritize a defensible
        // title challenge, not merely rebrand an ordinary television card.
        const rosterById=new Map(roster.map(p=>[p.personId,p]));
        const creative=creativeFor(promotionId,roster,true);
        const titleChallenges=(context?.championships.get(promotionId)??[])
         .filter(t=>titleAvailable(promotionId,t.championshipId)&&!titleReserved(promotionId,t))
         .flatMap<AiFeaturedPair>(title=>{
          if(title.holderId===null){
            const pair=inauguralPair(roster,title.bookingDivision);
            return pair?[{...pair,kind:"VACANT_SINGLES_TITLE" as const,
             championshipId:title.championshipId,heat:title.heat}]:[];
           }
           const champion=rosterById.get(title.holderId);
          if(!champion)return [];
          const challenger=chooseAiTitleChallenger({
           roster,holderId:title.holderId,championshipId:title.championshipId,
           worldSeed:String(worlds[0]!.seed),promotionId,year,week,
           certifiedLineups:context?.lineups.get(promotionId),
           recentResults:[...(context?.recentSingles.get(promotionId)??[]),
                ...(context?.recentTags.get(promotionId)??[])]
          });
          return challenger?[{kind:"SINGLES_TITLE" as const,
           aId:title.holderId,bId:challenger.personId,
           holderId:title.holderId,championshipId:title.championshipId,
           heat:title.heat}]:[];
         });
        const showId="ai-ppv-"+year+"-"+week+"-"+promotionId;
        const company=delegations.get(promotionId)!;
        const programme=showProgramme({bookingClass:"PREMIUM",tier:company.tier});
        const attraction=advertisedAttraction(company.promotion_name,ppv.seriesId,ppv.name);
        const card=chooseAiWorldCard({attraction,
          worldId:input.worldId,worldSeed:String(worlds[0]!.seed),year,week,
          promotionId,showId,roster,bookedShows:booked,programme,tier:company.tier,cadence:company.cadence,
          excludedDays:[...new Set([
            ...before.arbitrationClaims.filter(x=>x.kind==="VENUE"&&x.promotionId===promotionId).map(x=>x.day),
            ...generated.filter(g=>g.promotionId===promotionId).map(g=>g.day)])],
          activeVenues:venueRows.map(x=>x.venue_id),eventType:"MAJOR",
          appearanceRoom:delegations.get(promotionId)!.appearance_room??undefined,
          preferredVenueIds:homeVenues(company),
          riskTolerance:profile.ai_risk_tolerance,
          matchQualityPreference:profile.ai_match_quality_preference,
          starPreference:profile.ai_star_preference,
          strategy:strategyFor(promotionId),creative,
          allowMultiWay:roster.length>=14,
          protectedProgrammePairs:protectedPairs(promotionId),
          certifiedLineups:context?.lineups.get(promotionId),
             recentResults:[...(context?.recentSingles.get(promotionId)??[]),
                ...(context?.recentTags.get(promotionId)??[])],
          featuredPairs:[...interimChallengers(promotionId,roster,true),...titleChallenges,
           ...(context?.programmes.get(promotionId)??[])],
          establishedTeams:context?.teams,separatedTagPairs:separations.get(promotionId),
          establishedPartners:roster.flatMap(p=>
            (context?.partners.get(p.personId)??[])
              .filter(bId=>p.personId<bId).map(bId=>({aId:p.personId,bId}))),
          tagTitles:context?.tagChampionships.get(promotionId)?.filter(t=>titleAvailable(promotionId,t.championshipId))
        });
        if(card.status==="UNFILLED"){
          unfilled.push({promotionId,reason:"OPTIONAL_PPV_"+card.reason});
          continue;
        }
        const main=card.matches[card.matches.length-1]!;
        const second=secondaryAngle(promotionId,roster,card,programme,true);
        const show:Generated={promotionId,showId,day:card.schedule.day,
          venueId:card.schedule.venueId,participants:main.participants,
          scriptedWinner:main.scriptedWinner,bookingDivision:main.bookingDivision,
          origin:"AI",matches:card.matches,angle:card.angle,secondaryAngle:second,bookingClass:"PREMIUM",
          supportPromo:card.incidentPromo,programming:programmeAiCard({programme,matches:card.matches,
           primary:card.angle?.payload??card.incidentPromo,secondary:second?.payload,roster}),
          eventType:"MAJOR",importance:ppv.importance,
          seriesId:ppv.seriesId,showName:premiumBilling(ppv.name,attraction,card.matches)};
        routeGeneratedCard(company,show);
        generated.push(show);
        const performers=registerCreative(promotionId,card);
        reserveDates(performers);
        booked.push({showId,day:card.schedule.day,venueId:show.venueId,
          personIds:performers.map(p=>p.personId)});
      }
      const scope={worldId:input.worldId,year,week,weekIndex};
      await retireAiProgrammes(tx,scope,retired);
      await insertAiProgrammes(tx,scope,[...starts].flatMap(([promotionId,programme])=>
       staged.has(programme.programmeId)?[{promotionId,programme}]:[]));
      if(generated.length){
        const drafts=await tx.query<{draft_id:string}>(`
          INSERT INTO ppw_booking_drafts
           (world_id,draft_id,promotion_id,year,week,status,show_day,venue_id,
            booking_origin,booking_class,event_type,event_importance,show_series_id,show_name)
          SELECT $1,x.show_id,x.promotion_id,$2,$3,'SUBMITTED',x.day,x.venue_id,
           x.origin,x.booking_class,x.event_type,x.importance,x.series_id,x.show_name
          FROM jsonb_to_recordset($4::jsonb) AS x(
           show_id text,promotion_id text,day smallint,venue_id text,
           origin text,booking_class text,event_type text,importance integer,
           series_id text,show_name text)
          RETURNING draft_id`,
          [input.worldId,year,week,JSON.stringify(generated.map(g=>({
           show_id:g.showId,promotion_id:g.promotionId,day:g.day,
           venue_id:g.venueId,origin:g.origin,booking_class:g.bookingClass,
           event_type:g.eventType,importance:g.importance,
           series_id:g.seriesId,show_name:g.showName
          })))]
         );
        if(drafts.length!==generated.length)throw new Error("Staff draft batch insert mismatch");
        const slotRows=generated.flatMap(show=>show.matches?
         buildAiWorldCardSlots({...show,matches:show.matches},context?.titleRules.get(show.promotionId)):
         [{showId:show.showId,slotId:"emergency-singles",position:0,kind:"MATCH" as const,
          programmeId:undefined,payoff:undefined,payload:{participants:show.participants,
           scriptedWinner:show.scriptedWinner,scriptedBy:"DELEGATED_STAFF",staffFallback:true,
           matchType:"SINGLES",bookingDivision:show.bookingDivision,
           consequencesPolicy:"EMERGENCY_LIMITED_PENDING_SIMULATION"}}]);
        const managers=new Map<string,{promotion_id:string;manager_id:string;client_id:string}>();
        for(const show of generated){
         if(show.managedPromo){
          managers.set(show.promotionId,{promotion_id:show.promotionId,
           manager_id:show.managedPromo.managerId,client_id:show.managedPromo.clientId});
          continue;
         }
         const scene=show.angle?.payload;
         if(show.origin!=="AI"||!scene||scene.outcome!=="HAPPENS"||!characterManagerScene(scene.kind)||
          managers.has(show.promotionId))continue;
         const cast=(aiRoster.get(show.promotionId)??[]).filter(person=>scene.actorIds.includes(person.personId));
         const guide=cast.find(person=>person.presentation>=78&&person.recognition>=52);
         const client=cast.find(person=>person.presentation<=56&&person.momentum>=48);
         if(guide&&client)managers.set(show.promotionId,{promotion_id:show.promotionId,
          manager_id:guide.personId,client_id:client.personId});
        }
        const slots=await tx.query<{slot_id:string}>(`
          WITH ai_managers AS (
           INSERT INTO ppw_character_managers(world_id,promotion_id,client_id,manager_id,assigned_week_index)
           SELECT $1,x.promotion_id,x.client_id,x.manager_id,$4
           FROM jsonb_to_recordset($3::jsonb) x(promotion_id text,client_id text,manager_id text)
           JOIN ppw_people guide ON (guide.world_id,guide.person_id)=($1,x.manager_id)
           JOIN ppw_people client ON (client.world_id,client.person_id)=($1,x.client_id)
           WHERE ${characterManagerRights("guide","x.promotion_id","$4",true)}
            AND ${characterManagerRights("client","x.promotion_id","$4",true)}
            AND (SELECT count(*) FROM ppw_character_managers pair
             WHERE pair.world_id=$1 AND pair.promotion_id=x.promotion_id AND pair.manager_id=x.manager_id)<$5
            AND NOT EXISTS(SELECT 1 FROM ppw_character_managers pair WHERE (pair.world_id,pair.promotion_id,pair.client_id,pair.manager_id)
             =($1,x.promotion_id,x.manager_id,x.client_id))
           ON CONFLICT(world_id,promotion_id,client_id) DO NOTHING
          )
          INSERT INTO ppw_card_slots(world_id,draft_id,slot_id,position,kind,payload)
          SELECT $1,v.show_id,v.slot_id,v.position,v.kind,v.payload
          FROM jsonb_to_recordset($2::jsonb) AS v(
           show_id text,slot_id text,position integer,kind text,payload jsonb)
          RETURNING slot_id`,
          [input.worldId,JSON.stringify(slotRows.map(x=>({
            show_id:x.showId,slot_id:x.slotId,position:x.position,kind:x.kind,payload:x.payload}))),
            JSON.stringify([...managers.values()]),weekIndex,maxManagerClients]);
        if(slots.length!==slotRows.length)throw new Error("Generated match card insert mismatch");
        const byShow=new Map(generated.map(x=>[x.showId,x.promotionId]));
        const linked=slotRows.flatMap(row=>row.programmeId?[{...row,programmeId:row.programmeId,
         promotionId:byShow.get(row.showId)!}]:[]);
        if(linked.length){
          const links=await tx.query<{slot_id:string}>(`
           INSERT INTO ppw_programme_match_activities
             (world_id,promotion_id,programme_id,draft_id,slot_id,kind)
           SELECT $1,x.promotion_id,x.programme_id,x.show_id,x.slot_id,x.kind
           FROM jsonb_to_recordset($2::jsonb) AS x(
             promotion_id text,programme_id text,show_id text,slot_id text,kind text)
           RETURNING slot_id`,
           [input.worldId,JSON.stringify(linked.map(x=>({
            promotion_id:x.promotionId,programme_id:x.programmeId,
            show_id:x.showId,slot_id:x.slotId,kind:x.kind})))]);
          if(links.length!==linked.length)throw new Error("Programme links incomplete");
        }
        await planAiFinales(tx,input.worldId,weekIndex,linked.flatMap(row=>
         row.payoff?[{...row,payoff:row.payoff}]:[]));
      }
      const uncovered=await markUncoveredWeeks(tx,input.worldId,year,week,
       [...new Set(unfilled.map(x=>x.promotionId))].filter(id=>bookers.has(id)));
      if(generated.length||headCards.length){
        const after=await inspectWeekConflicts(tx,input.worldId);
        const staffShowIds=new Set([...generated,...headCards].map(x=>x.showId));
        if(after.blockers.some(b=>b.showIds.some(id=>staffShowIds.has(id))))
          throw new Error("Staff cards failed World-wide resource and contract verification");
      }
      await tx.query(
        `INSERT INTO ppw_week_staff_fallback_runs
         (world_id,year,week,generated_count,unfilled_count,command_request_id)
         VALUES($1,$2,$3,$4,$5,$6)`,
        [input.worldId,year,week,generated.length+headCards.length,unfilled.length,input.requestId],
      );
      await tx.query(
        `INSERT INTO ppw_ledger_events(world_id,year,week,event_type,payload)
         VALUES($1,$2,$3,'STAFF_FALLBACK_CARDS_CREATED',$4::jsonb)`,
        [input.worldId,year,week,JSON.stringify({
          generated:generated.map(x=>({promotionId:x.promotionId,showId:x.showId,
            day:x.day,venueId:x.venueId,origin:x.origin,winner:x.scriptedWinner,
            participants:x.matches?
              x.matches.flatMap(m=>m.participants.map(p=>p.personId)):
              x.participants.map(p=>p.personId)})),
          unfilled,...(uncovered.length?{uncovered}:{}),...(reopened.length?{reopened:reopened.map(x=>x.draft_id)}:{}),unavailableAi:[...unavailableAi],...(headCards.length||scheduledOffBooker.length?{headCards,scheduledOffBooker}:{}),
          scheduledOffAi:all.filter(d=>d.premium_only_week).map(d=>d.promotion_id),staffAuthored:true,simulationConsequencesPending:true,
          matchCount:generated.reduce((sum,x)=>sum+(x.matches?.length??1),0)+headCards.reduce((n,x)=>n+x.matches,0),
        })],
      );
      return {year,week,generated:generated.map(x=>({promotionId:x.promotionId,
        showId:x.showId,day:x.day,venueId:x.venueId,origin:x.origin})),unfilled,unavailableAi:[...unavailableAi],...(headCards.length||scheduledOffBooker.length?{headCards,scheduledOffBooker}:{})};
    },
  });
}
