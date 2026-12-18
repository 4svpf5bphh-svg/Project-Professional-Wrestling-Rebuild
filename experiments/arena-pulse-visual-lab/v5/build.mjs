// Run in the lab. The PPW application and archived packages are read-only inputs.
import { build, transform } from "../v4/node_modules/esbuild/lib/main.js";
import { readFile, writeFile, cp, mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
const root = "dist/v5",
  ui = "../../src/ui/",
  web = "../../apps/web/",
  read = (p) => readFile(p, "utf8");
await mkdir(root, { recursive: true });
execFileSync("python3", [
  "-m",
  "zipfile",
  "-e",
  "preview/arena-pulse-v4.zip",
  root + "/v4",
]);
await cp("v5/art", root + "/art", { recursive: true });
await cp("v5/index.html", root + "/index.html");
await writeFile(
  root + "/credits.txt",
  (await read("v5/CREDITS.md")) + "\n" + (await read("v4/CREDITS.md")),
);
const results = await read(ui + "show-results.ts"),
  planner = await read(ui + "show-planner.ts"),
  owner = await read("../../src/db/owner-identities.ts");
function cut(source, start, end) {
  const a = source.indexOf(start),
    b = source.indexOf(end, a);
  if (a < 0 || b < 0) throw Error("Upstream component changed: " + start);
  return source.slice(a, b);
}
// Cut only the ports, cinematics and branches unused by this fixture.
// Original PPW portrait component, lineup, review and public cards run in the browser.
const component = `
import {segmentTemperature} from "../domain/segment-temperature.js"
import {createWrestlerPortrait} from "./wrestler-portrait.js"
import {PRODUCTION_LEVELS} from "../domain/staff-production.js"
import {formatTvRating} from "../domain/commercial-offers.js"
${cut(owner, "export function normalisePromotionName", "export async function getOwner")}
${cut(results, "import {isNoWinnerMatchFinish", "function control(")}
${cut(results, "function entryIcon", " if(entry.segmentContext?.stakes")}
${cut(results, " if(review.bulletins.length)", ' if(entry.type==="MATCH"&&entry.fallout?.ratingStars===5)')}
 append(details,body);return details;
}
${cut(results, "function resultsMasthead", "function publicBroadcastOpening")}
${cut(results, "function renderPublicEntry", "function renderResultsReport")}
function productionPicker(productionLevel,draw){
 ${cut(planner, 'const production=document.createElement("select")', "   const finance=node(")}
 return production
}
${cut(results, "function control(", "export type ResultsNavigation")}
${cut(results, "function resultsHeader", "function weekNavigation")}
// Narrative-only adapter for an already mounted match graphic.
function certifiedBody(entry,show){
 const review=reviewCompletedEntry(entry,show.showId,false);
 const portraits=entry.type==="MATCH";
 ${cut(results, 'const body=node("div","ppw-result-story")', " if(entry.segmentContext?.stakes")}
 ${cut(results, " if(review.bulletins.length)", ' if(entry.type==="MATCH"&&entry.fallout?.ratingStars===5)')}
 return body
}
export {certifiedBody,resultsHeader,matchPortraits,renderCertifiedEntry,finishLabel,publicSummaryStrip,renderPublicEntry,resultsMasthead,productionPicker,PRODUCTION_LEVELS}
`;
const plugin = {
  name: "ppw",
  setup(b) {
    // Rebase the static source only. No Commons fallback is allowed in the lab.
    b.onLoad({ filter: /wrestler-portrait[.]ts$/ }, async ({ path }) => {
      const src = await read(path);
      if (!src.includes("img.src=src;")) throw Error("Review portrait path");
      return {
        contents: src.replace(
          "img.src=src;",
          'if(!src.startsWith("/assets/legends/"))throw Error("Unexpected photo");img.src="v4/v3/media"+src;',
        ),
        loader: "ts",
      };
    });
    b.onResolve({ filter: /^ppw-ui$/ }, () => ({
      path: "cards",
      namespace: "fixture",
    }));
    b.onLoad({ filter: /.*/, namespace: "fixture" }, () => ({
      contents: component,
      resolveDir: resolve(ui),
      loader: "ts",
    }));
  },
};
// Resolve people by the same World IDs as the PPW inventory. Fail on any different asset.
await build({
  stdin: {
    contents:
      'export {show,people,portrait} from "./v3/show.mjs";export {portraitSource} from "../../src/ui/wrestler-portrait.ts"',
    resolveDir: resolve("."),
  },
  bundle: true,
  platform: "node",
  format: "esm",
  outfile: "dist/source.mjs",
});
const { show, people, portrait, portraitSource } =
  await import("../dist/source.mjs");
const hashes = {};
for (const entry of show.entries) {
  for (const person of entry.matchContext?.sideParticipants.flat() || []) {
    const id =
      {
        "Bobby Roode": "beer-money-inc:0",
        "James Storm": "beer-money-inc:1",
        "D-Von Dudley": "the-dudley-boyz:1",
        "Bubba Ray Dudley": "the-dudley-boyz:0",
      }[person.name] ?? people[person.name].replace(/-0$/, "") + ":0";
    person.personId = "legend:" + id;
    const path = portraitSource(person.name, 140, person.personId);
    if (path !== "/" + portrait(person.name))
      throw Error(person.name + " portrait changed");
    const bytes = await readFile(web + "public" + path);
    if (!bytes.equals(await readFile(root + "/v4/v3/media" + path)))
      throw Error("Portrait mismatch");
    hashes[person.name] = [
      person.personId,
      path,
      createHash("sha256").update(bytes).digest("hex"),
    ];
  }
}
await writeFile(
  "v5-evidence/portraits.json",
  JSON.stringify(hashes, null, 2) + "\n",
);
// Static public payload is an allowlist. Only owner mode fetches the complete fixture.
const {
  year,
  week,
  bookingClass,
  matchCount,
  angleCount,
  crowdResponse,
  audience,
} = show;
const published = {
  year,
  week,
  bookingClass,
  matchCount,
  angleCount,
  crowdResponse,
  audience,
  entries: show.entries.map(
    ({
      slotId,
      position,
      type,
      headline,
      outcome,
      matchContext,
      fallout,
      crowdResponse,
    }) => ({
      slotId,
      position,
      type,
      headline,
      outcome,
      winner: matchContext?.winnerNames.join(" & ") ?? null,
      ratingStars: fallout?.ratingStars ?? null,
      crowdResponse,
    }),
  ),
};
await writeFile(root + "/public.json", JSON.stringify(published));
await writeFile(root + "/show.json", JSON.stringify(show));
await build({
  entryPoints: ["v5/app.mjs"],
  plugins: [plugin],
  bundle: true,
  format: "esm",
  target: "es2022",
  minify: true,
  outfile: root + "/app.js",
});
const css = await Promise.all(
  ["show-results", "show-planner", "ringside-broadcast"].map((name) =>
    read(ui + name + ".css"),
  ),
);
css.push(
  await read(web + "arena-pulse-broadcast.css"),
  cut(
    await read(ui + "business-desk.css"),
    ".ppw-business-kicker{",
    ".ppw-business-grid{",
  ),
  await read("v5/style.css"),
);
await writeFile(
  root + "/style.css",
  (await transform(css.join("\n"), { loader: "css", minify: true })).code,
);
if (process.argv.includes("--zip"))
  execFileSync("python3", [
    "-c",
    `
from pathlib import Path
from zipfile import ZipFile,ZIP_DEFLATED
root=Path("dist/v5")
with ZipFile("preview/arena-pulse-v5.zip","w",compression=ZIP_DEFLATED,compresslevel=9) as z:
 for p in sorted(root.rglob("*")):
  if p.is_file():z.write(p,p.relative_to(root))
`,
  ]);
