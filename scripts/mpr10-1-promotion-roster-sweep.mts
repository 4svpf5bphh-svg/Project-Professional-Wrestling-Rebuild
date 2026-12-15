/**
 * MPR10.1-A2 Second-Pass Solo Commons & Official Promotion Roster Indexer.
 *
 * Modes:
 *   --mode=solo-commons   Targeted solo Wikimedia Commons search (with hardened A2 quality
 *                         filter + explicit solo aliases for Matthew/Nicholas Jackson etc.)
 *                         for NEEDS_CORRECTION and AMBIGUOUS_IDENTITY entries.
 *   --mode=promotion-rosters  Single polite pass across accessible official promotion roster
 *                         indexes (NJPW, STARDOM, WWE/NXT, TNA, CMLL, ROH). Records verified
 *                         profile page + headshot URL as CANDIDATE_LINK_ONLY with explicit
 *                         OFFICIAL_PROMOTION_ROSTER_UNVERIFIED_RIGHTS provenance (never
 *                         uploads copyrighted promotion photos to the repository).
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  classifyLicence,
  convertToPortraitWebP,
  evaluateCandidateQuality,
  exportLedgerReports,
  inspectImageBuffer,
  loadOrInitLedger,
  normalizeNameKey,
  saveLedger,
} from "./lib/portrait-pipeline.js";

const REPO_ROOT = process.cwd();
const USER_AGENT =
  "PPW-Portrait-Collector/1.1 (https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild; offline portrait audit)";

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const SOLO_COMMONS_ALIASES: Record<string, string[]> = {
  "person-0200": ["Matt Jackson", "Matthew Jackson"],
  "person-0355": ["Nick Jackson", "Nicholas Jackson"],
  "person-0164": ["Isiah Kassidy"],
  "person-0199": ["Marq Quen"],
  "person-0340": ["Gurv Sihra", "Sunil Singh"],
  "person-0341": ["Harv Sihra", "Samir Singh"],
  "person-0126": ["AJ Befumo", "Big Boom AJ"],
};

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

async function fetchText(url: string): Promise<{ ok: boolean; status: number; text?: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": USER_AGENT, Accept: "text/html,application/xhtml+xml,application/json;q=0.9" },
      redirect: "follow",
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return { ok: false, status: res.status };
    return { ok: true, status: res.status, text: await res.text() };
  } catch {
    clearTimeout(timer);
    return { ok: false, status: 0 };
  }
}

async function fetchBuffer(url: string): Promise<{ ok: boolean; status: number; buffer?: Buffer }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 18000);
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": USER_AGENT, Accept: "image/*,*/*;q=0.8" },
      redirect: "follow",
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return { ok: false, status: res.status };
    return { ok: true, status: res.status, buffer: Buffer.from(await res.arrayBuffer()) };
  } catch {
    clearTimeout(timer);
    return { ok: false, status: 0 };
  }
}

async function searchSoloCommons(terms: string[]): Promise<string[]> {
  const titles: string[] = [];
  for (const term of terms) {
    const params = new URLSearchParams({
      action: "query",
      format: "json",
      formatversion: "2",
      list: "search",
      srnamespace: "6",
      srlimit: "10",
      srsearch: `"${term}" cropped OR headshot OR portrait OR wrestler OR wrestling OR AEW OR WWE OR NJPW OR ROH`,
    });
    const res = await fetchText(`https://commons.wikimedia.org/w/api.php?${params}`);
    if (res.ok && res.text) {
      const data = JSON.parse(res.text);
      for (const hit of data?.query?.search ?? []) {
        const t = String(hit.title ?? "").replace(/^File:/, "").replace(/_/g, " ");
        if (t && !titles.includes(t)) titles.push(t);
      }
    }
    await wait(350);
  }
  return titles.slice(0, 14);
}

