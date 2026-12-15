# MPR10 Content Mapping Proposal — Authentic Series, PPVs & Promoters

**Status:** Pending owner approval (`UNIVERSE_CONTENT_MAPPING_APPROVED = false` in `src/domain/universe-content-mapping.ts`).  
**Source verified against:** Authentic original-main Genesis export (`039a76481412df289704a5710d1622dc20f74fec`, seed `20261019`, `sim0.0.14-real-world-preview`, 13 promotions, 643 wrestlers, 20 territories).

---

## 1. Executive Summary & Guardrails
- **Nothing unapproved is active in live defaults.** Existing worlds, booked drafts, completed show history, broadcast contracts, cadence, PPV eligibility, annual commitments, and financial formulas remain untouched until owner sign-off.
- **Data-driven & replaceable:** Every promotion's proposed series/PPV mapping, promoter creative-leader identity, legal ownership note, and portrait filename is isolated in `src/domain/universe-content-mapping.ts` so a future fully fictional universe edition can swap the entire table cleanly without modifying simulation or UI code.
- **Creative Leadership vs. Legal Ownership:** In-game rival promoters represent the **creative head / promoter** (e.g., Paul "Triple H" Levesque for WWE creative leadership; Tony Khan for AEW), explicitly separated from corporate/legal company ownership (e.g., TKO Group Holdings; Bushiroad Inc.; Anthem Sports & Entertainment).
- **Independent promotions:** Independent fictional promotions retain their existing bi-weekly cadence and zero forced TV/broadcaster grants. No new events are added merely to populate names.

---

## 2. Canonical 13-Promotion Inventory & Proposed Series / PPV Mapping

