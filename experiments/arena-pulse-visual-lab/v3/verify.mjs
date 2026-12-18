// Exercise only the extracted release, including the archives and offline alternative.
import { chromium, webkit } from "playwright";
import { execFileSync } from "node:child_process";
import { readFile, writeFile, mkdir, mkdtemp, access } from "node:fs/promises";
import { resolve, extname } from "node:path";
import { createServer } from "node:http";
import { strict as assert } from "node:assert";
import { createHash } from "node:crypto";
import { gzipSync } from "node:zlib";
const zip = "preview/arena-pulse-v3.zip",
  out = "v3-evidence/",
  memo = {},
  errors = [];
await mkdir(out, { recursive: true });
const dir = await mkdtemp("dist/release-");
execFileSync("python3", ["-m", "zipfile", "-e", zip, dir]);
const server = createServer(async (req, res) => {
  const f = resolve(dir, req.url === "/" ? "index.html" : req.url.slice(1));
  if (!f.startsWith(resolve(dir) + "/")) return res.writeHead(403).end();
  try {
    const bytes = await readFile(f);
    res.writeHead(200, {
      "Content-Type": {
        ".html": "text/html; charset=utf-8",
        ".js": "text/javascript",
        ".webp": "image/webp",
        ".jpg": "image/jpeg",
        ".svg": "image/svg+xml",
      }[extname(f)],
      "Cache-Control": "public,max-age=3600",
    });
    res.end(bytes);
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const host = "http://127.0.0.1:" + server.address().port + "/";
const browser = await chromium.launch({
  executablePath: process.env.LAB_CHROMIUM || "/usr/bin/chromium",
  args: ["--enable-unsafe-swiftshader", "--enable-precise-memory-info"],
});
function monitor(p) {
  p.setDefaultTimeout(6500);
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("request", (r) => {
    if (
      !["file:", "data:", host].some((u) => r.url().startsWith(u)) ||
      r.url().includes("/api/")
    )
      errors.push(r.url().slice(0, 120));
  });
  p.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.url());
  });
}
async function check(p) {
  await p.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].map((i) => i.decode()));
  });
  assert(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    "overflow " + (await p.title()),
  );
  assert(
    await p.evaluate(() =>
      [
        ...document.querySelectorAll("img.portrait,.ppw-result-photo img"),
      ].every(
        (i) =>
          getComputedStyle(i).objectFit === "contain" &&
          getComputedStyle(i).maskImage === "none" &&
          i.naturalWidth > 0,
      ),
    ),
  );
}
const act = (p, key) =>
  p
    .locator('[data-act="' + key + '"]:visible')
    .first()
    .click();
const choose = (p, k, i) => p.selectOption('[data-key="' + k + '"]', String(i));
const ready = (p) =>
  p.waitForFunction(() =>
    document.querySelector("#stats")?.innerText.includes("calls"),
  );
