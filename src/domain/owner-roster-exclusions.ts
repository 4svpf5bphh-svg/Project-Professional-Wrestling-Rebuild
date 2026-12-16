/** Exact owner-approved exclusions for fresh Genesis. Earlier population targets
 * remain available to the existing original-source recovery tools. */
import type { OriginalGenesisSource } from "./original-genesis-projection.js";

export interface OwnerExcludedWrestler {
  readonly personId: string;
  readonly name: string;
  readonly reason: string;
}

const LEGACY_EXCLUDED_WRESTLERS: readonly OwnerExcludedWrestler[] = Object.freeze([
  Object.freeze({ personId: "person-0003", name: "Angel", reason: "Owner-directed MPR10.1-A2 playable roster exclusion" }),
  Object.freeze({ personId: "person-0245", name: "OSKAR", reason: "Owner-directed MPR10.1-A2 playable roster exclusion" }),
  Object.freeze({ personId: "person-0554", name: "Metálica", reason: "Owner-directed MPR10.1-A2 playable roster exclusion" }),
  Object.freeze({ personId: "person-0555", name: "Valkyria", reason: "Owner-directed MPR10.1-A2 playable roster exclusion (NOT Lyra Valkyria)" }),
  Object.freeze({ personId: "person-0266", name: "AJ Francis", reason: "Owner-directed MPR10.1-A2 playable roster exclusion" }),
  Object.freeze({ personId: "person-0398", name: "Elijah Holyfield", reason: "Owner-directed MPR10.1-A2 playable roster exclusion" }),
]);

// PPW-Reset-Exclusions.csv, owner-approved for MPR11.
const MPR11_EXCLUSIONS = [
  ["person-0010", "Blake Howard"],
  ["person-0065", "Mark Nash"],
  ["person-0126", "\"Big Boom!\" A.J."],
  ["person-0165", "Jacked Jameson"],
  ["person-0236", "Jakob Austin Young"],
  ["person-0237", "Jorel Nelson"],
  ["person-0291", "AMAKUSA"],
  ["person-0302", "Muhammad Yone"],
  ["person-0310", "La Parkita"],
  ["person-0323", "Abismo Negro Jr."],
  ["person-0340", "Gurv Sihra"],
  ["person-0341", "Harv Sihra"],
  ["person-0348", "AJ Cazana"],
  ["person-0350", "Alex Taylor"],
  ["person-0354", "Carson Bartholomew Drake"],
  ["person-0362", "Preston Vance"],
  ["person-0364", "Joe Cazana"],
  ["person-0371", "Odinson"],
  ["person-0393", "Nick Comoroto"],
  ["person-0546", "Reyna Isis"],
  ["person-0547", "Keyra"],
  ["person-0548", "Hera"],
  ["person-0549", "Sanely"],
  ["person-0550", "Candela"],
  ["person-0551", "Princesa Sugehit"],
  ["person-0552", "Tabata"],
  ["person-0553", "Nexy"],
  ["person-0556", "Alexius"],
  ["person-0557", "Feroz"],
  ["person-0558", "Lluvia"],
  ["person-0559", "Hécate"],
  ["person-0565", "Adelicious"],
  ["person-0627", "Tiffany Nieves"],
  ["person-0211", "Aaron Wolf"],
  ["person-0218", "Daiki Nagai"],
  ["person-0238", "Katsuya Murashima"],
  ["person-0241", "Masatora Yasuda"],
  ["person-0258", "Shoma Kato"],
  ["person-0262", "Taisei Nakahara"],
  ["person-0264", "Tatsuya Matsumoto"],
  ["person-0411", "Yushin Hatazawa"],
  ["person-0414", "Zane Jay"],
  ["person-0033", "EK Prosper"],
  ["person-0047", "Jasper Troy"],
  ["person-0057", "Kam Hendrix"],
  ["person-0058", "Keanu Carver"],
  ["person-0072", "Niko Vance"],
  ["person-0092", "Sean Legacy"],
  ["person-0095", "Shiloh Hill"],
  ["person-0101", "Tate Wilder"],
  ["person-0105", "Tristan Angels"],
  ["person-0389", "Uriah Connors"],
  ["person-0390", "Braxton Cole"],
  ["person-0391", "Harley Riggins"],
  ["person-0392", "Jax Presley"],
  ["person-0394", "Shido Ash"],
  ["person-0395", "Cappuccino Jones"],
  ["person-0397", "CJ Valor"],
  ["person-0399", "Harlem Lewis"],
  ["person-0582", "Ruaka"],
  ["person-0586", "Fukigen Death"],
  ["person-0590", "Bozilla"],
  ["person-0601", "Sayaka Kurei"],
  ["person-0613", "Tetsu Akira"],
  ["person-0272", "Dutch"],
  ["person-0278", "Jason Hotch"],
  ["person-0285", "Mr. Elegance"],
  ["person-0542", "Jada Stone"],
  ["person-0012", "Bravo Americano"],
  ["person-0081", "Rayo Americano"],
] as const;

