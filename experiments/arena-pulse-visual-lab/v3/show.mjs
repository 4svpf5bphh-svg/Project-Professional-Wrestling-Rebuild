// Read-only CompletedShowView fixture. No resolver, editorial request or score generation.
import {
  validateCertifiedMatchBeats,
  narrateCertifiedMatchBeats,
} from "../../../src/domain/certified-match-beats.ts";
import { shortResultColour } from "../../../src/domain/show-result-colour.ts";
export const people = {
  "AJ Styles": "aj-styles",
  "Booker T": "booker-t-0",
  "Bret Hart": "bret-hart-0",
  Lita: "lita-0",
  "Gail Kim": "gail-kim",
  "Molly Holly": "molly-holly",
  "James Storm": "james-storm",
  "Bobby Roode": "bobby-roode",
  "Bubba Ray Dudley": "bubba-ray-dudley",
  "D-Von Dudley": "d-von-dudley",
  "Jerry Lynn": "jerry-lynn-0",
  "D-Lo Brown": "d-lo-brown-0",
};
export const portrait = (name) =>
  "assets/legends/" + people[name] + "-portrait.webp";
export const title = {
  name: "Atlas World Championship",
  priorHolderName: "Booker T",
  winnerName: "AJ Styles",
  changed: true,
  division: "SINGLES",
};
const technical = { kind: "TECHNICAL_EXCHANGE" },
  shift = { kind: "MOMENTUM_SHIFT" };
function match(
  format,
  sides,
  winner,
  outcome,
  ratingStars,
  crowdResponse,
  actualMinutes,
  beats,
  belt,
) {
  const winnerNames = sides[winner];
  const narration = narrateCertifiedMatchBeats(
    validateCertifiedMatchBeats(
      { v: 1, beats },
      sides.flat(),
      sides,
      outcome,
      winnerNames,
    ),
    (x) => x,
  );
  return {
    type: "MATCH",
    headline: sides.map((s) => s.join(" & ")).join(" vs "),
    actorIds: sides.flat().map((n) => people[n]),
    targetIds: [],
    outcome,
    crowdResponse,
    matchContext: {
      format,
      intent: "COMPETITIVE",
      plannedMinutes: actualMinutes,
      isMainEvent: !!belt,
      sides,
      winnerNames,
      championshipContested: !!belt,
      sideParticipants: sides.map((s) =>
        s.map((name) => ({ name, personId: people[name] })),
      ),
    },
    fallout: {
      narration,
      ratingStars,
      actualMinutes,
      title: belt,
      injuries: [],
      eliminations: [],
    },
  };
}
function angle(
  segmentKind,
  headline,
  summary,
  a,
  b,
  crowdResponse,
  segmentRatingStars,
  segmentMinutes,
) {
  return {
    type: "SEGMENT",
    segmentKind,
    headline,
    summary,
    actorIds: [people[a]],
    targetIds: [people[b]],
    outcome: "HAPPENS",
    crowdResponse,
    segmentRatingStars,
    segmentMinutes,
    segmentContext: {
      actorNames: [a],
      targetNames: [b],
      targetPresence:
        segmentKind === "POST_MATCH_ASSAULT" ? "ON_SCREEN" : "MENTIONED",
      videoPurpose: null,
      stableDecision: null,
      turnTargetAlignment: null,
    },
  };
}
export const show = {
  showId: "atlas-grand-stage",
  showName: "The Grand Stage",
  promotionName: "Atlas Wrestling",
  bookingClass: "PREMIUM",
  year: 2,
  week: 16,
  matchCount: 4,
  angleCount: 3,
  crowdResponse: 88,
  audience: {
    format: "PPV",
    householdRating: null,
    estimatedViewers: null,
    ppvBuys: 21400,
  },
  economics: {
    attendance: 6800,
    gateRevenue: "238000",
    ppvRevenue: "428000",
    venueCost: "48000",
    travelCost: "22000",
    productionCost: "78000",
    appearanceFees: "96000",
    totalCost: "244000",
    netResult: "422000",
    incrementalCash: "518000",
  },
  entries: [
    angle(
      "PROMO",
      "Opening promo",
      "Booker T delivers a promo aimed at AJ Styles. The Atlas World Championship is on the line in tonight’s main event.",
      "Booker T",
      "AJ Styles",
      81,
      4,
      6,
    ),
    match(
      "SINGLES",
      [["Jerry Lynn"], ["D-Lo Brown"]],
      0,
      "FLASH_PIN",
      3.25,
      69,
      11,
      [technical, shift],
    ),
    angle(
      "POST_MATCH_ASSAULT",
      "Post-match assault",
      "D-Lo Brown attacks Jerry Lynn after their bout.",
      "D-Lo Brown",
      "Jerry Lynn",
      76,
      3.5,
      3,
    ),
    match(
      "2v2",
      [
        ["Bobby Roode", "James Storm"],
        ["Bubba Ray Dudley", "D-Von Dudley"],
      ],
      1,
      "CLEAN_PIN",
      4,
      84,
      16,
      [shift, { kind: "HOT_TAG", out: "D-Von Dudley", in: "Bubba Ray Dudley" }],
    ),
    angle(
      "INTERVIEW",
      "Backstage interview",
      "AJ Styles is interviewed backstage about Booker T. The challenger’s first chance at the Atlas World Championship comes tonight.",
      "AJ Styles",
      "Booker T",
      79,
      4,
      5,
    ),
    match(
      "3-WAY",
      [["Lita"], ["Molly Holly"], ["Gail Kim"]],
      2,
      "SUBMISSION",
      4.25,
      89,
      17,
      [technical, shift],
    ),
    match(
      "SINGLES",
      [["Booker T"], ["AJ Styles"]],
      1,
      "CLEAN_PIN",
      4.75,
      97,
      29,
      [
        technical,
        { kind: "SIGNATURE", person: "Booker T", move: "the Book End" },
        { kind: "NEAR_FALL", cover: "Booker T", escape: "AJ Styles" },
        shift,
        { kind: "FINISHER", person: "AJ Styles", move: "the Styles Clash" },
      ],
      title,
    ),
  ],
};
show.entries.forEach((e, position) => {
  Object.assign(e, { position, slotId: "card-" + position });
  e.summary = shortResultColour(e, show.showId);
});
