/**
 * MPR10.1-A Resumable Bulk Portrait Collector & External Verifier CLI.
 *
 * Usage:
 *   npx tsx scripts/mpr10-1-portrait-collector.mts --mode=init
 *   npx tsx scripts/mpr10-1-portrait-collector.mts --mode=collect --batch-size=40 [--promotion=NJPW] [--priority="P1 — CWA"]
 *   npx tsx scripts/mpr10-1-portrait-collector.mts --mode=verify-external --batch-size=50
 *   npx tsx scripts/mpr10-1-portrait-collector.mts --mode=export-reports
 */
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  classifyLicence,
  convertToPortraitWebP,
  exportLedgerReports,
  generateContactSheet,
  inspectImageBuffer,
  loadOrInitLedger,
  normalizeNameKey,
  saveLedger,
  type LedgerEntry,
  type PortraitCandidate,
} from "./lib/portrait-pipeline.js";

const REPO_ROOT = process.cwd();
const USER_AGENT =
  "PPW-Portrait-Collector/1.0 (https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild; offline portrait audit)";

const WRESTLING_KEYWORDS = [
  "wrestl",
  "luchador",
  "luchadora",
  "joshi",
  "wwe",
  "nxt",
  "aew",
  "njpw",
  "stardom",
  "tna",
  "impact wrestling",
  "cmll",
  "roh",
  "ring of honor",
  "new japan",
  "all elite",
  "world wonder ring",
  "gcw",
  "revpro",
  "progress wrestling",
  "pwg",
  "pro wrestling",
  "marigold",
  "dragongate",
  "dragon gate",
  "ddt pro",
  "noah",
  "ajpw",
  "mlw",
  "nwa",
  "cwa",
  "ecw",
  "wcw",
  "manager",
  "valet",
  "ring announcer",
];

