import {PROGRAMME_HEAT_BANDS} from "../domain/programme-signals.js";
import {characterManagerScene} from "../domain/character-managers.js";
import {bookerNote,type HeadBookerTone} from "../domain/booker-note.js";
import {characterManagerCastSql,type BookableCharacterManager} from "./character-managers.js";
import {createHash} from "node:crypto";
import {administrationVenueOverBudgetSql} from "./financial-administration.js";
import type {SqlRows} from "./world-operations.js";
import {withWorldTransaction,type TransactionPool} from "./transaction.js";
import {cardWriter,type SaveCardEditorInput,type CardEditorIdentity} from "./show-card-editor.js";
import {checkAndPrepareShow} from "./ready-prepared-show.js";
import {readWorldAiBookingContext,type AiBookingContext} from "./ai-booking-context.js";
import {insertAiProgrammes,planAiFinales,readAiTagSeparations,retireAiProgrammes} from "./ai-programmes.js";
import {plannedPromiseBookingSql} from "./backstage-promise-sql.js";
import {broadcastAgreementSql} from "./show-programme-sql.js";
import {incidentRestrictedSql} from "./backstage-incident-availability.js";
import {showProgramme} from "../domain/show-delivery.js";
import {defaults,regularNight,type ShowSeries} from "../domain/show-calendar.js";
import {scheduledSeriesOnWeek,type AnnualPremiumEvent} from "../domain/annual-premium-plan.js";
import {advertisedAttraction} from "../domain/ai-attractions.js";
import {aiTagPairKey,planAiProgrammeBeat,startAiProgramme,type AiProgramme,type AiProgrammeBeat} from "../domain/ai-programmes.js";
import {aiPromotionStrategy,type AiPromotionStrategy} from "../domain/ai-promotion-strategy.js";
import {inauguralPair,chooseAiWorldCard,chooseAiTelevisionCard,chooseAiTitleChallenger,fitAiTelevisionSlot,programmeAiCard,
 type AiRosterCandidate,type AiCardInput,type AiCardMatch} from "../domain/ai-world-card.js";
import {normalizeBookableMatch} from "../domain/bookable-match.js";
import {buildBookedSegmentPayload} from "../domain/segment-booking.js";
import {originalTravelCost,originalTicketYield,type TicketStrategy,type ShowTier} from "../domain/legacy-show-economics.js";
import {eventProductionBudget} from "../domain/event-financial-preview.js";
import type {ProductionLevel} from "../domain/staff-production.js";
import type {ExistingShowBooking} from "../domain/staff-show-schedule.js";
import {creativeApprovalRequired,creativeReviewsInTransaction} from "./match-creative-consent.js";

type Controller=Omit<CardEditorIdentity,"showId">;
type Talent=AiRosterCandidate&{name:string;creativeControl:string;protectedStory:boolean};
type Venue={id:string;market:string;capacity:number;hire:number;spending:number};
type Plan={id:string;pricing:TicketStrategy;name:string;series:string|null;premium:boolean;day:number|null;venue:string|null;
 level:ProductionLevel;empty:boolean;importance:number;people:string[];titles:string[];stories:string[]};
type PromiseTerm={contract?:string;role?:string;manager?:string;id:string;kind:string;title:string|null;due:number};
type PayoffRivalry={id:string;a:string[];b:string[];heat:number;lastAngle:number|null;title:string|null};
type Office=Controller&{cadence:number;major:number;start_year:number;
 year:number;week:number;idx:number;revision:string;seed:string;name:string;tier:ShowTier;
 risk:number;quality:number;stars:number;cash:number;support:number;fee_limit:number|null;
 offer:string|null;airing:number|null;legacy:boolean;home:string;roster:Talent[];venues:Venue[];
 series:ShowSeries[];annual:AnnualPremiumEvent[]|null;plans:Plan[];terms:PromiseTerm[];
 managers:BookableCharacterManager[]|null;directions:{id:string;choice:string}[];protectedTitles:string[];last_nights:Record<string,number>|null;
 payoff_rivalries:PayoffRivalry[];adviser:"BRICK"|"SYBLE"|null;
 /** Player override for one previewed card (MPR11.9 3.2c), or the standing
  * World Lock approach from the Staff Office (MPR12.1). */
 tone?:HeadBookerTone|null;
};
/** The tone replaces the adviser's default style for this card only. */
function applyTone(strategy:AiPromotionStrategy,tone:HeadBookerTone|null|undefined):AiPromotionStrategy{
 if(tone==="BUILD_TO_PPV")return {...strategy,identity:"STORYTELLING",focus:"PAY_OFF_RIVALRIES"};
 if(tone==="WORKRATE")return {...strategy,identity:"WORKRATE"};
 if(tone==="PROTECT_CHAMPION")return {...strategy,identity:"STORYTELLING"};
 return strategy;
}
/** MPR11.9: the player's Right Hand gives the shared booking engine a style.
 * Brick favours long builds and clean, protected wins; Syble favours star power
 * and spectacle. One engine; only the preference inputs shift. */
function adviserProfile(o:Pick<Office,"risk"|"quality"|"stars"|"adviser">){
 const clamp=(n:number)=>Math.max(0,Math.min(100,Math.round(n)));
 const risk=o.risk??50,quality=o.quality??50,stars=o.stars??50;
 if(o.adviser==="BRICK")return {riskTolerance:clamp(risk-15),matchQualityPreference:clamp(quality+12),starPreference:clamp(stars-5)};
 if(o.adviser==="SYBLE")return {riskTolerance:clamp(risk+10),matchQualityPreference:clamp(quality),starPreference:clamp(stars+15)};
 return {riskTolerance:risk,matchQualityPreference:quality,starPreference:stars};
}
const canBook=(message:string)=>new Error("Head Booker · "+message);

/** A single promotion in the advance window, never another manager's draft.
 * World generation supplies the frozen controller and the shared claims. */
