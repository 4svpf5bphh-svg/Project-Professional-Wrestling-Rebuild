import { chromium } from "playwright";
import { build } from "esbuild";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { plate, logo, art } from "./data.mjs";
const js = (
  await build({
    stdin: {
      contents: 'export * from "./v3/venue.mjs"; export * from "./v3/data.mjs"',
      resolveDir: process.cwd(),
    },
    bundle: true,
    format: "iife",
    globalName: "V",
    write: false,
  })
).outputFiles[0].text;
const browser = await chromium.launch({
  executablePath: process.env.LAB_CHROMIUM || "/usr/bin/chromium",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage();
  await page.addScriptTag({ content: js });
  const assets = {};
  for (const path of [logo(0), logo(1), art(0), art(1)])
    assets[path] =
      "data:image/" +
      (path.endsWith("svg") ? "svg+xml" : "jpeg") +
      ";base64," +
      (await readFile("../../apps/web/public/" + path, "base64"));
  await page.evaluate(
    async (fonts) => {
      for (const [i, font] of fonts.entries())
        document.fonts.add(
          await new FontFace(
            "Barlow Condensed",
            "url(data:font/woff2;base64," + font + ")",
            { weight: i ? "800" : "700", style: i ? "italic" : "normal" },
          ).load(),
        );
    },
    await Promise.all(
      ["bold", "extra-bold-italic"].map((x) =>
        readFile("fonts/barlow-" + x + ".woff2", "base64"),
      ),
    ),
  );
  await mkdir("dist/frames", { recursive: true });
  for (const b of [0, 1])
    for (const p of [1, 0])
      for (const t of [2, 0, 1, 3]) {
        await page.evaluate(
          async ({ b, p, t, assets }) => {
            window.canvas = document.createElement("canvas");
            window.live = V.theatre(
              canvas,
              await V.identity(b, p, (k) => assets[k]),
              t,
              85,
              p,
            );
          },
          { b, p, t, assets },
        );
        for (let c = 0; c < 6; c++) {
          const bytes = await page.evaluate((c) => {
            live.draw(960, 660, c);
            return canvas.toDataURL("image/webp", 0.84).split(",")[1];
          }, c);
          await writeFile(
            "dist/" + plate(t, b, p, c),
            Buffer.from(bytes, "base64"),
          );
        }
        await page.evaluate(() => live.dispose());
        console.log(t, b, p);
        if (process.argv.includes("--sample") && t === 3) process.exit();
      }
} finally {
  await browser.close();
}
