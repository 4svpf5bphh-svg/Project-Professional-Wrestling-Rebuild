# Milestone 12 verification

The released comparison is V22.2 at `818ad018fb571a5459226fadbb6667ec369d2f8f`. The milestone branch began at `8e6e2a568b43419173bea826b93b9ef325fa478f`. Application checkpoint `cc51fa4af594ebbb9fd0d3c9706cb52219b64e96` includes the signed capacity regression and the routine Home projection. [Checkpoint ledger](../development/DEVELOPMENT-LOG.md) · [Draft review and exact-head checks](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/pull/154/checks)

## Certified gameplay

| Case | Observed outcome | Reproduction |
| --- | --- | --- |
| Loaded singles finish history | The original scoring path rejected a null winner. The corrected history-aware signed show certified three draws. The current champion retained without a defence, the vacant title stayed vacant, and a decisive programme finale stayed pending. An authorized injury stop ended a timed draw early without awarding a win. | [Scoring](../../tests/legacy-match-scoring-postgres.test.ts) · [two-manager browser](../../tests/browser/milestone8-multiplayer.spec.ts) · [Ringside result](certified-draws.png) |
| Weekly career accounting | A four-star singles appearance took both wrestlers from 50.00 to 50.21 experience on the original query and from 50.00 to 50.13 with the correction. Mixed legacy and normalized records credit each wrestler once per bout. Both bouts count when they wrestle twice. | [Career settlement](../../tests/singles-career-settlement-postgres.test.ts) |
| Official evidence and gossip | The old title headline generated no follow-up. The new identity-based edition advanced one case across a certified title transfer. Replay preserved one chapter and one follow-up. Angles and breakout stories follow people across ring-name changes while remaining labelled speculation. | [World News](../../tests/world-news-postgres.test.ts) and [story variants](../../tests/world-news.test.ts) |
| Exclusive offers | Two managers tendered for the same broadcaster, sponsor and referee while both offers remained private. The award was unique and used the certified audience and staff terms. Concurrent retry and reversed inputs produced the same outcomes. Owners received private results. | [PostgreSQL](../../tests/sealed-markets-postgres.test.ts) and [signed browser](../../tests/browser/milestone12-recovery.spec.ts) |
| Dark week and manual resumption | The signed World refused an unfinished week. After both approvals, two human companies took dark weeks and the AI certified a show using final contract dates. The signed locked-capacity fixture required fresh approvals, preserved the authored card and charged only the show that ran. The PostgreSQL recovery boundary refused changes after clearance. | [Pre-lock consent](mutual-dark-week.png) · [Locked recovery](locked-recovery-consent.png) · [Signed capacity test](../../tests/browser/milestone12-capacity.spec.ts) · [PostgreSQL](../../tests/world-arbitration-journey-postgres.test.ts) |

The signed host uses loopback PostgreSQL and asserts zero AI-provider requests. Commercial and staff awards begin the following week. Staff offers check four weeks of committed salary across pending offers. Partner fit uses the existing certified audience model, and agreements retain their signed TV night. Legacy gossip cases expire naturally and previous newspaper editions remain published.

## Presentation and workload

The baseline signed Backstage screen had 13 primary filter buttons and a 1px border on both the search wrapper and search field at 320 and 390 pixels. The new screen has four primary views. World Mail and People remain reachable. The booking picker keeps its contextual filters in a disclosure. Discard requires the Card actions disclosure and confirmation.

Two existing Home images are served separately, with identical bytes checked by the browser regression. The strict 643-person workload still fits 15 SQL statements across Home, roster, market, Business, Staff and Industry. The combined six-view result was 44,091 serialized bytes.

| Signed Chromium capture | Evidence |
| --- | --- |
| Backstage at 320 × 568 | [V22.2](backstage-v22.2-320.png) · [Milestone 12](backstage-m12-320.png) |
| Ratings War at 320 × 568 | [V22.2](ratings-war-v22.2-320.png) · [Milestone 12](ratings-war-m12-320.png) |
| World sorting at 390 × 844 | [Milestone 12](world-sort-m12-390.png) |
| Certified PPV with purchased presentation | [Retro Booker and Inferno poster](certified-cosmetics.png) |

The same signed fixture verified Back and scroll restoration, World Mail, People and the World tab at 320, 390 and 430 pixels. All captures use an isolated fictional promotion.

## Integrated local verification

- TypeScript, web release build, 13 approved source media files, 15 built media files and 95 approved Legends images passed. The unit/toolkit run passed 1,352 tests with 230 database-gated skips. The separate PostgreSQL suite passed 235 tests with zero skips. The targeted Chromium suite passed all 52 cases, including the asset byte check, navigation, match finish editing, Calendar, Gorilla and commercial reports.
- Signed runs exercised first-time onboarding at 320 px, the four-week solo TV/PPV/dark-week flow, two managers with private venue arbitration, both draw fixtures, both directions of offer submission, locked shared capacity, the three mobile widths, Business, Fans Decide, Making Stars and the career commitment. The cosmetic run applied a purchased results skin and animated poster to a certified PPV, reopened the same result, and confirmed no additional wallet charge.
- Separate disposable World suites passed 52 and 156 certified weeks. The genuine original-main factory at `039a76481412df289704a5710d1622dc20f74fec`, seeded with 20261019, exported 643 wrestlers, 13 promotions and 478 contracts. The imported fixture confirmed two independent private bookers, then certified 13 shows and opened Year 1, Week 2.
- Migrations 0173–0177 add case identity, sealed market intents and exact-week approvals. The disposable rehearsal used the prior migration sequence, applied and replayed the new migrations, and also built a fresh schema. These changes preserve existing receipts and signed agreements. Keep the added schema if restoring the earlier app to preserve pending offers and consents for later review.

