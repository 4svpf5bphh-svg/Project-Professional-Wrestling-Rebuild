import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import {
  classifyLicence,
  createStoredZip,
  evaluateCandidateQuality,
  generateContactSheet,
  inspectImageBuffer,
  loadOrInitLedger,
  matchIdentityForImport,
  readSafeZipArchive,
  rollbackBulkImport,
  runBulkPortraitImport,
  sha256Hex,
  type IdentityRecord,
} from "../scripts/lib/portrait-pipeline.js";

async function makeSyntheticPng(r: number, g: number, b: number, width = 240, height = 312): Promise<Buffer> {
  // Draw a distinct colored rectangle with a contrasting inner block so blur/edge score is non-zero
  const svg = `<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
    <rect width="100%" height="100%" fill="rgb(${r},${g},${b})"/>
    <circle cx="${Math.round(width / 2)}" cy="${Math.round(height / 3)}" r="${Math.round(width / 4)}" fill="rgb(${255 - r},${255 - g},${255 - b})"/>
    <rect x="20" y="${Math.round(height * 0.65)}" width="${width - 40}" height="40" fill="#ffffff"/>
  </svg>`;
  return sharp(Buffer.from(svg)).png().toBuffer();
}

test("licence classifier distinguishes free reusable licences from non-free or unverified rights", () => {
  assert.equal(classifyLicence("CC BY-SA 4.0", "Jane Photographer").eligibleForRepoStorage, true);
  assert.equal(classifyLicence("CC BY 2.0", "Diego Serrano").eligibleForRepoStorage, true);
  assert.equal(classifyLicence("CC0", "").eligibleForRepoStorage, true);
  assert.equal(classifyLicence("Public domain", "").eligibleForRepoStorage, true);

  // Missing author on CC BY must not be eligible
  assert.equal(classifyLicence("CC BY 4.0", "").eligibleForRepoStorage, false);
  // NC / ND / Fair use / empty must never be eligible for repo storage
  assert.equal(classifyLicence("CC BY-NC 4.0", "Photographer").eligibleForRepoStorage, false);
  assert.equal(classifyLicence("CC BY-ND 3.0", "Photographer").eligibleForRepoStorage, false);
  assert.equal(classifyLicence("Fair use", "WWE").eligibleForRepoStorage, false);
  assert.equal(classifyLicence("", "Unknown").eligibleForRepoStorage, false);
});

test("identity matcher handles exact IDs, refuses ambiguous aliases, and rejects unknown filenames", () => {
  const identities: IdentityRecord[] = [
    { stable_id: "person-0385", name: "Cara Noir", preferred_filename: "cara-noir-portrait.webp" },
    { stable_id: "person-0638", name: "MIRAI", preferred_filename: "mirai-portrait.webp" },
    { stable_id: "person-9001", name: "Alex Mercer", preferred_filename: "alex-mercer-portrait.webp", aliases: ["The Ace"] },
    { stable_id: "person-9002", name: "Jordan Blake", preferred_filename: "jordan-blake-portrait.webp", aliases: ["The Ace"] },
  ];

  // Exact stable_id via manifest
  const m1 = matchIdentityForImport("random-upload.jpg", identities, "person-0385");
  assert.equal(m1.matched, true);
  assert.equal(m1.stable_id, "person-0385");
  assert.equal(m1.confidence, "exact_id");

  // Preferred filename stem match
  const m2 = matchIdentityForImport("cara-noir-portrait.png", identities);
  assert.equal(m2.matched, true);
  assert.equal(m2.stable_id, "person-0385");

  // Ambiguous alias must NOT silently map
  const mAmb = matchIdentityForImport("the-ace.jpg", identities);
  assert.equal(mAmb.matched, false);
  assert.equal(mAmb.ambiguous, true);
  assert.deepEqual(mAmb.candidates.sort(), ["person-9001", "person-9002"]);

  // Unknown filename rejected
  const mUnk = matchIdentityForImport("completely-unknown-wrestler.jpg", identities);
  assert.equal(mUnk.matched, false);
  assert.equal(mUnk.ambiguous, false);
});

test("safe ZIP reader blocks path traversal and duplicate entries", () => {
  const badZip = createStoredZip({
    "../escape.png": Buffer.from("nope"),
  });
  assert.throws(() => readSafeZipArchive(badZip), /Unsafe ZIP entry path/);

  const absZip = createStoredZip({
    "/etc/passwd": Buffer.from("nope"),
  });
  assert.throws(() => readSafeZipArchive(absZip), /Unsafe ZIP entry path/);

  const winZip = createStoredZip({
    "sub\\evil.png": Buffer.from("nope"),
  });
  assert.throws(() => readSafeZipArchive(winZip), /Unsafe ZIP entry path/);
});

