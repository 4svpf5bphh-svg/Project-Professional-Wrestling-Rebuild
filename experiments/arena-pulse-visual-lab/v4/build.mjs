import { build, transform } from "esbuild";
import {
  readFile,
  writeFile,
  mkdir,
  cp,
  copyFile,
  access,
} from "node:fs/promises";
import { resolve } from "node:path";
import { execFileSync } from "node:child_process";
const read = (p) => readFile(p, "utf8");
const dest = "dist/v4";
await mkdir(dest, { recursive: true });
// Keep the actual earlier releases, with their original relative paths.
try {
  await access(dest + "/v3/index.html");
} catch {
  execFileSync("python3", [
    "-m",
    "zipfile",
    "-e",
    "preview/arena-pulse-v3.zip",
    dest + "/v3",
  ]);
}
await cp("v4/art", dest + "/art", {
  recursive: true,
  filter: (p) => !p.endsWith("terrace.webp"),
});
for (let a = 0; a < 3; a++)
  await copyFile(
    "v4-evidence/hero-0-" + a + ".webp",
    dest + "/art/archive" + a + ".webp",
  );
await cp("fonts", dest + "/fonts", { recursive: true });
await copyFile("v4/index.html", dest + "/index.html");
await copyFile("v4/CREDITS.md", dest + "/credits.txt");
const ui = "../../src/ui/",
  web = "../../apps/web/";
const results = await read(ui + "show-results.ts"),
  host = await read(web + "src/main.ts");
function slice(src, a, b) {
  const start = src.indexOf(a),
    end = src.indexOf(b, start);
  if (start < 0 || end < 0) throw Error("Review upstream PPW component " + a);
  return src.slice(start, end);
}
// Preserve the actual summary, lineup, temperatures, ratings, narrative and fallout.
// No editorial, cinematics, optional unpopulated programme fields or API ports.
const component = `
import {segmentTemperature} from '../domain/segment-temperature.js'
${slice(results, "import {isNoWinnerMatchFinish", "function control(")}
${slice(results, "function entryIcon", " if(entry.segmentContext?.stakes")}
${slice(results, " if(review.bulletins.length)", ' if(entry.type==="MATCH"&&entry.fallout?.ratingStars===5)')}
 append(details,body);return details;
}
${slice(host, "function departmentIcon", "function accountGlyph")}
function createWrestlerPortrait(name){return window.fixturePortrait(name)}
export {departmentIcon,renderCertifiedEntry,finishLabel}`;
const plugin = {
  name: "isolated-results",
  setup(b) {
    b.onResolve({ filter: /^ppw-entry$/ }, () => ({
      path: "results",
      namespace: "fixture",
    }));
    b.onLoad({ filter: /.*/, namespace: "fixture" }, () => ({
      contents: component,
      resolveDir: resolve(ui),
      loader: "ts",
    }));
  },
};
// V3's geometric and lighting implementation is untouched. Only match the camera transform.
const v3 = await read("v3/venue.mjs");
const override = slice(
  v3,
  "    const [origin, target, fov]",
  "    camera.updateProjectionMatrix()",
);
const adapted = v3
  .replace("tier, fill, production) {", "tier, fill, production, shot) {")
  .replace(
    override,
    `
    const vector=([x,y,z])=>new T.Vector3(x,z,-y)
    // Look through the hall wall at the hard camera gantry.
    camera.near=angle===0?6.7:.08
    camera.position.copy(vector(shot.loc))
    camera.lookAt(vector(shot.aim))
    camera.fov=2*Math.atan(Math.tan(shot.fov*Math.PI/360)/camera.aspect)*180/Math.PI
`,
  );
if (!adapted.includes("production, shot)")) throw Error("Check V3 signature");
const camera = {
  name: "v3-camera",
  setup(b) {
    b.onResolve({ filter: /^v3-camera$/ }, () => ({
      path: "venue",
      namespace: "archive",
    }));
    b.onLoad({ filter: /.*/, namespace: "archive" }, () => ({
      contents: adapted,
      resolveDir: resolve("v3"),
    }));
  },
};
for (const name of ["engine", "app"]) {
  await build({
    entryPoints: ["v4/" + name + ".mjs"],
    bundle: true,
    format: "esm",
    outfile: dest + "/" + name + ".js",
    external: ["./engine.js"],
    minify: true,
    plugins: [camera, plugin],
  });
}
const css = await Promise.all(
  ["show-results", "show-planner", "ringside-broadcast"].map((p) =>
    read(ui + p + ".css"),
  ),
);
css.push(
  await read(web + "arena-pulse-broadcast.css"),
  await read("v4/style.css"),
);
await writeFile(
  dest + "/style.css",
  (await transform(css.join("\n"), { loader: "css", minify: true })).code,
);
if (process.argv.includes("--zip"))
  execFileSync("python3", [
    "-c",
    `
from zipfile import ZipFile,ZIP_DEFLATED
from pathlib import Path
root=Path('dist/v4')
with ZipFile("preview/arena-pulse-v4.zip","w",compression=ZIP_DEFLATED,compresslevel=9) as z:
 for p in sorted(root.rglob('*')):
  if p.is_file():z.write(p,p.relative_to(root))
`,
  ]);
