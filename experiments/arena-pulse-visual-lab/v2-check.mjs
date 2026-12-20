// Headless static-site integration checks. No game process or live endpoint.
import { chromium } from "playwright";
import http from "node:http";
import { readFileSync, existsSync, writeFileSync, mkdirSync } from "node:fs";
import { gzipSync } from "node:zlib";
import assert from "node:assert/strict";
import path from "node:path";
const root = path.resolve("preview/public");
const mime = {
  html: "text/html",
  css: "text/css",
  js: "text/javascript",
  json: "application/json",
  mp4: "video/mp4",
  svg: "image/svg+xml",
  png: "image/png",
  jpg: "image/jpeg",
  woff2: "font/woff2",
  webp: "image/webp",
};
const csp = JSON.parse(readFileSync("preview/vercel.json")).headers[0]
  .headers[0].value;
const server = http.createServer((req, res) => {
  const route = new URL(req.url, "http://localhost").pathname;
  if (route === "/probe") {
    res
      .writeHead(200, { "content-type": "text/html" })
      .end('<!doctype html><link rel="icon" href="data:,">');
    return;
  }
  const file = path.resolve(
    root,
    "." + (route === "/" ? "/index.html" : route),
  );
  if (!file.startsWith(root + "/") || !existsSync(file)) {
    res.writeHead(404).end();
    return;
  }
  const ext = file.split(".").pop();
  let data = readFileSync(file);
  res.setHeader("content-type", mime[ext] || "text/plain");
  res.setHeader("Content-Security-Policy", csp);
  res.setHeader(
    "Cache-Control",
    route.startsWith("/media/") ? "public, max-age=86400" : "no-store",
  );
  if (["css", "js", "html", "json", "svg"].includes(ext)) {
    data = gzipSync(data);
    res.setHeader("content-encoding", "gzip");
  }
  if (req.headers.range && ext === "mp4") {
    const start = Number(req.headers.range.match(/bytes=(\d+)/)[1]);
    res.setHeader(
      "content-range",
      "bytes " + start + "-" + (data.length - 1) + "/" + data.length,
    );
    res.statusCode = 206;
    data = data.subarray(start);
  }
  res.setHeader("content-length", data.length);
  res.end(data);
});
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const url = "http://127.0.0.1:" + server.address().port;
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
  args: ["--enable-unsafe-swiftshader"],
});
const failures = [];
mkdirSync("evidence/v2", { recursive: true });
async function newPage(width, motion = "reduce") {
  const p = await browser.newPage({
    viewport: { width, height: width > 800 ? 768 : 844 },
    hasTouch: width < 800,
    isMobile: width < 800,
    deviceScaleFactor: width === 390 ? 2 : 1,
    reducedMotion: motion,
  });
  p.setDefaultTimeout(18000);
  p.on("pageerror", (e) => console.error(e.message));
  p.on("pageerror", (e) => failures.push(e.message));
  p.on("response", (r) => {
    if (r.status() >= 400) failures.push(r.status() + " " + r.url());
  });
  p.on("console", (m) => {
    if (m.type() === "error") failures.push(m.text().slice(0, 200));
  });
  await p.addInitScript(() => {
    window.sampleFrames = async (one, two) => {
      const start = performance.now();
      let frames = 0,
        last = -1;
      while (performance.now() - start < 1800) {
        const tick = Math.floor((performance.now() - start) / 450);
        if (tick !== last && tick < 4) {
          document.querySelector(tick % 2 ? two : one).click();
          last = tick;
        }
        await new Promise(requestAnimationFrame);
        frames++;
      }
      return Math.round((frames * 10000) / (performance.now() - start)) / 10;
    };
  });
  return p;
}
import { profiles } from "./preview/public/receipt.js";
const { entries } = profiles[0].show;
const shot = async (p, id) => {
  await p.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].map((i) => i.decode()));
  });
  await p.screenshot({
    path: "evidence/v2/" + id + ".jpg",
    type: "jpeg",
    quality: 87,
    animations: "disabled",
    scale: "css",
    fullPage: true,
  });
};
const fit = async (p) => {
  const width = await p.evaluate(
    () => document.documentElement.scrollWidth - innerWidth,
  );
  assert.equal(width, 0, await p.locator("main").innerText());
};
async function run(w) {
  const p = await newPage(w);
  await p.goto(url);
  await p.waitForSelector("#watch");
  await fit(p);
  if (w === 390 || w === 320) await shot(p, "start" + w);
  await p.locator(".toggle").click();
  await p.click("#watch");
  await p.waitForSelector(".arena");
  await p.click("#next");
  for (const e of entries) {
    assert(!(await p.locator(".decision,.celebrate,.rating").count()));
    const text = await p.locator("main").innerText();
    assert(!text.includes(e.headline));
    assert.deepEqual(
      await p
        .locator("figure img")
        .evaluateAll((imgs) =>
          imgs.map((i) => i.getAttribute("src").slice(10, 21)),
        ),
      e.actorIds,
    );
    await fit(p);
    if (w === 390 || (w === 320 && [3, 5].includes(e.position)))
      await shot(p, "bill" + w + "-" + e.position);
    await p.click("#next");
    assert.equal(await p.textContent(".story h2"), e.headline);
    assert.deepEqual(
      await p.locator(".story p").allTextContents(),
      e.summary.split("\n\n"),
    );
    assert.equal(
      await p.locator(".celebrate").count(),
      e.fallout?.title?.changed ? 1 : 0,
    );
    await fit(p);
    if (w === 390 && [1, 3, 7].includes(e.position))
      await shot(p, "result" + e.position);
    await p.click("#next");
  }
  assert.equal(await p.locator(".recap").count(), 7);
  await p.click('[data-replay="2"]');
  await p.click("#next");
  await p.click("#next");
  await p.waitForSelector("#watch");
  await p.close();
  console.log("passed", w);
}
async function films() {
  const p = await newPage(390, "no-preference");
  const movies = [];
  p.on("request", (r) => {
    if (r.url().endsWith(".mp4")) movies.push(r.url());
  });
  await p.goto(url);
  await p.waitForSelector("#watch");
  assert.equal(movies.length, 0);
  const keys = [
    "arena-pulse",
    "midnight-frequency",
    "the-grand-stage",
    "prizefight",
    "premium-live",
    "vegas-lights",
    "vegas-lights",
  ];
  for (const [i, key] of keys.entries()) {
    await p.selectOption("#channel", String(i));
    await fit(p);
    if ([1, 2, 3, 5, 6].includes(i)) await shot(p, "identity" + i);
    await p.click("#watch");
    await p.waitForFunction(
      () => document.querySelector("video")?.currentTime > 0,
    );
    assert(
      (await p.getAttribute("video", "src")).endsWith("intro-" + key + ".mp4"),
    );
    if (i === 0) {
      await p.evaluate(() => (document.querySelector("video").currentTime = 6));
      await p.waitForSelector("#sign");
      await p.waitForSelector(".arena");
    } else await p.click("#skip");
    await p.click("#prev");
  }
  await p.locator(".toggle").click();
  await p.reload();
  await p.waitForSelector("#watch");
  assert(await p.isChecked("#intros"));
  await p.selectOption("#channel", "5");
  assert(!(await p.isChecked("#intros")));
  await p.click("#watch");
  await p.click("#next");
  for (const i of [1, 2, 3, 4, 5, 6, 0]) {
    await p.locator("details").evaluate((el) => (el.open = true));
    await p.selectOption("#channel", String(i));
    await fit(p);
    assert(!(await p.locator(".report").count()));
    await p.click("#next");
    assert.equal(await p.textContent(".story h2"), entries[0].headline);
    await p.click("#prev");
  }
  await p.close();
  console.log("passed films, preferences, skin parity");
}