| ID | Promotion | Tier | Origin / Control | Current Cadence & Roster | Current Default Series (`show-calendar.ts`) | Proposed Named Series / PPV Replacement (Gated) | Notes / Impact |
|---|---|---|---|---|---|---|---|
| `promotion-001` | **WWE** | `GLOBAL` | Real / `LOCKED` | Weekly (`1`), 156 contracts (incl. NXT parent) | `Monday Night Raw` (2w), `Friday Night SmackDown` (2w), 11 named annual PLEs (`Royal Rumble` → `Wrestlepalooza`) | Keep existing 11 named PLEs on fresh worlds; legacy saves with generic `WWE Premium Live Event` (`calendar-default-special`) → **`SummerSlam`** | Preserves cadence, finances & history |
| `promotion-002` | **AEW** | `NATIONAL` | Real / `LOCKED` | Weekly (`1`), 64 contracts (incl. ROH parent) | `AEW Dynamite` (2w), `AEW Collision` (2w), 10 named annual PPVs (`Revolution` → `Worlds End`) on fresh worlds; older saves may hold generic `AEW PPV` (13w) + `All In` (52w) | **See Section 3 bounded calendar choice below** (`AEW PPV` → `Revolution` if keeping 4+1 cadence; or full named 10-PPV annual slate on fresh/opted-in worlds) | **Owner choice required on existing saves** |
| `promotion-003` | **NJPW** | `NATIONAL` | Real / `LOCKED` | Weekly (`1`), 60 contracts | `NJPW Road Series` (1w), **`NJPW Major Event`** (13w), `Wrestle Kingdom` (52w) | `NJPW Road Series` (keep), `NJPW Major Event` → **`Dominion`** (or quarterly named rotation if expanded later), `Wrestle Kingdom` (keep) | Replaces generic label; zero cadence/finance change |
| `promotion-004` | **NXT** | `RISING` | Real (parent WWE) / `LOCKED` | Bi-weekly (`2`), parent-affiliated roster | `NXT` (2w), **`NXT Special Event`** (26w), `NXT Stand & Deliver` (52w) | `NXT` (keep), `NXT Special Event` → **`NXT Halloween Havoc`**, `NXT Stand & Deliver` (keep) | Replaces generic label; zero cadence/finance change |
| `promotion-005` | **TNA Wrestling** | `RISING` | Real / `LOCKED` | Bi-weekly (`2`), 40 contracts | `TNA iMPACT!` (2w), **`TNA Special Event`** (26w), `Bound For Glory` (52w) | `TNA iMPACT!` (keep), `TNA Special Event` → **`Slammiversary`**, `Bound For Glory` (keep) | Replaces generic label; zero cadence/finance change |
| `promotion-006` | **CMLL** | `INDEPENDENT` | Real / `LOCKED` | Bi-weekly (`2`), 21 contracts | `CMLL Super Viernes` (2w), **`CMLL Major Event`** (26w), `CMLL Anniversary Show` (52w) | `CMLL Super Viernes` (keep), `CMLL Major Event` → **`Homenaje a Dos Leyendas`**, `CMLL Anniversary Show` (keep) | Replaces generic label; zero cadence/finance change |
| `promotion-007` | **ROH** | `INDEPENDENT` | Real (parent AEW) / `LOCKED` | Bi-weekly (`2`), parent-affiliated roster | `ROH Wrestling` (2w), **`ROH Special Event`** (26w), `ROH Supercard of Honor` (52w) | `ROH Wrestling` (keep), `ROH Special Event` → **`Final Battle`**, `ROH Supercard of Honor` (keep) | Replaces generic label; zero cadence/finance change |
| `promotion-008` | **STARDOM** | `RISING` | Real / `LOCKED` | Bi-weekly (`2`), 47 contracts | `STARDOM Live` (2w), **`STARDOM Major Event`** (26w), `STARDOM Dream Queendom` (52w) | `STARDOM Live` (keep), `STARDOM Major Event` → **`All Star Grand Queendom`**, `STARDOM Dream Queendom` (keep) | Replaces generic label; zero cadence/finance change |
| `promotion-009` | **Northstar Pro** | `INDEPENDENT` | Fictional / `STANDARD` | Bi-weekly (`2`), 18 contracts | **`Northstar Pro Flagship`** (2w), **`Northstar Pro Premium`** (26w) | **`Northstar Showcase`** (regular), **`True North`** (major) — *explicit fictional proposal* | Never overwrites human-renamed series; zero forced TV |
| `promotion-010` | **Crown Pro** | `INDEPENDENT` | Fictional / `STANDARD` | Bi-weekly (`2`), 18 contracts | **`Crown Pro Flagship`** (2w), **`Crown Pro Premium`** (26w) | **`Crown Live`** (regular), **`Coronation`** (major) — *explicit fictional proposal* | Never overwrites human-renamed series; zero forced TV |
| `promotion-011` | **Revolution Championship Wrestling** | `INDEPENDENT` | Fictional / `STANDARD` | Bi-weekly (`2`), 18 contracts | **`Revolution Championship Wrestling Flagship`** (2w), **`Revolution Championship Wrestling Premium`** (26w) | **`RCW Uprising`** (regular), **`RCW Breaking Point`** (major) — *explicit fictional proposal* | Never overwrites human-renamed series; zero forced TV |
| `promotion-012` | **Northstar Championship Wrestling** | `INDEPENDENT` | Fictional / `STANDARD` | Bi-weekly (`2`), 18 contracts | **`Northstar Championship Wrestling Flagship`** (2w), **`Northstar Championship Wrestling Premium`** (26w) | **`NCW Frontier Live`** (regular), **`NCW Iron Crown`** (major) — *explicit fictional proposal* | Never overwrites human-renamed series; zero forced TV |
| `promotion-013` | **Apex Alliance** | `INDEPENDENT` | Fictional / `STANDARD` | Bi-weekly (`2`), 18 contracts | **`Apex Alliance Flagship`** (2w), **`Apex Alliance Premium`** (26w) | **`Apex Fight Night`** (regular), **`Apex Summit`** (major) — *explicit fictional proposal* | Never overwrites human-renamed series; zero forced TV |

---

## 3. Bounded AEW PPV Calendar Choice (Owner Decision Required)
In `src/domain/show-calendar.ts`, fresh Genesis worlds already seed **10 named annual AEW PPVs** (`Revolution`, `Dynasty`, `Double or Nothing`, `Forbidden Door`, `Redemption`, `All In`, `All Out`, `WrestleDream`, `Full Gear`, `Worlds End`), whereas older existing worlds created under `majorEventIntervalWeeks = 13` may have **4 quarterly `AEW PPV` slots + 1 annual `All In`**.

