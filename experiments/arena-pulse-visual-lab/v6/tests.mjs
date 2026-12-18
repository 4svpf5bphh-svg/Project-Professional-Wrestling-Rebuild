import assert from "node:assert/strict";
import { build } from "../v4/node_modules/esbuild/lib/main.js";
import { readFileSync } from "node:fs";
import "../v5/tests.mjs";
async function bundled(path) {
  const bundle = await build({
    entryPoints: [path],
    platform: "node",
    format: "esm",
    bundle: true,
    write: false,
  });
  return import(
    "data:text/javascript;base64," +
      Buffer.from(bundle.outputFiles[0].contents).toString("base64")
  );
}
const { reaction, titleWin } = await bundled("v6/moments.mjs");
const { show } = await bundled("v3/show.mjs");
for (const bad of [-1, 100.1, null, undefined, NaN, "0"])
  assert.equal(reaction(bad), null);
for (const [i, start] of [0, 20, 35, 50, 70, 85, 97].entries()) {
  assert.equal(reaction(start).level, i);
  if (start) assert.equal(reaction(start - 0.1).level, i - 1);
}
assert.equal(reaction(100).phrase, "MEGA POP!");
assert.equal(reaction(15, "HEEL_HEAT").phrase, "HEEL HEAT");
assert.equal(reaction(80, "HEEL_HEAT").phrase, "LOUD BOOS!");
assert.equal(reaction(97, "HEEL_HEAT").phrase, "NUCLEAR HEAT!");
const ppv = JSON.parse(readFileSync("dist/v6/v5/show.json"));
const tv = JSON.parse(readFileSync("dist/v6/weekly.json"));
assert.deepEqual(
  ppv.entries.filter(titleWin).map((e) => e.position),
  [6],
);
assert.deepEqual(
  tv.entries.filter(titleWin).map((e) => e.position),
  [4],
);
for (const e of [...ppv.entries, ...tv.entries])
  assert.ok(reaction(e.crowdResponse));
const same = structuredClone(tv.entries[2]);
same.fallout.title.changed = true;
assert.equal(titleWin(same), null);
assert.equal(titleWin({ ...tv.entries[4], type: "SEGMENT" }), null);
assert.deepEqual(
  ppv.entries.map((e) => e.summary),
  show.entries.map((e) => e.summary),
);
console.log("Reaction, title and historical text checks passed");
