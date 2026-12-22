import type {RivalryTrophyProgress} from "../domain/promoter-achievements.js";
import {guidancePreferencesSql} from "./right-hand-guidance.js";
import {kpUnclaimedWeeksSql} from "./kayfabe-points.js";
import {upcomingSharedSupershowSql,type UpcomingSharedSupershow} from "./human-promotion-partners.js";
import type {GuidancePreferences} from "../domain/right-hand-guidance.js";
import type {OpeningReport,OpeningStory} from "./opening-night.js";
import {humanCalendarOffWeekSql} from "./premium-only-week.js";
import type {FoundingOffice} from "./founding-preparation.js";
import {effectiveWrestlerAlignment} from "../domain/original-alignment.js";
import {rosterBalance} from "../domain/roster-balance.js";
import {currentRightHandSql,rightHandBrief,type RightHandRow} from "./right-hand.js";
import {favourChampionAdvice,type FavourChampionTitle,type RightHandBrief} from "../domain/right-hand.js";
import {reignPeopleSql} from "./interim-championships.js";
import {weeklyRecapSql,type WeeklyRecap} from "./weekly-recap.js";
import {forfeitDueSql} from "./rival-night.js";
import {beforeWeekClearanceSql,sharedWeekReadinessSql,type SharedWeekReadiness} from "./shared-dark-week.js";
import {publishedShowSql} from "./published-show-sql.js";
import {staffPressureSql,staffPressureEvidenceSql} from "./staff-pressure-sql.js";
import {creativeAdviceSourcesSql,creativeAdviceEvidenceSql} from "./creative-staff-advice.js";
import {agreedNextTermSql,expiryInstructionSql} from "./contract-renewal-status-sql.js";
import {weekDateRangeSql} from "./week-date-sql.js";
import {withSqlClient} from "./postgres.js";
import type {TransactionPool} from "./transaction.js";
import {STAFF_DISAGREEMENT_LATERAL_SQL} from "./backstage-staff-disagreements.js";
import {PARTNER_MEDIATION_CANDIDATES_SQL} from "./backstage-partner-replies.js";
import {derivePromoterAchievements,EMPTY_PROMOTER_COUNTERS,type AchievementMetric} from "../domain/promoter-achievements.js";
import {promoterAchievementCountersSql} from "./promoter-achievement-sql.js";
import {promotionCompetitionProjectionSql,type PromotionCompetitionCard}
 from "./promotion-competition.js";
import type {ShowAudienceReceipt} from "../domain/show-audience.js";
import {promoterOfficeSql,type OfficeCareerProject,type OfficeMedicalHold,type OfficeProgramme,type OfficePromise}
 from "./promoter-office-sql.js";

export interface HomeCompletedShow{
 showId:string;year:number;week:number;showName:string;crowdResponse:number;
 bookingClass:"REGULAR"|"PREMIUM";showDay:number|null;
 broadcastFormat?:ShowAudienceReceipt["format"];
}
export interface HomeUpcomingShow{
 showId:string;year:number;week:number;showName:string;ready:boolean;status:string;
 bookingClass:"REGULAR"|"PREMIUM";showDay:number|null;hasVenue:boolean;
 broadcastFormat?:ShowAudienceReceipt["format"];
 posterStyle?:string;
}
type MarketResultNotice={
 id:string;name:string;category:"STAFF"|"COMMERCIAL";status:"SIGNED"|"UNAVAILABLE"|"EXPIRED";
};
type FoundingCompetition={guest?:FoundingGuestStatus;opening?:OpeningReport&{headlines:OpeningStory[]}};
type FoundingGuestStatus={personId:string;name:string;remaining:number;expired:boolean;
 expiresWeekIndex?:number;lastUsedWeekIndex?:number|null;titles?:FavourChampionTitle[]};

export interface PlayerWorldOverview {
 world:{id:string;name:string;year:number;week:number;day:number;
  preparationWeek?:number;phase:string;revision:number;nextLockEpoch:number;serverEpoch:number;
  /** Booking closes daily at 8pm UK time. The second is set only while a finished week waits to open. */
  dailyLock?:true;bookingOpensEpoch?:number};
 membership:"ACTIVE"|"INACTIVE"|"NONE";
 sharedWeekReadiness?:SharedWeekReadiness[];
 /** A ratings challenge forfeit is waiting to be seen or paid. */
 forfeitDue?:true;
 /** Who you sent out this road week, and where. */
 roadTrip?:{name:string;place:string};
 sharedDarkRecovery?:boolean;
 rightHandGuidance?:GuidancePreferences;
 promotion:null|{id:string;name:string;tier:string;homeMarketName:string|null;cash:number;debt:number;
    milestoneFrame?:"GOLD"|"PLATINUM"|null;
    promoterPrestige?:{rank:string;earnedCount:number;total:number;prestigeScore:number;
     nextUp?:{label:string;recorded:string}|null};
   /** The same player-owned KP broadcast style shown on actual TV graphics. */
   broadcastPackageStyle?:string|null;
   standing?:{position:number;total:number}|null;
   competition?:PromotionCompetitionCard|null;
   nextShow?:{year:number;week:number;showName:string;ready:boolean;status:string}|null;
   upcomingShows?:HomeUpcomingShow[];
   regularShowDue?:{format:"TV"|"LIVE"}|null;
   /** Next agreed joint supershow, this week or later (MPR11.8). */
   sharedSupershow?:UpcomingSharedSupershow|null;
   /** Own PPV from the annual plan when it is 0 to 4 weeks away (MPR11.9). */
   nextPpv?:{name:string;year:number;week:number}|null;
   latestShow?:{year:number;week:number;showName:string;crowdResponse:number}|null;
   latestShows?:HomeCompletedShow[];
   weeklyRecap?:WeeklyRecap;
   founding?:FoundingOffice;foundingGuest?:FoundingGuestStatus;openingNight?:FoundingCompetition["opening"];rightHand?:RightHandBrief;
   flagshipName?:string|null;
  lastWeeklyNet:number|null;runwayWeeks:number|null;financialDistress:string|null;
  attention:{
   unpreparedShow:boolean;pendingBackstage:boolean;expiringTalent:boolean;
   backstageUnreadCount?:number;
   medicalHold?:OfficeMedicalHold;
   development?:OfficeCareerProject;
   programme?:OfficeProgramme;
   promise?:OfficePromise;
   pendingContractOffers:boolean;plannedShows:number;marketResults?:MarketResultNotice[];
   backstageRequests?:{personId:string;name:string;kind:string}[];
   offerResults?:{id:string;personId:string;name:string;status:"ACCEPTED"|"REJECTED";renewal?:boolean;startWeekIndex?:number|null;counteroffer?:boolean}[];
   dateDecisions?:{id:string;contractId:string;personId:string;name:string;
    status:"ACCEPTED"|"REJECTED";additionalDates:number;
    additionalPayment:number;year:number;week:number}[];
   backstageResults?:{id:string;personId:string;name:string;status:"FULFILLED"|"BROKEN"}[];
   injuryNews?:{id:string;personId:string;name:string;
    severity:"MINOR"|"MODERATE"|"MAJOR"|"SEVERE";
    originalWeeksOut:number;year:number;week:number}[];
   medicalClearances?:{id:string;personId:string;name:string;
    severity:"MINOR"|"MODERATE"|"MAJOR"|"SEVERE";year:number;week:number}[];
   titleNews?:{id:string;championshipId:string;titleName:string;
    winnerName:string;holderType:"PERSON"|"TEAM";personId:string|null;
    year:number;week:number}[];
   contractAlerts?:{contractId:string;personId:string;name:string;
    kind:"DATES_EXHAUSTED"|"EXPIRING"|"OUTSIDE_APPROACH";weeksRemaining:number;waiting:boolean;nextTermStart?:number|null;responseWeek?:number}[];
   kpClaimAvailable?:boolean;unseenLegends?:number;
   worldStories?:{eventId:string;kind:string;year:number;week:number;
    personId:string|null;personName:string|null;
    promotionName:string|null;toTier:string|null}[];
   businessUpdates?:{id:string;kind:"ANNUAL_REVIEW"|"FINANCIAL_HEALTH"|"COMMERCIAL_EXPIRED";
    year:number;week:number;prestigeDelta:number|null;
    before:string|null;after:string|null;
    dealKind:string|null;endedOfferCode:string|null;replacementOfferCode:string|null}[];};
 };
}

/** One World-keyed authenticated overview read instead of three round-trips.
 * Includes the server-authoritative next lock and measured server clock,
 * allowing a local iPhone countdown without database polling or drift.
 * There is no promotion leak for non-members or uncontrolled promotions.
 */
