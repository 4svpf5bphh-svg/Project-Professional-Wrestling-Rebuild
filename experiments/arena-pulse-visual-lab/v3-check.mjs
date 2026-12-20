// Static-only QA. The server emulates Vercel's CSP, gzip and media ranges.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { gzipSync } from "node:zlib";
import { chromium, webkit } from "playwright";
import {
  reaction,
  titleWin,
  arenaVenue,
  segmentTemperature,
} from "./preview/public/released-presentation.js";
import { profiles } from "./preview/public/receipt.js";

const root = path.resolve("preview/public");
const csp = JSON.parse(readFileSync("preview/vercel.json")).headers[0]
  .headers[0].value;
const mime = {
  html: "text/html",
  css: "text/css",
  js: "text/javascript",
  json: "application/json",
  mp4: "video/mp4",
  svg: "image/svg+xml",
  jpg: "image/jpeg",
  woff2: "font/woff2",
  webp: "image/webp",
  txt: "text/plain",
};
const server = createServer((req, res) => {
  const route = new URL(req.url, "http://localhost").pathname;
  const file = path.resolve(
    root,
    "." + (route === "/" ? "/index.html" : route),
  );
  if (
    !file.startsWith(root + "/") ||
    !existsSync(file) ||
    !statSync(file).isFile()
  )
    return res.writeHead(404).end();
  const ext = path.extname(file).slice(1);
  let data = readFileSync(file);
  res.setHeader("content-type", mime[ext] || "application/octet-stream");
  res.setHeader("Content-Security-Policy", csp);
  if (route.startsWith("/media/"))
    res.setHeader("Cache-Control", "public, max-age=86400");
  if (["css", "js", "html", "json", "svg"].includes(ext)) {
    data = gzipSync(data);
    res.setHeader("content-encoding", "gzip");
  }
  const range =
    ext === "mp4" && /^bytes=(\d+)-(\d*)$/.exec(req.headers.range ?? "");
  if (range) {
    const start = Number(range[1]);
    const end = range[2]
      ? Math.min(Number(range[2]), data.length - 1)
      : data.length - 1;
    res.statusCode = 206;
    res.setHeader("Content-Range", `bytes ${start}-${end}/${data.length}`);
    data = data.subarray(start, end + 1);
  }
  res.setHeader("Accept-Ranges", "bytes");
  res.setHeader("Content-Length", data.length);
  res.end(data);
});
const output = process.env.PPW_V3_EVIDENCE ?? ".build/v3";
mkdirSync(output, { recursive: true });
const engine = process.argv.includes("webkit") ? "webkit" : "chromium";
const args =
  engine === "chromium"
    ? {
        executablePath: process.env.CHROMIUM ?? "/usr/bin/chromium",
        args: ["--disable-dev-shm-usage"],
      }
    : {};
const browser = await (engine === "chromium" ? chromium : webkit).launch(args);
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const base = "http://127.0.0.1:" + server.address().port;
const issues = [];
const observations = [];
const check = async (page, message, condition) => {
  await page.waitForFunction(condition);
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
    true,
    "horizontal overflow: " + message,
  );
};
const open = async (width, reducedMotion, hash = "") => {
  const page = await browser.newPage({
    viewport: { width, height: width > 800 ? 900 : 844 },
    hasTouch: width < 800,
    isMobile: width < 800,
    reducedMotion,
    acceptDownloads: true,
  });
  page.setDefaultTimeout(9000);
  page.on("pageerror", (e) => issues.push(e.message));
  page.on("request", (req) => {
    if (!req.url().startsWith(base + "/") || req.method() !== "GET")
      issues.push(req.method() + " " + req.url());
  });
  page.on("response", (res) => {
    if (res.status() >= 400) issues.push(res.status() + " " + res.url());
  });
  await page.goto(base + "/" + hash);
  await page.locator("main h1").waitFor();
  return page;
};
const screenshot = (page, key) =>
  page.screenshot({
    path: path.join(output, engine + "-" + key + ".png"),
    fullPage: true,
    animations: "disabled",
  });