const BAD_FILE_PATTERNS = [
  /logo/i,
  /icon/i,
  /flag/i,
  /belt/i,
  /championship.*title/i,
  /poster/i,
  /flyer/i,
  /banner/i,
  /ticket/i,
  /arena/i,
  /stadium/i,
  /ring.*empty/i,
  /signature/i,
  /autograph/i,
  /\.svg$/i,
  /\.gif$/i,
  /\.ogg$/i,
  /\.webm$/i,
  /\.pdf$/i,
  /\.tif$/i,
  /\.tiff$/i,
];

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function stripHtml(s: string): string {
  return s
    .replace(/<[^>]*>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&nbsp;/g, " ")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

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

async function fetchJsonWithRetry(url: string, maxAttempts = 3): Promise<{ ok: boolean; status: number; data?: any; error?: string }> {
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    try {
      const res = await fetch(url, {
        headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (res.ok) {
        return { ok: true, status: res.status, data: await res.json() };
      }
      if (res.status === 403 || res.status === 404) {
        return { ok: false, status: res.status, error: `HTTP ${res.status}` };
      }
      if (res.status === 429 || res.status >= 500) {
        const retryAfter = Number(res.headers.get("retry-after"));
        const backoff = Number.isFinite(retryAfter) && retryAfter > 0 ? Math.min(30000, retryAfter * 1000) : 2500 * attempt;
        await wait(backoff);
        continue;
      }
      return { ok: false, status: res.status, error: `HTTP ${res.status}` };
    } catch (err) {
      clearTimeout(timer);
      if (attempt === maxAttempts) {
        return { ok: false, status: 0, error: err instanceof Error ? err.message : String(err) };
      }
      await wait(1500 * attempt);
    }
  }
  return { ok: false, status: 429, error: "Exceeded bounded retry limit" };
}

async function fetchBufferWithRetry(url: string, maxAttempts = 2): Promise<{ ok: boolean; status: number; buffer?: Buffer; error?: string }> {
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 18000);
    try {
      const res = await fetch(url, {
        headers: { "User-Agent": USER_AGENT, Accept: "image/*,*/*;q=0.8" },
        redirect: "follow",
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (res.ok) {
        const ab = await res.arrayBuffer();
        return { ok: true, status: res.status, buffer: Buffer.from(ab) };
      }
      if (res.status === 403 || res.status === 404) {
        return { ok: false, status: res.status, error: `HTTP ${res.status}` };
      }
      if (res.status === 429 || res.status >= 500) {
        const retryAfter = Number(res.headers.get("retry-after"));
        const backoff = Number.isFinite(retryAfter) && retryAfter > 0 ? Math.min(20000, retryAfter * 1000) : 2500 * attempt;
        await wait(backoff);
        continue;
      }
      return { ok: false, status: res.status, error: `HTTP ${res.status}` };
    } catch (err) {
      clearTimeout(timer);
      if (attempt === maxAttempts) {
        return { ok: false, status: 0, error: err instanceof Error ? err.message : String(err) };
      }
      await wait(1500 * attempt);
    }
  }
  return { ok: false, status: 429, error: "Exceeded bounded retry limit" };
}

function hasWrestlingContext(text: string): boolean {
  const lower = text.toLowerCase();
  return WRESTLING_KEYWORDS.some((kw) => lower.includes(kw));
}

function isBadFilename(title: string): boolean {
  return BAD_FILE_PATTERNS.some((re) => re.test(title));
}

function scoreCandidateFile(
  name: string,
  title: string,
  width: number,
  height: number,
  desc: string,
  fromWikipediaInfobox: boolean,
): number {
  let score = fromWikipediaInfobox ? 65 : 30;
  const normName = normalizeNameKey(name);
  const normTitle = normalizeNameKey(title.replace(/^File:/i, ""));
  const tokens = normName.split(" ").filter((t) => t.length >= 2);
  const matchedTokens = tokens.filter((t) => normTitle.includes(t));
  if (tokens.length > 0 && matchedTokens.length === tokens.length) score += 25;
  else if (matchedTokens.length > 0) score += 10;

  if (/cropped|headshot|portrait/i.test(title)) score += 12;
  if (/202[0-6]/.test(title)) score += 8;
  if (/201[6-9]/.test(title)) score += 4;
  if (hasWrestlingContext(title + " " + desc)) score += 10;

  const aspect = height > 0 ? width / height : 1;
  if (aspect >= 0.55 && aspect <= 1.15) score += 10; // portrait/square
  else if (aspect > 1.8 || aspect < 0.35) score -= 12;

  if (width >= 400 && height >= 400) score += 8;
  else if (width < 180 || height < 180) score -= 15;

  if (/\bvs\.?\b|\band\b|\bwith\b|\btag team\b|\bgroup\b/i.test(title)) score -= 12;
  if (isBadFilename(title)) score -= 60;
  return score;
}

interface WikiPageHit {
  pageTitle: string;
  pageUrl: string;
  extract: string;
  categories: string[];
  pageImage?: string;
  originalUrl?: string;
  isWrestling: boolean;
}

async function queryEnglishWikipedia(name: string): Promise<WikiPageHit | null> {
  const candidates = [name, `${name} (wrestler)`, `${name} (professional wrestler)`];
  const params = new URLSearchParams({
    action: "query",
    format: "json",
    formatversion: "2",
    redirects: "1",
    titles: candidates.join("|"),
    prop: "pageimages|extracts|categories",
    piprop: "original|name",
    exintro: "1",
    explaintext: "1",
    exsentences: "3",
    cllimit: "20",
  });
  const res = await fetchJsonWithRetry(`https://en.wikipedia.org/w/api.php?${params}`);
  if (!res.ok || !res.data?.query?.pages) return null;

  const pages = res.data.query.pages as any[];
  const hits: WikiPageHit[] = [];
  for (const p of pages) {
    if (p.missing) continue;
    const extract = String(p.extract ?? "");
    const cats = (p.categories ?? []).map((c: any) => String(c.title ?? ""));
    const combined = `${p.title} ${extract} ${cats.join(" ")}`;
    const isDisambig = cats.some((c: string) => /disambiguation/i.test(c)) || /may refer to:/i.test(extract);
    if (isDisambig) continue;
    const isWrestling = hasWrestlingContext(combined);
    hits.push({
      pageTitle: p.title,
      pageUrl: `https://en.wikipedia.org/wiki/${encodeURIComponent(String(p.title).replace(/ /g, "_"))}`,
      extract,
      categories: cats,
      pageImage: p.pageimage ? String(p.pageimage) : undefined,
      originalUrl: p.original?.source ? String(p.original.source) : undefined,
      isWrestling,
    });
  }

  // Prefer confirmed wrestling article, especially one with a pageimage
  const wrestlingHits = hits.filter((h) => h.isWrestling);
  if (wrestlingHits.length > 0) {
    return wrestlingHits.find((h) => h.pageImage) ?? wrestlingHits[0];
  }
  return null;
}

async function queryCommonsImageInfo(fileTitles: string[]): Promise<Map<string, any>> {
  const out = new Map<string, any>();
  const unique = [...new Set(fileTitles.map((t) => (t.startsWith("File:") ? t : `File:${t}`)))];
  for (let i = 0; i < unique.length; i += 25) {
    const chunk = unique.slice(i, i + 25);
    const params = new URLSearchParams({
      action: "query",
      format: "json",
      formatversion: "2",
      prop: "imageinfo",
      iiprop: "url|size|mime|extmetadata",
      iiurlwidth: "640",
      iiextmetadatafilter: "LicenseShortName|Artist|Credit|ImageDescription|UsageTerms",
      titles: chunk.join("|"),
    });
    const res = await fetchJsonWithRetry(`https://commons.wikimedia.org/w/api.php?${params}`);
    if (res.ok && res.data?.query?.pages) {
      for (const p of res.data.query.pages) {
        if (p.missing || !p.imageinfo?.length) continue;
        const cleanTitle = String(p.title).replace(/^File:/, "").replace(/_/g, " ");
        out.set(cleanTitle, p);
      }
    }
    if (i + 25 < unique.length) await wait(600);
  }
  return out;
}

async function searchCommonsFiles(name: string, promotion: string): Promise<string[]> {
  const qName = name.replace(/"/g, "");
  const queries = [
    `"${qName}" wrestler OR wrestling OR WWE OR AEW OR NJPW OR NXT OR Stardom OR TNA OR CMLL OR ROH`,
    promotion && promotion !== "Free agent" ? `"${qName}" "${promotion}"` : `"${qName}"`,
  ];
  const titles: string[] = [];
  for (const q of queries) {
    const params = new URLSearchParams({
      action: "query",
      format: "json",
      formatversion: "2",
      list: "search",
      srnamespace: "6",
      srlimit: "6",
      srsearch: q,
    });
    const res = await fetchJsonWithRetry(`https://commons.wikimedia.org/w/api.php?${params}`);
    if (res.ok && res.data?.query?.search) {
      for (const hit of res.data.query.search) {
        const t = String(hit.title ?? "");
        if (t && !isBadFilename(t) && !titles.includes(t)) {
          titles.push(t);
        }
      }
    }
    await wait(350);
    if (titles.length >= 4) break;
  }
  return titles.slice(0, 6);
}

async function collectMissingBatch(args: Record<string, string>) {
  const batchSize = Math.min(50, Math.max(1, Number(args["batch-size"] ?? "40")));
  const filterPromo = args.promotion ?? "";
  const filterPriority = args.priority ?? "";
  const ledger = loadOrInitLedger(REPO_ROOT);
  const stagedDir = join(REPO_ROOT, "docs/development/mpr10-1/portraits/staged-eligible");
  mkdirSync(stagedDir, { recursive: true });

  // Track existing staged SHA256s to prevent duplicate bytes across identities
  const existingShaOwner = new Map<string, string>();
  for (const e of Object.values(ledger.entries)) {
    if (e.track === "missing" && e.sha256 && e.status === "ELIGIBLE_LOCAL_FILE_PENDING_APPROVAL") {
      existingShaOwner.set(e.sha256, e.stable_id);
    }
  }

  const pending = Object.values(ledger.entries).filter((e) => {
    if (e.track !== "missing") return false;
    if (e.status !== "PENDING") return false;
    if (filterPromo && e.promotion_or_status !== filterPromo) return false;
    if (filterPriority && e.priority !== filterPriority) return false;
    return true;
  });

  const batch = pending.slice(0, batchSize);
  console.log(`Processing ${batch.length} missing identities (of ${pending.length} pending matching filter)...`);

  const stats: Record<string, number> = {};
  for (const entry of batch) {
    const now = new Date().toISOString();
    const candidates: PortraitCandidate[] = [];

    // Step 1: English Wikipedia lookup
    const wikiHit = await queryEnglishWikipedia(entry.name);
    await wait(250);

    const fileTitlesToInspect: Array<{ title: string; fromWiki: boolean }> = [];
    if (wikiHit?.pageImage && !isBadFilename(wikiHit.pageImage)) {
      fileTitlesToInspect.push({ title: wikiHit.pageImage.replace(/_/g, " "), fromWiki: true });
    }

    // Step 2: Commons search (always if no wiki image, or to find better portrait if wiki image is missing from Commons)
    if (fileTitlesToInspect.length === 0) {
      const searchTitles = await searchCommonsFiles(entry.name, entry.promotion_or_status);
      for (const t of searchTitles) {
        fileTitlesToInspect.push({ title: t.replace(/^File:/, "").replace(/_/g, " "), fromWiki: false });
      }
    }

    const commonsMap =
      fileTitlesToInspect.length > 0
        ? await queryCommonsImageInfo(fileTitlesToInspect.map((f) => f.title))
        : new Map<string, any>();

    // If wiki pageimage wasn't on Commons (e.g., enwiki local fair-use), also search Commons once
    if (wikiHit?.pageImage && !commonsMap.has(wikiHit.pageImage.replace(/_/g, " "))) {
      if (wikiHit.originalUrl) {
        candidates.push({
          rank: 99,
          source_page: wikiHit.pageUrl,
          image_url: wikiHit.originalUrl,
          file_title: wikiHit.pageImage,
          rights_evidence: "WIKIPEDIA_LOCAL_NON_FREE_OR_UNVERIFIED",
          score: 20,
          reason: "Wikipedia infobox image not hosted on Wikimedia Commons (likely fair-use/non-free; link reference only)",
        });
      }
      const fallbackTitles = await searchCommonsFiles(entry.name, entry.promotion_or_status);
      if (fallbackTitles.length > 0) {
        const extraMap = await queryCommonsImageInfo(fallbackTitles);
        for (const [k, v] of extraMap) {
          commonsMap.set(k, v);
          fileTitlesToInspect.push({ title: k, fromWiki: false });
        }
      }
    }

    for (const item of fileTitlesToInspect) {
      const page = commonsMap.get(item.title);
      if (!page?.imageinfo?.[0]) continue;
      const ii = page.imageinfo[0];
      const mime = String(ii.mime ?? "");
      if (!/^image\/(jpeg|png|webp)$/i.test(mime)) continue;
      const width = Number(ii.width ?? 0);
      const height = Number(ii.height ?? 0);
      if (width < 100 || height < 100) continue;

      const meta = ii.extmetadata ?? {};
      const rawLic = stripHtml(String(meta.LicenseShortName?.value ?? meta.UsageTerms?.value ?? ""));
      const rawAuthor = stripHtml(String(meta.Artist?.value ?? meta.Credit?.value ?? ""));
      const desc = stripHtml(String(meta.ImageDescription?.value ?? ""));
      const lic = classifyLicence(rawLic, rawAuthor);

      // Verify identity match when NOT coming directly from a confirmed wrestling Wikipedia article
      const normName = normalizeNameKey(entry.name);
      const normTitleAndDesc = normalizeNameKey(`${item.title} ${desc}`);
      const nameTokens = normName.split(" ").filter((t) => t.length >= 2);
      const allTokensPresent = nameTokens.length > 0 && nameTokens.every((t) => normTitleAndDesc.includes(t));

      if (!item.fromWiki && !allTokensPresent) continue;
      if (!item.fromWiki && !hasWrestlingContext(`${item.title} ${desc}`)) {
        // Skip ambiguous non-wrestling Commons matches
        continue;
      }

      const score = scoreCandidateFile(entry.name, item.title, width, height, desc, item.fromWiki);
      if (score < 20) continue;

      candidates.push({
        rank: 0,
        source_page: `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(item.title.replace(/ /g, "_"))}`,
        image_url: String(ii.thumburl || ii.url),
        file_title: item.title,
        author: rawAuthor,
        licence: lic.normalizedLicence || rawLic,
        rights_evidence: lic.rightsEvidence,
        width,
        height,
        score,
        reason: item.fromWiki
          ? `Confirmed wrestling Wikipedia article (${wikiHit?.pageTitle}) Commons pageimage`
          : `Wikimedia Commons wrestling search match`,
      });
    }

    // Deduplicate and rank candidates
    const uniqueCandidates: PortraitCandidate[] = [];
    const seenUrls = new Set<string>();
    for (const c of candidates.sort((a, b) => b.score - a.score)) {
      if (seenUrls.has(c.image_url)) continue;
      seenUrls.add(c.image_url);
      c.rank = uniqueCandidates.length + 1;
      uniqueCandidates.push(c);
    }

    entry.candidates = uniqueCandidates.slice(0, 5);
    entry.checked_at = now;

    // Pick best eligible candidate for local staging
    const bestEligible = uniqueCandidates.find((c) => c.rights_evidence.startsWith("COMMONS_FREE_LICENCE:"));
    if (bestEligible) {
      const dl = await fetchBufferWithRetry(bestEligible.image_url);
      await wait(350);
      if (!dl.ok || !dl.buffer) {
        entry.status = dl.status === 403 ? "BLOCKED_SOURCE" : "CANDIDATE_LINK_ONLY";
        entry.source_page = bestEligible.source_page;
        entry.image_url = bestEligible.image_url;
        entry.candidate_rank = bestEligible.rank;
        entry.author = bestEligible.author ?? "";
        entry.licence = bestEligible.licence ?? "";
        entry.rights_evidence = bestEligible.rights_evidence;
        entry.identity_confidence = bestEligible.reason.includes("Wikipedia") ? "high" : "medium";
        entry.next_action = `Download failed (${dl.error}); retry or fetch manually from Commons`;
        entry.notes = `Commons eligible candidate found but download returned ${dl.error}`;
      } else {
        const insp = await inspectImageBuffer(dl.buffer);
        if (!insp.ok) {
          entry.status = "FAILED_DECODE";
          entry.source_page = bestEligible.source_page;
          entry.image_url = bestEligible.image_url;
          entry.candidate_rank = bestEligible.rank;
          entry.notes = `Decode failed: ${insp.error}`;
          entry.next_action = "Inspect alternate candidate or supply manual file";
        } else if (existingShaOwner.has(insp.sha256)) {
          entry.status = "AMBIGUOUS_IDENTITY";
          entry.source_page = bestEligible.source_page;
          entry.image_url = bestEligible.image_url;
          entry.notes = `Duplicate image bytes already assigned to ${existingShaOwner.get(insp.sha256)}`;
          entry.next_action = "Resolve duplicate image assignment manually";
        } else {
          const webp = await convertToPortraitWebP(dl.buffer);
          const relLocal = `docs/development/mpr10-1/portraits/staged-eligible/${entry.preferred_filename}`;
          writeFileSync(join(REPO_ROOT, relLocal), webp.buffer);
          existingShaOwner.set(insp.sha256, entry.stable_id);

          entry.status = "ELIGIBLE_LOCAL_FILE_PENDING_APPROVAL";
          entry.source_page = bestEligible.source_page;
          entry.image_url = bestEligible.image_url;
          entry.candidate_rank = bestEligible.rank;
          entry.width = webp.width;
          entry.height = webp.height;
          entry.bytes = webp.buffer.length;
          entry.sha256 = webp.sha256;
          entry.blur_score = insp.blurScore ?? null;
          entry.author = bestEligible.author ?? "";
          entry.licence = bestEligible.licence ?? "";
          entry.rights_evidence = bestEligible.rights_evidence;
          entry.identity_confidence = bestEligible.reason.includes("Wikipedia") ? "high" : "medium";
          entry.local_file = relLocal;
          entry.next_action = "Owner visual review on contact sheet before adoption into live bundle";
          entry.notes = `Source ${insp.width}x${insp.height} (${insp.format}); staged 480x624 WebP; ${bestEligible.reason}`;
        }
      }
    } else if (uniqueCandidates.length > 0) {
      const top = uniqueCandidates[0];
      entry.status = "CANDIDATE_LINK_ONLY";
      entry.source_page = top.source_page;
      entry.image_url = top.image_url;
      entry.candidate_rank = top.rank;
      entry.width = top.width ?? null;
      entry.height = top.height ?? null;
      entry.author = top.author ?? "";
      entry.licence = top.licence ?? "";
      entry.rights_evidence = top.rights_evidence;
      entry.identity_confidence = wikiHit ? "high" : "medium";
      entry.next_action = "Candidate link only (rights unverified/non-free); owner to supply approved file";
      entry.notes = top.reason;
    } else if (wikiHit) {
      entry.status = "NO_ASSET";
      entry.source_page = wikiHit.pageUrl;
      entry.image_url = "";
      entry.rights_evidence = "NO_FREE_COMMONS_IMAGE_FOUND";
      entry.identity_confidence = "high";
      entry.next_action = "Confirmed wrestler Wikipedia page has no free Commons photo; check promotion roster or owner ZIP";
      entry.notes = `Verified Wikipedia page: ${wikiHit.pageTitle}`;
    } else {
      entry.status = "NO_ASSET";
      entry.source_page = "";
      entry.image_url = "";
      entry.rights_evidence = "NO_COMMONS_OR_WIKIPEDIA_MATCH";
      entry.identity_confidence = "none";
      entry.next_action = "Check official promotion roster or collect via owner ZIP batch";
      entry.notes = "No confirmed Wikimedia Commons or English Wikipedia wrestling match";
    }

    stats[entry.status] = (stats[entry.status] ?? 0) + 1;
    // Persist immediately after EVERY identity!
    saveLedger(REPO_ROOT, ledger);
  }

  const { summaryCounts } = exportLedgerReports(REPO_ROOT, ledger);
  console.log("Batch complete:", JSON.stringify(stats));
  console.log("Cumulative ledger summary:", JSON.stringify(summaryCounts));
}

function extractCommonsFilenameFromUrl(url: string): string | null {
  const m = url.match(/Special:FilePath\/([^?]+)/i);
  if (!m) return null;
  try {
    return decodeURIComponent(m[1]).replace(/_/g, " ");
  } catch {
    return m[1].replace(/_/g, " ");
  }
}

async function verifyExternalBatch(args: Record<string, string>) {
  const batchSize = Math.min(50, Math.max(1, Number(args["batch-size"] ?? "50")));
  const ledger = loadOrInitLedger(REPO_ROOT);

  const pending = Object.values(ledger.entries).filter(
    (e) => e.track === "external_verify" && e.status === "PENDING",
  );
  const batch = pending.slice(0, batchSize);
  console.log(`Verifying ${batch.length} external portraits (of ${pending.length} pending)...`);

  const titleByEntry = new Map<string, string>();
  const titles: string[] = [];
  for (const e of batch) {
    const fname = extractCommonsFilenameFromUrl(e.image_url);
    if (fname) {
      titleByEntry.set(e.stable_id, fname);
      titles.push(fname);
    }
  }

  const commonsMap = await queryCommonsImageInfo(titles);
  const stats: Record<string, number> = {};

  for (const entry of batch) {
    const now = new Date().toISOString();
    const fname = titleByEntry.get(entry.stable_id);
    const page = fname ? commonsMap.get(fname) : undefined;
    entry.checked_at = now;

    if (!fname || !page?.imageinfo?.[0]) {
      entry.status = "NO_ASSET";
      entry.notes = `Commons File not found via API: ${fname ?? entry.image_url}`;
      entry.next_action = "Replace broken external Commons mapping";
      stats[entry.status] = (stats[entry.status] ?? 0) + 1;
      saveLedger(REPO_ROOT, ledger);
      continue;
    }

    const ii = page.imageinfo[0];
    const meta = ii.extmetadata ?? {};
    const rawLic = stripHtml(String(meta.LicenseShortName?.value ?? meta.UsageTerms?.value ?? ""));
    const rawAuthor = stripHtml(String(meta.Artist?.value ?? meta.Credit?.value ?? ""));
    const lic = classifyLicence(rawLic, rawAuthor);
    const thumbUrl = String(ii.thumburl || ii.url);
    entry.source_page = `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(fname.replace(/ /g, "_"))}`;
    entry.author = rawAuthor;
    entry.licence = lic.normalizedLicence || rawLic;
    entry.rights_evidence = lic.rightsEvidence;

    // Fetch actual thumbnail bytes and decode to prove image integrity
    const dl = await fetchBufferWithRetry(thumbUrl);
    await wait(220);

    if (!dl.ok || !dl.buffer) {
      entry.status = dl.status === 403 ? "BLOCKED_SOURCE" : "FAILED_DECODE";
      entry.width = Number(ii.width ?? 0) || null;
      entry.height = Number(ii.height ?? 0) || null;
      entry.notes = `Commons metadata verified (${ii.width}x${ii.height}), thumbnail fetch returned ${dl.error}`;
      entry.next_action = "Retry thumbnail verification or check Commons availability";
    } else {
      const insp = await inspectImageBuffer(dl.buffer);
      if (!insp.ok) {
        entry.status = "FAILED_DECODE";
        entry.notes = `Thumbnail decode failed: ${insp.error}`;
        entry.next_action = "Inspect corrupt Commons asset";
      } else {
        entry.status = "VERIFIED_EXISTING";
        entry.width = Number(ii.width ?? insp.width ?? 0);
        entry.height = Number(ii.height ?? insp.height ?? 0);
        entry.bytes = insp.bytes;
        entry.sha256 = insp.sha256;
        entry.blur_score = insp.blurScore ?? null;
        entry.identity_confidence = "high";
        entry.next_action = "Retain verified credited Commons portrait";
        entry.notes = `Verified Commons ${entry.width}x${entry.height} (thumb ${insp.width}x${insp.height}, blur=${insp.blurScore})`;
      }
    }

    stats[entry.status] = (stats[entry.status] ?? 0) + 1;
    saveLedger(REPO_ROOT, ledger);
  }

  const { summaryCounts } = exportLedgerReports(REPO_ROOT, ledger);
  console.log("External verify batch complete:", JSON.stringify(stats));
  console.log("Cumulative ledger summary:", JSON.stringify(summaryCounts));
}

async function exportAllReportsAndSheets() {
  const ledger = loadOrInitLedger(REPO_ROOT);
  const { summaryCounts } = exportLedgerReports(REPO_ROOT, ledger);

  const eligible = Object.values(ledger.entries)
    .filter((e) => e.track === "missing" && e.status === "ELIGIBLE_LOCAL_FILE_PENDING_APPROVAL" && e.local_file)
    .sort((a, b) => a.priority.localeCompare(b.priority) || a.name.localeCompare(b.name));

  const sheetsDir = join(REPO_ROOT, "docs/development/mpr10-1/portraits/contact-sheets");
  mkdirSync(sheetsDir, { recursive: true });
  const sheetChunkSize = 25;
  let sheetCount = 0;
  for (let i = 0; i < eligible.length; i += sheetChunkSize) {
    const chunk = eligible.slice(i, i + sheetChunkSize);
    sheetCount++;
    const outPath = join(sheetsDir, `eligible-staged-sheet-${String(sheetCount).padStart(2, "0")}.webp`);
    await generateContactSheet({
      title: `MPR10.1-A Eligible Staged Portraits — Sheet ${sheetCount}`,
      tiles: chunk.map((e) => ({
        imagePath: join(REPO_ROOT, e.local_file),
        label: e.name,
        sublabel: `${e.promotion_or_status} · ${e.licence || "CC"} · ${e.stable_id}`,
      })),
      outputPath: outPath,
    });
  }
  console.log(`Exported reports and ${sheetCount} contact sheets (${eligible.length} staged eligible portraits).`);
  console.log("Summary:", JSON.stringify(summaryCounts));
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const mode = args.mode ?? "init";

  if (mode === "init") {
    const ledger = loadOrInitLedger(REPO_ROOT);
    saveLedger(REPO_ROOT, ledger);
    const { summaryCounts } = exportLedgerReports(REPO_ROOT, ledger);
    console.log("Initialized ledger:", JSON.stringify(summaryCounts));
  } else if (mode === "collect") {
    await collectMissingBatch(args);
  } else if (mode === "verify-external") {
    await verifyExternalBatch(args);
  } else if (mode === "export-reports") {
    await exportAllReportsAndSheets();
  } else {
    throw new Error(`Unknown --mode=${mode}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
