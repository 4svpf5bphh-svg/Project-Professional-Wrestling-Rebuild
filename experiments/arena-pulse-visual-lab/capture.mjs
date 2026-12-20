import { chromium } from "playwright";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
  args: ["--enable-unsafe-swiftshader"],
});
const page = await browser.newPage({
  viewport: { width: 1440, height: 1000 },
  reducedMotion:"reduce",
  deviceScaleFactor: 1.5,
});
page.on("pageerror", console.error);
for (const id of process.argv.slice(2)) {
  await page.goto("http://127.0.0.1:4173/?capture=" + id + "#" + id);
  await page.waitForSelector(".stage canvas");
  await page.addStyleTag({
    content: ".stage small {display:none}.stage{border:0;border-radius:0}",
  });
  await page.waitForTimeout(600);
  await page.locator(".stage").screenshot({ path: ".build/" + id + ".png" });
}
await browser.close();
