// Run in the lab. The PPW application and archived packages are read-only inputs.
import { build, transform } from "../v4/node_modules/esbuild/lib/main.js";
import { readFile, writeFile, cp, mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { execFileSync } from "node:child_process";
const root = "dist/v6",
  ui = "../../src/ui/",
  web = "../../apps/web/",
  read = (p) => readFile(p, "utf8");
await mkdir(root, { recursive: true });
execFileSync("python3", [
  "-m",
  "zipfile",
  "-e",
  "preview/arena-pulse-v5.zip",
  root + "/v5",
]);
await cp(web + "public/branding/arena-pulse/belts", root + "/belts", {
  recursive: true,
});
await cp(web + "public/assets/mpr2-ppv", root + "/assets/mpr2-ppv", {
  recursive: true,
});
await cp(
  web + "public/branding/arena-pulse/home-championship.webp",
  root + "/poster-example.webp",
);
await cp("v6/index.html", root + "/index.html");
await writeFile(
  root + "/credits.txt",
  "Arena Pulse V6 • PPW. Unchanged PPW category belts and television artwork retain project rights. V2 motion adapted for intact PPW cards. Archive paths below are relative to v5/.\n" +
    (await read(root + "/v5/credits.txt")),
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
          'if(!src.startsWith("/assets/legends/"))throw Error("Unexpected photo");img.src="v5/v4/v3/media"+src;',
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
await build({
  entryPoints: ["v6/fixtures.mjs"],
  bundle: true,
  platform: "node",
  format: "esm",
  outfile: "dist/sample.mjs",
});
execFileSync("node", ["dist/sample.mjs"]);
await build({
  entryPoints: ["v6/app.mjs"],
  plugins: [plugin],
  loader: { ".css": "empty" },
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
  cut(
    await read(ui + "business-desk.css"),
    ".ppw-house-blend{",
    ".ppw-house-style-controls{",
  ),
  await read(ui + "animated-event-poster.css"),
  await read(ui + "event-poster-presentation.css"),
  await read(ui + "results-presentation.css"),
  await read(ui + "broadcast-packages.css"),
  (await read(ui + "broadcast-opening.css")).replaceAll(
    'url("/assets/',
    'url("v5/v4/v3/media/assets/',
  ),
  (await read("v5/style.css")).replaceAll("url(v4/", "url(v5/v4/"),
  (await read("direction.css"))
    .split("\n")
    .filter((x) =>
      /^@keyframes (glint|crosslight|showpiece|iris|wall-in|spot-reveal|pass)\{/.test(
        x,
      ),
    )
    .join("\n"),
  await read("v6/style.css"),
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
root=Path("dist/v6")
with ZipFile("preview/arena-pulse-v6.zip","w",compression=ZIP_DEFLATED,compresslevel=9) as z:
 for p in sorted(root.rglob("*")):
  if p.is_file():z.write(p,p.relative_to(root))
`,
  ]);
