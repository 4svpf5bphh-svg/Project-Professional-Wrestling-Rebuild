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