async function office(tx:SqlRows,owner:Controller,selected?:string,manageProgrammes=false){
 const [row]=await tx.query<Office>(`
 WITH scope AS MATERIALIZED (
  SELECT w.world_id,w.revision,w.major_event_interval_weeks AS major,w.premium_plan_start_year AS start_year,w.seed::text,coalesce(target.year,w.year) AS year,coalesce(target.week,w.week) AS week,
   (coalesce(target.year,w.year)-1)*52+coalesce(target.week,w.week)-1 AS idx
  FROM ppw_worlds w JOIN ppw_promotion_controls c ON c.world_id=w.world_id AND c.active
   AND c.promotion_id=$2 AND c.player_id=$3
  JOIN ppw_memberships m ON m.world_id=w.world_id AND m.player_id=c.player_id AND m.status='ACTIVE'
  LEFT JOIN ppw_booking_drafts target ON target.world_id=w.world_id AND target.promotion_id=$2 AND target.draft_id=$4
  WHERE w.world_id=$1 AND (
   ($4::text IS NOT NULL AND w.phase='OPEN' AND w.next_lock_at>clock_timestamp() AND target.status='DRAFT'
    AND (target.year-1)*52+target.week-1 BETWEEN (w.year-1)*52+w.week-1 AND (w.year-1)*52+w.week+5)
   OR ($4 IS NULL AND w.phase='RESOLVING' AND EXISTS(SELECT FROM ppw_week_continuity_assessments a
    WHERE (a.world_id,a.promotion_id,a.year,a.week)=(w.world_id,$2,w.year,w.week)
     AND a.controller_player_id=$3 AND a.ai_head_booker)))
 ), upcoming_premium AS (
  SELECT 1 FROM scope o JOIN ppw_annual_premium_plans a ON a.world_id=o.world_id
   AND a.promotion_id=$2 AND a.year BETWEEN o.year AND o.year+1
  CROSS JOIN LATERAL jsonb_array_elements(a.events) event
  WHERE (a.year-1)*52+(event->>'week')::integer-1 BETWEEN o.idx AND o.idx+3
  UNION ALL
  SELECT 1 FROM scope o JOIN ppw_booking_drafts d ON d.world_id=o.world_id
   AND d.promotion_id=$2 AND (d.year,d.week) BETWEEN (o.year,o.week) AND ((o.idx+3)/52+1,(o.idx+3)%52+1)
  WHERE d.booking_class='PREMIUM' AND d.status IN ('DRAFT','SUBMITTED')
 )
 SELECT o.*,p.event_cadence_weeks cadence,p.name,p.tier,p.home_market_id home,p.ai_risk_tolerance risk,p.ai_match_quality_preference quality,
  (SELECT character FROM ppw_right_hand_preferences WHERE world_id=$1 AND promotion_id=$2 AND player_id=$3) adviser,
  (SELECT ai_head_booker_tone FROM ppw_promotion_controls WHERE world_id=$1 AND promotion_id=$2 AND player_id=$3 AND active) tone,
  p.ai_star_preference stars,(p.cash-coalesce(plan.cash_reserve,0))::float8 cash,plan.show_talent_limit::float8 fee_limit,
  (coalesce(p.weekly_media_income,0)+coalesce(p.weekly_sponsor_income,0))::float8 support,
  coalesce(p.weekly_media_income,0)>0 legacy,network.offer_code offer,network.airing_day airing,
  (SELECT events FROM ppw_annual_premium_plans WHERE world_id=$1 AND promotion_id=$2 AND year=o.year) annual,
  ARRAY(SELECT jsonb_build_object('id',story.programme_id,'a',side_members.a,'b',side_members.b,
   'heat',story.heat,'title',story.championship_id,'lastAngle',(
    SELECT max(activity.week_index) FROM ppw_programme_resolved_activities activity
    WHERE (activity.world_id,activity.promotion_id,activity.programme_id)=
     (story.world_id,story.promotion_id,story.programme_id)
     AND activity.kind='SEGMENT' AND activity.week_index BETWEEN o.idx-3 AND o.idx-1))
   FROM ppw_programmes story
   CROSS JOIN LATERAL (SELECT array_agg(person_id ORDER BY person_id) FILTER(WHERE side='A') a,
    array_agg(person_id ORDER BY person_id) FILTER(WHERE side='B') b
    FROM ppw_programme_participants member
    WHERE (member.world_id,member.promotion_id,member.programme_id)=
     (story.world_id,story.promotion_id,story.programme_id)) side_members
   WHERE EXISTS(SELECT 1 FROM upcoming_premium) AND story.world_id=o.world_id AND story.promotion_id=$2
    AND story.status='ACTIVE' AND NOT story.ai_authored AND story.programme_format='RIVALRY'
    AND story.heat>=${PROGRAMME_HEAT_BANDS.reservePremiumBooking} AND cardinality(side_members.a)=cardinality(side_members.b)
    AND cardinality(side_members.a) BETWEEN 1 AND 2
   ORDER BY story.heat DESC,story.programme_id LIMIT 12) payoff_rivalries,
  (SELECT jsonb_object_agg(series,day) FROM (
   SELECT DISTINCT ON (show_series_id) coalesce(show_series_id,'') series,show_day AS day FROM ppw_booking_drafts
   WHERE world_id=$1 AND promotion_id=$2 AND status='SUBMITTED' AND booking_class='REGULAR'
    AND (year-1)*52+week-1 BETWEEN o.idx-13 AND o.idx-1 ORDER BY show_series_id,year DESC,week DESC LIMIT 8
  ) recent) last_nights,
  ARRAY(SELECT jsonb_build_object('seriesId',series_id,'name',name,'active',active,'role',role,
    'importance',importance,'earnedPrestige',earned_prestige,'eventType',event_type,'cadenceWeeks',cadence_weeks,'anchorWeek',anchor_week)
    FROM ppw_show_series WHERE world_id=$1 AND promotion_id=$2 ORDER BY series_id LIMIT 64) series,
  ARRAY(SELECT jsonb_build_object('id',d.draft_id,'pricing',coalesce(d.ticket_strategy,'STANDARD'),'name',d.show_name,'series',d.show_series_id,'day',d.show_day,
    'premium',d.booking_class='PREMIUM','venue',d.venue_id,'importance',d.event_importance,'level',coalesce(d.production_level,'STANDARD'),
    -- At World Lock, saved matches that could run are already submitted. An
    -- unconfirmed card still here is empty or can't run, so it is rebooked.
    'empty',d.status='DRAFT' AND d.lock_ready_fingerprint IS NULL AND ($4::text IS NULL OR (d.skeleton_plan IS NULL AND
      NOT EXISTS(SELECT FROM ppw_card_slots WHERE world_id=$1 AND draft_id=d.draft_id))),
    'people',ARRAY(SELECT DISTINCT who->>'personId' FROM ppw_card_slots s CROSS JOIN LATERAL jsonb_array_elements(s.payload->'participants') who
      WHERE s.world_id=$1 AND s.draft_id=d.draft_id),
    'titles',ARRAY(SELECT payload->>'championshipId' FROM ppw_card_slots WHERE world_id=$1 AND draft_id=d.draft_id AND payload?'championshipId'),
    'stories',ARRAY(SELECT DISTINCT programme_id FROM ppw_programme_match_activities
     WHERE $5::boolean AND world_id=$1 AND promotion_id=$2 AND draft_id=d.draft_id))
   FROM ppw_booking_drafts d WHERE d.world_id=$1 AND d.promotion_id=$2 AND d.year=o.year AND d.week=o.week
    AND d.status IN ('DRAFT','SUBMITTED') ORDER BY d.draft_id LIMIT 3) plans,
  ARRAY(SELECT jsonb_build_object('id',venue_id,'market',market_id,'hire',weekly_hire_cost,'capacity',capacity,'spending',m.spending_index)
   FROM ppw_venues v JOIN ppw_markets m USING(world_id,market_id)
   WHERE world_id=$1 AND v.status='ACTIVE' AND NOT ${administrationVenueOverBudgetSql("p","v")}
    AND EXISTS(SELECT FROM ppw_promotion_market_states ps WHERE ps.world_id=v.world_id AND ps.market_id=v.market_id AND ps.promotion_id=$2) AND m.spending_index IS NOT NULL AND weekly_hire_cost IS NOT NULL
    AND capacity IS NOT NULL ORDER BY (market_id=p.home_market_id) DESC,weekly_hire_cost,venue_id LIMIT 256) venues,
  ARRAY(SELECT jsonb_build_object('id',person_id,'kind',decision,'title',promised_championship_id,'due',due_week_index,
   'contract',source_contract_id,'role',promised_role,'manager',management_context->>'managerId')
   FROM ppw_backstage_requests req WHERE world_id=$1 AND promotion_id=$2 AND status='PROMISED'
    AND due_week_index>=o.idx AND NOT EXISTS(SELECT FROM (${plannedPromiseBookingSql("req","o.idx")}) kept
     WHERE kept.year=o.year AND kept.week=o.week) ORDER BY due_week_index,request_id LIMIT 100) ||
  ARRAY(SELECT jsonb_build_object('id',person_id,'kind',kind,'title',championship_id,'due',due)
   FROM ppw_story_commitments WHERE world_id=$1 AND promotion_id=$2 AND status='PROMISED'
    AND due>=o.idx ORDER BY due,commitment_id LIMIT 100) terms,
  CASE WHEN $4::text IS NULL THEN (${characterManagerCastSql("o.world_id","$2","o.idx")}) END AS managers,
  ARRAY(SELECT DISTINCT championship_id FROM ppw_programmes WHERE $5::boolean
   AND world_id=$1 AND promotion_id=$2 AND status='ACTIVE' AND NOT ai_authored AND championship_id IS NOT NULL) AS "protectedTitles",
  ARRAY(SELECT jsonb_build_object('id',d.programme_id,'choice',d.choice) FROM (
   SELECT DISTINCT ON(programme_id) programme_id,choice,chosen_week_index FROM ppw_programme_postshow_directions
    WHERE world_id=$1 AND promotion_id=$2 AND NOT handover_private ORDER BY programme_id,chosen_week_index DESC,chosen_at DESC
   ) d WHERE NOT EXISTS(SELECT FROM ppw_programme_resolved_activities a WHERE a.world_id=$1 AND a.promotion_id=$2
    AND a.programme_id=d.programme_id AND a.week_index>d.chosen_week_index) LIMIT 100) directions
 FROM scope o JOIN ppw_promotions p ON p.world_id=o.world_id AND p.promotion_id=$2 AND p.lifecycle='ACTIVE'
 LEFT JOIN ppw_promotion_spending_plans plan ON plan.world_id=o.world_id AND plan.promotion_id=$2
 LEFT JOIN LATERAL (${broadcastAgreementSql("o.world_id","$2","o.idx")}) network ON true
 `,[owner.worldId,owner.promotionId,owner.playerId,selected??null,manageProgrammes]);
 if(!row)throw canBook("No editable show or active permission for this week.");
 const roster=await tx.query<Talent&Record<string,unknown>>(`
 SELECT c.person_id "personId",c.contract_id "contractId",p.name,p.booking_division "bookingDivision",
  coalesce(p.weekly_service_capacity,7) "weeklyCapacity",p.momentum,p.popularity,p.recognition,p.presentation,
  p.match_craft "matchCraft",p.fatigue,p.safety,p.career_stage "careerStage",c.role_expectation "roleExpectation",
  c.expires_week_index "contractExpires",c.remaining_dates "remainingDates",c.appearance_fee::float8 "appearanceFee",
  c.creative_control "creativeControl",true "ownContract",
  ($4::boolean AND EXISTS(SELECT FROM ppw_programme_participants member JOIN ppw_programmes story
    USING(world_id,promotion_id,programme_id) WHERE member.world_id=c.world_id
    AND member.promotion_id=c.promotion_id AND member.person_id=c.person_id
    AND story.status='ACTIVE' AND NOT story.ai_authored)) AS "protectedStory"
 FROM ppw_contracts c JOIN ppw_people p USING(world_id,person_id)
 WHERE c.world_id=$1 AND c.promotion_id=$2 AND c.status='SIGNED' AND $3 BETWEEN c.start_week_index AND c.expires_week_index
  AND (c.remaining_dates>0 OR c.family='EXCLUSIVE' AND c.remaining_dates IS NULL)
  AND p.status='ACTIVE' AND NOT p.manager_only AND p.booking_division IS NOT NULL
  AND p.momentum IS NOT NULL AND p.popularity IS NOT NULL AND p.recognition IS NOT NULL
  AND p.presentation IS NOT NULL AND p.match_craft IS NOT NULL
  AND NOT ${incidentRestrictedSql("p.world_id","p.person_id","$3")}
  AND NOT EXISTS(SELECT FROM ppw_medical_absences a WHERE a.world_id=$1 AND a.person_id=p.person_id
   AND a.status='ACTIVE' AND a.cleared_week_index>$3)
  AND NOT EXISTS(SELECT FROM ppw_rivalry_exiles ex WHERE ex.world_id=$1 AND ex.promotion_id=$2
   AND ex.person_id=p.person_id AND ex.returned_show_id IS NULL AND ex.until_week_index>=$3)
  AND NOT EXISTS(SELECT FROM ppw_contracts x WHERE x.world_id=$1 AND x.person_id=p.person_id
   AND x.promotion_id<>$2 AND x.status='SIGNED' AND x.family='EXCLUSIVE' AND $3 BETWEEN x.start_week_index AND x.expires_week_index)
 ORDER BY c.person_id,c.contract_id LIMIT 257`,[owner.worldId,owner.promotionId,row.idx,manageProgrammes]);
 if(roster.length>256||row.plans.length>2)throw canBook("Review this schedule manually.");
 return {...row,...owner,roster:[...roster]};
}