## Measured workload

The match pairs used identical seeded companies and 13 completed TV shows per company from the previous season. Year 2, Week 1 ran through the manual operator endpoint, with commercials enabled. All six samples returned zero provider requests.

| Companies | Weekly SQL statements | SQL result rows | Rows changed | SQL result bytes | API requests and bytes | Local elapsed |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 2 | 579 → 578 | 508 → 507 | 189 → 189 | 83,259 → 83,691 | 4 · 940 → 940 | 3.20 → 2.47 s |
| 8 | 985 → 984 | 1,735 → 1,734 | 576 → 576 | 341,136 → 342,594 | 4 · 996 → 996 | 4.02 → 3.60 s |
| 13 | 1,370 → 1,368 | 2,909 → 2,907 | 891 → 891 | 573,131 → 575,375 | 5 · 1,176 → 1,176 | 5.72 → 5.71 s |

Home used three statements and returned 2,529–2,531 SQL bytes on both versions. Business used four statements and added 21 SQL bytes and 20 API bytes for the owner’s offer list, with up to 28,848 SQL bytes. Planner used four statements and opening the Booking Room used six. Card save and confirmation used 14 and 13 statements. The standalone strict 643-person test kept its existing per-view limits.

Three signed cold starts at 390 px each used one session request and three SQL statements. Initial compressed JavaScript and CSS fell from 550,922 to 504,948 bytes, a saving of 45,974 bytes. A warm reload transferred zero JS/CSS bytes on both versions. Median cold display was 5.93 → 4.37 seconds and warm reload was 1.72 → 2.14 seconds on the shared development machine. Timing is environment-dependent. These measurements are local PostgreSQL and browser observations. Physical iPhone and production billing remain unmeasured.

## Matched seed and later review

The eight-company seed 8213 used the same World identity and inputs on the released baseline and the candidate. Cash and roster figures are at each horizon. Show, buy and expense measures cover the most recent 13 weeks.

| Weeks | Certified show count | PPV buys | Promotion cash range | Retired wrestlers |
| --- | ---: | ---: | ---: | ---: |
| 13 | 115 → 115 | 1,426,330 → 1,426,330 | $1,746,560–$4,492,802 on both | 1 → 1 |
| 52 | 115 → 115 | 2,528,320 → 2,528,450 | −$43,997–$9,990,119 → −$43,893–$9,989,272 | 6 → 6 |
| 156 | 126 → 126 | 8,817,590 → 8,788,110 | $202,241–$18,750,134 → $138,172–$18,742,916 | 26 → 26 |

The median prime men’s in-ring score was 74 → 74, 76 → 76 and 77 → 77 across those horizons. Median momentum was 57 → 57, 60 → 59.3 and 63 → 63.3. Active signed roster totals were identical at all three horizons. At week 156 individual cash deltas ranged from −$122,881 to +$182,754. The first matched pair published all 156 weeks while concurrent workloads pushed it past the runner deadline. The repeat passed both suites in 347 and 351 seconds and reproduced identical observations at all three horizons on each version.

- **Direct PPV income.** Across 15 certified event receipts with 2,083,240 buys on each version, the aggregate net was exactly ticket gate minus total cost. Incremental cash added back only the appearance fees already charged. Zero receipts recorded a separate PPV payment. Certified buys still inform later sponsorship terms. [Event settlement](../../src/db/show-economics.ts) · [Sponsor test](../../tests/commercial-ppv-sponsor-postgres.test.ts)
- **Tier economics.** At week 13 the starting Global company took a $649,300 combined event loss on two PPVs with 883,060 buys. The three Independent companies made a combined $10,008 PPV gate surplus on 11,300 buys. At week 52 the starting Global company hit CRISIS in both versions. These matched Worlds isolate the application change. Establishing the effect of a tier change itself needs a separate matched case. [Snapshot fields](../../tests/fixtures/world-balance-snapshot.ts)
- **Show psychology.** A controlled assembly probe changed the older pacing and combined context projection from 12 to 92 with the same underlying match. Both certified at 63 crowd with side A winning by clean pin. The current audience profile still uses its own ordering, memory and flat-main-event logic. The older context wiring, direct PPV accounting and tier calibration are held for owner acceptance and the subsequent milestone. [Show assembly](../../src/simulation/assemble-archived-show-resolution.ts) · [Audience response](../../src/domain/audience-reaction.ts)
