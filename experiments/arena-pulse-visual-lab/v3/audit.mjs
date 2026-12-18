// Additional release checks. A draw counter distinguishes a parked scene from a low frame rate.
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFile, writeFile, mkdtemp, readdir } from "node:fs/promises";
import { createServer } from "node:http";
import { resolve, extname } from "node:path";
import { plate } from "./data.mjs";
const root = await mkdtemp("dist/audit-");
execFileSync("python3", [
  "-m",
  "zipfile",
  "-e",
  "preview/arena-pulse-v3.zip",
  root,
]);
const evidence = { originals: 0, frames: 0 };
for (const folder of ["assets/legends", "branding/promoters"]) {
  for (const name of await readdir(root + "/media/" + folder)) {
    const src = folder + "/" + name;
    assert.deepEqual(
      await readFile("../../apps/web/public/" + src),
      await readFile(root + "/media/" + src),
    );
    evidence.originals++;
  }
}
const server = createServer(async (req, res) => {
  const f = resolve(root, req.url.slice(1) || "index.html");
  if (!f.startsWith(resolve(root) + "/")) return res.writeHead(403).end();
  try {
    const content = await readFile(f);
    res.writeHead(200, {
      "Content-Type": {
        ".html": "text/html; charset=utf-8",
        ".js": "text/javascript",
        ".webp": "image/webp",
        ".jpg": "image/jpeg",
        ".svg": "image/svg+xml",
      }[extname(f)],
    });
    res.end(content);
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const browser = await chromium.launch({
  executablePath: process.env.LAB_CHROMIUM || "/usr/bin/chromium",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await browser.newPage({ viewport: { width: 390, height: 480 } });
  await p.addInitScript(() => {
    window.draws = 0;
    const proto = WebGL2RenderingContext.prototype,
      draw = proto.drawElements;
    proto.drawElements = function (...args) {
      window.draws++;
      return draw.apply(this, args);
    };
  });
  await p.goto("http://127.0.0.1:" + server.address().port + "/");
  await p.waitForFunction(() => window.draws > 0);
  async function parked(key) {
    await p.waitForTimeout(320);
    const before = await p.evaluate(() => draws);
    await p.waitForTimeout(600);
    evidence[key] = (await p.evaluate(() => draws)) - before;
    assert.equal(evidence[key], 0);
  }
  await parked("idleDraws");
  await p.click('[data-act="opening"]');
  await p.evaluate(() => scrollTo(0, 0));
  await p.waitForFunction(() =>
    document.querySelector("#stats").textContent.includes("calls"),
  );
  await p.waitForTimeout(500);
  await p.evaluate(() => scrollTo(0, document.body.scrollHeight));
  await p.waitForFunction(
    () => document.querySelector(".stage").getBoundingClientRect().bottom < 0,
  );
  await parked("offscreenDraws");
  const before = await p.evaluate(() => draws);
  await p.evaluate(() => scrollTo(0, 0));
  await p.waitForFunction((n) => window.draws > n, before);
  evidence.resumed = true;
  await p.click('[data-act="go:book"]');
  await parked("departedDraws");
  for (let t = 0; t < 4; t++)
    for (let b = 0; b < 2; b++)
      for (let production = 0; production < 2; production++)
        for (let c = 0; c < 6; c++) {
          const ok = await p.evaluate(
            async (src) => {
              const i = new Image();
              i.src = src;
              await i.decode();
              return i.naturalWidth === 960 && i.naturalHeight === 660;
            },
            plate(t, b, production, c),
          );
          assert(ok);
          evidence.frames++;
        }
  await writeFile(
    "v3-evidence/audit.json",
    JSON.stringify(evidence, null, 2) + "\n",
  );
  console.log(evidence);
} finally {
  await browser.close();
  server.close();
}