function calendar(o:Office,week=o.week){
 const series=o.series.length?o.series:defaults(o.name,o.cadence,o.major??4);
 // Legacy default premium suggestions are not confirmed player dates.
 const annual=o.annual??(o.year>=o.start_year||!o.series.length?[]:undefined);
 return scheduledSeriesOnWeek(series,o.year,week,annual?new Map([[o.year,annual]]):undefined);
}

type CreativeContext={
 active:AiProgramme[];
 history:{blueprintId:string;people:string[];programmeKey:string|null;ended:number;format:AiProgramme["format"]}[];
 factions:string[][];
};
type CreativePlan={stories:AiProgramme[];nextPremium:number|null};
const storyCast=(story:AiProgramme)=>[...story.sideA,...story.sideB];

function programmeForCard(o:Office,plan:Plan,r:Resources,cast:Talent[],titlePool:ReturnType<AiBookingContext["championships"]["get"]>,
 strategy:ReturnType<typeof aiPromotionStrategy>,creative?:CreativePlan){
 if(!creative)return null;
 const people=new Set(cast.filter(p=>!p.protectedStory).map(p=>p.personId));
 const titles=[...titlePool??[]].filter(t=>!o.protectedTitles.includes(t.championshipId)&&
  !r.context.interimSingles.get(o.promotionId)?.some(i=>i.linealId===t.championshipId));
 const compare=(a:AiProgrammeBeat,b:AiProgrammeBeat)=>Number(!!b.payoff)-Number(!!a.payoff)||
  (a.programme.lastWeek??a.programme.started-3)-(b.programme.lastWeek??b.programme.started-3)||
  a.programme.programmeId.localeCompare(b.programme.programmeId);
 const beats=creative.stories.flatMap(story=>{
  if(story.reservedFinale||storyCast(story).some(id=>!people.has(id))||
   o.plans.some(p=>p.stories.includes(story.programmeId))||
   o.directions.some(d=>d.id===story.programmeId))return [];
  const title=titles.find(t=>t.championshipId===story.championshipId);
  if(story.championshipId&&(!title||
   o.terms.some(t=>t.kind==="LAST_CHANCE"&&t.title===title.championshipId&&t.id===story.sideA[0])))return [];
  const options={programme:story,roster:cast,week:o.idx,nextPremium:creative.nextPremium,title,strategy,
   results:r.context.recentSingles.get(o.promotionId)??[]};
  // Book the first chapter or PPV payoff into an available show. A weekly
  // card cannot spend a linked chapter or the last date ahead of its PPV.
  if(!plan.premium&&creative.nextPremium===o.idx&&planAiProgrammeBeat({...options,premium:true})?.payoff)
   return [];
  const beat=planAiProgrammeBeat({...options,premium:plan.premium});
  return beat?[beat]:[];
 });
 return beats.sort(compare)[0]??null;
}

