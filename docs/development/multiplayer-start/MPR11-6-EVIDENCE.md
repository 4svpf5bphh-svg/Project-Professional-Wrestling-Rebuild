# MPR11.6 — Multiplayer Rehearsal Corrections Evidence

Base verified `main` commit: `c567c34dc54fe7e9342507fdd49691c519ed0d82`  
Branch: `fixes/mpr11-6-multiplayer-rehearsal`  
Scope: Owner feedback from the private two-player rehearsal (`Crown Pro` vs `Next Level Entertainment`). No production deployment, `main` merge, live Neon mutation, World reset, cron activation, or interference with Codex's experimental Arena Pulse V4 branch.

## Summary of Corrections

1. **Completed achievements (`src/domain/promoter-achievements.ts`, `src/ui/achievements-desk.ts`, `src/ui/history-v22.css`, `src/ui/kayfabe-desk.ts`)**
   - Unhid `.ppw-trophy-item-description` on Trophy Room tiles so every earned and in-progress achievement displays its genuine requirement text.
   - Added optional `recorded?: number` on `PromoterAchievement` populated directly from the existing single SQL counter read (zero extra DB queries per achievement) and formatted via `formatAchievementRecorded(...)` (e.g. `Recorded: 4 shows`, `Recorded: 3,940 total fans`, `Recorded: 2 hot segments`, `Recorded: 2 profitable shows`).
   - Removed generic `"Achievement unlocked"` copy where the `✓` completion indicator already communicates completion.

2. **Human Rivalry — mobile layout (`src/ui/industry-world-hub.ts`, `src/ui/fidelity.css`)**
   - Updated `.ppw-public-pair` to `minmax(0,1fr) auto minmax(0,1fr)` with top-aligned `VS` indicator between crests and natural multi-line wrapping (`overflow-wrap: break-word; word-break: normal`) plus narrow-phone scaling (`@media(max-width:360px)`) so `Crown Pro`, `Next Level Entertainment`, and the maximum permitted 56-character company name wrap cleanly on word boundaries without colliding with `VS`.
   - Separated rival show details (`.ppw-public-rival-show`) from the `Read rival results` button (`.ppw-public-rival-action`, `min-height: 45px`), stacking vertically at `<=440px` with `flex: 0 0 auto` so there is crisp separation without layout bloat.

3. **Default television and event graphics (`src/ui/standard-event-graphic.ts`, `src/ui/standard-event-graphic.css`, `src/ui/event-artwork.ts`, `src/ui/show-results.ts`, `src/ui/world-home.ts`, `src/ui/results-archive.ts`, `src/ui/card-editor.ts`)**
   - Centralised fallback event presentation in `createStandardEventGraphic(...)` using the current Arena Pulse navy/graphite palette with restrained type-specific accents (`TV`, `PPV`, `LIVE`) across `hero` (Completed Show Results), `compact` (Home), `thumbnail` (Tape Library / Results Archive), and `booking` (Booking Room fallback).
   - Removed the four obsolete purple-and-blue generic fallback SVGs from the active web bundle (`apps/web/public/events/custom-weekly.svg`, `custom-premium.svg`, `weekly.svg`, `signature.svg`).
   - Preserved all purchased Broadcast Packages, animated Event Posters, Results Skins, custom PPV posters, and existing entitlements.

4. **Right Hand favour — championship eligibility, voluntary promo vacancy, expiry vacancy & advice (`db/migrations/0257_favour_championship_vacancy.sql`, `src/db/show-card-editor.ts`, `src/db/championship-vacancies.ts`, `src/db/resolve-canonical-show.ts`, `src/db/week-advancement.ts`, `src/db/canonical-segment-evaluation.ts`, `src/db/head-booker.ts`, `src/db/player-world-overview.ts`, `src/domain/angle-scene.ts`, `src/domain/segment-booking.ts`, `src/domain/segment-results.ts`, `src/domain/right-hand.ts`, `src/simulation/legacy/show-segments.ts`, `src/ui/card-segment-model.ts`, `src/ui/card-editor.ts`, `src/ui/championship-desk.ts`)**
   - Separated temporary Right Hand favour agreements (`founding_home_contract_id IS NOT NULL`) from talent-sharing pact restrictions in `show-card-editor.ts`, allowing favour talent to compete for, win, defend, lose, and voluntarily vacate championships under ordinary division, match-type, and team rules without extending dates or contract length.
   - Added explicit booker-selected voluntary championship vacancy (`scene.purpose === "VACATE_CHAMPIONSHIP"` + `vacatedChampionshipId`) on `PROMO`/`INTERVIEW` segments; takes effect only upon authoritative show certification in `resolveCanonicalShow` (never on draft save).
   - Extended `settleDepartedChampions` so both deadline expiry (Week 10 rollover) and exhausted dates (`remaining_dates = 0`) cleanly vacate any singles or tag championship held by a favour wrestler when no other live promotion contract exists, closing active interim cycles, preserving reign history and defences, recording `end_reason = 'FAVOUR_EXPIRED'`, and publishing official PPW Wire news once via `publishChampionshipVacancyNews` (`ON CONFLICT DO NOTHING`, `source_kind = 'TITLE'` on-show / `'EVENT'` off-show).
   - Added concise, deterministic Brick/Syble Right Hand advice (`favourChampionAdvice`) on newly crowned favour champions and approaching expiry/final appearance — zero AI API calls, zero extra DB round trips, and suppressed once booked or outside key transitions to avoid weekly spam.

