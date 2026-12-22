import {PROGRAMME_HEAT_BANDS} from "../domain/programme-signals.js";
import {earnedProgrammeBuildSql} from "./programme-build-sql.js";
import {stipulationAllowsRunIn} from "../domain/match-stipulations.js";
import {showProgramme} from "../domain/show-delivery.js";
import type {ShowTier} from "../domain/legacy-show-economics.js";
import {broadcastAgreementSql} from "./show-programme-sql.js";
import {championshipRuleError,type HeritageRule} from "../domain/championship-heritage-rule.js";
import {readInterimContestKind} from "../domain/interim-championship.js";
import {incidentRestrictedSql} from "./backstage-incident-availability.js";
import {bookingPacingStyle,stipulatedMatchStyle} from "../simulation/legacy/show-pacing.js";
import {effectiveHouseStyle,type HouseStyleTransition,type Philosophy} from "../domain/promotion-house-style.js";
import {psychologyEffect,readMatchPsychology,recentStipulationEffects,
 type MatchPsychology} from "../domain/booking-psychology.js";
import {originalPersonaBaseline,validatePortablePersona} from "../domain/portable-persona.js";
import type {PortablePersona} from "../domain/portable-identity-types.js";
import {weekDateRangeSql} from "./week-date-sql.js";
import type {TransactionPool} from "./transaction.js";
import {staffAlumnusSql,worldStaffWithAlumni} from "../domain/alumni-staff-catalog.js";
import {evaluateStaffCoverage,medicalInjuryRiskFactor} from "../domain/staff-coverage.js";
import type {StaffRole} from "../domain/world-staff.js";
import type {SqlRows} from "./world-operations.js";
import {withWorldTransaction} from "./transaction.js";
import {readCardParticipants,appearancesFromSlots} from "../domain/card-participants.js";
import {normalizeBookableMatch} from "../domain/bookable-match.js";
import {readCanonicalMatchLayout,requireSupportedScoringLayout} from "../domain/match-sides.js";
import {simulateBookedTagMatch} from "../simulation/tag-match-simulation.js";
import {simulateMultiIndividualMatch} from "../simulation/multi-individual-match.js";
import {isBookableMatchFinish,isNoWinnerMatchFinish,type MatchFinish} from "../simulation/legacy/match-finishes.js";
import {normalizeMatchStyle,defaultMatchStyleForIntent} from "../simulation/legacy/match-style.js";
import type {ProgrammePayoff} from "../domain/programme-finales.js";
import type {AudienceProfile,AudienceTalent} from "../domain/audience-reaction.js";
import {industryEraAudience} from "../domain/industry-era.js";
import {crowdFollowingSql} from "./crowd-following.js";
import {readMatchStipulation,permittedStipulationFinishes,stipulationScoringFinish,
 stipulationInjuryRisk,stipulationMinimumMinutes,type MatchStipulation} from "../domain/match-stipulations.js";
import {isMatchIntent,type MatchIntent,type MatchStyleProfile} from "../simulation/legacy/types.js";
import {adaptBookedSinglesMatch,type WrestlerSimReadiness}
  from "../simulation/booked-match-adapter.js";
import {scoreArchivedSinglesBeforeInjuries,type ScoredWrestler}
  from "../simulation/legacy/match-scoring.js";
import {previewArchivedInjuryStoppage} from "../simulation/legacy/match-injuries.js";
import {readBookedInterference,previewArchivedInterference}
  from "../simulation/legacy/match-interference.js";
import {previewArchivedMatchConsequences}
  from "../simulation/legacy/match-consequences.js";
import {evaluateArchivedMatchPacing,type PacingMatch}
  from "../simulation/legacy/show-pacing.js";
import {evaluateArchivedShowAlignments,sideAlignment,combineArchivedPacingAndAlignments,
 type WrestlerAlignment,type AlignmentChangeMethod}
 from "../simulation/legacy/show-alignment.js";
import {evaluateArchivedProgrammeReactions} from "../simulation/legacy/show-programmes.js";
import {combineArchivedShowMatchContext} from "../simulation/legacy/show-context.js";
import {evaluateArchivedFinishReactions,type FinishedCheatingMatch,
 type HistoricalDirtyFinish} from "../simulation/legacy/show-finishes.js";
import {DeterministicRng,deterministicSeedFromText}
  from "../simulation/legacy/rng.js";

export interface OriginalMatchScoringInput{worldId:string;promotionId:string;showId:string}
type PersonRow={
  person_id:string;status:string;booking_division:string|null;
  name:string;portable_gimmick_id:string|null;persona:unknown;
  in_ring_quality:number|null;match_craft:number|null;presentation:number|null;
  stamina:number|null;safety:number|null;fatigue:number|null;wear:number|null;
  biological_age:number|null;
  popularity:number|null;recognition:number|null;momentum:number|null;career_stage:string|null;
  default_alignment:WrestlerAlignment|null;overness:number|null;gimmick_reception:number|null;
  audience_alignment:WrestlerAlignment|null;local_following:number;
};
type ChemistryRow={person_a_id:string;person_b_id:string;
  compatibility:string|number;familiarity:string|number;matches_together:number};
const pairKey=(a:string,b:string)=>a<b?a+"\\u0000"+b:b+"\\u0000"+a;
const pairIds=(a:string,b:string):[string,string]=>a<b?[a,b]:[b,a];
const assertStat=(v:unknown):v is number=>
  typeof v==="number"&&Number.isFinite(v)&&v>=0&&v<=100;
const opponentPairs=(ids:readonly string[])=>ids.flatMap((id,i)=>
 ids.slice(i+1).map(other=>pairIds(id,other)));
const readPerson=(r:PersonRow):ScoredWrestler=>{
  const all=[r.in_ring_quality,r.match_craft,r.presentation,r.stamina,
    r.safety,r.fatigue,r.wear,r.popularity,r.recognition,r.momentum];
  if(!all.every(assertStat))throw new Error("Original match scoring context is missing a wrestler attribute");
  return {skills:{
    inRingQuality:r.in_ring_quality!,matchCraft:r.match_craft!,
    presentation:r.presentation!,stamina:r.stamina!,safety:r.safety!,
  },fatigue:r.fatigue!,popularity:r.popularity!,
    recognition:r.recognition!,momentum:r.momentum!,wear:r.wear!,
    biologicalAge:r.biological_age??undefined};
};

/** Reuses the original match and show rating equations with a bounded
 * current-week relational projection. This remains a non-mutating PREVIEW:
 * injuries, interference, fatigue consequences, World ledger and programme
 * flow must be integrated before publishing results.
 */
