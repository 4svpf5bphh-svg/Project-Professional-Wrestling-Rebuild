// Build only. Never bundle scorers or roster data in the browser.
import { LIVE_LEGENDS } from "../../../src/domain/legends-catalogue.ts";
import { evaluateAuthoredSegmentCrowd } from "../../../src/simulation/legacy/segment-crowd.ts";
import { authenticShowSeries } from "../../../src/domain/show-calendar.ts";
import { shortResultColour } from "../../../src/domain/show-result-colour.ts";
import { readFileSync, writeFileSync } from "node:fs";
const read = (path) => JSON.parse(readFileSync(path));
const root = "dist/v6/";
const show = read(root + "v5/show.json"),
  ids = read("v5-evidence/portraits.json");
const people = LIVE_LEGENDS.flatMap((l) =>
  l.roster.map((person, i) => ({
    ...person,
    personId: "legend:" + l.id + ":" + i,
  })),
).filter((x) => !x.managerOnly);
function score(
  kind,
  performers,
  storylineHeat,
  repetitionCount,
  momentum,
  videoPurpose,
) {
  const targets = kind === "CONFRONTATION" ? 1 : 0;
  return evaluateAuthoredSegmentCrowd([
    {
      segment: {
        kind,
        actorIds: [performers[0].personId],
        targetIds: targets ? [performers[1].personId] : [],
        outcome: "HAPPENS",
        position: 0,
        slotId: "example",
        videoPurpose,
      },
      performers: performers.map((p) => ({ ...p, momentum })),
      storylineHeat,
      repetitionCount,
    },
  ])[0];
}
import { originalGenesisFixture } from "../../../tests/fixtures/original-genesis.ts";
const genesis = originalGenesisFixture("offline-calibration").people.map(
  (p) => ({ ...p, personId: p.id, presentation: p.skills.presentation }),
);
const report = {};
for (const [cohort, pool] of Object.entries({ genesis, legends: people })) {
  const values = [];
  for (const person of pool)
    for (const heat of [20, 50, 80])
      for (const momentum of cohort === "genesis"
        ? [person.momentum]
        : [30, 60, 90])
        for (const repetition of [0, 2])
          for (const kind of ["PROMO", "INTERVIEW", "DEBUT"])
            values.push(
              score(kind, [person], heat, repetition, momentum).crowdResponse,
            );
  values.sort((a, b) => a - b);
  const counts = Object.fromEntries(
    [0, 20, 35, 50, 70, 85, 95, 97, 99].map((n) => [
      n,
      values.filter((x) => x >= n).length,
    ]),
  );
  const audit = {
    performers: pool.length,
    total: values.length,
    atLeast: counts,
    percentiles: [0.1, 0.5, 0.9, 0.95, 0.99, 1].map((p) => [
      p,
      values[Math.ceil(values.length * p) - 1],
    ]),
  };
  report[cohort] = audit;
}
writeFileSync(
  "v6-evidence/calibration.json",
  JSON.stringify(report, null, 2) + "\n",
);
// A separate illustrative TV card. Never edit or reorder the original PPV.
const tv = {
  showId: "sample-weekly",
  showName: authenticShowSeries("promotion-010", "Crown Pro", 1, 13).find(
    (x) => x.eventType === "REGULAR",
  ).name,
  year: 2,
  week: 15,
  bookingClass: "REGULAR",
  broadcastPackage: "RENEGADE_TV",
  economics: { attendance: 374 },
  audience: { format: "TV" },
  entries: [],
};
function angle(kind, headline, names, summary, purpose) {
  const roster = names.map((n) => people.find((q) => q.personId === ids[n][0]));
  const result = score(kind, roster, 72, 0, 75, purpose);
  tv.entries.push({
    type: "SEGMENT",
    segmentKind: kind,
    headline,
    summary,
    actorIds: [roster[0].personId],
    targetIds: roster.slice(1).map((p) => p.personId),
    outcome: result.outcome,
    crowdResponse: result.crowdResponse,
    segmentRatingStars: result.ratingStars,
    segmentMinutes: 4,
    segmentContext: {
      actorNames: names.slice(0, 1),
      targetNames: names.slice(1),
      targetPresence: "ON_SCREEN",
      videoPurpose: purpose,
    },
  });
}
function titleMatch(index, title) {
  const e = structuredClone(show.entries[index]);
  e.matchContext.championshipContested = true;
  e.matchContext.isMainEvent = title.division === "TAG";
  e.fallout.title = title;
  tv.entries.push(e);
}
angle(
  "VIDEO_PACKAGE",
  "Return announcement",
  ["Lita"],
  "The film stops on an empty entrance curtain. Lita’s voice cuts in over the last shot. She’ll be back in the ring tonight.",
  "RETURN_HYPE",
);
angle(
  "DEBUT",
  "A new arrival",
  ["Gail Kim"],
  "Gail Kim steps through the curtain for her first appearance. She stops on the ramp and points straight at the ring.",
);
titleMatch(1, {
  name: "Television Championship",
  division: "SINGLES",
  changed: false,
  priorHolderName: "Jerry Lynn",
  winnerName: "Jerry Lynn",
});
angle(
  "CONFRONTATION",
  "The return",
  ["Lita", "Gail Kim"],
  "Lita walks back into the ring. Gail Kim comes down to meet her. Neither gives up the centre of the canvas.",
);
titleMatch(3, {
  name: "World Tag Team Championship",
  division: "TAG",
  changed: true,
  priorHolderName: "Beer Money",
  winnerName: "The Dudley Boyz",
});
tv.entries.forEach((e, i) => {
  e.position = i;
  e.slotId = "weekly-" + i;
  e.summary = shortResultColour(e, tv.showId);
});
writeFileSync(root + "weekly.json", JSON.stringify(tv));
