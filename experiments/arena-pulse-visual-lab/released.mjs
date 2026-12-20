// Run only when updating the released comparison. No calls to the live game.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import { build } from "esbuild";
import { chromium } from "playwright";
const sha = "6530b8d6e9bb235aa12f4e8efc79cd4fb4fd6fec";
const read = (p) => execFileSync("git", ["show", sha + ":" + p]);
for (const file of [
  "arena-layers.mjs",
  "arena-shots.json",
  "broadcast-identity.ts",
])
  fs.writeFileSync(".build/" + file, read("src/ui/" + file));
await build({
  entryPoints: [".build/arena-layers.mjs"],
  bundle: true,
  globalName: "layers",
  outfile: ".build/release.js",
});
const b = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
});
const p = await b.newPage();
let bytes = 0;
await p.route("**/*", async (r) => {
  const path = new URL(r.request().url()).pathname;
  if (path === "/")
    return r.fulfill({
      contentType: "text/html",
      body: '<style>@font-face{font-family:"Barlow Condensed";font-weight:800;font-style:italic;src:url(/arena/v1/barlow-extra-bold-italic.woff2)}</style>',
    });
  const body = read("apps/web/public" + path);
  bytes += body.length;
  console.log(path, body.length);
  return r.fulfill({ body });
});
await p.goto("http://localhost/");
await p.addScriptTag({ path: ".build/release.js" });
for (const a of [2, 0]) {
  const src = await p.evaluate(
    async (a) =>
      (
        await layers.paint({
          venue: 1,
          a,
          p: 2,
          f: 100,
          name: "PPW",
          event: "Ignition",
          stage: 1,
          lights: 0,
          color: 1,
          ropes: 1,
          mat: 1,
          eventApron: true,
        })
      ).toDataURL("image/webp", 0.95),
    a,
  );
  fs.writeFileSync(
    "preview/public/media/lab/released" + a + ".webp",
    Buffer.from(src.split(",")[1], "base64"),
  );
  console.log("cumulative", bytes);
}
fs.writeFileSync(
  "preview/public/media/lab/arena-credits.txt",
  read("apps/web/public/arena/v1/credits.txt"),
);
await b.close();
fs.writeFileSync(
  "preview/public/media/lab/stands.webp",
  read("apps/web/public/arena/v1/b10-100.webp"),
);
