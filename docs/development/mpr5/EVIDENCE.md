# MPR5 verification evidence

Released MPR4 baseline: `cd0c06242872953c12acd794b674c8f344f36e9e`. Active branch: `multiplayer-readiness/mpr5-living-world` (Issue #180).

## Section A — Rival broadcasts and public Results

### Projection, presentation and PPV buys
- `src/db/public-completed-show.ts` (`readPublicCompletedShow`) reuses its existing first query with a `LEFT JOIN` to `ppw_show_economics` selecting only public audience fields (`bookingClass`, `audienceFormat`, `householdRating`, `ppvBuys`), with zero extra SQL queries and zero private financial, cost, revenue, attendance, staff, gorilla or cosmetic skin fields.
- `src/db/industry-world-hub.ts` (`readIndustryWorldHub`) selects `e.ppv_buys` on its existing `broadcasts` query (0 extra queries), exposing certified PPV buys (`number`) and preserving `null` for historical missing buys while distinguishing genuine `0` from `null`.
- `src/ui/show-results.ts` (`renderPublicResults`) opens rival completed published shows directly to their entire certified public card with zero progressive reveal controls (`Reveal next segment`, `View full show`), zero intro video playback, zero `After the Bell` tab, zero private brief/accounts/commentary and zero legacy `/events/*.svg` requests.
- Rival public Results use approved Arena Pulse artwork (`/branding/arena-pulse/weekly-match.webp` for PPV and `/branding/arena-pulse/home-arena.webp` for regular/TV), actual promotion identity (bundled fictional emblems or clean non-clipping brand crest), certified show/edition names and a certified summary strip (`SHOW CROWD`, `PPV BUYS` / `Unavailable` or `TV RATING`, `CERTIFIED CARD`), plus in-flow `Back to top`.
- Broadcasts and Standings replace `"PPV · no TV rating"` with `"PPV · <buys> buys"` or explicit `"PPV · Buys unavailable"`, keep TV ratings separate (`"TV · <rating> rating"`), retain promotion crests on premium rows with gold accent trim, and scale long abbreviations (`data-long-mark="true"`, including `STARDOM`) cleanly inside crests at 320, 390 and 430 px with zero clipping or horizontal overflow.
- Owner Results preserve MPR4 progressive-only opening, archives, custom posters and skin entitlements; missing historical PPV buys on owner PPV reports also render explicitly as `Unavailable`.

### Artwork status
- No new artwork was generated or substituted. Existing approved Arena Pulse assets (`weekly-match.webp`, `home-arena.webp`) and existing bundled fictional promotion emblems cover rival public Results headers cleanly; if dedicated rival PPV/TV public banner art is later desired, that would be an optional owner/ChatGPT artwork pass.

### Matched workload measurements (Section A vs released MPR4 baseline)
Measured on disposable PostgreSQL 16 (`ppw_test`) against the same two-owner seeded World with TV (`Ascension`, 0.38 rating) and PPV (`The Lottery`, 48,250 buys) completed shows:

| Workload | Queries (Base → Cand) | Rows (Base → Cand) | SQL result bytes (Base → Cand) | JSON body bytes (Base → Cand) | Changed rows | Provider calls |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `public-results-tv` | 3 → 3 | 4 → 4 | 1,139 → 1,233 | 300 → 385 | 0 | 0 |
| `public-results-ppv` | 3 → 3 | 4 → 4 | 1,145 → 1,241 | 303 → 390 | 0 | 0 |
| `owner-results-tv` | 5 → 5 | 5 → 5 | 2,335 → 2,335 | 1,797 → 1,797 | 0 | 0 |
| `industry-hub` | 4 → 4 | 5 → 5 | 1,431 → 1,466 | 1,414 → 1,445 | 0 | 0 |
| `industry-news` | 5 → 5 | 4 → 4 | 1,174 → 1,174 | 1,112 → 1,112 | 0 | 0 |

### Section A verification
- `npm run typecheck`: passed.
- `npm run web:build`: passed (`initialJs: 53,503`, `initialCss: 168,361`, `total: 221,864`, `bookingEditor: 61,350` gzip bytes).
- Disposable PostgreSQL 16 (`tests/public-completed-show-postgres.test.ts`, `tests/industry-world-hub-postgres.test.ts`): 2 passed, 0 failed, 0 skipped — verifies TV, positive/zero/missing PPV buys, AI published vs unfinished/hidden, forbidden-field checks and 3-query/4-query budgets.
- Chromium browser suite (`tests/browser/mpr5-rival-broadcasts.spec.ts`, `tests/browser/public-spectator.spec.ts`, `tests/browser/ai-programme-news.spec.ts`, `tests/browser/v22-world-review.spec.ts`, `tests/browser/phase50-media-edition-links.spec.ts`): 7 passed, 0 failed across 320, 390 and 430 px; visually inspected rendered 320 and 390 px captures for Broadcasts and Public PPV.
- Skipped in this slice: full unit/PostgreSQL/signed integration suite and hosted CI (reserved for integrated Section D checkpoint). Physical iPhone checks remain owner-side.

## Section B — News and Dirt Sheets

### Significance ranking, reveal gating and deduplication
- `src/db/weekly-news-priority.ts` and `src/domain/weekly-world-editorial.ts` align SQL and UI priority weights using existing certified event evidence (no wrestler-name special cases, no new AI calls, no schema migrations): World title (100), genuine Legend arrival (`legend:*` / `LEGEND_ARRIVED`, 99), 5.00★ classic (98), substantial career breakthrough (`breakthrough:*` / `CAREER_BREAKTHROUGH`, 97), headliner signing (96), non-world title / MAJOR retirement (95), tournament final (94), concealed finish (91), major event (90/89), 4.50–4.99★ strong match (85), routine match (76), ordinary signing (40), broadcast notice (10).
- `src/db/world-news.ts` (`composeWorldNews`) caps routine `match:*` highlights to at most one per promotion per week while keeping all special matches (foreign object, DQ, 5★ classic, or certified `replay_moment` beat), preventing repetitive strong-match cards from crowding out breakthroughs, titles and arrivals.
- `src/db/industry-world-hub.ts` gates `LEGEND_ARRIVED` ledger headlines on `EXISTS (SELECT 1 FROM ppw_legend_reveals_seen ... WHERE player_id = $6)` within the existing `stories` query (0 extra SQL queries), so unseen Legend discoveries remain strictly hidden per manager.
- `src/ui/industry-world-hub.ts` unifies Official News card ordering by `(data-news-priority DESC, data-news-key ASC)`, deduplicates `CAREER_BREAKTHROUGH` ledger headlines against same-week `breakthrough:<personId>` news stories, features high-significance items (`>= 94`, up to 4 per week) so breakthroughs are never demoted into briefs, and promotes the #1 ranked story cleanly to `.ppw-news-lead`.

### Dirt Sheets spacing and baseline alignment
- `src/ui/industry-world-hub.css` and `apps/web/arena-pulse-world.css` remove inherited `padding-bottom: 8px` on `.ppw-dirt-outlet`, align `.ppw-v22-dirt-attribution` on `align-items: baseline`, add clean vertical separation between `.ppw-news-desk`, `.ppw-v22-rumour`, and long headlines, and place `.ppw-news-story > small.ppw-industry-muted` on its own block line above action buttons.
- Harmless colourful rumours and wild theories stay on the Dirt Sheets desk with explicit `Unconfirmed report` / `Unconfirmed gossip` badges and outlet/byline attribution; speculation is never presented as certified fact.

### Section B verification
- Unit (`tests/weekly-world-editorial.test.ts`): 25 passed, 0 failed, 0 skipped — verifies Legend arrival, 5★ classic and career breakthrough outranking routine 4.50–4.75★ matches, deterministic tie ordering and quiet weeks.
- Disposable PostgreSQL 16 (`tests/world-news-postgres.test.ts`, `tests/industry-world-hub-postgres.test.ts`): 5 passed, 0 failed, 0 skipped — reproduces Dean Malenko `LEGEND_ARRIVED` (visible/ranked #1 for `ownerA` who saw the reveal; hidden for `ownerB` who has not) and Hank Walker `breakthrough:<personId>` outranking repetitive 4.55–4.75★ matches while holding `industry-hub` to 4 queries and `industry-news` to 5 queries.
- Chromium (`tests/browser/mpr5-news-disclosure-nav.spec.ts`, `tests/browser/world-news.spec.ts`, `tests/browser/news-editions.spec.ts`, `tests/browser/injury-news.spec.ts`, `tests/browser/championship-news.spec.ts`, `tests/browser/v22-world-review.spec.ts`): all passed; visually inspected 320 and 390 px rendered captures for Official News and Dirt Sheets (including single-baseline outlet/byline alignment at 390 px, clean wrap at 320 px and zero horizontal overflow at 320/390/430 px).

## Section C — Disclosure persistence and navigation

### Scoped `Reveal post-show updates` persistence
- `src/ui/ringside-progress.ts` adds `publishedPostShowPeriod`, `readPostShowUpdatesRevealed`, and `writePostShowUpdatesRevealed`, keyed by `"ppw-postshow-updates:v1:" + JSON.stringify([worldId, playerId, publishedYear, publishedWeek, worldYear, worldWeek])`, with an in-tab `Map` fallback when `localStorage` is unavailable or throws.
- Wired into both `src/ui/world-home.ts` (`details.ppw-home-show-updates`) and `src/ui/control-v22.ts` (`mountNotifications`, scoped from `apps/web/src/main.ts`) with **0 new SQL queries, 0 DB writes, and 0 provider calls**.
- Future/unpublished spoiler items (`(item.year, item.week) > (world.year, world.week)`) return `null` from `publishedPostShowPeriod` and are never auto-revealed or persisted.
- **Explicit persistence scope limit**: `Reveal post-show updates` persistence is **browser-local** (`localStorage` on the active device/origin, or in-tab memory if storage is blocked). It persists across route changes and reloads on the same device/browser for the same `(worldId, playerId, publishedWeek)` without adding database writes; it does **not** sync across different devices or browsers (a second device starts sealed for that published week until tapped).

### Shared `Back to top` rollout
- Reused MPR4 `src/ui/back-to-top.ts` (updated to scroll full-page surfaces cleanly to `window.scrollTo({top: 0, behavior})` so top headings are never left behind the 84 px sticky `#account` bar, while supporting nested scrollers via optional `scroller` and `<dialog>` containers, `prefers-reduced-motion: reduce`, focus transfer, and zero global listeners) on:
  - News (`Official News` / `Dirt Sheets`, hidden when `< 3` items) and Broadcasts (hidden when `< 5`)
  - Promotions (`STANDINGS`, hidden when `< 5`) and Almanac (`HERITAGE` hidden when `< 4`, `RECORDS` hidden when `< 5`)
  - Legends Vault (hidden when `< 4`) and My Collection album (hidden when `< 6`)
  - Wrestler Dossier (`src/ui/wrestler-profile.ts`, overlay-aware, hidden on short `< 2`-contract Contract tabs)
  - Roster and Talent Market (`src/ui/roster-market.ts`, hidden when `< 5` visible cards)
  - Backstage (`src/ui/persona-desk.ts`: Inbox hidden when `< 5` visible rows, People hidden when `< 6`, Promises hidden when `< 5`, and long Threads with `>= 4` bubbles/chapters supporting both desktop nested pane and mobile document scroll).

### Section C verification
- Unit (`tests/weekly-world-editorial.test.ts`): verifies world/player/published-week isolation, next-week reset, future/unpublished rejection and throwing-storage in-tab fallback.
- Chromium (`tests/browser/mpr5-news-disclosure-nav.spec.ts` + `tests/browser/ringside-review.spec.ts` 65/65 passed): verifies persistence across route changes and reloads on Home & Notifications, zero extra RPC calls, isolation across players/worlds/next-week/unpublished items, storage-throws fallback, and `Back to top` across all 8 target surfaces (visibility on long views, hidden on short/empty filters, keyboard Enter + reduced-motion scroll-to-top, 44 px touch target, clear of floating dock and zero overflow at 320/390/430 px). Visually inspected 320 and 390 px captures.

### Matched workload measurements (Sections A–C vs released MPR4 baseline)
| Workload | Queries (Base → Cand) | Rows (Base → Cand) | SQL result bytes (Base → Cand) | JSON body bytes (Base → Cand) | Changed rows | Provider calls |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `public-results-tv` | 3 → 3 | 4 → 4 | 1,139 → 1,233 | 300 → 385 | 0 | 0 |
| `public-results-ppv` | 3 → 3 | 4 → 4 | 1,145 → 1,241 | 303 → 390 | 0 | 0 |
| `owner-results-tv` | 5 → 5 | 5 → 5 | 2,335 → 2,335 | 1,797 → 1,797 | 0 | 0 |
| `industry-hub` | 4 → 4 | 5 → 5 | 1,431 → 1,466 | 1,414 → 1,445 | 0 | 0 |
| `industry-news` | 5 → 5 | 4 → 4 | 1,174 → 1,174 | 1,112 → 1,112 | 0 | 0 |
| `post-show-disclosure` | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | 0 | 0 |
| `signed-owner-results` (`milestone17-iphone-refinement`) | 5 → 5 | 9 → 9 | 3,909 → 3,909 | 3,488 → 3,488 | 0 | 0 |

## Section D — Integrated acceptance

### Signed two-manager disposable PostgreSQL playtest
- Added `tests/browser/milestone17-mpr5-living-world.spec.ts` (and registered it in `.github/workflows/verify.yml` under `ppw-signed-premium/mpr5`) exercising real cookie authentication for both `managerId` (`Crown Wrestling`) and `rivalManagerId` (`Atlas Wrestling`) plus AI promotion `STARDOM`:
  - Rival PPV (`The Lottery`, 48,250 buys), legacy AI PPV (`Winter Heritage`, missing `ppv_buys = NULL` → `PPV · Buys unavailable`), and `STARDOM` TV (`0.42 rating`, non-clipping crest) on `#/broadcasts`; rival PPV opens directly to the full certified card with Arena Pulse `weekly-match.webp`, visible Atlas Wrestling crest emblem, zero progressive/private/legacy controls, and zero `/events/*.svg` requests.
  - Official News ranks revealed Dean Malenko (`LEGEND_ARRIVED`) and Hank Walker (`breakthrough:*`) ahead of repetitive 4.75★ matches for Manager A, while keeping Dean Malenko hidden for Manager B (who has not seen the reveal); Dirt Sheets displays `Unconfirmed report` with zero horizontal overflow at 320, 390 and 430 px.
  - `Reveal post-show updates` persists across Broadcasts/News navigation and full reload for Manager A while remaining sealed for Manager B on the same browser/origin; `Back to top` scrolls back to `scrollY <= 4` cleanly above the floating dock.
- Visual inspection of signed mobile captures caught two defects prior to final verification, both fixed and re-verified:
  1. `.ppw-results-premium-intro img { z-index: -2 }` in `src/ui/show-results.css` was pushing rival promotion emblems behind `.ppw-public-brand-crest`'s background; fixed in `src/ui/ringside-broadcast.css` (`z-index: 1; box-sizing: border-box; display: block !important`) and locked with a visibility assertion in `milestone17-mpr5-living-world.spec.ts`.
  2. Importing `./back-to-top.css` directly from `src/ui/back-to-top.ts` broke Node's `tests/industry-filter-ui.test.ts` (`ERR_UNKNOWN_FILE_EXTENSION`); moved the stylesheet import to `apps/web/src/workspace-styles.ts` so `back-to-top.ts` remains pure DOM/Node-safe.

### Final coordinated local verification
- `npm run typecheck`: passed (0 errors).
- `npm run web:release`: passed (`initialJs: 53,984`, `initialCss: 168,497`, `total: 222,481`, `bookingEditor: 61,348` gzip bytes; 39 approved built media files, 12 broadcast introductions [28,242,847 bytes], 95 original Legends and Bobby Heenan verified).
- `node scripts/ppw.mjs verify unit`: **1,442 passed, 0 failed, 281 skipped** (standard PG-gated tests skipped in unit mode, all executed in `verify postgres`).
- `PPW_NEON_TEST_URL=... node scripts/ppw.mjs verify postgres`: **289 passed (285 + 4), 0 failed, 0 skipped**.
- Full Chromium browser suite (`playwright.config.ts`, 556 cases across shard 1/2 + shard 2/2): **513 passed (263 + 250), 0 failed, 43 skipped** (standard `PPW_M8_DATABASE_URL`-gated signed tests skipped in mock-browser mode).
- Signed disposable PostgreSQL playtests (`playwright.milestone8.config.ts` on `ppw_m8`):
  - `milestone17-mpr5-living-world.spec.ts`: **1 passed, 0 failed**.
  - `milestone17-mpr4-broadcast.spec.ts`: **1 passed, 0 failed**.
  - `milestone17-mpr2.spec.ts`: **1 passed, 0 failed**.
  - `milestone17-iphone-refinement.spec.ts` (`signed Legends Vault` + `signed show results`): **2 passed, 0 failed** (matched signed owner Results read: 5 statements, 9 rows, 3,909 SQL bytes, 3,488 response bytes, 0 changed rows).

### Genuine skips, limits and owner review items
- **Skipped locally**: Hosted GitHub Actions integrated + WebKit workflow (`verify.yml`, triggered automatically on the draft PR head), optional 156-week replay (`ppw-long-run` label), and physical iPhone Safari / standalone play (owner-side).
- **Persistence limit**: `Reveal post-show updates` persistence is browser-local (`localStorage` scoped to `[worldId, playerId, publishedYear, publishedWeek, worldYear, worldWeek]`, with in-tab fallback if storage is blocked); it does not sync across separate devices/browsers.
- **Artwork**: Zero new artwork generated or substituted; rival public Results reuse approved Arena Pulse (`weekly-match.webp`/`home-arena.webp`) and existing fictional promotion emblems. Dedicated rival PPV/TV public banner art remains an optional future owner/ChatGPT pass if desired.
- **No schema migrations, no production Neon access, no paid AI calls, no automatic World advancement, no cron activation, no merge/deploy, no MPR6.**


