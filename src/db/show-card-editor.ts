import {foundingHomeActiveSql,otherExclusiveSql,foundingGuestOnCardSql,foundingGuestConflictSql,foundingDateUnavailableSql} from "./founding-guest-rights.js";
import {openStorySql} from "./story-commitments.js";
import type {StoryRecord} from "../domain/story-commitment.js";
import {isMaskedGimmick,isVeteranForCareerStakes} from "../domain/match-stakes.js";
import {rightHandColumn,rightHandView,type RightHandRow} from "./right-hand.js";
import {angleDuration,showProgramme} from "../domain/show-delivery.js";
import type {ShowTier} from "../domain/legacy-show-economics.js";
import {broadcastAgreementSql} from "./show-programme-sql.js";
import {championshipRuleError,type HeritageRule} from "../domain/championship-heritage-rule.js";
import {assertTitleOpportunities,titleOpportunityDefenders} from "./tournament-title-opportunity.js";
import {validateInterimContest} from "../domain/interim-championship.js";
import {activeInterimJoin,reignPeopleSql} from "./interim-championships.js";
import {incidentRestrictedSql} from "./backstage-incident-availability.js";
import {weekDateRangeSql} from "./week-date-sql.js";
import {recentPremiumCountSql} from "./premium-history-sql.js";
import {crowdFollowingSql} from "./crowd-following.js";
import type {MerchandisePerformer} from "../domain/merchandise.js";
import {afterBellMinutes} from "../domain/booking-psychology.js";
import {bookableTournamentFixturesSql,type BookableTournamentFixture} from "./tournament-fixtures-sql.js";
import {guestRightExistsSql,guestRightSql} from "./talent-sharing.js";
import {validatePublicCareerAnnouncement} from "./public-career-commitment.js";
/** Authenticated editor: bounded seven-week reads and atomic full-card saves.
 * No full World hydration; a single 100-slot / 100-contract batch per save.
 */
import type {SqlRows} from "./world-operations.js";
import type {TransactionPool} from "./transaction.js";
import {characterManagerCastSql,type BookableCharacterManager} from "./character-managers.js";
import {applyWorldCommand} from "./world-commands.js";
import {withSqlClient} from "./postgres.js";
import {readCardParticipants,appearancesFromSlots} from "../domain/card-participants.js";
import {uniqueShowAppearances} from "../domain/appearance-policy.js";
import {normalizeBookableMatch} from "../domain/bookable-match.js";
import {reserveBookedTournamentBouts}
 from "./tournament-booking.js";
import {readBookedInterference} from "../simulation/legacy/match-interference.js";
import {readCanonicalMatchLayout} from "../domain/match-sides.js";
import {inferProgrammeMatchLinks,validateProgrammeAngleLinks,
 validateNonRivalMatchLinks,mergeProgrammeMatchLinks}
 from "../domain/programme-match-links.js";
import {buildBookedSegmentPayload} from "../domain/segment-booking.js";
import type {SegmentKind,SegmentOutcome,VideoPurpose} from "../simulation/legacy/show-segments.js";
import type {SegmentCreativeBeat} from "../domain/segment-creative-beats.js";
import {specialMomentBySku,type SpecialMomentSku} from "../domain/special-moments.js";
import type {AngleScene} from "../domain/angle-scene.js";
import {validatePostMatchLinks} from "../domain/post-match-links.js";
import {contractAvailability} from "../domain/contract-availability.js";
import {originalPersonaBaseline} from "../domain/portable-persona.js";
import {effectiveWrestlerAlignment} from "../domain/original-alignment.js";
import {creativeReviewsInTransaction} from "./match-creative-consent.js";
import {staffAlumnusSql,worldStaffWithAlumni} from "../domain/alumni-staff-catalog.js";
import type {EventFinanceContext} from "../domain/event-financial-preview.js";
import {localShowPressureSql} from "./local-show-history-sql.js";
export interface CardEditorIdentity{
 worldId:string;playerId:string;promotionId:string;showId:string;
}
export interface EditedMatchSlot{slotId:string;payload:unknown;programmeId?:string|null}
export interface EditedSegmentSlot{slotId:string;payload:unknown;
 programmeId?:string|null}
export interface SaveCardEditorInput extends CardEditorIdentity{
 requestId:string;expectedRevision:number;
 matches:readonly EditedMatchSlot[];
 /** Omitted preserves existing segments for old match-only clients. [] removes all. */
 segments?:readonly EditedSegmentSlot[];
 runningOrder:readonly string[];
}
const validId=(v:unknown):v is string=>
 typeof v==="string"&&v.trim().length>0&&v.length<=200;
export type WorkingPairSnapshot={
 personId:string;professionalTrust:number;familiarity:number;
 lastChangeType:"IMPROVEMENT"|"STRAIN"|null;
};
/** Projection from existing World-wide relationships, without a new
 * mobile RPC or SQL round trip. Person search is capped at six facts;
 * named team/trio selection is scoped to exact group members.
 */
function workingPairsSql(person:"p"|"person",peers?:string){
 const limit=peers?2:6;
 return [
  "COALESCE((SELECT jsonb_agg(jsonb_build_object(",
  "'personId',pair.other_id,'professionalTrust',pair.professional_trust,",
  "'familiarity',pair.familiarity,'lastChangeType',pair.last_change_type)",
  "ORDER BY pair.familiarity DESC,pair.other_id)",
  "FROM (SELECT link.other_id,link.professional_trust,link.familiarity,link.last_change_type",
  "FROM (SELECT person_b_id AS other_id,professional_trust,familiarity,last_change_type",
  "FROM ppw_wrestler_relationships WHERE world_id="+person+".world_id",
  "AND person_a_id="+person+".person_id UNION ALL",
  "SELECT person_a_id AS other_id,professional_trust,familiarity,last_change_type",
  "FROM ppw_wrestler_relationships WHERE world_id="+person+".world_id",
  "AND person_b_id="+person+".person_id) link",
  ...(peers?["WHERE link.other_id=ANY("+peers+")"]:[]),
  "ORDER BY link.familiarity DESC,link.other_id LIMIT "+limit+") pair),",
  "'[]'::jsonb)"
 ].join(" ");
}
type ShowRow={year:number;week:number;status:string;revision:string|number;seed:string|number;
 show_day:number|null;venue_id:string|null;lock_ready_fingerprint:string|null;
 poster_style?:string|null;custom_art?:{id:string;fit:string}|null;show_name:string|null;promotion_name:string;venue_name:string|null;market_name:string|null;
 skeleton_plan:import("../domain/booking-skeleton.js").BookingSkeletonPlan|null;booking_class:"REGULAR"|"PREMIUM";ticket_strategy:string|null;
 tier:ShowTier;current_broadcast_valuation:boolean;offer_code:string|null;legacy_tv:boolean;programme_name:string|null;
 booking_open:boolean;within_window:boolean;is_current_week:boolean;broadcast_package:string|null;
 event_finance?:EventFinanceContext&{frozenDemand:number|null;frozenTicketYield:number|null;productionStaffId:string|null};
 booking_financials?:{
  currentWeekIndex:number;cash:number;media:number|null;sponsor:number|null;
  overhead:number|null;wages:number;staff:number;
  showTalentLimit:number|null;cashReserve:number|null;
 };
 character_managers?:BookableCharacterManager[]|null;
 advisers?:{role:string;staffId:string;alumnus?:unknown;legacy?:boolean}[];
 tournament_bouts?:BookableTournamentFixture[];right_hand?:RightHandRow|null};
function programmeFor(show:ShowRow){
 const programme=showProgramme({bookingClass:show.booking_class,tier:show.tier,
  seriesName:show.programme_name,offerCode:show.offer_code,hasLegacyTv:show.legacy_tv});
 if(programme.format==="TV"&&show.offer_code&&show.current_broadcast_valuation)programme.contracted=true;
 return programme;
}
type SlotRow={slot_id:string;position:number;kind:string;payload:unknown};
type CombinedCardRow={slot_id:string|null;position:number|null;kind:string;
 payload:unknown;show_id:string|null;show_name:string|null};
type ContractRow={guest:boolean;invasion?:boolean|null;loan_fee:string|null;person_id:string;contract_id:string;name:string|null;
 popularity:number|null;recognition:number|null;momentum:number|null;overness?:number|null;
 in_ring_quality:number|null;match_craft:number|null;presentation:number|null;
 stamina:number|null;safety:number|null;fatigue:number|null;wear:number|null;
 default_alignment:string|null;active_alignment:string|null;
 booking_division:string|null;manager_only?:boolean;person_status:string|null;family:string|null;
 portable_gimmick_id:string|null;
 identity_exists:boolean;identity_name:string|null;identity_gimmick:string|null;
 identity_style:string|null;identity_signature:string|null;identity_finisher:string|null;
 status:string|null;start_week_index:number|null;expires_week_index:number|null;
 incident_blocked?:boolean;med:number|null;appearance_fee:string|null;creative_control:string|null;
  remaining_dates:number|null;exclusive_elsewhere:boolean;founding_guest?:boolean;guest_conflict?:boolean;guest_dates_reserved?:boolean;
 contract_promotion_id?:string|null;career_stage?:string|null;biological_age?:number|null;career_experience?:number|null;
 effective_gimmick_id?:string|null;exiled_until?:number|null;already_unmasked?:boolean;other_human_contract?:boolean;
 held_title_id?:string|null;held_title_name?:string|null;
 working_connections:WorkingPairSnapshot[]|null};