type Resources={
 tour?:(show:{day:number;cast:Parameters<typeof import("../domain/ai-touring.js").aiTouringPlan>[3];seriesId:string|null;premium:boolean;matches:{championshipId?:string|null}[];
  allowed:ReadonlySet<string>;cash:number;prestige?:number})=>ReturnType<typeof import("../domain/ai-touring.js").aiTouringPlan>;
 creative?:CreativeContext;booked:ExistingShowBooking[];reserved:Map<string,number>;context:AiBookingContext;separated?:ReadonlySet<string>};
function suggestion(o:Office,plan:Plan,r:Resources,automatic:boolean,creative?:CreativePlan,includeManagers=true){
 const {worldId,promotionId,year,week,idx}=o;
 const {booked,context}=r;
 const other=o.plans.filter(x=>x.id!==plan.id);
 const day=plan.day??(plan.premium?null:regularNight(o.name,plan.series,o.airing,o.last_nights));
 if(!plan.premium&&!calendar(o).some(s=>s.eventType==="REGULAR"))
  throw canBook("No regular episode is due this week.");
 if(!plan.empty)throw canBook("Only empty cards without a saved outline can be delegated.");
 if(!plan.premium&&o.airing&&day!==o.airing)throw canBook("Review the signed broadcast day in Planner.");
 if(day&&other.some(x=>x.day===day))throw canBook("Choose different days for the weekly show and PPV.");
 const venues=o.venues.filter(v=>(!plan.venue||v.id===plan.venue)&&v.hire<o.cash);
 if(!venues.length)throw canBook("No available venue within the budget.");
 const blocked=new Set(o.terms.filter(t=>t.kind==="AGREE_REST").map(t=>t.id));
 if(automatic)for(const p of o.roster)if(p.creativeControl==="FULL_APPROVAL")blocked.add(p.personId);
 const roster=o.roster.filter(p=>!blocked.has(p.personId)&&
  (p.remainingDates==null||p.remainingDates>(r.reserved.get(p.contractId)??0))&&
  !booked.some(b=>b.day===day&&b.personIds.includes(p.personId)));
 // Use the same first eligible contract as the rival selector for promos,
 // approval checks, costs and reservations even when renewals overlap.
 const available=[...new Map([...roster].reverse().map(p=>[p.personId,p])).values()].reverse();
 const programme=showProgramme({bookingClass:plan.premium?"PREMIUM":"REGULAR",tier:o.tier,
  seriesName:plan.name,offerCode:o.offer,hasLegacyTv:o.legacy});
 const recentResults=[...context.recentSingles.get(promotionId)??[],...context.recentTags.get(promotionId)??[]];
 const certifiedLineups=context.lineups.get(promotionId);
 const profile={worldSeed:o.seed,promotionId,year,week,...adviserProfile(o)};
 const terms=o.terms.filter(t=>(t.kind!=="RETURN_MATCH"&&t.kind!=="NUMBER_ONE_CONTENDER")||!other.some(x=>x.people.includes(t.id)&&(!t.title||x.titles.includes(t.title))));
 const promises=terms.filter(t=>t.kind.startsWith("PROMISE_")||t.kind==="RETURN_MATCH"||t.kind==="NUMBER_ONE_CONTENDER").sort((a,b)=>a.due-b.due);
 const direction=(id:string)=>o.directions.find(d=>d.id===id)?.choice;
 const stories=context.programmes.get(promotionId)??[];
 const reservedPayoffs=plan.premium?[]:o.payoff_rivalries.filter(story=>
  direction(story.id)!=="PURSUE_REMATCH"&&
  !promises.some(term=>term.title&&term.title===story.title&&
   (term.kind==="RETURN_MATCH"||term.kind==="NUMBER_ONE_CONTENDER"||term.due<=idx)));
 const reservedSingles=reservedPayoffs.flatMap(story=>story.a.length===1?
  [[story.a[0]!,story.b[0]!] as const]:[]);
 const reserveSingles=(a:string,b:string)=>reservedSingles.some(pair=>pair.includes(a)&&pair.includes(b));
 const series=o.series.find(s=>s.seriesId===plan.series);
 const episode=series?Math.floor((idx-series.anchorWeek)/series.cadenceWeeks):Math.floor(idx/(o.cadence||1));
 const rematch=stories.some(s=>direction(s.programmeId)==="PURSUE_REMATCH"&&!reserveSingles(s.aId,s.bId)&&
  available.some(p=>p.personId===s.aId)&&available.some(p=>p.personId===s.bId));
 const reservedTitles=new Set(other.flatMap(x=>x.titles));
 // Protect the champion: only a promised title match puts a belt on the line.
 const titlePool=(context.championships.get(promotionId)??[]).filter(t=>!reservedTitles.has(t.championshipId)&&
  (o.tone!=="PROTECT_CHAMPION"||o.terms.some(term=>term.title===t.championshipId)));
 const ppvFeature=plan.premium?o.payoff_rivalries.find(story=>story.a.length===1&&
  [story.a[0],story.b[0]].every(id=>available.some(person=>person.personId===id))):undefined;
 const room=Math.min(o.fee_limit??Infinity,o.cash-venues[0]!.hire);
 const strategy=applyTone(aiPromotionStrategy(profile),o.tone);
 // MPR11.9: the Head Booker avoids rebooking any singles pairing from this
 // promotion's last three certified shows (a strong preference, not a ban).
 const lastShows=[...new Set((certifiedLineups??[]).map(l=>l.weekIndex).filter(w=>w<idx))]
  .sort((a,b)=>b-a).slice(0,3);
 const recentPairs=(certifiedLineups??[]).filter(l=>lastShows.includes(l.weekIndex)&&
  l.sides.length===2&&l.sides.every(side=>side.length===1)).map(l=>{
  const [a,b]=[l.sides[0]![0]!,l.sides[1]![0]!];return a<b?a+":"+b:b+":"+a;
 }).slice(0,1024);
 const programmePair=(story:AiProgramme):[string,string][]=>story.format==="RIVALRY"&&
  story.sideA.length===1&&story.sideB.length===1?[[story.sideA[0]!,story.sideB[0]!]]:[];
 const creativeBeat=rematch||promises.some(p=>p.due<=idx)?null:programmeForCard(o,plan,r,available,titlePool,strategy,creative);
 const premiumBeat=!plan.premium&&creative?.nextPremium===idx?
  programmeForCard(o,{...plan,premium:true},r,available,titlePool,strategy,creative):null;
 const premiumCast=premiumBeat?.payoff?storyCast(premiumBeat.programme):[];
 const book=(cast:AiRosterCandidate[],protectPayoffs=true)=>{
  const featured:NonNullable<AiCardInput["featuredPairs"]>[number][]=[];
  const title=titlePool.find(t=>promises.some(p=>p.title===t.championshipId))??
   (ppvFeature?titlePool.find(t=>t.championshipId===ppvFeature.title):
    rematch?undefined:plan.premium||episode%4===3?titlePool[0]:episode%4===0?titlePool.find(t=>!t.holderId):undefined);
  if(title&&!title.holderId){
   const pair=inauguralPair(cast,title.bookingDivision);
   if(pair&&!reserveSingles(pair.aId,pair.bId))featured.push({...pair,kind:"VACANT_SINGLES_TITLE",championshipId:title.championshipId,heat:title.heat});
  }
  if(title?.holderId){
   const holderId=title.holderId;
   const eligible=cast.filter(p=>!reserveSingles(holderId,p.personId)&&!stories.some(s=>["PLAN_RETALIATION","LET_STAND"].includes(direction(s.programmeId)??"")&&
    [s.aId,s.bId].includes(holderId)&&[s.aId,s.bId].includes(p.personId)&&p.personId!==holderId)&&!o.terms.some(t=>t.kind==="LAST_CHANCE"&&t.title===title.championshipId&&t.id===p.personId));
   const owed=promises.find(t=>t.title===title.championshipId);
   const payoffPair=ppvFeature?.title===title.championshipId?[...ppvFeature.a,...ppvFeature.b]:[];
   const challenger=owed?eligible.find(p=>p.personId===owed.id):
    (payoffPair.includes(holderId)?eligible.find(p=>p.personId!==holderId&&payoffPair.includes(p.personId)):undefined)??chooseAiTitleChallenger({...profile,
    roster:eligible,holderId,championshipId:title.championshipId,certifiedLineups,recentResults});
   if(challenger&&challenger.personId!==holderId)featured.push({kind:"SINGLES_TITLE",aId:holderId,bId:challenger.personId,
    holderId,championshipId:title.championshipId,heat:title.heat});
  }
  for(const story of stories){
   const choice=direction(story.programmeId);
   const ppvPayoff=plan.premium&&o.payoff_rivalries.some(payoff=>payoff.id===story.programmeId);
   if(!reserveSingles(story.aId,story.bId)&&((!choice&&(ppvPayoff||episode%2===1&&!rematch))||choice==="PURSUE_REMATCH"))
    featured.push({...story,heat:choice?100:story.heat});
  }
  const ids=new Set(cast.map(p=>p.personId));
  return chooseAiWorldCard({...profile,worldId,showId:plan.id,roster:cast,programme,
   eventType:plan.premium?"MAJOR":"REGULAR",tier:o.tier,appearanceRoom:room,
   strategy,creative:creativeBeat,activeVenues:venues.map(v=>v.id),
   preferredVenueIds:venues.filter(v=>v.market===o.home).map(v=>v.id),bookedShows:booked,
   contractedDay:day,excludedDays:other.flatMap(x=>x.day?[x.day]:[]),delegated:true,allowMultiWay:true,variety:true,certifiedLineups,recentResults,recentPairs,
   promisedPeople:promises.map(t=>t.id),featuredPairs:featured,
   protectedProgrammePairs:[
    ...stories.filter(s=>direction(s.programmeId)==="LET_STAND"||direction(s.programmeId)==="PLAN_RETALIATION")
     .map(s=>[s.aId,s.bId] as const),
    ...creative?.stories.flatMap(programmePair)??[],
   ],
   reservedPayoffs:protectPayoffs?reservedPayoffs:undefined,
   premiumPayoffs:plan.premium?o.payoff_rivalries:undefined,
   establishedTeams:context.teams.filter(t=>ids.has(t.aId)&&ids.has(t.bId)),separatedTagPairs:r.separated,
   establishedPartners:[...ids].flatMap(aId=>(context.partners.get(aId)??[]).filter(bId=>ids.has(bId)&&aId<bId).map(bId=>({aId,bId}))),
   tagTitles:context.tagChampionships.get(promotionId)?.filter(t=>!reservedTitles.has(t.championshipId)&&
    (!t.championshipContest||!!t.holderTeamId)).map(t=>({...t,excludedPeople:[
     ...t.excludedPeople??[],...o.terms.filter(term=>term.kind==="LAST_CHANCE"&&term.title===t.championshipId).map(term=>term.id),
    ]})),
   attraction:plan.premium?advertisedAttraction(o.name,plan.series??"",plan.name):undefined});
 };
 let card=plan.premium?book(available):chooseAiTelevisionCard(available,
  new Set([...premiumCast,...other.filter(p=>p.premium).flatMap(p=>p.people)]),book,programme);
 const holdsSingles=(match:AiCardMatch)=>match.participants.length===2&&
  reserveSingles(match.participants[0]!.personId,match.participants[1]!.personId);
 let fallbackDraw=false;
 if(card.status==="UNFILLED"&&!plan.premium&&reservedSingles.length){
  // A thin roster can leave only the two rivals eligible to work TV.
  // Preserve the date with an unresolved standard bout if the normal
  // selector cannot find another card, without rewriting any title finish.
  const fallback=book(available,false);
  if(fallback.status==="READY"&&fallback.matches.every(match=>!holdsSingles(match)||
   !match.championshipId&&!match.stipulation&&!reservedPayoffs.some(story=>
    ["LET_STAND","PLAN_RETALIATION"].includes(direction(story.id)??"")&&
    match.participants.every(person=>[...story.a,...story.b].includes(person.personId))))){
   card=fallback;
   fallbackDraw=true;
  }
 }
 if(card.status!=="READY")throw canBook(card.reason==="NO_VENUE_OR_DAY"?"No free venue on the scheduled day.":"No eligible pair with available dates.");
 const cast=new Map(available.filter(p=>!booked.some(b=>b.day===card.schedule.day&&b.personIds.includes(p.personId))&&
  booked.filter(b=>b.personIds.includes(p.personId)).length<p.weeklyCapacity).map(p=>[p.personId,p]));
 const people=(id:string)=>({personId:id,contractId:cast.get(id)!.contractId});
 const promisedSpeaker=promises.find(t=>t.kind==="PROMISE_SEGMENT"&&cast.has(t.id));
 const worked=new Set(card.matches.flatMap(match=>match.participants.map(person=>person.personId)));
 const build=reservedPayoffs.find(story=>story.lastAngle===null&&
  [...story.a,...story.b].some(id=>worked.has(id))&&
  [...story.a,...story.b].every(id=>cast.has(id)));
 const story=stories.find(s=>direction(s.programmeId)==="PLAN_RETALIATION"&&cast.has(s.aId)&&cast.has(s.bId));
 const buildSpeaker=build&&!card.angle?[...build.a,...build.b].find(id=>worked.has(id)):undefined;
 const buildTarget=buildSpeaker&&build?(build.a.includes(buildSpeaker)?build.b:build.a).find(id=>worked.has(id)):undefined;
 const speaker=promisedSpeaker?.id??story?.aId??buildSpeaker;
 const target=speaker===buildSpeaker?buildTarget:undefined;
 const primary=speaker?buildBookedSegmentPayload({slotId:"booker-promo",position:0,kind:"PROMO",
  actorIds:[speaker],targetIds:target?[target]:[],targetPresence:"MENTIONED",
  outcome:"HAPPENS",durationMinutes:5},[people(speaker),...target?[people(target)]:[]]):card.angle?.payload;
 // MPR11.9: a mismatch in star power is booked as a short showcase, not a
 // long undercard match. Title, programme and main-event bouts keep their length.
 const star=(id:string)=>{const p=cast.get(id);return p?p.popularity+p.recognition:null;};
 const sized=card.matches.map(m=>{
  if(m.mainEvent||m.championshipId||m.programmeId||m.supportingProgrammeId||m.participants.length!==2)return m;
  const [a,b]=m.participants.map(p=>star(p.personId));
  return a!=null&&b!=null&&Math.abs(a-b)>=40&&m.plannedLengthMinutes>6?{...m,plannedLengthMinutes:6}:m;
 });
 const bouts=[...fitAiTelevisionSlot(sized,programme,primary)];
 // A promised headline spot follows the actual last match in running order.
 const feature=promises.find(t=>t.kind==="PROMISE_FEATURED"&&t.role==="MAIN_EVENT");
 const headline=feature?bouts.findIndex(m=>m.participants.some(p=>p.personId===feature.id)):-1;
 if(headline>=0&&headline<bouts.length-1)bouts.push(...bouts.splice(headline,1));
 const contextAngles=[...primary?[primary]:[],...programmeAiCard({matches:bouts,primary,programme,roster:available})];
 // MPR11.9: every Head Booker card has at least one angle. When nothing else
 // was planned, the main event's best talker gives an interview about it.
 const mainBout=bouts.at(-1);
 const talker=!contextAngles.length&&mainBout?[...mainBout.participants]
  .sort((a,b)=>(cast.get(b.personId)?.presentation??0)-(cast.get(a.personId)?.presentation??0))[0]:undefined;
 const rival=talker&&mainBout?.participants.find(p=>p.personId!==talker.personId);
 const planned=bouts.reduce((n,m)=>n+m.plannedLengthMinutes,0);
 const limit=programme.slotMinutes===null?programme.limitMinutes??Infinity:programme.slotMinutes-4;
 const rawAngles=talker&&rival&&planned+4<=limit?[buildBookedSegmentPayload({slotId:"booker-interview",
  position:bouts.length-1,kind:"INTERVIEW",actorIds:[talker.personId],targetIds:[rival.personId],
  targetPresence:"MENTIONED",outcome:"HAPPENS",durationMinutes:4},[people(talker.personId),people(rival.personId)])]:contextAngles;
 const mainCast=new Map([...bouts,...rawAngles].flatMap(s=>s.participants.map(p=>[p.personId,p.contractId] as const)));
 const guides=new Map<string,BookableCharacterManager>();
 const angles=rawAngles.map(angle=>{
  if(!includeManagers||angle.outcome!=="HAPPENS"||!characterManagerScene(angle.kind)||
   angle.actorIds.length>=20||angle.scene?.purpose==="ANNOUNCE_TITLE_OPPORTUNITY"||
   angle.scene?.purpose==="VACATE_CHAMPIONSHIP")return angle;
  const onScreen=[...angle.actorIds,...angle.targetPresence==="ON_SCREEN"?angle.targetIds:[]];
  const guide=o.managers?.find(p=>onScreen.includes(p.clientId)&&!onScreen.includes(p.personId)&&
   !angle.targetIds.includes(p.personId)&&!blocked.has(p.personId)&&p.creativeControl!=="FULL_APPROVAL"&&
   (p.remainingDates===null||p.remainingDates>(r.reserved.get(p.contractId)??0))&&
   !booked.some(b=>b.day===card.schedule.day&&b.personIds.includes(p.personId))&&
   booked.filter(b=>b.personIds.includes(p.personId)).length<p.weeklyCapacity&&
   (!mainCast.has(p.personId)||mainCast.get(p.personId)===p.contractId)&&
   !bouts.some(b=>b.participants.some(x=>x.personId===p.personId)&&b.participants.some(x=>x.personId===p.clientId)));
  if(!guide)return angle;
  guides.set(guide.personId,guide);
  return {...angle,actorIds:[...angle.actorIds,guide.personId],
   participants:[...angle.participants,{personId:guide.personId,contractId:guide.contractId}]};
 });
 const matches=bouts.map((m,i)=>{
  const rule=m.championshipId?context.titleRules.get(promotionId)?.get(m.championshipId):null;
  const draw=fallbackDraw&&holdsSingles(m);
  const match=normalizeBookableMatch({...m,matchType:m.matchType??"SINGLES",
   ...(draw?{scriptedWinner:null,scriptedWinnerSide:null,plannedFinish:"TIME_LIMIT_DRAW"}:{}),
   ...(rule==="HARDCORE"?{stipulation:"HARDCORE"}:{}),
   ...(rule==="TIMED_PURE"?{plannedLengthMinutes:Math.min(20,m.plannedLengthMinutes),plannedFinish:"CLEAN_PIN"}:{})});
  const protect=automatic&&["CLEAN_PIN","SUBMISSION"].includes(match.plannedFinish)&&
   match.sides.some(side=>side.sideId!==match.scriptedWinnerSide&&
    side.participants.some(p=>cast.get(p.personId)?.creativeControl==="PROTECTED_FINISHES"));
  const payload=protect&&rule!=="TIMED_PURE"?
   normalizeBookableMatch({...match,plannedFinish:"PROTECTED_FINISH",stipulation:rule==="HARDCORE"?"HARDCORE":undefined}):match;
  const explicitStory=creative?.stories.find(p=>p.programmeId===m.programmeId&&p.format!=="RIVALRY");
  return {slotId:"booker-match-"+i,payload,programmeId:explicitStory?.programmeId,
   linkedProgrammeId:m.programmeId,
   payoff:protect||draw?undefined:m.creativePayoff,supportingProgrammeId:m.supportingProgrammeId};
 });
 const segments=angles.map(payload=>({slotId:payload.slotId,payload,
  programmeId:payload.slotId===card.angle?.payload.slotId&&primary===card.angle?.payload?card.angle.programmeId:
   payload.slotId===primary?.slotId&&story&&speaker===story.aId?story.programmeId:
   payload.slotId===primary?.slotId&&build&&speaker===buildSpeaker?build.id:null,
  payoff:payload.slotId===card.angle?.payload.slotId&&primary===card.angle?.payload?card.angle.payoff:undefined}));
 const runningOrder=[...matches.flatMap((m,i)=>[...segments.filter(x=>x.payload.position===i).map(s=>s.slotId),m.slotId]),
  ...segments.filter(x=>x.payload.position>=matches.length).map(s=>s.slotId)];
 const used=new Set([...matches,...segments].flatMap(m=>m.payload.participants.map(p=>p.personId)));
 const selected=available.filter(p=>used.has(p.personId));
 const appearances=[...selected,...[...guides.values()].filter(p=>!selected.some(s=>s.personId===p.personId))];
 const route=!o.plans.includes(plan)?r.tour?.({day:card.schedule.day,cast:appearances,seriesId:plan.series,
  premium:plan.premium,matches:matches.map(m=>m.payload),allowed:new Set(venues.map(v=>v.id)),
  cash:o.cash,prestige:series?.earnedPrestige}):undefined;
 const venue=venues.find(v=>v.id===(route?.venueId??card.schedule.venueId))!;
 const cost=venue.hire+eventProductionBudget(o.tier,plan.premium?"MAJOR":"REGULAR",venue.hire,venue.capacity*originalTicketYield(plan.pricing,venue.spending),o.support,plan.level,venue.capacity)+
  originalTravelCost(o.tier,used.size,venue.market!==o.home);
 const fees=appearances.reduce((sum,p)=>sum+(p.appearanceFee??0),0);
 const spend=route?.costs??cost+fees;
 if(fees>room||spend>o.cash){
  if(appearances.length>selected.length)return suggestion(o,plan,r,automatic,creative,false);
  throw canBook("Insufficient spending room for this show.");
 }
 const unmet=promises.filter(t=>!matches.some(({payload:m},i)=>m.participants.some(p=>p.personId===t.id&&
  (t.kind!=="PROMISE_FEATURED"||p.contractId===t.contract&&i>=matches.length-(t.role==="MAIN_EVENT"?1:2)))&&
  (!t.title||t.title===m.championshipId)&&t.kind!=="PROMISE_SEGMENT")&&
  !(t.kind==="PROMISE_SEGMENT"&&angles.some(a=>a.actorIds.includes(t.id)&&(!t.manager||a.actorIds.includes(t.manager)))));
 if(automatic&&unmet.some(t=>t.due<=idx&&o.roster.some(p=>p.personId===t.id)))throw canBook("A due commitment needs manual review.");
 return {matches,segments,runningOrder,selected,appearances,venue,day:card.schedule.day,cost:spend,route,
  covered:promises.filter(p=>!unmet.includes(p)),unmet:unmet.length,
  minutes:bouts.reduce((n,m)=>n+m.plannedLengthMinutes,0)+angles.reduce((n,a)=>n+(a.durationMinutes??5),0),target:programme.targetMinutes};
}