Changing an existing save's PPV count from 5/year to 10/year alters AEW's annual PPV revenue and appearance expense volume. Accordingly, MPR10 does **not** alter cadence silently and presents two bounded options for owner sign-off:
1. **Option A — Rename-Only Preservation (Recommended for live/existing saves):** Keep exact existing `cadence_weeks` and `anchor_week` rows on existing saves; retain the generic `AEW PPV` (`calendar-default-special`) until a distinct name per existing occurrence is approved. Fresh Genesis worlds retain the existing 10-PPV annual profile already in `show-calendar.ts`.
2. **Option B — Full 10-PPV Annual Slate Adoption on Existing Saves:** Explicitly opt-in to replace inactive/unbooked generic `AEW PPV` slots with the 10-PPV annual slate starting next season (requires separate financial/balance sign-off because it doubles AEW annual PPV volume on legacy saves).

---

## 4. Real-Era Promoter / Creative Leadership vs. Legal Ownership & Required Portraits

| ID | Promotion | Current Live Default (Fictional) | Proposed Real-Era Promoter / Creative Head (Gated) | Separate Legal / Corporate Owner | Required Owner-Supplied Portrait Filename |
|---|---|---|---|---|---|
| `promotion-001` | WWE | Jordan Hayes | **Paul "Triple H" Levesque** (CCO · Head of Creative) | TKO Group Holdings | `apps/web/public/branding/promoters/wwe-triple-h-portrait.webp` |
| `promotion-002` | AEW | Frankie Fletcher | **Tony Khan** (President & Head of Creative) | All Elite Wrestling, LLC (Khan Family) | `apps/web/public/branding/promoters/aew-tony-khan-portrait.webp` |
| `promotion-003` | NJPW | Ash Brooks | **Hiroshi Tanahashi** (President & Booking Representative) | Bushiroad Inc. | `apps/web/public/branding/promoters/njpw-hiroshi-tanahashi-portrait.webp` |
| `promotion-004` | NXT | Blake Hart | **Shawn Michaels** (SVP of Talent Development Creative) | WWE / TKO Group Holdings | `apps/web/public/branding/promoters/nxt-shawn-michaels-portrait.webp` |
| `promotion-005` | TNA Wrestling | Sam Fletcher | **Tommy Dreamer** (Head of Creative) — *confirm vs. Carlos Silva (President)* | Anthem Sports & Entertainment | `apps/web/public/branding/promoters/tna-promoter-portrait.webp` |
| `promotion-006` | CMLL | Alex Wolfe | **Salvador Lutteroth Lomelí** (President & Chief Promoter) | Promociones México, Coliseo y Revolución | `apps/web/public/branding/promoters/cmll-salvador-lutteroth-portrait.webp` |
| `promotion-007` | ROH | Ellis Mercer | **Tony Khan** (Head of Creative, parent AEW) | Ring of Honor Wrestling Entertainment, LLC | `apps/web/public/branding/promoters/roh-tony-khan-portrait.webp` |
| `promotion-008` | STARDOM | Robin Vale | **Taro Okada** (President & Promoter) | Bushiroad Fight Co., Ltd. | `apps/web/public/branding/promoters/stardom-taro-okada-portrait.webp` |
| `promotion-009` | Northstar Pro | Jamie Mason | Jamie Mason (Fictional Independent Promoter) | Northstar Pro Wrestling Ltd. (Fictional) | `apps/web/public/branding/promoters/northstar-pro-promoter-portrait.webp` |
| `promotion-010` | Crown Pro | Ellis Hayes | Ellis Hayes (Fictional Independent Promoter) | Crown Pro Promotions (Fictional) | `apps/web/public/branding/promoters/crown-pro-promoter-portrait.webp` |
| `promotion-011` | Revolution Championship Wrestling | Alex Quinn | Alex Quinn (Fictional Independent Promoter) | RCW Wrestling LLC (Fictional) | `apps/web/public/branding/promoters/rcw-promoter-portrait.webp` |
| `promotion-012` | Northstar Championship Wrestling | Sam Dawson | Sam Dawson (Fictional Independent Promoter) | NCW Circuit LLC (Fictional) | `apps/web/public/branding/promoters/ncw-promoter-portrait.webp` |
| `promotion-013` | Apex Alliance | Blake Wolfe | Blake Wolfe (Fictional Independent Promoter) | Apex Alliance Wrestling (Fictional) | `apps/web/public/branding/promoters/apex-alliance-promoter-portrait.webp` |

*Until owner-approved promoter portraits are supplied, the compact mobile Rival Promoter Dossier uses the promotion's approved emblem (where present) or a clean neutral monogram badge — zero scraped, generated, or substituted artwork.*

