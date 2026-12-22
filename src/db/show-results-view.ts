import {darkMatchResultSql,type DarkMatchResult} from "./dark-match.js";
import type {CrowdSign} from "../domain/rival-night.js";
import {hidesMysteryActor} from "../domain/segment-mystery.js";
import {privateMysteryChapterSql} from "./mystery-broadcast-sql.js";
import {headToHeadSql,headToHeadView} from "./head-to-head.js";
import type {HeadToHeadNight} from "../domain/head-to-head.js";
import {arenaSnapshot,certifiedCosmeticSql} from "./arena-snapshot.js";
import type {ArenaSnapshot} from "../domain/arena-style.js";
import {performedAngleStakes,type BroadcastAngleStakes} from "../domain/broadcast-stakes.js";
import type {RightHandCharacter} from "../domain/right-hand.js";
import {hasRightHandResultsSql} from "./right-hand.js";
import type {ShowDelivery} from "../domain/show-delivery.js";
import type {CustomPpvPoster} from "../domain/custom-ppv-poster.js";
import {sharedShowShareSql,sharedShowAmountsSql} from "./shared-show-finance.js";
import {publishedShowSql} from "./published-show-sql.js";
/** Controller-scoped results, composed from persisted World-authoritative receipts.
 * At most five bounded indexed reads; no World JSON, client scores or resimulation.
 */
import type {TransactionPool} from "./transaction.js";
import {weeklyHotTagThread,weeklyShowMomentSlot,validateWeeklyStoryCopy,type WeeklyStory} from "../domain/weekly-world-editorial.js";
import type {HotTagNewsPost} from "../domain/hot-tag-news.js";
import type {RoadAgentReport} from "../domain/road-agent-report.js";
import {readPostShowVoiceCopy,blendPostShowVoiceCopy,type PostShowVoiceCopy} from "../domain/postshow-voice-batch.js";
import {readMatchStipulation,stipulationLabel} from "../domain/match-stipulations.js";
import {matchStakesLabel,readMatchStakes,stakesTriggeredForLoser} from "../domain/match-stakes.js";
import type {GorillaShowLog} from "../domain/gorilla-position.js";
import {withSqlClient} from "./postgres.js";
import {validateCompletedShowReceipt,type CompletedShowReceipt}
 from "../domain/completed-show-receipt.js";
import type {CompletedSegmentStory} from "./completed-show-results.js";
import {readCardParticipants} from "../domain/card-participants.js";
import {readCanonicalMatchLayout} from "../domain/match-sides.js";
import {certifiedTeamNames,describeMatchFinish} from "../domain/show-match-story.js";
import {projectBroadcastIdentities,broadcastNameplate,type BroadcastIdentity}
 from "../domain/show-broadcast-personas.js";
import type {SegmentConsequenceIntent} from "../domain/segment-consequences.js";
import {isAngleScene,isMysteryAttackPurpose,type AngleScene} from "../domain/angle-scene.js";
import {angleSequenceRoles,isAuthoredAngleSequence,type AuthoredAngleAction} from "../domain/angle-sequence.js";
import {describeAuthoredSegment} from "../domain/segment-results.js";
import type {AudienceResponse} from "../domain/audience-reaction.js";
import {parseVerifiedProgrammeBroadcast,type VerifiedProgrammeBroadcast}
 from "../domain/verified-programme-broadcast.js";
import {projectVerifiedBroadcastFallout,type BroadcastFallout,
 type RecordedMatchFalloutRow} from "../domain/verified-broadcast-fallout.js";
export interface CompletedMatchBroadcastContext{
 /** Locked card context, not an invented account of the match action. */
 finishProp?:import("../domain/bookable-match.js").FinishProp;
 refereeSpot?:import("../domain/bookable-match.js").RefereeSpot;
 format:string;intent:string;plannedMinutes:number|null;
 /** Canonical rules and base format for display, while older transcripts
  * retain their existing format field. */
 stipulatedRules?:{format:string;stipulation:string};
 isMainEvent?:boolean;
 sides:string[][];sideParticipants?:{personId:string;name:string}[][];
 teamNames?:readonly (string|null)[];
  winnerNames:string[];championshipContested:boolean;
  contenderStakes?:{championshipName:string;weeks:number;earned:boolean};
  matchStakes?:{kind:import("../domain/match-stakes.js").MatchStakesKind;label:string;
   loserName?:string;triggered:boolean;atRiskSide?:import("../domain/match-stakes.js").StakesRiskSide};
}
export interface CompletedAngleContext{
 actorNames:string[];targetNames:string[];stakes?:BroadcastAngleStakes;
 /** Canonical booking controls whether the named target appears on camera. */
 targetPresence?:"MENTIONED"|"ON_SCREEN"|null;
 videoPurpose:string|null;stableDecision:"ACCEPTED"|"REJECTED"|null;
 turnTargetAlignment:string|null;
 /** Exact manager-authored turn direction, not implied wrestler history. */
 turnPresentation?:string|null;
 scene?:AngleScene|null;
 /** Certified return facts when the returning performer qualified from history or cleared injury. */
 certifiedReturn?:import("../domain/segment-return.js").CertifiedSegmentReturn&{personName:string};
 /** True when this segment aired with a hidden attacker whose identity must stay private. */
 mysteryAttack?:true;
 /** Certified mystery attacker reveal facts when an open mystery attack was exposed. */
 certifiedReveal?:import("../domain/segment-mystery.js").CertifiedMysteryReveal&{attackerName:string;victimName:string};
 /** Existing promotion owner or management label when an authority ruling airs. */
 authorityName?:string;
 /** The validated filmed sequence, not a speculative post-show narrative. */
 scriptedActions?:readonly AuthoredAngleAction[];
}
export interface ShowResultEntry{
 slotId:string;position:number;type:"MATCH"|"SEGMENT";
 headline:string;summary:string;crowdResponse:number;
 outcome:string;actorIds:string[];targetIds:string[];
 intent?:SegmentConsequenceIntent|null;
 matchContext?:CompletedMatchBroadcastContext;
 fallout?:BroadcastFallout;
 segmentKind?:string;
 /** Certified on-screen delivery, distinct from spectator response. */
 segmentRatingStars?:number;
 segmentMinutes?:number;
 segmentContext?:CompletedAngleContext;
 segmentEditorial?:true;
 audienceReaction?:AudienceResponse;
 managerSupport?:import("../domain/completed-show-receipt.js").CompletedSegmentReceipt["managerSupport"];
 ringsideManager?:{personId:string;name:string};
 performerIdentities?:BroadcastIdentity[];
 /** Programme history as it stood when this broadcast occurred. */
 programmeChapters?:VerifiedProgrammeBroadcast[];
}
export interface CompletedWeekShow{
 showId:string;year:number;week:number;showName:string;
 bookingClass?:"REGULAR"|"PREMIUM";broadcastFormat?:"TV"|"PPV";
}
type ShowCareerBreakthrough={personId:string;name:string;slotId:string};
export interface CompletedShowView {
 arenaSnapshot?:ArenaSnapshot;
 pressProgress?:{answered:number;dismissed:boolean};
 broadcastDate?:string;
 showId:string;year:number;week:number;crowdResponse:number;
 showName?:string;bookingClass?:"REGULAR"|"PREMIUM";
 resultsSkin?:"TERRITORY_TV"|"FIGHT_NIGHT"|"UNDERGROUND_ZINE"|"RETRO_BOOKER_02"|null;
 promotionName?:string;broadcastPackage?:string|null;
 /** Owned named PPV branding takes precedence over account-wide Results Skin. */
 eventPosterStyle?:string|null;
 customPoster?:CustomPpvPoster&{promotionId:string};
 careerBreakthroughs?:ShowCareerBreakthrough[];
 hasRightHandReview?:boolean;
 assistantCharacter?:RightHandCharacter;
 instructedExpiries?:{personId:string;name:string}[];
 matchCount:number;angleCount:number;entries:ShowResultEntry[];staffReport?:RoadAgentReport|null;
 weekShows?:CompletedWeekShow[];
 /** One saved event-time 20B bundle; never triggers generation when read. */
 shortform?:PostShowVoiceCopy|null;
 /** The same public thread as World News, attached only to an exact show slot. */
 weeklyPublicThreads?:{slotId:string;posts:HotTagNewsPost[]}[];
 audience?:{format:"TV"|"PPV";householdRating:number|null;
  estimatedViewers:number|null;ppvBuys:number|null;
  ratingsWarChange?:number|null;ratingsWarOpponents?:number|null}|null;
 /** MPR12 4.1: the other human's weekly show on the same broadcast day. */
 headToHead?:HeadToHeadNight;
 /** Signs other players held up at this show. */
 /** The one match before the broadcast. Only its own promoter sees this. */
 darkMatch?:DarkMatchResult;
 crowdSigns?:{promotionName:string;sign:CrowdSign}[];
 gorillaLog?:GorillaShowLog|null;
 /** Certified event P&L; appearance fees were charged separately during World resolution. */
 economics?:{attendance:number;gateRevenue:string;ppvRevenue?:string;venueCost:string;
  bookedDemand?:number;
  attendanceBasis?:{venueCapacity:number;competitiveDemand:number};
  programmeDelivery?:ShowDelivery;
  productionCost:string;travelCost:string;appearanceFees:string;
  merchandiseGross?:string;merchandiseCost?:string;
  totalCost:string;netResult:string;incrementalCash:string}|null;
}
const human=(v:string)=>v.toLowerCase().replaceAll("_"," ")
 .replace(/(^|\s)\S/g,c=>c.toUpperCase());
