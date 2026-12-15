/**
 * MPR10.1-A2 Owner-Directed Roster Exclusions (exact six stable IDs).
 *
 * Owner direction (15 December 2026): remove these exact six wrestlers from the
 * playable roster while retaining Matthew Jackson (person-0200), Nicholas Jackson
 * (person-0355), Lyra Valkyria, and all other wrestlers.
 *
 * - New Genesis Worlds omit these six IDs and their dependent initial records
 *   (personas, contracts, affiliations, team memberships, and teams left with < 2
 *   members) without dangling references.
 * Existing Worlds and source validation use the original roster.
 */
import type { OriginalGenesisSource } from "./original-genesis-projection.js";

export interface OwnerExcludedWrestler {
  readonly personId: string;
  readonly name: string;
  readonly reason: string;
}

export const OWNER_EXCLUDED_WRESTLERS: readonly OwnerExcludedWrestler[] = Object.freeze([
  Object.freeze({ personId: "person-0003", name: "Angel", reason: "Owner-directed MPR10.1-A2 playable roster exclusion" }),
  Object.freeze({ personId: "person-0245", name: "OSKAR", reason: "Owner-directed MPR10.1-A2 playable roster exclusion" }),
  Object.freeze({ personId: "person-0554", name: "Metálica", reason: "Owner-directed MPR10.1-A2 playable roster exclusion" }),
  Object.freeze({ personId: "person-0555", name: "Valkyria", reason: "Owner-directed MPR10.1-A2 playable roster exclusion (NOT Lyra Valkyria)" }),
  Object.freeze({ personId: "person-0266", name: "AJ Francis", reason: "Owner-directed MPR10.1-A2 playable roster exclusion" }),
  Object.freeze({ personId: "person-0398", name: "Elijah Holyfield", reason: "Owner-directed MPR10.1-A2 playable roster exclusion" }),
]);

export const OWNER_EXCLUDED_WRESTLER_IDS: ReadonlySet<string> = new Set(
  OWNER_EXCLUDED_WRESTLERS.map((entry) => entry.personId),
);

export const CANONICAL_GENESIS_ORIGINAL_POPULATION = 643;
export const CANONICAL_GENESIS_PLAYABLE_POPULATION =
  CANONICAL_GENESIS_ORIGINAL_POPULATION - OWNER_EXCLUDED_WRESTLERS.length; // 637

export function isOwnerExcludedWrestlerId(personId: string | null | undefined): boolean {
  return typeof personId === "string" && OWNER_EXCLUDED_WRESTLER_IDS.has(personId);
}

/**
 * Deterministically omit the six owner-excluded stable IDs from a fresh Genesis
 * source and clean up dependent personas, contracts, affiliations, and tag teams
 * so zero dangling references or 1-person active tag teams remain.
 */
export function filterExcludedGenesisSource(source: OriginalGenesisSource): OriginalGenesisSource {
  if (!source || !Array.isArray(source.people)) return source;
  const hasAnyExcluded = source.people.some((p) => isOwnerExcludedWrestlerId(p.id));
  if (!hasAnyExcluded) return source;

  const people = source.people.filter((p) => !isOwnerExcludedWrestlerId(p.id));
  const personas =
    source.personas === undefined
      ? undefined
      : source.personas.filter((p) => !isOwnerExcludedWrestlerId(p.personId));
  const contracts = source.contracts.filter((c) => !isOwnerExcludedWrestlerId(c.personId));
  const wrestlerPromotionAffiliations =
    source.wrestlerPromotionAffiliations === undefined
      ? undefined
      : source.wrestlerPromotionAffiliations.filter((a) => !isOwnerExcludedWrestlerId(a.personId));

  let teams = source.teams;
  let teamMemberships = source.teamMemberships;
  if (source.teamMemberships !== undefined) {
    const affectedTeams = new Set(source.teamMemberships
      .filter((m) => isOwnerExcludedWrestlerId(m.personId)).map((m) => m.teamId));
    const survivingMemberships = source.teamMemberships.filter((m) => !isOwnerExcludedWrestlerId(m.personId));
    const memberCountByTeam = new Map<string, number>();
    for (const m of survivingMemberships) {
      if (!m.active || !affectedTeams.has(m.teamId)) continue;
      memberCountByTeam.set(m.teamId, (memberCountByTeam.get(m.teamId) ?? 0) + 1);
    }
    const removedTeams = new Set(source.teams?.filter((t) => t.status === "ACTIVE" &&
      affectedTeams.has(t.id) && (memberCountByTeam.get(t.id) ?? 0) < 2).map((t) => t.id));
    teams = source.teams?.filter((t) => !removedTeams.has(t.id));
    teamMemberships = survivingMemberships.filter((m) => !removedTeams.has(m.teamId));
  }

  return {
    ...source,
    people,
    personas,
    contracts,
    wrestlerPromotionAffiliations,
    teams,
    teamMemberships,
  };
}
