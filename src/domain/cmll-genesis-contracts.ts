import {forecastContractCost} from "./contract-cost-forecast.js";
import {
  canAcceptTerms, marketWeeklyValue, limitedRecruitmentRates,
  type ExistingCommitment, type OfferTerms,
} from "./contract-economics.js";
import type {ContractRole} from "./contract-roles.js";
import {marketOfferScore} from "./market-offer-score.js";
import type {OriginalGenesisSource} from "./original-genesis-projection.js";

export const CMLL_GENESIS_PROMOTION = "promotion-006";
const CANDIDATES = [
  ["person-0545", "Dark Silueta", "WOMEN", "LOWER_CARD"],
  ["person-0213", "Atlantis Jr.", "MEN", "MID_CARD"],
  ["person-0560", "India Sioux", "WOMEN", "MID_CARD"],
  ["person-0309", "Flip Gordon", "MEN", "MID_CARD"],
  // At the suggested lower-card role, Titán declines even the competitive rate.
  ["person-0311", "Titán", "MEN", "UPPER_CARD"],
] as const satisfies readonly [string, string, "MEN" | "WOMEN", ContractRole][];

const TERM = 13;
const DATES = 5;
const weekIndex = (date: {year: number; week: number}) => (date.year - 1) * 52 + date.week - 1;
const weekOne = {year: 1, week: 1, day: 1};

/** Pre-signed fresh-Genesis contracts, priced and accepted using the ordinary
 * market. Opening cash covers the whole additional obligation, including all
 * dates, after existing commitments and fixed expenses across the same term. */
export function seedCmllGenesisContracts(source: OriginalGenesisSource): OriginalGenesisSource {
  const {world, people, promotions, contracts} = source;
  const promotion = promotions.find(({id}) => id === CMLL_GENESIS_PROMOTION);
  if (world.currentDate.year !== 1 || world.currentDate.week !== 1 || world.currentDate.day !== 1 ||
      promotion?.name !== "CMLL" || promotion.identity?.origin !== "REAL_WORLD" ||
      promotion.controllerType !== "AI" || promotion.lifecycle !== "ACTIVE" ||
      promotion.financialDistress !== "HEALTHY") return source;

  const grants: OriginalGenesisSource["contracts"] = [];
  for (const [personId, name, division, roleExpectation] of CANDIDATES) {
    const person = people.find(({id}) => id === personId);
    if (person?.name !== name || person.bookingDivision !== division || person.status !== "ACTIVE" ||
        person.careerStage === "PROSPECT") continue;

    const id = "genesis:cmll:" + personId;
    const commitments: ExistingCommitment[] = [];
    let alreadySignedHere = false;
    for (const c of contracts) {
      if (c.personId !== personId || c.status !== "SIGNED") continue;
      if (c.promotionId === promotion.id) alreadySignedHere = true;
      commitments.push({
        contractId: c.id, family: c.family, status: c.status,
        remainingDates: c.family === "EXCLUSIVE" ? null : c.dateEntitlement - c.datesUsed,
        startWeekIndex: weekIndex(c.startDate), expiresWeekIndex: weekIndex(c.endDate),
      });
    }
    if (alreadySignedHere || contracts.some(c => c.id === id)) continue;

    const profile = {...person, ...person.skills};
    const market = marketWeeklyValue(profile);
    const terms = [false, true].map(competitive => ({
      family: "LIMITED_NON_EXCLUSIVE", roleExpectation, creativeControl: "NONE",
      startWeekIndex: 0, termWeeks: TERM, dateEntitlement: DATES, signingBonus: 0,
      ...limitedRecruitmentRates(market, roleExpectation, competitive),
    } satisfies OfferTerms)).find(t =>
      !canAcceptTerms(profile, t, commitments, 0) &&
      marketOfferScore(profile, t, {
        personId, promotionId: promotion.id, decisionWeek: 0, seed: String(world.seed),
        aiBidId: id, tier: promotion.tier, mediaReach: promotion.mediaReach, trust: 50,
        prior: false, renewal: false, philosophy: null, activeExclusive: false, sameCircuit: false,
      }) >= source.ruleset.offerAcceptanceThreshold);
    if (!terms) continue;

    grants.push({
      id, worldId: world.id, personId, promotionId: promotion.id, status: "SIGNED",
      family: terms.family, exclusivity: "NON_EXCLUSIVE", creativeControl: terms.creativeControl,
      startDate: weekOne, endDate: {...weekOne, week: TERM}, datesUsed: 0, dateEntitlement: DATES,
      roleExpectation, weeklyGuarantee: terms.weeklyGuarantee,
      appearanceFee: terms.appearanceFee, signingBonus: terms.signingBonus,
    });
  }
  if (grants.length === 0) return source;

  let liability = TERM * promotion.weeklyFixedOverhead;
  for (const c of [...contracts, ...grants]) {
    if (c.promotionId !== promotion.id || c.status !== "SIGNED") continue;
    const weeks = Math.min(TERM - 1, weekIndex(c.endDate)) - weekIndex(c.startDate) + 1;
    if (weeks <= 0) continue;
    liability += forecastContractCost({
      weeks, dates: c.dateEntitlement - c.datesUsed, weeklyGuarantee: c.weeklyGuarantee,
      appearanceFee: c.appearanceFee, signingBonus: c.signingBonus,
    }).plannedFullTermCost;
  }
  if (liability > promotion.cash - promotion.debt) return source;

  return {
    ...source,
    contracts: [...contracts, ...grants],
    wrestlerPromotionAffiliations: [
      ...(source.wrestlerPromotionAffiliations ?? []),
      ...grants.map(({personId}) => ({
        worldId: world.id, personId, promotionId: promotion.id,
        role: "PRIMARY" as const, basis: "CONTRACT" as const,
      })),
    ],
  };
}
