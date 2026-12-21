/** Higher-stakes singles match stipulations (MPR14 R11):
 * Loser Leaves Town, Career on the Line, Mask vs Mask, and Hair vs Hair.
 * Pure domain types, validation, eligibility predicates and broadcast wording.
 */

export const MATCH_STAKES_KINDS = [
 "LOSER_LEAVES_TOWN",
 "CAREER_ON_THE_LINE",
 "MASK_VS_MASK",
 "HAIR_VS_HAIR",
] as const;
export type MatchStakesKind = (typeof MATCH_STAKES_KINDS)[number];
export type StakesRiskSide = "A" | "B" | "BOTH";

export interface MatchStakes {
 kind: MatchStakesKind;
 /** Which side puts their career on the line (required for CAREER_ON_THE_LINE). */
 atRiskSide?: StakesRiskSide;
 /** Explicit booker confirmation required for CAREER_ON_THE_LINE. */
 confirmed?: true;
}

export const LOSER_LEAVES_TOWN_WEEKS = 12;
export const EARLY_EXILE_RETURN_CROWD_PENALTY = -4;

export const MASKED_GIMMICK_IDS = [
 "LUCHADOR",
 "LEGENDARY_LUCHADOR",
 "REBEL_LUCHADOR",
 "MASKED_MYSTERY",
 "MASKED_AVENGER",
 "MONSTER_LUCHADOR",
] as const;
const maskedGimmicks = new Set<string>(MASKED_GIMMICK_IDS);

export function isMaskedGimmick(gimmickId: string | null | undefined): boolean {
 return typeof gimmickId === "string" && maskedGimmicks.has(gimmickId);
}

export function isVeteranForCareerStakes(person: {
 careerStage?: string | null;
 biologicalAge?: number | null;
 careerExperience?: number | null;
}): boolean {
 if (person.careerStage === "VETERAN") return true;
 if (typeof person.biologicalAge === "number" && person.biologicalAge >= 38) return true;
 if (typeof person.careerExperience === "number" && person.careerExperience >= 15) return true;
 return false;
}

export const MATCH_STAKES_LABELS: Readonly<Record<MatchStakesKind, string>> = {
 LOSER_LEAVES_TOWN: "Loser Leaves Town",
 CAREER_ON_THE_LINE: "Career on the Line",
 MASK_VS_MASK: "Mask vs Mask",
 HAIR_VS_HAIR: "Hair vs Hair",
};

export function matchStakesLabel(kind: MatchStakesKind): string {
 return MATCH_STAKES_LABELS[kind];
}

export function isMatchStakesKind(value: unknown): value is MatchStakesKind {
 return typeof value === "string" && (MATCH_STAKES_KINDS as readonly string[]).includes(value);
}

export function readMatchStakes(
 raw: Record<string, unknown>,
 format: string,
): { matchStakes?: MatchStakes } {
 if (raw.matchStakes === undefined) return {};
 if (format !== "SINGLES")
  throw new Error("Higher-stakes stipulations require a one-on-one singles match.");
 if (
  raw.tournamentId !== undefined ||
  raw.titleOpportunityId !== undefined ||
  raw.championshipContest !== undefined ||
  raw.storyClause !== undefined ||
  raw.contenderStakes !== undefined
 )
  throw new Error("Higher-stakes stipulations cannot combine with tournaments, cash-ins, interim titles or contender eliminators.");
 const s = raw.matchStakes as Partial<MatchStakes> | null;
 if (!s || typeof s !== "object" || !isMatchStakesKind(s.kind))
  throw new Error("Choose a valid match stakes stipulation.");
 if (s.kind === "CAREER_ON_THE_LINE") {
  if (s.atRiskSide !== "A" && s.atRiskSide !== "B" && s.atRiskSide !== "BOTH")
   throw new Error("Choose whose career is on the line.");
  if (s.confirmed !== true)
   throw new Error("Confirm that a decisive loss will permanently retire the veteran from in-ring competition.");
  return { matchStakes: { kind: "CAREER_ON_THE_LINE", atRiskSide: s.atRiskSide, confirmed: true } };
 }
 return { matchStakes: { kind: s.kind } };
}

export function stakesTriggeredForLoser(
 stakes: MatchStakes,
 loserSide: "A" | "B" | null,
 decisive: boolean,
): boolean {
 if (!decisive || !loserSide) return false;
 if (stakes.kind === "CAREER_ON_THE_LINE")
  return stakes.atRiskSide === "BOTH" || stakes.atRiskSide === loserSide;
 return true;
}

export function describeMatchStakesOutcome(input: {
 kind: MatchStakesKind;
 triggered: boolean;
 loserName?: string | null;
 promotionName?: string | null;
}): string {
 const loser = input.loserName?.trim() || "The defeated wrestler";
 const promotion = input.promotionName?.trim() || "the promotion";
 if (!input.triggered) {
  switch (input.kind) {
   case "LOSER_LEAVES_TOWN":
    return "The Loser Leaves Town stipulation was not triggered.";
   case "CAREER_ON_THE_LINE":
    return "No in-ring career ended in this match.";
   case "MASK_VS_MASK":
    return "Both masks remained intact after the match.";
   case "HAIR_VS_HAIR":
    return "Neither wrestler lost their hair.";
  }
 }
 switch (input.kind) {
  case "LOSER_LEAVES_TOWN":
   return `${loser} must leave ${promotion} for ${LOSER_LEAVES_TOWN_WEEKS} weeks.`;
  case "CAREER_ON_THE_LINE":
   return `${loser}’s in-ring career is over.`;
  case "MASK_VS_MASK":
   return `${loser} was forced to unmask.`;
  case "HAIR_VS_HAIR":
   return `${loser} lost their hair after the bell.`;
 }
}
