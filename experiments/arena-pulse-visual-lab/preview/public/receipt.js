// Fixed local CompletedShowView examples. No scoring, state changes or remote data.
// Participants reference the existing portrait register by stable person ID.
const people = {
  "0006": "Axiom",
  "0044": "Ivar",
  "0074": "Oba Femi",
  "0108": "Action Andretti",
  "0214": "Bad Dude Tito",
  "0226": "Francesco Akira",
  "0246": "Ren Narita",
  "0294": "Doc Gallows",
  "0311": "Titán",
  "0486": "Alex Windsor",
  "0527": "Allie",
  "0623": "Miku Aono",
};
const person = (k) => ({ personId: "person-" + k, name: people[k] });
const name = (k) => people[k];
const slot = (position, headline, summary, crowdResponse) => ({
  position,
  slotId: "ignition-" + position,
  headline,
  summary,
  crowdResponse,
});
function match(
  position,
  format,
  teams,
  winners,
  outcome,
  actualMinutes,
  ratingStars,
  crowd,
  headline,
  summary,
  title,
) {
  return {
    ...slot(position, headline, summary, crowd),
    type: "MATCH",
    outcome,
    actorIds: teams.flat().map((k) => person(k).personId),
    targetIds: [],
    matchContext: {
      format,
      intent: "COMPETITIVE",
      isMainEvent: position === 7,
      plannedMinutes: null,
      sideParticipants: teams.map((side) => side.map(person)),
      sides: teams.map((side) => side.map(name)),
      winnerNames: winners.map(name),
      championshipContested: !!title,
    },
    fallout: {
      ratingStars,
      actualMinutes,
      injuries: [],
      eliminations: [],
      title,
    },
  };
}
function angle(
  position,
  segmentKind,
  actor,
  target,
  location,
  purpose,
  segmentMinutes,
  segmentRatingStars,
  crowd,
  headline,
  summary,
) {
  return {
    ...slot(position, headline, summary, crowd),
    type: "SEGMENT",
    segmentKind,
    segmentMinutes,
    segmentRatingStars,
    outcome: "HAPPENS",
    actorIds: [person(actor).personId],
    targetIds: target ? [person(target).personId] : [],
    segmentContext: {
      actorNames: [name(actor)],
      targetNames: target ? [name(target)] : [],
      targetPresence: target ? "MENTIONED" : null,
      videoPurpose: null,
      stableDecision: null,
      turnTargetAlignment: null,
      scene: { location, visual: "NONE", purpose },
    },
  };
}
const entries = [
  match(
    1,
    "SINGLES",
    [["0006"], ["0108"]],
    ["0006"],
    "FLASH_PIN",
    12,
    3.75,
    81,
    "Axiom gets there first",
    "Action Andretti lands on his feet after a springboard and catches Axiom turning with a kick to the ribs. The first cover gets two. Andretti keeps a hand on the wrist and goes straight back to the ropes.\n\nThis time Axiom steps in underneath him. Andretti rolls through, catches both legs and thinks he has the pin. Axiom shifts his weight, folds Andretti over his own knees and holds him there just long enough for three.",
  ),
  angle(
    2,
    "PROMO",
    "0044",
    "0074",
    "IN_RING",
    "DEFEND_REPUTATION",
    5,
    3.5,
    77,
    "Ivar draws a line in the ring",
    "Ivar asks for the house lights. With the World Championship at his feet, he points to the row of fans pressed against the barricade. “You want to know how hard Oba hits? Ask them. They heard the last one.”\n\nHe drags a boot across the canvas and challenges Oba Femi to stand on that mark tonight. Ivar picks up the belt and heads up the aisle without waiting for an answer.",
  ),
  match(
    3,
    "2v2",
    [
      ["0226", "0311"],
      ["0294", "0214"],
    ],
    ["0226", "0311"],
    "CLEAN_PIN",
    16,
    4,
    85,
    "A blind tag opens the door",
    "Doc Gallows cuts the ring in half. Every time Francesco Akira makes a little ground, Gallows hands him off to Bad Dude Tito and the work starts again. Akira finally slips out of a lift, only for Gallows to pull Titán from the apron.\n\nThe second time, Titán is ready. He vaults over the reaching arm and brushes Akira’s shoulder as Tito runs him into the ropes. Tito never sees the tag. Titán springs in with a crossbody and hooks the far leg while Akira keeps Gallows outside.",
  ),
  angle(
    4,
    "INTERVIEW",
    "0074",
    "0044",
    "INTERVIEW_AREA",
    "TARGET_CHAMPIONSHIP",
    4,
    4,
    83,
    "One question for the challenger",
    "Backstage, the interviewer asks Oba Femi whether he heard the champion. Oba takes the microphone, waits for the monitor behind him to replay Ivar’s challenge and stops it on the image of the boot mark.\n\n“He just told me exactly where to find him.” Oba hands the microphone back. The camera holds on the frozen picture as the crowd in the arena picks up his name.",
  ),
  match(
    5,
    "3-WAY",
    [["0486"], ["0527"], ["0623"]],
    ["0623"],
    "SUBMISSION",
    18,
    4.25,
    88,
    "Miku Aono finds the opening",
    "Alex Windsor and Miku Aono trade forearms until Allie darts between them for a pair of near falls. Windsor plants Allie in the centre, but Aono breaks up the cover with a kick and tumbles through the ropes with Windsor.\n\nAllie is first to the apron. She sends Windsor into the barrier and tries to drag Aono back inside by the arm. Aono twists free, takes Allie down by the knee and sits back into the hold. Allie taps just as Windsor reaches the bottom rope.",
  ),
  angle(
    6,
    "DEBUT",
    "0246",
    null,
    "ENTRANCE_RAMP",
    "INTRODUCE_WRESTLER",
    3,
    4.5,
    91,
    "Ren Narita arrives in PPW",
    "A single spotlight picks out Ren Narita on the ramp. He takes in the room, passes the outstretched hands along the aisle and walks a full lap of the ring.\n\nNarita stops at the timekeeper’s table, taps the face of the bell twice and leaves the way he came. His name fills the screen above the entrance as the broadcast confirms his PPW debut.",
  ),
  match(
    7,
    "SINGLES",
    [["0044"], ["0074"]],
    ["0074"],
    "CLEAN_PIN",
    26,
    4.75,
    97,
    "Oba Femi takes the crown",
    "Ivar meets Oba Femi on the mark he drew earlier. Neither man gives ground on the first collision. On the second, Ivar slips a shoulder underneath the challenger and drives him through the ropes to the floor.\n\nBack inside, the champion leans on the ribs and stops every attempt to stand. Oba finally gets a foot underneath him, carries Ivar out of the corner and drops him across the top turnbuckle. The building comes up with him.\n\nIvar answers with a spinning kick. Two and a half. He takes the long climb to the top, checks over his shoulder and launches into a moonsault. Oba rolls clear. The champion gets up holding his middle, straight into a powerbomb.\n\nOba stacks both shoulders on the canvas. The referee slides into position and counts three. For a moment the new champion stays on his knees. Then the timekeeper passes him the PPW World Championship and he lifts it towards the hard camera.",
    {
      championshipId: "ppw-world",
      name: "PPW World Championship",
      division: "SINGLES",
      priorHolderName: "Ivar",
      changed: true,
      winnerName: "Oba Femi",
    },
  ),
];
// Saved-format examples are explicitly local, including divergent audience reasons.
entries[0].crowdResponse = 68;
entries[1].audienceReaction = {
  taste: "STORIES",
  reason: "HEEL_HEAT",
  investment: 82,
};
entries[2].fallout.chemistryModifier = 4;
entries[4].fallout.injuries = [
  { personName: "Allie", severity: "MINOR", weeksOut: 2, stoppage: false },
];
entries[6].fallout.programmeSignal = "HOT_PROGRAMME";

