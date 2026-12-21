import { chromium } from "playwright";
import assert from "node:assert/strict";
import rows from "./preview/public/war/markets.json" with { type: "json" };
import { readFileSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
const out = "evidence/territory/";
const url = "http://127.0.0.1:4173/#territory";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
});
const errors = [];
const page = async (width, height) => {
  const p = await browser.newPage({
    viewport: { width, height },
    hasTouch: true,
    isMobile: true,
  });
  p.setDefaultTimeout(5000);
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("request", (r) => {
    if (
      !r.url().startsWith("http://127.0.0.1:4173/") ||
      r.url().includes("pilot")
    )
      errors.push(r.url());
  });
  p.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.url());
  });
  return p;
};
const fit = async (p) =>
  assert(
    await p.evaluate(
      () =>
        document.documentElement.scrollWidth <= innerWidth &&
        [...document.querySelectorAll("dialog[open]")].every(
          (d) => d.scrollWidth <= d.clientWidth,
        ),
    ),
  );
const p = await page(390, 844);
const click = (k) => p.locator('[data-do="' + k + '"]').tap();
const shot = async (name) => {
  await p.evaluate(() =>
    Promise.all([...document.images].map((i) => i.decode())),
  );
  await p.screenshot({ path: out + name + ".png" });
};
const back = async () => {
  await p.goBack();
  await p.waitForSelector("dialog", { state: "hidden" });
};
const preset = (n) => p.selectOption("#preset", String(n));
try {
  const c = await p.context().newCDPSession(p);
  await c.send("Network.enable");
  await c.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: 50,
    downloadThroughput: 9e6 / 8,
    uploadThroughput: 1e6 / 8,
  });
  await c.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  await p.goto(url);
  await p.waitForSelector(".pin");
  const metrics = await p.evaluate(async () => {
    const img = new Image();
    img.src = "war/board.webp";
    await img.decode();
    await document.fonts.ready;
    await new Promise(requestAnimationFrame);
    const entries = [
      ...performance.getEntriesByType("navigation"),
      ...performance.getEntriesByType("resource"),
    ];
    return {
      ready: performance.now(),
      bytes: entries.reduce((n, e) => n + e.transferSize, 0),
      resources: entries.map((e) => [e.name.split("/").at(-1), e.transferSize]),
    };
  });
  await c.send("Emulation.setCPUThrottlingRate", { rate: 1 });
  metrics.gzip = ["map.js", "rules.js", "map.css"].reduce(
    (n, f) => n + gzipSync(readFileSync("preview/public/war/" + f)).length,
    0,
  );
  console.log(metrics);
  await shot("map");
  for (const vision of ["protanopia", "deuteranopia", "tritanopia"]) {
    await c.send("Emulation.setEmulatedVisionDeficiency", { type: vision });
    await p.screenshot({ path: ".build/" + vision + ".png" });
  }
  await c.send("Emulation.setEmulatedVisionDeficiency", { type: "none" });
  await click(4);
  await shot("selected");
  await p.setViewportSize({ width: 844, height: 390 });
  assert.equal(await p.locator("#place").textContent(), rows[4].name);
  await fit(p);
  await p.setViewportSize({ width: 390, height: 844 });
  await click("choose");
  await shot("send");
  await click("all");
  assert.equal(await p.locator(".talent:disabled").count(), 4);
  await click("pick0");
  await click("lock0");
  await p.waitForSelector(".traveller");
  metrics.frames = await p.evaluate(async () => {
    const f = [];
    while (f.length < 45) f.push(await new Promise(requestAnimationFrame));
    return {
      fps: 44000 / (f.at(-1) - f[0]),
      worst: Math.max(...f.slice(1).map((t, i) => t - f[i])),
    };
  });
  await p.selectOption("#side", "1");
  const hidden = async (name) => {
    for (const text of [
      await p.locator("body").innerText(),
      await p.locator("body").ariaSnapshot(),
      await p.locator("main").innerHTML(),
    ])
      assert(!text.includes(name));
    assert.match(await p.locator(".due").innerText(), /Decided/);
    assert.equal(await p.locator(".traveller,[aria-pressed=true]").count(), 0);
  };
  await hidden("Axiom");
  await click(4);
  await click("choose");
  await click("pick2");
  await click("lock2");
  await p.waitForSelector("dialog", { state: "hidden" });
  await p.selectOption("#side", "0");
  await hidden("Titán");
  await click("resolve");
  await p.waitForSelector('h2:text("Clash")');
  await shot("clash");
  await click("skip");
  await click("next");
  await p.waitForSelector("dialog", { state: "hidden" });
  assert.match(await p.locator(".mast").innerText(), /9/);
  await preset(6);
  await shot("finish");
  await click("previous");
  await click("live");
  await click("new");
  assert(await p.locator(".flag").isVisible());
  await preset(2);
  for (const mode of ["touch", "keyboard", "list"]) {
    if (mode === "list") await click("list");
    for (const [i, r] of rows.entries()) {
      const b = p.locator('[data-do="' + i + '"]');
      if (mode === "touch") await b.tap();
      else await b.press("Enter");
      assert.equal(await p.locator("#place").textContent(), r.name);
      await back();
    }
  }
  await click("reset");
  await click("zoom");
  await click("reset");
  await p.emulateMedia({ reducedMotion: "reduce" });
  await preset(0);
  for (let week = 1; week <= 12; week++) {
    if (week % 2 === 0) {
      await click(week);
      await click("choose");
      await click("pick" + (week % 4));
      await click("lock" + (week % 4));
      await p.waitForSelector("dialog", { state: "hidden" });
      assert.equal(await p.locator(".traveller").count(), 0);
    }
    await click("resolve");
    await click("skip");
    await click("next");
    await p.waitForSelector("dialog", { state: "hidden" });
  }
  assert.match(await p.locator(".due").innerText(), /SEASON/i);
  for (const [w, h] of [
    [320, 568],
    [390, 844],
    [430, 932],
    [844, 390],
    [1366, 900],
  ]) {
    const q = await page(w, h);
    await q.goto(url);
    await q.waitForSelector(".pin");
    await fit(q);
    assert(
      await q
        .locator(".chart")
        .evaluate((el) => el.getBoundingClientRect().bottom <= innerHeight),
      String(w),
    );
    await q.screenshot({ path: ".build/map" + w + ".png" });
    await q.locator(".pin").first().tap();
    await fit(q);
    await q.goBack();
    await q.route("**/war/map.js", async (route) => {
      const response = await route.fetch();
      const body = (await response.text())
        .replace(
          "Northstar Pro",
          "Northern Hemisphere International Professional Wrestling",
        )
        .replace("Crown Pro", "Crown".repeat(10))
        .replace("#42dafa", "#61ff97")
        .replace("#ff5a73", "#bc7dff");
      await route.fulfill({ response, body });
    });
    await q.reload();
    await q.waitForSelector(".pin");
    assert.match(await q.locator(".score").textContent(), /Hemisphere/);
    await fit(q);
    await q.locator(".pin").nth(8).tap();
    await fit(q);
    await q.close();
  }
  assert.deepEqual(errors, []);
  console.log("PASS", metrics.frames);
  writeFileSync(out + "timings.json", JSON.stringify(metrics, null, 2));
} finally {
  await browser.close();
}