export const OWNER_EXCLUDED_WRESTLERS: readonly OwnerExcludedWrestler[] = Object.freeze([
  ...LEGACY_EXCLUDED_WRESTLERS,
  ...MPR11_EXCLUSIONS.map(([personId, name]) => Object.freeze({
    personId, name, reason: "Owner-directed MPR11 fresh Genesis roster exclusion",
  })),
]);

export const OWNER_EXCLUDED_WRESTLER_IDS: ReadonlySet<string> = new Set(
  OWNER_EXCLUDED_WRESTLERS.map((entry) => entry.personId),
);

export const CANONICAL_GENESIS_ORIGINAL_POPULATION = 643;
export const LEGACY_GENESIS_PLAYABLE_POPULATION =
  CANONICAL_GENESIS_ORIGINAL_POPULATION - LEGACY_EXCLUDED_WRESTLERS.length;
export const CANONICAL_GENESIS_PLAYABLE_POPULATION =
  CANONICAL_GENESIS_ORIGINAL_POPULATION - OWNER_EXCLUDED_WRESTLERS.length;

export const LEGACY_OWNER_EXCLUDED_WRESTLER_IDS: ReadonlySet<string> = new Set(
  LEGACY_EXCLUDED_WRESTLERS.map(({personId}) => personId),
);

export function isOwnerExcludedWrestlerId(personId: string | null | undefined): boolean {
  return typeof personId === "string" && OWNER_EXCLUDED_WRESTLER_IDS.has(personId);
}

/**
 * Deterministically omit owner-excluded stable IDs from a fresh Genesis
 * source and clean up dependent personas, contracts, affiliations, and tag teams
 * so zero dangling references or 1-person active tag teams remain.
 */
export function filterExcludedGenesisSource(
  source: OriginalGenesisSource,
  exclusions: ReadonlySet<string> = OWNER_EXCLUDED_WRESTLER_IDS,
): OriginalGenesisSource {
  if (!source || !Array.isArray(source.people)) return source;
  const hasAnyExcluded = source.people.some((p) => exclusions.has(p.id));
  if (!hasAnyExcluded) return source;

  const people = source.people.filter((p) => !exclusions.has(p.id));
  const personas =
    source.personas === undefined
      ? undefined
      : source.personas.filter((p) => !exclusions.has(p.personId));
  const contracts = source.contracts.filter((c) => !exclusions.has(c.personId));
  const wrestlerPromotionAffiliations =
    source.wrestlerPromotionAffiliations === undefined
      ? undefined
      : source.wrestlerPromotionAffiliations.filter((a) => !exclusions.has(a.personId));

  let teams = source.teams;
  let teamMemberships = source.teamMemberships;
  if (source.teamMemberships !== undefined) {
    const affectedTeams = new Set(source.teamMemberships
      .filter((m) => exclusions.has(m.personId)).map((m) => m.teamId));
    const survivingMemberships = source.teamMemberships.filter((m) => !exclusions.has(m.personId));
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