const base = {
  showId: "lab-ignition",
  promotionName: "PPW",
  showName: "Ignition",
  year: 1,
  week: 12,
  crowdResponse: 87,
  assistantCharacter: "BRICK",
  hasRightHandReview: true,
  staffReport: {
    reporter: "PPW House Road Agent",
    staffId: null,
    headline: "The closing stretch earned the room",
    praise:
      "Akira and Titán kept their tags clear under pressure. Hold on to that pairing.",
    concern: "Allie needs a medical check before the next booking.",
    recommendation:
      "Give Narita his next chapter and keep the closing stretch focused.",
    strongestMatchId: "ignition-7",
    reviewedMatches: 4,
  },
  gorillaLog: {
    policy: "STICK_TO_CARD",
    staffId: null,
    staffName: "House production crew",
    incidents: [],
    audibles: [],
    crowdAdjustment: 0,
    crowdBefore: 87,
    crowdAfter: 87,
    guarantees: [
      "SCRIPTED_WINNERS_UNCHANGED",
      "FINISHES_UNCHANGED",
      "MEDICAL_EVIDENCE_UNCHANGED",
    ],
  },
  shortform: {
    version: 1,
    wrestler: null,
    roadAgent: null,
    news: {
      slotId: "ignition-7",
      headline: "Oba Femi wins the PPW World Championship",
      summary: "Femi pinned Ivar in the main event of Ignition at Grand Hall.",
    },
  },
  careerBreakthroughs: [
    { personId: "person-0246", name: "Ren Narita", slotId: "ignition-6" },
  ],
  matchCount: 4,
  angleCount: 3,
  entries,
  arenaSnapshot: {
    version: 1,
    venueId: "hall1",
    venueName: "Grand Hall",
    capacity: 8400,
    productionLevel: "PREMIUM",
    promotionName: "PPW",
    showName: "Ignition",
    style: {
      color: 1,
      ropes: 1,
      stage: 1,
      lights: 0,
      mat: 1,
      eventApron: true,
    },
  },
  economics: {
    attendance: 8400,
    gateRevenue: "252000",
    bookedDemand: 8920,
    attendanceBasis: { venueCapacity: 8400, competitiveDemand: 8720 },
    venueCost: "42000",
    productionCost: "34000",
    travelCost: "12000",
    appearanceFees: "68000",
    merchandiseGross: "24000",
    merchandiseCost: "8000",
    totalCost: "164000",
    netResult: "112000",
    incrementalCash: "180000",
  },
};
// These are separate views of the same card. The lab does not read or grant purchases.
export const profiles = [
  ["Arena Pulse", "REGULAR", null],
  ["Midnight Frequency", "REGULAR", "MIDNIGHT_FREQUENCY"],
  ["The Grand Stage", "REGULAR", "THE_GRAND_STAGE"],
  ["Prizefight", "REGULAR", "PRIZEFIGHT"],
  ["Premium Live", "PREMIUM", null],
  ["Vegas Lights", "PREMIUM", "VEGAS_LIGHTS"],
  ["Custom poster", "PREMIUM", "VEGAS_LIGHTS", true],
].map(([label, bookingClass, style, custom], index) => {
  const ppv = bookingClass === "PREMIUM";
  return {
    label,
    show: {
      ...base,
      showId: base.showId + "-" + index,
      bookingClass,
      broadcastPackage: ppv ? null : style,
      eventPosterStyle: ppv ? style : null,
      ...(custom
        ? {
            customPoster: {
              id: "approved-local-art",
              fit: "fit",
              promotionId: "ppw",
            },
          }
        : {}),
      economics: ppv
        ? {
            ...base.economics,
            ppvRevenue: "291600",
            netResult: "403600",
            incrementalCash: "471600",
          }
        : {
            ...base.economics,
            programmeDelivery: {
              status: "FULFILLED",
              format: "TV",
              slotMinutes: 120,
              deliveredMinutes: 88,
              targetMinutes: 89,
              satisfaction: 94,
              audienceLossPercent: 0,
              demandLoss: 0,
              bookedMinutes: 84,
              elapsedMinutes: 88,
              matchMinutes: 72,
              angleMinutes: 12,
              afterBellMinutes: 0,
            },
          },
      ...(ppv
        ? { pressProgress: { answered: 0, dismissed: false } }
        : {
            headToHead: {
              own: {
                promotionName: "PPW",
                showName: "Ignition",
                crowd: 87,
                rating: 1.8,
                entries: entries.map((entry) => entry.crowdResponse),
              },
              rival: {
                promotionName: "Atlas Wrestling",
                showName: "Atlas Live",
                crowd: 81,
                rating: 1.65,
                entries: [75, 74, 86, 79, 80, 82, 91],
              },
              line: [
                { own: 68, rival: 75 },
                { own: 72.5, rival: 74.5 },
                { own: 76.7, rival: 78.3 },
                { own: 78.3, rival: 78.5 },
                { own: 80.2, rival: 78.8 },
                { own: 82, rival: 79.3 },
                { own: 84.1, rival: 81 },
              ],
              winner: "OWN",
              measure: "TV",
              margin: 0.15,
              swings: 1,
              verdict:
                "PPW won the night by 0.15 in the ratings. The lead changed hands once.",
            },
          }),
      audience: ppv
        ? {
            format: "PPV",
            ppvBuys: 32400,
            householdRating: null,
            estimatedViewers: null,
          }
        : {
            format: "TV",
            householdRating: 1.8,
            estimatedViewers: 412000,
            ppvBuys: null,
          },
    },
  };
});
