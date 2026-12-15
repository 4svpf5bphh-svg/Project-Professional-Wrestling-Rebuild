import { test } from "node:test";
import assert from "node:assert/strict";
import {
  CANONICAL_GENESIS_PLAYABLE_POPULATION,
  OWNER_EXCLUDED_WRESTLER_IDS,
  OWNER_EXCLUDED_WRESTLERS,
  isOwnerExcludedWrestlerId,
} from "../src/domain/owner-roster-exclusions.js";
import {
  projectOriginalGenesis,
  type OriginalGenesisSource,
} from "../src/domain/original-genesis-projection.js";
import {
  applyOwnerRosterExclusions,
  previewOwnerRosterExclusions,
} from "../src/db/owner-roster-exclusion.js";
import { publishRetiredStaffCandidates } from "../src/db/retired-staff-succession.js";
import { assessPlaytestPopulation } from "../src/db/playtest-preview-readiness.js";
import type { TransactionPool } from "../src/db/transaction.js";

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

test("exact six owner-excluded stable IDs are enforced while retaining Young Bucks and Lyra Valkyria", () => {
  assert.equal(OWNER_EXCLUDED_WRESTLERS.length, 6);
  assert.equal(CANONICAL_GENESIS_PLAYABLE_POPULATION, 637);
  for (const id of ["person-0003", "person-0245", "person-0554", "person-0555", "person-0266", "person-0398"]) {
    assert.equal(isOwnerExcludedWrestlerId(id), true, id);
  }
  assert.equal(isOwnerExcludedWrestlerId("person-0200"), false);
  assert.equal(isOwnerExcludedWrestlerId("person-0355"), false);
  assert.equal(isOwnerExcludedWrestlerId("person-0100"), false);
});

test("projectOriginalGenesis omits all six excluded IDs and dependent records with zero dangling references", () => {
  const projected = projectOriginalGenesis(makeGenesisFixture());
  const survivingIds = new Set(projected.people.map((p) => p.id));

  assert.equal(projected.people.length, 4);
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
  assert.deepEqual(projected.teams.map((t) => t.id), ["team-bucks"]);
  assert.deepEqual(
    projected.teamMemberships.map((m) => m.personId).sort(),
    ["person-0200", "person-0355"],
  );
});