async function readShowScope(tx:SqlRows,id:CardEditorIdentity,
 includeTournament=false):Promise<ShowRow>{
 if(![id.worldId,id.playerId,id.promotionId,id.showId].every(validId))
  throw new Error("Invalid card editor identity");
 const rows=await tx.query<ShowRow>([
  "SELECT d.year,d.week,w.revision,w.seed,d.status,d.show_day,d.venue_id,",
  "d.lock_ready_fingerprint,d.show_name,d.booking_class,d.ticket_strategy,CASE WHEN d.skeleton_owner_player_id=$2 THEN d.skeleton_plan END AS skeleton_plan,p.tier,",
  "d.current_broadcast_valuation,network.offer_code,coalesce(p.weekly_media_income,0)>0 AS legacy_tv,",
  "coalesce(series.name,d.show_name) AS programme_name,",
  "CASE WHEN d.booking_class='PREMIUM' THEN (SELECT style FROM ppw_kp_series_posters art WHERE art.world_id=d.world_id AND art.promotion_id=d.promotion_id AND art.series_id=d.show_series_id AND art.player_id=$2) END AS poster_style,",
  "CASE WHEN d.custom_poster_id IS NOT NULL THEN (SELECT jsonb_build_object('id',art.asset_id,'fit',art.fit) FROM ppw_ppv_poster_assets art WHERE art.world_id=d.world_id AND art.show_id=d.draft_id AND art.asset_id=d.custom_poster_id AND art.state='ATTACHED') END AS custom_art,",
  "p.name AS promotion_name,v.name AS venue_name,mkt.name AS market_name,",
  "(SELECT style FROM ppw_kp_broadcast_packages WHERE player_id=$2) AS broadcast_package,",
  "(w.phase IN ('OPEN','UPDATING') AND w.next_lock_at>clock_timestamp()) AS booking_open,",
   "(d.year=w.year AND d.week=w.week) AS is_current_week,",
   "((d.year-1)*52+d.week-1 BETWEEN (w.year-1)*52+w.week-1",
   "AND (w.year-1)*52+w.week+5) AS within_window"+(includeTournament?",":""),
   ...(includeTournament?[
    `(${characterManagerCastSql("d.world_id","d.promotion_id","((d.year-1)*52+d.week-1)")}) AS character_managers,`,
    `CASE WHEN d.year=w.year AND d.week=w.week THEN
     (${rightHandColumn("w","p.promotion_id","$2","'BOOK','MEDICAL'",false)}) END AS right_hand,`,
    `CASE WHEN w.show_economics_enabled AND d.status='DRAFT' AND p.home_market_id IS NOT NULL
     AND d.event_type IS NOT NULL AND d.ticket_strategy IS NOT NULL AND p.media_reach IS NOT NULL
     AND v.status='ACTIVE' AND v.market_id=d.market_id AND v.capacity IS NOT NULL AND v.weekly_hire_cost IS NOT NULL
     AND mkt.audience_potential IS NOT NULL AND mkt.wrestling_interest IS NOT NULL AND mkt.spending_index IS NOT NULL
     AND local.awareness IS NOT NULL AND local.live_strength IS NOT NULL AND local.loyalty IS NOT NULL
     THEN jsonb_build_object('tier',p.tier,'mediaReach',p.media_reach,'marketId',d.market_id,
      'eventType',d.event_type,'ticketStrategy',d.ticket_strategy,'capacity',v.capacity,
      'productionLevel',coalesce(d.production_level,'STANDARD'),
      'localShowPressure',${localShowPressureSql("d.world_id","d.promotion_id","(d.year-1)*52+d.week-1","d.market_id")},
      'premium',d.booking_class='PREMIUM',
      'recentPremiumEvents',CASE WHEN d.booking_class='PREMIUM' THEN
       ${recentPremiumCountSql("d.world_id","d.promotion_id","(d.year-1)*52+d.week-1")} ELSE 0 END,
      'eventPrestige',coalesce((SELECT series.earned_prestige FROM ppw_show_series series
       WHERE series.world_id=d.world_id AND series.promotion_id=d.promotion_id
        AND series.series_id=d.show_series_id AND series.active),0),
      'commercialSupport',coalesce(p.weekly_media_income,0)+coalesce(p.weekly_sponsor_income,0),
      'weeklyHireCost',v.weekly_hire_cost,'away',d.market_id<>p.home_market_id,
      'market',jsonb_build_object('audiencePotential',mkt.audience_potential,
       'wrestlingInterest',mkt.wrestling_interest,'spendingIndex',mkt.spending_index),
      'local',jsonb_build_object('awareness',local.awareness,'liveStrength',local.live_strength,'loyalty',local.loyalty),
      'legacyProductionBudget',NOT d.capacity_production_budget,
      'frozenDemand',CASE WHEN d.booking_snapshot_fingerprint=d.lock_ready_fingerprint THEN d.booking_expected_demand END,
      'frozenTicketYield',CASE WHEN d.booking_snapshot_fingerprint=d.lock_ready_fingerprint THEN d.booking_ticket_yield END,
      'productionStaffId',(SELECT e.staff_id FROM ppw_staff_employments e
       WHERE e.world_id=d.world_id AND e.promotion_id=d.promotion_id AND e.status='ACTIVE' AND e.role='PRODUCTION'
        AND (d.year-1)*52+d.week-1 BETWEEN e.start_week_index AND e.expires_week_index LIMIT 1))
     END AS event_finance,`,
    "COALESCE((SELECT jsonb_agg(jsonb_build_object('role',e.role,'staffId',e.staff_id,",
    `'alumnus',${staffAlumnusSql("e")},'legacy',EXISTS(SELECT 1 FROM ppw_staff_legacy_identities legacy`,
    "WHERE legacy.world_id=e.world_id AND legacy.staff_id=e.staff_id))",
    "ORDER BY e.role) FROM ppw_staff_employments e",
    "WHERE e.world_id=d.world_id AND e.promotion_id=d.promotion_id",
    "AND e.status='ACTIVE' AND e.start_week_index<=(w.year-1)*52+w.week-1",
    "AND e.expires_week_index>=(w.year-1)*52+w.week-1),'[]'::jsonb) AS advisers,",
    // Reuse the existing show owner read and indexed payroll rows.
    "jsonb_build_object('currentWeekIndex',(w.year-1)*52+w.week-1,",
    "'cash',p.cash::double precision,",
    "'media',p.weekly_media_income::double precision,",
    "'sponsor',p.weekly_sponsor_income::double precision,",
    "'overhead',p.weekly_fixed_overhead::double precision,",
    "'wages',coalesce((SELECT sum(terms.weekly_guarantee)",
    "FROM ppw_contracts terms WHERE terms.world_id=d.world_id",
    "AND terms.promotion_id=d.promotion_id AND terms.status='SIGNED'",
    "AND terms.start_week_index<=(w.year-1)*52+w.week-1",
    "AND terms.expires_week_index>=(w.year-1)*52+w.week-1),0)::double precision,",
    "'staff',coalesce((SELECT sum(office.weekly_salary)",
    "FROM ppw_staff_employments office WHERE office.world_id=d.world_id",
    "AND office.promotion_id=d.promotion_id AND office.status='ACTIVE'",
    "AND office.start_week_index<=(w.year-1)*52+w.week-1",
    "AND office.expires_week_index>=(w.year-1)*52+w.week-1),0)::double precision,",
    "'showTalentLimit',(SELECT plan.show_talent_limit::double precision",
    "FROM ppw_promotion_spending_plans plan WHERE plan.world_id=d.world_id",
    "AND plan.promotion_id=d.promotion_id),",
    "'cashReserve',(SELECT plan.cash_reserve::double precision",
    "FROM ppw_promotion_spending_plans plan WHERE plan.world_id=d.world_id",
    "AND plan.promotion_id=d.promotion_id)) AS booking_financials,"
   ]:[]),
   ...(includeTournament?[`(${bookableTournamentFixturesSql}) AS tournament_bouts`]:[]),
  "FROM ppw_worlds w JOIN ppw_booking_drafts d",
  "ON d.world_id=w.world_id",
  "JOIN ppw_promotions p ON p.world_id=d.world_id AND p.promotion_id=d.promotion_id",
  `LEFT JOIN LATERAL (${broadcastAgreementSql("d.world_id","d.promotion_id","(d.year-1)*52+d.week-1")}) network ON d.booking_class='REGULAR'`,
  "LEFT JOIN ppw_show_series series ON (series.world_id,series.promotion_id,series.series_id)=",
  "(d.world_id,d.promotion_id,d.show_series_id)",
  "LEFT JOIN ppw_venues v ON v.world_id=d.world_id AND v.venue_id=d.venue_id",
  "LEFT JOIN ppw_markets mkt ON mkt.world_id=d.world_id AND mkt.market_id=d.market_id",
  ...(includeTournament?["LEFT JOIN ppw_promotion_market_states local ON local.world_id=d.world_id",
   "AND local.promotion_id=d.promotion_id AND local.market_id=d.market_id"]:[]),
  "JOIN ppw_promotion_controls c ON c.world_id=d.world_id",
  "AND c.promotion_id=d.promotion_id AND c.player_id=$2 AND c.active",
  "JOIN ppw_memberships m ON m.world_id=c.world_id AND m.player_id=c.player_id",
  "AND m.status='ACTIVE'",
  "WHERE w.world_id=$1 AND d.promotion_id=$3 AND d.draft_id=$4",
  "AND p.lifecycle='ACTIVE'",
 ].join(" "),[id.worldId,id.playerId,id.promotionId,id.showId]);
 if(rows.length!==1)throw new Error("Show not accessible to this controller");
 return rows[0]!;
}
function boundedSlots(slots:readonly SlotRow[]){
 if(slots.length>100||slots.some(s=>!validId(s.slot_id)||
  !Number.isSafeInteger(s.position)||s.position<0||s.position>1000||
  (s.kind!=="MATCH"&&s.kind!=="SEGMENT")))
  throw new Error("Card exceeds bounded slot capacity");
 return slots;
}
export async function readShowCardEditor(pool:TransactionPool,id:CardEditorIdentity){
 return withSqlClient(pool,async tx=>{
  const show=await readShowScope(tx,id,true);
  const advisors=show.advisers??[];
  const staffById=new Map(worldStaffWithAlumni(show.seed,
   advisors.filter(member=>member.legacy).map(member=>member.staffId),
   advisors.flatMap(member=>member.alumnus?[member.alumnus]:[])).map(member=>[member.staffId,member]));
  // Reuse one bounded card-slot request for the current card AND other
  // draft/submitted shows in the same promotion/week. Two independent LIMITs
  // prevent a packed neighbouring show from hiding the current card.
  // UNION ALL avoids an extra Neon network round trip in creative reviews.
  const cardRows=await tx.query<CombinedCardRow>([
   "SELECT current_card.slot_id,current_card.position,current_card.kind,",
   "current_card.payload,NULL::text AS show_id,NULL::text AS show_name",
   "FROM (SELECT slot_id,position,kind,payload FROM ppw_card_slots",
   "WHERE world_id=$1 AND draft_id=$2 ORDER BY position LIMIT 101) current_card",
   "UNION ALL",
   "SELECT NULL::text AS slot_id,NULL::integer AS position,",
   "other_card.kind,other_card.payload,other_card.show_id,other_card.show_name",
   "FROM (SELECT d.draft_id AS show_id,d.show_name,s.position,s.kind,s.payload",
   "FROM ppw_booking_drafts d JOIN ppw_card_slots s",
   "ON s.world_id=d.world_id AND s.draft_id=d.draft_id",
   "WHERE d.world_id=$1 AND d.promotion_id=$3",
   "AND d.year=$4 AND d.week=$5 AND d.draft_id<>$2",
   "AND d.status IN ('DRAFT','SUBMITTED')",
   "ORDER BY d.draft_id,s.position LIMIT 121) other_card",
   "ORDER BY show_id NULLS FIRST,position"
  ].join(" "),[id.worldId,id.showId,id.promotionId,show.year,show.week]);
  const slots=boundedSlots(cardRows.filter(row=>row.show_id===null)
   .map(row=>({slot_id:row.slot_id!,position:row.position!,
    kind:row.kind,payload:row.payload})));
  const otherSlots=cardRows.filter(row=>row.show_id!==null)
   .map(row=>({show_id:row.show_id!,show_name:row.show_name,
    kind:row.kind,payload:row.payload}));
  if(otherSlots.length>120)throw new Error("Other show workload exceeded safe bound");
  const otherByPerson=new Map<string,{
   personId:string;showId:string;showName:string;kind:"MATCH"|"PHYSICAL_ANGLE"
  }>();
  for(const other of otherSlots){
   const payload=other.payload&&typeof other.payload==="object"&&
    !Array.isArray(other.payload)?other.payload as Record<string,unknown>:null;
   if(!payload)continue;
   const kind=other.kind==="MATCH"?"MATCH":
    other.kind==="SEGMENT"&&["ATTACK","POST_MATCH_ASSAULT","RESCUE"]
     .includes(String(payload.kind))?"PHYSICAL_ANGLE":null;
   if(!kind)continue; // No physical load for promos or pre-recorded videos.
   const runIn=kind==="MATCH"?readBookedInterference(other.payload):null;
   const people=[...readCardParticipants(other.payload).map(x=>x.personId),
    ...(runIn?.contractId?[runIn.personId]:[])];
   for(const personId of new Set(people)){
    const key=JSON.stringify([other.show_id,personId]);
    const previous=otherByPerson.get(key);
    if(!previous||kind==="MATCH")otherByPerson.set(key,{
     personId,showId:other.show_id,showName:other.show_name?.trim()||"another show",
     kind
    });
    if(otherByPerson.size>200)
     throw new Error("Other show wrestler evidence exceeded safe bound");
   }
  }
  const otherShowWorkloads=[...otherByPerson.values()];
  const personIds=[...new Set(slots.flatMap(s=>[
   ...readCardParticipants(s.payload).map(p=>p.personId),
   ...(s.kind==="MATCH"&&readBookedInterference(s.payload)?
    [readBookedInterference(s.payload)!.personId]:[])
  ]))];
  if(personIds.length>100)throw new Error("Too many show wrestler identities");
  const activeProgrammes=await tx.query<{championship_id:string|null;
   programme_id:string;heat:number|null;repetition:number;blueprint_id:string|null;
   activity_count:number;segment_count:number;label:string;
   programme_format:"RIVALRY"|"SOLO"|"RELATIONSHIP"|"FACTION";follow_up:unknown;
   cast:{personId:string;name:string;side:"A"|"B";
    contractId:string|null;appearanceFee:number|null;creativeControl:string|null;
    alignment?:string|null;primaryStyle?:string|null;presentation?:number|null;momentum?:number|null}[];
   last_chapter:{kind:string;weekIndex:number;segmentKind:string|null;crowd:number;
    sceneLocation:string|null;scenePurpose:string|null}|null}>([
   "SELECT p.programme_id,p.championship_id,p.heat,p.repetition,p.activity_count,p.segment_count,",
   "p.creative_intent->>'blueprintId' AS blueprint_id,p.programme_format,CASE WHEN p.programme_format='RIVALRY' THEN",
   "COALESCE(string_agg(CASE WHEN r.side='A'",
   "THEN COALESCE(person.name,team.name,r.ref_id) END,' & '",
   "ORDER BY r.position),'Story cast') || COALESCE(' vs ' || string_agg(CASE WHEN r.side='B'",
   "THEN COALESCE(person.name,team.name,r.ref_id) END,' & '",
   "ORDER BY r.position),'')",
   "ELSE COALESCE(string_agg(CASE WHEN r.side='A'",
   "THEN COALESCE(person.name,team.name,r.ref_id) END,' & '",
   "ORDER BY r.position),'Story cast') || ' · ' ||",
   "CASE p.programme_format WHEN 'SOLO' THEN 'Solo journey'",
   "WHEN 'RELATIONSHIP' THEN 'Relationship'",
   "WHEN 'FACTION' THEN 'Faction story' ELSE 'Story' END END AS label,",
   "(SELECT jsonb_build_object('choice',d.choice,'weekIndex',d.chosen_week_index,",
   "'laterMatchRecorded',EXISTS (SELECT 1 FROM ppw_programme_resolved_activities a",
   "WHERE a.world_id=$1 AND a.promotion_id=$2",
   "AND a.programme_id=p.programme_id AND a.week_index>d.chosen_week_index",
   "AND a.kind='MATCH'),",
   "'laterAngleRecorded',EXISTS (SELECT 1 FROM ppw_programme_resolved_activities a",
   "WHERE a.world_id=$1 AND a.promotion_id=$2",
   "AND a.programme_id=p.programme_id AND a.week_index>d.chosen_week_index",
   "AND a.kind='SEGMENT'))",
   "FROM ppw_programme_postshow_directions d",
   "WHERE d.world_id=$1 AND d.promotion_id=$2 AND d.programme_id=p.programme_id",
   "ORDER BY d.chosen_week_index DESC,d.chosen_at DESC LIMIT 1) AS follow_up,",
   "(SELECT jsonb_build_object('kind',last.kind,'weekIndex',last.week_index,",
   "'crowd',last.crowd_response,'segmentKind',scene.payload->>'kind',",
   "'sceneLocation',scene.payload#>>'{scene,location}',",
   "'scenePurpose',scene.payload#>>'{scene,purpose}')",
   "FROM ppw_programme_resolved_activities last",
   "LEFT JOIN ppw_card_slots scene ON scene.world_id=last.world_id",
   "AND scene.draft_id=last.show_id AND scene.slot_id=last.slot_id",
   "AND scene.kind='SEGMENT'",
   "WHERE last.world_id=$1 AND last.promotion_id=$2",
   "AND last.programme_id=p.programme_id",
   "ORDER BY last.week_index DESC,last.show_id DESC,last.slot_id DESC LIMIT 1)",
   "AS last_chapter,",
   "coalesce((SELECT jsonb_agg(DISTINCT jsonb_build_object(",
   "'personId',chapter_cast.person_id,'name',person2.name,'side',chapter_cast.side,",
   "'contractId',rights.contract_id,'appearanceFee',rights.appearance_fee,",
   "'creativeControl',rights.creative_control,'alignment',coalesce(fit_alignment.alignment,person2.default_alignment),",
   "'primaryStyle',fit_identity.persona->>'primaryStyle','presentation',person2.presentation,'momentum',person2.momentum))",
   "FROM (SELECT ref.ref_id AS person_id,ref.side FROM ppw_programme_side_refs ref",
   "WHERE ref.world_id=$1 AND ref.promotion_id=$2",
   "AND ref.programme_id=p.programme_id AND ref.ref_kind='PERSON'",
   "UNION ALL SELECT member.person_id,ref.side FROM ppw_programme_side_refs ref",
   "JOIN ppw_tag_team_members member ON member.world_id=ref.world_id",
   "AND member.team_id=ref.ref_id AND member.active",
   "WHERE ref.world_id=$1 AND ref.promotion_id=$2",
   "AND ref.programme_id=p.programme_id AND ref.ref_kind='TEAM') chapter_cast",
   "JOIN ppw_people person2 ON person2.world_id=$1",
   "AND person2.person_id=chapter_cast.person_id",
   "LEFT JOIN ppw_portable_personas fit_identity ON (fit_identity.world_id,fit_identity.person_id)=(person2.world_id,person2.person_id)",
   "LEFT JOIN ppw_promotion_wrestler_alignments fit_alignment ON (fit_alignment.world_id,fit_alignment.promotion_id,fit_alignment.person_id)=(person2.world_id,$2,person2.person_id)",
   "AND fit_alignment.wrestler_approved AND fit_alignment.approval_receipt_id IS NOT NULL",
   "AND $3 BETWEEN fit_alignment.starts_week_index AND fit_alignment.expires_week_index",
   // Only suggest signed, clear, show-week-eligible appearances. The canonical
   // save step independently checks every contract, rivalry and consent.
   "LEFT JOIN LATERAL (SELECT contract.contract_id,",
   "COALESCE((renewal.terms->>'appearanceFee')::double precision,contract.appearance_fee::double precision) AS appearance_fee,",
   "COALESCE(renewal.terms->>'creativeControl',contract.creative_control) AS creative_control",
   "FROM ppw_contracts contract",
   "LEFT JOIN LATERAL (SELECT r.proposed_terms AS terms FROM ppw_contract_renewal_proposals r WHERE r.world_id=contract.world_id AND r.contract_id=contract.contract_id AND r.status='ACCEPTED' AND $3 BETWEEN contract.expires_week_index+1 AND contract.expires_week_index+(r.proposed_terms->>'termWeeks')::integer ORDER BY r.proposal_id LIMIT 1) renewal ON TRUE",
   "WHERE contract.world_id=$1 AND contract.person_id=chapter_cast.person_id",
   "AND contract.status='SIGNED' AND "+
   "((contract.start_week_index<=$3 AND contract.expires_week_index>=$3 AND (contract.family='EXCLUSIVE' OR contract.remaining_dates>0)) OR EXISTS (SELECT 1 FROM ppw_contract_renewal_proposals r WHERE r.world_id=contract.world_id AND r.contract_id=contract.contract_id AND r.status='ACCEPTED' AND $3 BETWEEN contract.expires_week_index+1 AND contract.expires_week_index+(r.proposed_terms->>'termWeeks')::integer))",
   "AND (contract.promotion_id=$2 OR EXISTS (",
   "SELECT 1 FROM ppw_wrestler_promotion_affiliations affiliation",
   "JOIN ppw_promotions target ON target.world_id=affiliation.world_id",
   "AND target.promotion_id=affiliation.promotion_id",
   "WHERE affiliation.world_id=$1 AND affiliation.person_id=chapter_cast.person_id",
   "AND affiliation.promotion_id=$2 AND affiliation.basis='PARENT_COMPANY'",
   "AND target.parent_promotion_id=contract.promotion_id))",
   "AND person2.status='ACTIVE'",
   `AND NOT ${incidentRestrictedSql("$1","chapter_cast.person_id","$3")}`,
   "AND NOT EXISTS (SELECT 1 FROM ppw_medical_absences medical",
   "WHERE medical.world_id=$1 AND medical.person_id=chapter_cast.person_id",
   "AND medical.status='ACTIVE' AND medical.injured_week_index<$3",
   "AND medical.cleared_week_index>$3)",
   "AND NOT EXISTS (SELECT 1 FROM ppw_contracts other",
   "WHERE other.world_id=contract.world_id AND other.person_id=contract.person_id",
   "AND other.promotion_id<>contract.promotion_id AND other.status='SIGNED'",
   `AND other.family='EXCLUSIVE' AND other.expires_week_index>=$3 AND ${otherExclusiveSql("contract","other")})`,
   `AND ${foundingHomeActiveSql("contract","$3")}`,
   "ORDER BY contract.start_week_index DESC,CASE WHEN contract.family='EXCLUSIVE' THEN 0 ELSE 1 END,",
   "contract.start_week_index DESC,contract.contract_id LIMIT 1) rights ON TRUE",
   "),'[]'::jsonb) AS cast",
   "FROM ppw_programmes p LEFT JOIN ppw_programme_side_refs r",
   "ON r.world_id=p.world_id AND r.promotion_id=p.promotion_id",
   "AND r.programme_id=p.programme_id",
   "LEFT JOIN ppw_people person ON person.world_id=r.world_id",
   "AND person.person_id=r.ref_id AND r.ref_kind='PERSON'",
   "LEFT JOIN ppw_tag_teams team ON team.world_id=r.world_id",
   "AND team.team_id=r.ref_id AND r.ref_kind='TEAM'",
   "WHERE p.world_id=$1 AND p.promotion_id=$2 AND p.status='ACTIVE'",
   "GROUP BY p.programme_id,p.championship_id,p.heat,p.repetition,p.activity_count,p.segment_count,p.programme_format,p.creative_intent",
   "ORDER BY p.programme_id LIMIT 101"
   ].join(" "),[id.worldId,id.promotionId,(show.year-1)*52+show.week-1]);
  if(activeProgrammes.length>100)throw new Error("Too many active programmes");
  const titles=await tx.query<{story:StoryRecord|null;
   championship_id:string;name:string;division:"SINGLES"|"TAG";
   booking_division:"MEN"|"WOMEN"|null;prestige:number|null;
   holder_name:string|null;holder_id:string|null;holder_people:string[];current_reign_id:string|null;
   cycle_open:boolean;interim_name:string|null;unify_by_week_index:number|null;heritage_rule:HeritageRule|null;
  }>([
   `SELECT ${openStorySql} AS story,c.championship_id,c.name,c.division,c.current_reign_id,c.booking_division,c.prestige,c.heritage_rule,`,
   `COALESCE(p.name,t.name) AS holder_name,r.person_id AS holder_id,${reignPeopleSql("r")} AS holder_people,`,
   "(cycle.opened_week_index IS NOT NULL) AS cycle_open,cycle.unify_by_week_index,",
   "COALESCE(interim_person.name,interim_team.name) AS interim_name",
   "FROM ppw_championships c",
   "LEFT JOIN ppw_championship_reigns r ON r.world_id=c.world_id",
   "AND r.promotion_id=c.promotion_id AND r.championship_id=c.championship_id",
   "AND r.reign_id=c.current_reign_id AND r.status='ACTIVE'",
   "LEFT JOIN ppw_people p ON p.world_id=r.world_id AND p.person_id=r.person_id",
   "LEFT JOIN ppw_tag_teams t ON t.world_id=r.world_id AND t.team_id=r.team_id",
   activeInterimJoin,
   "LEFT JOIN ppw_people interim_person ON (interim_person.world_id,interim_person.person_id)=(interim.world_id,interim.person_id)",
   "LEFT JOIN ppw_tag_teams interim_team ON (interim_team.world_id,interim_team.team_id)=(interim.world_id,interim.team_id)",
   "WHERE c.world_id=$1 AND c.promotion_id=$2 AND c.status='ACTIVE'",
   "ORDER BY c.division,c.name,c.championship_id LIMIT 101"
  ].join(" "),[id.worldId,id.promotionId]);
  if(titles.length>100)throw new Error("Too many active championships");
  const links=await tx.query<{slot_id:string;programme_id:string;kind:string}>(
   "SELECT slot_id,programme_id,kind FROM ppw_programme_match_activities"+
   " WHERE world_id=$1 AND promotion_id=$2 AND draft_id=$3"+
   " AND kind IN ('MATCH','SEGMENT') ORDER BY slot_id LIMIT 101",
   [id.worldId,id.promotionId,id.showId]);
  if(links.length>100)throw new Error("Too many linked matches or angles");
  const selectedPeople=personIds.length?await tx.query<{
   person_id:string;name:string;booking_division:string|null;
   popularity:number|null;recognition:number|null;local_following:number;merchandise:MerchandisePerformer|null;
   in_ring_quality:number|null;match_craft:number|null;presentation:number|null;momentum:number|null;
   stamina:number|null;safety:number|null;fatigue:number|null;wear:number|null;alignment:string|null;appearance_fee:string|null;contract_id:string|null;creative_control:string|null;
   primary_style:string|null;working_connections:WorkingPairSnapshot[]|null}>(
    "SELECT p.person_id,p.name,p.booking_division,p.in_ring_quality,p.match_craft,"+
    "p.presentation,p.momentum,p.stamina,p.safety,p.fatigue,p.wear,"+
    (show.event_finance?`p.popularity,p.recognition,${crowdFollowingSql("fan","$4")} AS local_following,
     CASE WHEN rights.promotion_id=$3 THEN jsonb_build_object('personId',p.person_id,
      'overness',coalesce(p.overness,coalesce(p.popularity,50)*.55+coalesce(p.momentum,50)*.45),
      'recognition',coalesce(p.recognition,50),'gimmickReception',coalesce(p.gimmick_reception,50),
      'momentum',coalesce(p.momentum,50),'recentFollowing',${crowdFollowingSql("fan","$4")}) END AS merchandise,`:"")+
    "COALESCE(a.alignment,p.default_alignment) AS alignment,rights.appearance_fee,rights.contract_id,rights.creative_control,"+
    "fit_identity.persona->>'primaryStyle' AS primary_style,"+
    workingPairsSql("p")+" AS working_connections FROM ppw_people p"+
    " LEFT JOIN ppw_portable_personas fit_identity ON (fit_identity.world_id,fit_identity.person_id)=(p.world_id,p.person_id)"+
    " LEFT JOIN ppw_promotion_wrestler_alignments a ON a.world_id=p.world_id"+
    " AND a.person_id=p.person_id AND a.promotion_id=$3"+
    (show.event_finance?" LEFT JOIN ppw_crowd_following fan ON (fan.world_id,fan.promotion_id,fan.person_id,fan.context)"+
     "=(p.world_id,$3,p.person_id,'MATCH')":"")+
    " LEFT JOIN LATERAL (SELECT COALESCE(renewal.terms->>'appearanceFee',(c.appearance_fee+COALESCE(guest.loan_fee,0))::text) AS appearance_fee,c.contract_id,c.promotion_id,"+
    " COALESCE(renewal.terms->>'creativeControl',c.creative_control) AS creative_control"+
    " FROM ppw_contracts c"+
    ` LEFT JOIN LATERAL (${guestRightSql("c","$3","$4","$6")}) guest ON c.promotion_id<>$3 AND $5`+
    " LEFT JOIN LATERAL (SELECT r.proposed_terms AS terms FROM ppw_contract_renewal_proposals r WHERE r.world_id=c.world_id AND r.contract_id=c.contract_id AND r.status='ACCEPTED' AND $4 BETWEEN c.expires_week_index+1 AND c.expires_week_index+(r.proposed_terms->>'termWeeks')::integer ORDER BY r.proposal_id LIMIT 1) renewal ON TRUE"+
    " WHERE c.world_id=p.world_id AND c.person_id=p.person_id"+
    " AND c.status='SIGNED' AND "+
    "((c.start_week_index<=$4 AND c.expires_week_index>=$4 AND (c.family='EXCLUSIVE' OR c.remaining_dates>0)) OR EXISTS (SELECT 1 FROM ppw_contract_renewal_proposals r WHERE r.world_id=c.world_id AND r.contract_id=c.contract_id AND r.status='ACCEPTED' AND $4 BETWEEN c.expires_week_index+1 AND c.expires_week_index+(r.proposed_terms->>'termWeeks')::integer))"+
    " AND (c.promotion_id=$3 OR EXISTS (SELECT 1 FROM ppw_wrestler_promotion_affiliations affiliation"+
    " JOIN ppw_promotions parent ON parent.world_id=affiliation.world_id"+
    " AND parent.promotion_id=affiliation.promotion_id"+
    " WHERE affiliation.world_id=c.world_id AND affiliation.person_id=c.person_id"+
    " AND affiliation.promotion_id=$3 AND affiliation.basis='PARENT_COMPANY'"+
    " AND parent.parent_promotion_id=c.promotion_id) OR guest.pact_id IS NOT NULL)"+
    " AND p.status='ACTIVE'"+
    ` AND NOT ${incidentRestrictedSql("p.world_id","p.person_id","$4")}`+
    " AND NOT EXISTS (SELECT 1 FROM ppw_medical_absences med"+
    " WHERE med.world_id=p.world_id AND med.person_id=p.person_id"+
    " AND med.status='ACTIVE' AND med.injured_week_index<$4"+
    " AND med.cleared_week_index>$4)"+
    " AND NOT EXISTS (SELECT 1 FROM ppw_contracts rival"+
    " WHERE rival.world_id=c.world_id AND rival.person_id=c.person_id"+
    " AND rival.promotion_id<>c.promotion_id AND rival.status='SIGNED'"+
    ` AND rival.family='EXCLUSIVE' AND rival.expires_week_index>=$4 AND ${otherExclusiveSql("c","rival")})`+
    ` AND ${foundingHomeActiveSql("c","$4")}`+
    " ORDER BY c.start_week_index DESC,"+
    "CASE WHEN c.family='EXCLUSIVE' THEN 0 ELSE 1 END,c.contract_id LIMIT 1) rights ON TRUE"+
    " WHERE p.world_id=$1 AND p.person_id=ANY($2::text[])",
    [id.worldId,personIds,id.promotionId,(show.year-1)*52+show.week-1,show.is_current_week,id.showId]):[];
  // One bounded, show-week-specific lookup populates team shortcuts. Only
  // complete two-person teams with two valid signed appearance rights are
  // offered; final card save still independently validates all contracts.
  // One bounded read serves portable 2v2 teams AND named 3v3 units. Both
  // have exact membership and show-week appearance rights. Do not add an
  // extra SQL query for every new group type: booking is a hot mobile path.
  const bookableUnits=await tx.query<{kind:"TEAM"|"TRIO";unit_id:string;
   name:string;members:{personId:string;contractId:string;name:string;appearanceFee:number;creativeControl:string;
    workingConnections:WorkingPairSnapshot[]}[]}>([
   "WITH units AS (",
   "SELECT 'TEAM'::text AS kind,t.world_id,t.team_id AS unit_id,t.name,",
   "array_agg(m.person_id ORDER BY m.person_id) AS person_ids",
   "FROM ppw_tag_teams t JOIN ppw_tag_team_members m",
   "ON m.world_id=t.world_id AND m.team_id=t.team_id AND m.active",
   "WHERE t.world_id=$1 AND t.status='ACTIVE'",
   "GROUP BY t.world_id,t.team_id,t.name HAVING count(*)=2",
   "UNION ALL",
   "SELECT 'TRIO'::text AS kind,t.world_id,t.trio_id AS unit_id,t.name,",
   "array_agg(m.person_id ORDER BY m.person_id) AS person_ids",
   "FROM ppw_trios t JOIN ppw_trio_members m",
   "ON m.world_id=t.world_id AND m.trio_id=t.trio_id AND m.active",
   "WHERE t.world_id=$1 AND t.status='ACTIVE'",
   "GROUP BY t.world_id,t.trio_id,t.name HAVING count(*)=3",
   "), eligible AS (",
   "SELECT u.kind,u.unit_id,u.name,u.person_ids,person.person_id,",
   "person.name AS wrestler_name,rights.contract_id,rights.appearance_fee,rights.creative_control,"+
   workingPairsSql("person","u.person_ids")+" AS working_connections",
   "FROM units u JOIN LATERAL unnest(u.person_ids) m(person_id) ON TRUE",
   "JOIN ppw_people person ON person.world_id=u.world_id",
   "AND person.person_id=m.person_id AND person.status='ACTIVE'",
   "JOIN LATERAL (SELECT c.contract_id,COALESCE((renewal.terms->>'appearanceFee')::double precision,c.appearance_fee::double precision) AS appearance_fee,",
   "COALESCE(renewal.terms->>'creativeControl',c.creative_control) AS creative_control FROM ppw_contracts c",
   "LEFT JOIN LATERAL (SELECT r.proposed_terms AS terms FROM ppw_contract_renewal_proposals r WHERE r.world_id=c.world_id AND r.contract_id=c.contract_id AND r.status='ACCEPTED' AND $3 BETWEEN c.expires_week_index+1 AND c.expires_week_index+(r.proposed_terms->>'termWeeks')::integer ORDER BY r.proposal_id LIMIT 1) renewal ON TRUE",
   "WHERE c.world_id=u.world_id AND c.person_id=m.person_id",
   "AND c.promotion_id=$2 AND c.status='SIGNED'",
   "AND "+"((c.start_week_index<=$3 AND c.expires_week_index>=$3 AND (c.family='EXCLUSIVE' OR c.remaining_dates>0)) OR EXISTS (SELECT 1 FROM ppw_contract_renewal_proposals r WHERE r.world_id=c.world_id AND r.contract_id=c.contract_id AND r.status='ACCEPTED' AND $3 BETWEEN c.expires_week_index+1 AND c.expires_week_index+(r.proposed_terms->>'termWeeks')::integer))",
   "AND NOT EXISTS(SELECT 1 FROM ppw_contracts other",
   "WHERE other.world_id=c.world_id AND other.person_id=c.person_id",
   "AND other.promotion_id<>c.promotion_id AND other.status='SIGNED'",
   `AND other.family='EXCLUSIVE' AND other.expires_week_index>=$3 AND ${otherExclusiveSql("c","other")})`,
   `AND ${foundingHomeActiveSql("c","$3")}`,
   "ORDER BY c.start_week_index DESC,CASE WHEN c.family='EXCLUSIVE' THEN 0 ELSE 1 END,",
   "c.contract_id LIMIT 1) rights ON TRUE",
   `WHERE NOT ${incidentRestrictedSql("u.world_id","m.person_id","$3")}`,
   "AND NOT EXISTS(SELECT 1 FROM ppw_medical_absences absence",
   "WHERE absence.world_id=u.world_id AND absence.person_id=m.person_id",
   "AND absence.status='ACTIVE' AND absence.injured_week_index<$3",
   "AND absence.cleared_week_index>$3)",
   ")",
   "SELECT kind,unit_id,name,jsonb_agg(jsonb_build_object(",
   "'personId',person_id,'contractId',contract_id,'name',wrestler_name,'appearanceFee',appearance_fee,'creativeControl',creative_control,"+
   "'workingConnections',working_connections)",
   "ORDER BY person_id) AS members",
   "FROM eligible GROUP BY kind,unit_id,name,person_ids",
   "HAVING count(*)=cardinality(person_ids)",
   "ORDER BY kind,name,unit_id LIMIT 201"
  ].join(" "),[id.worldId,id.promotionId,(show.year-1)*52+show.week-1]);
  if(bookableUnits.length>200)throw new Error("Too many eligible teams or trios");
  const bookableTeams=bookableUnits.filter(u=>u.kind==="TEAM");
  const bookableTrios=bookableUnits.filter(u=>u.kind==="TRIO");
  if(bookableTeams.length>100||bookableTrios.length>100)
   throw new Error("Too many eligible teams or trios");
  const creativeConcerns=await creativeReviewsInTransaction(tx,id.worldId,[{
   showId:id.showId,promotionId:id.promotionId,
   weekIndex:(show.year-1)*52+show.week-1,slots,
   reviewRules:new Map(titles.map(t=>[t.championship_id,t.heritage_rule])),
   reviewCast:new Set(selectedPeople.flatMap(p=>p.contract_id?[p.contract_id]:[])),
   checkStanding:links.some(x=>x.kind==="MATCH")
  }]);
  const tournamentBouts=show.tournament_bouts??[];
  if(!Array.isArray(tournamentBouts)||tournamentBouts.length>4)
   throw new Error("Card tournament selection exceeded safe bounds");
  const producer=show.event_finance?.productionStaffId?staffById.get(show.event_finance.productionStaffId):undefined;
  return {...rightHandView(show.right_hand,id.showId),
   ...(show.character_managers?.length?{characterManagers:show.character_managers}:{}),
   tournamentBouts,creativeConcerns,bookableTeams:bookableTeams.map(t=>({
   teamId:t.unit_id,name:t.name,members:t.members})),
   bookableTrios:bookableTrios.map(t=>({
    trioId:t.unit_id,name:t.name,members:t.members})),
   advisers:advisors.map(({role,staffId})=>{
    const staff=staffById.get(staffId);
    return {role,staffId,name:staff?.name??null,
     ...(staff&&role==="ROAD_AGENT"?{craft:staff.craft,insight:staff.insight,
      personality:staff.personality,specialism:staff.specialism}:{})};
   }),
   bookingFinancials:show.booking_financials??null,
   ...(show.event_finance?{eventFinance:{...show.event_finance,
    ...(!show.current_broadcast_valuation?{legacyBroadcastValuation:true}:{}),
    producer:producer?.role==="PRODUCTION"?{role:producer.role,craft:producer.craft}:null}}:{}),
   otherShowWorkloads,
   selectedPeople:selectedPeople.map(p=>({
   personId:p.person_id,name:p.name,division:p.booking_division,
   alignment:effectiveWrestlerAlignment(show.seed,p.person_id,p.alignment,null),
   ...(show.event_finance?{popularity:p.popularity,recognition:p.recognition,localFollowing:p.local_following,
    ...(p.merchandise?{merchandise:p.merchandise}:{})}:{}),
   inRingQuality:p.in_ring_quality,matchCraft:p.match_craft,presentation:p.presentation,
    primaryStyle:p.primary_style??originalPersonaBaseline(p.name??p.person_id,null).primaryStyle,momentum:p.momentum,
    stamina:p.stamina,safety:p.safety,fatigue:p.fatigue,wear:p.wear,
    appearanceFee:p.appearance_fee===null?null:Number(p.appearance_fee),contractId:p.contract_id,
    creativeControl:p.creative_control,
    workingConnections:Array.isArray(p.working_connections)?p.working_connections:[]})),
   championships:titles.map(c=>({championshipId:c.championship_id,...(c.story?{story:c.story}:{}),
    name:c.name,division:c.division,
    ...(show.event_finance?{prestige:c.prestige??0}:{}),
    bookingDivision:c.booking_division,holderName:c.holder_name,
    ...(c.heritage_rule?{heritageRule:c.heritage_rule}:{}),
    holderId:c.holder_id,holderPeople:c.holder_people??[],vacant:c.current_reign_id===null,
    ...(c.cycle_open?{interim:{holderName:c.interim_name,currentWeek:show.is_current_week,
     unificationOpen:c.unify_by_week_index!==null&&
      (show.year-1)*52+show.week-1<=c.unify_by_week_index}}:{})})),
   programmes:activeProgrammes.map(p=>{
    const direction=p.follow_up&&typeof p.follow_up==="object"?
     p.follow_up as Record<string,unknown>:null;
    const choice=direction?.choice;
    const latestFollowUp=
     (choice==="PURSUE_REMATCH"||choice==="PLAN_RETALIATION"||choice==="LET_STAND")&&
      Number.isSafeInteger(direction?.weekIndex)&&
      typeof direction?.laterMatchRecorded==="boolean"&&
      typeof direction?.laterAngleRecorded==="boolean"?{
       choice:choice as "PURSUE_REMATCH"|"PLAN_RETALIATION"|"LET_STAND",
       weekIndex:direction.weekIndex as number,
       laterMatchRecorded:direction.laterMatchRecorded as boolean,
       laterAngleRecorded:direction.laterAngleRecorded as boolean,
       laterBeatRecorded:direction.laterMatchRecorded===true||
        direction.laterAngleRecorded===true
      }:null;
    return {programmeId:p.programme_id,programmeFormat:p.programme_format,storyTitle:p.championship_id,
     label:p.label,heat:p.heat,blueprintId:p.blueprint_id,
     repetition:p.repetition,activityCount:p.activity_count,
     segmentCount:p.segment_count,latestFollowUp,
     cast:(p.cast??[]).map(person=>({...person,primaryStyle:person.primaryStyle??
      originalPersonaBaseline(person.name??person.personId,null).primaryStyle})),lastChapter:p.last_chapter??null};
   }),
   programmeLinks:links.filter(x=>x.kind==="SEGMENT")
    .map(x=>({slotId:x.slot_id,programmeId:x.programme_id})),
   matchProgrammeLinks:links.filter(x=>x.kind==="MATCH")
    .map(x=>({slotId:x.slot_id,programmeId:x.programme_id})),
   showId:id.showId,year:show.year,week:show.week,
   worldRevision:Number(show.revision),canEdit:show.booking_open&&show.within_window&&show.status==="DRAFT",
   ready:show.lock_ready_fingerprint!==null,
   day:show.show_day,venueId:show.venue_id,showName:show.show_name,
   ...(show.poster_style?{posterStyle:show.poster_style}:{}),
   ...(show.custom_art?{customArt:{...show.custom_art,promotionId:id.promotionId}}:{}),
   promotionName:show.promotion_name,venueName:show.venue_name,
   marketName:show.market_name,bookingClass:show.booking_class,programme:programmeFor(show),
   broadcastPackage:show.broadcast_package,
   ticketStrategy:show.ticket_strategy,
   ...(show.skeleton_plan?{skeletonPlan:show.skeleton_plan}:{}),
   slots:slots.map(s=>({slotId:s.slot_id,position:s.position,
    kind:s.kind,payload:s.payload}))};
 });
}
/** Search the controlled promotion's contracts only; keyset limit 40. */
export async function readBookableCardTalent(pool:TransactionPool,id:CardEditorIdentity,
 search="",after:{name:string;personId:string;contractId:string}|null=null,limit=40,withPairing=false){
 if(typeof search!=="string"||search.length>80||
  !Number.isSafeInteger(limit)||limit<1||limit>40||
  (after!==null&&!Object.values(after).every(validId)))
  throw new Error("Invalid card talent query");
 return withSqlClient(pool,async tx=>{
  const show=await readShowScope(tx,id);
  const week=(show.year-1)*52+show.week-1;
  const rows=await tx.query<ContractRow>([
    "SELECT c.person_id,c.contract_id,COALESCE(c.renewal_terms->>'appearanceFee',c.appearance_fee::text) AS appearance_fee,",
    "COALESCE(c.renewal_terms->>'creativeControl',c.creative_control) AS creative_control,p.name,p.booking_division,p.manager_only, c.guest, c.loan_fee,c.invasion,",
    "p.popularity,p.recognition,p.momentum,COALESCE(p.overness,COALESCE(p.popularity,50)*0.55+COALESCE(p.momentum,50)*0.45) AS overness,p.in_ring_quality,p.match_craft,",
    "p.presentation,p.stamina,p.safety,p.fatigue,p.wear,"+
    workingPairsSql("p")+" AS working_connections,",
    "p.default_alignment,aligned.alignment AS active_alignment,",
    "p.portable_gimmick_id,p.career_stage,p.biological_age,p.career_experience,c.promotion_id AS contract_promotion_id,(identity.persona IS NOT NULL) AS identity_exists,",
    "EXISTS(SELECT 1 FROM ppw_wrestler_stake_outcomes u WHERE u.world_id=p.world_id AND u.person_id=p.person_id AND u.kind='UNMASKED') AS already_unmasked,",
    "(SELECT ex.until_week_index FROM ppw_rivalry_exiles ex WHERE ex.world_id=p.world_id AND ex.promotion_id=$2 AND ex.person_id=p.person_id AND ex.returned_show_id IS NULL AND ex.until_week_index>=$5 ORDER BY ex.until_week_index DESC LIMIT 1) AS exiled_until,",
    "identity.persona->>'personaName' AS identity_name,",
    "identity.persona->>'gimmickId' AS identity_gimmick,",
    "identity.persona->>'primaryStyle' AS identity_style,",
    "identity.persona->'signatureMoves'->0->>'name' AS identity_signature,",
    "identity.persona->'finishingMoves'->0->>'name' AS identity_finisher,",
    `${incidentRestrictedSql("p.world_id","p.person_id","$5")} AS incident_blocked,`,
    "p.status AS person_status,COALESCE(c.renewal_terms->>'family',c.family) AS family,c.status,",
    "CASE WHEN c.renewal_terms IS NOT NULL THEN c.expires_week_index+1 ELSE c.start_week_index END AS start_week_index,",
    "CASE WHEN c.renewal_terms IS NOT NULL THEN c.expires_week_index+(c.renewal_terms->>'termWeeks')::integer ELSE c.expires_week_index END AS expires_week_index,",
    "CASE WHEN c.renewal_terms IS NOT NULL THEN CASE WHEN c.renewal_terms->>'family'='EXCLUSIVE' THEN NULL ELSE (c.renewal_terms->>'dateEntitlement')::integer END ELSE c.remaining_dates END AS remaining_dates,",
    "(SELECT a.cleared_week_index FROM ppw_medical_absences a",
    "WHERE a.world_id=p.world_id AND a.person_id=p.person_id",
    "AND a.status='ACTIVE' AND a.injured_week_index<$5",
    "AND a.cleared_week_index>$5) AS med,",
    `${foundingGuestOnCardSql("c","$2")} AS founding_guest,`,
    `${foundingGuestConflictSql("$1","c.person_id","$5","$10")} AS guest_conflict,`,
    `${foundingDateUnavailableSql("c","$10")} AS guest_dates_reserved,`,
    `NOT ${foundingHomeActiveSql("c","$5")} OR EXISTS(SELECT 1 FROM ppw_contracts other`,
    "WHERE other.world_id=c.world_id AND other.person_id=c.person_id",
    "AND other.promotion_id<>c.promotion_id AND other.status='SIGNED'",
    `AND other.family='EXCLUSIVE' AND other.expires_week_index>=$5 AND ${otherExclusiveSql("c","other")})`,
    "AS exclusive_elsewhere",
    // Prefer an eligible agreement. Keep the best unavailable signed one so a
    // manager can see why a wrestler is missing for this particular event.
    "FROM (SELECT DISTINCT ON(c.person_id) c.*,renewal.terms AS renewal_terms,(guest.pact_id IS NOT NULL) AS guest,guest.loan_fee,guest.invasion FROM ppw_contracts c",
    `LEFT JOIN LATERAL (${guestRightSql("c","$2","$5","$10")}) guest ON c.promotion_id<>$2 AND $9`,
    "LEFT JOIN LATERAL (SELECT r.proposed_terms AS terms FROM ppw_contract_renewal_proposals r",
    "WHERE r.world_id=c.world_id AND r.contract_id=c.contract_id AND r.status='ACCEPTED'",
    "AND $5 BETWEEN c.expires_week_index+1 AND c.expires_week_index+(r.proposed_terms->>'termWeeks')::integer",
    "ORDER BY r.proposal_id LIMIT 1) renewal ON TRUE",
    "WHERE c.world_id=$1 AND c.status='SIGNED'",
    "AND (c.promotion_id=$2 OR EXISTS (",
    "SELECT 1 FROM ppw_wrestler_promotion_affiliations a",
    "JOIN ppw_promotions parent ON parent.world_id=a.world_id",
    "AND parent.promotion_id=a.promotion_id",
    "WHERE a.world_id=c.world_id AND a.person_id=c.person_id",
    "AND a.promotion_id=$2 AND a.basis='PARENT_COMPANY'",
    "AND parent.parent_promotion_id=c.promotion_id) OR guest.pact_id IS NOT NULL)",
    "ORDER BY c.person_id,(guest.pact_id IS NOT NULL),",
    "(renewal.terms IS NOT NULL OR (c.start_week_index<=$5 AND c.expires_week_index>=$5",
    "AND (c.family='EXCLUSIVE' OR coalesce(c.remaining_dates,0)>0))) DESC,",
    "(c.start_week_index<=$5 AND c.expires_week_index>=$5) DESC,c.start_week_index DESC,",
    "CASE WHEN c.family='EXCLUSIVE' THEN 0 ELSE 1 END,c.contract_id) c",
    "JOIN ppw_people p ON p.world_id=c.world_id AND p.person_id=c.person_id",
    "LEFT JOIN ppw_portable_personas identity ON identity.world_id=p.world_id",
    "AND identity.person_id=p.person_id",
    "LEFT JOIN ppw_promotion_wrestler_alignments aligned",
    "ON aligned.world_id=p.world_id AND aligned.person_id=p.person_id",
    "AND aligned.promotion_id=$2",
    "WHERE (LOWER($3::text)='' OR POSITION(LOWER($3::text) IN LOWER(p.name))>0)",
    "AND ($4::text IS NULL OR (p.name,p.person_id,c.contract_id)>",
    "($4::text,$6::text,$7::text))",
    "ORDER BY p.name,p.person_id,c.contract_id LIMIT $8"
   ].join(" "),[id.worldId,id.promotionId,search,after?.name??null,week,
    after?.personId??null,after?.contractId??null,limit+1,show.is_current_week,id.showId]);
  const page=rows.slice(0,limit);
  const talent=page.map(c=>{
   const rights=contractAvailability({family:c.family as
    "EXCLUSIVE"|"LIMITED_NON_EXCLUSIVE"|"ONE_OFF",
    status:c.status as "SIGNED",startWeekIndex:c.start_week_index??undefined,
    expiresWeekIndex:c.expires_week_index??-1,remainingDates:c.remaining_dates,
    currentWeekIndex:week});
   const baseline=originalPersonaBaseline(c.name??c.person_id,c.portable_gimmick_id);
   const ringName=c.identity_name?.trim()?c.identity_name:c.name;
   const gimmick=c.identity_gimmick??baseline.gimmickId;
   const identityStyle=c.identity_style??baseline.primaryStyle;
   // An intentionally empty edited repertoire remains empty.
   const signatureName=c.identity_exists?c.identity_signature:baseline.signatureMoves[0]?.name??null;
   const finisherName=c.identity_exists?c.identity_finisher:baseline.finishingMoves[0]?.name??null;
   return {personId:c.person_id,contractId:c.contract_id,name:c.name,guest:c.guest,
    ...(c.founding_guest&&{foundingGuest:true}),
    ...(c.invasion===true&&{invitedRunIn:true}),
    ringName,gimmickId:gimmick??null,primaryStyle:identityStyle,
    veteran:isVeteranForCareerStakes({careerStage:c.career_stage,biologicalAge:c.biological_age,careerExperience:c.career_experience}),
    masked:isMaskedGimmick(gimmick)&&!c.already_unmasked,
    ownExclusive:c.contract_promotion_id===id.promotionId&&c.family==="EXCLUSIVE"&&!c.guest&&!c.founding_guest,
    ...(c.exiled_until!=null?{exiledUntilWeek:c.exiled_until}:{}),
    signatureMove:signatureName,finisherMove:finisherName,
    alignment:effectiveWrestlerAlignment(show.seed,c.person_id,c.default_alignment,c.active_alignment),
    popularity:c.popularity,recognition:c.recognition,momentum:c.momentum,overness:c.overness??null,
    inRingQuality:c.in_ring_quality,matchCraft:c.match_craft,presentation:c.presentation,
    stamina:c.stamina,safety:c.safety,fatigue:c.fatigue,wear:c.wear,
    division:c.booking_division,...(c.manager_only?{managerOnly:true}:{}),available:rights.available&&
     c.person_status==="ACTIVE"&&c.med===null&&!c.incident_blocked&&!c.exclusive_elsewhere&&!c.guest_conflict&&!c.guest_dates_reserved,
    reason:c.incident_blocked?"TEMPORARILY_UNAVAILABLE":c.med!==null?"INJURED":
       c.person_status!=="ACTIVE"?"INACTIVE":
      c.guest_conflict?"FOUNDING_GUEST_CONFLICT":c.guest_dates_reserved?"NO_DATES":c.exclusive_elsewhere?"EXCLUSIVE_ELSEWHERE":rights.reason,
    medicalWeeksRemaining:c.med===null?null:
      c.med-week,
     remainingDates:c.guest?null:c.remaining_dates,expiresWeekIndex:c.guest?null:c.expires_week_index,
     appearanceFee:c.appearance_fee===null?null:Number(c.appearance_fee)+Number(c.loan_fee??0),
     creativeControl:c.creative_control,
    workingConnections:Array.isArray(c.working_connections)?c.working_connections:[]};
  });
  const pairs=withPairing&&talent.length&&week>0?await tx.query<{
   person_id:string;other_id:string;meetings:number;last_week:number;average_execution:number}>(`
   WITH own_shows AS MATERIALIZED (
    SELECT done.show_id FROM ppw_completed_shows done
    WHERE done.world_id=$1 AND done.promotion_id=$2
     AND ${weekDateRangeSql("done","greatest(0,$3::integer-12)","$3::integer-1")}
     AND NOT EXISTS(SELECT 1 FROM ppw_world_update_runs unfinished
      WHERE unfinished.world_id=done.world_id AND unfinished.year=done.year
       AND unfinished.week=done.week AND unfinished.state='ACTIVE')
    ORDER BY done.year DESC,done.week DESC,done.show_id LIMIT 36
   ), recent AS (
    SELECT pair.person_a_id,pair.person_b_id,pair.week_index,pair.execution_quality
    FROM own_shows show
    JOIN ppw_singles_working_pair_appearances pair ON pair.world_id=$1 AND pair.show_id=show.show_id
    WHERE pair.person_a_id=ANY($4::text[]) OR pair.person_b_id=ANY($4::text[])
   ), summaries AS (
    SELECT sides.person_id,sides.other_id,count(DISTINCT recent.week_index)::integer AS meetings,
     max(recent.week_index) AS last_week,round(avg(recent.execution_quality))::integer AS average_execution
    FROM recent CROSS JOIN LATERAL (VALUES
     (recent.person_a_id,recent.person_b_id),(recent.person_b_id,recent.person_a_id)) sides(person_id,other_id)
    WHERE sides.person_id=ANY($4::text[])
    GROUP BY sides.person_id,sides.other_id
   )
   SELECT person_id,other_id,meetings,last_week,average_execution FROM (
    SELECT summaries.*,row_number() OVER(PARTITION BY person_id ORDER BY last_week DESC,other_id) AS ord
    FROM summaries
   ) ranked WHERE ord<=8 ORDER BY person_id,ord
  `,[id.worldId,id.promotionId,week,talent.map(p=>p.personId)]):[];
  const last=page.at(-1);
  return {talent,...(pairs.length?{pairings:pairs}:{}),cursor:rows.length>limit&&last?{
   name:last.name!,personId:last.person_id,contractId:last.contract_id}:null};
 });
}
export async function saveShowCardMatches(pool:TransactionPool,input:SaveCardEditorInput){
 const execute=cardWriter(input,"PLAYER");
 return applyWorldCommand(pool,{
  worldId:input.worldId,playerId:input.playerId,requestId:input.requestId,
  expectedRevision:input.expectedRevision,requiresOpenWeek:true,
  commandType:"SAVE_SHOW_CARD_MATCHES",execute,
 });
}