const click = (page, selector) => page.locator(selector).click();
const text = async (page, selector, pattern) =>
  assert.match(await page.locator(selector).textContent(), pattern);
const invis = (page, selector) =>
  page.locator(selector).first().waitFor({ state: "detached" });

async function showRun(width, identity) {
  const page = await open(width, "reduce");
  const portraitAndText = async () => {
    for (const image of await page.locator(".faces img, .winners img").all()) {
      await image.evaluate((img) => img.decode());
      assert.ok(
        await image.evaluate(
          (img) =>
            img.naturalWidth > 0 && img.getBoundingClientRect().width > 15,
        ),
      );
    }
  };
  await page.locator("#channel").selectOption(String(identity));
  await page.locator("#intros").uncheck();
  await click(page, "#watch");
  await check(page, "arena", () => Boolean(document.querySelector(".arena")));
  assert.equal(await page.locator(".arena img").count(), 2);
  const geometry = await page
    .locator(".arena img")
    .evaluateAll(async (imgs) => {
      await Promise.all(imgs.map((img) => img.decode()));
      const controls = document
        .querySelector(".director-actions")
        .getBoundingClientRect();
      return imgs.map((img) => {
        const rect = img.getBoundingClientRect();
        return {
          ratio: rect.width / rect.height,
          natural: img.naturalWidth / img.naturalHeight,
          safe: controls.top >= rect.bottom,
          fit: getComputedStyle(img).objectFit,
        };
      });
    });
  assert.ok(
    geometry.every(
      (g) =>
        Math.abs(g.ratio - g.natural) < 0.015 && g.safe && g.fit === "contain",
    ),
  );
  await text(page, ".venue", /8,400 in attendance.*100% occupied/s);
  if (width === 390) await screenshot(page, "390-arena");
  for (let i = 0; i < 7; i++) {
    const source = profiles[identity].show.entries[i];
    await click(page, "#next");
    await check(
      page,
      "introduction",
      () => Boolean(document.querySelector(".billing")) && scrollY <= 1,
    );
    await invis(page, ".report, .decision, .celebrate, .summary, .after");
    assert.notEqual(await page.locator(".billing").innerText(), source.summary);
    if (i === 6) {
      await text(page, ".stakes", /Defending champion.*Ivar/is);
      assert.doesNotMatch(
        await page.locator(".billing").innerText(),
        /New champion|Certified title change/,
      );
    }
    await portraitAndText();
    if (width === 320 && [2, 4].includes(i))
      await screenshot(page, "320-bill-" + i);
    await click(page, "#next");
    await check(
      page,
      "result",
      () => Boolean(document.querySelector(".report")) && scrollY <= 1,
    );
    await text(
      page,
      ".pop-label",
      new RegExp(
        reaction(source.crowdResponse, source.audienceReaction?.reason).phrase,
      ),
    );
    assert.equal(
      await page.locator(".reaction strong").innerText(),
      source.crowdResponse + " / 100",
    );
    assert.equal(
      await page
        .locator(".report .story p")
        .allTextContents()
        .then((p) => p.join("\n\n")),
      source.summary,
    );
    await portraitAndText();
    assert.equal(
      await page
        .locator(".gauge i")
        .evaluate((el) => getComputedStyle(el).animationName),
      "none",
    );
    assert.equal(await page.locator(".celebrate").count(), i === 6 ? 1 : 0);
    if (width === 390 && [1, 6].includes(i))
      await screenshot(page, "390-result-" + i);
  }
  await click(page, "#next");
  await text(page, ".final", /Final Bell/i);
  await invis(page, ".after");
  await click(page, "#next");
  await check(
    page,
    "After the Bell",
    () => Boolean(document.querySelector(".after h1")) && scrollY <= 1,
  );
  await text(page, ".numbers", /The Night in Numbers/);
  await text(page, ".right-hand", /Brick’s brief.*Match chemistry/s);
  assert.equal(await page.locator(".flow-list li").count(), 7);
  assert.equal(await page.locator(".social-post").count(), 2);
  await click(page, "#score summary");
  await text(
    page,
    "#score",
    /Segment ratings.*Event finances.*Appearance fees/s,
  );
  await click(page, "#crew summary");
  await text(page, "#crew", /Road Agent.*At the curtain/s);
  await click(page, "#wire summary");
  if (identity === 0)
    await text(page, ".head-to-head", /won the night by 0.15/);
  if (identity === 5) {
    await click(page, "#press summary");
    await page.getByRole("button", { name: "Open press room" }).click();
    await click(page, "#press-answer");
    await text(page, "#press-status", /Answer recorded/);
    await click(page, "#press-back");
    await text(page, "#press", /1 answered/);
  }
  await page
    .getByRole("button", { name: "See moment", exact: true })
    .first()
    .click();
  await text(page, ".decision h2", /Oba Femi/i);
  await click(page, "#next");
  assert.ok(await page.locator("#score").evaluate((el) => el.open));
  await page.getByRole("button", { name: "Develop programme" }).first().click();
  await text(page, ".analysis-destination", /Programmes.*Oba Femi · Ivar/s);
  await click(page, "#report-back");
  await page.getByRole("button", { name: "Review the next card" }).click();
  await text(page, ".analysis-destination", /Week 13 card/);
  await click(page, "#report-back");
  await page.getByRole("button", { name: "View dossier" }).first().click();
  await text(page, ".analysis-destination", /Allie/);
  await click(page, "#report-back");
  await check(
    page,
    "After the Bell with disclosures",
    () => document.querySelector("#crew").open,
  );
  if (width === 390) {
    await screenshot(page, "390-after");
    const download = page.waitForEvent("download");
    await click(page, "#share-show");
    assert.equal(
      (await download).suggestedFilename(),
      "ppw-ignition-show-card.png",
    );
  }
  if (width === 1366) await screenshot(page, "1366-after");
  await click(page, "#continue-management");
  await text(page, ".management", /Back at the office/);
  await click(page, "#office-results");
  await text(page, ".after h1", /After the Bell/);
  observations.push({
    width,
    identity,
    journey: "seven segments, arena, post-show and local actions",
  });
  await page.close();
}