async function queryCommonsBatch(fileTitles: string[]): Promise<Map<string, any>> {
  const out = new Map<string, any>();
  if (fileTitles.length === 0) return out;
  const params = new URLSearchParams({
    action: "query",
    format: "json",
    formatversion: "2",
    prop: "imageinfo",
    iiprop: "url|size|mime|extmetadata",
    iiurlwidth: "640",
    iiextmetadatafilter: "LicenseShortName|Artist|Credit|ImageDescription|UsageTerms",
    titles: fileTitles.map((t) => `File:${t}`).join("|"),
  });
  const res = await fetchText(`https://commons.wikimedia.org/w/api.php?${params}`);
  if (res.ok && res.text) {
    const data = JSON.parse(res.text);
    for (const p of data?.query?.pages ?? []) {
      if (p.missing || !p.imageinfo?.length) continue;
      out.set(String(p.title).replace(/^File:/, "").replace(/_/g, " "), p);
    }
  }
  return out;
}

async function runSoloCommonsPass() {
  const ledger = loadOrInitLedger(REPO_ROOT);
  const stagedDir = join(REPO_ROOT, "docs/development/mpr10-1/portraits/staged-eligible");
  mkdirSync(stagedDir, { recursive: true });

  const existingShas = new Set<string>();
  for (const e of Object.values(ledger.entries)) {
    if (e.track === "missing" && e.status === "ELIGIBLE_LOCAL_FILE_PENDING_APPROVAL" && e.sha256) {
      existingShas.add(e.sha256);
    }
  }

  const targets = Object.values(ledger.entries).filter(
    (e) => e.track === "missing" && (e.status === "NEEDS_CORRECTION" || e.status === "AMBIGUOUS_IDENTITY"),
  );
  console.log(`Running hardened solo Commons pass for ${targets.length} NEEDS_CORRECTION/AMBIGUOUS identities...`);

  let recovered = 0;
  for (const entry of targets) {
    const searchTerms = SOLO_COMMONS_ALIASES[entry.stable_id] ?? [entry.name];
    const titles = await searchSoloCommons(searchTerms);
    const infoMap = await queryCommonsBatch(titles);

    let best: {
      title: string;
      url: string;
      sourcePage: string;
      author: string;
      licence: string;
      rightsEvidence: string;
      score: number;
    } | null = null;

    for (const title of titles) {
      const page = infoMap.get(title);
      if (!page?.imageinfo?.[0]) continue;
      const ii = page.imageinfo[0];
      const mime = String(ii.mime ?? "");
      if (!/^image\/(jpeg|png|webp)$/i.test(mime)) continue;
      const width = Number(ii.width ?? 0);
      const height = Number(ii.height ?? 0);
      const meta = ii.extmetadata ?? {};
      const rawLic = stripHtml(String(meta.LicenseShortName?.value ?? meta.UsageTerms?.value ?? ""));
      const rawAuthor = stripHtml(String(meta.Artist?.value ?? meta.Credit?.value ?? ""));
      const desc = stripHtml(String(meta.ImageDescription?.value ?? ""));
      const lic = classifyLicence(rawLic, rawAuthor);
      if (!lic.eligibleForRepoStorage) continue;

      // Require hardened A2 quality check against at least one explicit solo term
      const matchedTerm = searchTerms.find(
        (term) =>
          evaluateCandidateQuality({
            wrestlerName: term,
            fileTitle: title,
            description: desc,
            width,
            height,
            fromVerifiedWrestlingArticle: false,
          }).accepted,
      );
      if (!matchedTerm) continue;

      let score = 40;
      if (/cropped|headshot|portrait/i.test(title)) score += 25;
      if (/202[0-6]/.test(title)) score += 12;
      const aspect = height > 0 ? width / height : 1;
      if (aspect >= 0.55 && aspect <= 1.15) score += 15;
      if (width >= 400 && height >= 400) score += 10;

      if (!best || score > best.score) {
        best = {
          title,
          url: String(ii.thumburl || ii.url),
          sourcePage: `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(title.replace(/ /g, "_"))}`,
          author: rawAuthor,
          licence: lic.normalizedLicence,
          rightsEvidence: lic.rightsEvidence,
          score,
        };
      }
    }

    if (best) {
      const dl = await fetchBuffer(best.url);
      await wait(300);
      if (dl.ok && dl.buffer) {
        const insp = await inspectImageBuffer(dl.buffer);
        if (insp.ok && (insp.blurScore ?? 0) >= 5.5 && !existingShas.has(insp.sha256)) {
          const webp = await convertToPortraitWebP(dl.buffer);
          const relLocal = `docs/development/mpr10-1/portraits/staged-eligible/${entry.preferred_filename}`;
          writeFileSync(join(REPO_ROOT, relLocal), webp.buffer);
          existingShas.add(insp.sha256);
          entry.status = "ELIGIBLE_LOCAL_FILE_PENDING_APPROVAL";
          entry.source_page = best.sourcePage;
          entry.image_url = best.url;
          entry.width = webp.width;
          entry.height = webp.height;
          entry.bytes = webp.buffer.length;
          entry.sha256 = webp.sha256;
          entry.blur_score = insp.blurScore ?? null;
          entry.author = best.author;
          entry.licence = best.licence;
          entry.rights_evidence = best.rightsEvidence;
          entry.identity_confidence = "high";
          entry.local_file = relLocal;
          entry.checked_at = new Date().toISOString();
          entry.next_action = "Owner visual review on revised A2 contact sheet";
          entry.notes = `A2 solo Commons replacement (${best.title}; source ${insp.width}x${insp.height}, blur=${insp.blurScore})`;
          recovered++;
          console.log(`  RECOVERED ${entry.stable_id} ${entry.name} -> ${best.title}`);
        }
      }
    }
    saveLedger(REPO_ROOT, ledger);
  }

  const { summaryCounts } = exportLedgerReports(REPO_ROOT, ledger);
  console.log(`Solo Commons second pass recovered ${recovered} portraits. Summary:`, JSON.stringify(summaryCounts));
}