5. **Promoter Relations — Media Plays formatting (`src/ui/promoter-relations.ts`, `src/ui/promoter-relations.css`)**
   - Replaced misplaced `.ppw-tv-history` 3-column grid reuse on published press history with dedicated `.ppw-press-history` layout: category top-left, period top-right (wrapping cleanly when narrow), and full-width statement body beneath with consistent horizontal padding and readable line height across `Take a Shot`, `Stir Speculation`, `Make Public Promise`, and all other Media Play categories.

6. **Almanac navigation (`src/ui/industry-world-hub.ts`, `tests/browser/milestone17-december-refinement.spec.ts`)**
   - Removed the `Promoter Relations` action from `historyBar` on all Almanac views (`Record Book`, `Hall of Fame`, `Annual Awards`, `World Moments`) while retaining Back navigation, KP balance, Almanac tabs, bottom navigation, and `Promoter Relations` on Industry, Broadcasts, News, and Business screens.

## Required Migration

- `db/migrations/0257_favour_championship_vacancy.sql` (also wired into `.github/workflows/verify.yml` migration rehearsal list `025[1-7]_*.sql`):
  - **Justification**: `ppw_championship_reigns.end_reason` has a database CHECK constraint restricting valid vacancy reasons. Adding `'FAVOUR_EXPIRED'` via an idempotent `NOT VALID` -> drop old constraint -> `VALIDATE CONSTRAINT` block allows favour agreement expiry vacancies to be recorded distinctly from voluntary relinquishments, retirements, or ordinary departures without locking or rewriting existing reign rows. Rehearsed twice idempotently on PostgreSQL 16.

## Verification Evidence

- **TypeScript & Build**: `npm run typecheck`, `npm run web:build`, `node scripts/verify-legend-release-bundle.mjs` — all passed.
- **Unit suite**: `npm test` — **1,607 passed, 0 failed** (including `tests/mpr11-6-rehearsal-corrections.test.ts`).
- **PostgreSQL 16 integration suite** (disposable Docker Postgres migrated through `0257` with double replay of `0257`): **17 passed, 0 failed** across `tests/mpr11-6-favour-championship-postgres.test.ts` (all 11 required lifecycle scenarios including singles/tag expiry, promo vacancy, final-appearance title change, retry idempotency, multiplayer isolation), `championship-settlement`, `championship-creation`, `kayfabe-points`, `overview`, `mpr11-5-rivalry`, `tag-resolution`, and `world-resolution-journey`.
- **Browser regression & mobile captures (320, 390, 430 px)**:
  - Existing regression specs (`achievements`, `home-functional-dashboard`, `mpr5-rival-broadcasts`, `broadcast-packages`, `animated-event-posters`, `presentation-recovery`, `world-records`, `world-honours`): **30 passed, 0 failed**.
  - Signed live-PostgreSQL `milestone17-december-refinement.spec.ts`: **1 passed** (320/390/430/1280 px, confirming `#/records` has 0 `Promoter Relations` buttons).
  - New `tests/browser/mpr11-6-rehearsal-corrections.spec.ts`: **3 passed (320, 390, 430 px)** capturing 36 mobile PNGs under `docs/development/multiplayer-start/mpr11-6-evidence/` (all visually inspected; zero horizontal overflow, zero `/events/*.svg` fallback requests).

## Hosted verification follow-up

Hosted verification follow-up: Genesis passed at `04b550521f940f617be99a0fd977d1ec25d100fd` (run 50305849981); Verify rebuild (run 50305850011) failed in both Chromium and WebKit at the legacy signed booking poster test because the new HTML fallback has no image `src`. The targeted test now checks the standard booking PPV graphic, Crown Wrestling mark, event name and absence of premium or custom art both after failed premium artwork and after entitlement removal. Existing premium/custom image checks are retained. Hosted verification of the follow-up is pending; no production action.

Second hosted verification follow-up: Verify rebuild run 50309211591 at `92c7b729ca19fc88d90961f6eb9ccc3f6bb7a732` progressed beyond the legacy PPV fallback test, then failed in both browser jobs at `milestone17-mpr86-player.spec.ts:64`, which still required Promoter Relations on the Record Book. The signed journey now asserts the Record Book is visible and Promoter Relations absent at all three phone widths, and confirms the action remains visible on Industry. Baseline mode and the remaining signed booking/results journey are preserved. Exact-tip hosted verification is pending. No production changes.

Third hosted verification follow-up: Verify rebuild run 50313144771 at `488e9554a16c8d4a495845a52374dbea2584402b` passed the full WebKit job and progressed beyond the signed Almanac regression. Chromium stopped at `milestone8-authenticated.spec.ts:301`: the certified championship was vacant, but the test searched for the legacy label `Voluntary` instead of the explicit `Vacated Voluntarily` now rendered by `championship-desk.ts`. The signed test retains the actual vacancy and lineage verification and asserts the exact new reason label. The subsequent workflow browser specs were inspected for related stale UI assertions; no further confirmed conflict was found. Exact-tip hosted verification remains pending; no production changes.
