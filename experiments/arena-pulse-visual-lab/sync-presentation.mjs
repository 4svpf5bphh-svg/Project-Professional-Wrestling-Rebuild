import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { transformSync } from "esbuild";

const release = "6530b8d6e9bb235aa12f4e8efc79cd4fb4fd6fec";
const source = (path) =>
  execFileSync("git", ["show", release + ":" + path], { encoding: "utf8" });
const moments = source("src/ui/arena-moments.ts")
  .split("export const bands")[1]
  .split("export const reduced")[0];
const titleWin = source("src/ui/arena-moments.ts")
  .split("export function titleWin")[1]
  .split("function belt")[0];
const venue = source("src/domain/arena-style.ts").split(
  "export function arenaVenue",
)[1];
const history = source("src/ui/history-v22.ts");
const trophy = history.match(/achievements:'([^']+)'/)[1];
const trophyDefs = history.match(
  /<linearGradient id="hiGold"[\s\S]*?<\/linearGradient>/,
)[0];
const input = `export const bands${moments}
export function titleWin${titleWin}
export function arenaVenue${venue}
${source("src/domain/segment-temperature.ts")}
export const trophyArtwork = '<svg viewBox="0 0 180 150" aria-hidden="true"><defs>${trophyDefs}</defs>${trophy}</svg>';
`;
const output =
  "// Shared with PPW release " +
  release +
  ". Regenerate with node sync-presentation.mjs.\n" +
  transformSync(input, { loader: "ts", format: "esm", target: "es2022" }).code;
const file = "preview/public/released-presentation.js";
if (process.argv.includes("--check")) {
  if (readFileSync(file, "utf8") !== output)
    throw new Error("Released presentation snapshot has drifted");
} else {
  writeFileSync(file, output);
}
