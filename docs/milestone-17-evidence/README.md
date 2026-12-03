# Milestone 17 acceptance evidence

Application candidate `f110b26846b8b899e596d952fde4b39091f90d5c`. The comparison uses released M16 `eb8756601e6c70b3daf88e6a408fdde2c5dea9ed`. The candidate continues the existing first-show guide, promotion comparison, direct Book entry, workspace restoration and deferred loading. The resumed work corrects Business report history, the visible unread count, Backstage contrast and Promoter Relations tab wrapping. [Draft PR #159](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/pull/159)

## Signed gameplay

The first-show replay signs in with a disposable invite, names the manager, joins the World, compares and claims a promotion, checks Business and roster, restores the roster search through browser Back and Forward, opens the Contract Desk, books a match and an angle, confirms the card, manually certifies Week 1 and opens the result in Ringside. The final assertions check Week 2, one published show for the manager's company and zero provider calls. [Player journey](../../tests/browser/milestone17-premium.spec.ts) · [M16 recorded requests](m16-signed-journey.json) · [M17 recorded requests](m17-signed-journey.json)

Save & confirm uses separate idempotent save and readiness commands. The client checks the card revision against the save receipt before sending readiness. The signed path uses four requests for each release, comprising two mutations and their two refreshes. M17 reduces the interactions for both Booking Room entry and confirmation from two to one. Booking entry uses two requests in each release. In the recorded trials, entry took 2,515 → 2,804 ms and save with confirmation took 4,420 → 2,024 ms. Shared runner load varied between those trials. The targeted stale and interrupted-response tests exercise preserving authored work and retrying readiness with the original receipt. [Booking recovery](../../tests/browser/card-preserves-stale-draft.spec.ts)

The signed M15 replay checks loan terms, private consent, guest angles, joint title bouts, independent confirmation, supershow publication and return to independent promotion cards. The signed M16 replay checks tactical calls, the weekly recap, tag tournament draws, the round-robin tiebreak, a booked earned title challenge and certified outcomes. These are disposable local Worlds with signed sessions on the production-equivalent build. [Partnership scenario](../../tests/browser/milestone15-forbidden-door.spec.ts) · [Wrestling experience scenario](../../tests/browser/milestone16-experience.spec.ts)

The browser suite also covers ordinary and advanced match rules, decisive and no-winner finishes, exact creative approval and sequenced angles. Programme, Dossier and Champions coverage exercises handoffs and returning to the source desk. The production board covers multiple events, future drafts, submitted cards and off-weeks. [Match formats and turns](../../tests/browser/book-tag-team.spec.ts) · [Finishes](../../tests/browser/match-finish-direction.spec.ts) · [Creative approval](../../tests/browser/creative-consent.spec.ts) · [Angles](../../tests/browser/angle-sequence.spec.ts) · [Dossiers](../../tests/browser/iphone-host.spec.ts) · [Title contenders](../../tests/browser/champions-roster.spec.ts) · [Production board and Programme entry](../../tests/browser/six-week-production-board.spec.ts)

## Transfer and workload

The final Vite entry graph totals **204,748 gzip bytes**. JavaScript uses 47,683 bytes and CSS uses 157,065 bytes. The earlier released M16 build record totals 513,037 bytes. The new entry is 60.1% smaller than that reference and below the 220 KB stretch target. The browser comparison rebuilds both exact release sources with the same local toolchain. Its encoded resource bytes are reported separately from the Vite graph. [Released build record](../development/DEVELOPMENT-LOG.md#2026-12-02--m16-release-and-m17-player-journey-checkpoint)

The measured World fixtures use seed 8213, equal rosters per promotion and the same signed commands on PostgreSQL 16.16 at loopback. Database result bytes are the application JSON-encoded PostgreSQL rows. Changed rows are the query command tags. Physical inserts, updates and deletes are database tuple counters over the complete measured scenario, including preparation and post-publication reads. Host timings on the shared runner varied with concurrent suites. These are local observations. Actual billed Neon compute and transfer remain a separate acceptance activity. [Workload samples](workloads.json)

| Promotions | Weekly requests | SQL statements | Returned rows | Serialized DB result bytes | API bytes | Changed rows |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2 | 4 | 576 | 641 | 116,187 | 940 | 223 |
| 8 | 4 | 982 | 2,656 | 568,202 | 996 | 812 |
| 13 | 5 | 1,366 | 4,482 | 961,080 | 1,176 | 1,296 |

All six certified-week measurements returned the same values for their matched World size. The Book list uses the same four statements and returns the same API bytes in both versions. The M17 Planner adds 20 serialized database bytes for the shared-event projection in each fixture. Home uses three SQL statements, and a direct card load uses six in the ordinary matched workload. Save and readiness retain their previous query counts and response sizes. Measured provider requests were zero.

Physical tuples recorded 132 inserts, 128 updates and zero deletes per build at two promotions, and 455 inserts, 508 updates and zero deletes at eight. Each 13-promotion run recorded 722 inserts and zero deletes. The first update pair was 817 → 822 and the isolated repeat was 822 → 817. Equal query command counts and the reversed differences describe the variation observed in PostgreSQL's counters.

## Browser load and navigation

A signed 390 px Chromium context loaded Home from a fresh cache, reloaded and visited the championship desk, Roster, Backstage, Roster via Back, Business, Career Development and Presentation Studio. Both versions used one signed session request per Home load and zero transferred JavaScript and CSS bytes on warm reload. The cold encoded totals were **513,247 → 204,860 bytes**, a 60.1% reduction. The candidate served 47,809 JavaScript and 157,051 CSS bytes. The 65-second idle window in the two-promotion World recorded zero requests on each release. The eight- and thirteen-promotion fixtures also recorded zero during their four-second idle windows. [M16 browser samples](m16-browser.json) · [M17 browser samples](m17-browser.json)

| Promotions | Cold Home M16 → M17 | Warm Home M16 → M17 | Championship entry M16 → M17 |
| ---: | ---: | ---: | ---: |
| 2 | 7,303 → 3,729 ms | 3,496 → 1,283 ms | 807 → 1,540 ms |
| 8 | 3,819 → 2,560 ms | 1,111 → 1,656 ms | 192 → 616 ms |
| 13 | 2,622 → 2,358 ms | 1,538 → 740 ms | 493 → 486 ms |

First entry to Championships downloads 259,567 encoded JavaScript and CSS bytes in M17. Home plus that desk totals 464,427 bytes. Opening Roster and Business after Championships adds zero JavaScript or CSS, while Backstage, Career Development and Presentation Studio add 24,903, 1,754 and 11,348 bytes respectively. Each first desk visit made one read in both versions. Returning through browser Back to the previous Roster used zero reads in M17 and one in M16. The results describe the recorded route order. Each row is a sample on a shared runner, and timings vary across runs.

## Gameplay captures

The captures show signed disposable gameplay at 320, 390 and 430 px and a 1280 px responsive viewport. Some screenshots crop the relevant panel at that viewport, including the two tournament views. The first-show and partnership capture sequences began at `c80d22f339bbd08a9b2221a8cd066aa548f17bd9`. The final Backstage, Promoter Relations and purchased-skin captures use `f110b26846b8b899e596d952fde4b39091f90d5c`. Review included the appearance and legibility of the promoted show, booking controls, picker, participant labels, roster and contract panels, message thread, press masthead, dock and presentation collection. The reviewed contrast and wrapping corrections are visible in the final Backstage and Promoter Relations captures. The Playwright paths also check keyboard access, focus return, overflow and the reduced-motion preference where exercised.

| Signed gameplay | 320 px | 390 px | 430 px | Desktop |
| --- | --- | --- | --- | --- |
| Promotion comparison | [Open](screens/m17/promotion-comparison-320.webp) | [Open](screens/m17/promotion-comparison-390.webp) | [Open](screens/m17/promotion-comparison-430.webp) | [Open](screens/m17/promotion-comparison-1280.webp) |
| First-show guide and Home | [Open](screens/m17/first-show-home-320.webp) | [Open](screens/m17/first-show-home-390.webp) | [Open](screens/m17/first-show-home-430.webp) | [Open](screens/m17/first-show-home-1280.webp) |
| Established Home | [Open](screens/m17/established-home-320.webp) | [Open](screens/m17/established-home-390.webp) | [Open](screens/m17/established-home-430.webp) | [Open](screens/m17/established-home-1280.webp) |
| More drawer | [Open](screens/m17/more-320.webp) | [Open](screens/m17/more-390.webp) | [Open](screens/m17/more-430.webp) | [Open](screens/m17/more-1280.webp) |
| Booking Room | [Open](screens/m17/booking-room-320.webp) | [Open](screens/m17/booking-room-390.webp) | [Open](screens/m17/booking-room-430.webp) | [Open](screens/m17/booking-room-1280.webp) |
| Match editor | [Open](screens/m17/match-editor-320.webp) | [Open](screens/m17/match-editor-390.webp) | [Open](screens/m17/match-editor-430.webp) | [Open](screens/m17/match-editor-1280.webp) |
| Angle editor | [Open](screens/m17/angle-editor-320.webp) | [Open](screens/m17/angle-editor-390.webp) | [Open](screens/m17/angle-editor-430.webp) | [Open](screens/m17/angle-editor-1280.webp) |
| Participant picker | [Open](screens/m17/participant-picker-320.webp) | [Open](screens/m17/participant-picker-390.webp) | [Open](screens/m17/participant-picker-430.webp) | [Open](screens/m17/participant-picker-1280.webp) |
| Confirmed running order | [Open](screens/m17/confirmed-card-320.webp) | [Open](screens/m17/confirmed-card-390.webp) | [Open](screens/m17/confirmed-card-430.webp) | [Open](screens/m17/confirmed-card-1280.webp) |
| Roster | [Open](screens/m17/roster-320.webp) | [Open](screens/m17/roster-390.webp) | [Open](screens/m17/roster-430.webp) | [Open](screens/m17/roster-1280.webp) |
| Wrestler dossier | [Open](screens/m17/dossier-320.webp) | [Open](screens/m17/dossier-390.webp) | [Open](screens/m17/dossier-430.webp) | [Open](screens/m17/dossier-1280.webp) |
| Business | [Open](screens/m17/business-320.webp) | [Open](screens/m17/business-390.webp) | [Open](screens/m17/business-430.webp) | [Open](screens/m17/business-1280.webp) |
| Contract Desk | [Open](screens/m17/contract-desk-320.webp) | [Open](screens/m17/contract-desk-390.webp) | [Open](screens/m17/contract-desk-430.webp) | [Open](screens/m17/contract-desk-1280.webp) |
| Programmes | [Open](screens/m17/programmes-320.webp) | [Open](screens/m17/programmes-390.webp) | [Open](screens/m17/programmes-430.webp) | [Open](screens/m17/programmes-1280.webp) |
| Championships | [Open](screens/m17/championships-320.webp) | [Open](screens/m17/championships-390.webp) | [Open](screens/m17/championships-430.webp) | [Open](screens/m17/championships-1280.webp) |
| Certified tag cup | [Open](screens/m17/tag-cup-320.webp) | [Open](screens/m17/tag-cup-390.webp) | [Open](screens/m17/tag-cup-430.webp) | [Open](screens/m17/tag-cup-1280.webp) |
| Round-robin standings | [Open](screens/m17/round-robin-320.webp) | [Open](screens/m17/round-robin-390.webp) | [Open](screens/m17/round-robin-430.webp) | [Open](screens/m17/round-robin-1280.webp) |
| Backstage inbox | [Open](screens/m17/backstage-320.webp) | [Open](screens/m17/backstage-390.webp) | [Open](screens/m17/backstage-430.webp) | [Open](screens/m17/backstage-1280.webp) |
| Backstage thread | [Open](screens/m17/backstage-thread-320.webp) | [Open](screens/m17/backstage-thread-390.webp) | [Open](screens/m17/backstage-thread-430.webp) | [Open](screens/m17/backstage-thread-1280.webp) |
| Staff Office | [Open](screens/m17/staff-320.webp) | [Open](screens/m17/staff-390.webp) | [Open](screens/m17/staff-430.webp) | [Open](screens/m17/staff-1280.webp) |
| World and promotions | [Open](screens/m17/world-320.webp) | [Open](screens/m17/world-390.webp) | [Open](screens/m17/world-430.webp) | [Open](screens/m17/world-1280.webp) |
| PPW Wire | [Open](screens/m17/world-media-320.webp) | [Open](screens/m17/world-media-390.webp) | [Open](screens/m17/world-media-430.webp) | [Open](screens/m17/world-media-1280.webp) |
| Promoter Relations | [Open](screens/m17/promoter-relations-320.webp) | [Open](screens/m17/promoter-relations-390.webp) | [Open](screens/m17/promoter-relations-430.webp) | [Open](screens/m17/promoter-relations-1280.webp) |
| Joint supershow | [Open](screens/m17/supershow-card-320.webp) | [Open](screens/m17/supershow-card-390.webp) | [Open](screens/m17/supershow-card-430.webp) | [Open](screens/m17/supershow-card-1280.webp) |
| Joint Ringside | [Open](screens/m17/supershow-ringside-320.webp) | [Open](screens/m17/supershow-ringside-390.webp) | [Open](screens/m17/supershow-ringside-430.webp) | [Open](screens/m17/supershow-ringside-1280.webp) |
| World readiness | [Open](screens/m17/world-readiness-320.webp) | [Open](screens/m17/world-readiness-390.webp) | [Open](screens/m17/world-readiness-430.webp) | [Open](screens/m17/world-readiness-1280.webp) |
| Certified show | [Open](screens/m17/certified-results-320.webp) | [Open](screens/m17/certified-results-390.webp) | [Open](screens/m17/certified-results-430.webp) | [Open](screens/m17/certified-results-1280.webp) |
| Weekly recap | [Open](screens/m17/weekly-recap-320.webp) | [Open](screens/m17/weekly-recap-390.webp) | [Open](screens/m17/weekly-recap-430.webp) | [Open](screens/m17/weekly-recap-1280.webp) |
| Presentation Studio | [Open](screens/m17/presentation-studio-320.webp) | [Open](screens/m17/presentation-studio-390.webp) | [Open](screens/m17/presentation-studio-430.webp) | [Open](screens/m17/presentation-studio-1280.webp) |
| Purchased Retro Booker and Inferno | [Open](screens/m17/purchased-results-skin-320.webp) | [Open](screens/m17/purchased-results-skin-390.webp) | [Open](screens/m17/purchased-results-skin-430.webp) | [Open](screens/m17/purchased-results-skin-1280.webp) |

### Matched and corrected scenes

| Scene | Before | After |
| --- | --- | --- |
| Promotion comparison | [Open](screens/m16/promotion-comparison-320.webp) | [Open](screens/m17/promotion-comparison-320.webp) |
| First-show onboarding | [Open](screens/m16/first-show-home-390.webp) | [Open](screens/m17/first-show-home-390.webp) |
| Booking entry | [Open](screens/m16/booking-room-390.webp) | [Open](screens/m17/booking-room-390.webp) |
| Confirmed card | [Open](screens/m16/confirmed-card-390.webp) | [Open](screens/m17/confirmed-card-390.webp) |
| Backstage contrast | [Open](screens/before-polish/backstage-thread-320.webp) | [Open](screens/m17/backstage-thread-320.webp) |
| Supershow tab wrapping | [Open](screens/before-polish/promoter-relations-320.webp) | [Open](screens/m17/promoter-relations-320.webp) |

The partnership and wrestling experience replays also recorded tactical booking, the full TV and PPV recap, an off-week, the Booker’s Notebook and offline Ringside. [Gorilla calls](screens/m17/booking-audibles-390.webp) · [TV and PPV recap](screens/m17/tv-ppv-weekly-recap-390.webp) · [Off-week recap](screens/m17/dark-week-390.webp) · [Booker’s Notebook](screens/m17/bookers-notebook-390.webp) · [Offline Ringside](screens/m17/ringside-offline-390.webp) · [Talent counteroffer](screens/m17/talent-counteroffer-390.webp) · [Media play](screens/m17/media-delivered-390.webp)

## Verification record

- Exact-candidate hosted integration passed the production-equivalent build, Chromium regression, 1,368 domain tests, four toolkit tests, replayed migrations, signed single-manager and multiplayer gameplay, all 249 PostgreSQL tests, the mixed human and AI Programme scenario and 52-week season certification. The hosted season certified all eight promotions in Week 52. The domain command reported 243 gated skips. [Hosted integration](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/actions/runs/46955274711)
- Exact-candidate hosted authentic Genesis imported 643 wrestlers and 13 promotions from original main and certified the opening week. [Hosted Genesis](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/actions/runs/46955690356)
- Local verification passed 1,368 domain cases and four toolkit cases. The separate disposable PostgreSQL gate passed all 249 cases at the preceding checkpoint. The exact-candidate local signed M15, M16 and M17 replays passed. The isolated eight-promotion fixture certified all 52 weeks and completed annual recalibration.
- The production build verified 13 approved source media files, 15 built media files, the championship assets and all 95 approved original Legends assets, including the correct Taz image. Browser verification exercises playback of the approved films.
- The application changes concern presentation, client navigation and bounded read projections. The released 156-week comparison is in the M16 evidence. [M16 long-run evidence](../milestone-16-evidence/README.md#verification-and-measurements)

## Independent acceptance

Use the existing draft PR and its exact application candidate. The milestone uses the released M16 schema. If release rollback is needed after separate owner authorisation, the released M16 application can run on that schema. The season progression and simulation code match M16. Physical iPhone, standalone iOS PWA, Safari and billed Neon remain open. [Physical iPhone acceptance script](iphone-review.md)
