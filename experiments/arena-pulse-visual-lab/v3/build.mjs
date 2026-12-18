// Run from the lab root after bake.mjs. Use PPW's presentation functions without mounting its host.
import { build, transform } from "esbuild";
import {
  readFile,
  writeFile,
  mkdir,
  copyFile,
  readdir,
} from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { execFileSync } from "node:child_process";
import { logo, art } from "./data.mjs";
const read = (p) => readFile(p, "utf8");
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
const bundle = async (entry, format = "iife") =>
  (
    await build({
      entryPoints: [entry],
      write: false,
      bundle: true,
      minify: true,
      format,
      plugins: [plugin],
    })
  ).outputFiles[0].text;
const engine = await bundle("v3/engine.mjs", "esm");
const code = await bundle("v3/app.mjs");
const styles = await Promise.all(
  [
    web + "bottom-navigation",
    web + "arena-pulse-shell",
    ui + "show-results",
    ui + "ringside-broadcast",
    web + "arena-pulse-broadcast",
    ui + "industry-world-hub",
    ui + "history-v22",
    ui + "championship-desk",
    web + "arena-pulse-world",
    "v3/style",
  ].map((f) => read(f + ".css")),
);
let css = (await transform(styles.join("\n"), { loader: "css", minify: true }))
  .code;
if (/url\(\s*["']?\//.test(css)) throw Error("unresolved game image");
for (const [name, weight, style] of [
  ["bold", 700, "normal"],
  ["extra-bold-italic", 800, "italic"],
]) {
  css +=
    "@font-face{font-family:Barlow Condensed;src:url(data:font/woff2;base64," +
    (await readFile("fonts/barlow-" + name + ".woff2", "base64")) +
    ");font-weight:" +
    weight +
    ";font-style:" +
    style +
    "}";
}
const files = [
  logo(0),
  logo(1),
  art(0),
  art(1),
  "branding/ppw-badge.svg",
  ...["jack-mercer", "victoria-sterling"].map(
    (id) => "branding/promoters/" + id + "-portrait.webp",
  ),
  ...[
    "home-arena",
    "belts/world",
    "belts/women",
    "weekly-angle",
    "backstage",
    "crowd",
    "championship",
    "wire",
    "hot",
    "dirt",
    "legacy/tournaments",
    ...[
      "ratings-war",
      "signing",
      "press-room",
      "industry-news",
      "title-news",
    ].map((n) => "legacy/news-" + n),
  ].map((n) => "branding/arena-pulse/" + n + ".webp"),
];
const roster = (
  await build({
    entryPoints: ["v3/show.mjs"],
    bundle: true,
    write: false,
    format: "esm",
  })
).outputFiles[0].text;
const { people, portrait } = await import(
  "data:text/javascript;base64," + Buffer.from(roster).toString("base64")
);
files.push(...Object.keys(people).map(portrait));
const packed = {};
for (const f of files) {
  const dest = "dist/media/" + f;
  await mkdir(dirname(dest), { recursive: true });
  await copyFile(web + "public/" + f, dest);
}
const frames = await readdir("dist/frames");
if (frames.length !== 96) throw Error("Bake all views first");
for (const f of [
  ...files.map((x) => "media/" + x),
  ...frames.map((x) => "frames/" + x),
  "engine.js",
]) {
  if (f === "engine.js") await writeFile("dist/" + f, engine);
  const type = {
    js: "text/javascript",
    svg: "image/svg+xml",
    jpg: "image/jpeg",
    webp: "image/webp",
  }[f.split(".").pop()];
  packed[f] =
    "data:" + type + ";base64," + (await readFile("dist/" + f, "base64"));
}
const licenses =
  (await read("fonts/OFL.txt")) +
  "\n" +
  (await read("node_modules/three/LICENSE"));
await writeFile("dist/licenses.txt", licenses);
function page(data) {
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><link rel="icon" href="data:,"><title>PPW · Arena Pulse V3</title><style>${css}</style><body><div id="account"></div><main id="game"></main><dialog></dialog><script>window.labFiles=${JSON.stringify(data)};\n${code.replaceAll("</script", "<\\/script")}</script><!--${licenses.replaceAll("--", "- -")}--></body></html>`;
}
await writeFile("dist/index.html", page({}));
await writeFile("preview/arena-pulse-v3.html", page(packed));
for (const [version, file] of [
  ["v1", "static"],
  ["v2", "v2"],
])
  execFileSync("python3", [
    "-m",
    "zipfile",
    "-e",
    "preview/arena-pulse-" + file + ".zip",
    "dist/" + version,
  ]);
execFileSync(
  "python3",
  [
    "-m",
    "zipfile",
    "-c",
    "../preview/arena-pulse-v3.zip",
    "index.html",
    "engine.js",
    "licenses.txt",
    "media",
    "frames",
    "v1",
    "v2",
  ],
  { cwd: "dist" },
);
