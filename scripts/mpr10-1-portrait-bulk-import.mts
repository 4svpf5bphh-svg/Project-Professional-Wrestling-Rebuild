/**
 * MPR10.1-A Offline Bulk Portrait Importer CLI.
 *
 * Usage:
 *   npx tsx scripts/mpr10-1-portrait-bulk-import.mts --zip=<archive.zip> --out=<staging-dir> [--originals=<dir>] [--dry-run] [--approve-replace] [--receipt=<receipt.json>]
 *   npx tsx scripts/mpr10-1-portrait-bulk-import.mts --rollback=<receipt.json>
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {screenedPortraitApproval} from "./lib/screened-portrait-approval.js";
import {
  loadOrInitLedger,
  rollbackBulkImport,
  runBulkPortraitImport,
  type BulkImportReceipt,
  type IdentityRecord,
} from "./lib/portrait-pipeline.js";

function parseArgs(argv: string[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const arg of argv) {
    if (!arg.startsWith("--")) continue;
    const eq = arg.indexOf("=");
    if (eq === -1) out[arg.slice(2)] = "true";
    else out[arg.slice(2, eq)] = arg.slice(eq + 1);
  }
  return out;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const repoRoot = process.cwd();

  if(args["screened-review"]||args["screened-approval"]){
    console.log(JSON.stringify(await screenedPortraitApproval(repoRoot,{
      review:args["screened-review"],approval:args["screened-approval"],
      apply:args.apply==="true"
    })));
    return;
  }

  if (args.rollback) {
    const receipt = JSON.parse(readFileSync(args.rollback, "utf8")) as BulkImportReceipt;
    const res = rollbackBulkImport(receipt);
    console.log("Rollback complete:", JSON.stringify(res));
    return;
  }

  const zipPath = args.zip;
  if (!zipPath) {
    throw new Error("Missing --zip=<path> (or --rollback=<receipt.json>)");
  }

  const outputDir = args.out ?? join(repoRoot, "docs/development/mpr10-1/portraits/staged-import");
  const originalsDir = args.originals ?? join(repoRoot, "docs/development/mpr10-1/portraits/staged-originals");
  const dryRun = args["dry-run"] === "true";
  const approveReplace = args["approve-replace"] === "true";

  const ledger = loadOrInitLedger(repoRoot);
  const identities: IdentityRecord[] = Object.values(ledger.entries).map((e) => ({
    stable_id: e.stable_id,
    name: e.name,
    preferred_filename: e.preferred_filename,
  }));

  const receipt = await runBulkPortraitImport({
    zipPath,
    identities,
    outputDir,
    originalsDir,
    dryRun,
    approveReplace,
  });

  if (args.receipt) {
    writeFileSync(args.receipt, JSON.stringify(receipt, null, 2) + "\n");
  }

  console.log(
    JSON.stringify(
      {
        zipPath: receipt.zipPath,
        zipSha256: receipt.zipSha256,
        dryRun: receipt.dryRun,
        approveReplace: receipt.approveReplace,
        counts: receipt.counts,
      },
      null,
      2,
    ),
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
