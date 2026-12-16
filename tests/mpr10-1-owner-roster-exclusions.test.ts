import { test } from "node:test";
import assert from "node:assert/strict";
import {
  CANONICAL_GENESIS_PLAYABLE_POPULATION,
  OWNER_EXCLUDED_WRESTLER_IDS,
  OWNER_EXCLUDED_WRESTLERS,
  LEGACY_OWNER_EXCLUDED_WRESTLER_IDS,
  isOwnerExcludedWrestlerId,
  filterExcludedGenesisSource,
} from "../src/domain/owner-roster-exclusions.js";
import {
  projectOriginalGenesis,
  type OriginalGenesisSource,
} from "../src/domain/original-genesis-projection.js";
import { assessPlaytestPopulation } from "../src/db/playtest-preview-readiness.js";

import { originalPersonaBaseline } from "../src/domain/portable-persona.js";

function makeGenesisFixture(): OriginalGenesisSource {
  const worldId = "world-101";
  const makePerson = (id: string, name: string, division: "MEN" | "WOMEN" = "MEN") => {
    const baseline = originalPersonaBaseline(name, null);
    return {
      id,
      worldId,
      name,
      status: "ACTIVE" as const,
      careerStage: "PRIME" as const,
      morale: 75,
      biologicalAge: 28,
      careerExperience: 60,
      developmentAptitude: 65,
      generatedTalent: false,
      recognition: 65,
      popularity: 65,
      momentum: 60,
      fatigue: 5,
      wear: 5,
      skills: { inRingQuality: 72, matchCraft: 70, presentation: 71, stamina: 74, safety: 78 },
      priorities: { money: 20, role: 20, prestige: 20, schedule: 15, loyalty: 15, exposure: 10 },
      bookingDivision: division,
      defaultAlignment: "FACE" as const,
      portableGimmickId: baseline.gimmickId,
    };
  };

  const people = [
    // Exact six owner-excluded identities
    makePerson("person-0003", "Angel", "MEN"),
    makePerson("person-0245", "OSKAR", "MEN"),
    makePerson("person-0554", "Metálica", "WOMEN"),
    makePerson("person-0555", "Valkyria", "WOMEN"),
    makePerson("person-0266", "AJ Francis", "MEN"),
    makePerson("person-0398", "Elijah Holyfield", "MEN"),
    makePerson("person-0033", "EK Prosper", "MEN"),
    // Retained identities (including both Young Bucks and Lyra Valkyria!)
    makePerson("person-0200", "Matthew Jackson", "MEN"),
    makePerson("person-0355", "Nicholas Jackson", "MEN"),
    makePerson("person-0100", "Lyra Valkyria", "WOMEN"),
    makePerson("person-0999", "Berto", "MEN"),
  ];

  const personas = people.map((p) => ({
    personId: p.id,
    persona: originalPersonaBaseline(p.name, null),
  }));

  return {
    world: { id: worldId, name: "Test World", seed: 101, rulesetVersion: "v1", currentDate: { year: 1, week: 1, day: 1 } },
    ruleset: { version: "v1", weeksPerYear: 52, offerAcceptanceThreshold: 50, injuryRateMultiplier: 1, majorEventIntervalWeeks: 4 },
    markets: [{ id: "m-us", worldId, name: "US", audiencePotential: 90, wrestlingInterest: 80, spendingIndex: 1 }],
    promotions: [
      {
        id: "promo-1",
        worldId,
        name: "WWE",
        tier: "GLOBAL",
        lifecycle: "ACTIVE",
        controllerType: "AI",
        playerTakeoverEligibility: "LOCKED",
        identity: { origin: "REAL_WORLD", parentPromotionId: null },
        cash: 5000000,
        debt: 0,
        mediaReach: 90,
        weeklyMediaIncome: 100000,
        weeklySponsorIncome: 50000,
        weeklyFixedOverhead: 40000,
        lastWeeklyNet: 110000,
        financialDistress: "HEALTHY",
        homeMarketId: "m-us",
        eventCadenceWeeks: 4,
        aiProfile: { financialCaution: 50, riskTolerance: 50, matchQualityPreference: 60, starPreference: 70 },
      },
    ],
    promotionStandings: [{ worldId, promotionId: "promo-1", prestige: 80, fanReputation: 80, businessReputation: 80, talentReputation: 80, lastEvaluatedYear: 1 }],
    promotionMarketStates: [{ worldId, promotionId: "promo-1", marketId: "m-us", awareness: 85, liveStrength: 85, loyalty: 75 }],
    venues: [{ id: "v-1", worldId, name: "Arena", marketId: "m-us", capacity: 12000, weeklyHireCost: 20000, prestige: 75, productionSuitability: 80 }],
    people,
    personas,
    teams: [
      { id: "team-bucks", worldId, name: "The Young Bucks", status: "ACTIVE" },
      { id: "team-unaffected", worldId, name: "Historic Team", status: "DISBANDED" },
      { id: "team-los-garza", worldId, name: "Los Garza", status: "ACTIVE" },
    ],
    teamMemberships: [
      { teamId: "team-bucks", worldId, personId: "person-0200", active: true },
      { teamId: "team-bucks", worldId, personId: "person-0355", active: true },
      { teamId: "team-los-garza", worldId, personId: "person-0003", active: true },
      { teamId: "team-los-garza", worldId, personId: "person-0999", active: true },
    ],
    contracts: [
      {
        id: "c-angel",
        worldId,
        personId: "person-0003",
        promotionId: "promo-1",
        status: "SIGNED",
        family: "EXCLUSIVE",
        exclusivity: "EXCLUSIVE",
        startDate: { year: 1, week: 1, day: 1 },
        endDate: { year: 1, week: 52, day: 1 },
        datesUsed: 0,
        dateEntitlement: 52,
        weeklyGuarantee: 5000,
        appearanceFee: 0,
        signingBonus: 0,
        roleExpectation: "MIDCARD",
      },
      {
        id: "c-matt",
        worldId,
        personId: "person-0200",
        promotionId: "promo-1",
        status: "SIGNED",
        family: "EXCLUSIVE",
        exclusivity: "EXCLUSIVE",
        startDate: { year: 1, week: 1, day: 1 },
        endDate: { year: 1, week: 52, day: 1 },
        datesUsed: 0,
        dateEntitlement: 52,
        weeklyGuarantee: 10000,
        appearanceFee: 0,
        signingBonus: 0,
        roleExpectation: "MAIN_EVENT",
      },
    ],
    wrestlerPromotionAffiliations: [
      { worldId, personId: "person-0003", promotionId: "promo-1", role: "PRIMARY", basis: "CONTRACT" },
      { worldId, personId: "person-0200", promotionId: "promo-1", role: "PRIMARY", basis: "CONTRACT" },
    ],
  };
}

