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
const failures = [],
  summary = { browser: browser.version(), samples: [] };
mkdirSync("evidence/screens", { recursive: true });
const cases = process.argv[3] || "0ABCDEFGHIJ";
const stage = "BCHI";
async function newPage(width, motion = "reduce") {
  const p = await browser.newPage({
    viewport: { width, height: width > 800 ? 768 : 844 },
    hasTouch: width < 800,
    isMobile: width < 800,
    deviceScaleFactor: width === 390 ? 2 : 1,
    reducedMotion: motion,
  });
  p.setDefaultTimeout(18000);
  p.on("pageerror", (e) => failures.push(e.message));
  p.on("response", (r) => {
    if (r.status() >= 400) failures.push(r.status() + " " + r.url());
  });
  p.on("console", (m) => {
    if (m.type() === "error") failures.push(m.text().slice(0, 200));
  });
  return p;
}
async function ready(p, id) {
  const selector =
    {
      0: ".hero",
      A: "#master",
      D: "#tv",
      E: ".face",
      F: "#scene",
      G: "#scene",
      J: "#motion-panel",
    }[id] || ".stage canvas";
  await p.waitForSelector(selector);
  await p.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(
      [...document.images]
        .filter((i) => i.loading !== "lazy")
        .map((i) => i.decode()),
    );
    await new Promise((ok) =>
      requestAnimationFrame(() => requestAnimationFrame(ok)),
    );
  });
  assert(
    await p.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
    "overflow " + id,
  );
}
async function open(p, id, prefix = "") {
  await p.goto(url + "/archive.html?run=" + prefix + id + (id === "0" ? "" : "#" + id));
  await ready(p, id);
}
async function snap(p, id) {
  await p.screenshot({
    path: "evidence/screens/" + id + ".jpg",
    quality: 84,
    scale: "css",
    animations: "disabled",
  });
}
async function ui() {
  const p = await newPage(390);
  for (const id of cases) {
    console.log("Testing", id);
    await open(p, id);
    await snap(p, id);
    const click = (s, i) => p.locator(s).nth(i).click();
    const loop = async (s, fn = () => {}) => {
      for (let i = 0; i < (await p.locator(s).count()); i++) {
        await click(s, i);
        await fn(i);
      }
    };
    if (id === "0") {
      await p.click("header a[href='meridian.html']");
      await p.waitForSelector(".shot");
      assert.equal(await p.locator(".shot").count(), 7);
      await p.click("#lockup");
      await ready(p, "0");
      assert.equal(await p.locator(".tile").count(), 9);
      assert.equal(
        await p.evaluate(() =>
          performance
            .getEntriesByType("resource")
            .some(
              (x) => x.name.endsWith(".mp4") || x.name.includes("/view.js"),
            ),
        ),
        false,
      );
      continue;
    }
    if (stage.includes(id)) {
      const canvas = p.locator("canvas");
      const bbox = await canvas.boundingBox();
      const point = [bbox.x + bbox.width / 2, bbox.y + bbox.height / 2];
      const before = await canvas.screenshot();
      const session = await p.context().newCDPSession(p);
      for (const [type, x] of [
        ["touchStart", 0],
        ["touchMove", 60],
        ["touchEnd", 0],
      ])
        await session.send("Input.dispatchTouchEvent", {
          type,
          touchPoints:
            type === "touchEnd" ? [] : [{ x: point[0] + x, y: point[1] }],
        });
      await p.waitForTimeout(170);
      assert(
        !before.equals(await canvas.screenshot()),
        "touch drag had no effect " + id,
      );
      await p.locator("#zoom").press("ArrowRight");
      await p.locator("#key").press("ArrowLeft");
      await p.click("#reset");
    }
    if (id === "A") {
      assert(
        !(await p.evaluate(() =>
          performance
            .getEntriesByType("resource")
            .some((r) => r.name.endsWith("/Main.webp")),
        )),
      );
      await loop("#shots button", () =>
        p.locator("#master").evaluate((i) => i.decode()),
      );
      await click("#shots button", 1);
      await p.locator("#split").press("Home");
    }
    if (id === "B") {
      await loop("#colors button");
      await p.fill("#title", "Night");
      await p.click("#still");
      await p.waitForSelector(".stage img");
      await p.click("#still");
      await p.click("#motion");
      await p.click("#motion");
    }
    if (id === "C") {
      await loop("#presets button");
      for (const s of ["brand", "title", "line"])
        await p.fill("#" + s, "Crown 01");
      for (const s of ["shape", "alloy", "strap"])
        await p.selectOption("#" + s, "1");
      await p.waitForTimeout(350);
      await snap(p, "custom");
    }
    if (id === "D") {
      await loop("#channels button", async (j) => {
        await click("#cues button", 0);
        await p.click(".play");
        await p.waitForFunction(
          () => document.querySelector("video")?.currentTime > 0.05,
        );
        await p.click("#next");
        await p.waitForSelector("#tv canvas");
        await p.locator("#tv").scrollIntoViewIfNeeded();
        await snap(p, "arena" + j);
        await p.check("#poster");
        await p.locator(".poster").evaluate((i) => i.decode());
        await p.uncheck("#poster");
        for (let i = 1; i <= 7; i++) {
          if (i === 2) {
            await p.locator("#tv").scrollIntoViewIfNeeded();
            await snap(p, "match" + j);
          }
          await p.click("#next");
        }
        assert.equal(await p.textContent("#cue"), "Opening film");
      });
    }
    if (id === "E") {
      await loop("#formats button", async (mode) => {
        const seen = new Set();
        for (let i = 0; i < [12, 6, 4][mode]; i++) {
          const pics = await p.locator(".face img").evaluateAll(async (imgs) =>
            Promise.all(
              imgs.map(async (i) => {
                await i.decode();
                return i.src;
              }),
            ),
          );
          pics.forEach((src) => seen.add(src));
          await p.click("#advance");
        }
        assert.equal(seen.size, 24);
        await p.click("#fit");
        await p.click("#fit");
      });
      await p.locator("#match").scrollIntoViewIfNeeded();
      await snap(p, "six");
    }
    if ("FG".includes(id))
      await loop("#places button", async () => {
        await p.locator("#scene").evaluate((i) => i.decode());
        await p.click("#detail");
      });
    if (id === "H") {
      await loop("#items button");
      await p.selectOption("#club", "1");
      await p.click("#trade");
      await snap(p, "pin");
    }
    if (id === "I") {
      await loop("#season button");
      await p.click("#reveal");
      assert.equal(await p.locator("#history p").count(), 3);
    }
    if (id === "J") {
      await p.click("#quiet");
      await loop("#motion-controls button", async (i) => {
        if (i === 1) await p.click("#motion-panel button");
        if (i === 5) {
          await p.waitForTimeout(700);
          assert.equal(await p.textContent("#motion-panel h2"), "94");
        }
      });
      await p.click("#quiet");
    }
    await p.click("summary");
    await p.waitForSelector("#stats");
    await p.waitForFunction(() =>
      document.querySelector("#observed")?.textContent.includes("KiB cold"),
    );
  }
  await p.close();
}
async function fallback() {
  for (const w of [320, 430, 1366]) {
    const p = await newPage(w);
    await p.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (kind, ...args) {
        return kind.includes("webgl")
          ? null
          : original.call(this, kind, ...args);
      };
    });
    for (const id of cases) {
      if (stage.includes(id)) {
        await p.goto(url + "/archive.html?fallback=" + id + "#" + id);
        await p.waitForSelector(".stage img");
        await p.locator(".stage img").evaluate((i) => i.decode());
        assert(
          await p.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth + 1,
          ),
        );
      } else await open(p, id);
      if (id === "0" && w === 1366) await snap(p, "desktop");
    }
    await p.close();
  }
}
async function perf() {
  for (const id of cases) {
    const p = await newPage(390, "no-preference");
    const cdp = await p.context().newCDPSession(p);
    await cdp.send("Network.enable");
    await cdp.send("Network.emulateNetworkConditions", {
      offline: false,
      latency: 80,
      downloadThroughput: 1250000,
      uploadThroughput: 375000,
    });
    if (!summary.device) {
      await p.goto(url + "/probe");
      summary.device = await p.evaluate(async () => {
        const gl = document.createElement("canvas").getContext("webgl2");
        const ext = gl.getExtension("WEBGL_debug_renderer_info");
        return {
          webgl: gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),
          webgpu: !!(await navigator.gpu?.requestAdapter()),
          astc: !!gl.getExtension("WEBGL_compressed_texture_astc"),
          etc: !!gl.getExtension("WEBGL_compressed_texture_etc"),
        };
      });
    }
    for (const pass of ["cold", "warm"]) {
      await open(p, id, pass);
      const time = await p.evaluate(() => performance.now());
      await p.waitForTimeout(450);
      const sample = await p.evaluate(() => {
        const times = performance
          .getEntriesByType("resource")
          .concat(performance.getEntriesByType("navigation"));
        const el = document.querySelector(".stage");
        return {
          transfer: times.reduce((n, e) => n + e.transferSize, 0),
          loadMs: Math.round(
            performance.getEntriesByType("navigation")[0].loadEventEnd,
          ),
          draws: el?.dataset.calls,
          triangles: el?.dataset.tris,
        };
      });
      sample.jsHeap = (await cdp.send("Runtime.getHeapUsage")).usedSize;
      if (pass === "warm") {
        sample.fps = await p.evaluate(async (id) => {
          const el = document.querySelector("#key");
          if (id === "J") document.querySelector("#again").click();
          if (id === "D") document.querySelector("#next").click();
          return await new Promise((done) => {
            let start = 0,
              n = 0;
            function frame(t) {
              if (!start) start = t;
              if (el) {
                el.value = String(2 + Math.sin(t / 380));
                el.dispatchEvent(new Event("input"));
              }
              if (t - start >= 1500)
                return done(+((1000 * n) / (t - start)).toFixed(1));
              n++;
              requestAnimationFrame(frame);
            }
            requestAnimationFrame(frame);
          });
        }, id);
        if (id === "B") {
          await p.waitForFunction(
            () => document.querySelector(".stage").dataset.fps,
          );
          sample.ledFps = Number(
            await p.locator(".stage").getAttribute("data-fps"),
          );
        }
        sample.still = await p.locator(".stage img").count();
      }
      summary.samples.push({ id, pass, readyMs: Math.round(time), ...sample });
      console.log(id, pass, sample.transfer, sample.fps || "");
    }
    await p.close();
  }
  const file = "evidence/browser-lab.json";
  if (process.argv[3] && existsSync(file)) {
    const prior = JSON.parse(readFileSync(file));
    assert.equal(prior.browser, summary.browser);
    summary.samples = prior.samples
      .filter((a) => !cases.includes(a.id))
      .concat(summary.samples)
      .sort((a, b) => a.id.localeCompare(b.id));
  }
  writeFileSync(file, JSON.stringify(summary, null, 2));
}
try {
  if (process.argv[2] === "perf") await perf();
  else if (process.argv[2] === "fallback") await fallback();
  else await ui();
  assert.deepEqual(failures, []);
  console.log("PASS");
} finally {
  if (failures.length) console.log(failures);
  await browser.close();
  server.close();
}