export async function previewArchivedShowMatchScores(pool:TransactionPool,input:OriginalMatchScoringInput){
  if(!input.worldId||!input.promotionId||!input.showId ||
    [input.worldId,input.promotionId,input.showId].some(v=>v.length>200))
    throw new Error("Invalid scoring scope");
  return withWorldTransaction(pool,tx=>previewArchivedShowMatchScoresInTransaction(tx,input));
}
export async function previewArchivedShowMatchScoresInTransaction(
 tx:SqlRows,input:OriginalMatchScoringInput,includeMatchBeats=false,
){
    const shows=await tx.query<{year:number;week:number;seed:string|number;booking_class:"REGULAR"|"PREMIUM";
      event_importance:number|null;injury_rate_multiplier:string|number|null;
      tier:ShowTier;staff_grace_until_week_index:number|null;current_broadcast_valuation:boolean;network_day:number|null;offer_code:string|null;legacy_tv:boolean;programme_name:string|null;
      media_reach:number|null;alignment_history_loaded:boolean;programme_history_loaded:boolean;
      dirty_finish_history_loaded:boolean;linked_programme_matches:boolean;rivalry_slot_ids:string[];
      audience_profile:AudienceProfile|null;house_style?:HouseStyleTransition|null; booking_philosophy?:Philosophy|null;
      show_staff:{staffId:string;role:StaffRole;roleSlot:number;alumnus:unknown}[];
      recent_staff_vacancies:{role:StaffRole;roleSlot:number;endedWeekIndex:number}[]}>(
      `SELECT d.year,d.week,w.seed,d.booking_class,d.event_importance,w.injury_rate_multiplier,
          d.current_broadcast_valuation,network.airing_day AS network_day,network.offer_code,coalesce(p.weekly_media_income,0)>0 AS legacy_tv,
          coalesce(series.name,d.show_name) AS programme_name,p.tier,p.staff_grace_until_week_index,
          w.alignment_history_loaded,w.programme_history_loaded,
          w.dirty_finish_history_loaded,p.media_reach,
          p.house_style,p.booking_philosophy,
          CASE WHEN market.market_id IS NOT NULL THEN jsonb_build_object(
           'interest',market.wrestling_interest,'loyalty',COALESCE(fans.loyalty,50),
           'home',COALESCE(p.home_market_id=d.market_id,false),
           'risk',COALESCE(p.ai_risk_tolerance,50),
           'workrate',COALESCE(p.ai_match_quality_preference,50),
           'stars',COALESCE(p.ai_star_preference,50)) END AS audience_profile,
          ARRAY(SELECT jsonb_build_object('staffId',employee.staff_id,'role',employee.role,
           'roleSlot',employee.role_slot,'alumnus',${staffAlumnusSql("employee")}) FROM ppw_staff_employments employee
           WHERE employee.world_id=d.world_id
            AND employee.promotion_id=d.promotion_id
            AND employee.status='ACTIVE'
            AND employee.start_week_index <= (d.year-1)*52+d.week-1
            AND employee.expires_week_index >= (d.year-1)*52+d.week-1
           ORDER BY employee.role,employee.role_slot)
           AS show_staff,
          ARRAY(SELECT jsonb_build_object('role',ended.role,'roleSlot',ended.role_slot,'endedWeekIndex',max(ended.ended_week_index))
           FROM ppw_staff_employments ended
           WHERE ended.world_id=d.world_id
            AND ended.promotion_id=d.promotion_id
            AND ended.status='ENDED'
            AND ended.ended_week_index <= (d.year-1)*52+d.week-1
            AND ended.ended_week_index > (d.year-1)*52+d.week-5
           GROUP BY ended.role,ended.role_slot)
           AS recent_staff_vacancies,
          EXISTS(SELECT 1 FROM ppw_programme_match_activities a
            WHERE a.world_id=d.world_id AND a.draft_id=d.draft_id
              AND a.promotion_id=d.promotion_id AND a.kind='MATCH')
          AS linked_programme_matches,
          ARRAY(SELECT DISTINCT a.slot_id FROM ppw_programme_match_activities a
           JOIN ppw_programmes rivalry USING(world_id,promotion_id,programme_id)
           WHERE (a.world_id,a.promotion_id,a.draft_id)=(d.world_id,d.promotion_id,d.draft_id)
            AND rivalry.status='ACTIVE' AND rivalry.programme_format='RIVALRY') AS rivalry_slot_ids
        FROM ppw_booking_drafts d
        JOIN ppw_worlds w ON w.world_id=d.world_id
          AND w.year=d.year AND w.week=d.week AND w.phase='RESOLVING'
        JOIN ppw_promotions p ON p.world_id=d.world_id
          AND p.promotion_id=d.promotion_id AND p.lifecycle='ACTIVE'
        LEFT JOIN LATERAL (${broadcastAgreementSql("d.world_id","d.promotion_id","(d.year-1)*52+d.week-1")}) network
         ON d.booking_class='REGULAR'
        LEFT JOIN ppw_show_series series ON (series.world_id,series.promotion_id,series.series_id)=
         (d.world_id,d.promotion_id,d.show_series_id)
        JOIN ppw_week_resource_clearances c ON c.world_id=d.world_id
          AND c.year=d.year AND c.week=d.week
        LEFT JOIN ppw_markets market ON market.world_id=d.world_id
          AND market.market_id=d.market_id
        LEFT JOIN ppw_promotion_market_states fans ON fans.world_id=d.world_id
          AND fans.promotion_id=d.promotion_id AND fans.market_id=market.market_id
        WHERE d.world_id=$1 AND d.promotion_id=$2 AND d.draft_id=$3
          AND d.status='SUBMITTED' FOR UPDATE OF w`,
      [input.worldId,input.promotionId,input.showId],
    );
    if(shows.length!==1)throw new Error("A cleared submitted resolving show is required");
    const show=shows[0]!;
    if(!assertStat(show.event_importance))
      throw new Error("Original event importance has not been migrated");
    const showWeekIndex=(show.year-1)*52+show.week-1;
    const resolvedShowStaff=worldStaffWithAlumni(show.seed,[],(show.show_staff??[]).flatMap(
     employee=>employee.alumnus?[employee.alumnus]:[])).filter(s=>
      (show.show_staff??[]).some(employee=>employee.staffId===s.staffId));
    const slotByStaffId=new Map((show.show_staff??[]).map(e=>[e.staffId,e.roleSlot]));
    const staffCoverage=evaluateStaffCoverage({
     tier:show.tier,
     weekIndex:showWeekIndex,
     staffGraceUntilWeekIndex:show.staff_grace_until_week_index??null,
     activeRoles:resolvedShowStaff.map(s=>({...s,roleSlot:slotByStaffId.get(s.staffId)??1})),
     recentVacancies:show.recent_staff_vacancies??[],
    });
    const staffInjuryFactor=medicalInjuryRiskFactor({
     medicalStaff:resolvedShowStaff.find(s=>s.role==="MEDICAL")??null,
     medicalUncovered:staffCoverage.medicalUncovered,
     refereeUncovered:staffCoverage.refereeUncovered,
    });
    const slots=await tx.query<{
      slot_id:string;position:number;kind:string;payload:unknown;title_prestige:number|null;title_promotion_id:string|null;heritage_rule:HeritageRule|null;
      named_teams?:{name:string;people:string[]}[];
    }>(
      `SELECT slot_id,position,kind,payload,
        coalesce(c.prestige,
         CASE WHEN contender_c.prestige IS NOT NULL THEN round(contender_c.prestige * 0.45)::integer
          WHEN slot.payload ? 'matchStakes' THEN 50 END) AS title_prestige,
        c.promotion_id AS title_promotion_id,c.heritage_rule
       ${includeMatchBeats?`,CASE WHEN slot.kind='MATCH' AND payload->>'matchType' IN ('TAG','MULTI_TEAM') THEN ARRAY(
         SELECT jsonb_build_object('name',team.name,'people',array_agg(member.person_id))
         FROM ppw_tag_teams team JOIN ppw_tag_team_members member USING(world_id,team_id)
         WHERE team.world_id=slot.world_id AND team.status='ACTIVE' AND member.active
          AND (team.formed_week_index IS NULL OR team.formed_week_index<=${showWeekIndex})
          AND member.person_id IN (SELECT participant->>'personId' FROM jsonb_array_elements(slot.payload->'participants') participant)
         GROUP BY team.team_id,team.name
         HAVING count(*)=2 AND count(*)=(SELECT count(*) FROM ppw_tag_team_members all_members
          WHERE all_members.world_id=slot.world_id AND all_members.team_id=team.team_id AND all_members.active)
         ORDER BY team.team_id LIMIT 120) END AS named_teams`:""}
       FROM ppw_card_slots slot
        LEFT JOIN ppw_championships c ON c.world_id=slot.world_id AND c.promotion_id=coalesce((
         SELECT slot.payload->>'titlePromotionId' FROM ppw_shared_supershows j
         WHERE j.world_id=slot.world_id AND j.show_id=slot.draft_id AND j.promotion_a=$3
          AND j.status='SUBMITTED' AND slot.payload->>'titlePromotionId' IN (j.promotion_a,j.promotion_b)
        ),$3)
         AND c.championship_id=slot.payload->>'championshipId' AND c.status='ACTIVE'
        LEFT JOIN ppw_championships contender_c ON contender_c.world_id=slot.world_id AND contender_c.promotion_id=$3
         AND contender_c.championship_id=slot.payload->'contenderStakes'->>'championshipId' AND contender_c.status='ACTIVE'
        WHERE slot.world_id=$1 AND slot.draft_id=$2 ORDER BY position LIMIT 101`,
      [input.worldId,input.showId,input.promotionId],
    );
    if(slots.length===0||slots.length>100)throw new Error("Invalid scored show card");
    const matches=slots.filter(s=>s.kind==="MATCH");
    if(matches.length===0)throw new Error("No matches on scored show");
    for(const slot of matches)if(slot.heritage_rule){
     const invalid=championshipRuleError(slot.heritage_rule,normalizeBookableMatch(slot.payload));
     if(invalid)throw new Error(invalid);
    }
    const appearances=new Set<string>();
    const interferers=new Set<string>();
    const bookedForShow=new Set<string>();
    // A contracted run-in is a genuine appearance, even without an extra
    // angle. Existing participant and run-in contracts were checked together
    // before World resource clearance. No extra wrestler query.
    for(const p of appearancesFromSlots(slots.map(s=>s.payload)))
      bookedForShow.add(p.personId);
    const pairMap=new Map<string,[string,string]>();
    const tagPairs=new Map<string,[string,string]>();
    const layouts=matches.map(m=>readCanonicalMatchLayout(m.payload));
    for(const [i,slot] of matches.entries()){
      const layout=layouts[i]!;
      const kind=requireSupportedScoringLayout(layout);
      const interruption=readBookedInterference(slot.payload);
      if(interruption)interferers.add(interruption.personId);
      const ids=readCardParticipants(slot.payload);
      for(const p of ids)appearances.add(p.personId);
      if(kind==="SINGLES"){
        const [a,b]=pairIds(ids[0]!.personId,ids[1]!.personId);
        pairMap.set(pairKey(a,b),[a,b]);
      }else if(kind==="TRIPLE_THREAT"||kind==="FOUR_WAY"){
        for(const [a,b] of opponentPairs(ids.map(p=>p.personId)))pairMap.set(pairKey(a,b),[a,b]);
      }else if(kind==="TAG"||kind==="MULTI_TEAM"){
        for(const side of layout.sides){
          for(let i=0;i<side.participants.length;i++){
            for(let j=i+1;j<side.participants.length;j++){
              const [a,b]=pairIds(side.participants[i]!.personId,
                side.participants[j]!.personId);
              tagPairs.set(pairKey(a,b),[a,b]);
            }
          }
        }
      }
    }
    if(appearances.size>100||pairMap.size>600||
       tagPairs.size>1000||interferers.size>100)
      throw new Error("Original match scoring input too large");
    const allPeople=[...new Set([...appearances,...interferers])].sort();
    if(allPeople.length>200)throw new Error("World-scoped scoring roster exceeds batch limit");
    // Other promotions' previously locked cards are authoritative. An injury
    // resolved earlier THIS SAME week cannot void those player-authored bouts.
    // Past-week injuries still strictly block scoring and all new bookings.
    const persons=await tx.query<PersonRow>(
      `SELECT p.person_id,
        CASE WHEN ${incidentRestrictedSql("p.world_id","p.person_id","$3")} THEN 'TEMPORARILY_UNAVAILABLE'
         WHEN p.status='INJURED' AND EXISTS (
         SELECT 1 FROM ppw_medical_absences medical
         WHERE medical.world_id=p.world_id AND medical.person_id=p.person_id
          AND medical.status='ACTIVE' AND medical.injured_week_index=$3)
        THEN 'ACTIVE' ELSE p.status END AS status,
        p.booking_division,p.in_ring_quality,p.match_craft,
        p.presentation,p.stamina,p.safety,p.fatigue,p.wear,p.biological_age,
        p.popularity,p.recognition,p.momentum,p.default_alignment,p.career_stage,p.overness,p.gimmick_reception,
        coalesce(a.alignment,p.default_alignment) AS audience_alignment,
        ${crowdFollowingSql("fan","$3")} AS local_following
        ${includeMatchBeats?",p.name,p.portable_gimmick_id,identity.persona":""}
        FROM ppw_people p
        LEFT JOIN ppw_crowd_following fan ON (fan.world_id,fan.promotion_id,fan.person_id,fan.context)
         =(p.world_id,$4,p.person_id,'MATCH')
        LEFT JOIN ppw_promotion_wrestler_alignments a ON (a.world_id,a.promotion_id,a.person_id)
         =(p.world_id,$4,p.person_id) AND a.wrestler_approved AND a.approval_receipt_id IS NOT NULL
         AND $3 BETWEEN a.starts_week_index AND a.expires_week_index
        ${includeMatchBeats?`LEFT JOIN ppw_portable_personas identity
          ON identity.world_id=p.world_id AND identity.person_id=p.person_id`:""}
        WHERE p.world_id=$1 AND p.person_id=ANY($2::text[])`,
      [input.worldId,allPeople,(show.year-1)*52+show.week-1,input.promotionId],
    );
    if(persons.filter(p=>appearances.has(p.person_id)).length!==appearances.size)
      throw new Error("Scoring wrestler not found in World");
    const interfererProfiles=new Map(persons.map(p=>[p.person_id,p]));
    const talent=new Map<string,ScoredWrestler>();
    const divisions=new Map<string,string>();
    const baseAlignments=new Map<string,WrestlerAlignment|null>();
    for(const p of persons){
      baseAlignments.set(p.person_id,p.default_alignment);
      if(!appearances.has(p.person_id))continue;
      if(p.status!=="ACTIVE")throw new Error("Inactive wrestler cannot be scored");
      if(p.booking_division!=="MEN"&&p.booking_division!=="WOMEN")
        throw new Error("Missing canonical booking division for scoring");
      talent.set(p.person_id,readPerson(p));divisions.set(p.person_id,p.booking_division);
    }
    const thisWeek=(show.year-1)*52+show.week-1;
    const stipulations=matches.map((slot,index)=>readMatchStipulation(
     (slot.payload as Record<string,unknown>).stipulation,requireSupportedScoringLayout(layouts[index]!)));
    const special=[...new Set(stipulations.filter(stip=>stip!=="STANDARD"))];
    const recent=includeMatchBeats&&special.length&&thisWeek>0?await tx.query<{stipulation:string;repetitions:number}>(`
     SELECT slot.payload->>'stipulation' AS stipulation,count(*)::int AS repetitions
     FROM ppw_completed_shows history
     JOIN ppw_completed_show_matches result ON result.world_id=history.world_id AND result.show_id=history.show_id
     JOIN ppw_card_slots slot ON slot.world_id=result.world_id AND slot.draft_id=result.show_id AND slot.slot_id=result.match_id
     WHERE history.world_id=$1 AND history.promotion_id=$2
      AND ${weekDateRangeSql("history","greatest(0,$3::integer-6)","$3::integer-1")}
      AND result.actual_finish<>'INJURY_STOPPAGE'
      AND slot.payload->>'stipulation'=ANY($4::text[])
     GROUP BY slot.payload->>'stipulation'
    `,[input.worldId,input.promotionId,thisWeek,special]):[];
    const repeats=new Map(recent.map(row=>[row.stipulation,row.repetitions]));
    const psychologyByMatch=new Map<string,MatchPsychology>();
    const physicalByMatch=new Map<string,{fatigue:number;wear:number}>();
    function presentation(slotId:string,layout:typeof layouts[number],length:number,chemistry:number,
     creativity:MatchPsychology,stip:MatchStipulation){
     const hasPsychology=Boolean(creativity.tempo||creativity.directive||creativity.afterBell);
     if(hasPsychology)psychologyByMatch.set(slotId,creativity);
     const special=includeMatchBeats&&stip!=="STANDARD";
     if(!hasPsychology&&!special)return {};
     const people=layout.participants.map(({personId})=>talent.get(personId)!);
     const avg=(value:(person:ScoredWrestler)=>number)=>people.reduce((sum,p)=>sum+value(p),0)/people.length;
     const winner=layout.sides.find(side=>side.sideId===layout.scriptedWinnerSide);
     const veterans=(side:typeof winner)=>side?.participants.some(({personId})=>
      ["VETERAN","SPECIAL_ATTRACTION"].includes(interfererProfiles.get(personId)?.career_stage??""));
     const stars=(person:{personId:string})=>talent.get(person.personId)!.popularity;
     const starGap=winner?winner.participants.reduce((sum,p)=>sum+stars(p),0)/winner.participants.length-
      avg(person=>person.popularity):0;
     const effects=psychologyEffect(creativity,{minutes:length,chemistry,starGap,
      veteranHandoff:!veterans(winner)&&layout.sides.some(side=>side!==winner&&veterans(side)),
      stamina:avg(p=>p.skills.stamina),craft:avg(p=>p.skills.matchCraft),ring:avg(p=>p.skills.inRingQuality),
      presentation:avg(p=>p.skills.presentation),fatigue:avg(p=>p.fatigue)});
     const exposure=special?recentStipulationEffects(repeats.get(stip)??0):{crowd:0,injuryRate:1,wear:0};
     physicalByMatch.set(slotId,{fatigue:effects.fatigue,wear:exposure.wear});
     return {presentationAdjustment:{execution:effects.execution,crowd:effects.crowd+exposure.crowd},
      extraRisk:effects.injuryRate*exposure.injuryRate};
    }
    const pairs=[...pairMap.values()].sort((a,b)=>
      pairKey(...a).localeCompare(pairKey(...b),"en"));
    const chemistry=await tx.query<ChemistryRow>(
      `SELECT c.person_a_id,c.person_b_id,c.compatibility,
            c.familiarity,c.matches_together
         FROM ppw_working_chemistry c
         JOIN unnest($2::text[],$3::text[]) AS asked(a,b)
           ON c.person_a_id=asked.a AND c.person_b_id=asked.b
        WHERE c.world_id=$1 AND c.context='SINGLES'`,
      [input.worldId,pairs.map(p=>p[0]),pairs.map(p=>p[1])],
    );
    if(chemistry.length>pairs.length)throw new Error("Duplicate chemistry records");
    const mutableChem=new Map<string,{compatibility:number;familiarity:number}>();
    for(const c of chemistry){
      const compatibility=Number(c.compatibility),familiarity=Number(c.familiarity);
      if(!Number.isFinite(compatibility)||compatibility < -12||compatibility>13||
        !assertStat(familiarity))throw new Error("Invalid historical chemistry record");
      mutableChem.set(pairKey(c.person_a_id,c.person_b_id),{compatibility,familiarity});
    }
    const tags=[...tagPairs.values()].sort((a,b)=>
      pairKey(...a).localeCompare(pairKey(...b),"en"));
    const tagChemistry=tags.length?await tx.query<Omit<ChemistryRow,"compatibility"|"familiarity">&{
     compatibility:string|number|null;familiarity:string|number|null;cohesive:boolean}>(`
      SELECT asked.a AS person_a_id,asked.b AS person_b_id,c.compatibility,c.familiarity,c.matches_together,
       (bond.person_a_id IS NOT NULL AND EXISTS(
        SELECT 1 FROM ppw_stable_memberships first
        JOIN ppw_stable_memberships second USING(world_id,promotion_id,stable_id)
        JOIN ppw_stables stable USING(world_id,promotion_id,stable_id)
        WHERE first.world_id=$1 AND first.promotion_id=$4 AND first.person_id=asked.a
         AND second.person_id=asked.b AND first.active AND second.active AND stable.status='ACTIVE'
       )) AS cohesive
      FROM unnest($2::text[],$3::text[]) AS asked(a,b)
      LEFT JOIN ppw_working_chemistry c ON c.world_id=$1 AND c.context='TAG'
       AND c.person_a_id=asked.a AND c.person_b_id=asked.b
      LEFT JOIN ppw_wrestler_relationships bond ON bond.world_id=$1
       AND bond.person_a_id=asked.a AND bond.person_b_id=asked.b AND bond.familiarity>=4
       AND bond.professional_trust>=51 AND bond.last_change_type='IMPROVEMENT'
      WHERE c.world_id IS NOT NULL OR bond.person_a_id IS NOT NULL`,
      [input.worldId,tags.map(x=>x[0]),tags.map(x=>x[1]),input.promotionId]):[];
    if(tagChemistry.length>tags.length)throw new Error("Duplicate tag chemistry");
    const mutableTagChem=new Map<string,{compatibility:number;familiarity:number}>();
    const cohesivePairs=new Set<string>();
    for(const c of tagChemistry){
      const key=pairKey(c.person_a_id,c.person_b_id);
      if(c.cohesive)cohesivePairs.add(key);
      if(c.compatibility===null||c.familiarity===null)continue;
      const compatibility=Number(c.compatibility),familiarity=Number(c.familiarity);
      if(!Number.isFinite(compatibility)||compatibility< -12||compatibility>13||
       !assertStat(familiarity))throw new Error("Invalid team chemistry");
      mutableTagChem.set(key,{compatibility,familiarity});
    }
    const worldSeed=String(show.seed);
    const readiness=new Map<string,WrestlerSimReadiness>(talent);
    const projections=matches.map((slot,index)=>{
      const layout=layouts[index]!;
      const format=requireSupportedScoringLayout(layout);
      const raw=slot.payload as Record<string,unknown>;
      const matchPsychology=readMatchPsychology(raw,{format,size:layout.sides[0]!.participants.length,
       elimination:layout.ruleset==="ELIMINATION",finish:String(raw.plannedFinish??"CLEAN_PIN"),
       championship:typeof raw.championshipId==="string",winner:layout.scriptedWinnerSide!==null});
      if(format==="TRIPLE_THREAT"||format==="FOUR_WAY"||format==="BATTLE_ROYAL"){
        const intent=raw.intent??"COMPETITIVE";
        const stip=readMatchStipulation(raw.stipulation,format);
        const finish=raw.plannedFinish??(format==="BATTLE_ROYAL"?
          "OVER_THE_TOP_ROPE":"CLEAN_PIN");
        const scoringFinish=format==="BATTLE_ROYAL"?"CLEAN_PIN":
         stipulationScoringFinish(String(finish));
        const length=raw.plannedLengthMinutes??18;
        if(!isMatchIntent(intent)||
          !permittedStipulationFinishes(stip,format).includes(String(finish))||
          raw.interference!==undefined||raw.style!==undefined||
          typeof length!=="number"||!Number.isInteger(length)||
          length<stipulationMinimumMinutes(stip)||length>60)
         throw new Error("Unsupported multi-person intent, finish, run-in or length");
        const ids=layout.participants.map(x=>x.personId);
        if(new Set(ids.map(id=>divisions.get(id))).size!==1)
         throw new Error("Mixed booking divisions are not supported in multi-person matches");
        if(show.injury_rate_multiplier===null||show.media_reach===null||
          !Number.isFinite(Number(show.injury_rate_multiplier))||
          !Number.isFinite(show.media_reach))
         throw new Error("Canonical multi-person injury or media ruleset missing");
        const pairs=ids.length<=4?opponentPairs(ids):[];
        const modifier=pairs.length?pairs.reduce((sum,[a,b])=>{
         const chem=mutableChem.get(pairKey(a,b));
         if(chem)return sum+chem.compatibility*.35+Math.min(2,chem.familiarity*.025);
         const rng=new DeterministicRng(deterministicSeedFromText(`${worldSeed}:chemistry:SINGLES:${a}:${b}`));
         return sum+rng.float(-12,13)*.35;
        },0)/pairs.length:0;
        const effects=presentation(slot.slot_id,layout,length,modifier,matchPsychology,stip);
        const result=simulateMultiIndividualMatch({
          presentationAdjustment:effects.presentationAdjustment,distinctAttraction:includeMatchBeats,
          layout,wrestlers:talent,worldSeed:String(show.seed),
          matchId:`${input.showId}:${slot.slot_id}`,
          order:index+1,eventImportance:show.event_importance!,
          intent,style:stipulatedMatchStyle(stip,defaultMatchStyleForIntent(intent)),
          chemistryModifier:modifier,stipulation:stip,plannedFinish:
           scoringFinish as "CLEAN_PIN"|"FLASH_PIN"|"SUBMISSION"|"PROTECTED_FINISH",
          plannedLengthMinutes:length,
          injuryRateMultiplier:Math.min(10,Number(show.injury_rate_multiplier)*
           staffInjuryFactor*stipulationInjuryRisk(stip)*(effects.extraRisk??1)),
          mediaReach:show.media_reach,isMainEvent:index===matches.length-1,
        });
        const winningIndex=layout.sides.findIndex(x=>
         x.sideId===layout.scriptedWinnerSide);
        return {multi:{layout,result},tag:null,
         slotId:slot.slot_id,position:slot.position,plannedMinutes:length,
         winnerId:ids[winningIndex]!,
         personIds:[ids[0]!,ids[1]!] as [string,string],
         plannedFinish:finish as "CLEAN_PIN"|"FLASH_PIN"|"SUBMISSION"|"PROTECTED_FINISH",
         authoredFinish:String(finish),stipulation:stip,
         finishCheaterId:null,readiness:"READY" as const,chemistryModifier:Math.round(modifier*1000)/1000,
         score:result.score,injuryPreview:null,interferencePreview:{
          crowdResponse:result.score.crowdResponse,actualFinish:result.actualFinish,
          actualWinnerId:ids[layout.sides.findIndex(s=>s.sideId===result.actualWinnerSide)]!,
          injuryStoppage:result.injuryStoppage,
          plannedWinnerId:ids[winningIndex]!,plannedFinish:finish,
          interference:null,stage:"POST_INTERFERENCE_PRE_SHOW_FLOW" as const,
         },consequencesPreview:null};
      }
      if(format==="TAG"||format==="MULTI_TEAM"){
        const participantIds=layout.participants.map(x=>x.personId);
        if(new Set(participantIds.map(id=>divisions.get(id))).size!==1)
          throw new Error("Mixed booking divisions cannot form a team match");
        const intent=raw.intent??"COMPETITIVE";
        const stipulated=readMatchStipulation(raw.stipulation,format);
        const authoredFinish=String(raw.plannedFinish??"CLEAN_PIN");
        const plannedFinish=stipulationScoringFinish(authoredFinish) as MatchFinish;
        if(isNoWinnerMatchFinish(authoredFinish)||stipulated==="FACTION_WAR")normalizeBookableMatch(raw);
        const length=raw.plannedLengthMinutes??18;
        if(!isMatchIntent(intent)||
          !permittedStipulationFinishes(stipulated,format).includes(authoredFinish)||
          !isBookableMatchFinish(plannedFinish)||
          typeof length!=="number"||!Number.isInteger(length)||
          length<stipulationMinimumMinutes(stipulated)||length>60||
          raw.style!==undefined)
          throw new Error("Unsupported tag match intent, duration, finish or style");
        let modifier=0;
        for(const side of layout.sides){
          let sideSum=0,pairCount=0;
          for(let i=0;i<side.participants.length;i++){
           for(let j=i+1;j<side.participants.length;j++){
            const [a,b]=pairIds(side.participants[i]!.personId,
              side.participants[j]!.personId);
            const key=pairKey(a,b);
            let chem=mutableTagChem.get(key);
            if(!chem){
              const rng=new DeterministicRng(deterministicSeedFromText(
                `${worldSeed}:chemistry:TAG:${a}:${b}`));
              chem={compatibility:Math.round(rng.float(-12,13)*10)/10,
                familiarity:0};
              mutableTagChem.set(key,chem);
            }
            sideSum+=chem.compatibility*.55+chem.familiarity*.04+(cohesivePairs.has(key)?.35:0);
            chem.familiarity=Math.min(100,chem.familiarity+4);
            pairCount++;
           }
          }
          // Normalise each side by its pairs: 5v5 must not earn 10 times
          // as much chemistry simply for having 10 teammate pairs.
          modifier+=sideSum/pairCount*2/layout.sides.length;
        }
        const interruption=readBookedInterference(slot.payload);
        if(!stipulationAllowsRunIn(stipulated)&&interruption)
         throw new Error("Stipulated matches forbid outside interference");
        if(format==="MULTI_TEAM"&&interruption)
          throw new Error("Multi-team interference is not yet bookable");
        const profile=interruption?interfererProfiles.get(interruption.personId):null;
        const rate=show.injury_rate_multiplier===null?null:
          Number(show.injury_rate_multiplier);
        // Strictly refuse unresolved injury settings; never fabricate them.
        if(rate===null)throw new Error("Tag medical ruleset not imported");
        if(typeof show.media_reach!=="number"||
          !Number.isFinite(show.media_reach))
          throw new Error("Tag wrestler career progression requires imported promotion media reach");
        const effects=presentation(slot.slot_id,layout,length,modifier,matchPsychology,stipulated);
        const result=simulateBookedTagMatch({
          presentationAdjustment:effects.presentationAdjustment,distinctAttraction:includeMatchBeats,
          layout,wrestlers:talent,worldSeed,
          matchId:`${input.showId}:${slot.slot_id}`,order:index+1,
          eventImportance:show.event_importance!,
          intent,plannedFinish,
          style:stipulatedMatchStyle(stipulated,defaultMatchStyleForIntent(intent)),
          plannedLengthMinutes:length,chemistryModifier:modifier,
          stipulation:stipulated,injuryRateMultiplier:Math.min(10,rate*staffInjuryFactor*stipulationInjuryRisk(stipulated)*(effects.extraRisk??1)),
          mediaReach:show.media_reach,
          isMainEvent:index===matches.length-1,
          interference:interruption,
          interferer:profile?{
            active:profile.status==="ACTIVE",
            appearanceCommitted:bookedForShow.has(interruption!.personId),
            presentation:profile.presentation}:null,
        });
        return {multi:null,tag:{layout,result},slotId:slot.slot_id,position:slot.position,
          plannedMinutes:length,
          winnerId:result.injury.plannedWinnerId,
          personIds:[layout.sides[0]!.participants[0]!.personId,
            layout.sides[1]!.participants[0]!.personId] as [string,string],
          finishCheaterId:null,plannedFinish,authoredFinish,
          stipulation:stipulated,readiness:"READY" as const,
          chemistryModifier:Math.round(modifier*1000)/1000,
          score:result.score,injuryPreview:result.injury,
          interferencePreview:result.final,
          consequencesPreview:null};
      }
      const stipulated=readMatchStipulation(raw.stipulation,format);
      const authoredFinish=String(raw.plannedFinish??"CLEAN_PIN");
      const scoringBooking=isNoWinnerMatchFinish(authoredFinish)?normalizeBookableMatch(raw):raw;
      if(!permittedStipulationFinishes(stipulated,format).includes(authoredFinish))
       throw new Error("Illegal finish for stipulated singles match");
      if(!stipulationAllowsRunIn(stipulated)&&raw.interference!==undefined)
       throw new Error("Stipulated singles cannot book outside interference");
      const scoringFinish=stipulationScoringFinish(authoredFinish);
      const baseline=adaptBookedSinglesMatch(
       {...scoringBooking,plannedFinish:scoringFinish},readiness);
      const elevated=stipulatedMatchStyle(stipulated,baseline.style);
      const match=elevated?adaptBookedSinglesMatch(
       {...scoringBooking,plannedFinish:scoringFinish,style:elevated},readiness):baseline;
      if(divisions.get(match.personIds[0])!==divisions.get(match.personIds[1]))
        throw new Error("Mixed booking division cannot be scored as singles");
      const [a,b]=pairIds(match.personIds[0],match.personIds[1]);
      const key=pairKey(a,b);
      let chem=mutableChem.get(key);
      if(!chem){
        const rng=new DeterministicRng(deterministicSeedFromText(
          `${worldSeed}:chemistry:SINGLES:${a}:${b}`));
        chem={compatibility:Math.round(rng.float(-12,13)*10)/10,familiarity:0};
        mutableChem.set(key,chem);
      }
      // getOrCreateChemistry in original matches.ts applies current familiarity
      // THEN increments by 3. Mirror that in local memory for repeated bouts.
      const chemistryModifier=chem.compatibility*(0.45+chem.familiarity/180)+
        Math.min(5,chem.familiarity/10);
      chem.familiarity=Math.min(100,chem.familiarity+3);
      const effects=presentation(slot.slot_id,layout,match.plannedLengthMinutes,chemistryModifier,matchPsychology,stipulated);
      const scoringInput={
        presentationAdjustment:effects.presentationAdjustment,distinctAttraction:includeMatchBeats,
        worldSeed,matchId:`${input.showId}:${slot.slot_id}`,
        order:index+1,eventImportance:show.event_importance!,
        intent:match.intent,style:match.explicitStyle?match.style:null,
        plannedFinish:match.plannedFinish,
        plannedLengthMinutes:match.plannedLengthMinutes,chemistryModifier,
        stipulation:stipulated,
        people:[talent.get(match.personIds[0])!,talent.get(match.personIds[1])!] as
          [ScoredWrestler,ScoredWrestler],
      };
      const score=scoreArchivedSinglesBeforeInjuries(scoringInput);
      const injuryRate=show.injury_rate_multiplier===null?null:
        Math.min(10,Number(show.injury_rate_multiplier)*staffInjuryFactor*
         stipulationInjuryRisk(stipulated)*(effects.extraRisk??1));
      const injuryPreview=injuryRate===null?null:previewArchivedInjuryStoppage({
        ...scoringInput,personIds:match.personIds,bookedWinnerId:match.winnerId,
        injuryRateMultiplier:injuryRate,
      });
      // Can't process run-ins until the injury outcome is known: medical
      // stoppages always supersede scripted interference.
      const interruption=readBookedInterference(slot.payload);
      const profile=interruption?interfererProfiles.get(interruption.personId):null;
      const interferencePreview=injuryPreview===null?null:previewArchivedInterference(
        injuryPreview,interruption,profile?{
          active:profile.status==="ACTIVE",
          appearanceCommitted:bookedForShow.has(interruption!.personId),
          presentation:profile.presentation,
        }:null);
      const mediaReach=show.media_reach;
      const hasMediaReach=typeof mediaReach==="number" &&
        Number.isFinite(mediaReach) && mediaReach>=0 && mediaReach<=1000000;
      const consequencesPreview=interferencePreview!==null &&
        hasMediaReach ? previewArchivedMatchConsequences({
          booked:{...scoringInput,personIds:match.personIds,
            bookedWinnerId:match.winnerId,injuryRateMultiplier:injuryRate!},
          injury:injuryPreview!,final:interferencePreview,
          mediaReach:mediaReach!,isMainEvent:index===matches.length-1,
        }):null;
      return {multi:null,tag:null,slotId:slot.slot_id,position:slot.position,
        plannedMinutes:match.plannedLengthMinutes,winnerId:match.winnerId,
        personIds:match.personIds,finishCheaterId:match.finishCheaterId,
        plannedFinish:match.plannedFinish,authoredFinish,stipulation:stipulated,
        readiness:match.status,
        chemistryModifier:Math.round(chemistryModifier*1000)/1000,score:injuryPreview?.preInjury??score,
        injuryPreview,interferencePreview,consequencesPreview};
    });
    // All match crowd reactions must exist before inferring the card's pacing.
    // A missing injury ruleset, segment resolution or storyline context must
    // never be mistaken for an official completed show score.
    const readyForPacing=projections.every(match=>match.interferencePreview!==null);
    const pacingCard:PacingMatch[]=readyForPacing?projections.map((match,index)=>{
      const original=matches[index]!.payload as Record<string,unknown>;
      const intent=(original.intent??"COMPETITIVE") as MatchIntent;
      const style=original.style as MatchStyleProfile|undefined;
      return {matchId:match.slotId,position:match.position,intent,
        style:bookingPacingStyle(intent,style,match.stipulation,psychologyByMatch.get(match.slotId)?.tempo),
        crowdResponse:match.interferencePreview!.crowdResponse};
    }):[];
    const showPacingPreview=readyForPacing?
      evaluateArchivedMatchPacing(pacingCard):null;
    // Never interpret an unimported archive as zero prior turns. The
    // canonical promotion override and 8-week changed-history are batch
    // projected only after confirmed historical coverage and match scoring.
    let showAlignmentPreview:ReturnType<typeof combineArchivedPacingAndAlignments>|null=null;
    if(showPacingPreview!==null && show.alignment_history_loaded){
      const ids=[...appearances].sort();
      const overrides=await tx.query<{person_id:string;alignment:WrestlerAlignment}>(
        `SELECT person_id,alignment FROM ppw_promotion_wrestler_alignments
           WHERE world_id=$1 AND promotion_id=$2
             AND person_id=ANY($3::text[])
             AND wrestler_approved=true AND approval_receipt_id IS NOT NULL
             AND starts_week_index<=$4 AND expires_week_index>=$4`,
        [input.worldId,input.promotionId,ids,(show.year-1)*52+show.week-1],
      );
      const actual=new Map(baseAlignments);
      for(const o of overrides)actual.set(o.person_id,o.alignment);
      {
        const currentWeekIndex=(show.year-1)*52+show.week-1;
        const history=await tx.query<{person_id:string;year:number;week:number;
           method:AlignmentChangeMethod;changed:boolean}>(
          `SELECT person_id,year,week,method,changed
             FROM ppw_promotion_alignment_changes
            WHERE world_id=$1 AND promotion_id=$2
              AND person_id=ANY($3::text[])
              AND ${weekDateRangeSql("","$4","$5")}
            ORDER BY year,week,change_id LIMIT 4097`,
          [input.worldId,input.promotionId,ids,Math.max(0,currentWeekIndex-7),currentWeekIndex],
        );
        if(history.length>4096)throw new Error("Alignment history exceeds bounded projection");
        // A run-in can appear on the card without competing.
        const competitors=new Set(layouts.flatMap(l=>l.sides.flatMap(side=>side.participants.map(p=>p.personId))));
        const alignments=evaluateArchivedShowAlignments(matches.map((slot,index)=>{
          const sides=layouts[index]!.sides.map(side=>side.participants.map(p=>p.personId));
          const people=sides.flat();
          const known=people.every(id=>Boolean(actual.get(id)));
          const side=(i:number)=>sideAlignment(known?sides[i]!.map(id=>actual.get(id)!):[]);
          return {matchId:slot.slot_id,position:slot.position,people,
            neutral:!known||sides.length!==2,
            aId:sides[0]![0]!,bId:sides[1]![0]!,
            aAlignment:side(0),bAlignment:side(1)};
        }),history.filter(c=>competitors.has(c.person_id)).map(c=>({personId:c.person_id,weekIndex:(c.year-1)*52+c.week-1,
          method:c.method,changed:c.changed})),currentWeekIndex);
        showAlignmentPreview=combineArchivedPacingAndAlignments(showPacingPreview,alignments);
      }
    }
    let showProgrammePreview:ReturnType<typeof evaluateArchivedProgrammeReactions>|null=null;
    const audienceMemory=new Map<string,{heat:number;repetition:number;progressed:boolean;recentContinuation?:boolean;finale?:ProgrammePayoff}>();
    const earnedBuildHeat=new Map<string,number>();
    // A genuinely booked rivalry has its own canonical history even when
    // historical Genesis imports are incomplete. Unlinked shows remain neutral.
    if(showPacingPreview!==null&&
      (show.programme_history_loaded||show.linked_programme_matches)){
      const links=await tx.query<{slot_id:string;programme_id:string;payoff:ProgrammePayoff|null}>(
        `SELECT a.slot_id,a.programme_id,f.payoff
         FROM ppw_programme_match_activities a
         LEFT JOIN ppw_programme_finales f ON (f.world_id,f.promotion_id,f.programme_id,f.show_id,f.slot_id)=
          (a.world_id,a.promotion_id,a.programme_id,a.draft_id,a.slot_id)
          AND f.resolved_week_index IS NULL AND f.planned_week_index<=$5
         WHERE a.world_id=$1 AND a.promotion_id=$2
           AND a.draft_id=$3 AND a.kind='MATCH'
           AND a.slot_id=ANY($4::text[])
         ORDER BY a.slot_id,a.programme_id LIMIT 10001`,
        [input.worldId,input.promotionId,input.showId,matches.map(x=>x.slot_id),(show.year-1)*52+show.week-1],
      );
      if(links.length>10000)throw new Error("Programme links exceed bounded show scope");
      const ids=[...new Set(links.map(x=>x.programme_id))].sort();
      if(ids.length>500)throw new Error("Programme context exceeds bounded show scope");
      const programmes=ids.length===0?[]:await tx.query<{
        programme_id:string;promotion_id:string;status:"ACTIVE"|"INACTIVE"|"COMPLETED";
        heat:number|null;repetition:number;earned_build:boolean;
        last_beat:{kind:string;crowd:number;stipulation:string|null;championshipId:string|null;storyContinued?:boolean}|null;
      }>(
        `SELECT p.programme_id,p.promotion_id,p.status,p.heat,p.repetition,
          ${earnedProgrammeBuildSql("p","$5","MATCH")} AS earned_build,
          (SELECT jsonb_build_object('kind',a.kind,'crowd',a.crowd_response,
           'stipulation',slot.payload->>'stipulation','championshipId',slot.payload->>'championshipId',
           'storyContinued',a.story_continued)
           FROM ppw_programme_resolved_activities a
           LEFT JOIN ppw_card_slots slot ON slot.world_id=a.world_id AND slot.draft_id=a.show_id
            AND slot.slot_id=a.slot_id
           WHERE a.world_id=p.world_id AND a.promotion_id=p.promotion_id
            AND a.programme_id=p.programme_id AND a.week_index BETWEEN $4 AND $5
           ORDER BY a.week_index DESC,a.show_id DESC,slot.position DESC NULLS LAST,a.slot_id DESC LIMIT 1) AS last_beat
           FROM ppw_programmes p WHERE p.world_id=$1 AND p.promotion_id=$2
             AND p.programme_id=ANY($3::text[])`,
        [input.worldId,input.promotionId,ids,Math.max(0,(show.year-1)*52+show.week-4),(show.year-1)*52+show.week-2],
      );
      if(programmes.length!==ids.length)throw new Error("Missing linked canonical programme");
      const byMatch=new Map<string,string[]>();
      for(const link of links){
        const arr=byMatch.get(link.slot_id)??[];
        arr.push(link.programme_id);byMatch.set(link.slot_id,arr);
      }
      const programmeById=new Map(programmes.map(p=>[p.programme_id,p]));
      const lockedById=new Map(matches.map(m=>[m.slot_id,m.payload as Record<string,unknown>]));
      for(const [slotId,linked] of byMatch){
       const stories=linked.map(id=>programmeById.get(id)!).filter(p=>p.status==="ACTIVE");
       const booking=lockedById.get(slotId)!;
       const finale=links.find(link=>link.slot_id===slotId&&link.payoff&&stories.some(story=>
        story.programme_id===link.programme_id&&story.earned_build&&(story.heat??0)>=PROGRAMME_HEAT_BANDS.payoffReady));
       const builtStories=stories.filter(story=>story.earned_build);
       if(builtStories.length)earnedBuildHeat.set(slotId,Math.max(...builtStories.map(story=>
        story.heat??0)));
       if(stories.length)audienceMemory.set(slotId,{
        ...(finale?.payoff?{finale:finale.payoff}:{}),
        heat:Math.max(...stories.map(p=>p.heat??50)),repetition:Math.max(...stories.map(p=>p.repetition)),
        recentContinuation:stories.some(({last_beat:prior})=>prior?.storyContinued===true),
        progressed:stories.some(({last_beat:prior})=>prior?.kind==="SEGMENT"&&prior.crowd>=55||
         prior?.kind==="MATCH"&&(typeof booking.championshipId==="string"&&booking.championshipId!==prior.championshipId||
          typeof booking.stipulation==="string"&&booking.stipulation!=="STANDARD"&&booking.stipulation!==prior.stipulation)),
       });
      }
      showProgrammePreview=evaluateArchivedProgrammeReactions(
        matches.map(m=>({matchId:m.slot_id,promotionId:input.promotionId,
          linkedProgrammeIds:byMatch.get(m.slot_id)??[]})),
        programmes.map(x=>({programmeId:x.programme_id,promotionId:x.promotion_id,
          status:x.status,heat:x.heat,repetition:x.repetition})),
      );
    }
    let showFinishPreview:ReturnType<typeof evaluateArchivedFinishReactions>|null=null;
    // Actual, post-medical and post-interference finishes are authoritative
    // inputs. No guessed alignment or invented zero historical cheating.
    if(showPacingPreview!==null&&projections.every(p=>p.tag===null&&p.multi===null)&&
       [...appearances].every(id=>Boolean(baseAlignments.get(id)))&&
       show.dirty_finish_history_loaded&&
       show.alignment_history_loaded&&showAlignmentPreview!==null){
      const currentWeekIndex=(show.year-1)*52+show.week-1;
      const history=await tx.query<{promotion_id:string;week_index:number;
        actual_finish:"DISQUALIFICATION"|"FOREIGN_OBJECT";
        cheater_person_id:string;participant_ids:string[]}>(
        `SELECT promotion_id,week_index,actual_finish,cheater_person_id,participant_ids
           FROM ppw_completed_dirty_finishes
          WHERE world_id=$1 AND promotion_id=$2
            AND week_index BETWEEN $3 AND $4
          ORDER BY week_index,match_id LIMIT 10001`,
        [input.worldId,input.promotionId,Math.max(0,currentWeekIndex-8),currentWeekIndex-1],
      );
      if(history.length>10000)throw new Error("Dirty finish history exceeds bounded show scope");
      const overrides=await tx.query<{person_id:string;alignment:WrestlerAlignment}>(
        `SELECT person_id,alignment FROM ppw_promotion_wrestler_alignments
           WHERE world_id=$1 AND promotion_id=$2
             AND person_id=ANY($3::text[])
             AND wrestler_approved=true AND approval_receipt_id IS NOT NULL
             AND starts_week_index<=$4 AND expires_week_index>=$4`,
        [input.worldId,input.promotionId,[...appearances],currentWeekIndex],
      );
      const alignments=new Map(baseAlignments);
      for(const o of overrides)alignments.set(o.person_id,o.alignment);
      const booked=matches.map((slot,index):FinishedCheatingMatch=>{
        const projection=projections[index]!;
        if(projection.multi||projection.tag)throw new Error("Dirty-finish history supports singles only");
        const resolved=projection.interferencePreview!;
        const ids=projection.personIds;
        const actualWinnerSide=resolved.actualWinnerId===ids[0]?"A":
          resolved.actualWinnerId===ids[1]?"B":null;
        const certifiedNoWinner=resolved.actualWinnerId===null &&
          isNoWinnerMatchFinish(projection.authoredFinish) &&
          (isNoWinnerMatchFinish(resolved.actualFinish) ||
            (resolved.actualFinish==="INJURY_STOPPAGE"&&resolved.injuryStoppage));
        if(!actualWinnerSide&&!certifiedNoWinner)
          throw new Error("Unrecognized actual match winner");
        return {matchId:slot.slot_id,promotionId:input.promotionId,
          weekIndex:currentWeekIndex,actualFinish:resolved.actualFinish as MatchFinish,
          actualWinnerSide,finishCheaterPersonId:
            resolved.actualFinish==="DISQUALIFICATION"||
            resolved.actualFinish==="FOREIGN_OBJECT"?
              projection.finishCheaterId:null,
          participants:ids.map((id,i)=>({personId:id,side:i===0?"A" as const:"B" as const,
            alignment:alignments.get(id)!})),linkedProgramme:
              showProgrammePreview?.[index]?.linkedActiveProgrammeCount!==0 &&
              showProgrammePreview?.[index]!==undefined};
      });
      if(booked.some(m=>m.participants.some(p=>!p.alignment)))
        throw new Error("Missing canonical cheating alignment");
      showFinishPreview=evaluateArchivedFinishReactions(booked,
        history.map((h):HistoricalDirtyFinish=>({
          promotionId:h.promotion_id,weekIndex:h.week_index,
          actualFinish:h.actual_finish,cheaterPersonId:h.cheater_person_id,
          participantIds:h.participant_ids,completed:true,
        })));
    }
    const showMatchContextPreview=showPacingPreview!==null&&
      showAlignmentPreview!==null&&showProgrammePreview!==null&&
      showFinishPreview!==null?
      combineArchivedShowMatchContext(showPacingPreview,
        showAlignmentPreview.matches,showProgrammePreview,showFinishPreview):null;
    const tagTitleBookings=matches.flatMap((slot,index)=>{
      const payload=slot.payload as Record<string,unknown>;
      if(payload.championshipId===undefined ||
        !["TAG","MULTI_TEAM"].includes(requireSupportedScoringLayout(layouts[index]!)))return [];
      if(typeof payload.championshipId!=="string"||
        !payload.championshipId||payload.championshipId.length>200)
       throw new Error("Invalid canonical tag championship");
      const layout=layouts[index]!;
      if(layout.sides.length<2||layout.sides.length>6||
         layout.sides.some(side=>side.participants.length!==2))
        throw new Error("A tag title requires 2–6 verified pairs");
      return [{slotId:slot.slot_id,championshipId:payload.championshipId,
       championshipContest:readInterimContestKind(payload.championshipContest),
       ...(slot.title_promotion_id&&slot.title_promotion_id!==input.promotionId?{promotionId:slot.title_promotion_id}:{}),
       sides:layout.sides.map(side=>({sideId:side.sideId,
        personIds:side.participants.map(x=>x.personId)}))}];
    });
    const titleBookings=matches.flatMap((slot,index)=>{
      const kind=requireSupportedScoringLayout(layouts[index]!);
      if(kind==="TAG"||kind==="MULTI_TEAM"){
       return [];
      }
      const payload=slot.payload as Record<string,unknown>;
      if(payload.championshipId===undefined)return [];
      if(typeof payload.championshipId!=="string"||
       !payload.championshipId||payload.championshipId.length>200)
       throw new Error("Invalid singles championship booking");
      const ids=readCardParticipants(slot.payload);
      if(![2,3,4].includes(ids.length))
        throw new Error("Battle royal title changes need explicit championship rules");
      return [{slotId:slot.slot_id,championshipId:payload.championshipId,
       ...(slot.title_promotion_id&&slot.title_promotion_id!==input.promotionId?{promotionId:slot.title_promotion_id}:{}),
       championshipContest:readInterimContestKind(payload.championshipContest),
       titleOpportunityId:typeof payload.titleOpportunityId==="string"?payload.titleOpportunityId:undefined,
       titleOpportunityAfterSlotId:typeof payload.titleOpportunityAfterSlotId==="string"?payload.titleOpportunityAfterSlotId:undefined,
       participants:ids.map(x=>x.personId)}];
    });
    const titleOpportunityDefences=matches.flatMap((slot,index)=>{
      const payload=slot.payload as Record<string,unknown>;
      return payload.titleOpportunityDefence===true&&typeof payload.titleOpportunityId==="string"?
       [{id:payload.titleOpportunityId,slotId:slot.slot_id,people:layouts[index]!.participants.map(p=>p.personId)}]:[];
    });
    const audienceProfile=show.audience_profile?{...show.audience_profile,eraTaste:industryEraAudience(worldSeed,thisWeek),
     ...(show.house_style?{style:effectiveHouseStyle(show.house_style,thisWeek)}:{}),
     ...(show.booking_philosophy?{philosophy:show.booking_philosophy}:{})}:null;
    const audienceMatches=audienceProfile?pacingCard.map((match,i)=>{
     const layout=layouts[i]!;
     const style=match.style??defaultMatchStyleForIntent(match.intent);
     const talent:AudienceTalent[]=layout.participants.map(({personId:id})=>{
      const p=interfererProfiles.get(id)!;
      return {id,popularity:p.popularity!,recognition:p.recognition!,
       stage:p.career_stage,alignment:p.audience_alignment,
       currentOverness:p.overness,gimmickReception:p.gimmick_reception,localFollowing:p.local_following};
     });
     const stipulation=projections[i]!.stipulation;
     return {slotId:match.matchId,technical:style.technical,
      titlePrestige:matches[i]!.title_prestige??undefined,
      payload:matches[i]!.payload,
      spectacle:Math.max((style.intensity+style.risk+style.epic)/3,
       ["HARDCORE","TLC","TABLES","LADDER","STEEL_CAGE"].includes(stipulation)?75:0),
      story:style.story,tag:layout.family==="TEAMS",women:divisions.get(talent[0]!.id)==="WOMEN",
      sides:layout.sides.map(s=>({id:s.sideId,people:s.participants.map(p=>p.personId)})),talent,
      memory:audienceMemory.get(match.matchId)};
    }):[];
    const matchBeatContexts=includeMatchBeats?matches.map((slot,i)=>{
     const layout=layouts[i]!;
     const raw=slot.payload as Record<string,unknown>;
     const style=raw.style?normalizeMatchStyle(raw.style as MatchStyleProfile):
      defaultMatchStyleForIntent((raw.intent??"COMPETITIVE") as MatchIntent);
     return {slotId:slot.slot_id,seed:`${worldSeed}:${input.showId}:${slot.slot_id}`,
      sides:layout.sides.map(side=>({id:side.sideId,people:side.participants.map(p=>p.personId)})),
      technical:style.technical,competitiveness:style.competitiveness,
      standardRules:projections[i]!.stipulation==="STANDARD",
      elimination:layout.eliminationOrder.length>0,
      refereeSpot:raw.plannedFinish===projections[i]!.authoredFinish?raw.refereeSpot:undefined};
    }):[];
    const teamNamesByMatch=new Map(matches.flatMap((slot,i)=>{
     const layout=layouts[i]!;
     if(layout.family!=="TEAMS"||!slot.named_teams?.length)return [];
     const names=layout.sides.map(side=>{
      if(side.participants.length!==2)return null;
      const found=slot.named_teams!.filter(team=>side.participants.every(p=>team.people.includes(p.personId)));
      return found.length===1?found[0]!.name:null;
     });
     return names.some(Boolean)?[[slot.slot_id,names] as const]:[];
    }));
    const repertoires=new Map<string,PortablePersona>();
    if(includeMatchBeats)for(const p of persons){
     // Old imported identities that fail current repertoire validation can
     // still wrestle. They simply have no named spots in the new account.
     try{repertoires.set(p.person_id,p.persona?
      validatePortablePersona(p.persona,p.name):originalPersonaBaseline(p.name,p.portable_gimmick_id));}
     catch{/* Omit unusable repertoire. */}
    }
    const programme=showProgramme({bookingClass:show.booking_class,tier:show.tier,
     seriesName:show.programme_name,offerCode:show.offer_code,hasLegacyTv:show.legacy_tv});
    if(programme.format==="TV"&&show.offer_code&&show.current_broadcast_valuation)programme.contracted=true;
    if(programme.format==="TV"&&show.network_day)programme.networkDay=show.network_day;
    const stakesMatches=matches.flatMap(slot=>{
     const raw=slot.payload as Record<string,unknown>;
     return raw.matchStakes?[{slotId:slot.slot_id,payload:normalizeBookableMatch(slot.payload)}]:[];
    });
    return {titleBookings,tagTitleBookings,titleOpportunityDefences,stakesMatches,eventImportance:show.event_importance,programme,
     matchBeatContexts,teamNamesByMatch,repertoires,psychologyByMatch,physicalByMatch,
     veteranMatches:new Set(includeMatchBeats?layouts.flatMap((layout,i)=>
      layout.participants.some(({personId})=>["VETERAN","SPECIAL_ATTRACTION"]
       .includes(interfererProfiles.get(personId)?.career_stage??""))?[matches[i]!.slot_id]:[]):[]),
     audienceProfile,audienceMatches,rivalrySlotIds:show.rivalry_slot_ids,
     ratingContext:pacingCard.map((match,i)=>({
      intent:match.intent,prestige:matches[i]!.title_prestige??0,
      earnedBuildHeat:earnedBuildHeat.get(match.matchId)??0,
     })),
     worldId:input.worldId,promotionId:input.promotionId,showId:input.showId,
      year:show.year,week:show.week,bookingClass:show.booking_class,stage:"PRE_INJURY_PRE_INTERFERENCE_PRE_SHOW_FLOW" as const,
      projections,showPacingPreview,showAlignmentPreview,showProgrammePreview,showFinishPreview,showMatchContextPreview,
      staffCoverageDrag:staffCoverage.presentationDrag,
      showStaff:resolvedShowStaff};
}
