import { chromium } from "playwright";
import rows from "./preview/public/war/markets.json" with { type: "json" };
const b = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  args: ["--enable-unsafe-swiftshader"],
});
for (const mode of ["A", "B"]) {
  const p = await b.newPage({
    viewport: { width: 390, height: 190 },
    hasTouch: true,
  });
  p.on("pageerror", console.error);
  await p.goto("http://127.0.0.1:4180/pilot.html?" + mode);
  await p.waitForFunction(() => window.ready);
  await p.screenshot({ path: "evidence/territory/" + mode + ".png" });
  let correct = 0;
  for (const i of [1, 6, 11, 14, 16, 19])
    for (const dx of [-17, 0, 17]) {
      const { x, y } = rows[i - 1];
      await p.touchscreen.tap(x + dx, y);
      if ((await p.evaluate(() => window.pick)) === i) correct++;
    }
  console.log(
    mode,
    correct,
    await p.evaluate(async () => {
      const frames = [];
      for (let i = 0; i < 45; i++) {
        frames.push(await new Promise(requestAnimationFrame));
        draw(Math.sin(i * 0.15));
      }
      return {
        ms: ready,
        bytes: performance
          .getEntriesByType("resource")
          .reduce(
            (a, r) => a + r.encodedBodySize,
            performance.getEntriesByType("navigation")[0].encodedBodySize,
          ),
        fps: 44000 / (frames.at(-1) - frames[0]),
      };
    }),
  );
}
await b.close();