interface RosterProfileRef {
  promotion: string;
  name: string;
  normName: string;
  profileUrl: string;
  imageUrl: string;
}

function resolveUrl(base: string, href: string): string {
  try {
    return new URL(href, base).toString();
  } catch {
    return "";
  }
}

/**
 * Extract (name, profileUrl, optional imageUrl) pairs from an official promotion roster HTML page.
 * Single polite GET per promotion index; no aggressive crawling or login/403 bypass.
 */
function parsePromotionRosterHtml(promotion: string, baseUrl: string, html: string): RosterProfileRef[] {
  const refs: RosterProfileRef[] = [];
  const seen = new Set<string>();

  // Match anchor tags containing text or img alt attributes
  const anchorRe = /<a\b[^>]*href=["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let m: RegExpExecArray | null;
  while ((m = anchorRe.exec(html)) !== null) {
    const href = m[1];
    const inner = m[2];
    const absUrl = resolveUrl(baseUrl, href);
    if (!absUrl) continue;

    // Extract image src/data-src and alt if present inside anchor
    const imgMatch = inner.match(/<img\b[^>]*?(?:data-src|src)=["']([^"']+)["'][^>]*>/i);
    const altMatch = inner.match(/alt=["']([^"']+)["']/i);
    const textName = stripHtml(inner);
    const candidateName = (textName && textName.length <= 60 ? textName : altMatch?.[1] ?? "").trim();
    if (!candidateName || candidateName.length < 2 || candidateName.length > 60) continue;

    const norm = normalizeNameKey(candidateName);
    if (!norm || seen.has(`${promotion}:${norm}`)) continue;

    // Filter obvious nav links
    if (/^(home|news|events|tickets|shop|roster|superstars|fighters|profiles|luchadores|schedule|watch|about|contact|search|login|menu|back)$/i.test(norm)) {
      continue;
    }

    seen.add(`${promotion}:${norm}`);
    refs.push({
      promotion,
      name: candidateName,
      normName: norm,
      profileUrl: absUrl,
      imageUrl: imgMatch?.[1] ? resolveUrl(baseUrl, imgMatch[1]) : "",
    });
  }
  return refs;
}

async function runPromotionRosterSweep() {
  const sources = [
    { promotion: "NJPW", url: "https://www.njpw1972.com/profiles/" },
    { promotion: "STARDOM", url: "https://wwr-stardom.com/fighters/" },
    { promotion: "WWE/NXT", url: "https://www.wwe.com/superstars" },
    { promotion: "TNA Wrestling", url: "https://tnawrestling.com/roster/" },
    { promotion: "CMLL", url: "https://cmll.com/luchadores/" },
    { promotion: "ROH", url: "https://www.ringofhonor.com/roster" },
  ];

  const allRefs: RosterProfileRef[] = [];
  const sourceStats: Record<string, { status: number; extracted: number }> = {};

  for (const s of sources) {
    const res = await fetchText(s.url);
    if (!res.ok || !res.text) {
      sourceStats[s.promotion] = { status: res.status, extracted: 0 };
      console.log(`Source ${s.promotion} (${s.url}): HTTP ${res.status}`);
      continue;
    }
    const parsed = parsePromotionRosterHtml(s.promotion, s.url, res.text);
    sourceStats[s.promotion] = { status: res.status, extracted: parsed.length };
    allRefs.push(...parsed);
    console.log(`Source ${s.promotion} (${s.url}): HTTP ${res.status}, extracted ${parsed.length} roster entries`);
    await wait(500);
  }

  const byNorm = new Map<string, RosterProfileRef[]>();
  for (const ref of allRefs) {
    const list = byNorm.get(ref.normName) ?? [];
    list.push(ref);
    byNorm.set(ref.normName, list);
  }

  const ledger = loadOrInitLedger(REPO_ROOT);
  let matchedCount = 0;

  for (const entry of Object.values(ledger.entries)) {
    if (entry.track !== "missing") continue;
    if (
      entry.status !== "NO_ASSET" &&
      entry.status !== "NEEDS_CORRECTION" &&
      entry.status !== "AMBIGUOUS_IDENTITY" &&
      entry.status !== "CANDIDATE_LINK_ONLY"
    ) {
      continue;
    }
    const norm = normalizeNameKey(entry.name);
    const hits = byNorm.get(norm) ?? [];
    if (hits.length === 0) continue;

    // Prefer hit matching the wrestler's promotion if available
    const best =
      hits.find((h) => h.promotion.toLowerCase().includes(entry.promotion_or_status.toLowerCase())) ?? hits[0];

    entry.source_page = best.profileUrl;
    if (best.imageUrl) entry.image_url = best.imageUrl;
    entry.rights_evidence = `OFFICIAL_PROMOTION_ROSTER_UNVERIFIED_RIGHTS:${best.promotion}`;
    entry.identity_confidence = "high";
    if (entry.status === "NO_ASSET") {
      entry.status = "CANDIDATE_LINK_ONLY";
    }
    entry.next_action = `Official ${best.promotion} roster profile reference found (rights unverified for repo storage); owner may review or supply approved file via ZIP`;
    entry.notes = `Official ${best.promotion} roster match (${best.profileUrl}); ${entry.notes}`.trim();
    entry.checked_at = new Date().toISOString();
    matchedCount++;
    saveLedger(REPO_ROOT, ledger);
  }

  const { summaryCounts } = exportLedgerReports(REPO_ROOT, ledger);
  console.log("Promotion roster sweep source stats:", JSON.stringify(sourceStats));
  console.log(`Matched ${matchedCount} unresolved/needs-correction identities to official promotion profiles.`);
  console.log("Summary:", JSON.stringify(summaryCounts));
}

async function main() {
  const modeArg = process.argv.find((a) => a.startsWith("--mode="))?.split("=")[1] ?? "solo-commons";
  if (modeArg === "solo-commons") {
    await runSoloCommonsPass();
  } else if (modeArg === "promotion-rosters") {
    await runPromotionRosterSweep();
  } else {
    throw new Error(`Unknown mode: ${modeArg}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
