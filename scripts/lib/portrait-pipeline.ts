/**
 * MPR10.1-A Reusable Portrait Collection, Verification & Offline Bulk Import Library.
 * Offline/CLI development tooling only — no Neon/DB writes, no runtime production calls,
 * no paid AI/image services, and no automatic adoption of unapproved assets.
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from "node:fs";
import { basename, dirname, extname, join, normalize, resolve } from "node:path";
import { inflateRawSync } from "node:zlib";
import sharp from "sharp";

export type LedgerTrack = "missing" | "external_verify" | "legend_restoration";

export type LedgerStatus =
  | "PENDING"
  | "VERIFIED_EXISTING"
  | "CANDIDATE_LINK_ONLY"
  | "ELIGIBLE_LOCAL_FILE_PENDING_APPROVAL"
  | "RESTORED_PENDING_APPROVAL"
  | "NEEDS_CORRECTION"
  | "NEEDS_MANUAL"
  | "BLOCKED_SOURCE"
  | "FAILED_DECODE"
  | "AMBIGUOUS_IDENTITY"
  | "NO_ASSET"
  | "FICTIONAL_CUSTOM"
  | "OWNER_REMOVED";

export type IdentityConfidence = "exact_id" | "high" | "medium" | "low" | "ambiguous" | "none";

export interface PortraitCandidate {
  rank: number;
  source_page: string;
  image_url: string;
  file_title?: string;
  author?: string;
  licence?: string;
  rights_evidence: string;
  width?: number;
  height?: number;
  score: number;
  reason: string;
}

export interface LedgerEntry {
  stable_id: string;
  name: string;
  priority: string;
  promotion_or_status: string;
  division: string;
  preferred_filename: string;
  track: LedgerTrack;
  source_page: string;
  image_url: string;
  candidate_rank: number | null;
  width: number | null;
  height: number | null;
  bytes: number | null;
  sha256: string;
  blur_score: number | null;
  author: string;
  licence: string;
  rights_evidence: string;
  identity_confidence: IdentityConfidence;
  status: LedgerStatus;
  local_file: string;
  next_action: string;
  checked_at: string;
  notes: string;
  candidates?: PortraitCandidate[];
}

export interface PortraitLedger {
  schemaVersion: 1;
  assignment: "MPR10.1-A";
  updatedAt: string;
  sourceInventories: {
    missingCsv: string;
    externalCsv: string;
    legendCsv: string;
  };
  entries: Record<string, LedgerEntry>;
}

export interface ImageInspection {
  ok: boolean;
  width?: number;
  height?: number;
  format?: string;
  hasAlpha?: boolean;
  bytes: number;
  sha256: string;
  blurScore?: number;
  aspectRatio?: number;
  error?: string;
}

export interface LicenceClassification {
  eligibleForRepoStorage: boolean;
  normalizedLicence: string;
  rightsEvidence: string;
}

export interface IdentityRecord {
  stable_id: string;
  name: string;
  preferred_filename: string;
  aliases?: string[];
}

export interface IdentityMatchResult {
  matched: boolean;
  ambiguous: boolean;
  stable_id?: string;
  confidence: IdentityConfidence;
  candidates: string[];
  reason: string;
}

export interface SafeZipLimits {
  maxArchiveBytes?: number;
  maxEntries?: number;
  maxSingleFileBytes?: number;
  maxTotalUncompressedBytes?: number;
  maxCompressionRatio?: number;
}

export interface BulkImportManifestItem {
  filename: string;
  stable_id?: string;
  source_url?: string;
  author?: string;
  licence?: string;
  rights_evidence?: string;
  approved?: boolean;
}

export interface BulkImportItemResult {
  zipPath: string;
  stable_id: string | null;
  preferred_filename: string | null;
  status:
    | "IMPORTED"
    | "DRY_RUN_READY"
    | "SKIPPED_IDENTICAL"
    | "REJECTED_UNKNOWN_ID"
    | "REJECTED_AMBIGUOUS_ID"
    | "REJECTED_DUPLICATE_ID"
    | "REJECTED_DUPLICATE_BYTES"
    | "REJECTED_EXISTS_NO_APPROVAL"
    | "REJECTED_FAILED_DECODE"
    | "REJECTED_UNSUPPORTED_TYPE";
  outputPath?: string;
  originalBackupPath?: string;
  sourceSha256?: string;
  outputSha256?: string;
  width?: number;
  height?: number;
  outputBytes?: number;
  source_url?: string;
  author?: string;
  licence?: string;
  rights_evidence?: string;
  approved?: boolean;
  reason: string;
}

export interface BulkImportReceipt {
  schemaVersion: 1;
  timestamp: string;
  zipPath: string;
  zipSha256: string;
  dryRun: boolean;
  approveReplace: boolean;
  outputDir: string;
  originalsDir: string;
  counts: Record<string, number>;
  items: BulkImportItemResult[];
  rollbackRecords: Array<{
    outputPath: string;
    existedBefore: boolean;
    previousBackupPath?: string;
  }>;
}

export const PORTRAIT_TARGET_WIDTH = 480;
export const PORTRAIT_TARGET_HEIGHT = 624;

export function sha256Hex(buf: Buffer | string): string {
  return createHash("sha256").update(buf).digest("hex");
}

export function normalizeNameKey(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase()
    .replace(/[‘’`"]/g, "'")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function normalizeStemKey(filename: string): string {
  const base = basename(filename, extname(filename));
  return normalizeNameKey(base.replace(/-portrait$/i, ""));
}

/** RFC 4180 CSV parser supporting quoted fields, escaped quotes and multiline values. */
export function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  const src = text.replace(/^\uFEFF/, "");

  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\r") {
      if (src[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else if (ch === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  if (rows.length === 0) return [];
  const header = rows[0].map((h) => h.trim());
  const out: Record<string, string>[] = [];
  for (let r = 1; r < rows.length; r++) {
    const cells = rows[r];
    if (cells.length === 1 && cells[0].trim() === "") continue;
    const obj: Record<string, string> = {};
    for (let c = 0; c < header.length; c++) {
      obj[header[c]] = cells[c] ?? "";
    }
    out.push(obj);
  }
  return out;
}

export interface CandidateQualityCheck {
  accepted: boolean;
  reason: string;
}

const REJECTED_MEDIA_PATTERNS: Array<{ re: RegExp; reason: string }> = [
  { re: /\b(engraving|etching|woodcut|lithograph|stamp|postage|coin|medal)\b/i, reason: "Rejected engraving/stamp/illustration" },
  { re: /\b(drawing|painting|illustration|sketch|cartoon|caricature|mural|statue|sculpture|bust|graffiti)\b/i, reason: "Rejected artwork/drawing/statue" },
  { re: /\b(action figure|figurine|funko|plush|doll|toy|merchandise|t-shirt|shirt design)\b/i, reason: "Rejected merchandise/figurine" },
  { re: /\b(logo|icon|flag|belt|championship title|poster|flyer|banner|ticket|arena|stadium|signature|autograph)\b/i, reason: "Rejected non-portrait graphic/venue/logo" },
  { re: /\.(svg|gif|ogg|webm|pdf|tif|tiff)$/i, reason: "Rejected unsupported/vector file extension" },
  { re: /\b(mask only|lucha mask|empty mask|mascara de)\b/i, reason: "Rejected mask without wearer" },
];

const MULTI_PERSON_PATTERNS: Array<{ re: RegExp; reason: string }> = [
  { re: /\b(tag team|young bucks|private party|iron savages|bollywood boyz|singh brothers|motors? city|street profits|viking raiders)\b/i, reason: "Rejected multi-person tag team / group photo" },
  { re: /\b(vs\.?|versus|with|and|&|trio|stable|faction|crew|family|brothers|boyz|boys)\b/i, reason: "Rejected multi-person / match / group photo" },
];

const UNRELATED_SPORT_PATTERNS: Array<{ re: RegExp; reason: string }> = [
  { re: /\b(nfl|football|ncaa|quarterback|running back|linebacker|wide receiver|georgia bulldogs|philadelphia eagles|carolina panthers|cincinnati bengals|baseball|mlb|nba|basketball|soccer|fifa|nhl|hockey)\b/i, reason: "Rejected unrelated non-wrestling sport photo" },
];

const WRESTLING_CONTEXT_RE =
  /\b(wrestl\w*|luchador\w*|joshi|wwe|nxt|aew|njpw|stardom|tna|impact wrestling|cmll|roh|ring of honor|new japan|all elite|gcw|revpro|progress|pwg|marigold|dragongate|ddt|noah|ajpw|mlw|nwa|ecw|wcw|pro wrestling|manager|ring)\b/i;

/**
 * Hardened candidate filter (MPR10.1-A2) preventing acceptance of engravings,
 * stamps, drawings, masks without wearer, multi-person group photos, unrelated
 * sports, undersized files, or single-word non-wrestling namesakes.
 */
export function evaluateCandidateQuality(opts: {
  wrestlerName: string;
  fileTitle: string;
  description?: string;
  width?: number;
  height?: number;
  fromVerifiedWrestlingArticle?: boolean;
}): CandidateQualityCheck {
  const title = opts.fileTitle || "";
  const desc = opts.description || "";
  const combined = `${title} ${desc}`;

  if ((opts.width !== undefined && opts.width < 200) || (opts.height !== undefined && opts.height < 200)) {
    return { accepted: false, reason: `Rejected undersized image (${opts.width}x${opts.height})` };
  }

  for (const p of REJECTED_MEDIA_PATTERNS) {
    if (p.re.test(combined)) return { accepted: false, reason: p.reason };
  }
  for (const p of UNRELATED_SPORT_PATTERNS) {
    if (p.re.test(combined)) return { accepted: false, reason: p.reason };
  }
  for (const p of MULTI_PERSON_PATTERNS) {
    // Allow "&" or "and" only if it is part of the wrestler's own name
    if (p.re.test(title) && !p.re.test(opts.wrestlerName)) {
      return { accepted: false, reason: p.reason };
    }
  }

  const nameTokens = normalizeNameKey(opts.wrestlerName)
    .split(" ")
    .filter((t) => t.length >= 2);
  const normTitle = normalizeNameKey(title);
  const hasWrestling = Boolean(opts.fromVerifiedWrestlingArticle) || WRESTLING_CONTEXT_RE.test(combined);

  if (!hasWrestling) {
    return { accepted: false, reason: "Rejected: missing verified wrestling context" };
  }
  if (!opts.fromVerifiedWrestlingArticle) {
    if (nameTokens.length === 0) {
      return { accepted: false, reason: "Rejected: empty wrestler name" };
    }
    const allTokensMatchTitle = nameTokens.every((t) => normTitle.includes(t));
    if (!allTokensMatchTitle) {
      return { accepted: false, reason: "Rejected: wrestler name not confirmed in file title (prevents opponent-caption mismatch)" };
    }
    if (nameTokens.length === 1 && !WRESTLING_CONTEXT_RE.test(combined)) {
      return { accepted: false, reason: "Rejected: single-word name requires explicit wrestling context" };
    }
  }

  return { accepted: true, reason: "Passed A2 quality and identity checks" };
}

export function formatCsv(headers: string[], rows: Record<string, unknown>[]): string {
  const esc = (v: unknown): string => {
    const s = v === null || v === undefined ? "" : String(v);
    return `"${s.replace(/"/g, '""')}"`;
  };
  const lines = [headers.map(esc).join(",")];
  for (const row of rows) {
    lines.push(headers.map((h) => esc(row[h])).join(","));
  }
  return lines.join("\n") + "\n";
}

/**
 * Strictly classify Wikimedia Commons / source licences.
 * Only commercially reusable free licences (CC0, CC BY, CC BY-SA, verified Public Domain)
 * are eligible for local staged storage pending owner approval.
 */
export function classifyLicence(rawLicence: string, rawAuthor = ""): LicenceClassification {
  const cleaned = rawLicence.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  const compact = cleaned.toLowerCase();
  const hasAuthor = rawAuthor.replace(/<[^>]*>/g, " ").trim().length > 0;

  if (!cleaned) {
    return {
      eligibleForRepoStorage: false,
      normalizedLicence: "",
      rightsEvidence: "UNVERIFIED_RIGHTS_REFERENCE_ONLY",
    };
  }

  // Explicitly reject non-commercial, no-derivatives, fair use, or copyrighted restrictions
  if (
    compact.includes("nc") ||
    compact.includes("nd") ||
    compact.includes("non-commercial") ||
    compact.includes("fair use") ||
    compact.includes("non-free") ||
    compact.includes("copyrighted") ||
    compact.includes("all rights reserved")
  ) {
    return {
      eligibleForRepoStorage: false,
      normalizedLicence: cleaned,
      rightsEvidence: `RESTRICTED_OR_NON_FREE:${cleaned}`,
    };
  }

  if (/^cc0\b/i.test(cleaned) || compact.includes("cc-zero") || compact === "public domain" || /^pd[- ]/i.test(cleaned)) {
    return {
      eligibleForRepoStorage: true,
      normalizedLicence: compact.includes("cc0") || compact.includes("cc-zero") ? "CC0" : "Public domain",
      rightsEvidence: `COMMONS_FREE_LICENCE:${cleaned}`,
    };
  }

  const ccMatch = cleaned.match(/^CC[\s-]?BY(?:[\s-]?SA)?[\s-]?(2\.0|2\.5|3\.0|4\.0)/i);
  if (ccMatch) {
    const isSa = /sa/i.test(ccMatch[0]);
    const ver = ccMatch[1];
    const norm = `CC BY${isSa ? "-SA" : ""} ${ver}`;
    if (!hasAuthor) {
      return {
        eligibleForRepoStorage: false,
        normalizedLicence: norm,
        rightsEvidence: "MISSING_ATTRIBUTION_AUTHOR",
      };
    }
    return {
      eligibleForRepoStorage: true,
      normalizedLicence: norm,
      rightsEvidence: `COMMONS_FREE_LICENCE:${norm}`,
    };
  }

  return {
    eligibleForRepoStorage: false,
    normalizedLicence: cleaned,
    rightsEvidence: `UNVERIFIED_LICENCE:${cleaned}`,
  };
}

/**
 * Decode an image buffer with sharp, verify dimensions, and compute a deterministic
 * edge-gradient sharpness proxy (higher = sharper, < 4 typically very blurry/flat).
 */
export async function inspectImageBuffer(buf: Buffer): Promise<ImageInspection> {
  const sha256 = sha256Hex(buf);
  if (!buf || buf.length < 32) {
    return { ok: false, bytes: buf?.length ?? 0, sha256, error: "Buffer too small to be a valid image" };
  }
  try {
    const img = sharp(buf, { failOn: "error" });
    const meta = await img.metadata();
    if (!meta.width || !meta.height || !meta.format) {
      return { ok: false, bytes: buf.length, sha256, error: "Missing image dimensions or format" };
    }
    // Force full decode + compute edge gradient sharpness proxy on 160px grayscale thumbnail
    const thumb = await sharp(buf, { failOn: "error" })
      .resize(160, 160, { fit: "inside", withoutEnlargement: true })
      .greyscale()
      .raw()
      .toBuffer({ resolveWithObject: true });

    const { data, info } = thumb;
    let gradSum = 0;
    let count = 0;
    for (let y = 1; y < info.height - 1; y++) {
      for (let x = 1; x < info.width - 1; x++) {
        const idx = y * info.width + x;
        const gx = Math.abs(data[idx + 1] - data[idx - 1]);
        const gy = Math.abs(data[idx + info.width] - data[idx - info.width]);
        gradSum += gx + gy;
        count++;
      }
    }
    const blurScore = count > 0 ? Number((gradSum / count).toFixed(2)) : 0;
    const aspectRatio = Number((meta.width / meta.height).toFixed(3));
    return {
      ok: true,
      width: meta.width,
      height: meta.height,
      format: meta.format,
      hasAlpha: Boolean(meta.hasAlpha),
      bytes: buf.length,
      sha256,
      blurScore,
      aspectRatio,
    };
  } catch (err) {
    return {
      ok: false,
      bytes: buf.length,
      sha256,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

/**
 * Convert an image buffer to bounded mobile portrait WebP (480x624) without stretching
 * or slicing off the top of the subject's head. Preserves alpha when present.
 */
export async function convertToPortraitWebP(
  buf: Buffer,
  targetWidth = PORTRAIT_TARGET_WIDTH,
  targetHeight = PORTRAIT_TARGET_HEIGHT,
): Promise<{ buffer: Buffer; width: number; height: number; sha256: string }> {
  const meta = await sharp(buf, { failOn: "error" }).metadata();
  const w = meta.width ?? targetWidth;
  const h = meta.height ?? targetHeight;
  // For portrait/square photos, anchor near top ("north") so faces/heads stay intact.
  // For wide landscape photos, use attention cropping to locate the subject.
  const position = w > h * 1.25 ? sharp.strategy.attention : "north";
  const out = await sharp(buf, { failOn: "error" })
    .rotate()
    .resize(targetWidth, targetHeight, {
      fit: "cover",
      position,
      withoutEnlargement: false,
    })
    .webp({ quality: 84, alphaQuality: 90, effort: 4 })
    .toBuffer();

  return {
    buffer: out,
    width: targetWidth,
    height: targetHeight,
    sha256: sha256Hex(out),
  };
}

/**
 * Safe identity matcher for bulk imports.
 * Never silently maps an ambiguous alias or unmatched filename.
 */
export function matchIdentityForImport(
  filename: string,
  identities: IdentityRecord[],
  explicitStableId?: string,
  explicitAliasMap?: Record<string, string[]>,
): IdentityMatchResult {
  const byId = new Map<string, IdentityRecord>();
  const byPreferredStem = new Map<string, IdentityRecord[]>();
  const byName = new Map<string, IdentityRecord[]>();

  for (const id of identities) {
    byId.set(id.stable_id, id);
    const pStem = normalizeStemKey(id.preferred_filename);
    if (pStem) {
      const list = byPreferredStem.get(pStem) ?? [];
      list.push(id);
      byPreferredStem.set(pStem, list);
    }
    const nKey = normalizeNameKey(id.name);
    if (nKey) {
      const list = byName.get(nKey) ?? [];
      list.push(id);
      byName.set(nKey, list);
    }
    for (const alias of id.aliases ?? []) {
      const aKey = normalizeNameKey(alias);
      if (!aKey) continue;
      const list = byName.get(aKey) ?? [];
      if (!list.some((x) => x.stable_id === id.stable_id)) list.push(id);
      byName.set(aKey, list);
    }
  }

  // 1. Explicit stable_id in manifest
  if (explicitStableId) {
    const found = byId.get(explicitStableId.trim());
    if (found) {
      return {
        matched: true,
        ambiguous: false,
        stable_id: found.stable_id,
        confidence: "exact_id",
        candidates: [found.stable_id],
        reason: "Matched explicit manifest stable_id",
      };
    }
    return {
      matched: false,
      ambiguous: false,
      confidence: "none",
      candidates: [],
      reason: `Unknown explicit stable_id: ${explicitStableId}`,
    };
  }

  // 2. Exact stem matching stable_id directly (e.g., person-0385.jpg)
  const rawStem = basename(filename, extname(filename)).trim();
  if (byId.has(rawStem)) {
    return {
      matched: true,
      ambiguous: false,
      stable_id: rawStem,
      confidence: "exact_id",
      candidates: [rawStem],
      reason: "Matched filename stem to stable_id",
    };
  }

  const stemKey = normalizeStemKey(filename);
  if (!stemKey) {
    return {
      matched: false,
      ambiguous: false,
      confidence: "none",
      candidates: [],
      reason: "Empty filename stem",
    };
  }

  // 3. Preferred filename stem match
  const prefMatches = byPreferredStem.get(stemKey) ?? [];
  if (prefMatches.length === 1) {
    return {
      matched: true,
      ambiguous: false,
      stable_id: prefMatches[0].stable_id,
      confidence: "high",
      candidates: [prefMatches[0].stable_id],
      reason: "Matched preferred_filename stem",
    };
  }
  if (prefMatches.length > 1) {
    return {
      matched: false,
      ambiguous: true,
      confidence: "ambiguous",
      candidates: prefMatches.map((x) => x.stable_id),
      reason: `Ambiguous preferred_filename stem "${stemKey}" matches ${prefMatches.length} identities`,
    };
  }

  // 4. Normalized name / identity alias match
  const nameMatches = byName.get(stemKey) ?? [];
  if (nameMatches.length === 1) {
    return {
      matched: true,
      ambiguous: false,
      stable_id: nameMatches[0].stable_id,
      confidence: "high",
      candidates: [nameMatches[0].stable_id],
      reason: "Matched normalized identity name",
    };
  }
  if (nameMatches.length > 1) {
    return {
      matched: false,
      ambiguous: true,
      confidence: "ambiguous",
      candidates: nameMatches.map((x) => x.stable_id),
      reason: `Ambiguous name "${stemKey}" matches ${nameMatches.length} identities`,
    };
  }

  // 5. Explicit external alias map (only unambiguous known IDs)
  if (explicitAliasMap) {
    const aliasIds = (explicitAliasMap[stemKey] ?? []).filter((id) => byId.has(id));
    if (aliasIds.length === 1) {
      return {
        matched: true,
        ambiguous: false,
        stable_id: aliasIds[0],
        confidence: "medium",
        candidates: aliasIds,
        reason: "Matched explicit known alias",
      };
    }
    if (aliasIds.length > 1) {
      return {
        matched: false,
        ambiguous: true,
        confidence: "ambiguous",
        candidates: aliasIds,
        reason: `Ambiguous alias "${stemKey}" maps to ${aliasIds.length} identities`,
      };
    }
  }

  return {
    matched: false,
    ambiguous: false,
    confidence: "none",
    candidates: [],
    reason: `No identity match for "${filename}"`,
  };
}

/**
 * Pure-Node safe ZIP reader (Stored method 0 and Deflate method 8) with path-traversal,
 * size, entry-count, and zip-bomb ratio protections.
 */
export function readSafeZipArchive(input: Buffer, limits: SafeZipLimits = {}): Map<string, Buffer> {
  const maxArchiveBytes = limits.maxArchiveBytes ?? 100 * 1024 * 1024;
  const maxEntries = limits.maxEntries ?? 250;
  const maxSingleFileBytes = limits.maxSingleFileBytes ?? 15 * 1024 * 1024;
  const maxTotalUncompressedBytes = limits.maxTotalUncompressedBytes ?? 150 * 1024 * 1024;
  const maxCompressionRatio = limits.maxCompressionRatio ?? 50;

  if (input.length > maxArchiveBytes) {
    throw new Error(`Archive exceeds max size (${input.length} > ${maxArchiveBytes})`);
  }

  const eocdSig = 0x06054b50;
  let eocdOffset = -1;
  for (let i = input.length - 22; i >= Math.max(0, input.length - 65557); i--) {
    if (input.readUInt32LE(i) === eocdSig) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset < 0) throw new Error("Invalid ZIP: missing central directory signature");

  const totalEntries = input.readUInt16LE(eocdOffset + 10);
  let cdOffset = input.readUInt32LE(eocdOffset + 16);
  if (totalEntries > maxEntries) {
    throw new Error(`Archive exceeds max entries (${totalEntries} > ${maxEntries})`);
  }

  const entries = new Map<string, Buffer>();
  let totalUncompressed = 0;

  for (let n = 0; n < totalEntries; n++) {
    if (cdOffset + 46 > input.length || input.readUInt32LE(cdOffset) !== 0x02014b50) {
      throw new Error("Corrupt ZIP central directory header");
    }
    const method = input.readUInt16LE(cdOffset + 10);
    const packedSize = input.readUInt32LE(cdOffset + 20);
    const uncompressedSize = input.readUInt32LE(cdOffset + 24);
    const nameLen = input.readUInt16LE(cdOffset + 28);
    const extraLen = input.readUInt16LE(cdOffset + 30);
    const commentLen = input.readUInt16LE(cdOffset + 32);
    const localHeaderOffset = input.readUInt32LE(cdOffset + 42);
    const rawName = input.subarray(cdOffset + 46, cdOffset + 46 + nameLen).toString("utf8");
    cdOffset += 46 + nameLen + extraLen + commentLen;

    // Skip directory entries and macOS resource forks
    if (rawName.endsWith("/")) continue;
    if (rawName.startsWith("__MACOSX/") || basename(rawName).startsWith("._")) continue;

    // Path traversal & unsafe path protection
    if (
      rawName.includes("..") ||
      rawName.startsWith("/") ||
      rawName.includes("\\") ||
      rawName.includes("\0") ||
      /^[a-zA-Z]:/.test(rawName)
    ) {
      throw new Error(`Unsafe ZIP entry path rejected: ${rawName}`);
    }
    if (entries.has(rawName)) {
      throw new Error(`Duplicate ZIP entry path rejected: ${rawName}`);
    }
    if (uncompressedSize > maxSingleFileBytes) {
      throw new Error(`ZIP entry exceeds single-file limit: ${rawName}`);
    }
    if (packedSize > 0 && uncompressedSize / packedSize > maxCompressionRatio && uncompressedSize > 1024 * 1024) {
      throw new Error(`Suspicious compression ratio (zip bomb guard): ${rawName}`);
    }
    totalUncompressed += uncompressedSize;
    if (totalUncompressed > maxTotalUncompressedBytes) {
      throw new Error("ZIP exceeds total uncompressed size limit");
    }
    if (localHeaderOffset + 30 > input.length || input.readUInt32LE(localHeaderOffset) !== 0x04034b50) {
      throw new Error(`Corrupt local file header: ${rawName}`);
    }
    const localNameLen = input.readUInt16LE(localHeaderOffset + 26);
    const localExtraLen = input.readUInt16LE(localHeaderOffset + 28);
    const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
    if (dataStart + packedSize > input.length) {
      throw new Error(`Truncated ZIP entry: ${rawName}`);
    }

    const slice = input.subarray(dataStart, dataStart + packedSize);
    let data: Buffer;
    if (method === 0) {
      data = Buffer.from(slice);
    } else if (method === 8) {
      data = inflateRawSync(slice);
    } else {
      throw new Error(`Unsupported ZIP compression method ${method} for ${rawName}`);
    }
    if (data.length !== uncompressedSize) {
      throw new Error(`Size mismatch after extracting ${rawName}: expected ${uncompressedSize}, got ${data.length}`);
    }
    entries.set(rawName, data);
  }

  return entries;
}

/**
 * Create a minimal valid ZIP archive (Stored method 0) — useful for deterministic testing and packaging.
 */
export function createStoredZip(files: Record<string, Buffer>): Buffer {
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;

  const crcTable = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crcTable[i] = c >>> 0;
  }
  const crc32 = (b: Buffer): number => {
    let c = 0xffffffff;
    for (let i = 0; i < b.length; i++) c = crcTable[(c ^ b[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };

  const names = Object.keys(files);
  for (const name of names) {
    const data = files[name];
    const nameBuf = Buffer.from(name, "utf8");
    const crc = crc32(data);

    const local = Buffer.alloc(30 + nameBuf.length);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0, 6);
    local.writeUInt16LE(0, 8); // stored
    local.writeUInt16LE(0, 10);
    local.writeUInt16LE(0, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    local.writeUInt16LE(0, 28);
    nameBuf.copy(local, 30);

    const central = Buffer.alloc(46 + nameBuf.length);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0, 8);
    central.writeUInt16LE(0, 10);
    central.writeUInt16LE(0, 12);
    central.writeUInt16LE(0, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(data.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt16LE(0, 30);
    central.writeUInt16LE(0, 32);
    central.writeUInt16LE(0, 34);
    central.writeUInt16LE(0, 36);
    central.writeUInt32LE(0, 38);
    central.writeUInt32LE(offset, 42);
    nameBuf.copy(central, 46);

    localParts.push(local, data);
    centralParts.push(central);
    offset += local.length + data.length;
  }

  const centralBuf = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(names.length, 8);
  eocd.writeUInt16LE(names.length, 10);
  eocd.writeUInt32LE(centralBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralBuf, eocd]);
}

const IMAGE_EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".webp"]);

/**
 * Offline bulk portrait importer for owner-approved or staged ZIP batches.
 * Supports dry-run, idempotent incremental runs, explicit replacement approval,
 * original retention outside the live bundle, and rollback.
 */
export async function runBulkPortraitImport(opts: {
  zipPath: string;
  identities: IdentityRecord[];
  outputDir: string;
  originalsDir: string;
  dryRun?: boolean;
  approveReplace?: boolean;
  explicitAliasMap?: Record<string, string[]>;
}): Promise<BulkImportReceipt> {
  const dryRun = Boolean(opts.dryRun);
  const approveReplace = Boolean(opts.approveReplace);
  const zipBuf = readFileSync(opts.zipPath);
  const zipSha256 = sha256Hex(zipBuf);
  const entries = readSafeZipArchive(zipBuf);

  // Parse optional manifest.json or manifest.csv
  const manifestByFilename = new Map<string, BulkImportManifestItem>();
  for (const [entryPath, data] of entries) {
    const base = basename(entryPath).toLowerCase();
    if (base === "manifest.json") {
      const parsed = JSON.parse(data.toString("utf8")) as BulkImportManifestItem[];
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          if (item.filename) manifestByFilename.set(item.filename, item);
        }
      }
    } else if (base === "manifest.csv") {
      const rows = parseCsv(data.toString("utf8"));
      for (const r of rows) {
        if (!r.filename) continue;
        manifestByFilename.set(r.filename, {
          filename: r.filename,
          stable_id: r.stable_id || undefined,
          source_url: r.source_url || undefined,
          author: r.author || undefined,
          licence: r.licence || undefined,
          rights_evidence: r.rights_evidence || undefined,
          approved: r.approved === "true" || r.approved === "1",
        });
      }
    }
  }

  const idByStable = new Map(opts.identities.map((i) => [i.stable_id, i]));
  const seenStableIds = new Set<string>();
  const seenByteHashes = new Map<string, string>();
  const items: BulkImportItemResult[] = [];
  const rollbackRecords: BulkImportReceipt["rollbackRecords"] = [];

  if (!dryRun) {
    mkdirSync(opts.outputDir, { recursive: true });
    mkdirSync(opts.originalsDir, { recursive: true });
  }

  for (const [entryPath, data] of [...entries.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    const base = basename(entryPath);
    const ext = extname(base).toLowerCase();
    if (base.toLowerCase() === "manifest.json" || base.toLowerCase() === "manifest.csv") continue;

    if (!IMAGE_EXTENSIONS.has(ext)) {
      items.push({
        zipPath: entryPath,
        stable_id: null,
        preferred_filename: null,
        status: "REJECTED_UNSUPPORTED_TYPE",
        reason: `Unsupported file extension "${ext}"`,
      });
      continue;
    }

    const meta = manifestByFilename.get(entryPath) ?? manifestByFilename.get(base);
    const match = matchIdentityForImport(base, opts.identities, meta?.stable_id, opts.explicitAliasMap);
    if (match.ambiguous) {
      items.push({
        zipPath: entryPath,
        stable_id: null,
        preferred_filename: null,
        status: "REJECTED_AMBIGUOUS_ID",
        reason: match.reason,
      });
      continue;
    }
    if (!match.matched || !match.stable_id) {
      items.push({
        zipPath: entryPath,
        stable_id: null,
        preferred_filename: null,
        status: "REJECTED_UNKNOWN_ID",
        reason: match.reason,
      });
      continue;
    }

    if (seenStableIds.has(match.stable_id)) {
      items.push({
        zipPath: entryPath,
        stable_id: match.stable_id,
        preferred_filename: idByStable.get(match.stable_id)?.preferred_filename ?? null,
        status: "REJECTED_DUPLICATE_ID",
        reason: `Duplicate identity "${match.stable_id}" in the same ZIP batch`,
      });
      continue;
    }

    const inspection = await inspectImageBuffer(data);
    if (!inspection.ok) {
      items.push({
        zipPath: entryPath,
        stable_id: match.stable_id,
        preferred_filename: idByStable.get(match.stable_id)?.preferred_filename ?? null,
        status: "REJECTED_FAILED_DECODE",
        sourceSha256: inspection.sha256,
        reason: `Image decode failed: ${inspection.error ?? "unknown error"}`,
      });
      continue;
    }

    const priorByteOwner = seenByteHashes.get(inspection.sha256);
    if (priorByteOwner) {
      items.push({
        zipPath: entryPath,
        stable_id: match.stable_id,
        preferred_filename: idByStable.get(match.stable_id)?.preferred_filename ?? null,
        status: "REJECTED_DUPLICATE_BYTES",
        sourceSha256: inspection.sha256,
        reason: `Exact duplicate image bytes already used by ${priorByteOwner}`,
      });
      continue;
    }

    seenStableIds.add(match.stable_id);
    seenByteHashes.set(inspection.sha256, match.stable_id);

    const record = idByStable.get(match.stable_id)!;
    const outputFile = join(opts.outputDir, record.preferred_filename);
    const converted = await convertToPortraitWebP(data);

    if (existsSync(outputFile)) {
      const existingSha = sha256Hex(readFileSync(outputFile));
      if (existingSha === converted.sha256) {
        items.push({
          zipPath: entryPath,
          stable_id: match.stable_id,
          preferred_filename: record.preferred_filename,
          status: "SKIPPED_IDENTICAL",
          outputPath: outputFile,
          sourceSha256: inspection.sha256,
          outputSha256: converted.sha256,
          width: converted.width,
          height: converted.height,
          outputBytes: converted.buffer.length,
          source_url: meta?.source_url,
          author: meta?.author,
          licence: meta?.licence,
          rights_evidence: meta?.rights_evidence,
          approved: meta?.approved,
          reason: "Identical output WebP already exists (idempotent skip)",
        });
        continue;
      }
      if (!approveReplace) {
        items.push({
          zipPath: entryPath,
          stable_id: match.stable_id,
          preferred_filename: record.preferred_filename,
          status: "REJECTED_EXISTS_NO_APPROVAL",
          outputPath: outputFile,
          sourceSha256: inspection.sha256,
          outputSha256: converted.sha256,
          reason: "Target portrait already exists and --approve-replace was not set",
        });
        continue;
      }
    }

    const originalOutPath = join(opts.originalsDir, `${match.stable_id.replace(/[^a-zA-Z0-9._-]/g, "_")}${ext}`);
    if (dryRun) {
      items.push({
        zipPath: entryPath,
        stable_id: match.stable_id,
        preferred_filename: record.preferred_filename,
        status: "DRY_RUN_READY",
        outputPath: outputFile,
        originalBackupPath: originalOutPath,
        sourceSha256: inspection.sha256,
        outputSha256: converted.sha256,
        width: converted.width,
        height: converted.height,
        outputBytes: converted.buffer.length,
        source_url: meta?.source_url,
        author: meta?.author,
        licence: meta?.licence,
        rights_evidence: meta?.rights_evidence,
        approved: meta?.approved,
        reason: "Validated in dry-run; ready for import",
      });
      continue;
    }

    const existedBefore = existsSync(outputFile);
    let previousBackupPath: string | undefined;
    if (existedBefore) {
      previousBackupPath = `${outputFile}.pre-import-${Date.now()}.bak`;
      renameSync(outputFile, previousBackupPath);
    }
    writeFileSync(outputFile, converted.buffer);
    writeFileSync(originalOutPath, data);
    rollbackRecords.push({ outputPath: outputFile, existedBefore, previousBackupPath });

    items.push({
      zipPath: entryPath,
      stable_id: match.stable_id,
      preferred_filename: record.preferred_filename,
      status: "IMPORTED",
      outputPath: outputFile,
      originalBackupPath: originalOutPath,
      sourceSha256: inspection.sha256,
      outputSha256: converted.sha256,
      width: converted.width,
      height: converted.height,
      outputBytes: converted.buffer.length,
      source_url: meta?.source_url,
      author: meta?.author,
      licence: meta?.licence,
      rights_evidence: meta?.rights_evidence,
      approved: meta?.approved,
      reason: existedBefore ? "Replaced existing portrait with explicit approval" : "Imported new portrait WebP",
    });
  }

  const counts: Record<string, number> = {};
  for (const item of items) {
    counts[item.status] = (counts[item.status] ?? 0) + 1;
  }

  return {
    schemaVersion: 1,
    timestamp: new Date().toISOString(),
    zipPath: opts.zipPath,
    zipSha256,
    dryRun,
    approveReplace,
    outputDir: opts.outputDir,
    originalsDir: opts.originalsDir,
    counts,
    items,
    rollbackRecords,
  };
}

export function rollbackBulkImport(receipt: BulkImportReceipt): { restored: number; removed: number } {
  let restored = 0;
  let removed = 0;
  for (const rec of receipt.rollbackRecords) {
    if (rec.existedBefore && rec.previousBackupPath && existsSync(rec.previousBackupPath)) {
      renameSync(rec.previousBackupPath, rec.outputPath);
      restored++;
    } else if (!rec.existedBefore && existsSync(rec.outputPath)) {
      unlinkSync(rec.outputPath);
      removed++;
    }
  }
  return { restored, removed };
}

function escapeXml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/**
 * Render a clean labeled contact sheet (WebP) from actual local image files.
 */
export async function generateContactSheet(opts: {
  title: string;
  tiles: Array<{ imagePath: string; label: string; sublabel: string; badge?: string }>;
  outputPath: string;
  columns?: number;
}): Promise<{ width: number; height: number; tileCount: number; sha256: string }> {
  const cols = opts.columns ?? 5;
  const tileW = 200;
  const imgH = 240;
  const captionH = 48;
  const tileH = imgH + captionH;
  const pad = 12;
  const headerH = 44;
  const rows = Math.max(1, Math.ceil(opts.tiles.length / cols));
  const sheetW = cols * tileW + (cols + 1) * pad;
  const sheetH = headerH + rows * tileH + (rows + 1) * pad;

  const composites: sharp.OverlayOptions[] = [];
  const headerSvg = Buffer.from(
    `<svg width="${sheetW}" height="${headerH}" xmlns="http://www.w3.org/2000/svg">
      <rect width="100%" height="100%" fill="#0f172a"/>
      <text x="16" y="28" fill="#f8fafc" font-family="DejaVu Sans, Arial, sans-serif" font-size="16" font-weight="bold">${escapeXml(opts.title)} (${opts.tiles.length})</text>
    </svg>`,
  );
  composites.push({ input: headerSvg, left: 0, top: 0 });

  for (let i = 0; i < opts.tiles.length; i++) {
    const t = opts.tiles[i];
    const col = i % cols;
    const row = Math.floor(i / cols);
    const left = pad + col * (tileW + pad);
    const top = headerH + pad + row * (tileH + pad);

    if (existsSync(t.imagePath)) {
      try {
        const resized = await sharp(t.imagePath)
          .resize(tileW, imgH, { fit: "cover", position: "north" })
          .png()
          .toBuffer();
        composites.push({ input: resized, left, top });
      } catch {
        // Fallback placeholder tile if decode fails
      }
    }

    const capSvg = Buffer.from(
      `<svg width="${tileW}" height="${captionH}" xmlns="http://www.w3.org/2000/svg">
        <rect width="100%" height="100%" fill="#1e293b"/>
        <text x="6" y="18" fill="#f8fafc" font-family="DejaVu Sans, Arial, sans-serif" font-size="12" font-weight="bold">${escapeXml(t.label.slice(0, 26))}</text>
        <text x="6" y="34" fill="#94a3b8" font-family="DejaVu Sans, Arial, sans-serif" font-size="10">${escapeXml(t.sublabel.slice(0, 32))}</text>
      </svg>`,
    );
    composites.push({ input: capSvg, left, top: top + imgH });
  }

  mkdirSync(dirname(opts.outputPath), { recursive: true });
  const out = await sharp({
    create: {
      width: sheetW,
      height: sheetH,
      channels: 4,
      background: { r: 15, g: 23, b: 42, alpha: 1 },
    },
  })
    .composite(composites)
    .webp({ quality: 82 })
    .toBuffer();

  writeFileSync(opts.outputPath, out);
  return { width: sheetW, height: sheetH, tileCount: opts.tiles.length, sha256: sha256Hex(out) };
}

/**
 * Initialize or resume the deterministic per-ID ledger from the three immutable CSV inventories.
 */
export function loadOrInitLedger(repoRoot: string): PortraitLedger {
  const portraitsDir = join(repoRoot, "docs/development/mpr10-1/portraits");
  const missingCsvPath = join(portraitsDir, "MISSING-PORTRAITS.csv");
  const externalCsvPath = join(portraitsDir, "EXTERNAL-PORTRAITS-TO-VERIFY.csv");
  const legendCsvPath = join(portraitsDir, "LEGEND-RESTORATIONS.csv");
  const ledgerPath = join(portraitsDir, "portrait-collection-ledger.json");

  let existing: PortraitLedger | null = null;
  if (existsSync(ledgerPath)) {
    existing = JSON.parse(readFileSync(ledgerPath, "utf8")) as PortraitLedger;
  }

  const entries: Record<string, LedgerEntry> = existing?.entries ? { ...existing.entries } : {};

  // 1. Missing portraits (304)
  for (const r of parseCsv(readFileSync(missingCsvPath, "utf8"))) {
    const key = `missing:${r.stable_id}`;
    if (entries[key]) continue;
    const isFictional =
      r.stable_id.startsWith("generated-") ||
      r.genesis_promotion_or_live_status.toLowerCase().includes("generated") ||
      r.genesis_promotion_or_live_status.toLowerCase().includes("custom");

    entries[key] = {
      stable_id: r.stable_id,
      name: r.name,
      priority: r.priority,
      promotion_or_status: r.genesis_promotion_or_live_status,
      division: r.division,
      preferred_filename: r.preferred_filename,
      track: "missing",
      source_page: r.source_url || "",
      image_url: "",
      candidate_rank: null,
      width: null,
      height: null,
      bytes: null,
      sha256: "",
      blur_score: null,
      author: r.author || "",
      licence: r.licence || "",
      rights_evidence: isFictional ? "FICTIONAL_CUSTOM_ARTWORK_REQUIRED" : "",
      identity_confidence: isFictional ? "exact_id" : "none",
      status: isFictional ? "FICTIONAL_CUSTOM" : "PENDING",
      local_file: "",
      next_action: isFictional
        ? "Commission approved fictional artwork; do not assign a real person's photograph"
        : "Query Wikimedia Commons / Wikipedia and permitted promotion roster sources",
      checked_at: isFictional ? new Date().toISOString() : "",
      notes: r.notes || "",
    };
  }

  // 2. External portraits to verify (344)
  for (const r of parseCsv(readFileSync(externalCsvPath, "utf8"))) {
    const key = `external:${r.stable_id}`;
    if (entries[key]) continue;
    entries[key] = {
      stable_id: r.stable_id,
      name: r.name,
      priority: "External verify",
      promotion_or_status: r.promotion_or_status,
      division: r.division,
      preferred_filename: r.proposed_filename,
      track: "external_verify",
      source_page: "",
      image_url: r.runtime_asset,
      candidate_rank: 1,
      width: null,
      height: null,
      bytes: null,
      sha256: "",
      blur_score: null,
      author: "",
      licence: "",
      rights_evidence: "",
      identity_confidence: "high",
      status: "PENDING",
      local_file: "",
      next_action: "Verify Wikimedia Commons metadata and actual image decode",
      checked_at: "",
      notes: "",
    };
  }

  // 3. Legend restorations (11)
  for (const r of parseCsv(readFileSync(legendCsvPath, "utf8"))) {
    const key = `legend:${r.stable_id}`;
    if (entries[key]) continue;
    entries[key] = {
      stable_id: r.stable_id,
      name: r.name,
      priority: "Legend restoration",
      promotion_or_status: "LEGEND",
      division: "LEGEND",
      preferred_filename: r.replacement_filename,
      track: "legend_restoration",
      source_page: r.current_asset,
      image_url: "",
      candidate_rank: 1,
      width: null,
      height: null,
      bytes: null,
      sha256: r.current_sha256,
      blur_score: null,
      author: "Owner-supplied Legend asset",
      licence: "OWNER_SUPPLIED_EXISTING",
      rights_evidence: "EXISTING_DEPLOYABLE_LEGEND_ASSET",
      identity_confidence: "exact_id",
      status: "PENDING",
      local_file: "",
      next_action: "Inspect actual deployable WebP pixels and evaluate restoration feasibility",
      checked_at: "",
      notes: "",
    };
  }

  return {
    schemaVersion: 1,
    assignment: "MPR10.1-A",
    updatedAt: new Date().toISOString(),
    sourceInventories: {
      missingCsv: "docs/development/mpr10-1/portraits/MISSING-PORTRAITS.csv",
      externalCsv: "docs/development/mpr10-1/portraits/EXTERNAL-PORTRAITS-TO-VERIFY.csv",
      legendCsv: "docs/development/mpr10-1/portraits/LEGEND-RESTORATIONS.csv",
    },
    entries,
  };
}

export function saveLedger(repoRoot: string, ledger: PortraitLedger): void {
  const ledgerPath = join(repoRoot, "docs/development/mpr10-1/portraits/portrait-collection-ledger.json");
  ledger.updatedAt = new Date().toISOString();
  mkdirSync(dirname(ledgerPath), { recursive: true });
  writeFileSync(ledgerPath, JSON.stringify(ledger, null, 2) + "\n");
}

export function exportLedgerReports(repoRoot: string, ledger: PortraitLedger): {
  summaryCounts: Record<string, Record<string, number>>;
} {
  const portraitsDir = join(repoRoot, "docs/development/mpr10-1/portraits");
  const all = Object.values(ledger.entries);

  const progressHeaders = [
    "track",
    "priority",
    "stable_id",
    "name",
    "promotion_or_status",
    "division",
    "preferred_filename",
    "status",
    "identity_confidence",
    "source_page",
    "image_url",
    "candidate_rank",
    "width",
    "height",
    "bytes",
    "blur_score",
    "sha256",
    "author",
    "licence",
    "rights_evidence",
    "local_file",
    "next_action",
    "checked_at",
    "notes",
  ];
  writeFileSync(
    join(portraitsDir, "portrait-collection-progress.csv"),
    formatCsv(
      progressHeaders,
      all.map((e) => ({ ...e })),
    ),
  );

  // External verification CSV
  const extEntries = all.filter((e) => e.track === "external_verify");
  writeFileSync(
    join(portraitsDir, "external-verification-results.csv"),
    formatCsv(
      [
        "stable_id",
        "name",
        "promotion_or_status",
        "status",
        "width",
        "height",
        "bytes",
        "blur_score",
        "sha256",
        "author",
        "licence",
        "rights_evidence",
        "source_page",
        "image_url",
        "notes",
      ],
      extEntries.map((e) => ({ ...e })),
    ),
  );

  // Candidate references CSV (non-free / unverified / ranked candidates)
  const candRows: Record<string, string | number | null>[] = [];
  for (const e of all) {
    if (e.track !== "missing") continue;
    if (e.candidates && e.candidates.length > 0) {
      for (const c of e.candidates) {
        candRows.push({
          stable_id: e.stable_id,
          name: e.name,
          priority: e.priority,
          promotion_or_status: e.promotion_or_status,
          preferred_filename: e.preferred_filename,
          ledger_status: e.status,
          rank: c.rank,
          score: c.score,
          source_page: c.source_page,
          image_url: c.image_url,
          author: c.author ?? "",
          licence: c.licence ?? "",
          rights_evidence: c.rights_evidence,
          width: c.width ?? null,
          height: c.height ?? null,
          reason: c.reason,
        });
      }
    }
  }
  writeFileSync(
    join(portraitsDir, "candidate-references.csv"),
    formatCsv(
      [
        "stable_id",
        "name",
        "priority",
        "promotion_or_status",
        "preferred_filename",
        "ledger_status",
        "rank",
        "score",
        "source_page",
        "image_url",
        "author",
        "licence",
        "rights_evidence",
        "width",
        "height",
        "reason",
      ],
      candRows,
    ),
  );

  // Unresolved owner collection list (missing track items that do NOT have an eligible local file yet, excluding OWNER_REMOVED)
  const unresolved = all.filter(
    (e) =>
      e.track === "missing" &&
      e.status !== "ELIGIBLE_LOCAL_FILE_PENDING_APPROVAL" &&
      e.status !== "VERIFIED_EXISTING" &&
      e.status !== "OWNER_REMOVED",
  );
  writeFileSync(
    join(portraitsDir, "unresolved-owner-list.csv"),
    formatCsv(
      [
        "priority",
        "stable_id",
        "name",
        "promotion_or_status",
        "division",
        "preferred_filename",
        "status",
        "best_source_page",
        "best_image_url",
        "rights_evidence",
        "next_action",
        "notes",
      ],
      unresolved.map((e) => ({
        priority: e.priority,
        stable_id: e.stable_id,
        name: e.name,
        promotion_or_status: e.promotion_or_status,
        division: e.division,
        preferred_filename: e.preferred_filename,
        status: e.status,
        best_source_page: e.source_page,
        best_image_url: e.image_url,
        rights_evidence: e.rights_evidence,
        next_action: e.next_action,
        notes: e.notes,
      })),
    ),
  );

  // Manifest of eligible local staged files + hashes
  const stagedFiles = all
    .filter((e) => e.local_file && (e.status === "ELIGIBLE_LOCAL_FILE_PENDING_APPROVAL" || e.status === "RESTORED_PENDING_APPROVAL"))
    .map((e) => ({
      stable_id: e.stable_id,
      name: e.name,
      track: e.track,
      preferred_filename: e.preferred_filename,
      local_file: e.local_file,
      sha256: e.sha256,
      width: e.width,
      height: e.height,
      bytes: e.bytes,
      blur_score: e.blur_score,
      source_page: e.source_page,
      image_url: e.image_url,
      author: e.author,
      licence: e.licence,
      rights_evidence: e.rights_evidence,
      identity_confidence: e.identity_confidence,
      status: e.status,
      approved: false,
    }));
  writeFileSync(
    join(portraitsDir, "staged-eligible-manifest.json"),
    JSON.stringify({ schemaVersion: 1, updatedAt: ledger.updatedAt, count: stagedFiles.length, files: stagedFiles }, null, 2) + "\n",
  );

  const summaryCounts: Record<string, Record<string, number>> = {
    missing: {},
    external_verify: {},
    legend_restoration: {},
  };
  for (const e of all) {
    summaryCounts[e.track][e.status] = (summaryCounts[e.track][e.status] ?? 0) + 1;
  }
  return { summaryCounts };
}

export function safeResolvePath(root: string, rel: string): string {
  const resolved = resolve(root, normalize(rel));
  if (!resolved.startsWith(resolve(root))) {
    throw new Error(`Path escapes root: ${rel}`);
  }
  return resolved;
}