test("bulk portrait importer supports dry-run, deduplication, failure rejection, idempotence, approval gate, and rollback", async () => {
  const workDir = mkdtempSync(join(tmpdir(), "ppw-portrait-import-test-"));
  try {
    const identities: IdentityRecord[] = [
      { stable_id: "person-0385", name: "Cara Noir", preferred_filename: "cara-noir-portrait.webp" },
      { stable_id: "person-0638", name: "MIRAI", preferred_filename: "mirai-portrait.webp" },
      { stable_id: "person-0211", name: "Aaron Wolf", preferred_filename: "aaron-wolf-portrait.webp" },
      { stable_id: "person-9001", name: "Shared One", preferred_filename: "shared-one-portrait.webp", aliases: ["Shared Alias"] },
      { stable_id: "person-9002", name: "Shared Two", preferred_filename: "shared-two-portrait.webp", aliases: ["Shared Alias"] },
    ];

    const imgCara = await makeSyntheticPng(30, 80, 180);
    const imgMirai = await makeSyntheticPng(190, 40, 90);
    const imgCaraV2 = await makeSyntheticPng(40, 140, 60);

    const manifest = [
      {
        filename: "01-cara-noir.png",
        stable_id: "person-0385",
        source_url: "https://example.org/cara",
        author: "Test Author",
        licence: "CC BY 4.0",
        rights_evidence: "SYNTHETIC_TEST",
        approved: true,
      },
    ];

    const zip1Buf = createStoredZip({
      "manifest.json": Buffer.from(JSON.stringify(manifest)),
      "01-cara-noir.png": imgCara,
      "cara-noir-portrait.png": imgMirai, // Duplicate ID for person-0385
      "mirai-portrait.png": imgCara, // Duplicate exact image bytes as Cara Noir!
      "aaron-wolf-portrait.png": Buffer.from("not-a-valid-image-bytes"), // Corrupt decode
      "shared-alias.png": imgMirai, // Ambiguous alias
      "who-is-this.png": imgMirai, // Unknown ID
      "notes.txt": Buffer.from("unsupported file"),
    });
    const zip1Path = join(workDir, "batch1.zip");
    writeFileSync(zip1Path, zip1Buf);

    const outDir = join(workDir, "out");
    const origDir = join(workDir, "originals");

    // 1. Dry-run must NOT write files
    const dryReceipt = await runBulkPortraitImport({
      zipPath: zip1Path,
      identities,
      outputDir: outDir,
      originalsDir: origDir,
      dryRun: true,
    });
    assert.equal(dryReceipt.counts.DRY_RUN_READY, 1);
    assert.equal(dryReceipt.counts.REJECTED_DUPLICATE_ID, 1);
    assert.equal(dryReceipt.counts.REJECTED_DUPLICATE_BYTES, 1);
    assert.equal(dryReceipt.counts.REJECTED_FAILED_DECODE, 1);
    assert.equal(dryReceipt.counts.REJECTED_AMBIGUOUS_ID, 1);
    assert.equal(dryReceipt.counts.REJECTED_UNKNOWN_ID, 1);
    assert.equal(dryReceipt.counts.REJECTED_UNSUPPORTED_TYPE, 1);
    assert.equal(existsSync(join(outDir, "cara-noir-portrait.webp")), false);

    // 2. Apply import
    const applyReceipt = await runBulkPortraitImport({
      zipPath: zip1Path,
      identities,
      outputDir: outDir,
      originalsDir: origDir,
      dryRun: false,
    });
    assert.equal(applyReceipt.counts.IMPORTED, 1);
    const outFile = join(outDir, "cara-noir-portrait.webp");
    assert.equal(existsSync(outFile), true);
    const insp = await inspectImageBuffer(readFileSync(outFile));
    assert.equal(insp.ok, true);
    assert.equal(insp.width, 480);
    assert.equal(insp.height, 624);
    assert.equal(insp.format, "webp");
    const v1Sha = sha256Hex(readFileSync(outFile));

    // 3. Idempotent re-run skips identical output
    const rerunReceipt = await runBulkPortraitImport({
      zipPath: zip1Path,
      identities,
      outputDir: outDir,
      originalsDir: origDir,
      dryRun: false,
    });
    assert.equal(rerunReceipt.counts.SKIPPED_IDENTICAL, 1);

    // 4. Different bytes rejected without --approve-replace
    const zip2Path = join(workDir, "batch2.zip");
    writeFileSync(zip2Path, createStoredZip({ "cara-noir-portrait.png": imgCaraV2 }));
    const blockedReceipt = await runBulkPortraitImport({
      zipPath: zip2Path,
      identities,
      outputDir: outDir,
      originalsDir: origDir,
      dryRun: false,
      approveReplace: false,
    });
    assert.equal(blockedReceipt.counts.REJECTED_EXISTS_NO_APPROVAL, 1);
    assert.equal(sha256Hex(readFileSync(outFile)), v1Sha);

    // 5. Explicit approval replaces file, and rollback restores v1 bytes
    const replaceReceipt = await runBulkPortraitImport({
      zipPath: zip2Path,
      identities,
      outputDir: outDir,
      originalsDir: origDir,
      dryRun: false,
      approveReplace: true,
    });
    assert.equal(replaceReceipt.counts.IMPORTED, 1);
    assert.notEqual(sha256Hex(readFileSync(outFile)), v1Sha);

    const rb1 = rollbackBulkImport(replaceReceipt);
    assert.equal(rb1.restored, 1);
    assert.equal(sha256Hex(readFileSync(outFile)), v1Sha);

    // 6. Contact sheet generation from synthetic output
    const sheetPath = join(workDir, "sheet.webp");
    const sheet = await generateContactSheet({
      title: "Synthetic Review Sheet",
      tiles: [{ imagePath: outFile, label: "Cara Noir", sublabel: "person-0385 · CC BY 4.0" }],
      outputPath: sheetPath,
    });
    assert.equal(sheet.tileCount, 1);
    assert.equal(existsSync(sheetPath), true);
    const sheetInsp = await inspectImageBuffer(readFileSync(sheetPath));
    assert.equal(sheetInsp.ok, true);
    assert.equal(sheetInsp.format, "webp");

    // 7. Rollback initial import removes newly created file
    const rb0 = rollbackBulkImport(applyReceipt);
    assert.equal(rb0.removed, 1);
    assert.equal(existsSync(outFile), false);
  } finally {
    rmSync(workDir, { recursive: true, force: true });
  }
});

