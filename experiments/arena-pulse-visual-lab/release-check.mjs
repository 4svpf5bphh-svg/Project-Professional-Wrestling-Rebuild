// Use only pure functions read from the pinned release. No app or database boot.
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { build } from "esbuild";
import assert from "node:assert/strict";
import { profiles } from "./preview/public/receipt.js";
const ref = "6530b8d6e9bb235aa12f4e8efc79cd4fb4fd6fec";
const root = ".build/contracts/";
mkdirSync(root, { recursive: true });
const evidence = ".build/v3";
mkdirSync(evidence, { recursive: true });
const modules = [
  "completed-show-receipt",
  "audience-reaction",
  "arena-style",
  "angle-scene",
  "broadcast-intros",
  "bookers-challenge",
  "ratings-challenge",
];
for (const mod of modules)
  writeFileSync(
    root + mod + ".ts",
    execFileSync("git", ["show", ref + ":src/domain/" + mod + ".ts"]),
  );
await build({
  stdin: {
    contents: modules.map((m) => 'export * from "./' + m + '.ts"').join("\n"),
    resolveDir: process.cwd() + "/" + root,
  },
  format: "esm",
  bundle: true,
  outfile: root + "release.mjs",
});
const released = await import("./" + root + "release.mjs");
const ids = [];
for (const { show } of profiles) {
  const { year, week, showId, crowdResponse, entries, arenaSnapshot: s } = show;
  const receipt = {
    worldId: "local-only",
    promotionId: "ppw",
    resolutionId: "local-" + showId,
    year,
    week,
    showId,
    crowdResponse,
    matches: [],
    segments: [],
  };
  for (const e of entries) {
    const { position, crowdResponse, slotId, outcome } = e;
    if (e.type === "MATCH") {
      const c = e.matchContext;
      const side = c.sides.findIndex(
        (names) => names.join("|") === c.winnerNames.join("|"),
      );
      assert(side >= 0);
      receipt.matches.push({
        matchId: slotId,
        position,
        crowdResponse,
        actualFinish: outcome,
        actualWinnerSide: String.fromCharCode(65 + side),
      });
    } else {
      assert(released.isAngleScene(e.segmentContext.scene, e.segmentKind));
      receipt.segments.push({
        slotId,
        position,
        crowdResponse,
        outcome,
        kind: e.segmentKind,
        ratingStars: e.segmentRatingStars,
      });
    }
  }
  assert.deepEqual(released.validateCompletedShowReceipt(receipt), receipt);
  assert.equal(released.arenaVenue(s.venueId, s.capacity), 1);
  assert.deepEqual(released.readArenaStyle(s.style), s.style);
  ids.push(
    show.bookingClass === "PREMIUM"
      ? released.premiumIntro(show.eventPosterStyle)
      : released.televisionIntro(show.broadcastPackage),
  );
  if (show === profiles[0].show)
    writeFileSync(
      evidence + "/sample-receipt.json",
      JSON.stringify(receipt, null, 2) + "\n",
    );
}
assert.deepEqual(ids, [
  "arena-pulse",
  "midnight-frequency",
  "the-grand-stage",
  "prizefight",
  "premium-live",
  "vegas-lights",
  "vegas-lights",
]);
assert.equal(released.bookersChallenge(1, 12).id, "TALK_IS_MONEY");
assert.match(
  released.ratingsChallengePreview(
    "Atlas Wrestling",
    "Crown Wrestling",
    "TV",
    12,
  ),
  /Y1 W15 through Y1 W18/,
);
console.log(
  "PASS released receipt validator, arena, angles, intros and challenge rules",
);