---

## 5. Fresh Genesis, Existing-World Update, Immutable History Proof & Rollback

1. **Zero schema migrations required:** `ppw_show_series.name` already stores display names independently of stable `series_id`, `ppw_booking_drafts.show_name`, and `ppw_completed_shows`.
2. **Fresh Genesis adoption (after owner approval):** Once owner approves the mapping table, flipping `UNIVERSE_CONTENT_MAPPING_APPROVED = true` and updating `src/domain/show-calendar.ts` seeds the approved names for new worlds automatically.
3. **Existing-world safe update:** Run `applyApprovedSeriesContentMapping(pool, { worldId, approved: true, dryRun: true })` to inspect the exact `PlannedSeriesRename[]` list, then apply with `dryRun: false`.
   - **Immutable history guarantee:** Updates ONLY `ppw_show_series.name` for `active = TRUE` rows matching `GENERIC_SERIES_PATTERNS` on non-human promotions (including when explicitly targeted). Never touches:
     - Human-authored series names (e.g., `CWA Ascension`, `CWA Weekly`, custom PPV names)
     - Already-created `ppw_booking_drafts` (`show_name`, `show_day`, `venue_id`, `status`)
     - Historical `ppw_completed_shows`, `ppw_world_news`, `ppw_ledger_events`, `ppw_show_economics`
     - `ppw_broadcast_deals`, `cadence_weeks`, `anchor_week`, `importance`, or company cash/finances
4. **Exact rollback:** Every apply returns the exact `PlannedSeriesRename[]` (`promotionId`, `seriesId`, `previousName`, `proposedName`). Calling `rollbackSeriesContentMapping(pool, { worldId, plan })` atomically restores `ppw_show_series.name` to `previousName` inside a single `FOR UPDATE` World transaction.
5. **Automated proof:** Verified in `tests/mpr10-universe-content.test.ts` (unit) and `tests/mpr10-universe-content-postgres.test.ts` (disposable PostgreSQL: gate block, dry-run, apply, immutable drafts/history/broadcasters/cadence/finances, and exact rollback).

## Continuation decision on recurring event names

The safe rename path requires a canonical company name, a known default series ID and its matching generic name. It skips human-controlled and renamed companies, inactive rows, and real promotion major series that recur more than once a year. **Revolution**, **Dominion**, **Halloween Havoc**, **Slammiversary**, **Homenaje a Dos Leyendas**, **Final Battle** and **All Star Grand Queendom** are examples for owner review on specific annual slots. They are not blanket replacements for each appearance of a recurring generic series. For a legacy save, keep the existing generic row pending an approved rotation at the existing dates, or consider the separately costed calendar change. Fresh defaults come from the original-derived cadence multiplied by the existing engine interval and the current built-in profiles. An event slot alone does not grant a broadcaster or change premium eligibility.

All promoter names, roles, company ownership notes and portrait filenames above are proposals. The recovered research does not establish the role or legal entity at the simulated start for every promotion. The shipped dossier uses the existing in-game name and public house style, with a generic promoter role and approved crest or initials. Canonical creative leadership and legal ownership need era-specific confirmation before adopting the pack.

## Verified default slots in seed 20261019

Calculated Year 1 slots with the genuine factory’s per-company cadence and major interval 13 using `defaults` and `seriesDue`. These are calendar opportunities. Existing delivery and premium eligibility rules determine which cards are booked.

| Promotion IDs | Regular pattern | Major week numbers |
| --- | --- | --- |
| 001 WWE | Raw and SmackDown alternate | 5, 9, 16, 19, 22, 26, 31, 41, 45, 48, 50 |
| 002 AEW | Dynamite and Collision alternate | 11, 15, 21, 26, 30, 35, 39, 42, 46, 51 |
| 003 NJPW | Weekly Road Series | 4, 17, 30, 43 generic and 14 Wrestle Kingdom |
| 004–008 NXT, TNA, CMLL, ROH, STARDOM | Each fortnightly | 7 and 33 generic and 14 marquee |
| 009–013 Northstar Pro, Crown Pro, RCW, NCW, Apex Alliance | Each fortnightly | 25 and 51 generic |

Imported Genesis stores no customized series rows. The default projections above are active when no override exists. Existing custom or inactive rows and booked/confirmed cards remain intact. The real companies’ current brands should be reviewed against the projected game era and verified sources before adding further names.
