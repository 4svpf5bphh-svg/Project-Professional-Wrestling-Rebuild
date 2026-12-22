/** Offline, trusted, one-shot Genesis bootstrap. The archived PPW game
 * produces the source in memory; this adapter stores ONLY normalized World,
 * wrestler, promotion, venue and contract rows, never world_state JSONB.
 *
 * No HTTP endpoint, scheduler, background worker or production migration.
 */
import type {TransactionPool} from "./transaction.js";
import {withWorldTransaction} from "./transaction.js";
import {projectOriginalGenesis,type OriginalGenesisSource} from "../domain/original-genesis-projection.js";

import {seedCmllGenesisContracts} from "../domain/cmll-genesis-contracts.js";
import {CANONICAL_GENESIS_ORIGINAL_POPULATION,CANONICAL_GENESIS_PLAYABLE_POPULATION,filterExcludedGenesisSource} from "../domain/owner-roster-exclusions.js";

import {authenticShowSeries} from "../domain/show-calendar.js";
import {rosterAlignment} from "../domain/roster-alignments.js";

/** Trusted bootstrap only. No client manifests, user IDs, prices or overwrite path. */
export async function importFoundingGenesis(pool:TransactionPool,raw:OriginalGenesisSource,
 selected:readonly [string,string],authorization:"CREATE_FRESH_FOUNDING_WORLD",worldId=raw.world.id){
 if(authorization!=="CREATE_FRESH_FOUNDING_WORLD")throw Error("Explicit fresh founding authorisation required");
 const {deriveFoundingGenesis}=await import("../../scripts/preview-founding-genesis.mjs");
 const {source,founders}=deriveFoundingGenesis(raw,selected);
 return insertGenesis(pool,source,founders,worldId);
}

export function importOriginalGenesis(pool:TransactionPool,source:OriginalGenesisSource){
 const filtered=filterExcludedGenesisSource(source);
 const authentic=source.people.length===CANONICAL_GENESIS_ORIGINAL_POPULATION&&source.promotions.length===13;
 return insertGenesis(pool,authentic?seedCmllGenesisContracts(filtered):filtered);
}