async function motion(width, reducedMotion) {
  const page = await open(width, reducedMotion, "#motion");
  const cmd = (id) => click(page, `[data-command="${id}"]`);
  await cmd("route:roster");
  await page.locator("#roster-filter").fill("Kidd");
  await text(page, "#roster-rows", /Gabe Kidd/);
  await cmd("route:contracts");
  await cmd("offer");
  await text(page, ".workspace-status", /Awaiting decision/);
  await invis(page, "dialog");
  await cmd("outcome");
  await text(page, "dialog", /Signing confirmed.*Alex Windsor/s);
  if (reducedMotion === "reduce")
    assert.equal(
      await page.locator("dialog").evaluate((el) => el.getAnimations().length),
      0,
    );
  if (width === 390) await screenshot(page, "390-signing");
  await page.keyboard.press("Escape");
  await invis(page, "dialog");
  await text(page, ".workspace-status", /Signed · Active contract/);
  await cmd("route:world");
  await cmd("route:wire");
  await invis(page, ".breaking-tag");
  await cmd("breaking");
  await text(
    page,
    ".headline-reveal",
    /Breaking.*Gabe Kidd takes the Crown World Championship/s,
  );
  await cmd("wire-back");
  await invis(page, ".breaking-tag");
  await cmd("route:more");
  await cmd("route:business");
  await cmd("route:challenge");
  await text(page, "dialog", /Jack Mercer/);
  if (width === 390) await screenshot(page, "390-challenge");
  await page.getByRole("button", { name: "Continue" }).click();
  await cmd(width === 320 ? "decline" : "accept");
  await text(
    page,
    ".workspace-status",
    width === 320 ? /Declined/ : /In progress/,
  );
  await cmd("route:home");
  await cmd("snapshot");
  await text(page, "dialog", /World Lock complete/);
  await page.getByRole("button", { name: "Continue" }).click();
  await cmd("route:trophies");
  await text(page, "dialog", /Achievement unlocked.*The Regular/s);
  await page.getByRole("button", { name: "Continue" }).click();
  await cmd("route:wallet");
  await cmd("claim");
  await text(page, ".workspace-status", /150 KP claimed/);
  await invis(page, '[data-command="claim"]');
  await cmd("route:more");
  await cmd("route:trophies");
  await invis(page, "dialog");
  await cmd("route:more");
  await cmd("route:business");
  await cmd("week:0");
  await text(page, ".business", /5,210/);
  await cmd("week:1");
  await text(page, ".business", /6,100/);
  await text(page, ".stat-key", /Week 11.*Week 12/s);
  if (reducedMotion === "reduce") {
    assert.equal(
      await page
        .locator(".stat-number")
        .first()
        .evaluate((el) => el.getAnimations().length),
      0,
    );
  }
  await check(page, "business", () => document.querySelector(".business"));
  if (width === 390) await screenshot(page, "390-business");
  await cmd("route:book");
  await page.locator("#booking-note").selectOption("Singles match");
  await cmd("title");
  await check(page, "certified title demo", () =>
    document.querySelector(".billing"),
  );
  await invis(page, ".celebrate");
  await click(page, "#next");
  await text(page, ".celebrate", /Certified title change.*Oba Femi/s);
  observations.push({
    width,
    reducedMotion,
    journey: "all Motion Desk surfaces and outcomes",
  });
  await page.close();
}

