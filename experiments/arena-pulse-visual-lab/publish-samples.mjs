import fs from "node:fs";
const { samples } = JSON.parse(fs.readFileSync("evidence/browser-lab.json"));
const table = {},
  lines = [];
for (const a of samples.filter((x) => x.pass === "cold")) {
  const b = samples.find((x) => x.id === a.id && x.pass === "warm");
  const test = "BCHI".includes(a.id)
    ? "lighting changes"
    : a.id === "D"
      ? "the arena cue"
      : a.id === "J"
        ? "a replay"
        : "a frame callback test";
  const cold = Math.round(a.transfer / 1024),
    warm = Math.round(b.transfer / 1024);
  table[a.id] = { test, cold, warm, ready: a.readyMs, rate: b.fps };
  lines.push(
    "| " +
      [
        a.id === "0" ? "Menu" : a.id,
        cold,
        warm,
        a.readyMs,
        b.readyMs,
        (a.jsHeap / 1048576).toFixed(1),
        b.fps,
        a.draws || "–",
        a.triangles || "–",
      ].join(" | ") +
      " |",
  );
}
fs.writeFileSync("preview/public/samples.json", JSON.stringify(table, null, 2));
fs.writeFileSync(
  "evidence/MEASURED.md",
  `# Static lab measurements

${JSON.parse(fs.readFileSync("evidence/browser-lab.json")).browser} Chromium on Linux. Fresh context for each direct route at 390 × 844, DPR 2, software WebGL. Local HTTP with gzip for text, 10 Mbps down, 3 Mbps up, 80 ms added latency, one-day media cache. Warm means repeat with media cached and code requested again. These are single observations. See [raw numbers](browser-lab.json) and [runner](../check.mjs).

| Route | Cold KiB | Warm KiB | Cold ready ms | Warm ready ms | Cold JS MiB | Warm fps | Draws | Triangles |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
${lines.join("\n")}

Ready is navigation through the initial view selector, fonts, eager image decode and two frame callbacks. Background requests can finish later. Transfer is Resource Timing transferSize including browser-estimated response overhead 450 ms after ready. No film plays in this measurement. JS heap excludes GPU, image decode buffers and native allocations. For scale, a decoded 1920 × 1080 RGBA surface uses about 7.9 MiB. Multiple maps in the branding studio can coexist.

Warm requestAnimationFrame rate over at least 1.5 seconds includes changing the key light for B, C, H and I, advancing D to house lights or replaying J. Other rates measure callback availability only. No synthetic phone GPU, battery, thermal or Safari inference. Automatic B fallback can replace the live view under sustained load. Browser timings vary with CPU contention and shader compilation.
`,
);