async function motion(w) {
  const p = await newPage(w, w === 390 ? "no-preference" : "reduce");
  await p.goto(url + "/#motion");
  await p.waitForSelector(".message");
  assert.equal(await p.locator(".message").count(), 7);
  await fit(p);
  if (w === 390) await shot(p, "inbox");
  for (let i = 0; i < 7; i++) {
    await p.click('[data-event="' + i + '"]');
    await fit(p);
    await p.click("#replay");
    if (w !== 390)
      assert.equal(await p.evaluate(() => document.getAnimations().length), 0);
    if (await p.locator(".notice summary").count())
      await p.click(".notice summary");
    await fit(p);
    if (w === 390 || (w === 320 && [0, 3, 5].includes(i)))
      await shot(p, "desk" + w + "-" + i);
    if (i === 6) {
      await p.click("#stats");
      await p.waitForSelector(".metric");
    }
    await p.keyboard.press("Escape");
    await p.waitForSelector(".message");
  }
  await p.click('[data-event="0"]');
  await p.click("#nextEvent");
  await p.waitForSelector(".award");
  await p.click('nav a[href="#show"]');
  await p.waitForSelector("#watch");
  await p.close();
  console.log("passed motion", w);
}

async function title(w) {
  const p = await newPage(w);
  await p.goto(url + "/#title");
  await p.waitForSelector("#loupe");
  await fit(p);
  if (w === 390 || w === 320) await shot(p, "belt" + w);
  for (const i of [1, 2, 3]) {
    await p.click('[data-lens="' + i + '"]');
    await fit(p);
    if (w === 390 && i === 2) await shot(p, "globe");
  }
  const box = await p.locator("#loupe").boundingBox();
  const offset = () =>
    p.locator("#loupe img").evaluate((el) => el.style.transform);
  const start = await offset();
  await p.mouse.move(box.x + box.width * 0.6, box.y + 80);
  await p.mouse.down();
  await p.mouse.move(box.x + box.width * 0.2, box.y + 80, { steps: 5 });
  await p.mouse.up();
  assert.notEqual(await offset(), start);
  await p.focus("#zoom");
  await p.keyboard.press("Home");
  assert.equal(await p.inputValue("#zoom"), "1");
  await p.click(".info");
  await p.waitForSelector(".findings");
  await fit(p);
  await p.click('a[href="archive.html"]');
  await p.waitForSelector(".hero");
  assert.equal(await p.locator(".tile").count(), 9);
  await p.close();
  console.log("passed belt and archive", w);
}