async function films() {
  const page = await open(390, "no-preference");
  for (const [identity, packageName] of [
    "arena-pulse",
    "midnight-frequency",
    "the-grand-stage",
    "prizefight",
    "premium-live",
    "vegas-lights",
    "vegas-lights",
  ].entries()) {
    await page.locator("#channel").selectOption(String(identity));
    assert.equal(
      await page.locator("body").getAttribute("data-skin"),
      packageName,
    );
    if (identity === 6) assert.equal(await page.locator(".custom").count(), 1);
    await click(page, "#watch");
    await page.waitForFunction(
      (name) =>
        document
          .querySelector("video")
          ?.currentSrc.includes("intro-" + name + ".mp4"),
      packageName,
    );
    await page.waitForFunction(
      () => document.querySelector("video")?.readyState >= 2,
    );
    await page.waitForFunction(
      () => document.querySelector("video")?.currentTime > 0.08,
    );
    if (identity === 0) {
      await page.locator("video").evaluate((v) => {
        v.currentTime = v.duration - 0.25;
      });
      await page.locator(".arena").waitFor();
    } else if (identity === 6) {
      await page.keyboard.press("Escape");
    } else await click(page, "#skip");
    await page.locator(".arena").waitFor();
    await invis(page, "video");
    await click(page, "#prev");
  }
  await page.locator("#intros").uncheck();
  await page.locator("#channel").selectOption("0");
  assert.equal(
    await page.locator("#intros").isChecked(),
    true,
    "TV preference remains on",
  );
  await page.locator("#channel").selectOption("5");
  assert.equal(
    await page.locator("#intros").isChecked(),
    false,
    "PPV preference stays off",
  );
  await click(page, "#watch");
  await page.locator(".arena").waitFor();
  await invis(page, "video");
  observations.push({
    width: 390,
    journey:
      "all seven identities, six films, natural end, skip, Escape and preferences",
  });
  await page.close();
}