export async function readCompletedShowView(
 pool:TransactionPool,input:{worldId:string;playerId:string;
  promotionId:string;showId:string},
 publishedOnly=false,
):Promise<CompletedShowView>{
 if(!Object.values(input).every(x=>typeof x==="string"&&x.trim()&&x.length<=200))
  throw new Error("Invalid results scope");
 return withSqlClient(pool,async tx=>{
  const rows=await tx.query<{receipt_json:unknown;arena_snapshot:unknown;show_name:string|null;
    press_progress?:CompletedShowView["pressProgress"]|null;
    booking_class:"REGULAR"|"PREMIUM";results_skin:string|null;broadcast_package:string|null;
    event_poster_style:string|null;custom_poster:CustomPpvPoster|null;
    audience_format:string|null;tv_household_rating:string|null;
    estimated_viewers:string|null;ppv_buys:string|null;
    ratings_war_base_rating:string|null;ratings_war_opponents:number|null;
    promotion_name:string;staff_report:RoadAgentReport|null;
    gorilla_log:GorillaShowLog|null;
    attendance:number|null;booked_demand:number|null;gate_revenue:string|null;ppv_revenue?:string|null;venue_cost:string|null;
    attendance_basis:{venueCapacity:number;competitiveDemand:number}|null;programme_delivery:ShowDelivery|null;
    production_cost:string|null;travel_cost:string|null;
    merchandise_gross:string|null;merchandise_cost:string|null;
    appearance_fees:string|null;total_cost:string|null;
    net_result:string|null;incremental_cash:string|null;
    shortform_json:unknown|null;shortform_state:string|null;
    career_breakthroughs:ShowCareerBreakthrough[]|null;
    week_shows:CompletedWeekShow[]|null;has_right_hand_review:boolean|null;
    assistant_character:RightHandCharacter|null;instructed_expiries:CompletedShowView["instructedExpiries"]|null;
    weekly_threads:{story:WeeklyStory;copy:unknown}[]|null;
    crowd_signs:{promotionName:string;sign:CrowdSign}[]|null;dark_match:DarkMatchResult|null;
    head_to_head:{promotionName:string;showName:string;crowd:number|string;rating:number|string|null;entries:(number|string)[]|null}|null}>(`
   SELECT c.receipt_json,d.show_name,d.booking_class,c.arena_snapshot,
    ${certifiedCosmeticSql("skin")} AS results_skin,
    ${publishedOnly?`CASE WHEN d.booking_class='PREMIUM' THEN (
     SELECT jsonb_build_object('answered',count(*) FILTER(WHERE a.question_id<>'DISMISSED'),
      'dismissed',coalesce(bool_or(a.question_id='DISMISSED'),false))
     FROM ppw_premium_media_scrum_answers a WHERE a.world_id=c.world_id AND a.promotion_id=$3
      AND a.show_id=c.show_id AND a.player_id=$2) END AS press_progress,`:""}
    ${hasRightHandResultsSql("c","$2","$3")} AS has_right_hand_review,
    CASE WHEN c.promotion_id=$3 THEN (
     SELECT character FROM ppw_right_hand_preferences
     WHERE world_id=c.world_id AND promotion_id=$3 AND player_id=$2
    ) END AS assistant_character,
    ${publishedOnly?`CASE WHEN c.promotion_id=$3 THEN (
     SELECT jsonb_agg(to_jsonb(departure) ORDER BY departure.name,departure."personId") FROM (
      SELECT person.person_id AS "personId",person.name
      FROM ppw_ledger_events event JOIN ppw_people person ON person.world_id=event.world_id
       AND person.person_id=event.payload->>'personId'
      JOIN ppw_contract_expiry_instructions instruction ON instruction.world_id=event.world_id
       AND instruction.promotion_id=$3 AND instruction.owner_player_id=$2
       AND instruction.contract_id=event.payload->>'contractId'
       AND instruction.source_start_week_index=(event.payload->>'startWeekIndex')::integer
      WHERE (event.world_id,event.year,event.week)=(c.world_id,c.year,c.week)
       AND event.event_type='CONTRACT_EXPIRY_INSTRUCTION_FULFILLED'
       AND event.payload->>'promotionId'=$3 AND event.payload->>'ownerPlayerId'=$2
      ORDER BY person.name,person.person_id LIMIT 4
     ) departure) END`:"NULL"} AS instructed_expiries,
    ${certifiedCosmeticSql("poster")} AS event_poster_style,
    CASE WHEN custom_art.asset_id IS NOT NULL
     THEN jsonb_build_object('id',custom_art.asset_id,'fit',custom_art.fit) END AS custom_poster,
    ${certifiedCosmeticSql("package")} AS broadcast_package,
    CASE WHEN shared.show_id IS NULL THEN identity.name ELSE anchor.name||' & '||partner.name END AS promotion_name,
    economics.audience_format,economics.tv_household_rating::text,
    economics.estimated_viewers::text,economics.ppv_buys::text,
    economics.ratings_war_base_rating::text,economics.ratings_war_opponents,
    economics.attendance,economics.programme_delivery,
    ${sharedShowAmountsSql("economics")},
    CASE WHEN d.lock_ready_by_player_id IS NOT NULL AND d.booking_expected_demand=economics.expected_demand
     THEN economics.expected_demand END AS booked_demand,
    (SELECT jsonb_build_object('venueCapacity',receipt.payload->'venueCapacity',
      'competitiveDemand',receipt.payload->'competitiveDemand')
     FROM ppw_ledger_events receipt
     WHERE economics.show_id IS NOT NULL AND receipt.world_id=c.world_id AND receipt.year=c.year
      AND receipt.week=c.week AND receipt.event_type='SHOW_EVENT_ECONOMICS'
      AND receipt.payload->>'showId'=c.show_id AND receipt.payload->>'promotionId'=c.promotion_id
      AND receipt.payload ? 'venueCapacity' LIMIT 1) AS attendance_basis,
    (SELECT jsonb_agg(to_jsonb(moment) ORDER BY moment.name,moment."personId")
     FROM (
      SELECT person.person_id AS "personId",person.name,event.payload->>'slotId' AS "slotId"
      FROM ppw_ledger_events event JOIN ppw_people person ON person.world_id=event.world_id
       AND person.person_id=event.payload->>'personId'
      WHERE event.world_id=c.world_id AND event.year=c.year AND event.week=c.week
       AND event.event_type='CAREER_BREAKTHROUGH' AND event.payload->>'showId'=c.show_id
       AND event.payload->>'promotionId'=c.promotion_id
      ORDER BY event.event_id LIMIT 3
     ) moment) AS career_breakthroughs,
    CASE WHEN c.promotion_id=$3 THEN report.analysis_json END AS staff_report,
    CASE WHEN c.promotion_id=$3 THEN gorilla.log_json END AS gorilla_log,
    voices.copy_json AS shortform_json,
    voices.state AS shortform_state,
    public_threads.threads AS weekly_threads,
    ${publishedOnly?`(SELECT jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
     'showId',sibling.show_id,'year',c.year,'week',c.week,
     'showName',coalesce(sibling.show_name,CASE WHEN sibling.booking_class='PREMIUM'
      THEN 'Premium event' ELSE 'Weekly show' END),
     'bookingClass',sibling.booking_class,'broadcastFormat',sibling.audience_format))
     ORDER BY sibling.show_day NULLS LAST,sibling.show_id)
     FROM (
      SELECT own.show_id,draft.show_name,draft.booking_class,draft.show_day,commercial.audience_format
      FROM ppw_completed_shows own
      JOIN ppw_booking_drafts draft ON draft.world_id=own.world_id
       AND draft.promotion_id=own.promotion_id AND draft.draft_id=own.show_id
      LEFT JOIN ppw_show_economics commercial ON commercial.world_id=own.world_id
       AND commercial.promotion_id=own.promotion_id AND commercial.show_id=own.show_id
      WHERE own.world_id=c.world_id AND (own.promotion_id=$3 OR own.show_id=c.show_id)
       AND own.year=c.year AND own.week=c.week
      ORDER BY draft.show_day NULLS LAST,own.show_id LIMIT 12
     ) sibling)`:"NULL"} AS week_shows,
    ${publishedOnly?headToHeadSql("c","d","economics","shared","$2","$3"):"NULL"} AS head_to_head,
    ${publishedOnly?darkMatchResultSql("c","$3"):"NULL"} AS dark_match,
    (SELECT jsonb_agg(jsonb_build_object('promotionName',holder.name,'sign',raised.sign) ORDER BY raised.raised_at,holder.promotion_id)
     FROM ppw_crowd_signs raised JOIN ppw_promotions holder USING(world_id,promotion_id)
     WHERE (raised.world_id,raised.show_id)=(c.world_id,c.show_id)) AS crowd_signs
   FROM ppw_completed_shows c
   LEFT JOIN LATERAL (
    SELECT jsonb_agg(jsonb_build_object('story',jsonb_build_object(
     'id',s.story_key,'year',s.year,'week',s.week,'desk',s.desk,'certainty',s.certainty,
     'promotionId',s.promotion_id,'promotionName',s.promotion_name,'title',s.title,
     'summary',s.summary,'sourceKind',s.source_kind),'copy',w.copy_json->s.story_key)
     ORDER BY s.story_key) AS threads
    FROM ppw_weekly_world_editorial w
    JOIN ppw_world_news_items s ON s.world_id=w.world_id AND s.year=w.year AND s.week=w.week
    WHERE w.world_id=c.world_id AND w.year=c.year AND w.week=c.week AND w.state='READY'
     AND s.show_id=c.show_id AND s.promotion_id=c.promotion_id AND s.desk='OFFICIAL'
     AND w.copy_json ? s.story_key
     AND NOT EXISTS(SELECT 1 FROM ppw_world_update_runs r JOIN ppw_worlds phase ON phase.world_id=r.world_id
      WHERE r.world_id=w.world_id AND r.year=w.year AND r.week=w.week AND r.state='ACTIVE' AND phase.phase='UPDATING')
   ) public_threads ON true
   LEFT JOIN ppw_postshow_voice_batches voices ON
    voices.world_id=c.world_id AND voices.promotion_id=c.promotion_id
    AND voices.show_id=c.show_id AND voices.player_id=$2
    AND voices.receipt_digest=c.receipt_digest
    AND voices.state IN ('READY','FAILED')
   LEFT JOIN ppw_kp_results_skins skin ON skin.player_id=$2
   LEFT JOIN ppw_kp_broadcast_packages bpack ON bpack.player_id=$2
   LEFT JOIN ppw_staff_show_reports report
    ON report.world_id=c.world_id AND report.show_id=c.show_id
   LEFT JOIN ppw_gorilla_show_logs gorilla
    ON gorilla.world_id=c.world_id AND gorilla.show_id=c.show_id
   JOIN ppw_booking_drafts d ON d.world_id=c.world_id AND d.draft_id=c.show_id
   LEFT JOIN ppw_ppv_poster_assets custom_art ON custom_art.world_id=c.world_id
    AND custom_art.show_id=c.show_id AND custom_art.asset_id=c.custom_poster_id AND custom_art.state='ATTACHED'
   LEFT JOIN ppw_show_economics economics ON economics.world_id=c.world_id
    AND economics.show_id=c.show_id AND economics.promotion_id=c.promotion_id
   LEFT JOIN ppw_kp_series_posters series_art ON
    series_art.world_id=d.world_id AND series_art.promotion_id=d.promotion_id
    AND series_art.series_id=d.show_series_id AND series_art.player_id=$2
   LEFT JOIN ppw_shared_supershows shared ON shared.world_id=c.world_id
    AND shared.show_id=c.show_id AND shared.status='CERTIFIED'
   ${sharedShowShareSql("c","shared","$3")}
   JOIN ppw_promotions identity ON identity.world_id=c.world_id
    AND identity.promotion_id=$3
   LEFT JOIN ppw_promotions anchor ON anchor.world_id=c.world_id AND anchor.promotion_id=shared.promotion_a
   LEFT JOIN ppw_promotions partner ON partner.world_id=c.world_id AND partner.promotion_id=shared.promotion_b
   JOIN ppw_promotion_controls p ON p.world_id=c.world_id
    AND p.promotion_id=$3 AND p.player_id=$2 AND p.active
   JOIN ppw_memberships m ON m.world_id=p.world_id
    AND m.player_id=p.player_id AND m.status='ACTIVE'
   WHERE c.world_id=$1 AND (c.promotion_id=$3 OR shared.promotion_b=$3) AND c.show_id=$4
    ${publishedOnly?`AND EXISTS(SELECT 1 FROM ppw_worlds w WHERE w.world_id=c.world_id
     AND ${publishedShowSql("c","w")})` : ""}`,
   [input.worldId,input.playerId,input.promotionId,input.showId]);
  if(rows.length!==1)throw new Error("Completed show unavailable to this controller");
  const receipt=validateCompletedShowReceipt(rows[0]!.receipt_json as CompletedShowReceipt);
  const slots=await tx.query<{slot_id:string;kind:string;position:number;payload:unknown}>(`
   SELECT slot_id,kind,position,payload FROM ppw_card_slots
   WHERE world_id=$1 AND draft_id=$2 ORDER BY position LIMIT 101`,
   [input.worldId,input.showId]);
  if(slots.length>100)throw new Error("Completed card exceeds slot capacity");
  const ids=[...new Set(slots.flatMap(s=>{
   const participants=readCardParticipants(s.payload).map(p=>p.personId);
   const raw=s.payload as Record<string,unknown>;
   const spot=raw.interference as Record<string,unknown>|undefined;
   if(s.kind==="MATCH"&&spot&&typeof spot.personId==="string")
    participants.push(spot.personId);
   // A booked finish cheater must belong to the card; older slots may
   // omit the identity, in which case we must not invent one.
   if(s.kind==="MATCH"&&typeof raw.cheatingWrestlerId==="string")
    participants.push(raw.cheatingWrestlerId);
   return participants;
  }))];
  if(ids.length>200)throw new Error("Completed card exceeds talent capacity");
  const peopleIds=[...new Set([...ids,...receipt.segments.flatMap(segment=>
   segment.managerSupport?[segment.managerSupport.managerId]:[])])];
  const people=peopleIds.length?await tx.query<{person_id:string;name:string;
   portable_gimmick_id:string|null;persona_record:unknown|null}>(`
   SELECT p.person_id,p.name,p.portable_gimmick_id,
    COALESCE(historical.previous_persona,
     CASE WHEN identity.introduced_week_index<=$3 THEN identity.persona ELSE NULL END)
    AS persona_record
   FROM ppw_people p LEFT JOIN ppw_portable_personas identity
    ON identity.world_id=p.world_id AND identity.person_id=p.person_id
   LEFT JOIN LATERAL (
    SELECT h.previous_persona FROM ppw_portable_persona_history h
    WHERE h.world_id=p.world_id AND h.person_id=p.person_id
     AND h.started_week_index<=$3 AND h.ended_week_index>$3
    ORDER BY h.revision DESC LIMIT 1
   ) historical ON TRUE
   WHERE p.world_id=$1 AND p.person_id=ANY($2::text[])`,
   [input.worldId,peopleIds,(receipt.year-1)*52+receipt.week-1]):[];
  const identities=projectBroadcastIdentities(people.map(p=>({
   personId:p.person_id,name:p.name,portableGimmickId:p.portable_gimmick_id??null,
   personaRecord:p.persona_record??null,
  })));
  const names=new Map(people.map(p=>[p.person_id,p.name]));
  const name=(id:string)=>broadcastNameplate(id,identities,
   names.get(id)??"Unknown wrestler");
  const personaFor=(ids:readonly string[])=>ids.flatMap(id=>{
   const persona=identities.get(id);return persona?[persona]:[];
  });
  // Fifth bounded read. Match evidence, settled title contests and saved
  // career injuries share a single indexed scan; no per-bout round-trips.
  const falloutRows=receipt.matches.length?await tx.query<RecordedMatchFalloutRow>(`
   SELECT m.match_id,e.evidence_json,
    CASE cc.contest_kind WHEN 'INTERIM' THEN 'Interim '||championship.name
     WHEN 'UNIFICATION' THEN championship.name||' Unification' ELSE championship.name END AS championship_name,
    cc.title_changed,
    cc.championship_id,championship.division AS championship_division,
    contender_title.name AS contender_championship_name,
    (cs.payload->'contenderStakes'->>'weeks')::integer AS contender_weeks,
    COALESCE(winner.name,winner_team.name) AS title_winner_name,
    COALESCE(prior_person.name,prior_team.name) AS title_prior_holder_name,
    facts.rating_stars AS report_rating_stars,
    facts.execution_quality AS report_execution_quality,
    facts.chemistry_modifier AS report_chemistry_modifier,
    facts.finish_cheater_person_id AS report_finish_cheater_person_id,
    facts.actual_minutes AS report_actual_minutes,
    facts.linked_programmes AS report_linked_programmes,
    facts.programme_signal AS report_programme_signal,
    COALESCE(facts.injuries_json,medical.injuries,'[]'::jsonb) AS injuries
   FROM ppw_completed_show_matches m
   LEFT JOIN ppw_card_slots cs
    ON cs.world_id=m.world_id AND cs.draft_id=m.show_id AND cs.slot_id=m.match_id
   LEFT JOIN ppw_championships contender_title
    ON contender_title.world_id=m.world_id
     AND contender_title.promotion_id=$3
     AND contender_title.championship_id=cs.payload->'contenderStakes'->>'championshipId'
   LEFT JOIN ppw_completed_match_report_facts facts
    ON facts.world_id=m.world_id AND facts.show_id=m.show_id
    AND facts.match_id=m.match_id
   LEFT JOIN ppw_completed_match_evidence e
    ON e.world_id=m.world_id AND e.show_id=m.show_id AND e.match_id=m.match_id
   LEFT JOIN ppw_championship_contests cc
    ON cc.world_id=m.world_id AND cc.show_id=m.show_id AND cc.slot_id=m.match_id
   LEFT JOIN ppw_championships championship
    ON championship.world_id=cc.world_id
     AND championship.promotion_id=cc.promotion_id
     AND championship.championship_id=cc.championship_id
   LEFT JOIN ppw_people winner ON winner.world_id=cc.world_id
     AND winner.person_id=cc.winner_person_id
   LEFT JOIN ppw_tag_teams winner_team ON winner_team.world_id=cc.world_id
     AND winner_team.team_id=cc.winner_team_id
   LEFT JOIN ppw_championship_reigns prior ON prior.world_id=cc.world_id
     AND prior.promotion_id=cc.promotion_id
     AND prior.championship_id=cc.championship_id AND prior.reign_id=cc.prior_reign_id
   LEFT JOIN ppw_people prior_person ON prior_person.world_id=prior.world_id
     AND prior_person.person_id=prior.person_id
   LEFT JOIN ppw_tag_teams prior_team ON prior_team.world_id=prior.world_id
     AND prior_team.team_id=prior.team_id
   LEFT JOIN LATERAL (
    SELECT jsonb_agg(jsonb_build_object('person_id',inj.person_id,
      'injury_severity',inj.injury_severity,
      'injury_weeks_out',inj.injury_weeks_out) ORDER BY inj.person_id) AS injuries
    FROM (
     SELECT person_id,injury_severity,injury_weeks_out
      FROM ppw_tag_match_career_effects
      WHERE world_id=m.world_id AND show_id=m.show_id AND match_id=m.match_id
       AND injury_severity IS NOT NULL
     UNION ALL
     SELECT person_id,injury_severity,injury_weeks_out
      FROM ppw_individual_field_career_effects
      WHERE world_id=m.world_id AND show_id=m.show_id AND match_id=m.match_id
       AND injury_severity IS NOT NULL
    ) inj
   ) medical ON TRUE
   WHERE m.world_id=$1 AND m.show_id=$2
   ORDER BY m.position LIMIT 101`,
   [input.worldId,input.showId,input.promotionId]):[];
  if(falloutRows.length>100)throw new Error("Historic match evidence exceeds show capacity");
  const byFallout=new Map(falloutRows.map(row=>[row.match_id,row]));
  if(byFallout.size!==falloutRows.length||
   falloutRows.length!==receipt.matches.length)
   throw new Error("Completed match evidence disagrees with results ledger");
  // One existing fifth bounded read carries both certified angle stories
  // and completed programme links. Prior context is twelve weeks *before*
  // this show's week, with no later results, and is indexed per programme.
  // We never fetch the entire World or make per-match network requests.
  const stories=await tx.query<{source:"STORY"|"PROGRAMME";
   slot_id:string;story_json:unknown;programme_context:unknown}>([
   "SELECT 'STORY'::text AS source,slot_id,story_json,",
   "NULL::jsonb AS programme_context FROM ppw_completed_show_segments",
   "WHERE world_id=$1 AND show_id=$2",
   "UNION ALL",
   "SELECT 'PROGRAMME'::text AS source,activity.slot_id,",
   "NULL::jsonb AS story_json,jsonb_build_object(",
   "'programmeId',activity.programme_id,",
   "'programmeFormat',programme.programme_format,",
   "'sideA',coalesce(sides.side_a,'Side A'),",
   "'sideB',coalesce(sides.side_b,CASE WHEN programme.programme_format='RIVALRY'",
   "THEN 'Unassigned opponent' ELSE '' END),",
   "'precedingMatches',past.matches,",
   "'precedingAngles',past.angles,",
   "'previousWinner',past.last_winner,",
   "'previousMatchWeek',past.last_match_week,",
   "'previousChapter',past.last_chapter,",
   "'currentWinner',activity.winner_side,'finaleCrowd',finale.resolved_crowd_response,",
   "'storyContinued',activity.story_continued,'goHome',activity.go_home_faceoff,",
   "'storyBeatLanded',EXISTS(SELECT 1 FROM ppw_programme_blueprint_rewards reward",
   "WHERE reward.world_id=activity.world_id AND reward.promotion_id=activity.promotion_id",
   "AND reward.programme_id=activity.programme_id AND reward.show_id=activity.show_id",
   "AND reward.slot_id=activity.slot_id AND reward.reward_impact IS NOT NULL)) AS programme_context",
   "FROM ppw_programme_resolved_activities activity",
   "JOIN ppw_programmes programme ON programme.world_id=activity.world_id",
   "AND programme.promotion_id=activity.promotion_id",
   "AND programme.programme_id=activity.programme_id",
   "LEFT JOIN ppw_programme_finales finale ON finale.world_id=activity.world_id",
   "AND finale.promotion_id=activity.promotion_id AND finale.programme_id=activity.programme_id",
   "AND finale.show_id=activity.show_id AND finale.slot_id=activity.slot_id",
   "AND finale.resolved_week_index=activity.week_index",
   "LEFT JOIN LATERAL (SELECT",
   "string_agg(coalesce(person.name,team.name,ref.ref_id),' & '",
   "ORDER BY ref.position) FILTER (WHERE ref.side='A') AS side_a,",
   "string_agg(coalesce(person.name,team.name,ref.ref_id),' & '",
   "ORDER BY ref.position) FILTER (WHERE ref.side='B') AS side_b",
   "FROM ppw_programme_side_refs ref",
   "LEFT JOIN ppw_people person ON person.world_id=ref.world_id",
   "AND ref.ref_kind='PERSON' AND person.person_id=ref.ref_id",
   "LEFT JOIN ppw_tag_teams team ON team.world_id=ref.world_id",
   "AND ref.ref_kind='TEAM' AND team.team_id=ref.ref_id",
   "WHERE ref.world_id=activity.world_id AND ref.promotion_id=activity.promotion_id",
   "AND ref.programme_id=activity.programme_id) sides ON TRUE",
   "LEFT JOIN LATERAL (SELECT",
   "count(*) FILTER (WHERE prior.kind='MATCH')::integer AS matches,",
   "count(*) FILTER (WHERE prior.kind='SEGMENT')::integer AS angles,",
   "max(prior.week_index) FILTER (WHERE prior.kind='MATCH') AS last_match_week,",
   "(array_agg(jsonb_build_object('kind',prior.kind,'weekIndex',prior.week_index,'segmentKind',played.kind)",
   "ORDER BY prior.week_index DESC,prior_show.show_day DESC NULLS LAST,prior.show_id DESC,",
   "prior_slot.position DESC NULLS LAST,prior.slot_id DESC)",
   "FILTER (WHERE prior.kind='MATCH' OR played.slot_id IS NOT NULL))[1] AS last_chapter,",
   "(array_agg(prior.winner_side ORDER BY prior.week_index DESC,",
   "prior.show_id DESC,prior.slot_id DESC)",
   "FILTER (WHERE prior.kind='MATCH'))[1] AS last_winner",
   "FROM ppw_programme_resolved_activities prior",
   "LEFT JOIN ppw_booking_drafts prior_show ON prior_show.world_id=prior.world_id",
   "AND prior_show.draft_id=prior.show_id",
   "LEFT JOIN ppw_card_slots prior_slot ON prior_slot.world_id=prior.world_id",
   "AND prior_slot.draft_id=prior.show_id AND prior_slot.slot_id=prior.slot_id",
   "LEFT JOIN ppw_completed_show_segments played ON prior.kind='SEGMENT' AND played.world_id=prior.world_id",
   "AND played.show_id=prior.show_id AND played.slot_id=prior.slot_id AND played.authored_outcome='HAPPENS'",
   "WHERE prior.world_id=activity.world_id",
   "AND prior.promotion_id=activity.promotion_id",
   "AND prior.programme_id=activity.programme_id",
   "AND prior.week_index BETWEEN greatest(0,activity.week_index-12)",
   "AND activity.week_index-1) past ON TRUE",
   "WHERE activity.world_id=$1 AND activity.show_id=$2",
   "AND activity.promotion_id=$3",
   `AND NOT ${privateMysteryChapterSql({world:"activity.world_id",promotion:"activity.promotion_id",
    programme:"activity.programme_id",show:"activity.show_id",slot:"activity.slot_id",week:"activity.week_index"})}`,
   "ORDER BY source,slot_id LIMIT 401"
  ].join(" "),[input.worldId,input.showId,input.promotionId]);
  if(stories.length>400)throw new Error("Completed show story context exceeds capacity");
  const byStory=new Map(stories.filter(s=>s.source==="STORY").map(s=>[
   s.slot_id,s.story_json as CompletedSegmentStory|null]));
  const programmesBySlot=new Map<string,VerifiedProgrammeBroadcast[]>();
  for(const record of stories.filter(s=>s.source==="PROGRAMME")){
   const chapter=parseVerifiedProgrammeBroadcast(record.programme_context);
   const own=programmesBySlot.get(record.slot_id)??[];
   if(own.length>=8)throw new Error("Excess programme links for one settled slot");
   own.push(chapter);programmesBySlot.set(record.slot_id,own);
  }
  const bySlot=new Map(slots.map(s=>[s.slot_id,s]));
  if(slots.length!==receipt.matches.length+receipt.segments.length)
   throw new Error("Completed show card changed since resolution");
  const entries:ShowResultEntry[]=[];
  const mainEventPosition=receipt.matches.reduce((n,m)=>Math.max(n,m.position),-1);
  for(const match of receipt.matches){
   const slot=bySlot.get(match.matchId);
   if(!slot||slot.kind!=="MATCH"||slot.position!==match.position)
    throw new Error("Completed match card changed since resolution");
   let winnerNames:string[]=[];
   let matchContext:CompletedMatchBroadcastContext|undefined;
   let winningTeam:string|null=null;
   let participants=readCardParticipants(slot.payload).map(p=>p.personId);
   try{
    const layout=readCanonicalMatchLayout(slot.payload);
    const winners=layout.sides.find(s=>s.sideId===match.actualWinnerSide);
    winnerNames=winners?.participants.map(p=>name(p.personId))??[];
    participants=layout.participants.map(p=>p.personId);
    const payload=slot.payload as Record<string,unknown>;
    const size=layout.sides[0]?.participants.length??1;
    const format=layout.family==="TEAMS"?
     (layout.sides.length===2?String(size)+"v"+String(size):
      String(layout.sides.length)+"-team "+String(size)+"v"+String(size)):
     payload.matchType==="BATTLE_ROYAL"?"BATTLE ROYAL":
     layout.sides.length===2?"SINGLES":String(layout.sides.length)+"-WAY";
    const stipFormat=payload.matchType==="BATTLE_ROYAL"?"BATTLE_ROYAL":
     layout.family==="TEAMS"&&layout.sides.length===2?"TAG":
     layout.family==="TEAMS"?"MULTI_TEAM":
     layout.sides.length===3?"TRIPLE_THREAT":
     layout.sides.length===4?"FOUR_WAY":"SINGLES";
    const stipulation=readMatchStipulation(payload.stipulation,stipFormat);
    const savedNames=(byFallout.get(match.matchId)?.evidence_json as {teamNames?:unknown}|undefined)?.teamNames;
    const teamNames=layout.family==="TEAMS"?certifiedTeamNames(savedNames,layout.sides.map(side=>side.participants)):undefined;
    winningTeam=teamNames?.[layout.sides.findIndex(side=>side.sideId===match.actualWinnerSide)]??null;
    matchContext={format:stipulation==="STANDARD"?format:
      stipulationLabel(stipulation)+" · "+format,
     ...(stipulation!=="STANDARD"?{stipulatedRules:{format,stipulation:stipulationLabel(stipulation)}}:{}),
     isMainEvent:match.position===mainEventPosition,
     intent:typeof payload.intent==="string"?payload.intent:"COMPETITIVE",
     plannedMinutes:typeof payload.plannedLengthMinutes==="number"?
      payload.plannedLengthMinutes:null,
     sides:layout.sides.map(side=>side.participants.map(p=>name(p.personId))),
     ...(teamNames?{teamNames}:{}),
     sideParticipants:layout.sides.map(side=>side.participants.map(p=>({
      personId:p.personId,name:name(p.personId)}))),
     winnerNames:[...winnerNames],
     championshipContested:typeof payload.championshipId==="string"&&
      payload.championshipId.length>0,
     ...(byFallout.get(match.matchId)?.contender_championship_name?{
      contenderStakes:{
       championshipName:byFallout.get(match.matchId)!.contender_championship_name!,
       weeks:Number(byFallout.get(match.matchId)!.contender_weeks??4),
       earned:match.actualWinnerSide!==null&&
        !["TIME_LIMIT_DRAW","DOUBLE_COUNT_OUT","DOUBLE_DISQUALIFICATION","NO_CONTEST","INJURY_STOPPAGE"].includes(match.actualFinish),
      }}:{}),
     ...(()=>{
      const parsed=readMatchStakes(payload,stipFormat).matchStakes;
      if(!parsed)return {};
      const decisive=match.actualWinnerSide!==null&&
       !["TIME_LIMIT_DRAW","DOUBLE_COUNT_OUT","DOUBLE_DISQUALIFICATION","NO_CONTEST","INJURY_STOPPAGE"].includes(match.actualFinish);
      const loserSide=match.actualWinnerSide==="A"?"B":match.actualWinnerSide==="B"?"A":null;
      const triggered=stakesTriggeredForLoser(parsed,loserSide,decisive);
      const loser=loserSide?layout.sides.find(s=>s.sideId===loserSide)?.participants[0]:undefined;
      return {matchStakes:{kind:parsed.kind,label:matchStakesLabel(parsed.kind),triggered,
       ...(loser?{loserName:name(loser.personId)}:{}),
       ...(parsed.atRiskSide?{atRiskSide:parsed.atRiskSide}:{})}};
     })(),
     // Older imported cards can specify a witnessed DQ prop. Never
     // project a planned weapon across a changed finish or unknown foul.
     ...((match.actualFinish==="FOREIGN_OBJECT"||
       match.actualFinish==="DISQUALIFICATION"&&payload.plannedFinish===match.actualFinish&&
       byFallout.get(match.matchId)?.report_finish_cheater_person_id&&payload.finishProp==="STEEL_CHAIR")&&
      typeof payload.finishProp==="string"?{
      finishProp:payload.finishProp as import("../domain/bookable-match.js").FinishProp}:{}),
     ...(match.actualFinish===payload.plannedFinish&&
      typeof payload.refereeSpot==="string"?{
      refereeSpot:payload.refereeSpot as import("../domain/bookable-match.js").RefereeSpot}:{})};
   }catch{/* Older completed matches still retain their finish and score. */}
   const {headline,summary}=describeMatchFinish({
    actualFinish:match.actualFinish,actualWinnerSide:match.actualWinnerSide,
    winnerNames,winningTeam,participants:participants.map(name),
    ironMan:matchContext?.format.startsWith("Iron Man Match · "),
    finishProp:matchContext?.finishProp,refereeSpot:matchContext?.refereeSpot,
    contenderTitleName:matchContext?.contenderStakes?.championshipName,
    matchStakes:matchContext?.matchStakes?{...matchContext.matchStakes,promotionName:rows[0]!.promotion_name}:undefined,
   });
   const fallout=projectVerifiedBroadcastFallout(byFallout.get(match.matchId),
    receipt,match,name,new Map(matchContext?.sides.map((side,i)=>[
     i<26?String.fromCharCode(65+i):"A"+String.fromCharCode(65+i-26),side
    ])??[]),
    (slot.payload as {interference?:{personId?:string}}).interference?.personId??null,
    participants);
   if(winningTeam&&fallout.title?.changed&&fallout.title.division==="TAG")
    fallout.title={...fallout.title,winnerName:winningTeam};
   entries.push({slotId:match.matchId,position:match.position,type:"MATCH",
    headline,summary,crowdResponse:match.crowdResponse,
    ...(match.audienceReaction?{audienceReaction:match.audienceReaction}:{}),
    outcome:match.actualFinish,actorIds:participants,targetIds:[],
    performerIdentities:personaFor(participants),
    programmeChapters:programmesBySlot.get(match.matchId)??[],
    ...(matchContext?{matchContext}:{}),
    fallout});
  }
  for(const segment of receipt.segments){
   const slot=bySlot.get(segment.slotId);
   if(!slot||slot.kind!=="SEGMENT"||slot.position!==segment.position)
    throw new Error("Completed angle card changed since resolution");
   const story=byStory.get(segment.slotId);
   if(story&&(story.kind!==segment.kind||story.outcome!==segment.outcome||
    story.position!==segment.position))
    throw new Error("Segment story differs from World resolution");
   const angle=slot.payload as Record<string,unknown>;
   const segmentMinutes=angle.durationMinutes??angle.plannedLengthMinutes;
   const decision=story?.stableDecision??angle.stableDecision;
   const cast={
    kind:segment.kind as import("../simulation/legacy/show-segments.js").SegmentKind,
    actorIds:Array.isArray(angle.actorIds)?angle.actorIds as string[]:[],
    targetIds:Array.isArray(angle.targetIds)?angle.targetIds as string[]:[],
     ...(angle.targetPresence==="ON_SCREEN"||angle.targetPresence==="MENTIONED"?
      {targetPresence:angle.targetPresence as "ON_SCREEN"|"MENTIONED"}:{})
   };
   const parsedScene=angle.scene===undefined?null:isAngleScene(angle.scene,segment.kind)?angle.scene:null;
   const mystery=isMysteryAttackPurpose(parsedScene?.purpose);
   const certifiedReveal=segment.certifiedReveal??story?.certifiedReveal??null;
   const hiddenActor=hidesMysteryActor(parsedScene?.purpose,certifiedReveal);
   const rawActorIds=cast.actorIds;
   const actorIds=hiddenActor?[]:(story?.actorIds??cast.actorIds);
   const targetIds=story?.targetIds??cast.targetIds;
   const actorNames=hiddenActor?[]:actorIds.map(name),targetNames=targetIds.map(name);
   if(angle.scriptedActions!==undefined&&
    !isAuthoredAngleSequence(angle.scriptedActions,cast))
    throw new Error("Invalid certified scripted angle");
   const scriptedActions=hiddenActor?undefined:angle.scriptedActions as AuthoredAngleAction[]|undefined;
   const certifiedReturn=segment.certifiedReturn??story?.certifiedReturn??null;
   const authorityName=typeof story?.authorityName==="string"&&story.authorityName.trim()?story.authorityName.trim():null;
   let editorial:Pick<ShowResultEntry,"headline"|"summary">|undefined;
   try{
    if(angle.kind===segment.kind)editorial=describeAuthoredSegment({
     ...angle,...cast,actorIds:rawActorIds,targetIds,slotId:segment.slotId,position:segment.position,
     outcome:segment.outcome,
    } as import("../simulation/legacy/show-segments.js").AuthoredSegment,
    new Map([...rawActorIds,...targetIds].map(id=>[id,name(id)])),true,certifiedReturn,certifiedReveal,authorityName);
   }catch{/* Migrated result rows can predate the current locked-card format. */}
   const segmentContext:CompletedAngleContext={
    actorNames,targetNames,
    ...(scriptedActions?.length?{scriptedActions:scriptedActions.map(x=>({...x}))}:{}),
    targetPresence:cast.targetPresence??(angleSequenceRoles(cast).mentioned.length?"MENTIONED":null),
    scene:parsedScene,
    ...(mystery?{mysteryAttack:true as const}:{}),
    ...(authorityName?{authorityName}:{}),
    ...(certifiedReturn?{certifiedReturn:{...certifiedReturn,personName:name(certifiedReturn.personId)}}:{}),
    ...(certifiedReveal?{certifiedReveal:{...certifiedReveal,
     attackerName:name(certifiedReveal.attackerId),victimName:name(certifiedReveal.victimId)}}:{}),
    videoPurpose:typeof angle.videoPurpose==="string"?angle.videoPurpose:null,
    stableDecision:decision==="ACCEPTED"||decision==="REJECTED"?decision:null,
    turnTargetAlignment:typeof angle.turnTargetAlignment==="string"?
     angle.turnTargetAlignment:null,
    turnPresentation:segment.kind==="TURN"&&angle.creativeBeat&&
     typeof angle.creativeBeat==="object"&&!Array.isArray(angle.creativeBeat)&&
     "presentation" in angle.creativeBeat&&
     typeof angle.creativeBeat.presentation==="string"?
      angle.creativeBeat.presentation:null,
   };
   const managerId=hiddenActor?undefined:segment.managerSupport?.managerId;
   const managerName=managerId?names.get(managerId):undefined;
   const reaction=segment.audienceReaction;
   const visibleReaction=reaction&&hiddenActor?{...reaction,
    performers:reaction.performers?.filter(p=>targetIds.includes(p.personId)),
    supportedUnderdogIds:reaction.supportedUnderdogIds?.filter(id=>targetIds.includes(id))}:reaction;
   entries.push({slotId:segment.slotId,position:segment.position,type:"SEGMENT",
    ...(managerId&&managerName?{ringsideManager:{personId:managerId,name:name(managerId)}}:{}),
    headline:editorial?.headline??story?.headline??human(segment.kind),
    summary:editorial?.summary??story?.summary.split(" The action unfolded:")[0]??
     "The "+human(segment.kind).toLowerCase()+" was recorded.",
    ...(editorial?{segmentEditorial:true as const}:{}),
    ...(typeof segmentMinutes==="number"&&segment.outcome==="HAPPENS"?{segmentMinutes}:{}),
    crowdResponse:segment.crowdResponse,outcome:segment.outcome,
    ...(visibleReaction?{audienceReaction:visibleReaction}:{}),
    ...(!hiddenActor&&segment.managerSupport?{managerSupport:segment.managerSupport}:{}),
    ...(segment.ratingStars!==undefined?
     {segmentRatingStars:segment.ratingStars}:{}),
    actorIds:[...actorIds],targetIds:[...targetIds],
    intent:story?.intent??null,segmentKind:segment.kind,segmentContext,
    programmeChapters:hiddenActor?[]:programmesBySlot.get(segment.slotId)??[],
    performerIdentities:personaFor(hiddenActor?[...targetIds]:story?[
     ...story.actorIds,...story.targetIds]:readCardParticipants(slot.payload)
      .map(x=>x.personId))});
  }
  const bouts=entries.filter(e=>e.type==="MATCH");
  for(const angle of entries.filter(e=>e.type==="SEGMENT")){
   const stakes=performedAngleStakes(angle,bouts);
   if(angle.segmentContext&&stakes)angle.segmentContext.stakes=stakes;
  }
  entries.sort((a,b)=>a.position-b.position);
  const arena=arenaSnapshot(rows[0]!.arena_snapshot);
  const show:CompletedShowView={showId:input.showId,year:receipt.year,week:receipt.week,
   ...(rows[0]!.has_right_hand_review?{hasRightHandReview:true}:{}),
   ...(arena?{arenaSnapshot:arena}:{}),
   promotionName:arena?.promotionName??rows[0]!.promotion_name,broadcastPackage:rows[0]!.broadcast_package,
   ...(rows[0]!.press_progress?{pressProgress:rows[0]!.press_progress}:{}),
   eventPosterStyle:rows[0]!.booking_class==="PREMIUM"?rows[0]!.event_poster_style:null,
   ...(rows[0]!.custom_poster?{customPoster:{...rows[0]!.custom_poster,promotionId:input.promotionId}}:{}),
   showName:arena?.showName??rows[0]!.show_name??(rows[0]!.booking_class==="PREMIUM"?
    "Premium event":"Weekly show"),bookingClass:rows[0]!.booking_class,
   crowdResponse:receipt.crowdResponse,
   audience:rows[0]!.audience_format==="TV"?{format:"TV",
    householdRating:rows[0]!.tv_household_rating===null?null:Number(rows[0]!.tv_household_rating),
    estimatedViewers:rows[0]!.estimated_viewers===null?null:Number(rows[0]!.estimated_viewers),
    ratingsWarChange:rows[0]!.ratings_war_base_rating===null?null:
     Math.round((Number(rows[0]!.tv_household_rating)-
      Number(rows[0]!.ratings_war_base_rating))*100)/100,
    ratingsWarOpponents:rows[0]!.ratings_war_opponents,
    ppvBuys:null}:
    rows[0]!.audience_format==="PPV"?{format:"PPV",
     householdRating:null,estimatedViewers:null,
     ppvBuys:rows[0]!.ppv_buys===null?null:Number(rows[0]!.ppv_buys)}:null,
   economics:rows[0]!.attendance===null?null:{
    attendance:rows[0]!.attendance!,
    ...(rows[0]!.programme_delivery?{programmeDelivery:rows[0]!.programme_delivery}:{}),
    ...(typeof rows[0]!.booked_demand==="number"?{bookedDemand:rows[0]!.booked_demand}:{}),
    ...(rows[0]!.attendance_basis?{attendanceBasis:rows[0]!.attendance_basis}:{}),
    gateRevenue:rows[0]!.gate_revenue!,
    ...(rows[0]!.ppv_revenue==null?{}:{ppvRevenue:rows[0]!.ppv_revenue}),
    venueCost:rows[0]!.venue_cost!,
    ...(Number(rows[0]!.merchandise_gross)>0?{
     merchandiseGross:rows[0]!.merchandise_gross!,merchandiseCost:rows[0]!.merchandise_cost!,
    }:{}),
    productionCost:rows[0]!.production_cost!,
    travelCost:rows[0]!.travel_cost!,
    appearanceFees:rows[0]!.appearance_fees!,
    totalCost:rows[0]!.total_cost!,
    netResult:rows[0]!.net_result!,
    incrementalCash:rows[0]!.incremental_cash!
   },
   ...(rows[0]!.career_breakthroughs?.length?{careerBreakthroughs:rows[0]!.career_breakthroughs}:{}),
   matchCount:receipt.matches.length,
   angleCount:receipt.segments.length,entries,staffReport:rows[0]!.staff_report,
   ...(rows[0]!.assistant_character?{assistantCharacter:rows[0]!.assistant_character}:{}),
   ...(rows[0]!.instructed_expiries?.length?{instructedExpiries:rows[0]!.instructed_expiries}:{}),
   ...((rows[0]!.week_shows?.length??0)>1?{weekShows:rows[0]!.week_shows!}:{}),
   ...(rows[0]!.dark_match?{darkMatch:rows[0]!.dark_match}:{}),
   ...(rows[0]!.crowd_signs?.length?{crowdSigns:rows[0]!.crowd_signs}:{}),
   ...headToHeadView(rows[0]!.head_to_head,arena?.promotionName??rows[0]!.promotion_name,
    rows[0]!.show_name??"Weekly show",receipt.crowdResponse,
    rows[0]!.audience_format==="TV"&&rows[0]!.tv_household_rating!==null?Number(rows[0]!.tv_household_rating):null,entries),
   gorillaLog:rows[0]!.gorilla_log,
   resultsSkin:rows[0]!.results_skin==="TERRITORY_TV"||rows[0]!.results_skin==="FIGHT_NIGHT"||rows[0]!.results_skin==="UNDERGROUND_ZINE"||rows[0]!.results_skin==="RETRO_BOOKER_02"?rows[0]!.results_skin:null};
  const accepted=readPostShowVoiceCopy(show,rows[0]!.shortform_json);
  // A matching, immutable owner-scoped receipt is the warrant for local
  // backfill, including a fully failed provider response. Historical shows
  // without a batch keep their original presentation unchanged.
  // No Groq call, publication or extra SQL occurs on a Results GET.
  show.shortform=rows[0]!.shortform_state?
   blendPostShowVoiceCopy(show,accepted):null;
  const seenWeeklySlots=new Set<string>();
   const weeklyThreads=[...(rows[0]!.weekly_threads??[])].sort((a,b)=>Number(b.story.sourceKind==="TITLE")-Number(a.story.sourceKind==="TITLE")).flatMap(({story,copy})=>{
   const slotId=weeklyShowMomentSlot(story,show.showId,show.entries.map(e=>e.slotId));
   const accepted=validateWeeklyStoryCopy(story,copy);
   if(!slotId||!accepted?.fans?.some(Boolean))return [];
   return [{slotId,posts:weeklyHotTagThread(story,accepted).slice(0,3)}];
  }).slice(0,4);
  if(weeklyThreads.length)show.weeklyPublicThreads=weeklyThreads;
  return show;
 });
}
