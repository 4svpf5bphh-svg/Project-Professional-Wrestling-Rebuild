import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { profiles } from "./preview/public/receipt.js";
const path = "preview/public/media/lab/";
const people = new Map(
  JSON.parse(readFileSync(path + "roster.json")).map(([name, file, id]) => [
    id,
    { name, file },
  ]),
);
const { entries, matchCount, angleCount } = profiles[0].show;
assert.deepEqual(
  entries.map((e) => e.position),
  [1, 2, 3, 4, 5, 6, 7],
);
assert.equal(new Set(entries.map((e) => e.slotId)).size, entries.length);
assert.equal(entries.filter((e) => e.type === "MATCH").length, matchCount);
assert.equal(entries.length - matchCount, angleCount);
assert.equal(
  entries.filter((e) => e.fallout?.title?.changed === true).length,
  1,
);
for (const { show } of profiles) {
  assert.deepEqual(entries, show.entries);
  assert(!show.customPoster || show.bookingClass === "PREMIUM");
  assert(!show.broadcastPackage || show.bookingClass === "REGULAR");
}
for (const e of entries) {
  const names = (ids) =>
    ids.map((id) => {
      const p = people.get(id);
      assert(p && existsSync(path + p.file));
      return p.name;
    });
  assert(
    e.summary.length > 180 && e.crowdResponse <= 100 && e.crowdResponse >= 0,
  );
  if (e.type === "MATCH") {
    const ctx = e.matchContext;
    assert.deepEqual(names(e.actorIds), ctx.sides.flat());
    assert.deepEqual(
      ctx.sideParticipants.flat().map((p) => p.personId),
      e.actorIds,
    );
    assert.deepEqual(
      ctx.sideParticipants.flat().map((p) => p.name),
      ctx.sides.flat(),
    );
    assert(
      ctx.sides.some((side) => side.join("|") === ctx.winnerNames.join("|")),
    );
    if (e.fallout.title?.changed)
      assert(
        ctx.championshipContested &&
          ctx.winnerNames.includes(e.fallout.title.winnerName),
      );
    assert(e.fallout.ratingStars <= 5);
  } else {
    assert.deepEqual(names(e.actorIds), e.segmentContext.actorNames);
    assert.deepEqual(names(e.targetIds), e.segmentContext.targetNames);
    assert(e.segmentRatingStars <= 5);
  }
}
console.log(
  "PASS fixture order, portrait IDs, sides, titles and seven presentation profiles",
);