async function perf() {
  const pages = [];
  const page = await open(390, "no-preference");
  async function collect(name, run) {
    await page.evaluate(() => performance.clearResourceTimings());
    const started = performance.now();
    await run();
    await page.waitForFunction(() =>
      Array.from(document.images).every((img) => img.complete),
    );
    await page.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(resolve)),
        ),
    );
    const resources = await page.evaluate(() =>
      performance.getEntriesByType("resource").map((r) => ({
        path: new URL(r.name).pathname,
        transferred: r.transferSize,
        body: r.encodedBodySize,
      })),
    );
    pages.push({
      name,
      elapsedMs: Math.round(performance.now() - started),
      transferred: resources.reduce((n, r) => n + r.transferred, 0),
      resources,
    });
  }
  await collect("warm opening reload", async () => {
    await page.reload();
    await page.locator("#watch").waitFor();
  });
  await page.locator("#intros").uncheck();
  await collect("arena reveal", async () => click(page, "#watch"));
  for (let i = 0; i < 15; i++) await click(page, "#next");
  await collect("After the Bell", async () => click(page, "#next"));
  // Measure the actual gauge's brief transform while the standard result is visible.
  await page.locator(".flow-list button").first().click();
  const frames = await page.evaluate(
    () =>
      new Promise((resolve) => {
        const times = [];
        let previous = performance.now();
        const frame = (now) => {
          times.push(now - previous);
          previous = now;
          if (times.length < 30) requestAnimationFrame(frame);
          else resolve(times);
        };
        requestAnimationFrame(frame);
      }),
  );
  const sorted = frames.slice(1).sort((a, b) => a - b);
  await page.close();
  return {
    pages,
    frameMedianMs: +sorted[Math.floor(sorted.length / 2)].toFixed(2),
    frameP95Ms: +sorted[Math.floor(sorted.length * 0.95)].toFixed(2),
    browserVersion: browser.version(),
  };
}

try {
  assert.equal(arenaVenue("hall1", 8400), 1);
  assert.deepEqual(
    [0, 20, 35, 50, 70, 85, 97].map((v) => reaction(v).phrase),
    [
      "STFU!",
      "WHAT?!",
      "WEAK POP",
      "GOOD POP",
      "HOT!",
      "MASSIVE POP!",
      "MEGA POP!",
    ],
  );
  assert.deepEqual(
    [69, 70, 85].map((v) => reaction(v, "HEEL_HEAT").phrase),
    ["HEEL HEAT", "LOUD BOOS!", "NUCLEAR HEAT!"],
  );
  assert.equal(segmentTemperature(4.5).label, "Boiling");
  assert.equal(
    titleWin({
      type: "MATCH",
      fallout: { title: { changed: false, winnerName: "Ivar" } },
    }),
    null,
  );
  for (const [width, identity] of [
    [320, 0],
    [390, 5],
    [430, 0],
    [1366, 2],
  ])
    await showRun(width, identity);
  for (const [width, motionMode] of [
    [320, "reduce"],
    [390, "no-preference"],
    [430, "reduce"],
    [1366, "no-preference"],
  ])
    await motion(width, motionMode);
  await films();
  assert.deepEqual(issues, []);
  const measurements = await perf();
  assert.deepEqual(issues, []);
  writeFileSync(
    path.join(output, engine + ".json"),
    JSON.stringify({ observations, measurements, issues }, null, 2) + "\n",
  );
  console.log(
    "PASS",
    engine,
    browser.version(),
    observations.length,
    "journeys",
    JSON.stringify({
      frameMedianMs: measurements.frameMedianMs,
      frameP95Ms: measurements.frameP95Ms,
      transfer: measurements.pages.map(({ name, transferred, elapsedMs }) => [
        name,
        transferred,
        elapsedMs,
      ]),
    }),
  );
} finally {
  await browser.close();
  server.close();
}