const cap = async (p, name, all = false) => {
  await check(p);
  if (p.viewportSize().width === 390 || name.includes("desktop")) {
    if (all)
      await p
        .locator("#game")
        .screenshot({
          path: out + name + ".jpg",
          quality: 89,
          style: ".ppw-bottom-navigation{visibility:hidden}",
        });
    else await p.screenshot({ path: out + name + ".jpg", quality: 89 });
  }
};
async function play(p) {
  const click = (k) => act(p, k);
  await click("go:home");
  await click("version:0");
  await cap(p, "home-current");
  await click("version:1");
  await cap(p, "home-v3");
  await click("go:watch");
  await click("skip");
  const text = [],
    facts = [];
  for (let i = 0; i < 7; i++) {
    await cap(p, "show-" + i);
    if (i === 3 && [320, 430].includes(p.viewportSize().width))
      await p.screenshot({
        path: out + "tag-" + p.viewportSize().width + ".jpg",
      });
    if (i === 1) {
      await click("prev");
      await click("next");
      await p.reload();
      await ready(p);
      await click("go:home");
      await click("go:watch");
      assert.match(await p.innerText(".title"), /2 \/ 7/);
    }
    if ([1, 3, 5, 6].includes(i)) {
      assert.equal(await p.locator(".copy").count(), 0);
      await click("reveal");
    }
    text.push(await p.innerText(".copy"));
    facts.push(await p.innerText(".verdict"));
    if (i === 6) {
      assert(text[i].length > 380);
      await cap(p, "written-report");
      await p.locator(".moment").scrollIntoViewIfNeeded();
      await cap(p, "title-change");
    }
    await click("next");
  }
  await cap(p, "after-the-bell");
  assert.deepEqual(
    await p.locator(".ppw-ringside-slot").allTextContents(),
    text,
  );
  assert.deepEqual(await p.locator(".verdict").allInnerTexts(), facts);
  await click("version:0");
  assert.deepEqual(
    await p.locator(".ppw-ringside-slot").allTextContents(),
    text,
  );
  assert.deepEqual(await p.locator(".verdict").allInnerTexts(), facts);
  await p
    .locator(".ppw-result-entry")
    .last()
    .evaluate((e) => e.scrollIntoView());
  await cap(p, "standard-main");
  await click("version:1");
  await click("replay");
  await click("go:results");
  await click("go:records");
  await check(p);
  await click("moment:0");
  for (let i = 0; i < 6; i++) {
    await choose(p, "spot", i);
    await cap(p, "archive-" + i, true);
  }
  await click("version:0");
  await choose(p, "spot", 0);
  await cap(p, "titles-current");
  await click("version:1");
  await click("go:world");
  for (let i = 0; i < 4; i++) {
    await choose(p, "story", i);
    await cap(p, "news-" + i, true);
  }
  for (let i = 1; i < 6; i++) {
    await click("desk:" + i);
    await cap(p, "desk-" + i, true);
  }
  await click("desk:3");
  await click("version:0");
  await cap(p, "rivalry-current");
  await click("go:roster");
  await check(p);
  await click("go:more");
  await click("close");
  await click("go:book");
  await click("slot:6");
  await check(p);
}
async function measure(p) {
  const start = performance.now();
  await p.goto(host);
  await ready(p);
  await p.locator("canvas").screenshot();
  return p.evaluate((ms) => {
    const nav = performance.getEntriesByType("navigation")[0];
    const resources = performance.getEntriesByType("resource");
    return {
      ms: Math.round(ms),
      htmlBytes: nav.transferSize,
      arenaBytes: resources
        .filter((e) => !e.name.endsWith("ppw-badge.svg"))
        .reduce((s, e) => s + e.transferSize, 0),
      totalBytes: resources.reduce(
        (s, e) => s + e.transferSize,
        nav.transferSize,
      ),
      heapMiB: +(performance.memory.usedJSHeapSize / 1048576).toFixed(1),
    };
  }, performance.now() - start);
}
async function compare(p, width) {
  const data = (memo[width] = {
    cold: await measure(p),
    warm: await measure(p),
  });
  const click = (k) => act(p, k);
  for (const i of [0, 1, 2]) {
    await click("mode:" + i);
    if (i !== 2) await ready(p);
    await cap(p, (width === 390 ? "" : "desktop-") + ["v2", "v3", "plates"][i]);
    const stats = await p.innerText("#stats");
    await click("test");
    await p.waitForFunction(
      (i) => !document.querySelectorAll("#bench b")[i].innerText.includes("—"),
      i,
      { timeout: 15000 },
    );
    data[i] = { stats, fps: await p.locator("#bench b").nth(i).innerText() };
  }
  console.log(width, data);
}
try {
  memo.browser = browser.version();
  for (const width of [390, 1440, 320, 430]) {
    const p = await browser.newPage({
      viewport: { width, height: width === 1440 ? 1000 : 844 },
    });
    monitor(p);
    if ([390, 1440].includes(width)) await compare(p, width);
    else {
      await p.goto(host);
      await ready(p);
      await check(p);
    }
    if (width === 390) {
      await act(p, "mode:1");
      for (const t of [0, 1, 3, 2]) {
        await choose(p, "tier", t);
        await ready(p);
        await cap(p, "venue-" + t);
        for (const c of [1, 2, 3, 4, 5, 0]) {
          await choose(p, "cam", c);
          await ready(p);
          await check(p);
          if (t === 3) await cap(p, "stadium-" + c);
          await p.locator("#travel").press("End");
          await p.locator("#travel").press("Home");
        }
      }
      for (const b of [1, 0])
        for (const ppv of [0, 1]) {
          await choose(p, "brand", b);
          await choose(p, "ppv", ppv);
          await ready(p);
          await cap(p, "identity-" + b + ppv);
        }
      await act(p, "expand");
      await check(p);
      await act(p, "expand");
      await act(p, "opening");
      await ready(p);
      await p.waitForFunction(
        () => document.querySelector("#angle").textContent === "Entrance",
      );
      await p.waitForFunction(
        () =>
          document
            .querySelector("[data-act=opening]")
            .textContent.includes("Opening"),
        null,
        { timeout: 10000 },
      );
      await ready(p);
      await p.evaluate(() =>
        document
          .querySelector("canvas")
          .getContext("webgl2")
          .getExtension("WEBGL_lose_context")
          .loseContext(),
      );
      await p.waitForFunction(() =>
        document.querySelector("#stats").textContent.includes("unavailable"),
      );
      await cap(p, "lost");
      await act(p, "mode:2");
      for (let i = 0; i < 6; i++) {
        await choose(p, "cam", i);
        await check(p);
      }
      await act(p, "mode:1");
      const cdp = await p.context().newCDPSession(p);
      async function heap() {
        await cdp.send("HeapProfiler.collectGarbage");
        return Math.round(
          (await cdp.send("Runtime.getHeapUsage")).usedSize / 1024,
        );
      }
      await ready(p);
      memo.activeKiB = await heap();
      memo.disposedKiB = [];
      for (let i = 0; i < 8; i++) {
        await ready(p);
        await p.evaluate(
          () =>
            (window.oldGL = document
              .querySelector("canvas")
              .getContext("webgl2")),
        );
        await act(p, "go:home");
        assert(
          await p.evaluate(
            () => !document.querySelector("canvas") && oldGL.isContextLost(),
          ),
        );
        memo.disposedKiB.push(await heap());
        await act(p, "go:arena");
      }
      await ready(p);
      await act(p, "go:watch");
      await p.waitForSelector(".bill", { timeout: 14000 });
      await act(p, "next");
      await act(p, "reveal");
      await act(p, "version:0");
      await act(p, "version:1");
      await p.waitForSelector(".copy");
      await p.evaluate(() => localStorage.clear());
      await p.reload();
      await ready(p);
    }
    await play(p);
    console.log("PASS", width, errors.slice(0, 2));
    await p.close();
  }
  const p = await browser.newPage({ reducedMotion: "reduce" });
  monitor(p);
  await p.goto(host);
  await check(p);
  assert(
    !(await p.evaluate(() =>
      performance
        .getEntriesByType("resource")
        .some((r) => r.name.endsWith("engine.js")),
    )),
  );
  assert(await p.isDisabled("[data-act=test]"));
  await act(p, "go:watch");
  await p.waitForSelector(".bill");
  for (const f of ["v1/index.html", "v2/index.html#arena"]) {
    await p.goto(host + f);
    await p.waitForTimeout(450);
    assert((await p.innerText("body")).includes("PPW"));
  }
  await p.close();
  const fallback = await browser.newPage();
  monitor(fallback);
  await fallback.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await fallback.goto(host);
  await fallback.waitForFunction(() =>
    document.querySelector("#stats").textContent.includes("unavailable"),
  );
  await check(fallback);
  await fallback.close();
  const off = await browser.newPage();
  monitor(off);
  await off.context().setOffline(true);
  await off.setContent(await readFile("preview/arena-pulse-v3.html", "utf8"));
  await ready(off);
  await act(off, "go:book");
  await act(off, "slot:6");
  await act(off, "reveal");
  await check(off);
  await off.close();
  for (const f of [
    zip,
    "preview/arena-pulse-v3.html",
    dir + "/index.html",
    dir + "/engine.js",
  ]) {
    const bytes = await readFile(f);
    memo[f.split("/").pop()] = {
      bytes: bytes.length,
      gzip: gzipSync(bytes).length,
      sha256: createHash("sha256").update(bytes).digest("hex"),
    };
  }
  try {
    await access(webkit.executablePath());
    memo.webkit = "available";
  } catch {
    memo.webkit = "not installed";
  }
  assert.deepEqual(errors, []);
  await writeFile(
    out + "measurements.json",
    JSON.stringify(memo, null, 2) + "\n",
  );
  console.log(
    "PASS archive, offline, fallback, reduced motion, renderer disposal, parity and request checks",
  );
} finally {
  await browser.close();
  server.close();
}