async function insertGenesis(pool:TransactionPool,source:OriginalGenesisSource,
 founders?:ReturnType<typeof import("../../scripts/preview-founding-genesis.mjs").deriveFoundingGenesis>["founders"],worldId=source.world.id){
 // Verify the complete input BEFORE acquiring a PostgreSQL connection.
 const g=projectOriginalGenesis(source);
 if(!/^[a-zA-Z0-9_.:-]{1,100}$/.test(worldId))throw Error("Invalid target World identity");
 g.world.id=worldId;
 const canonical=g.people.length===CANONICAL_GENESIS_PLAYABLE_POPULATION&&g.promotions.length===13;
 const series=canonical?g.promotions.flatMap(p=>
  p.mode==="AI"?(authenticShowSeries(p.id,p.name,p.eventCadenceWeeks,g.world.majorEventIntervalWeeks)??[])
   .map(s=>({promotion:p.id,id:s.seriesId,name:s.name,role:s.role,kind:s.eventType,
    cadence:s.cadenceWeeks,anchor:s.anchorWeek,importance:s.importance})):[]):[];
 return withWorldTransaction(pool,async tx=>{
  const world=await tx.query<{world_id:string}>(`
   INSERT INTO ppw_worlds(world_id,name,seed,ruleset_version,
    year,week,day,phase,offer_acceptance_threshold,injury_rate_multiplier,
    show_economics_enabled,major_event_interval_weeks,talent_population_target,alignment_history_loaded)
   VALUES($1,$2,$3,$4,1,1,1,'OPEN',$5,$6,true,$7,$8,$9) RETURNING world_id`,
   [g.world.id,g.world.name,g.world.seed,g.world.rulesetVersion,
    g.world.acceptance,g.world.injury,g.world.majorEventIntervalWeeks,g.people.length,
    // A fresh roster with known alignments has a genuinely empty turn history.
    canonical]);
  if(world.length!==1)throw new Error("Could not initialise fresh original World");
  // One narrow, batched insert per original Genesis entity family.
  // Market identity must exist before promotion homes and venue markets.
  const markets=await tx.query<{count:number}>(`
   WITH inserted AS (
    INSERT INTO ppw_markets(world_id,market_id,name,audience_potential,
      wrestling_interest,spending_index)
    SELECT $1,x.id,x.name,x.audience_potential,x.wrestling_interest,x.spending_index
    FROM jsonb_to_recordset($2::jsonb) AS x(
      id text,name text,audience_potential double precision,
      wrestling_interest double precision,spending_index double precision)
    RETURNING market_id
   ) SELECT count(*)::integer AS count FROM inserted`,
   [g.world.id,JSON.stringify(g.markets.map(m=>({...m,
     audience_potential:m.audiencePotential,wrestling_interest:m.wrestlingInterest,
     spending_index:m.spendingIndex})))]);
  const promotions=await tx.query<{count:number}>(`
   WITH inserted AS (
    INSERT INTO ppw_promotions(world_id,promotion_id,name,home_market_id,tier,lifecycle,
     management_mode,cash,debt,media_reach,ai_financial_caution,
     ai_risk_tolerance,ai_match_quality_preference,ai_star_preference,
     takeover_eligibility,parent_promotion_id,event_cadence_weeks,weekly_media_income,
     weekly_sponsor_income,weekly_fixed_overhead,last_weekly_net,financial_distress,
     staff_grace_until_week_index,founding_media_reference,founding_sponsor_reference)
    SELECT $1,x.id,x.name,x.home_market_id,x.tier,x.lifecycle,x.mode,x.cash,x.debt,x.media,
     x.ai_financial_caution,x.ai_risk_tolerance,x.ai_match_quality_preference,
     x.ai_star_preference,x.takeover_eligibility,x.parent_promotion_id,x.event_cadence_weeks,x.weekly_media,x.weekly_sponsor,x.weekly_overhead,x.last_net,x.distress,
     CASE WHEN x.tier IN ('RISING','NATIONAL','GLOBAL') THEN 4 ELSE NULL END,
     x.founding_media_reference,x.founding_sponsor_reference
    FROM jsonb_to_recordset($2::jsonb) AS x(
     id text,name text,home_market_id text,tier text,lifecycle text,mode text,cash bigint,debt bigint,
     media double precision,ai_financial_caution double precision,
     ai_risk_tolerance double precision,ai_match_quality_preference double precision,
     ai_star_preference double precision,takeover_eligibility text,parent_promotion_id text,event_cadence_weeks integer,weekly_media bigint,weekly_sponsor bigint,
     weekly_overhead bigint,last_net bigint,distress text,founding_media_reference bigint,founding_sponsor_reference bigint)
    RETURNING promotion_id
   ) SELECT count(*)::integer AS count FROM inserted`,
   [g.world.id,JSON.stringify(g.promotions.map(p=>({
    ...p,home_market_id:p.homeMarketId,
    ai_financial_caution:p.aiFinancialCaution,
    ai_risk_tolerance:p.aiRiskTolerance,
    ai_match_quality_preference:p.aiMatchQualityPreference,
    ai_star_preference:p.aiStarPreference,
    takeover_eligibility:p.takeoverEligibility,
    parent_promotion_id:p.parentPromotionId,
    event_cadence_weeks:p.eventCadenceWeeks,
    weekly_media:p.weeklyMedia,weekly_sponsor:p.weeklySponsor,
    weekly_overhead:p.weeklyOverhead,last_net:p.lastWeeklyNet,
    founding_media_reference:p.foundingMediaReference,founding_sponsor_reference:p.foundingSponsorReference
   })))]);
  // Preserve the exact original standings in one normalized, bounded insert.
  const standings=await tx.query<{count:number}>(`
   WITH inserted AS (
    INSERT INTO ppw_promotion_standings(world_id,promotion_id,prestige,
     fan_reputation,business_reputation,talent_reputation,last_evaluated_year)
    SELECT $1,x.promotion_id,x.prestige,x.fan_reputation,
     x.business_reputation,x.talent_reputation,x.last_evaluated_year
    FROM jsonb_to_recordset($2::jsonb) AS x(
     promotion_id text,prestige double precision,fan_reputation double precision,
     business_reputation double precision,talent_reputation double precision,
     last_evaluated_year integer)
    RETURNING promotion_id
   ) SELECT count(*)::integer AS count FROM inserted`,
   [g.world.id,JSON.stringify(g.promotionStandings.map(s=>({
    promotion_id:s.promotionId,prestige:s.prestige,fan_reputation:s.fanReputation,
    business_reputation:s.businessReputation,talent_reputation:s.talentReputation,
    last_evaluated_year:s.lastEvaluatedYear})))]);
  // Original PPW starts with a singles and a tag belt for every live promotion.
  // An inaugural reign is never invented: the first title winner must be
  // established by the verified title-booking/resolution path.
  const titles=await tx.query<{count:number}>(`
   WITH inserted AS (
    INSERT INTO ppw_championships(
     world_id,promotion_id,championship_id,name,division,status,prestige)
    SELECT p.world_id,p.promotion_id,'founding:'||lower(d.division),
     p.name||CASE WHEN d.division='SINGLES' THEN ' World Championship'
      ELSE ' Tag Team Championship' END,
     d.division,CASE WHEN p.lifecycle='DORMANT' THEN 'INACTIVE' ELSE 'ACTIVE' END,
     CASE p.tier WHEN 'GLOBAL' THEN 72 WHEN 'NATIONAL' THEN 58
      WHEN 'RISING' THEN 45 WHEN 'INDEPENDENT' THEN 34 ELSE 25 END
    FROM ppw_promotions p CROSS JOIN (VALUES('SINGLES'),('TAG')) d(division)
    WHERE p.world_id=$1 AND p.lifecycle<>'CLOSED'
    RETURNING championship_id
   ) SELECT count(*)::integer AS count FROM inserted`,
   [g.world.id]);
  const promotionMarkets=await tx.query<{count:number}>(`
   WITH inserted AS (
    INSERT INTO ppw_promotion_market_states(world_id,promotion_id,market_id,
      awareness,live_strength,loyalty)
    SELECT $1,x.promotion_id,x.market_id,x.awareness,x.live_strength,x.loyalty
    FROM jsonb_to_recordset($2::jsonb) AS x(
      promotion_id text,market_id text,awareness double precision,
      live_strength double precision,loyalty double precision)
    RETURNING market_id
   ) SELECT count(*)::integer AS count FROM inserted`,
   [g.world.id,JSON.stringify(g.promotionMarketStates.map(m=>({...m,
      promotion_id:m.promotionId,market_id:m.marketId,live_strength:m.liveStrength})))]);
  const people=await tx.query<{count:number}>(`
   WITH inserted AS (
    INSERT INTO ppw_people(world_id,person_id,name,status,career_stage,
     recognition,popularity,momentum,fatigue,wear,morale,in_ring_quality,
     match_craft,presentation,stamina,safety,contract_priorities,
     biological_age,career_experience,development_aptitude,generated_talent,debut_week_index,
     booking_division,default_alignment,portable_gimmick_id)
    SELECT $1,x.id,x.name,x.status,x.career_stage,x.recognition,x.popularity,
     x.momentum,x.fatigue,x.wear,x.morale,x.ring,x.craft,x.presentation,
     x.stamina,x.safety,x.priorities::jsonb,x.biological_age,x.career_experience,
     x.development_aptitude,x.generated_talent,CASE WHEN x.biological_age IS NOT NULL THEN 0 ELSE NULL END,
     x.division,x.alignment,x.gimmick
    FROM jsonb_to_recordset($2::jsonb) AS x(
     id text,name text,status text,career_stage text,recognition double precision,
     popularity double precision,momentum double precision,fatigue double precision,
     wear double precision,morale double precision,ring smallint,craft smallint,
     presentation smallint,stamina smallint,safety smallint,priorities jsonb,
     biological_age double precision,career_experience double precision,
     development_aptitude double precision,generated_talent boolean,
     division text,alignment text,gimmick text)
    RETURNING person_id
   ) SELECT count(*)::integer AS count FROM inserted`,
   [g.world.id,JSON.stringify(g.people.map(p=>({...p,alignment:p.alignment??(canonical?rosterAlignment(p.id):null),
     career_stage:p.careerStage,
     biological_age:p.biologicalAge,career_experience:p.careerExperience,
     development_aptitude:p.developmentAptitude,generated_talent:p.generatedTalent})))]);
  // Persist the original main's *actual* wrestler-owned persona identities
  // including signature and finishing moves. One batch for all 643, never an
  // individual Neon INSERT or a generic rewritten identity.
  const savedPersonas=g.personas.length?await tx.query<{count:number}>(`
   WITH inserted AS (
    INSERT INTO ppw_portable_personas(world_id,person_id,revision,persona,
     provenance,introduced_week_index)
    SELECT $1,x.person_id,1,x.persona,x.provenance,0
    FROM jsonb_to_recordset($2::jsonb) AS x(
     person_id text,persona jsonb,provenance text)
    RETURNING person_id
   ) SELECT count(*)::integer AS count FROM inserted`,
   [g.world.id,JSON.stringify(g.personas.map(x=>({
    person_id:x.personId,persona:x.persona,provenance:x.persona.source
   })))]) :[{count:0}];
  if(savedPersonas[0]?.count!==g.personas.length)
   throw new Error("Incomplete wrestler-owned Genesis personas");
  // The original-main factory seeds real tag identities and their exact
  // participants. Two bulk inserts preserve them; no inferred partnerships,
  // per-person round trips, or promotions owning duplicated team identities.
  const tagTeams=g.teams.length?await tx.query<{count:number}>(`
   WITH inserted AS (
    INSERT INTO ppw_tag_teams(world_id,team_id,name,status)
    SELECT $1,x.id,x.name,x.status
    FROM jsonb_to_recordset($2::jsonb) AS x(
     id text,name text,status text)
    RETURNING team_id
   ) SELECT count(*)::integer AS count FROM inserted`,
   [g.world.id,JSON.stringify(g.teams)]):[{count:0}];
  const teamMembers=g.teamMemberships.length?await tx.query<{count:number}>(`
   WITH inserted AS (
    INSERT INTO ppw_tag_team_members(world_id,team_id,person_id,active)
    SELECT $1,x.team_id,x.person_id,x.active
    FROM jsonb_to_recordset($2::jsonb) AS x(
     team_id text,person_id text,active boolean)
    RETURNING person_id
   ) SELECT count(*)::integer AS count FROM inserted`,
   [g.world.id,JSON.stringify(g.teamMemberships.map(m=>({
    team_id:m.teamId,person_id:m.personId,active:m.active
   })))]):[{count:0}];
  if(tagTeams[0]?.count!==g.teams.length||
   teamMembers[0]?.count!==g.teamMemberships.length)
   throw new Error("Incomplete original tag-team identities");
  const venues=await tx.query<{count:number}>(`
   WITH inserted AS (
    INSERT INTO ppw_venues(world_id,venue_id,name,market_id,status,capacity,weekly_hire_cost,
     prestige,production_suitability)
    SELECT $1,x.id,x.name,x.market_id,'ACTIVE',x.capacity,x.cost,x.prestige,x.suitability
    FROM jsonb_to_recordset($2::jsonb) AS x(id text,name text,
      market_id text,capacity integer,cost bigint,prestige double precision,suitability double precision)
    RETURNING venue_id
   ) SELECT count(*)::integer AS count FROM inserted`,
   [g.world.id,JSON.stringify(g.venues.map(v=>({...v,market_id:v.marketId})))])
  const contracts=await tx.query<{count:number}>(`
   WITH inserted AS (
    INSERT INTO ppw_contracts(world_id,contract_id,person_id,promotion_id,family,status,
     remaining_dates,start_week_index,expires_week_index,date_entitlement,
     weekly_guarantee,appearance_fee,signing_bonus,role_expectation,creative_control)
    SELECT $1,x.id,x.person,x.promotion,x.family,x.status,x.remaining,
     x.start,x.expires,x.entitlement,x.weekly,x.appearance,x.bonus,x.role,x.creative
    FROM jsonb_to_recordset($2::jsonb) AS x(
     id text,person text,promotion text,family text,status text,remaining integer,
     start integer,expires integer,entitlement integer,weekly bigint,appearance bigint,
     bonus bigint,role text,creative text)
    RETURNING contract_id
   ) SELECT count(*)::integer AS count FROM inserted`,
   [g.world.id,JSON.stringify(g.contracts)]);
  // The original's affiliate roster is not the legal contract list.
  // Parent-signed WWE/AEW agreements grant only individually listed NXT/ROH
  // talent booking access, with the same canonical contract and date balance.
  const affiliations=g.rosterAffiliations.length?await tx.query<{count:number}>(`
   WITH inserted AS (
    INSERT INTO ppw_wrestler_promotion_affiliations(
     world_id,person_id,promotion_id,role,basis)
    SELECT $1,x.person_id,x.promotion_id,x.role,x.basis
    FROM jsonb_to_recordset($2::jsonb) AS x(
     person_id text,promotion_id text,role text,basis text)
    RETURNING person_id
   ) SELECT count(*)::integer AS count FROM inserted`,
   [g.world.id,JSON.stringify(g.rosterAffiliations.map(a=>({
    person_id:a.personId,promotion_id:a.promotionId,role:a.role,basis:a.basis
   })))]):[{count:0}];
  if(affiliations[0]?.count!==g.rosterAffiliations.length)
   throw new Error("Incomplete original wrestler parent-company affiliations");
  if(markets[0]?.count!==g.markets.length||
    promotionMarkets[0]?.count!==g.promotionMarketStates.length||
    promotions[0]?.count!==g.promotions.length||standings[0]?.count!==g.promotionStandings.length||titles[0]?.count!==
     g.promotions.filter(p=>p.lifecycle!=='CLOSED').length*2||people[0]?.count!==g.people.length
   ||venues[0]?.count!==g.venues.length||contracts[0]?.count!==g.contracts.length)
   throw new Error("Incomplete relational Genesis import");
  await tx.query(`INSERT INTO ppw_ledger_events(world_id,year,week,event_type,payload)
    VALUES($1,1,1,'WORLD_GENESIS_IMPORTED',jsonb_build_object(
     'promotions',$2::integer,'wrestlers',$3::integer,'venues',$4::integer,
     'contracts',$5::integer,'ruleset',$6::text))`,
   [g.world.id,g.promotions.length,g.people.length,g.venues.length,
    g.contracts.length,g.world.rulesetVersion]);
  if(series.length)await tx.query(`
   INSERT INTO ppw_show_series(world_id,promotion_id,series_id,name,role,event_type,
    cadence_weeks,anchor_week,importance,active)
   SELECT $1,x.promotion,x.id,x.name,x.role,x.kind,x.cadence,x.anchor,x.importance,true
   FROM jsonb_to_recordset($2::jsonb) x(promotion text,id text,name text,role text,kind text,
    cadence integer,anchor integer,importance double precision)
  `,[g.world.id,JSON.stringify(series)]);
  if(canonical)
   await tx.query("SELECT ppw_seed_wrestling_managers($1)",[g.world.id]);
  if(founders){
   if(!canonical||series.length===0)throw Error("Incomplete founding World");
   const saved=await tx.query(`
    WITH prepared AS (
     UPDATE ppw_worlds SET preparation_week=1 WHERE world_id=$1 RETURNING world_id
    )
    INSERT INTO ppw_founding_promotions(world_id,promotion_id,grants,recruitment_bonus,guests)
    SELECT world_id,x.promotion,x.grants,x.bonus,x.guests FROM prepared CROSS JOIN
     jsonb_to_recordset($2::jsonb) x(promotion text,grants jsonb,bonus bigint,guests jsonb)
    RETURNING promotion_id`,[g.world.id,JSON.stringify(founders)]);
   if(saved.length!==2)throw Error("Incomplete founding manifest");
  }
  return {worldId:g.world.id,promotions:g.promotions.length,people:g.people.length,
   venues:g.venues.length,contracts:g.contracts.length,
   markets:g.markets.length,promotionMarketStates:g.promotionMarketStates.length,
   championships:titles[0]!.count,standings:standings[0]!.count,
   personas:g.personas.length,tagTeams:g.teams.length,
   teamMembers:g.teamMemberships.length,
   rosterAffiliations:g.rosterAffiliations.length,
   sqlStatements:10+Number(!!founders)+Number(series.length>0)+Number(g.personas.length>0)+
    Number(g.teams.length>0)+Number(g.teamMemberships.length>0)+
    Number(g.rosterAffiliations.length>0)};
 });
}