/** A suggestion runs all ordinary checks up to the write boundary.
 * Only the frozen server batch may submit a missing card after the deadline. */
export function cardWriter(input:SaveCardEditorInput,mode:"PLAYER"|"PREVIEW"|"LOCK"){
 if(!Array.isArray(input.matches)||input.matches.length<1||
  input.matches.length>100||!Array.isArray(input.runningOrder)||
  input.runningOrder.length<1||input.runningOrder.length>100)
  throw new Error("Card must include 1–100 booked matches/slots");
 const matches=input.matches.map(m=>{
  if(!m||!validId(m.slotId))throw new Error("Invalid match slot ID");
  if(m.programmeId!==undefined&&m.programmeId!==null&&!validId(m.programmeId))
   throw new Error("Invalid match story link");
  return {slotId:m.slotId,payload:normalizeBookableMatch(m.payload),
   programmeId:m.programmeId??null};
 });
 if(input.segments!==undefined&&(!Array.isArray(input.segments)||
  input.segments.length>100))throw new Error("Invalid segment card");
 const authored=input.segments?.map(s=>{
  if(!s||!validId(s.slotId)||!s.payload||typeof s.payload!=="object"||
   Array.isArray(s.payload))throw new Error("Invalid segment card slot");
  const p=s.payload as Record<string,unknown>;
  const participants=readCardParticipants(p);
  if(s.programmeId!==undefined&&s.programmeId!==null&&!validId(s.programmeId))
   throw new Error("Invalid angle programme");
  if(["STABLE_INVITATION","STABLE_EXIT","STABLE_RECONCILIATION"].includes(String(p.kind))&&
   (typeof p.stableId!=="string"||!validId(p.stableId)))
   throw new Error("Book a stable before creating a faction story");
  if(["STABLE_INVITATION","STABLE_RECONCILIATION"].includes(String(p.kind))&&
   !["ACCEPTED","REJECTED"].includes(String(p.stableDecision)))
   throw new Error("Script the wrestler's faction decision");
  return {slotId:s.slotId,programmeId:s.programmeId??null,
   payload:buildBookedSegmentPayload({
   slotId:s.slotId,position:0,kind:p.kind as SegmentKind,
   actorIds:p.actorIds as string[],targetIds:p.targetIds as string[],
   ...(p.targetPresence===undefined?{}:{targetPresence:p.targetPresence as "MENTIONED"|"ON_SCREEN"}),
   outcome:p.outcome as SegmentOutcome,
   ...(p.durationMinutes===undefined?{}:{durationMinutes:p.durationMinutes as number}),
   ...(p.videoPurpose===undefined?{}:{videoPurpose:p.videoPurpose as VideoPurpose}),
   ...(p.creativeBeat===undefined?{}:{creativeBeat:p.creativeBeat as SegmentCreativeBeat}),
   ...(p.scene===undefined?{}:{scene:p.scene as AngleScene}),
    ...(p.scriptedActions===undefined?{}:{scriptedActions:p.scriptedActions as import("../domain/angle-sequence.js").AuthoredAngleAction[]}),
   ...(p.specialMoment===undefined?{}:{specialMoment:p.specialMoment as SpecialMomentSku}),
   ...(p.sourceMatchSlotId===undefined?{}:{sourceMatchSlotId:p.sourceMatchSlotId as string}),
   ...(p.turnTargetAlignment===undefined?{}:{
    turnTargetAlignment:p.turnTargetAlignment as "FACE"|"HEEL"|"TWEENER"}),
   ...(p.stableId===undefined?{}:{stableId:p.stableId as string}),
   ...(p.stableDecision===undefined?{}:{
    stableDecision:p.stableDecision as "ACCEPTED"|"REJECTED"}),
   ...(p.vacatedChampionshipId===undefined?{}:{
    vacatedChampionshipId:p.vacatedChampionshipId as string}),
  },participants)};
 });
 const submitted=new Set(matches.map(x=>x.slotId));
 if(submitted.size!==matches.length)throw new Error("Duplicate match slot");
 if(authored&&(new Set(authored.map(s=>s.slotId)).size!==authored.length||
  authored.some(s=>submitted.has(s.slotId))))
  throw new Error("Duplicate card slot");
 if(input.runningOrder.some(x=>!validId(x))||
  new Set(input.runningOrder).size!==input.runningOrder.length||
  matches.some(m=>!input.runningOrder.includes(m.slotId)))
  throw new Error("Incomplete running order");
 const booked=matches.flatMap(m=>m.payload.participants);
 if(new Set(booked.map(p=>p.personId)).size!==booked.length)
  throw new Error("Wrestler may appear in only one match on a card");
 // Run-ins consume signed appearances, validated through the existing
 // bounded bulk contract lookup rather than an extra Neon query.
 const runIns=matches.flatMap(m=>{
  const spot=readBookedInterference(m.payload);
  if(!spot)return [];
  if(!spot.contractId)throw new Error("Choose the run-in wrestler's signed agreement before saving");
  return [{personId:spot.personId,contractId:spot.contractId}];
 });
 return async (tx:SqlRows)=>{
   const show=await readShowScope(tx,input);
   if((!show.booking_open&&mode!=="LOCK")||!show.within_window||show.status!=="DRAFT")
    throw new Error("Show is not an editable draft in the advance booking window");
   const current=boundedSlots(await tx.query<SlotRow>(
    "SELECT slot_id,position,kind,payload FROM ppw_card_slots"+
    " WHERE world_id=$1 AND draft_id=$2 ORDER BY position LIMIT 101",
    [input.worldId,input.showId]));
   if(mode!=="PLAYER"&&(current.length||show.lock_ready_fingerprint))throw Error("Existing card preserved");
   const existingSegments=current.filter(s=>s.kind==="SEGMENT");
   const segments=authored??existingSegments.map(s=>({
    slotId:s.slot_id,payload:s.payload
   }));
   const usedMinutes=matches.reduce((n,m)=>n+m.payload.plannedLengthMinutes+afterBellMinutes(m.payload.afterBell),0)+
    segments.reduce((n,a)=>n+angleDuration(a.payload),0);
   const programme=programmeFor(show);
   if(programme.limitMinutes!==null&&usedMinutes>programme.limitMinutes)
    throw new Error("Show exceeds the "+programme.limitMinutes+"-minute "+
     (programme.format==="TV"?"TV slot":"running-time limit"));
   if(matches.length+segments.length>100||
    input.runningOrder.length!==matches.length+segments.length)
    throw new Error("Show card slot capacity exceeded");
   const expected=new Set([...submitted,...segments.map(s=>s.slotId)]);
   if(input.runningOrder.some(id=>!expected.has(id))||
    new Set(input.runningOrder).size!==expected.size)
    throw new Error("Running order must include each match and segment exactly once");
   // Pure authoritative check against this controlled card; no new SQL read.
   validatePostMatchLinks(matches,segments,input.runningOrder);
   const opportunityMatches=matches.filter(m=>m.payload.titleOpportunityId);
   if(opportunityMatches.length&&!show.is_current_week)
    throw new Error("Choose the current week for a title opportunity match");
   if(new Set(opportunityMatches.map(m=>m.payload.titleOpportunityId)).size!==opportunityMatches.length)
    throw new Error("An opportunity may appear only once on a show");
   for(const m of opportunityMatches){
    const before=m.payload.titleOpportunityAfterSlotId;
    if(before&&(!submitted.has(before)||input.runningOrder.indexOf(m.slotId)!==input.runningOrder.indexOf(before)+1))
     throw new Error("Book the cash-in immediately after its authorised match");
   }
   await verifyFactionWarRosters(tx,input,matches);
   // A double turn belongs to a real active two-person tag team, not an
   // arbitrary pair selected in the UI. Verify all planned turns in one read.
   const turnPairs=segments.flatMap(s=>{
    const scene=s.payload as {kind?:string;actorIds?:string[]};
    return scene.kind==="TURN"&&Array.isArray(scene.actorIds)&&
     scene.actorIds.length===2?[{slotId:s.slotId,
      personA:scene.actorIds[0]!,personB:scene.actorIds[1]!}]:[];
   });
   if(turnPairs.length){
    const confirmed=await tx.query<{slot_id:string}>([
     "SELECT pair.slot_id FROM jsonb_to_recordset($2::jsonb)",
     "AS pair(slot_id text,person_a text,person_b text)",
     "WHERE EXISTS(SELECT 1 FROM ppw_tag_teams team",
     "JOIN ppw_tag_team_members first ON first.world_id=team.world_id",
     "AND first.team_id=team.team_id AND first.active",
     "JOIN ppw_tag_team_members second ON second.world_id=team.world_id",
     "AND second.team_id=team.team_id AND second.active",
     "WHERE team.world_id=$1 AND team.status='ACTIVE'",
     "AND first.person_id=pair.person_a AND second.person_id=pair.person_b",
     "AND (SELECT count(*) FROM ppw_tag_team_members all_members",
     "WHERE all_members.world_id=team.world_id",
     "AND all_members.team_id=team.team_id AND all_members.active)=2)"
    ].join(" "),[input.worldId,JSON.stringify(turnPairs.map(t=>({
     slot_id:t.slotId,person_a:t.personA,person_b:t.personB
    })))]);
    if(confirmed.length!==turnPairs.length)
     throw new Error("Both turning wrestlers must belong to the same active tag team");
   }

   const linkedIds=[...new Set([
    ...(authored?.flatMap(s=>s.programmeId?[s.programmeId]:[])??[]),
    ...matches.flatMap(m=>m.programmeId?[m.programmeId]:[])
   ])];
   if(linkedIds.length>100)throw new Error("Too many linked programmes");
   if(linkedIds.length){
    const active=await tx.query<{programme_id:string}>(
     "SELECT programme_id FROM ppw_programmes WHERE world_id=$1 AND promotion_id=$2"+
     " AND status='ACTIVE' AND programme_id=ANY($3::text[])",
     [input.worldId,input.promotionId,linkedIds]);
    if(active.length!==linkedIds.length)
     throw new Error("Only active promotion programmes may be booked");
   }
   const stableIds=[...new Set(authored?.flatMap(s=>
    s.payload.stableId?[s.payload.stableId]:[])??[])];
   if(stableIds.length){
    const active=await tx.query<{stable_id:string}>([
     "SELECT stable_id FROM ppw_stables WHERE world_id=$1",
     "AND promotion_id=$2 AND status='ACTIVE' AND stable_id=ANY($3::text[])"
    ].join(" "),[input.worldId,input.promotionId,stableIds]);
    if(active.length!==stableIds.length)
     throw new Error("Faction angle must refer to an active owned stable");
   }
   // A purchased spectacle is account-owned, not promotion-owned. Verify
   // entitlements inside the same authoritative card-save transaction.
   // Generic angles take no extra Neon read.
   const moments=[...new Set(segments.flatMap(s=>
    s.payload&&typeof s.payload==="object"&&!Array.isArray(s.payload)&&
    typeof (s.payload as {specialMoment?:unknown}).specialMoment==="string"?
     [(s.payload as {specialMoment:string}).specialMoment]:[]))];
   if(moments.length){
    if(moments.length>8||moments.some(s=>!specialMomentBySku(s)))
     throw new Error("Unknown Special Moment");
    const owned=await tx.query<{sku:string}>(
     "SELECT sku FROM ppw_kp_entitlements WHERE player_id=$1 AND sku=ANY($2::text[])",
     [input.playerId,moments]);
    if(owned.length!==moments.length)
     throw new Error("Unlock each Special Moment with Kayfabe Points before booking it");
   }
   const appearances=uniqueShowAppearances([
    ...booked,...runIns,...appearancesFromSlots(segments.map(s=>s.payload))]);
   if(appearances.length>100)throw new Error("Show exceeds 100 unique wrestlers");
   const ids=appearances.map(p=>p.personId),contracts=appearances.map(p=>p.contractId);
   const week=(show.year-1)*52+show.week-1;
   const announcements=authored?.filter(s=>s.payload.scene?.purpose==="ANNOUNCE_TITLE_OPPORTUNITY");
   if(announcements?.length){
    const scene=announcements[0]!.payload;
    if(announcements.length!==1||scene.actorIds.length!==1||scene.targetIds.length||
     !["PROMO","INTERVIEW"].includes(scene.kind)||scene.outcome!=="HAPPENS")
     throw new Error("Use one wrestler in a completed promo or interview to announce their own title opportunity.");
    scene.announcedTitlePromiseId=await validatePublicCareerAnnouncement(
     tx,input.worldId,input.promotionId,scene.actorIds[0]!,week);
   }
   const promoVacancies=authored?.filter(s=>s.payload.scene?.purpose==="VACATE_CHAMPIONSHIP"||s.payload.vacatedChampionshipId!==undefined)??[];
   if(promoVacancies.length){
    const slotPosition=new Map(input.runningOrder.map((slotId,index)=>[slotId,index]));
    const vacatedIds:string[]=[];
    for(const item of promoVacancies){
     const scene=item.payload;
     if(scene.scene?.purpose!=="VACATE_CHAMPIONSHIP"||!scene.vacatedChampionshipId||
      !["PROMO","INTERVIEW"].includes(scene.kind)||scene.outcome!=="HAPPENS")
      throw new Error("Use a completed promo or interview with an explicit championship selection to vacate a title.");
     if(vacatedIds.includes(scene.vacatedChampionshipId))
      throw new Error("A championship can only be vacated once on a card.");
     vacatedIds.push(scene.vacatedChampionshipId);
     const promoPos=slotPosition.get(item.slotId)??-1;
     const matchForTitle=matches.find(m=>m.payload.championshipId===scene.vacatedChampionshipId);
     if(matchForTitle&&(slotPosition.get(matchForTitle.slotId)??-1)>promoPos)
      throw new Error("A championship match cannot be booked after a segment that vacates the same title.");
    }
    const heldRows=await tx.query<{championship_id:string;current_reign_id:string|null;champion_people:string[]}>([
     `SELECT c.championship_id,c.current_reign_id,${reignPeopleSql("r")} AS champion_people`,
     "FROM ppw_championships c LEFT JOIN ppw_championship_reigns r",
     "ON r.world_id=c.world_id AND r.promotion_id=c.promotion_id",
     "AND r.championship_id=c.championship_id AND r.reign_id=c.current_reign_id AND r.status='ACTIVE'",
     "WHERE c.world_id=$1 AND c.promotion_id=$2 AND c.status='ACTIVE' AND c.championship_id=ANY($3::text[])"
    ].join(" "),[input.worldId,input.promotionId,vacatedIds]);
    if(heldRows.length!==vacatedIds.length)
     throw new Error("Only an active championship in your promotion may be vacated.");
    const heldById=new Map(heldRows.map(row=>[row.championship_id,row]));
    for(const item of promoVacancies){
     const titleId=item.payload.vacatedChampionshipId!;
     const held=heldById.get(titleId)!;
     const promoPos=slotPosition.get(item.slotId)??-1;
     const earlierTitleMatch=matches.find(m=>m.payload.championshipId===titleId&&
      (slotPosition.get(m.slotId)??-1)<promoPos);
     const actors=new Set(item.payload.actorIds);
     const holdsNow=held.current_reign_id!==null&&held.champion_people.some(id=>actors.has(id));
     const competesEarlier=earlierTitleMatch!==undefined&&
      earlierTitleMatch.payload.participants.some(p=>actors.has(p.personId));
     if(!holdsNow&&!competesEarlier)
      throw new Error("The reigning champion must appear as the speaker to vacate that championship.");
    }
   }
   const rows=appearances.length?await tx.query<ContractRow>([
    "SELECT booked.person_id,booked.contract_id,p.name,p.booking_division,p.manager_only,guest.pact_id IS NOT NULL AS guest,guest.invasion,",
    "c.promotion_id AS contract_promotion_id,p.career_stage,p.biological_age,p.career_experience,",
    "coalesce(identity.persona->>'gimmickId',p.portable_gimmick_id) AS effective_gimmick_id,",
    "(SELECT ex.until_week_index FROM ppw_rivalry_exiles ex WHERE ex.world_id=$1 AND ex.promotion_id=$2 AND ex.person_id=booked.person_id AND ex.returned_show_id IS NULL AND ex.until_week_index>=$5 ORDER BY ex.until_week_index DESC LIMIT 1) AS exiled_until,",
    "EXISTS(SELECT 1 FROM ppw_wrestler_stake_outcomes u WHERE u.world_id=$1 AND u.person_id=booked.person_id AND u.kind='UNMASKED') AS already_unmasked,",
    "EXISTS(SELECT 1 FROM ppw_contracts other_h JOIN ppw_promotion_controls pc ON pc.world_id=other_h.world_id AND pc.promotion_id=other_h.promotion_id AND pc.active WHERE other_h.world_id=$1 AND other_h.person_id=booked.person_id AND other_h.promotion_id<>$2 AND other_h.status='SIGNED' AND other_h.expires_week_index>=$5) AS other_human_contract,",
    "(SELECT c2.championship_id FROM ppw_championships c2 JOIN ppw_championship_reigns r2 ON (r2.world_id,r2.promotion_id,r2.championship_id,r2.reign_id)=(c2.world_id,c2.promotion_id,c2.championship_id,c2.current_reign_id) AND r2.status='ACTIVE' WHERE c2.world_id=$1 AND c2.promotion_id=$2 AND c2.status='ACTIVE' AND (r2.person_id=booked.person_id OR EXISTS(SELECT 1 FROM ppw_tag_team_members tm WHERE tm.world_id=r2.world_id AND tm.team_id=r2.team_id AND tm.person_id=booked.person_id AND tm.active)) LIMIT 1) AS held_title_id,",
    "(SELECT c2.name FROM ppw_championships c2 JOIN ppw_championship_reigns r2 ON (r2.world_id,r2.promotion_id,r2.championship_id,r2.reign_id)=(c2.world_id,c2.promotion_id,c2.championship_id,c2.current_reign_id) AND r2.status='ACTIVE' WHERE c2.world_id=$1 AND c2.promotion_id=$2 AND c2.status='ACTIVE' AND (r2.person_id=booked.person_id OR EXISTS(SELECT 1 FROM ppw_tag_team_members tm WHERE tm.world_id=r2.world_id AND tm.team_id=r2.team_id AND tm.person_id=booked.person_id AND tm.active)) LIMIT 1) AS held_title_name,",
    "(SELECT a.cleared_week_index FROM ppw_medical_absences a WHERE a.world_id=$1 AND a.person_id=booked.person_id AND a.status='ACTIVE' AND a.injured_week_index<$5 AND a.cleared_week_index>$5 LIMIT 1) AS med,",
    `${incidentRestrictedSql("$1","booked.person_id","$5")} AS incident_blocked,`,
    "p.status AS person_status,COALESCE(renewal.terms->>'family',c.family) AS family,c.status,",
    "CASE WHEN renewal.terms IS NOT NULL THEN c.expires_week_index+1 ELSE c.start_week_index END AS start_week_index,",
    "CASE WHEN renewal.terms IS NOT NULL THEN c.expires_week_index+(renewal.terms->>'termWeeks')::integer ELSE c.expires_week_index END AS expires_week_index,",
    "CASE WHEN renewal.terms IS NOT NULL THEN CASE WHEN renewal.terms->>'family'='EXCLUSIVE' THEN NULL ELSE (renewal.terms->>'dateEntitlement')::integer END ELSE c.remaining_dates END AS remaining_dates,",
    `${foundingGuestOnCardSql("c","$2")} AS founding_guest,`,
    `${foundingGuestConflictSql("$1","booked.person_id","$5","$7")} AS guest_conflict,`,
    `${foundingDateUnavailableSql("c","$7")} AS guest_dates_reserved,`,
    `NOT ${foundingHomeActiveSql("c","$5")} OR EXISTS(SELECT 1 FROM ppw_contracts other WHERE`,
    "other.world_id=$1 AND other.person_id=booked.person_id",
    "AND other.promotion_id<>c.promotion_id AND other.status='SIGNED'",
    `AND other.family='EXCLUSIVE' AND other.expires_week_index>=$5 AND ${otherExclusiveSql("c","other")})`,
    "AS exclusive_elsewhere",
    "FROM unnest($3::text[],$4::text[]) AS booked(person_id,contract_id)",
    "LEFT JOIN ppw_contracts c ON c.world_id=$1",
    "AND c.person_id=booked.person_id AND c.contract_id=booked.contract_id",
    `AND (c.promotion_id=$2 OR ($6 AND ${guestRightExistsSql("c","$2","$5","$7")}) OR EXISTS (`,
    "SELECT 1 FROM ppw_wrestler_promotion_affiliations a",
    "JOIN ppw_promotions target ON target.world_id=a.world_id",
    "AND target.promotion_id=a.promotion_id",
    "WHERE a.world_id=c.world_id AND a.person_id=c.person_id",
    "AND a.promotion_id=$2 AND a.basis='PARENT_COMPANY'",
    "AND target.parent_promotion_id=c.promotion_id))",
    `LEFT JOIN LATERAL (${guestRightSql("c","$2","$5","$7")}) guest ON c.promotion_id<>$2 AND $6`,
    "LEFT JOIN LATERAL (SELECT r.proposed_terms AS terms FROM ppw_contract_renewal_proposals r WHERE r.world_id=c.world_id AND r.contract_id=c.contract_id AND r.status='ACCEPTED' AND $5 BETWEEN c.expires_week_index+1 AND c.expires_week_index+(r.proposed_terms->>'termWeeks')::integer ORDER BY r.proposal_id LIMIT 1) renewal ON TRUE",
    "LEFT JOIN ppw_people p ON p.world_id=$1 AND p.person_id=booked.person_id",
    "LEFT JOIN ppw_portable_personas identity ON identity.world_id=$1 AND identity.person_id=booked.person_id",
   ].join(" "),[input.worldId,input.promotionId,ids,contracts,week,show.is_current_week,input.showId]):[];
   if(rows.length!==appearances.length)
    throw new Error("Incomplete contract lookup for booked show");
   const byContract=new Map(rows.map(r=>[r.person_id+"\0"+r.contract_id,r]));
   const exiledPeople=new Map(rows.filter(r=>r.exiled_until!=null&&r.exiled_until>=week).map(r=>[r.person_id,r]));
   if(exiledPeople.size){
    const blockedInMatch=[...matches.flatMap(m=>m.payload.participants),...runIns].find(p=>exiledPeople.has(p.personId));
    if(blockedInMatch){
     const ex=exiledPeople.get(blockedInMatch.personId)!;
     throw new Error((ex.name??"This wrestler")+" lost a Loser Leaves Town match and cannot wrestle here until Year "+
      (1+Math.floor((ex.exiled_until!+1)/52))+" Week "+(1+((ex.exiled_until!+1)%52))+
      " (or until brought back through a Return scene).");
    }
    const blockedInSegment=segments.find(s=>{
     const segPayload=s.payload as {scene?:{purpose?:string}};
     if(segPayload.scene?.purpose==="SURPRISE_RETURN")return false;
     return appearancesFromSlots([s.payload]).some(p=>exiledPeople.has(p.personId));
    });
    if(blockedInSegment){
     const offender=appearancesFromSlots([blockedInSegment.payload]).find(p=>exiledPeople.has(p.personId))!;
     const ex=exiledPeople.get(offender.personId)!;
     throw new Error((ex.name??"This wrestler")+" is exiled from this promotion under Loser Leaves Town. Only a Return scene can bring them back early.");
    }
   }
   for(const appearance of appearances){
    const c=byContract.get(appearance.personId+"\0"+appearance.contractId);
    if(c?.guest_dates_reserved)throw Error("All available guest dates are used or reserved. Release a confirmed date or replace them.");
    if(c?.guest_conflict)throw Error((c.name??"This wrestler")+" has a confirmed booking or needs a travel day. Change the show date or replace them in this slot.");
    if(c?.incident_blocked)throw Error("This wrestler is temporarily unavailable for the selected booking week");
    if(c?.med!==null&&
       c?.med!==undefined)
      throw new Error("Injured wrestler is not medically cleared to perform");
    if(!c||c.person_status!=="ACTIVE"||c.exclusive_elsewhere||
     !contractAvailability({family:c.family as "ONE_OFF"|"LIMITED_NON_EXCLUSIVE"|"EXCLUSIVE",
      status:c.status as "SIGNED",remainingDates:c.remaining_dates,
      startWeekIndex:c.start_week_index??undefined,
      expiresWeekIndex:c.expires_week_index??-1,
      currentWeekIndex:week}).available)
     throw new Error((c?.name??"This wrestler")+
       " lacks current contract rights for Week "+show.week+
       ". Re-select them in the talent picker to use a current signed agreement.");
   }
   await titleOpportunityDefenders(tx,input,week,opportunityMatches.flatMap(({slotId,payload})=>
    payload.titleOpportunityDefence?[{id:payload.titleOpportunityId!,slotId,
     people:payload.participants.map(person=>person.personId)}]:[]));
   const pactGuests=new Set(rows.filter(r=>r.guest&&!r.founding_guest).map(r=>r.person_id));
   const foundingGuests=new Set(rows.filter(r=>r.founding_guest).map(r=>r.person_id));
   // MPR11.8 owner rule: a founding guest may work any match and any angle
   // during the temporary contract's term. Date and term limits still apply
   // above. Talent-loan (pact) guests keep their agreed rights below.
   void foundingGuests;
   const guests=pactGuests;
   if(guests.size&&(
    segments.some(s=>appearancesFromSlots([s.payload]).some(p=>guests.has(p.personId))&&
      !["PROMO","INTERVIEW","CHALLENGE","CONFRONTATION","CELEBRATION","INTERRUPTION"].includes(
       String((s.payload as {kind?:unknown}).kind)))||
    runIns.some(p=>guests.has(p.personId)&&!byContract.get(p.personId+"\0"+p.contractId)?.invasion)||
    matches.some(m=>(
      (m.payload.championshipId&&m.payload.participants.some(p=>pactGuests.has(p.personId)))||
      ((m.payload.titleOpportunityId||m.payload.tournamentId||m.payload.afterBell==="BEATDOWN"||m.payload.matchStakes)&&
       m.payload.participants.some(p=>guests.has(p.personId)))))))
    throw Error("Guest dates support non-title matches and promotional angles. After-bell attacks, turns, run-ins, higher-stakes matches and tournament bouts require other rights.");
   if([...matches.flatMap(match=>match.payload.participants),...runIns]
    .some(person=>byContract.get(person.personId+"\0"+person.contractId)?.manager_only))
    throw new Error("Wrestling managers can appear in angles. Select wrestlers for the match.");
   for(const m of matches){
    const divisions=new Set(m.payload.participants.map(x=>
     byContract.get(x.personId+"\0"+x.contractId)?.booking_division));
    if(divisions.size!==1||
     !["MEN","WOMEN"].includes([...divisions][0]??""))
     throw new Error("Mixed or missing booking division in match");
    const stakes=m.payload.matchStakes;
    if(stakes){
     const sideA=m.payload.sides[0]?.participants[0];
     const sideB=m.payload.sides[1]?.participants[0];
     const atRisk=stakes.kind==="CAREER_ON_THE_LINE"?
      (stakes.atRiskSide==="A"?[sideA!]:stakes.atRiskSide==="B"?[sideB!]:[sideA!,sideB!]):
      [sideA!,sideB!];
     for(const pick of atRisk){
      const c=byContract.get(pick.personId+"\0"+pick.contractId)!;
      const who=c.name??"This wrestler";
      if(c.guest||c.founding_guest)
       throw new Error(who+" is a loaned or guest wrestler and cannot be placed in a higher-stakes match.");
      if(stakes.kind!=="HAIR_VS_HAIR"&&(c.contract_promotion_id!==input.promotionId||c.family!=="EXCLUSIVE"))
       throw new Error(who+" must hold an exclusive contract with your promotion for this stipulation.");
      if((stakes.kind==="CAREER_ON_THE_LINE"||stakes.kind==="MASK_VS_MASK")&&c.other_human_contract)
       throw new Error(who+" is contracted to another player's promotion and cannot be retired or unmasked here.");
      if((stakes.kind==="LOSER_LEAVES_TOWN"||stakes.kind==="CAREER_ON_THE_LINE")&&
       c.held_title_id&&c.held_title_id!==m.payload.championshipId)
       throw new Error(who+" holds the "+(c.held_title_name??"championship")+". Defend or vacate it before putting their roster spot or career on the line.");
      if(stakes.kind==="CAREER_ON_THE_LINE"&&!isVeteranForCareerStakes({
       careerStage:c.career_stage,biologicalAge:c.biological_age,careerExperience:c.career_experience}))
       throw new Error("Career on the Line is only available for veteran wrestlers ("+who+" is not a veteran).");
      if(stakes.kind==="MASK_VS_MASK"&&(!isMaskedGimmick(c.effective_gimmick_id)||c.already_unmasked))
       throw new Error("Mask vs Mask requires two currently masked wrestlers ("+who+" does not wear a mask).");
     }
    }
   }
   // Only the controlled promotion's active championships may be booked.
   // The original title champion must be in the bout. A vacant title may
   // crown a winner through verified canonical World resolution instead.
   const titleMatches=matches.filter(m=>m.payload.championshipId!==undefined);
   const contenderMatches=matches.filter(m=>m.payload.contenderStakes!==undefined);
   if(titleMatches.length||contenderMatches.length){
    const titleIds=titleMatches.map(m=>m.payload.championshipId!);
    if(new Set(titleIds).size!==titleIds.length)
     throw new Error("A title may be contested only once on a card");
    const contenderTitleIds=contenderMatches.map(m=>m.payload.contenderStakes!.championshipId);
    if(new Set(contenderTitleIds).size!==contenderTitleIds.length)
     throw new Error("Only one No. 1 contender match per championship may be booked on a card");
    const allCheckedTitleIds=[...new Set([...titleIds,...contenderTitleIds])];
    const storyCommitTitleIds=[...new Set([
     ...titleMatches.filter(m=>m.payload.storyClause).map(m=>m.payload.championshipId!),
     ...contenderTitleIds,
    ])];
    const titleRows=await tx.query<{other_card:boolean;story:StoryRecord|null;championship_id:string;division:string;
     person_id:string|null;team_id:string|null;champion_people:string[];booking_division:"MEN"|"WOMEN"|null;
     interim_people:string[];cycle_open:boolean;unify_by_week_index:number|null;heritage_rule:HeritageRule|null}>([
     `SELECT ${openStorySql} AS story,c.championship_id,c.division,c.booking_division,r.person_id,r.team_id,c.heritage_rule,`,
     `EXISTS(SELECT FROM ppw_booking_drafts d JOIN ppw_card_slots other USING(world_id,draft_id)
       WHERE d.world_id=c.world_id AND d.promotion_id=c.promotion_id AND d.year=$4 AND d.week=$5
        AND d.draft_id<>$6 AND d.status IN ('DRAFT','SUBMITTED') AND other.kind='MATCH'
        AND ((other.payload->>'championshipId'=c.championship_id
         AND (other.payload ? 'storyClause' OR c.championship_id=ANY($7::text[])))
         OR other.payload->'contenderStakes'->>'championshipId'=c.championship_id)) AS other_card,`,
     reignPeopleSql("r")+" AS champion_people,"+reignPeopleSql("interim")+" AS interim_people,",
     "(cycle.opened_week_index IS NOT NULL) AS cycle_open,cycle.unify_by_week_index",
     "FROM ppw_championships c LEFT JOIN ppw_championship_reigns r",
     "ON r.world_id=c.world_id AND r.promotion_id=c.promotion_id",
     "AND r.championship_id=c.championship_id AND r.reign_id=c.current_reign_id",
     "AND r.status='ACTIVE'",
     activeInterimJoin,
     "WHERE c.world_id=$1 AND c.promotion_id=$2 AND c.status='ACTIVE'",
     "AND c.championship_id=ANY($3::text[])"
    ].join(" "),[input.worldId,input.promotionId,allCheckedTitleIds,show.year,show.week,input.showId,storyCommitTitleIds]);
    if(titleRows.length!==allCheckedTitleIds.length)
     throw new Error("Title must belong to the active promotion");
    const byTitle=new Map(titleRows.map(t=>[t.championship_id,t]));
    for(const m of titleMatches){
     const title=byTitle.get(m.payload.championshipId!)!;
     const layout=readCanonicalMatchLayout(m.payload);
     if(title.other_card)throw Error("Use a single title match this week when agreeing a story condition.");
     const {storyClause:clause,storyOverride}=m.payload;
     const active=title.story&&week<=title.story.due?title.story:null;
     if(clause&&(active||title.person_id!==clause.championId||title.cycle_open))
      throw Error("Choose the current champion and resolve any existing story commitment.");
     if(clause&&contenderTitleIds.includes(m.payload.championshipId!))
      throw Error("Cannot combine a title story condition with a No. 1 contender match for the same championship on one card.");
     const restricted=active?.kind==="LAST_CHANCE"&&!m.payload.championshipContest&&
      m.payload.participants.some(p=>p.personId===active.personId);
     if(storyOverride!==(restricted?active!.id:undefined))
      throw Error("Review the last chance. An early title rematch costs one point of promotion trust once it airs.");
     const ruleError=championshipRuleError(title.heritage_rule,m.payload);
     if(ruleError)throw new Error(ruleError);
     const kind=m.payload.championshipContest;
     if(kind&&!show.is_current_week)throw new Error("Choose the current week to book interim stakes");
     validateInterimContest({lineal:title.champion_people,interim:title.interim_people,
      cycleOpen:title.cycle_open,unifyByWeekIndex:title.unify_by_week_index},
      layout.sides.map(side=>side.participants.map(person=>person.personId)),kind,week);
     const bookedDivisions=new Set(m.payload.participants.map(person=>
      byContract.get(person.personId+"\0"+person.contractId)?.booking_division));
     if(title.booking_division&&
      (bookedDivisions.size!==1||!bookedDivisions.has(title.booking_division)))
      throw new Error("This championship is restricted to its "+title.booking_division.toLowerCase()+"'s division");
     if(title.division==="SINGLES"){
      if(layout.family!=="INDIVIDUAL"||layout.sides.length<2||
       layout.sides.length>4||layout.ruleset==="ELIMINATION"||
       (!kind&&title.person_id&&!m.payload.participants.some(x=>x.personId===title.person_id)))
       throw new Error("A singles title requires 2–4 wrestlers including its champion");
     }else if(title.division==="TAG"){
      if(layout.family!=="TEAMS"||layout.sides.length<2||
       layout.sides.length>6||
       layout.sides.some(side=>side.participants.length!==2)||
       (!kind&&title.team_id&&!layout.sides.some(side=>
        side.participants.map(x=>x.personId).sort().join("|")===
        [...title.champion_people].sort().join("|"))))
       throw new Error("A tag title needs 2–6 pairs, including the reigning team");
     }else throw new Error("Unsupported championship division");
    }
    for(const m of contenderMatches){
     const stakes=m.payload.contenderStakes!;
     const title=byTitle.get(stakes.championshipId)!;
     if(title.division!=="SINGLES")
      throw new Error("No. 1 contender matches are available for singles championships.");
     if(!title.person_id||title.cycle_open)
      throw new Error("A No. 1 contender match requires an active, non-vacant championship with no open interim unification.");
     if(title.other_card)
      throw new Error("Another card this week already sets contender or story terms for this championship.");
     const active=title.story&&week<=title.story.due?title.story:null;
     if(active)
      throw new Error("Resolve the existing championship commitment before booking a No. 1 contender match.");
     if(m.payload.participants.some(p=>p.personId===title.person_id))
      throw new Error("The reigning champion cannot compete in a No. 1 contender match for their own title.");
     const bookedDivisions=new Set(m.payload.participants.map(person=>
      byContract.get(person.personId+"\0"+person.contractId)?.booking_division));
     if(title.booking_division&&
      (bookedDivisions.size!==1||!bookedDivisions.has(title.booking_division)))
      throw new Error("This championship is restricted to its "+title.booking_division.toLowerCase()+"'s division");
    }
    await assertTitleOpportunities(tx,input,week,titleMatches.flatMap(({payload})=>{
     if(!payload.titleOpportunityId)return [];
     if(!show.is_current_week)throw new Error("Choose the current week to redeem a title opportunity");
     const champion=byTitle.get(payload.championshipId!)!.person_id;
     const challenger=payload.participants.find(person=>person.personId!==champion);
     if(!champion||!challenger)throw new Error("A title opportunity needs an eligible reigning champion");
     return [{id:payload.titleOpportunityId,championshipId:payload.championshipId!,
      challengerId:challenger.personId}];
    }));
   }
   // Original PPW automatically ties a booked bout to an active rivalry
   // only when its two sides fit exactly one orientation of that feud.
   // Fetch all promotion-owned sides ONCE, never once per wrestler or match.
   const programmePeople=await tx.query<{
    programme_id:string;championship_id:string|null;person_id:string;side:"A"|"B";
    programme_format:"RIVALRY"|"SOLO"|"RELATIONSHIP"|"FACTION"}>([
    // The original Programme authority is the side-ref roster, including
    // expanded tag memberships. The legacy participant projection can be
    // absent in imported/rerolled Worlds; don't silently lose match links.
    "SELECT r.programme_id,r.side,p.programme_format,p.championship_id,",
    "CASE WHEN r.ref_kind='PERSON' THEN r.ref_id ELSE tm.person_id END AS person_id",
    "FROM ppw_programme_side_refs r",
    "JOIN ppw_programmes p ON p.world_id=r.world_id",
    "AND p.promotion_id=r.promotion_id AND p.programme_id=r.programme_id",
    "LEFT JOIN ppw_tag_teams t ON t.world_id=r.world_id",
    "AND t.team_id=r.ref_id AND r.ref_kind='TEAM'",
    "LEFT JOIN ppw_tag_team_members tm ON tm.world_id=r.world_id",
    "AND tm.team_id=r.ref_id AND tm.active",
    "WHERE r.world_id=$1 AND r.promotion_id=$2 AND p.status='ACTIVE'",
    "AND (r.ref_kind='PERSON' OR (t.status='ACTIVE' AND tm.person_id IS NOT NULL))",
    "ORDER BY r.programme_id,person_id LIMIT 601"
   ].join(" "),[input.worldId,input.promotionId]);
   if(programmePeople.length>600)throw new Error("Too many active programme members");
   if(authored)validateProgrammeAngleLinks(authored.filter(s=>s.programmeId).map(s=>({
    slotId:s.slotId,programmeId:s.programmeId!,
    personIds:s.payload.participants.map(p=>p.personId)
   })),programmePeople.map(p=>({programmeId:p.programme_id,personId:p.person_id,side:p.side})));
   const automaticMatchLinks=inferProgrammeMatchLinks(matches.flatMap(m=>{
     // Tournament brackets are independent of unrelated active feuds.
     if(m.payload.tournamentId)return [];
    const layout=readCanonicalMatchLayout(m.payload);
    return layout.sides.length===2?[{
     slotId:m.slotId,sideA:layout.sides[0]!.participants.map(p=>p.personId),
     sideB:layout.sides[1]!.participants.map(p=>p.personId),
    }]:[];
   }),programmePeople.map(p=>({programmeId:p.programme_id,
    personId:p.person_id,side:p.side})));
   for(const {payload,slotId} of matches){
    const clause=payload.storyClause;
    if(clause&&!automaticMatchLinks.some(l=>l.slotId===slotId&&l.programmeId===clause.programmeId&&
      programmePeople.some(p=>p.programme_id===l.programmeId&&p.programme_format==="RIVALRY"&&
       (!p.championship_id||p.championship_id===payload.championshipId))))
     throw Error("A title condition needs the two opponents in the active title programme.");
   }
    const explicitMatchLinks=validateNonRivalMatchLinks(matches.flatMap(m=>{
     if(!m.programmeId)return [];
     const layout=readCanonicalMatchLayout(m.payload);
     return [{slotId:m.slotId,programmeId:m.programmeId,
      personIds:layout.sides.flatMap(side=>side.participants.map(p=>p.personId)),
      tournament:Boolean(m.payload.tournamentId)}];
    }),programmePeople.map(p=>({programmeId:p.programme_id,
     personId:p.person_id,side:p.side,programmeFormat:p.programme_format})));
    const programmeMatchLinks=mergeProgrammeMatchLinks(
     automaticMatchLinks,explicitMatchLinks);
   const result={showId:input.showId,matchCount:matches.length,
    segmentCount:segments.length,slotCount:input.runningOrder.length,performers:appearances.length,
    preparedForLock:false};
   if(mode==="PREVIEW")return result;
   // Clear stale programme references and shift slot positions in one SQL
   // round trip, keeping the established 15-query booking transfer budget.
   await tx.query([
    "WITH removed_links AS (",
    "DELETE FROM ppw_programme_match_activities",
    "WHERE world_id=$1 AND promotion_id=$2 AND draft_id=$3",
    "AND (kind='MATCH' OR ($4::boolean AND kind='SEGMENT')) RETURNING slot_id)",
    "UPDATE ppw_card_slots SET position=position+10000",
    "WHERE world_id=$1 AND draft_id=$3"
   ].join(" "),[input.worldId,input.promotionId,input.showId,authored!==undefined]);
   const order=new Map(input.runningOrder.map((id,i)=>[id,i]));
   // Retired and retained match IDs are disjoint, just as for angle writes.
   // Preserve the position-shift barrier above; no overlapping CTE writes.
   const inserted=await tx.query<{slot_id:string}>([
    "WITH removed AS (",
    "DELETE FROM ppw_card_slots WHERE world_id=$1 AND draft_id=$2",
    "AND kind='MATCH' AND NOT(slot_id=ANY($4::text[])) RETURNING slot_id",
    "), saved AS (",
    "INSERT INTO ppw_card_slots(world_id,draft_id,slot_id,position,kind,payload)",
    "SELECT $1,$2,x.slot_id,x.position,'MATCH',x.payload FROM",
    "jsonb_to_recordset($3::jsonb) AS x(slot_id text,position integer,payload jsonb)",
    "ON CONFLICT(world_id,draft_id,slot_id) DO UPDATE",
    "SET position=EXCLUDED.position,payload=EXCLUDED.payload RETURNING slot_id",
    ") SELECT slot_id FROM saved"
   ].join(" "),[input.worldId,input.showId,
    JSON.stringify(matches.map(m=>({slot_id:m.slotId,position:order.get(m.slotId)!,
     payload:m.payload}))),matches.map(m=>m.slotId)]);
   if(inserted.length!==matches.length)throw new Error("Incomplete match card write");
   if(authored!==undefined){
    // Replace retired angles and upsert the new ones atomically in ONE query.
    // Both sets are disjoint: retained slot IDs cannot be deleted here.
    // This recovers the existing 15-query full-card save ceiling.
    const written=await tx.query<{slot_id:string}>([
     "WITH removed AS (",
     "DELETE FROM ppw_card_slots WHERE world_id=$1 AND draft_id=$2",
     "AND kind='SEGMENT' AND NOT(slot_id=ANY($4::text[]))",
     "RETURNING slot_id",
     "), saved AS (",
     "INSERT INTO ppw_card_slots(world_id,draft_id,slot_id,position,kind,payload)",
     "SELECT $1,$2,x.slot_id,x.position,'SEGMENT',x.payload FROM",
     "jsonb_to_recordset($3::jsonb) AS x(slot_id text,position integer,payload jsonb)",
     "ON CONFLICT(world_id,draft_id,slot_id) DO UPDATE",
     "SET position=EXCLUDED.position,kind='SEGMENT',payload=EXCLUDED.payload",
     "RETURNING slot_id",
     ") SELECT slot_id FROM saved"
    ].join(" "),[input.worldId,input.showId,
     JSON.stringify(authored.map(s=>({slot_id:s.slotId,position:order.get(s.slotId)!,
      payload:{...s.payload,position:order.get(s.slotId)!}}))),
     authored.map(s=>s.slotId)]);
    if(written.length!==authored.length)throw new Error("Incomplete segment write");
   }else if(segments.length){
    const moved=await tx.query<{slot_id:string}>([
     "UPDATE ppw_card_slots s SET position=x.position",
     "FROM jsonb_to_recordset($3::jsonb) AS x(slot_id text,position integer)",
     "WHERE s.world_id=$1 AND s.draft_id=$2 AND s.kind='SEGMENT'",
     "AND s.slot_id=x.slot_id RETURNING s.slot_id"
    ].join(" "),[input.worldId,input.showId,
     JSON.stringify(segments.map(s=>({
      slot_id:s.slotId,position:order.get(s.slotId)!})))]);
    if(moved.length!==segments.length)throw new Error("Incomplete segment running order");
   }
   // All referenced slots now exist. Write both types of programme links
   // in a single bounded batch, preserving legacy angle links if omitted.
   const links=[
    ...programmeMatchLinks.map(x=>({programme_id:x.programmeId,slot_id:x.slotId,kind:"MATCH"})),
    ...(authored??[]).flatMap(s=>s.programmeId?[{
     programme_id:s.programmeId,slot_id:s.slotId,kind:"SEGMENT"}]:[])
   ];
   if(links.length){
    const linked=await tx.query<{slot_id:string}>([
     "INSERT INTO ppw_programme_match_activities",
     "(world_id,promotion_id,programme_id,draft_id,slot_id,kind)",
     "SELECT $1,$2,x.programme_id,$3,x.slot_id,x.kind",
     "FROM jsonb_to_recordset($4::jsonb) AS x(programme_id text,slot_id text,kind text)",
     "RETURNING slot_id"
    ].join(" "),[input.worldId,input.promotionId,input.showId,JSON.stringify(links)]);
    if(linked.length!==links.length)throw new Error("Incomplete programme card links");
   }
   // Ordinary cards keep their existing Neon query budget. Only a newly
   // marked tournament match or a previously marked slot needs reservation SQL.
   const hadTournament=current.some(s=>s.kind==="MATCH"&&s.payload&&
    typeof s.payload==="object"&&!Array.isArray(s.payload)&&
    typeof (s.payload as Record<string,unknown>).tournamentId==="string");
   if(hadTournament||matches.some(m=>m.payload.tournamentId))
    await reserveBookedTournamentBouts(tx,input,matches);
   // Original ready-to-run confirmation cannot survive changed booking.
   await tx.query([
    "UPDATE ppw_booking_drafts SET revision=revision+1,",
    "lock_ready_by_player_id=NULL,lock_ready_fingerprint=NULL,",
    "booking_expected_demand=NULL,booking_ticket_yield=NULL,",
    "booking_snapshot_fingerprint=NULL",
    "WHERE world_id=$1 AND draft_id=$2 AND promotion_id=$3",
   ].join(" "),[input.worldId,input.showId,input.promotionId]);
   return result;
 };
}
import {verifyFactionWarRosters} from "./faction-development.js";