export async function previewHeadBooker(pool:TransactionPool,input:CardEditorIdentity&{requestId:string;expectedRevision:number;tone?:HeadBookerTone|null}){
 return withWorldTransaction(pool,async tx=>{
  await tx.query("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY",[]);
  const {worldId,promotionId,showId,requestId,expectedRevision}=input;
  try{
   const o={...await office(tx,input,showId),tone:input.tone??null};
   if(+o.revision!==expectedRevision)throw canBook("World changed. Reload this show.");
   const plan=o.plans.find(x=>x.id===showId);
   if(!plan?.empty)throw canBook("Choose an empty card without a saved outline.");
   if(!plan.venue||!plan.day)throw canBook("Choose a venue and day in Planner first.");
   const context=await readWorldAiBookingContext(tx,worldId,[promotionId],o.idx);
   const separated=await readAiTagSeparations(tx,worldId,[promotionId],o.idx);
   const other=o.plans.filter(p=>p.id!==showId);
   const booked=other.flatMap(p=>p.day&&p.venue?[{showId:p.id,day:p.day,venueId:p.venue,personIds:p.people}]:[]);
   const reserved=new Map(o.roster.filter(p=>other.some(q=>q.people.includes(p.personId))).map(p=>[p.contractId,1]));
   const {matches,segments,runningOrder,selected,minutes,target,unmet,covered}=suggestion(o,plan,
    {context,separated:separated.get(promotionId),reserved,booked},false);
   await cardWriter({...input,matches,segments,runningOrder},"PREVIEW")(tx);
   const concerns=await creativeReviewsInTransaction(tx,worldId,[{showId,promotionId,weekIndex:o.idx,
    slots:matches.map(m=>({slot_id:m.slotId,kind:"MATCH",payload:m.payload}))}]);
   const main=matches.at(-1)?.payload;
   const name=(id:string)=>selected.find(p=>p.personId===id)?.name??null;
   const note=bookerNote({adviser:o.adviser,premium:plan.premium,
    mainEvent:main?main.participants.map(p=>name(p.personId)).filter((n):n is string=>!!n):[],
    angles:segments.length,promisesKept:covered.length,titleMatch:!!main?.championshipId,tone:o.tone});
   return {showId,requestId,revision:expectedRevision,matches,segments,runningOrder,minutes,target,unmet,
    adviser:o.adviser,note,tone:o.tone,
    approvals:creativeApprovalRequired(concerns).length,
    selected:selected.map(p=>({personId:p.personId,contractId:p.contractId,name:p.name,
     appearanceFee:p.appearanceFee,creativeControl:p.creativeControl,division:p.bookingDivision,
     popularity:p.popularity,recognition:p.recognition,presentation:p.presentation,fatigue:p.fatigue,safety:p.safety}))};
  }catch(error){
   if(error instanceof Error&&error.message.startsWith("Head Booker · "))
    return {showId,requestId,revision:expectedRevision,reason:error.message};
   throw error;
  }
 });
}