test("76 exact owner exclusions preserve the six earlier IDs while retaining Young Bucks and Lyra Valkyria", () => {
  assert.equal(OWNER_EXCLUDED_WRESTLERS.length, 76);
  assert.equal(CANONICAL_GENESIS_PLAYABLE_POPULATION, 567);
  for (const id of ["person-0003", "person-0245", "person-0554", "person-0555", "person-0266", "person-0398"]) {
    assert.equal(isOwnerExcludedWrestlerId(id), true, id);
  }
  assert.equal(isOwnerExcludedWrestlerId("person-0200"), false);
  assert.equal(isOwnerExcludedWrestlerId("person-0355"), false);
  assert.equal(isOwnerExcludedWrestlerId("person-0100"), false);
});

test("fresh import filtering omits exclusions present in the source and dependent records with zero dangling references", () => {
  const source = makeGenesisFixture();
  assert.equal(projectOriginalGenesis(source).people.length, 11);
  const projected = projectOriginalGenesis(filterExcludedGenesisSource(source));
  const survivingIds = new Set(projected.people.map((p) => p.id));

  assert.equal(projected.people.length, 4);
  assert.ok(filterExcludedGenesisSource(source, LEGACY_OWNER_EXCLUDED_WRESTLER_IDS).people.some(p => p.id === "person-0033"));
  for (const excluded of OWNER_EXCLUDED_WRESTLER_IDS) {
    assert.equal(survivingIds.has(excluded), false, `excluded ${excluded} must be omitted`);
  }
  // Retained Young Bucks, Lyra Valkyria, and Berto
  assert.equal(survivingIds.has("person-0200"), true);
  assert.equal(survivingIds.has("person-0355"), true);
  assert.equal(survivingIds.has("person-0100"), true);
  assert.equal(survivingIds.has("person-0999"), true);

  // Personas, contracts, affiliations match surviving people cleanly
  assert.equal(projected.personas.length, 4);
  assert.equal(projected.contracts.length, 1);
  assert.equal(projected.contracts[0].person, "person-0200");
  assert.equal(projected.rosterAffiliations.length, 1);
  assert.equal(projected.rosterAffiliations[0].personId, "person-0200");

  // Los Garza collapsed (< 2 members after Angel removed), Young Bucks intact
  assert.deepEqual(projected.teams.map((t) => t.id), ["team-bucks", "team-unaffected"]);
  assert.deepEqual(
    projected.teamMemberships.map((m) => m.personId).sort(),
    ["person-0200", "person-0355"],
  );
});

test("playtest readiness accepts canonical 567-person post-exclusion Genesis world", () => {
  const res = assessPlaytestPopulation({
    worldId: "world-1",
    year: 1,
    week: 1,
    phase: "OPEN",
    promotions: 13,
    activePromotions: 13,
    wrestlers: 567,
    signedContracts: 250,
    venues: 20,
    markets: 6,
    championships: 26,
    availableTakeovers: 5,
    controlledPromotions: 0,
    humanManagers: 0,
    women: 160,
    protectedRealPromotions: 8,
    activeTagTeams: 15,
    activePersonas: 567,
    genesisImports: 1,
    viableParentRosters: 2,
  });
  assert.equal(res.ready, true, res.issues.join("; "));
});