export async function readPlayerWorldOverview(
 pool:TransactionPool,worldId:string,playerId:string,
):Promise<PlayerWorldOverview|null>{
 if(![worldId,playerId].every(x=>typeof x==="string"&&x.trim()&&x.length<=200))
  throw new Error("Invalid World overview scope");
 return withSqlClient(pool,async tx=>{
  const rows=await tx.query<{
   world_id:string;world_name:string;year:number;week:number;day:number;
   preparation_week:number|null;founding:FoundingOffice&{seed:string;roster:[string,string,string|null,string|null][]}|FoundingCompetition|null;phase:string;revision:string|number;next_lock_epoch:string;
   server_epoch:string;membership_status:"ACTIVE"|"INACTIVE"|null;
   promotion_id:string|null;promotion_name:string|null;tier:string|null;
   home_market_name:string|null;prestige_style:string|null;prestige_metrics:unknown;
   broadcast_package_style:string|null;regular_due:"TV"|"LIVE"|null;
   cash:string|number|null;debt:string|number|null;
   last_weekly_net:string|number|null;runway_weeks:number|null;
   financial_distress:string|null;
   planned_shows:number|null;unprepared_show:boolean|null;
   pending_backstage:boolean|null;backstage_unread_count:number|null;
   expiring_talent:boolean|null;
   pending_contract_offers:boolean|null;offer_results:unknown;date_decisions:unknown;
   backstage_requests:unknown;backstage_results:unknown;business_updates:unknown;
   contract_alerts:unknown;title_news:unknown;injury_news:unknown;
   medical_clearances:unknown;world_stories:unknown;
   kp_claim_available:boolean|null;unseen_legends:number|null;
   standing:unknown;upcoming_shows:HomeUpcomingShow[]|null;latest_shows:unknown;flagship_name:string|null;
   office:{development?:OfficeCareerProject;medical?:OfficeMedicalHold;programme?:OfficeProgramme;
    promise?:OfficePromise;sharedWeekReadiness?:SharedWeekReadiness[];sharedDarkRecovery?:true;forfeitDue?:true;roadTrip?:{name:string;place:string}|null;sharedSupershow?:UpcomingSharedSupershow;
    nextPpv?:{name:string;year:number;week:number};
    marketResults?:MarketResultNotice[];guidance?:GuidancePreferences}|null;
   cp:PromotionCompetitionCard|null;weekly_recap:WeeklyRecap|null;right_hand:RightHandRow|null;
  }>(`
   SELECT w.world_id,w.name AS world_name,w.year,w.week,w.day,
    w.phase,w.revision,w.preparation_week,
    CASE WHEN w.preparation_week IS NOT NULL THEN (
     SELECT jsonb_build_object('guests',(
       SELECT jsonb_agg(jsonb_strip_nulls((g.guest-'homeContractId'-'maximum'-'reason')||jsonb_build_object(
        'popularity',person.popularity,'inRingQuality',person.in_ring_quality)) ORDER BY g.position)
       FROM jsonb_array_elements(f.guests) WITH ORDINALITY g(guest,position)
       LEFT JOIN ppw_people person ON person.world_id=f.world_id AND person.person_id=g.guest->>'id'
      ),'guestId',f.guest_id,'bonus',f.recruitment_bonus,
      'weeklyCost',owned.weekly_fixed_overhead+coalesce((SELECT sum(weekly_guarantee) FROM ppw_contracts sc
       WHERE sc.world_id=f.world_id AND sc.promotion_id=f.promotion_id AND sc.status='SIGNED'
        AND 0 BETWEEN sc.start_week_index AND sc.expires_week_index AND sc.person_id IS DISTINCT FROM f.guest_id),0)
       +coalesce((SELECT sum(s.weekly_salary) FROM ppw_staff_employments s
        WHERE s.world_id=f.world_id AND s.promotion_id=f.promotion_id AND s.status='ACTIVE'
         AND 0 BETWEEN s.start_week_index AND s.expires_week_index),0),
      'pending',bids.count,'commercialPending',bids.kinds,
      'commercialSigned',ARRAY(SELECT DISTINCT deal.kind FROM ppw_commercial_deals deal
       WHERE deal.world_id=f.world_id AND deal.promotion_id=f.promotion_id AND deal.status='ACTIVE'
        AND 0 BETWEEN deal.start_week_index AND deal.end_week_index),
      'pendingStaff',(SELECT count(*) FROM ppw_sealed_staff_offers bid WHERE bid.world_id=f.world_id
       AND bid.promotion_id=f.promotion_id AND bid.player_id=f.player_id AND bid.status='PENDING'),
      'seed',w.seed::text,'roster',(SELECT coalesce(jsonb_agg(jsonb_build_array(p.person_id,p.booking_division,p.default_alignment,aligned.alignment)),'[]'::jsonb)
       FROM ppw_contracts c JOIN ppw_people p ON (p.world_id,p.person_id)=(c.world_id,c.person_id)
       LEFT JOIN ppw_promotion_wrestler_alignments aligned ON (aligned.world_id,aligned.promotion_id,aligned.person_id)=
        (c.world_id,c.promotion_id,c.person_id)
       WHERE c.world_id=f.world_id AND c.promotion_id=f.promotion_id AND c.status='SIGNED'
        AND 0 BETWEEN c.start_week_index AND c.expires_week_index AND c.person_id IS DISTINCT FROM f.guest_id))

     FROM ppw_founding_promotions f
     CROSS JOIN LATERAL (
      SELECT count(*) AS count,coalesce(array_agg(DISTINCT b.kind),'{}') AS kinds
      FROM ppw_sealed_commercial_offers b WHERE b.world_id=f.world_id AND b.promotion_id=f.promotion_id
       AND b.player_id=f.player_id AND b.status='PENDING'
     ) bids
     WHERE f.world_id=w.world_id AND f.player_id=$2
      AND f.promotion_id=owned.promotion_id AND f.tenure_id=owned.tenure_id
    ) WHEN w.year=1 AND w.week<=11 THEN (
     SELECT CASE WHEN guest.contract_id IS NOT NULL OR (w.week=1 AND f.opening_report IS NOT NULL)
      THEN jsonb_build_object(
       'guest',CASE WHEN guest.contract_id IS NOT NULL THEN jsonb_strip_nulls(jsonb_build_object(
        'personId',f.guest_id,'name',person.name,
        'remaining',guest.remaining_dates,'expired',guest.status<>'SIGNED',
        'expiresWeekIndex',guest.expires_week_index,
        'lastUsedWeekIndex',(SELECT max(r.resolved_week_index) FROM ppw_show_resolutions r
         WHERE r.world_id=f.world_id AND r.promotion_id=f.promotion_id
          AND r.appearance_person_ids ? f.guest_id),
         'titles',(SELECT jsonb_agg(jsonb_build_object(
           'championshipId',c.championship_id,'name',c.name,
           'startWeekIndex',r.start_week_index,'defenses',r.defenses,
           'scheduledThisWeek',EXISTS(SELECT 1 FROM ppw_booking_drafts d
            JOIN ppw_card_slots slot ON (slot.world_id,slot.draft_id)=(d.world_id,d.draft_id)
            WHERE d.world_id=c.world_id AND d.promotion_id=c.promotion_id
             AND d.year=w.year AND d.week=w.week AND d.status IN ('DRAFT','SUBMITTED')
             AND ((slot.kind='MATCH' AND slot.payload->>'championshipId'=c.championship_id)
              OR (slot.kind='SEGMENT' AND slot.payload->>'vacatedChampionshipId'=c.championship_id)))
          ) ORDER BY c.championship_id)
          FROM ppw_championships c
          JOIN ppw_championship_reigns r ON (r.world_id,r.promotion_id,r.championship_id,r.reign_id)=
           (c.world_id,c.promotion_id,c.championship_id,c.current_reign_id)
          WHERE c.world_id=f.world_id AND c.promotion_id=f.promotion_id
           AND c.status='ACTIVE' AND r.status='ACTIVE'
           AND f.guest_id=ANY(${reignPeopleSql("r")})))) END,
       'opening',CASE WHEN w.week=1 THEN f.opening_report||jsonb_build_object('headlines',(
        SELECT coalesce(jsonb_agg(headline),'[]'::jsonb) FROM (
         SELECT headline FROM jsonb_array_elements(w.opening_news) headline
         WHERE headline->>'desk'='OFFICIAL' AND headline->>'promotionId'<>f.promotion_id LIMIT 5
        ) public_headlines
       )) END) END
     FROM ppw_founding_promotions f
     LEFT JOIN ppw_contracts guest ON (guest.world_id,guest.promotion_id,guest.person_id)=
      (f.world_id,f.promotion_id,f.guest_id)
      AND guest.contract_id='favour:'||f.promotion_id||':'||f.guest_id
     LEFT JOIN ppw_people person ON (person.world_id,person.person_id)=(f.world_id,f.guest_id)
     WHERE (f.world_id,f.promotion_id,f.tenure_id,f.player_id)=
      (w.world_id,owned.promotion_id,owned.tenure_id,$2)
    ) END AS founding,
    -- Only a World on the daily lock appends "/" and, while booking waits to open, that time.
    -- The Home read has a fixed byte budget, so other Worlds send nothing more.
    floor(extract(epoch FROM w.next_lock_at))::text||CASE WHEN w.daily_lock THEN
     '/'||coalesce(ceil(extract(epoch FROM w.booking_opens_at))::text,'') ELSE '' END AS next_lock_epoch,
    extract(epoch FROM clock_timestamp())::text AS server_epoch,
    m.status AS membership_status,
    owned.promotion_id,owned.name AS promotion_name,owned.tier,owned.home_market_name,owned.regular_due,
     showcase.style AS prestige_style,achievement.prestige_metrics,
     (SELECT style FROM ppw_kp_broadcast_packages WHERE player_id=$2)
      AS broadcast_package_style,
    owned.cash,owned.debt,owned.last_weekly_net,
    owned.runway_weeks,owned.financial_distress,
    notices.planned_shows,notices.unprepared_show,
    notices.pending_backstage,notices.backstage_unread_count,
    notices.expiring_talent,notices.pending_contract_offers,
    notices.offer_results,notices.date_decisions,
    notices.backstage_requests,notices.backstage_results,
    notices.business_updates,notices.contract_alerts,notices.title_news,
    notices.injury_news,notices.medical_clearances,
    public_news.world_stories,kp.kp_claim_available,legends.unseen_legends,
    dashboard.standing,dashboard.upcoming_shows,dashboard.latest_shows,dashboard.flagship_name,recap.recap AS weekly_recap,
    (SELECT jsonb_object_agg(key,value) FROM jsonb_each(
     coalesce(to_jsonb(office),'{}'::jsonb)||jsonb_build_object(
      'sharedSupershow',CASE WHEN owned.promotion_id IS NOT NULL THEN ${upcomingSharedSupershowSql("w.world_id","owned.promotion_id","$2","w.year","w.week")} END,
      -- MPR11.9 PPV build-up: the owner's next planned PPV within four weeks.
      'nextPpv',CASE WHEN owned.promotion_id IS NOT NULL THEN (
       SELECT jsonb_build_object('name',coalesce(nullif(btrim(e.value->>'name'),''),s.name,
         pp.name||' Premium'),'year',pl.year,'week',(e.value->>'week')::integer)
       FROM ppw_annual_premium_plans pl
       CROSS JOIN LATERAL jsonb_array_elements(pl.events) e
       JOIN ppw_promotions pp ON pp.world_id=pl.world_id AND pp.promotion_id=pl.promotion_id
       -- A World without stored series uses the built-in default PPV series.
       LEFT JOIN ppw_show_series s ON s.world_id=pl.world_id AND s.promotion_id=pl.promotion_id
        AND s.series_id=e.value->>'seriesId'
       WHERE pl.world_id=w.world_id AND pl.promotion_id=owned.promotion_id
        AND coalesce(s.active AND s.event_type='MAJOR',true)
        AND pl.year IN (w.year,w.year+1)
        AND (pl.year-1)*52+(e.value->>'week')::integer-((w.year-1)*52+w.week) BETWEEN 0 AND 4
       ORDER BY pl.year,(e.value->>'week')::integer LIMIT 1) END,
      'sharedWeekReadiness',CASE WHEN m.status='ACTIVE' AND owned.promotion_id IS NOT NULL THEN (
       SELECT jsonb_agg(to_jsonb(recovery_row)) FROM (
        ${sharedWeekReadinessSql("w.world_id","w.year","w.week","$2","w.phase='RESOLVING'")}
       ) recovery_row HAVING count(*) BETWEEN 2 AND 5
      ) END,
      'forfeitDue',CASE WHEN m.status='ACTIVE' AND owned.promotion_id IS NOT NULL AND ${forfeitDueSql("w","owned.promotion_id")} THEN true END,
      'roadTrip',CASE WHEN m.status='ACTIVE' THEN (SELECT jsonb_build_object('name',traveller.name,'place',k.name)
       FROM ppw_road_trips t JOIN ppw_people traveller USING(world_id,person_id) JOIN ppw_markets k USING(world_id,market_id)
       WHERE (t.world_id,t.promotion_id,t.week_index)=(w.world_id,owned.promotion_id,(w.year-1)*52+w.week-1)) END,
      'sharedDarkRecovery',CASE WHEN owned.promotion_id IS NOT NULL AND w.phase='RESOLVING' AND
       ${beforeWeekClearanceSql("w.world_id","w.year","w.week")} THEN true END,
      'guidance',CASE WHEN owned.promotion_id IS NOT NULL THEN (
       SELECT ${guidancePreferencesSql("player","m")} FROM ppw_players player WHERE player.player_id=$2
      ) END,
      'marketResults',CASE WHEN owned.promotion_id IS NOT NULL THEN (
       SELECT jsonb_agg(to_jsonb(result)) FROM (
        SELECT bids.id,bids.name,bids.category,bids.status
        FROM (
         SELECT 'staff-bid:'||b.offer_id AS id,b.staff_name AS name,'STAFF' AS category,b.status
         FROM ppw_sealed_staff_offers b
         WHERE b.world_id=w.world_id AND b.promotion_id=owned.promotion_id AND b.player_id=$2
          AND b.week_index BETWEEN (w.year-1)*52+w.week-4 AND (w.year-1)*52+w.week-2
          AND b.status<>'PENDING'
         UNION ALL
         SELECT 'commercial-bid:'||b.offer_id,b.offer_code,'COMMERCIAL',b.status
         FROM ppw_sealed_commercial_offers b
         WHERE b.world_id=w.world_id AND b.promotion_id=owned.promotion_id AND b.player_id=$2
          AND b.week_index BETWEEN (w.year-1)*52+w.week-4 AND (w.year-1)*52+w.week-2
          AND b.status<>'PENDING'
        ) bids WHERE NOT EXISTS(SELECT FROM ppw_player_attention_dismissals seen
         WHERE seen.world_id=w.world_id AND seen.promotion_id=owned.promotion_id
          AND seen.player_id=$2 AND seen.attention_id=bids.id)
        ORDER BY bids.category,bids.name,bids.id LIMIT 12
       ) result
      ) END
     )
    ) WHERE value<>'null'::jsonb) AS office,
    to_jsonb(right_hand) AS right_hand,
    ${promotionCompetitionProjectionSql("w.world_id","owned.promotion_id")}
     AS cp
   FROM ppw_worlds w
   LEFT JOIN ppw_memberships m
    ON m.world_id=w.world_id AND m.player_id=$2
   LEFT JOIN LATERAL (
    SELECT c.tenure_id,p.weekly_fixed_overhead,p.promotion_id,p.name,p.tier,p.cash,p.debt,
     p.last_weekly_net,p.runway_weeks,p.financial_distress,
     market.name AS home_market_name,
     CASE WHEN w.preparation_week IS NOT NULL OR ${humanCalendarOffWeekSql("w.year","w.week")} THEN NULL
      WHEN EXISTS (SELECT FROM ppw_commercial_deals deal
       WHERE deal.world_id=p.world_id AND deal.promotion_id=p.promotion_id AND deal.status='ACTIVE'
        AND deal.kind='BROADCAST' AND deal.airing_day IS NOT NULL
        AND (w.year-1)*52+w.week-1 BETWEEN deal.start_week_index AND deal.end_week_index)
      THEN 'TV' ELSE 'LIVE' END AS regular_due
    FROM ppw_promotion_controls c JOIN ppw_promotions p
     ON p.world_id=c.world_id AND p.promotion_id=c.promotion_id
    LEFT JOIN ppw_markets market ON market.world_id=p.world_id
     AND market.market_id=p.home_market_id
    WHERE c.world_id=w.world_id AND c.player_id=$2 AND c.active
     AND m.status='ACTIVE' AND p.lifecycle='ACTIVE'
    ORDER BY p.promotion_id LIMIT 1
   ) owned ON TRUE
   LEFT JOIN ppw_kp_badge_styles showcase ON showcase.player_id=$2
    AND owned.promotion_id IS NOT NULL
   LEFT JOIN LATERAL (
    SELECT jsonb_strip_nulls(to_jsonb(counters)) AS prestige_metrics
    FROM (${promoterAchievementCountersSql("w.world_id","owned.promotion_id","","$2")}) counters
   ) achievement ON owned.promotion_id IS NOT NULL
   LEFT JOIN LATERAL (
    SELECT
     (SELECT count(*)::integer FROM ppw_booking_drafts d
       WHERE d.world_id=w.world_id AND d.promotion_id=owned.promotion_id
        AND d.year=w.year AND d.week=w.week
        AND d.booking_class='REGULAR') AS planned_shows,
     EXISTS (SELECT 1 FROM ppw_booking_drafts d
       WHERE d.world_id=w.world_id AND d.promotion_id=owned.promotion_id
        AND d.year=w.year AND d.week=w.week AND d.status='DRAFT'
        AND d.lock_ready_fingerprint IS NULL LIMIT 1) AS unprepared_show,
     EXISTS (SELECT 1 FROM ppw_backstage_requests b
       WHERE b.world_id=w.world_id AND b.promotion_id=owned.promotion_id
        AND b.status='PENDING' LIMIT 1) AS pending_backstage,

     /* One overview query; each unread source is genuine and private. */
     least(99,
      (SELECT count(*)::integer FROM (
        /* The SMS inbox displays only the latest thread for a current
         * wrestler. Old unread requests cannot inflate the Home badge. */
        SELECT DISTINCT ON (r.person_id)
         r.read_week_index,greatest(r.created_week_index,r.settled_week_index) AS last_activity_week_index,
         coalesce(a.archived_through_week_index,-1) AS archived_through_week_index
        FROM ppw_backstage_requests r
        JOIN ppw_people person ON person.world_id=r.world_id
         AND person.person_id=r.person_id
        LEFT JOIN ppw_backstage_thread_archives a
         ON a.world_id=r.world_id AND a.promotion_id=r.promotion_id
         AND a.person_id=r.person_id AND a.player_id=$2
        WHERE r.world_id=w.world_id AND r.promotion_id=owned.promotion_id
         AND (NOT r.handover_private OR r.status='PROMISED')
         AND person.status IN ('ACTIVE','INJURED')
         AND EXISTS (
          SELECT 1 FROM ppw_contracts active
          WHERE active.world_id=r.world_id
           AND active.promotion_id=r.promotion_id
           AND active.person_id=r.person_id
           AND active.status='SIGNED'
           AND active.start_week_index<=(w.year-1)*52+w.week-1
           AND active.expires_week_index>=(w.year-1)*52+w.week-1)
        ORDER BY r.person_id,r.created_week_index DESC,r.request_id DESC
       ) latest
       WHERE latest.read_week_index IS NULL
        AND latest.last_activity_week_index>latest.archived_through_week_index)
      +(SELECT count(*)::integer FROM (
        SELECT n.story_key FROM ppw_world_news_items n
        WHERE n.world_id=w.world_id AND n.promotion_id=owned.promotion_id
         AND n.desk='OFFICIAL' AND n.certainty='CONFIRMED'
         AND n.source_kind='EVENT' AND n.story_key LIKE 'broadcast:network:%'
         AND ${weekDateRangeSql("n","greatest(0,(w.year-1)*52+w.week-13)","(w.year-1)*52+w.week-1")}
        ORDER BY n.year DESC,n.week DESC,n.story_key DESC LIMIT 8
       ) n WHERE NOT EXISTS(
        SELECT 1 FROM ppw_player_attention_dismissals r
        WHERE r.world_id=w.world_id AND r.promotion_id=owned.promotion_id
         AND r.player_id=$2
         AND r.attention_id='backstage-world:'||md5('network:'||n.story_key)))
      /* Only completed regular television with a certified hardcore match
       * earns a private network concern. Match the exact two-source inbox
       * window and reuse the existing read receipt; never inspect drafts alone. */
      +(SELECT count(*)::integer FROM (
        SELECT d.deal_id,done.show_id
        FROM ppw_commercial_deals d
        JOIN ppw_completed_shows done ON done.world_id=d.world_id
         AND done.promotion_id=d.promotion_id
        JOIN ppw_booking_drafts draft ON draft.world_id=done.world_id
         AND draft.draft_id=done.show_id AND draft.promotion_id=done.promotion_id
         AND draft.status='SUBMITTED' AND draft.booking_class='REGULAR'
        JOIN ppw_show_economics economics ON economics.world_id=done.world_id
         AND economics.show_id=done.show_id
         AND economics.promotion_id=done.promotion_id
         AND economics.audience_format='TV'
        WHERE d.world_id=w.world_id AND d.promotion_id=owned.promotion_id
         AND d.kind='BROADCAST' AND d.status='ACTIVE'
         AND d.offer_code IN ('BROADCAST_STABLE','BROADCAST_TV',
          'BROADCAST_ARCHIVE','BROADCAST_GLOBAL')
         AND d.start_week_index<=(w.year-1)*52+w.week-1
         AND d.end_week_index>=(w.year-1)*52+w.week-1
         AND ${weekDateRangeSql("done","greatest(d.start_week_index,(w.year-1)*52+w.week-13)",
          "least(d.end_week_index,(w.year-1)*52+w.week-1)")}
         AND EXISTS(
          SELECT 1 FROM ppw_completed_show_matches finished
          JOIN ppw_card_slots slot ON slot.world_id=finished.world_id
           AND slot.draft_id=finished.show_id AND slot.slot_id=finished.match_id
           AND slot.kind='MATCH' AND slot.payload->>'stipulation'='HARDCORE'
          WHERE finished.world_id=done.world_id AND finished.show_id=done.show_id)
        ORDER BY done.year DESC,done.week DESC,done.show_id DESC LIMIT 2
       ) concern WHERE NOT EXISTS(
        SELECT 1 FROM ppw_player_attention_dismissals receipt
        WHERE receipt.world_id=w.world_id
         AND receipt.promotion_id=owned.promotion_id
         AND receipt.player_id=$2
         AND receipt.attention_id='backstage-world:'||md5(
          'network-content:'||concern.deal_id||':'||concern.show_id)))
      /* Certified replies become unread network follow-ups after settlement.
       * Same private acknowledgement table and one existing overview query;
       * no materialised notification row or extra home round-trip. */
      +(SELECT count(*)::integer FROM (
        SELECT r.mail_id,r.status FROM ppw_backstage_network_replies r
        WHERE r.world_id=w.world_id
         AND r.promotion_id=owned.promotion_id AND r.player_id=$2
         AND r.status IN ('KEPT','BROKEN','EXCUSED')
         AND r.settled_week_index
          BETWEEN greatest(0,(w.year-1)*52+w.week-13)
           AND (w.year-1)*52+w.week-1
        ORDER BY r.settled_week_index DESC,r.mail_id DESC LIMIT 2
       ) outcome WHERE NOT EXISTS(
        SELECT 1 FROM ppw_player_attention_dismissals receipt
        WHERE receipt.world_id=w.world_id
         AND receipt.promotion_id=owned.promotion_id
         AND receipt.player_id=$2
         AND receipt.attention_id='backstage-world:'||md5(
          'network-followup:'||outcome.mail_id||':'||outcome.status)))
      /* A settled personnel commitment sends one private staff follow-up;
       * count the same two-message window as the iPhone inbox query. */
      +(SELECT count(*)::integer FROM (
        SELECT r.mail_id,r.status FROM ppw_backstage_staff_replies r
        WHERE r.world_id=w.world_id AND r.promotion_id=owned.promotion_id
         AND r.player_id=$2 AND r.status IN ('KEPT','BROKEN','EXCUSED')
         AND r.settled_week_index
          BETWEEN greatest(0,(w.year-1)*52+w.week-13)
           AND (w.year-1)*52+w.week-1
        ORDER BY r.settled_week_index DESC,r.mail_id DESC LIMIT 2
       ) followup WHERE NOT EXISTS (
        SELECT 1 FROM ppw_player_attention_dismissals receipt
        WHERE receipt.world_id=w.world_id
         AND receipt.promotion_id=owned.promotion_id
         AND receipt.player_id=$2
         AND receipt.attention_id='backstage-world:'||md5(
          'staff-followup:'||followup.mail_id||':'||followup.status)))
      +(SELECT count(*)::integer FROM ppw_staff_employments e
       JOIN LATERAL (${staffPressureSql("e","((w.year-1)*52+w.week-1)","$2")}) pressure ON true
       CROSS JOIN LATERAL (SELECT 'backstage-world:'||md5(${staffPressureEvidenceSql("e","pressure")}) AS id) source
       WHERE e.world_id=w.world_id AND e.promotion_id=owned.promotion_id
        AND e.status='ACTIVE' AND e.role IN ('TALENT_MANAGER','MEDICAL')
        AND (w.year-1)*52+w.week-1 BETWEEN e.start_week_index AND e.expires_week_index
        AND NOT EXISTS(SELECT 1 FROM ppw_player_attention_dismissals receipt
         WHERE receipt.world_id=e.world_id AND receipt.promotion_id=e.promotion_id
          AND receipt.player_id=$2 AND receipt.attention_id=source.id)
        AND NOT EXISTS(SELECT 1 FROM ppw_backstage_staff_replies reply
         WHERE reply.world_id=e.world_id AND reply.promotion_id=e.promotion_id AND reply.player_id=$2
          AND reply.mail_id=source.id AND reply.status='ACKNOWLEDGED'))
      +(SELECT count(*)::integer FROM ppw_staff_employments e
       JOIN LATERAL (${creativeAdviceSourcesSql("e.world_id","e.promotion_id","((w.year-1)*52+w.week-1)")}) advice ON true
       CROSS JOIN LATERAL (SELECT 'backstage-world:'||md5(${creativeAdviceEvidenceSql("e","advice")}) AS id) source
       WHERE e.world_id=w.world_id AND e.promotion_id=owned.promotion_id AND e.role='CREATIVE' AND e.status='ACTIVE'
        AND (w.year-1)*52+w.week-1 BETWEEN e.start_week_index AND e.expires_week_index
        AND NOT EXISTS(SELECT 1 FROM ppw_player_attention_dismissals receipt
         WHERE receipt.world_id=e.world_id AND receipt.promotion_id=e.promotion_id AND receipt.player_id=$2
          AND receipt.attention_id=source.id)
        AND NOT EXISTS(SELECT 1 FROM ppw_backstage_staff_replies reply
         WHERE reply.world_id=e.world_id AND reply.promotion_id=e.promotion_id AND reply.player_id=$2
          AND reply.mail_id=source.id AND reply.status='ACKNOWLEDGED'))
      +(SELECT count(*)::integer FROM ppw_staff_employments e
       JOIN LATERAL(SELECT p.person_id FROM ppw_people p
        WHERE p.world_id=e.world_id AND p.status='ACTIVE'
         AND NOT EXISTS(SELECT 1 FROM ppw_contracts c
          WHERE c.world_id=p.world_id AND c.person_id=p.person_id
           AND c.status='SIGNED'
           AND c.start_week_index<=(w.year-1)*52+w.week-1
           AND c.expires_week_index>=(w.year-1)*52+w.week-1)
        ORDER BY p.popularity DESC,p.person_id LIMIT 1) candidate ON true
       WHERE e.world_id=w.world_id AND e.promotion_id=owned.promotion_id
        AND e.status='ACTIVE' AND e.role='SCOUT'
        AND NOT EXISTS(SELECT 1 FROM ppw_player_attention_dismissals r
          WHERE r.world_id=e.world_id AND r.promotion_id=e.promotion_id
           AND r.player_id=$2 AND r.attention_id='backstage-world:'||md5(
            'scout:'||e.employment_id||':'||candidate.person_id||':'||
            floor(((w.year-1)*52+w.week-1)/8)::integer)))
      /* Recent certified company TV brings a genuinely available free agent
       * to our door. This is one candidate, never a per-person inbox scan or
       * a synthetic contract. It matches the Backstage projection's ID. */
      +(SELECT count(*)::integer FROM (
        SELECT p.person_id FROM ppw_people p
        WHERE p.world_id=w.world_id AND p.status='ACTIVE'
         AND p.popularity BETWEEN 25 AND 70
         AND EXISTS(
          SELECT 1 FROM ppw_completed_shows completed
          JOIN ppw_world_news_weeks news ON news.world_id=completed.world_id
           AND news.year=completed.year AND news.week=completed.week
          WHERE completed.world_id=w.world_id AND completed.promotion_id=owned.promotion_id
           AND ${weekDateRangeSql("completed","(floor(((w.year-1)*52+w.week-1)/8)*8)::integer","(w.year-1)*52+w.week-1")})
         AND NOT EXISTS(
          SELECT 1 FROM ppw_contracts c
          WHERE c.world_id=p.world_id AND c.person_id=p.person_id
           AND c.status='SIGNED'
           AND c.start_week_index<=(w.year-1)*52+w.week-1
           AND c.expires_week_index>=(w.year-1)*52+w.week-1)
        ORDER BY p.popularity DESC,p.person_id LIMIT 1
       ) prospect WHERE NOT EXISTS(
         SELECT 1 FROM ppw_player_attention_dismissals receipt
         WHERE receipt.world_id=w.world_id
          AND receipt.player_id=$2
          AND receipt.promotion_id=owned.promotion_id
          AND receipt.attention_id='backstage-world:'||md5(
           'free-agent:'||prospect.person_id||':'||
           floor(((w.year-1)*52+w.week-1)/8)::integer)))
      /* Canonical wrestler replies: new unread response only after a real,
       * resolved contract offer following the manager's invitation. */
      +(SELECT count(*)::integer FROM (
        SELECT reply.mail_id,bid.offer_id,bid.status
        FROM ppw_backstage_free_agent_replies reply
        JOIN LATERAL (
         SELECT o.offer_id,o.status,o.submitted_week_index
         FROM ppw_contract_offers o
         WHERE o.world_id=reply.world_id
          AND o.promotion_id=reply.promotion_id
          AND o.person_id=reply.person_id
          AND o.source_contract_id IS NULL
          AND o.submitted_week_index>=reply.responded_week_index
          AND o.status IN ('ACCEPTED','REJECTED')
         ORDER BY o.submitted_week_index DESC,o.offer_id DESC LIMIT 1
        ) bid ON true
        WHERE reply.world_id=w.world_id
         AND reply.promotion_id=owned.promotion_id AND reply.player_id=$2
         AND reply.decision='INVITE'
         AND greatest(reply.responded_week_index+1,bid.submitted_week_index+1)
          BETWEEN greatest(0,(w.year-1)*52+w.week-13)
           AND (w.year-1)*52+w.week-1
        ORDER BY bid.submitted_week_index DESC,bid.offer_id DESC LIMIT 2
       ) response WHERE NOT EXISTS(
        SELECT 1 FROM ppw_player_attention_dismissals receipt
        WHERE receipt.world_id=w.world_id
         AND receipt.player_id=$2 AND receipt.promotion_id=owned.promotion_id
         AND receipt.attention_id='backstage-world:'||md5(
          'free-agent-result:'||response.mail_id||':'||response.offer_id||':'||response.status)))
      /* One genuine Medical/Creative conflict. Same capped ranked source as
       * Backstage read, no additional Home query or payroll-wide materialisation. */
      +(SELECT count(*)::integer FROM (
        SELECT issue.medical_id,issue.creative_id,issue.programme_id,
         issue.person_id,o.now
        FROM LATERAL (SELECT (w.year-1)*52+w.week-1 AS now) o
        JOIN LATERAL (${STAFF_DISAGREEMENT_LATERAL_SQL.replace("med.promotion_id=$2","med.promotion_id=owned.promotion_id")}) issue ON true
       ) dispute WHERE NOT EXISTS (
        SELECT 1 FROM ppw_player_attention_dismissals receipt
        WHERE receipt.world_id=w.world_id
         AND receipt.promotion_id=owned.promotion_id
         AND receipt.player_id=$2
         AND receipt.attention_id='backstage-world:'||md5(
          'staff-dispute:'||dispute.medical_id||':'||dispute.creative_id||':'||
          dispute.programme_id||':'||dispute.person_id||':'||
          floor(dispute.now/4)::integer)))
      /* Keep original unread state for answered but still pending Medical
       * /Creative disputes. Inbox retains the same deterministic ID. */
      +(SELECT count(*)::integer FROM (
        SELECT r.medical_employment_id,r.creative_employment_id,
         r.programme_id,r.person_id,r.responded_week_index
        FROM ppw_backstage_staff_disagreements r
        WHERE r.world_id=w.world_id AND r.promotion_id=owned.promotion_id
         AND r.player_id=$2 AND r.status IN ('PENDING','ACKNOWLEDGED')
         AND r.responded_week_index BETWEEN
          greatest(0,(w.year-1)*52+w.week-13) AND (w.year-1)*52+w.week-1
        ORDER BY r.responded_week_index DESC,r.mail_id DESC LIMIT 2
       ) answered WHERE NOT EXISTS(
        SELECT 1 FROM ppw_player_attention_dismissals receipt
        WHERE receipt.world_id=w.world_id
         AND receipt.promotion_id=owned.promotion_id AND receipt.player_id=$2
         AND receipt.attention_id='backstage-world:'||md5(
          'staff-dispute:'||answered.medical_employment_id||':'||
          answered.creative_employment_id||':'||
          answered.programme_id||':'||answered.person_id||':'||
          floor(answered.responded_week_index/4)::integer)))
      /* An answered staff dilemma receives a new message only after the
       * genuine fatigue/programme outcome is settled in the World rollover. */
      +(SELECT count(*)::integer FROM (
        SELECT r.mail_id,r.status
        FROM ppw_backstage_staff_disagreements r
        WHERE r.world_id=w.world_id AND r.promotion_id=owned.promotion_id
         AND r.player_id=$2 AND r.status IN ('KEPT','BROKEN','EXCUSED')
         AND r.settled_week_index
          BETWEEN greatest(0,(w.year-1)*52+w.week-13)
           AND (w.year-1)*52+w.week-1
        ORDER BY r.settled_week_index DESC,r.mail_id DESC LIMIT 2
       ) response WHERE NOT EXISTS (
        SELECT 1 FROM ppw_player_attention_dismissals receipt
        WHERE receipt.world_id=w.world_id
         AND receipt.promotion_id=owned.promotion_id AND receipt.player_id=$2
         AND receipt.attention_id='backstage-world:'||md5(
          'staff-dispute-followup:'||response.mail_id||':'||response.status)))
      /* The second genuinely hired Medical/Creative employee also sends an
       * owner-only follow-up after a verified commitment resolves. Mirror
       * exactly the two-row World Mail source and its private read receipt. */
      +(SELECT count(*)::integer FROM (
        SELECT r.mail_id,r.status
        FROM ppw_backstage_staff_disagreements r
        WHERE r.world_id=w.world_id AND r.promotion_id=owned.promotion_id
         AND r.player_id=$2
         AND r.decision IN ('PRIORITISE_HEALTH','REFRESH_PROGRAMME')
         AND r.status IN ('KEPT','BROKEN','EXCUSED')
         AND r.settled_week_index BETWEEN
          greatest(0,(w.year-1)*52+w.week-13) AND (w.year-1)*52+w.week-1
        ORDER BY r.settled_week_index DESC,r.mail_id DESC LIMIT 2
       ) response WHERE NOT EXISTS (
        SELECT 1 FROM ppw_player_attention_dismissals receipt
        WHERE receipt.world_id=w.world_id AND receipt.promotion_id=owned.promotion_id
         AND receipt.player_id=$2
         AND receipt.attention_id='backstage-world:'||md5(
          'staff-dispute-counterpoint:'||response.mail_id||':'||response.status)))
      /* The named wrestler may comment after an actual Medical/Creative
       * commitment is settled. Exact same 2-row bounded source as the
       * owner-only World inbox, no new Home query or write. */
      +(SELECT count(*)::integer FROM (
        SELECT r.mail_id,r.status
        FROM ppw_backstage_staff_disagreements r
        JOIN ppw_people person ON person.world_id=r.world_id
         AND person.person_id=r.person_id
        WHERE r.world_id=w.world_id AND r.promotion_id=owned.promotion_id
         AND r.player_id=$2
         AND r.decision IN ('PRIORITISE_HEALTH','REFRESH_PROGRAMME')
         AND r.status IN ('KEPT','BROKEN')
         AND r.settled_week_index BETWEEN
          greatest(0,(w.year-1)*52+w.week-13) AND (w.year-1)*52+w.week-1
        ORDER BY r.settled_week_index DESC,r.mail_id DESC LIMIT 2
       ) review WHERE NOT EXISTS (
        SELECT 1 FROM ppw_player_attention_dismissals receipt
        WHERE receipt.world_id=w.world_id AND receipt.promotion_id=owned.promotion_id
         AND receipt.player_id=$2
         AND receipt.attention_id='backstage-world:'||md5(
          'staff-wrestler-review:'||review.mail_id||':'||review.status)))
      /* The counterpart's message requires a real MEDIATE decision on a
       * verified working-strain request. Same ranked source as Backstage. */
      +(SELECT count(*)::integer FROM (
        SELECT partner.request_id FROM
         LATERAL (SELECT (w.year-1)*52+w.week-1 AS now) o
         JOIN LATERAL (${PARTNER_MEDIATION_CANDIDATES_SQL.replace("r.promotion_id=$2","r.promotion_id=owned.promotion_id")}) partner ON true
       ) conversation WHERE NOT EXISTS(
         SELECT 1 FROM ppw_player_attention_dismissals read
         WHERE read.world_id=w.world_id
          AND read.promotion_id=owned.promotion_id AND read.player_id=$2
          AND read.attention_id='backstage-world:'||md5(
           'partner-mediation:'||conversation.request_id)))
      /* A poor certified tag match can prompt one private partnership setback.
       * The ranked two-request source, <50 execution threshold and stable
       * first-match receipt are the same as in the one-read World inbox. */
      +(SELECT count(*)::integer FROM (
        SELECT r.request_id,bad.show_id,bad.match_id FROM (
         SELECT request.request_id,request.person_id,request.related_person_id,
          request.responded_week_index,request.follow_through_week_index
         FROM ppw_backstage_requests request
         WHERE request.world_id=w.world_id AND request.promotion_id=owned.promotion_id
          AND NOT request.handover_private AND request.kind='PARTNERSHIP' AND request.decision='MEDIATE'
          AND request.status='ANSWERED' AND request.related_person_id IS NOT NULL
          AND request.responded_week_index BETWEEN
           greatest(0,(w.year-1)*52+w.week-13) AND (w.year-1)*52+w.week-1
         ORDER BY request.responded_week_index DESC,request.request_id DESC LIMIT 2
        ) r JOIN LATERAL (
         SELECT pair.week_index,pair.show_id,pair.match_id
         FROM ppw_tag_working_pair_appearances pair
         JOIN ppw_completed_show_matches actual ON actual.world_id=pair.world_id
          AND actual.show_id=pair.show_id AND actual.match_id=pair.match_id
         JOIN ppw_completed_shows completed ON completed.world_id=pair.world_id
          AND completed.show_id=pair.show_id
          AND completed.promotion_id=owned.promotion_id
         WHERE pair.world_id=w.world_id
          AND pair.person_a_id=least(r.person_id,r.related_person_id)
          AND pair.person_b_id=greatest(r.person_id,r.related_person_id)
          AND pair.week_index>r.responded_week_index
          AND pair.week_index<=(w.year-1)*52+w.week-1
          AND pair.execution_quality<50
          AND (r.follow_through_week_index IS NULL
           OR pair.week_index<r.follow_through_week_index)
         ORDER BY pair.week_index,pair.show_id,pair.match_id LIMIT 1
        ) bad ON true
       ) setback WHERE NOT EXISTS(
        SELECT 1 FROM ppw_player_attention_dismissals read
        WHERE read.world_id=w.world_id
         AND read.promotion_id=owned.promotion_id AND read.player_id=$2
         AND read.attention_id='backstage-world:'||md5(
          'partner-mediation-setback:'||setback.request_id||':'||
          setback.show_id||':'||setback.match_id)))
      /* A partner's good-news response has to follow the original
       * certified 68+-execution tag evidence, not manager invitation. */
      +(SELECT count(*)::integer FROM (
        SELECT request.request_id,request.follow_through_week_index
        FROM ppw_backstage_requests request
        WHERE request.world_id=w.world_id
         AND request.promotion_id=owned.promotion_id
         AND NOT request.handover_private AND request.kind='PARTNERSHIP' AND request.decision='MEDIATE'
         AND request.follow_through_kind='MEDIATION_MATCH_COMPLETED'
         AND request.follow_through_week_index BETWEEN
          greatest(0,(w.year-1)*52+w.week-13) AND (w.year-1)*52+w.week-1
        ORDER BY request.follow_through_week_index DESC,
         request.request_id DESC LIMIT 2
       ) repaired WHERE NOT EXISTS(
         SELECT 1 FROM ppw_player_attention_dismissals read
         WHERE read.world_id=w.world_id
          AND read.promotion_id=owned.promotion_id AND read.player_id=$2
          AND read.attention_id='backstage-world:'||md5(
           'partner-mediation-result:'||repaired.request_id||':'||
           repaired.follow_through_week_index)))
     )::integer AS backstage_unread_count,
     (SELECT coalesce(jsonb_agg(jsonb_build_object(
       'personId',request.person_id,'name',request.name,'kind',request.kind)
       ORDER BY request.created_week_index DESC,request.request_id DESC),'[]'::jsonb)
      FROM (SELECT b.person_id,p.name,b.kind,b.created_week_index,b.request_id
       FROM ppw_backstage_requests b JOIN ppw_people p
        ON p.world_id=b.world_id AND p.person_id=b.person_id
       WHERE b.world_id=w.world_id AND b.promotion_id=owned.promotion_id
        AND b.status='PENDING' AND (p.status='ACTIVE'
         OR (p.status='INJURED' AND b.kind='MEDICAL_SUPPORT'))
       ORDER BY b.created_week_index DESC,b.request_id DESC LIMIT 3) request
     ) AS backstage_requests,
     EXISTS (SELECT 1 FROM ppw_contracts c
       WHERE c.world_id=w.world_id AND c.promotion_id=owned.promotion_id
        AND c.status='SIGNED'
        AND c.start_week_index<=(w.year-1)*52+w.week-1
        AND c.expires_week_index BETWEEN (w.year-1)*52+w.week-1
         AND (w.year-1)*52+w.week+2
        AND NOT EXISTS (${agreedNextTermSql("c")})
        AND NOT EXISTS (${expiryInstructionSql("c")})
        LIMIT 1) AS expiring_talent,
     EXISTS (SELECT 1 FROM ppw_contract_offers o
       WHERE o.world_id=w.world_id AND o.promotion_id=owned.promotion_id
        AND o.status='PENDING' LIMIT 1) OR EXISTS (
       SELECT 1 FROM ppw_delegated_contract_renewals task
       WHERE task.world_id=w.world_id AND task.promotion_id=owned.promotion_id AND task.owner_player_id=$2
        AND task.status='QUEUED') AS pending_contract_offers,
     (SELECT coalesce(jsonb_agg(jsonb_build_object(
       'id',recent.id,'personId',recent.person_id,
       'name',person.name,'status',recent.status,'renewal',recent.renewal,
       'startWeekIndex',recent.start_week_index,'counteroffer',recent.counteroffer)
       ORDER BY recent.notice_week DESC,recent.id DESC),'[]'::jsonb)
      FROM (
       SELECT result.* FROM (
        SELECT 'offer-result:'||o.offer_id AS id,o.person_id,o.status,
         o.submitted_week_index AS notice_week,o.source_contract_id IS NOT NULL AS renewal,
         CASE WHEN o.source_contract_id IS NOT NULL THEN (o.terms->>'startWeekIndex')::integer END AS start_week_index,
         o.counter_terms IS NOT NULL AS counteroffer
        FROM ppw_contract_offers o
        WHERE o.world_id=w.world_id AND o.promotion_id=owned.promotion_id
         AND NOT o.handover_private AND o.status IN ('ACCEPTED','REJECTED')
         AND o.submitted_week_index BETWEEN greatest(0,(w.year-1)*52+w.week-4) AND (w.year-1)*52+w.week-1
        UNION ALL
        SELECT 'renewal-result:'||r.proposal_id,r.person_id,
         CASE WHEN r.status='ACTIVATED' THEN 'ACCEPTED' ELSE r.status END,
         coalesce(r.resolved_week_index,r.created_week_index),true,
         CASE WHEN r.status='ACTIVATED' THEN c.start_week_index ELSE c.expires_week_index+1 END,false
        FROM ppw_contract_renewal_proposals r JOIN ppw_contracts c USING(world_id,contract_id)
        WHERE r.world_id=w.world_id AND r.promotion_id=owned.promotion_id
         AND r.status IN ('ACCEPTED','ACTIVATED','REJECTED')
         AND r.proposal_id NOT LIKE 'accepted:%'
         AND coalesce(r.resolved_week_index,r.created_week_index) BETWEEN greatest(0,(w.year-1)*52+w.week-4) AND (w.year-1)*52+w.week-1
       ) result
       WHERE NOT EXISTS (SELECT 1 FROM ppw_player_attention_dismissals dismissal
        WHERE dismissal.world_id=w.world_id AND dismissal.player_id=$2 AND dismissal.promotion_id=owned.promotion_id
         AND dismissal.attention_id=result.id)
       ORDER BY result.notice_week DESC,result.id DESC LIMIT 5
      ) recent JOIN ppw_people person ON person.world_id=w.world_id AND person.person_id=recent.person_id
     ) AS offer_results,
     (SELECT coalesce(jsonb_agg(jsonb_build_object(
       'id','contract-dates:'||recent.event_id::text,
       'contractId',recent.payload->>'contractId',
       'personId',recent.payload->>'personId','name',person.name,
       'status',recent.payload->>'status',
       'additionalDates',(recent.payload->>'additionalDates')::integer,
       'additionalPayment',(recent.payload->>'additionalPayment')::bigint,
       'year',recent.year,'week',recent.week)
       ORDER BY recent.event_id DESC),'[]'::jsonb)
      FROM (SELECT e.event_id,e.year,e.week,e.payload FROM ppw_ledger_events e
       WHERE e.world_id=w.world_id AND e.event_type='CONTRACT_EXTRA_DATES_DECIDED'
        AND e.payload->>'promotionId'=owned.promotion_id
        AND ${weekDateRangeSql("e","greatest(0,(w.year-1)*52+w.week-1-11)","(w.year-1)*52+w.week-1")}
        AND NOT EXISTS(SELECT 1 FROM ppw_player_attention_dismissals d
         WHERE d.world_id=e.world_id AND d.player_id=$2
          AND d.promotion_id=owned.promotion_id
          AND d.attention_id='contract-dates:'||e.event_id::text)
       ORDER BY e.event_id DESC LIMIT 6) recent
      JOIN ppw_people person ON person.world_id=w.world_id
       AND person.person_id=recent.payload->>'personId'
     ) AS date_decisions,
     (SELECT coalesce(jsonb_agg(jsonb_build_object(
       'id','backstage-result:'||recent.event_id::text,
       'personId',recent.person_id,'name',recent.name,'status',recent.status)
       ORDER BY recent.event_id DESC),'[]'::jsonb)
      FROM (
       SELECT e.event_id,e.payload->>'personId' AS person_id,
        person.name,
        CASE WHEN e.event_type='BACKSTAGE_PROMISE_FULFILLED'
         THEN 'FULFILLED' ELSE 'BROKEN' END AS status
       FROM ppw_ledger_events e
       JOIN ppw_backstage_requests request ON request.world_id=e.world_id
        AND request.request_id=e.payload->>'conversationId'
        AND request.promotion_id=owned.promotion_id
       JOIN ppw_people person ON person.world_id=e.world_id
        AND person.person_id=request.person_id
       WHERE e.world_id=w.world_id
        AND e.event_type IN ('BACKSTAGE_PROMISE_FULFILLED','BACKSTAGE_PROMISE_BROKEN')
        AND e.payload->>'promotionId'=owned.promotion_id
        AND e.payload->>'personId'=request.person_id
        AND request.status=CASE
         WHEN e.event_type='BACKSTAGE_PROMISE_FULFILLED'
         THEN 'FULFILLED' ELSE 'BROKEN' END
        AND ${weekDateRangeSql("e","greatest(0,(w.year-1)*52+w.week-1-3)","(w.year-1)*52+w.week-1")}
        AND NOT EXISTS (SELECT 1 FROM ppw_player_attention_dismissals dismissal
         WHERE dismissal.world_id=e.world_id AND dismissal.player_id=$2
          AND dismissal.promotion_id=owned.promotion_id
          AND dismissal.attention_id='backstage-result:'||e.event_id::text)
       ORDER BY e.event_id DESC LIMIT 5
      ) recent
     ) AS backstage_results,
     (SELECT coalesce(jsonb_agg(jsonb_build_object(
       'id','business-update:'||recent.event_id::text,
       'kind',CASE WHEN recent.event_type='PROMOTION_STANDING_UPDATED'
        THEN 'ANNUAL_REVIEW'
        WHEN recent.event_type='COMMERCIAL_DEAL_EXPIRED'
        THEN 'COMMERCIAL_EXPIRED' ELSE 'FINANCIAL_HEALTH' END,
       'year',recent.year,'week',recent.week,
       'prestigeDelta',recent.prestige_delta,'before',recent.previous_status,
       'after',recent.next_status,
       'dealKind',recent.deal_kind,'endedOfferCode',recent.ended_offer_code,
       'replacementOfferCode',recent.replacement_offer_code) ORDER BY recent.event_id DESC),'[]'::jsonb)
      FROM (
       SELECT e.event_id,e.year,e.week,e.event_type,
        CASE WHEN e.event_type='PROMOTION_STANDING_UPDATED'
         THEN (e.payload->>'prestigeDelta')::double precision
         ELSE NULL END AS prestige_delta,
        CASE WHEN e.event_type='FINANCIAL_DISTRESS_CHANGED'
         THEN e.payload->>'from' ELSE NULL END AS previous_status,
        CASE WHEN e.event_type='FINANCIAL_DISTRESS_CHANGED'
         THEN e.payload->>'to' ELSE NULL END AS next_status,
        CASE WHEN e.event_type='COMMERCIAL_DEAL_EXPIRED'
         THEN e.payload->>'kind' ELSE NULL END AS deal_kind,
        CASE WHEN e.event_type='COMMERCIAL_DEAL_EXPIRED'
         THEN coalesce(e.payload->>'offerCode',
          (SELECT d.offer_code FROM ppw_commercial_deals d
           WHERE d.world_id=e.world_id AND d.promotion_id=owned.promotion_id
            AND d.kind=e.payload->>'kind'
            AND d.end_week_index=(e.year-1)*52+e.week-1
           ORDER BY d.deal_id DESC LIMIT 1))
         ELSE NULL END AS ended_offer_code,
        CASE WHEN e.event_type='COMMERCIAL_DEAL_EXPIRED'
         THEN (SELECT d.offer_code FROM ppw_commercial_deals d
          WHERE d.world_id=e.world_id AND d.promotion_id=owned.promotion_id
           AND d.kind=e.payload->>'kind' AND d.status='ACTIVE'
           AND d.start_week_index<=(w.year-1)*52+w.week-1
           AND d.end_week_index>=(w.year-1)*52+w.week-1
          ORDER BY d.end_week_index DESC LIMIT 1)
         ELSE NULL END AS replacement_offer_code
       FROM ppw_ledger_events e
       WHERE e.world_id=w.world_id
        AND e.event_type IN ('PROMOTION_STANDING_UPDATED','FINANCIAL_DISTRESS_CHANGED',
         'COMMERCIAL_DEAL_EXPIRED')
        AND e.payload->>'promotionId'=owned.promotion_id
        AND e.year BETWEEN greatest(1,w.year-1) AND w.year
        AND ${weekDateRangeSql("e","greatest(0,(w.year-1)*52+w.week-1-11)","(w.year-1)*52+w.week-1")}
        AND ((e.event_type='FINANCIAL_DISTRESS_CHANGED'
          AND e.payload->>'from' IN ('HEALTHY','WATCH','DISTRESSED','CRISIS')
          AND e.payload->>'to' IN ('HEALTHY','WATCH','DISTRESSED','CRISIS')
          AND e.payload->>'from'<>e.payload->>'to')
         OR e.event_type='COMMERCIAL_DEAL_EXPIRED'
         OR (e.event_type='PROMOTION_STANDING_UPDATED'
          AND jsonb_typeof(e.payload->'prestigeDelta')='number'
          AND jsonb_typeof(e.payload->'prestige')='number'))
        AND NOT EXISTS (SELECT 1 FROM ppw_player_attention_dismissals dismissal
         WHERE dismissal.world_id=e.world_id AND dismissal.player_id=$2
          AND dismissal.promotion_id=owned.promotion_id
          AND dismissal.attention_id='business-update:'||e.event_id::text)
       ORDER BY e.year DESC,e.week DESC,e.event_id DESC LIMIT 6
      ) recent
     ) AS business_updates,
     (SELECT coalesce(jsonb_agg(jsonb_build_object(
      'contractId',relevant.contract_id,'personId',relevant.person_id,
      'name',relevant.name,'kind',relevant.kind,
      'weeksRemaining',relevant.weeks_remaining,'waiting',relevant.waiting,'nextTermStart',relevant.next_term_start)
      || CASE WHEN relevant.response_week IS NULL THEN '{}'::jsonb
       ELSE jsonb_build_object('responseWeek',relevant.response_week) END
      ORDER BY relevant.priority,relevant.weeks_remaining,relevant.contract_id),
      '[]'::jsonb)
      FROM (
       SELECT c.contract_id,c.person_id,person.name,
        CASE WHEN response.reply_week IS NOT NULL THEN 'OUTSIDE_APPROACH'
         WHEN c.family='LIMITED_NON_EXCLUSIVE' AND c.remaining_dates=0
         THEN 'DATES_EXHAUSTED' ELSE 'EXPIRING' END AS kind,
        c.expires_week_index-((w.year-1)*52+w.week-1)+1 AS weeks_remaining,
        replacement.start_week_index AS next_term_start,response.reply_week AS response_week,
        CASE WHEN (NOT (c.family='LIMITED_NON_EXCLUSIVE' AND c.remaining_dates=0) AND (EXISTS(SELECT 1 FROM ppw_contract_offers offer
          WHERE offer.world_id=c.world_id AND offer.promotion_id=c.promotion_id
           AND offer.person_id=c.person_id AND offer.status='PENDING')
         OR EXISTS(SELECT 1 FROM ppw_contract_renewal_proposals renew
          WHERE renew.world_id=c.world_id AND renew.promotion_id=c.promotion_id
           AND renew.contract_id=c.contract_id AND renew.status='PENDING')))
         OR EXISTS(SELECT 1 FROM ppw_contract_date_requests dates
          WHERE dates.world_id=c.world_id AND dates.promotion_id=c.promotion_id
           AND dates.contract_id=c.contract_id AND dates.status='PENDING')
         OR (NOT (c.family='LIMITED_NON_EXCLUSIVE' AND c.remaining_dates=0) AND EXISTS (
          SELECT 1 FROM ppw_delegated_contract_renewals task WHERE task.world_id=c.world_id
           AND task.contract_id=c.contract_id AND task.owner_player_id=$2 AND task.status='QUEUED'))
        THEN true ELSE false END AS waiting,
        CASE WHEN response.reply_week IS NOT NULL THEN -1
         WHEN c.family='LIMITED_NON_EXCLUSIVE' AND c.remaining_dates=0 THEN 0 ELSE 1 END AS priority
       FROM ppw_contracts c JOIN ppw_people person
        ON person.world_id=c.world_id AND person.person_id=c.person_id
       LEFT JOIN LATERAL (${agreedNextTermSql("c")}) replacement ON true
       LEFT JOIN LATERAL (
        SELECT offer.final_week_index AS reply_week FROM ppw_contract_offers offer
        WHERE c.family='EXCLUSIVE' AND offer.world_id=c.world_id
         AND offer.response_contract_id=c.contract_id AND offer.promotion_id<>c.promotion_id
         AND offer.status='PENDING' AND offer.final_week_index=(w.year-1)*52+w.week-1
        LIMIT 1
       ) response ON true
       WHERE c.world_id=w.world_id AND c.promotion_id=owned.promotion_id
        AND c.status='SIGNED' AND (person.status='ACTIVE' OR
         (person.status='INJURED' AND response.reply_week IS NOT NULL))
        AND c.start_week_index<=((w.year-1)*52+w.week-1)
        AND c.expires_week_index>=((w.year-1)*52+w.week-1)
        AND (response.reply_week IS NOT NULL OR (c.family='LIMITED_NON_EXCLUSIVE' AND c.remaining_dates=0 AND
          (replacement.start_week_index IS NULL OR replacement.start_week_index>(w.year-1)*52+w.week-1))
         OR (c.expires_week_index<=((w.year-1)*52+w.week+2)
          AND replacement.start_week_index IS NULL))
       ORDER BY priority,c.expires_week_index,c.contract_id LIMIT 5
      ) relevant
     ) AS contract_alerts,
     (SELECT coalesce(jsonb_agg(jsonb_build_object(
       'id','title-reign:'||recent.reign_id,
       'championshipId',recent.championship_id,'titleName',recent.title_name,
       'winnerName',recent.winner_name,'holderType',recent.holder_type,
       'personId',recent.person_id,'year',recent.year,'week',recent.week)
       ORDER BY recent.year DESC,recent.week DESC,recent.reign_id DESC),'[]'::jsonb)
      FROM (
       SELECT reign.reign_id,contest.championship_id,title.name AS title_name,
        coalesce(person.name,team.name) AS winner_name,
        reign.holder_type,reign.person_id,show.year,show.week
       FROM ppw_championship_contests contest
       JOIN ppw_completed_shows show ON show.world_id=contest.world_id
        AND show.show_id=contest.show_id
        AND show.promotion_id=contest.promotion_id
       JOIN ppw_championships title ON title.world_id=contest.world_id
        AND title.promotion_id=contest.promotion_id
        AND title.championship_id=contest.championship_id
       JOIN ppw_championship_reigns reign ON reign.world_id=contest.world_id
        AND reign.promotion_id=contest.promotion_id
        AND reign.championship_id=contest.championship_id
        AND reign.reign_id=contest.show_id||':'||contest.slot_id||
         CASE title.division WHEN 'TAG' THEN ':tag-reign' ELSE ':new-reign' END
       LEFT JOIN ppw_people person ON person.world_id=reign.world_id
        AND person.person_id=reign.person_id
       LEFT JOIN ppw_tag_teams team ON team.world_id=reign.world_id
        AND team.team_id=reign.team_id
       WHERE contest.world_id=w.world_id
        AND contest.promotion_id=owned.promotion_id
        AND contest.title_changed
        AND coalesce(person.name,team.name) IS NOT NULL
        AND length(reign.reign_id)<=200
        AND ${weekDateRangeSql("show","greatest(0,(w.year-1)*52+w.week-1-11)","(w.year-1)*52+w.week-1")}
        AND NOT EXISTS(SELECT 1 FROM ppw_player_attention_dismissals dismissal
          WHERE dismissal.world_id=contest.world_id
           AND dismissal.player_id=$2 AND dismissal.promotion_id=owned.promotion_id
           AND dismissal.attention_id='title-reign:'||reign.reign_id)
       ORDER BY show.year DESC,show.week DESC,reign.reign_id DESC LIMIT 5
      ) recent
     ) AS title_news,
     (SELECT coalesce(jsonb_agg(jsonb_build_object(
      'id',inc.id,'personId',inc.person_id,'name',inc.name,
      'severity',inc.injury_severity,'originalWeeksOut',inc.injury_weeks_out,
      'year',inc.year,'week',inc.week)
      ORDER BY inc.year DESC,inc.week DESC,inc.id DESC),'[]'::jsonb)
      FROM (
       SELECT 'injury-report:'||
         md5(jsonb_build_array(done.show_id,e.match_id,e.person_id)::text) AS id,
        e.person_id,person.name,e.injury_severity,e.injury_weeks_out,
        done.year,done.week
       FROM ppw_completed_shows done
       JOIN LATERAL (
        SELECT s.match_id,s.person_id,s.injury_severity,s.injury_weeks_out
        FROM ppw_individual_field_career_effects s
        WHERE s.world_id=done.world_id AND s.show_id=done.show_id
         AND s.injury_severity IS NOT NULL
        UNION ALL
        SELECT t.match_id,t.person_id,t.injury_severity,t.injury_weeks_out
        FROM ppw_tag_match_career_effects t
        WHERE t.world_id=done.world_id AND t.show_id=done.show_id
         AND t.injury_severity IS NOT NULL
         UNION
         SELECT f.match_id,inj.person_id,inj.injury_severity,inj.injury_weeks_out
         FROM ppw_completed_match_report_facts f
         CROSS JOIN LATERAL jsonb_to_recordset(f.injuries_json)
          AS inj(person_id text,injury_severity text,injury_weeks_out integer)
         WHERE f.world_id=done.world_id AND f.show_id=done.show_id
          AND inj.injury_severity IS NOT NULL
       ) e ON TRUE
       JOIN ppw_people person ON person.world_id=done.world_id
        AND person.person_id=e.person_id AND person.status<>'RETIRED'
       WHERE done.world_id=w.world_id
        AND done.year BETWEEN greatest(1,w.year-1) AND w.year
        AND ${weekDateRangeSql("done","greatest(0,(w.year-1)*52+w.week-1-7)","(w.year-1)*52+w.week-1")}
        AND EXISTS (SELECT 1 FROM ppw_contracts contract
         WHERE contract.world_id=done.world_id
          AND contract.person_id=e.person_id
          AND contract.promotion_id=owned.promotion_id
          AND contract.status='SIGNED'
          AND contract.start_week_index<=(w.year-1)*52+w.week-1
          AND contract.expires_week_index>=(w.year-1)*52+w.week-1)
        AND NOT EXISTS (SELECT 1 FROM ppw_player_attention_dismissals d
         WHERE d.world_id=done.world_id AND d.player_id=$2
          AND d.promotion_id=owned.promotion_id
          AND d.attention_id='injury-report:'||
            md5(jsonb_build_array(done.show_id,e.match_id,e.person_id)::text))
       ORDER BY done.year DESC,done.week DESC,done.show_id DESC,e.match_id DESC
       LIMIT 5
      ) inc
     ) AS injury_news,
     (SELECT coalesce(jsonb_agg(jsonb_build_object(
      'id',notice.id,'personId',notice.person_id,'name',notice.name,
      'severity',notice.severity,'year',notice.year,'week',notice.week)
      ORDER BY notice.event_id DESC,notice.person_id),'[]'::jsonb)
      FROM (
       SELECT e.event_id,'medical-clearance:'||e.event_id::text||':'||
        md5(p."personId") AS id,
        p."personId" AS person_id,p.severity,person.name,e.year,e.week
       FROM ppw_ledger_events e
       CROSS JOIN LATERAL jsonb_to_recordset(CASE WHEN e.event_type='WRESTLER_CLEARED_TO_RETURN' AND jsonb_typeof(e.payload->'people')='array' THEN e.payload->'people' ELSE '[]'::jsonb END)
        AS p("personId" text,severity text,"weeksOut" integer)
       JOIN ppw_people person ON person.world_id=e.world_id
        AND person.person_id=p."personId" AND person.status='ACTIVE'
       WHERE e.world_id=w.world_id AND e.event_type='WRESTLER_CLEARED_TO_RETURN'
        AND p.severity IN ('MINOR','MODERATE','MAJOR','SEVERE')
        AND ${weekDateRangeSql("e","greatest(0,(w.year-1)*52+w.week-1-7)","(w.year-1)*52+w.week-1")}
        AND EXISTS(SELECT 1 FROM ppw_contracts contract
         WHERE contract.world_id=e.world_id AND contract.person_id=p."personId"
          AND contract.promotion_id=owned.promotion_id AND contract.status='SIGNED'
          AND contract.start_week_index<=(w.year-1)*52+w.week-1
          AND contract.expires_week_index>=(w.year-1)*52+w.week-1)
        AND NOT EXISTS(SELECT 1 FROM ppw_player_attention_dismissals d
         WHERE d.world_id=e.world_id AND d.player_id=$2
          AND d.promotion_id=owned.promotion_id
          AND d.attention_id='medical-clearance:'||e.event_id::text||':'||
           md5(p."personId"))
       ORDER BY e.event_id DESC,p."personId" LIMIT 5
      ) notice
     ) AS medical_clearances
   ) notices ON owned.promotion_id IS NOT NULL
   LEFT JOIN LATERAL (
    SELECT coalesce(jsonb_agg(jsonb_build_object(
     'eventId',headline.event_id,'kind',headline.event_type,
     'year',headline.year,'week',headline.week,
     'personId',headline.person_id,'personName',headline.person_name,
     'promotionName',headline.promotion_name,'toTier',headline.to_tier)
     ORDER BY headline.year DESC,headline.week DESC,headline.event_id DESC),
     '[]'::jsonb) AS world_stories
    FROM (
     SELECT e.event_id::text,e.year,e.week,e.event_type,
      e.payload->>'personId' AS person_id,
      coalesce(person.name,e.payload->>'name') AS person_name,
      p.name AS promotion_name,e.payload->>'toTier' AS to_tier
     FROM ppw_ledger_events e
     LEFT JOIN ppw_people person ON person.world_id=e.world_id
      AND person.person_id=e.payload->>'personId'
     LEFT JOIN ppw_promotions p ON p.world_id=e.world_id
      AND p.promotion_id=e.payload->>'promotionId'
     WHERE e.world_id=w.world_id
      AND ${weekDateRangeSql("e","greatest(0,(w.year-1)*52+w.week-1-12)","(w.year-1)*52+w.week-1")}
      AND e.event_type IN ('WRESTLER_RETIRED','WRESTLER_DEBUTED','CAREER_BREAKTHROUGH',
       'CAREER_STAGE_CHANGED','PROMOTION_TIER_CHANGED',
       'PROMOTION_RESTRUCTURED','PROMOTION_ENTERED_DORMANCY',
       'PROMOTION_RECOVERED_FROM_DISTRESS')
      AND e.payload->>'significance' IN ('NOTABLE','MAJOR')
     ORDER BY e.year DESC,e.week DESC,e.event_id DESC LIMIT 3
    ) headline
   ) public_news ON owned.promotion_id IS NOT NULL
   LEFT JOIN LATERAL (
    SELECT EXISTS (
     SELECT 1 FROM (${kpUnclaimedWeeksSql("w.world_id","owned.promotion_id","$2")}) waiting_week
     WHERE NOT EXISTS (
      SELECT 1 FROM ppw_kp_week_grants g
      WHERE g.player_id=$2 AND g.credited_on=timezone('utc',now())::date
     )
    ) AS kp_claim_available
   ) kp ON owned.promotion_id IS NOT NULL
   LEFT JOIN LATERAL (
    SELECT count(*)::integer AS unseen_legends
    FROM ppw_world_legend_unlocks u
    WHERE u.world_id=w.world_id AND NOT EXISTS (
     SELECT 1 FROM ppw_legend_reveals_seen seen
     WHERE seen.world_id=u.world_id AND seen.legend_id=u.legend_id
      AND seen.player_id=$2
    )
   ) legends ON owned.promotion_id IS NOT NULL
   LEFT JOIN LATERAL (
    SELECT
     (SELECT jsonb_build_object('position',rank.position,'total',rank.total)
      FROM (
       SELECT promotion_id,
        row_number() OVER (ORDER BY media_reach DESC NULLS LAST,name,promotion_id)::integer AS position,
        count(*) OVER()::integer AS total
       FROM ppw_promotions WHERE world_id=w.world_id AND lifecycle='ACTIVE'
      ) rank WHERE rank.promotion_id=owned.promotion_id) AS standing,
     (SELECT coalesce(jsonb_agg(upcoming.card ORDER BY upcoming.year,upcoming.week,
       upcoming.show_day NULLS LAST,upcoming.draft_id),'[]'::jsonb)
      FROM (SELECT d.year,d.week,d.show_day,d.draft_id,jsonb_build_object(
       'showId',d.draft_id,'year',d.year,'week',d.week,'showDay',d.show_day,
       'showName',coalesce(d.show_name,CASE WHEN d.booking_class='PREMIUM'
        THEN 'Premium event' ELSE 'Weekly show' END),
       'bookingClass',d.booking_class,'ready',d.lock_ready_fingerprint IS NOT NULL,
       'status',d.status,'hasVenue',d.venue_id IS NOT NULL) ||
       CASE WHEN series_art.style IS NOT NULL THEN jsonb_build_object('posterStyle',series_art.style)
        ELSE '{}'::jsonb END ||
       CASE WHEN d.booking_class='PREMIUM' THEN '{"broadcastFormat":"PPV"}'::jsonb
        WHEN EXISTS (
         SELECT 1 FROM ppw_commercial_deals deal
         WHERE deal.world_id=d.world_id AND deal.promotion_id=d.promotion_id
          AND deal.kind='BROADCAST' AND deal.status='ACTIVE'
          AND (d.year-1)*52+d.week-1 BETWEEN deal.start_week_index AND deal.end_week_index
          AND deal.airing_day=d.show_day
        ) THEN '{"broadcastFormat":"TV"}'::jsonb ELSE '{}'::jsonb END AS card
       FROM ppw_booking_drafts d
       LEFT JOIN ppw_kp_series_posters series_art ON d.booking_class='PREMIUM'
        AND series_art.world_id=d.world_id AND series_art.promotion_id=d.promotion_id
        AND series_art.series_id=d.show_series_id AND series_art.player_id=$2
       WHERE d.world_id=w.world_id AND d.promotion_id=owned.promotion_id
        AND (d.year,d.week)>=(w.year,w.week) AND d.status IN ('DRAFT','SUBMITTED')
       ORDER BY d.year,d.week,d.show_day NULLS LAST,d.draft_id LIMIT 2
      ) upcoming) AS upcoming_shows,
     (SELECT series.name FROM ppw_show_series series
      WHERE series.world_id=w.world_id AND series.promotion_id=owned.promotion_id
       AND series.active AND series.role='FLAGSHIP' ORDER BY series.series_id LIMIT 1) AS flagship_name,
     (SELECT coalesce(jsonb_agg(recent.card ORDER BY recent.year DESC,recent.week DESC,
       recent.show_day DESC NULLS LAST,recent.show_id DESC),'[]'::jsonb)
      FROM (SELECT c.year,c.week,d.show_day,c.show_id,jsonb_build_object(
       'showId',c.show_id,'year',c.year,'week',c.week,
       'showName',coalesce(d.show_name,CASE WHEN d.booking_class='PREMIUM'
        THEN 'Premium event' ELSE 'Weekly show' END),
       'bookingClass',d.booking_class,'showDay',d.show_day,
       'crowdResponse',c.crowd_response::float8) ||
       CASE WHEN audience.audience_format IS NOT NULL
        THEN jsonb_build_object('broadcastFormat',audience.audience_format)
        ELSE '{}'::jsonb END AS card
       FROM ppw_completed_shows c JOIN ppw_booking_drafts d
        ON d.world_id=c.world_id AND d.draft_id=c.show_id AND d.promotion_id=c.promotion_id
       LEFT JOIN ppw_show_economics audience
        ON audience.world_id=c.world_id AND audience.show_id=c.show_id
        AND audience.promotion_id=c.promotion_id
       WHERE c.world_id=w.world_id AND c.promotion_id=owned.promotion_id
        AND ${publishedShowSql("c","w")}
       ORDER BY c.year DESC,c.week DESC,d.show_day DESC NULLS LAST,c.show_id DESC LIMIT 2
      ) recent) AS latest_shows
   ) dashboard ON owned.promotion_id IS NOT NULL
   LEFT JOIN LATERAL (${weeklyRecapSql}) recap ON owned.promotion_id IS NOT NULL
   LEFT JOIN LATERAL (${promoterOfficeSql}) office ON owned.promotion_id IS NOT NULL
   LEFT JOIN LATERAL (${currentRightHandSql("w","owned.promotion_id","$2")}) right_hand
    ON owned.promotion_id IS NOT NULL
   WHERE w.world_id=$1`,[worldId,playerId]);
  if(!rows.length)return null;
  const x=rows[0]!;
  const rawMetrics=x.prestige_metrics&&typeof x.prestige_metrics==="object"?
   x.prestige_metrics as Record<string,unknown>:{};
  const metrics={...EMPTY_PROMOTER_COUNTERS};
  for(const key of Object.keys(metrics) as AchievementMetric[]){
   const value=Number(rawMetrics[key]??0);
   metrics[key]=Number.isFinite(value)&&value>=0?value:0;
  }
  const achievementSummary=derivePromoterAchievements(metrics,(rawMetrics.rivalry??{}) as RivalryTrophyProgress);
  const recent=(Array.isArray(x.latest_shows)?x.latest_shows:[]).slice(0,2).filter(
   (s:unknown):s is HomeCompletedShow=>!!s&&typeof s==="object"&&
   typeof (s as HomeCompletedShow).showId==="string"&&
   typeof (s as HomeCompletedShow).year==="number"&&
   typeof (s as HomeCompletedShow).week==="number"&&
   typeof (s as HomeCompletedShow).showName==="string"&&
   typeof (s as HomeCompletedShow).crowdResponse==="number"&&
   ["REGULAR","PREMIUM"].includes((s as HomeCompletedShow).bookingClass));
  const upcoming=x.upcoming_shows??[];
  const next=upcoming[0]??null;
  const upcomingShows=next?upcoming.filter(s=>s.year===next.year&&s.week===next.week):[];
  const last=recent[0]??null;
  const latestShows=last?recent.filter(s=>s.year===last.year&&s.week===last.week)
   .sort((a,b)=>(a.showDay??7)-(b.showDay??7)||a.showId.localeCompare(b.showId)):[];
  return {
   ...(x.office?.sharedWeekReadiness?{sharedWeekReadiness:x.office.sharedWeekReadiness,
    ...(x.office.sharedDarkRecovery?{sharedDarkRecovery:true}:{})}:{}),
   ...(x.office?.forfeitDue?{forfeitDue:true as const}:{}),
   ...(x.office?.roadTrip?{roadTrip:x.office.roadTrip}:{}),
   ...(x.office?.guidance?{rightHandGuidance:x.office.guidance}:{}),
   world:{id:x.world_id,name:x.world_name,
    year:x.year,week:x.week,day:x.day,phase:x.phase,
    ...(x.preparation_week?{preparationWeek:x.preparation_week}:{}),
    revision:Number(x.revision),nextLockEpoch:Number(x.next_lock_epoch.split("/")[0]),
    serverEpoch:Number(x.server_epoch),
    ...(x.next_lock_epoch.includes("/")?{dailyLock:true as const}:{}),
    ...(x.next_lock_epoch.split("/")[1]?{bookingOpensEpoch:Number(x.next_lock_epoch.split("/")[1])}:{})},
   membership:x.membership_status??"NONE",
   promotion:x.promotion_id!==null?{
    id:x.promotion_id,name:x.promotion_name!,tier:x.tier!,
    competition:x.cp??null,
    broadcastPackageStyle:x.broadcast_package_style,
    promoterPrestige:{rank:achievementSummary.rank,
     earnedCount:achievementSummary.earnedCount,total:achievementSummary.total,
     prestigeScore:achievementSummary.prestigeScore,nextUp:achievementSummary.nextUp},
     milestoneFrame:x.prestige_style==="GOLD"||x.prestige_style==="PLATINUM"?x.prestige_style:null,
    standing:x.standing&&typeof x.standing==="object"&&"position" in x.standing&&
     "total" in x.standing&&typeof x.standing.position==="number"&&
     typeof x.standing.total==="number"?
     {position:x.standing.position,total:x.standing.total}:null,
    nextShow:next?{year:next.year,week:next.week,showName:next.showName,
     ready:next.ready,status:next.status}:null,
    upcomingShows,regularShowDue:x.regular_due?{format:x.regular_due}:null,
    sharedSupershow:x.office?.sharedSupershow??null,
    nextPpv:x.office?.nextPpv??null,
    latestShow:last?{year:last.year,week:last.week,showName:last.showName,
     crowdResponse:last.crowdResponse}:null,
    latestShows,...(x.weekly_recap?{weeklyRecap:x.weekly_recap}:{}),flagshipName:x.flagship_name??null,
    homeMarketName:x.home_market_name,
    cash:Number(x.cash),debt:Number(x.debt),
    lastWeeklyNet:x.last_weekly_net===null?null:Number(x.last_weekly_net),
    runwayWeeks:x.runway_weeks,financialDistress:x.financial_distress,
    ...(x.founding?"guests" in x.founding?{founding:(({seed,roster,...office})=>({...office,rosterBalance:rosterBalance(roster.map(
     ([personId,division,own,here])=>({division,alignment:effectiveWrestlerAlignment(seed,personId,own,here)})))}))(x.founding)}:{...(x.founding.guest?{foundingGuest:x.founding.guest}:{}),
     ...(x.founding.opening?{openingNight:x.founding.opening}:{})}:{}),
    ...(x.right_hand?{rightHand:(()=>{
     const brief=rightHandBrief(x.right_hand);
     const guest=x.founding&&!("guests" in x.founding)?x.founding.guest:undefined;
     const note=guest&&x.promotion_id?favourChampionAdvice({
      character:brief.character,promotionId:x.promotion_id,
      currentWeekIndex:(x.year-1)*52+x.week-1,guest,
     }):null;
     return note?{...brief,items:[note,...brief.items.filter(item=>item.id!==note.id)]}:brief;
    })()}:{}),
    attention:{
    ...(x.office?.marketResults?{marketResults:x.office.marketResults}:{}),kpClaimAvailable:x.kp_claim_available===true,
     unseenLegends:Number(x.unseen_legends??0),
     unpreparedShow:x.unprepared_show===true,
     pendingBackstage:x.pending_backstage===true,
     ...(x.office?.development?{development:x.office.development}:{}),
     ...(x.office?.medical?{medicalHold:x.office.medical}:{}),
     ...(x.office?.programme?{programme:x.office.programme}:{}),
     ...(x.office?.promise?{promise:x.office.promise}:{}),
     // The compact Home snapshot did not contain a Backstage count before
     // this feature. Omit zero rather than allocating an extra field on
     // every ordinary overview response or breaking existing consumers.
     ...(Number(x.backstage_unread_count??0)>0?{
      backstageUnreadCount:Math.min(99,Number(x.backstage_unread_count))}:{}),
     expiringTalent:x.expiring_talent===true,
     pendingContractOffers:x.pending_contract_offers===true,
     plannedShows:x.planned_shows??0,
     backstageRequests:Array.isArray(x.backstage_requests)?
      x.backstage_requests.filter((request):request is {
       personId:string;name:string;kind:string;
      }=>request!==null&&typeof request==="object"&&
       typeof request.personId==="string"&&typeof request.name==="string"&&
       typeof request.kind==="string"):[],
     offerResults:Array.isArray(x.offer_results)?
      x.offer_results.filter((news):news is {
       id:string;personId:string;name:string;status:"ACCEPTED"|"REJECTED";renewal?:boolean;startWeekIndex?:number|null;counteroffer?:boolean
      }=>news!==null&&typeof news==="object"&&
       typeof news.id==="string"&&typeof news.personId==="string"&&
       typeof news.name==="string"&&
       (news.status==="ACCEPTED"||news.status==="REJECTED")):[],
     dateDecisions:Array.isArray(x.date_decisions)?
      x.date_decisions.filter((item):item is {
       id:string;contractId:string;personId:string;name:string;
       status:"ACCEPTED"|"REJECTED";additionalDates:number;
       additionalPayment:number;year:number;week:number
      }=>item!==null&&typeof item==="object"&&
       typeof item.id==="string"&&/^contract-dates:[1-9][0-9]{0,18}$/.test(item.id)&&
       typeof item.contractId==="string"&&typeof item.personId==="string"&&
       typeof item.name==="string"&&
       (item.status==="ACCEPTED"||item.status==="REJECTED")&&
       Number.isSafeInteger(item.additionalDates)&&item.additionalDates>=1&&
       Number.isFinite(item.additionalPayment)&&item.additionalPayment>=0&&
       Number.isInteger(item.year)&&item.year>=1&&
       Number.isInteger(item.week)&&item.week>=1&&item.week<=52):[],
     backstageResults:Array.isArray(x.backstage_results)?
      x.backstage_results.filter((news):news is {
       id:string;personId:string;name:string;status:"FULFILLED"|"BROKEN"
      }=>news!==null&&typeof news==="object"&&
       typeof news.id==="string"&&typeof news.personId==="string"&&
       typeof news.name==="string"&&
       (news.status==="FULFILLED"||news.status==="BROKEN")):[],
     injuryNews:Array.isArray(x.injury_news)?
      x.injury_news.filter((item):item is {
       id:string;personId:string;name:string;
       severity:"MINOR"|"MODERATE"|"MAJOR"|"SEVERE";
       originalWeeksOut:number;year:number;week:number
      }=>item!==null&&typeof item==="object"&&
       typeof item.id==="string"&&/^injury-report:[0-9a-f]{32}$/.test(item.id)&&
       typeof item.personId==="string"&&typeof item.name==="string"&&
       (item.severity==="MINOR"||item.severity==="MODERATE"||
        item.severity==="MAJOR"||item.severity==="SEVERE")&&
       Number.isInteger(item.originalWeeksOut)&&item.originalWeeksOut>=1&&
       item.originalWeeksOut<=52&&Number.isInteger(item.year)&&
       Number.isInteger(item.week)&&item.week>=1&&item.week<=52):[],
     medicalClearances:Array.isArray(x.medical_clearances)?
      x.medical_clearances.filter((item):item is {
       id:string;personId:string;name:string;
       severity:"MINOR"|"MODERATE"|"MAJOR"|"SEVERE";year:number;week:number
      }=>item!==null&&typeof item==="object"&&
       typeof item.id==="string"&&
       /^medical-clearance:[1-9][0-9]{0,18}:[0-9a-f]{32}$/.test(item.id)&&
       typeof item.personId==="string"&&typeof item.name==="string"&&
       ["MINOR","MODERATE","MAJOR","SEVERE"].includes(item.severity)&&
       Number.isInteger(item.year)&&Number.isInteger(item.week)&&
       item.week>=1&&item.week<=52):[],
     titleNews:Array.isArray(x.title_news)?
      x.title_news.filter((item):item is {
       id:string;championshipId:string;titleName:string;
       winnerName:string;holderType:"PERSON"|"TEAM";personId:string|null;
       year:number;week:number
      }=>item!==null&&typeof item==="object"&&
       typeof item.id==="string"&&item.id.startsWith("title-reign:")&&
       item.id.length<=212&&
       typeof item.championshipId==="string"&&typeof item.titleName==="string"&&
       typeof item.winnerName==="string"&&
       (item.holderType==="PERSON"||item.holderType==="TEAM")&&
       (item.personId===null||typeof item.personId==="string")&&
       Number.isInteger(item.year)&&Number.isInteger(item.week)&&
       item.week>=1&&item.week<=52):[],
     contractAlerts:Array.isArray(x.contract_alerts)?
      x.contract_alerts.filter((alert):alert is {
       contractId:string;personId:string;name:string;
       kind:"DATES_EXHAUSTED"|"EXPIRING"|"OUTSIDE_APPROACH";weeksRemaining:number;waiting:boolean;nextTermStart?:number|null;responseWeek?:number
      }=>alert!==null&&typeof alert==="object"&&
       typeof alert.contractId==="string"&&typeof alert.personId==="string"&&
       typeof alert.name==="string"&&
       (alert.kind==="DATES_EXHAUSTED"||alert.kind==="EXPIRING"||
        (alert.kind==="OUTSIDE_APPROACH"&&Number.isInteger(alert.responseWeek)))&&
       Number.isInteger(alert.weeksRemaining)&&alert.weeksRemaining>=0&&
       typeof alert.waiting==="boolean"):[],
     worldStories:Array.isArray(x.world_stories)?
      x.world_stories.filter((item):item is {
       eventId:string;kind:string;year:number;week:number;
       personId:string|null;personName:string|null;
       promotionName:string|null;toTier:string|null
      }=>item!==null&&typeof item==="object"&&
       typeof item.eventId==="string"&&item.eventId.length<=20&&
       ["WRESTLER_RETIRED","WRESTLER_DEBUTED","CAREER_STAGE_CHANGED","CAREER_BREAKTHROUGH",
        "PROMOTION_TIER_CHANGED","PROMOTION_RESTRUCTURED",
        "PROMOTION_ENTERED_DORMANCY","PROMOTION_RECOVERED_FROM_DISTRESS"].includes(item.kind)&&
       Number.isInteger(item.year)&&Number.isInteger(item.week)&&
       item.week>=1&&item.week<=52&&
       (item.personId===null||typeof item.personId==="string")&&
       (item.personName===null||typeof item.personName==="string")&&
       (item.promotionName===null||typeof item.promotionName==="string")&&
       (item.toTier===null||typeof item.toTier==="string")):[],
     businessUpdates:Array.isArray(x.business_updates)?
      x.business_updates.filter((entry):entry is {
       id:string;kind:"ANNUAL_REVIEW"|"FINANCIAL_HEALTH"|"COMMERCIAL_EXPIRED";
       year:number;week:number;prestigeDelta:number|null;
       before:string|null;after:string|null;
       dealKind:string|null;endedOfferCode:string|null;replacementOfferCode:string|null
      }=>entry!==null&&typeof entry==="object"&&
       typeof entry.id==="string"&&/^business-update:[1-9][0-9]{0,18}$/.test(entry.id)&&
       (entry.kind==="ANNUAL_REVIEW"||entry.kind==="FINANCIAL_HEALTH"||
        entry.kind==="COMMERCIAL_EXPIRED")&&
       Number.isInteger(entry.year)&&Number.isInteger(entry.week)&&
       (entry.prestigeDelta===null||
        typeof entry.prestigeDelta==="number"&&Number.isFinite(entry.prestigeDelta))&&
       (entry.before===null||typeof entry.before==="string")&&
       (entry.after===null||typeof entry.after==="string")&&
       (entry.dealKind===null||typeof entry.dealKind==="string")&&
       (entry.endedOfferCode===null||typeof entry.endedOfferCode==="string")&&
       (entry.replacementOfferCode===null||typeof entry.replacementOfferCode==="string")):[]}
   }:null
  };
 });
}