test("existing-world exclusion preview and apply retires safe IDs, defers active obligations, and is idempotent", async () => {
  const state = {
    people: new Map<string, { person_id: string; name: string; status: string }>([
      ["person-0003", { person_id: "person-0003", name: "Angel", status: "ACTIVE" }], // active signed contract -> DEFERRED
      ["person-0245", { person_id: "person-0245", name: "OSKAR", status: "ACTIVE" }], // no obligations -> READY/RETIRED
      ["person-0554", { person_id: "person-0554", name: "Metálica", status: "RETIRED" }], // already retired -> ALREADY_EXCLUDED
      ["person-0266", { person_id: "person-0266", name: "AJ Francis", status: "ACTIVE" }], // active booking -> DEFERRED
      // person-0555 and person-0398 not present -> NOT_PRESENT
    ]),
    teamMembersActive: new Map<string, boolean>([["person-0245", true]]),
    ledgerEvents: [] as Array<{ eventType: string; retiredIds: string[] }>,
  };

  const mockPool: TransactionPool = {
    async connect() {
      return {
        async query<T = Record<string, unknown>>(sql: string, params?: readonly unknown[]): Promise<T[]> {
          if (sql.includes("FROM ppw_worlds")) {
            return [{ world_id: "world-1", year: 2, week: 4 }] as T[];
          }
          if (sql.includes("FROM ppw_people p")) {
            const ids = (params?.[1] as string[]) ?? [];
            const rows = ids
              .map((id) => state.people.get(id))
              .filter(Boolean)
              .map((p) => ({
                person_id: p!.person_id,
                name: p!.name,
                status: p!.status,
                signed_contracts: p!.person_id === "person-0003" ? 1 : 0,
                active_reigns: 0,
                open_bookings: p!.person_id === "person-0266" ? 1 : 0,
              }));
            return rows as T[];
          }
          if (sql.startsWith("UPDATE ppw_people SET status = 'RETIRED'")) {
            for (const id of (params?.[1] as string[]) ?? []) {
              const p = state.people.get(id);
              if (p) p.status = "RETIRED";
            }
            return [] as T[];
          }
          if (sql.startsWith("UPDATE ppw_tag_team_members SET active = false")) {
            for (const id of (params?.[1] as string[]) ?? []) {
              state.teamMembersActive.set(id, false);
            }
            return [] as T[];
          }
          if (sql.startsWith("INSERT INTO ppw_ledger_events")) {
            state.ledgerEvents.push({
              eventType: "OWNER_ROSTER_EXCLUSION",
              retiredIds: [...((params?.[3] as string[]) ?? [])],
            });
            return [] as T[];
          }
          return [] as T[];
        },
        release() {},
      };
    },
  };

  // 1. Dry-run preview mutates nothing
  const preview = await previewOwnerRosterExclusions(mockPool, "world-1");
  assert.equal(preview.dryRun, true);
  assert.deepEqual(preview.retiredIds, []);
  assert.deepEqual(preview.deferredIds.sort(), ["person-0003", "person-0266"]);
  assert.deepEqual(preview.alreadyExcludedIds, ["person-0554"]);
  assert.deepEqual(preview.notPresentIds.sort(), ["person-0398", "person-0555"]);
  assert.equal(state.people.get("person-0245")?.status, "ACTIVE");
  assert.equal(state.ledgerEvents.length, 0);

  // 2. Apply retires ONLY OSKAR (person-0245), defers Angel & AJ Francis
  const applied = await applyOwnerRosterExclusions(mockPool, "world-1", { dryRun: false });
  assert.deepEqual(applied.retiredIds, ["person-0245"]);
  assert.deepEqual(applied.deferredIds.sort(), ["person-0003", "person-0266"]);
  assert.equal(state.people.get("person-0245")?.status, "RETIRED");
  assert.equal(state.people.get("person-0003")?.status, "ACTIVE");
  assert.equal(state.people.get("person-0266")?.status, "ACTIVE");
  assert.equal(state.teamMembersActive.get("person-0245"), false);
  assert.equal(state.ledgerEvents.length, 1);

  // 3. Re-running is idempotent (OSKAR now ALREADY_EXCLUDED, no duplicate audit event)
  const second = await applyOwnerRosterExclusions(mockPool, "world-1", { dryRun: false });
  assert.deepEqual(second.retiredIds, []);
  assert.deepEqual(second.alreadyExcludedIds.sort(), ["person-0245", "person-0554"]);
  assert.equal(state.ledgerEvents.length, 1);
});

test("retired staff succession never resurrects owner-excluded wrestler IDs", async () => {
  let queried = false;
  const fakeTx = {
    async query<T = Record<string, unknown>>() {
      queried = true;
      return [] as T[];
    },
  };
  const added = await publishRetiredStaffCandidates(
    fakeTx,
    "world-1",
    ["person-0003", "person-0245", "person-0554", "person-0555", "person-0266", "person-0398"],
    10,
  );
  assert.equal(added, 0);
  assert.equal(queried, false);
});

test("playtest readiness accepts canonical 637-person post-exclusion Genesis world", () => {
  const res = assessPlaytestPopulation({
    worldId: "world-1",
    year: 1,
    week: 1,
    phase: "OPEN",
    promotions: 13,
    activePromotions: 13,
    wrestlers: 637,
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
    activePersonas: 637,
    genesisImports: 1,
    viableParentRosters: 2,
  });
  assert.equal(res.ready, true, res.issues.join("; "));
});