async function measure() {
  const records = [];
  const observe = () => ({
    bytes: [
      ...performance.getEntriesByType("navigation"),
      ...performance.getEntriesByType("resource"),
    ].reduce((n, e) => n + e.transferSize, 0),
    heap: performance.memory.usedJSHeapSize,
    files: performance
      .getEntriesByType("resource")
      .map((r) => [new URL(r.name).pathname, r.transferSize]),
  });
  async function settle(p) {
    return p.evaluate(async () => {
      await Promise.all([
        document.fonts.ready,
        ...Array.from(document.images, (img) => img.decode()),
      ]);
      await new Promise((done) =>
        requestAnimationFrame(() => requestAnimationFrame(done)),
      );
      return Math.round(performance.now());
    });
  }
  for (const [name, selector] of [
    ["show", "#watch"],
    ["motion", ".message"],
    ["title", "#loupe"],
  ]) {
    const p = await newPage(390, "no-preference");
    const cdp = await p.context().newCDPSession(p);
    await cdp.send("Network.enable");
    await cdp.send("Network.emulateNetworkConditions", {
      offline: false,
      latency: 80,
      downloadThroughput: 1250000,
      uploadThroughput: 375000,
    });
    for (const pass of ["cold", "warm"]) {
      await p.goto(url + "/probe");
      await p.goto(url + "/?visit=" + pass + "#" + name);
      await p.waitForSelector(selector);
      const ready = await settle(p);
      await p.waitForTimeout(350);
      const initial = await p.evaluate(observe);
      let fps = null;
      if (name === "show") {
        await p.evaluate(() => {
          const box = document.querySelector("#intros");
          if (box.checked) box.click();
          document.querySelector("#watch").click();
        });
        await settle(p);
        for (let i = 1; i <= 15; i++) {
          await p.evaluate(() => document.querySelector("#next").click());
          await settle(p);
          if (i === 1)
            fps = await p.evaluate(() => sampleFrames("#next", "#prev"));
        }
        assert.equal(await p.locator(".recap").count(), 7);
      } else if (name === "motion") {
        for (let i = 0; i < 7; i++) {
          await p.click('[data-event="' + i + '"]');
          await settle(p);
          if (i === 5)
            fps = await p.evaluate(() => sampleFrames("#replay", "#replay"));
          await p.click("#inbox");
        }
      } else {
        fps = await p.evaluate(() =>
          sampleFrames('[data-lens="1"]', '[data-lens="3"]'),
        );
      }
      await p.waitForTimeout(350);
      const total = await p.evaluate(observe);
      assert(
        !total.files.some(
          ([path]) => path.endsWith(".mp4") || path.endsWith("view.js"),
        ),
      );
      records.push({ name, pass, ready, initial, total, fps });
      console.log(name, pass, ready, initial.bytes, total.bytes, fps);
    }
    await p.close();
  }
  writeFileSync(
    "evidence/v2/measurements.json",
    JSON.stringify({ browser: browser.version(), records }, null, 2) + "\n",
  );
}
async function safety() {
  const p = await newPage(390);
  const requested = [];
  p.on("request", (r) => requested.push(r.url()));
  await p.route("**/weekly-match.webp", (route) =>
    route.fulfill({ status: 200, contentType: "image/webp", body: "broken" }),
  );
  await p.route("**/*.mp4", (route) =>
    route.fulfill({ status: 200, contentType: "video/mp4", body: "broken" }),
  );
  await p.goto(url);
  await p.selectOption("#channel", "6");
  await p.waitForSelector(".custom", { state: "detached" });
  assert(
    (await p.getAttribute(".backdrop", "src")).endsWith("vegas-lights.svg"),
  );
  await p.click("#watch");
  await p.waitForFunction(() => !!document.querySelector("video")?.error);
  await p.click("#skip");
  await p.waitForSelector(".arena");
  await p.click("#prev");
  await p.selectOption("#channel", "1");
  await p.locator(".toggle").click();
  await p.click("#watch");
  for (const entry of entries) {
    await p.click("#next");
    assert.equal(
      await p.locator(".report,.celebrate,.stars,.recap").count(),
      0,
    );
    assert(!(await p.textContent("main")).includes(entry.headline));
    await p.click("#next");
    assert.equal(await p.textContent(".story h2"), entry.headline);
    assert.equal(
      await p.textContent(".rating strong"),
      (entry.fallout?.ratingStars ?? entry.segmentRatingStars).toFixed(2) +
        " / 5",
    );
  }
  await p.click("#next");
  assert.equal(await p.locator(".recap").count(), 7);
  await shot(p, "final");
  assert.equal(requested.filter((r) => r.endsWith(".mp4")).length, 1);
  assert(requested.every((r) => r.startsWith(url)));
  await p.close();
  console.log(
    "passed PPV fallback, video failure, no extra playback and premium card",
  );
}

try {
  if (process.argv[2] === "perf") await measure();
  if (!process.argv[2] || process.argv[2] === "safety") await safety();
  if (process.argv[2] === "films") await films();
  if (!process.argv[2] || process.argv[2] === "title")
    for (const width of [390, 320, 430, 1366]) await title(width);
  if (!process.argv[2] || process.argv[2] === "motion")
    for (const width of [390, 320, 430, 1366]) await motion(width);
  if (!process.argv[2] || process.argv[2] === "show") {
    await films();
    for (const width of [390, 320, 430, 1366]) await run(width);
  }
  assert.deepEqual(failures, []);
} finally {
  await browser.close();
  server.close();
}