test("ledger initialization preserves immutable 304/344/11 inventories and flags fictional/custom entries", () => {
  const ledger = loadOrInitLedger(process.cwd());
  const all = Object.values(ledger.entries);
  const missing = all.filter((e) => e.track === "missing");
  const external = all.filter((e) => e.track === "external_verify");
  const legends = all.filter((e) => e.track === "legend_restoration");

  assert.equal(missing.length, 304);
  assert.equal(external.length, 344);
  assert.equal(legends.length, 11);

  const fictional = missing.filter((e) => e.status === "FICTIONAL_CUSTOM");
  assert.equal(fictional.length, 3);
  assert.deepEqual(
    fictional.map((e) => e.name).sort(),
    ["Aria Voss", "Iziah Hunter", "Rex Rhodes"],
  );
});

test("hardened A2 candidate quality filter rejects engravings, stamps, masks-only, group shots, unrelated sports, and non-wrestling namesakes", () => {
  // Engraving / stamp / drawing
  assert.equal(
    evaluateCandidateQuality({ wrestlerName: "Valkyria", fileTitle: "Valkyrie engraving 1890.jpg", description: "Illustration", width: 600, height: 800 }).accepted,
    false,
  );
  assert.equal(
    evaluateCandidateQuality({ wrestlerName: "Angel", fileTitle: "Angel postage stamp.jpg", description: "Stamp", width: 600, height: 800 }).accepted,
    false,
  );
  // Mask without wearer
  assert.equal(
    evaluateCandidateQuality({ wrestlerName: "El Clon", fileTitle: "El Clon mask only.jpg", description: "Lucha mask display", width: 600, height: 800 }).accepted,
    false,
  );
  // Multi-person tag team / group shot
  assert.equal(
    evaluateCandidateQuality({ wrestlerName: "Matthew Jackson", fileTitle: "The Young Bucks 2024.jpg", description: "AEW tag team", width: 800, height: 600, fromVerifiedWrestlingArticle: true }).accepted,
    false,
  );
  assert.equal(
    evaluateCandidateQuality({ wrestlerName: "Isiah Kassidy", fileTitle: "Private Party AEW.jpg", description: "Tag team", width: 800, height: 600, fromVerifiedWrestlingArticle: true }).accepted,
    false,
  );
  assert.equal(
    evaluateCandidateQuality({ wrestlerName: "Jacked Jameson", fileTitle: "Iron Savages trio.jpg", description: "ROH stable", width: 800, height: 600, fromVerifiedWrestlingArticle: true }).accepted,
    false,
  );
  // Unrelated sport (NFL / college football)
  assert.equal(
    evaluateCandidateQuality({ wrestlerName: "Elijah Holyfield", fileTitle: "Elijah Holyfield Georgia Bulldogs football.jpg", description: "NCAA running back", width: 600, height: 800 }).accepted,
    false,
  );
  // Single-word name without wrestling context
  assert.equal(
    evaluateCandidateQuality({ wrestlerName: "Oskar", fileTitle: "Oskar Schindler portrait.jpg", description: "Businessman", width: 600, height: 800 }).accepted,
    false,
  );
  // Opponent-caption mismatch: photo of Daniel Garcia mentioning Isiah Kassidy in description must be rejected
  assert.equal(
    evaluateCandidateQuality({
      wrestlerName: "Isiah Kassidy",
      fileTitle: "Daniel Garcia, May 2024 03 (cropped).jpg",
      description: "AEW wrestler Daniel Garcia facing Isiah Kassidy",
      width: 600,
      height: 800,
    }).accepted,
    false,
  );
  // Genuine solo wrestling portrait passes
  assert.equal(
    evaluateCandidateQuality({ wrestlerName: "Cara Noir", fileTitle: "Cara Noir Progress Wrestling 2022.jpg", description: "British professional wrestler Cara Noir", width: 600, height: 800 }).accepted,
    true,
  );
});