export type HeadCard={promotionId:string;showId:string;day:number;venueId:string;matches:number;minutes:number;target:number};
/** Only called inside the seeded generation command. Prepare each missing show
 * with the same authority and financial snapshot as a confirmed manual card. */
export async function prepareHeadBooker(tx:SqlRows,input:Controller&{requestId:string;expectedRevision:number},r:Resources){
 const o=await office(tx,input,undefined,!!r.creative);
 const {worldId,promotionId,year,week,idx}=o;
 const due=calendar(o);
 const scope={worldId,year,week,weekIndex:idx};
 const recent=r.creative?.history??[];
 const prior=r.creative?.active??[];
 const reservedByPlayer=(p:AiProgramme)=>p.reservedFinale||
  o.plans.some(plan=>plan.stories.includes(p.programmeId))||o.directions.some(d=>d.id===p.programmeId);
 const stalled=prior.filter(p=>!reservedByPlayer(p)&&(idx-(p.lastWeek??p.started)>=14||idx-p.started>=22));
 const ongoing=prior.filter(p=>!stalled.includes(p));
 const nextPremiumWeek=Array.from({length:Math.min(8,53-week)},(_,i)=>week+i)
  .find(w=>calendar(o,w).some(s=>s.eventType==="MAJOR"));
 const nextPremium=nextPremiumWeek===undefined?null:idx+nextPremiumWeek-week;
 const occupied=new Set(ongoing.flatMap(storyCast));
 const strategy=aiPromotionStrategy({worldSeed:o.seed,promotionId,year,week,...adviserProfile(o)});
 const available=o.roster.filter(p=>!p.protectedStory&&!occupied.has(p.personId)&&
  p.creativeControl!=="FULL_APPROVAL"&&!o.terms.some(t=>t.kind==="AGREE_REST"&&t.id===p.personId));
 const capacity=o.tier==="GLOBAL"&&available.length>=16?2:1;
 const starting=r.creative&&ongoing.length<capacity&&!ongoing.some(p=>idx-p.started<2)&&
  !recent.some(p=>idx-p.ended<=1)?startAiProgramme({seed:o.seed,promotionId,week:idx,roster:available,
   strategy,titles:(r.context.championships.get(promotionId)??[]).filter(t=>
    !o.protectedTitles.includes(t.championshipId)&&
    !o.terms.some(term=>term.kind==="LAST_CHANCE"&&term.title===t.championshipId)&&
    !r.context.interimSingles.get(promotionId)?.some(i=>i.linealId===t.championshipId)),
   contenders:r.context.recentSingles.get(promotionId)??[],
   teams:r.context.teams.filter(t=>!r.separated?.has(aiTagPairKey(t.aId,t.bId))),
   factions:r.creative.factions,history:recent,preferVariety:true,premiumSoon:nextPremium!==null&&nextPremium-idx<=4}):null;
 const creative=r.creative?{stories:[...ongoing,...starting?[starting]:[]],nextPremium}:undefined;
 let archived=false;
 // Share the same mutable reservations with rivals in both passes. No PPV
 // may claim a venue, limited date or performer ahead of a regular show.
 return async (premium:boolean)=>{
  const cards:HeadCard[]=[],reasons:string[]=[];
  const off=!premium&&!due.some(x=>x.eventType==="REGULAR")&&!o.plans.some(x=>!x.premium&&!x.empty);
  const result={cards,reasons,off};
  const existing=o.plans.find(x=>x.premium===premium);
  const target=due.find(x=>(x.eventType==="MAJOR")===premium);
  if(existing?!existing.empty:!target)return result;
  if(!target&&!premium){reasons.push("Head Booker · Off-cadence draft preserved.");return result;}
  const plan:Plan=existing??{
   id:"head-"+createHash("sha256").update(JSON.stringify([worldId,promotionId,year,week,premium])).digest("hex"),
   name:target!.name,series:target!.seriesId,importance:target!.importance,premium,empty:true,day:null,
   venue:null,level:"STANDARD",pricing:"STANDARD",people:[],titles:[],stories:[]};
  const showId=plan.id;
  await tx.query("SAVEPOINT delegated_show",[]);
  try{
   let card:ReturnType<typeof suggestion>;
   try{card=suggestion(o,plan,r,true,creative);}
   catch(error){
    if(!creative||!(error instanceof Error)||!error.message.startsWith("Head Booker · "))throw error;
    card=suggestion(o,plan,r,true);
   }
   const {venue,day,matches,segments,appearances}=card;
   const linked=[...matches.map(m=>({...m,programmeId:m.linkedProgrammeId})),...segments];
   const startsHere=starting&&linked.some(x=>x.programmeId===starting.programmeId);
   if(existing){
    await tx.query(`UPDATE ppw_booking_drafts SET show_day=coalesce(show_day,$3),
     venue_id=coalesce(venue_id,$4),market_id=coalesce(market_id,$5)
     WHERE world_id=$1 AND draft_id=$2 AND status='DRAFT' AND (show_day IS NULL OR venue_id IS NULL)`,
     [worldId,showId,day,venue.id,venue.market]);
   }else{
    await tx.query(`INSERT INTO ppw_booking_drafts(world_id,draft_id,promotion_id,year,week,status,show_day,
     event_type,market_id,venue_id,ticket_strategy,booking_class,show_series_id,show_name,event_importance,production_level)
     VALUES($1,$2,$3,$4,$5,'DRAFT',$6,$7,$8,$9,$14,$10,$11,$12,$13,nullif($15,'STANDARD'))`,
     [worldId,showId,promotionId,year,week,day,target!.eventType,venue.market,venue.id,
      premium?"PREMIUM":"REGULAR",plan.series,plan.name,plan.importance,
      card.route?.ticketStrategy??plan.pricing,card.route?.productionLevel??plan.level]);
   }
   if(startsHere)await insertAiProgrammes(tx,scope,[{promotionId,programme:starting}],o.playerId);
   const write:SaveCardEditorInput={...input,showId,matches,segments,runningOrder:card.runningOrder};
   await cardWriter(write,"LOCK")(tx);
   await checkAndPrepareShow(tx,write);
   const saved=await tx.query(`UPDATE ppw_booking_drafts SET status='SUBMITTED',revision=revision+1
    WHERE world_id=$1 AND draft_id=$2 AND status='DRAFT' AND lock_ready_fingerprint IS NOT NULL RETURNING draft_id`,[worldId,showId]);
   if(!saved.length)throw Error("Delegated card missing confirmation");
   await planAiFinales(tx,worldId,idx,linked.flatMap(slot=>slot.programmeId&&slot.payoff?
    [{promotionId,programmeId:slot.programmeId,showId,slotId:slot.slotId,
     kind:matches.some(m=>m.slotId===slot.slotId)?"MATCH":"SEGMENT",payload:slot.payload,payoff:slot.payoff}]:[]),true);
   if(!archived&&stalled.length){
    await retireAiProgrammes(tx,scope,stalled.map(p=>({promotionId,programmeId:p.programmeId,reason:"STALLED"})),o.playerId);
    archived=true;
   }
   const people=appearances.map(p=>p.personId);
   r.booked.push({showId,day,personIds:people,venueId:venue.id});
   for(const p of appearances)r.reserved.set(p.contractId,(r.reserved.get(p.contractId)??0)+1);
   o.cash-=card.cost;
   o.terms=o.terms.filter(t=>!card.covered.includes(t));
   Object.assign(plan,{day,people,empty:false,venue:venue.id,
    titles:matches.flatMap(m=>m.payload.championshipId?[m.payload.championshipId]:[]),
    stories:[...linked.flatMap(slot=>slot.programmeId?[slot.programmeId]:[]),
     ...matches.flatMap(m=>m.supportingProgrammeId?[m.supportingProgrammeId]:[])]});
   if(!existing)o.plans.push(plan);
   cards.push({promotionId,showId,day,venueId:venue.id,matches:matches.length,minutes:card.minutes,target:card.target});
  }catch(error){
   if(!(error instanceof Error)||"code" in error||!/^Head Booker · |creative agreement|medical|contract|title|commitment|exceeds the|venue unavailable/i.test(error.message))throw error;
   await tx.query("ROLLBACK TO SAVEPOINT delegated_show",[]);
   reasons.push(error.message.startsWith("Head Booker")?error.message:"Head Booker · Card requires contract, title or creative review.");
  }
  await tx.query("RELEASE SAVEPOINT delegated_show",[]);
  return result;
 };
}
