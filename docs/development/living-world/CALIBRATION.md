# Living World — reusable calibration evidence
Status: **not yet measured for this cycle**. A1 owns the reusable baseline; A2 fills candidate/combined tuning; A3 selected long-run and final integration. Do not invent numbers or treat reported independent results as our matched run.

## Reference evidence (reported, not fresh matched)
Released 3e2f4b83eec35fe4b98fdbe7e0741727999e4a0a; prior exact integrated 47210319994. PC5 matched workload 510/808/1096 statements at 2/8/13, candidate report measured 582/1000/1394; compare counting scopes, not an assumed regression. Report Home 210.2 KB gzip, deferred chunk 266 KB gzip (~1.12 MB raw), 0 idle requests in 6s. Prior independent 52-week stock seed 8213 all 8 started ~$5M, final-quarter 100% occupancy, 2 reported bids, roster 50->24, 8 injuries; Global #1 cash 5M->2.58M, starting Indies 5.01M->8.17–10.37M and Rising tier. Separate two-week custom National/Independent playthrough: Independent 145k->201492, Global 1800 seat ballroom -99656. Treat as reproduction targets, not a fixed expected baseline. No authentic private 13-company export in report, no live provider, no actual bill or physical iPhone testing.

## Fill one row per reusable run (not per minor change)
| Run / purpose | Application SHA | Fixture/seed/companies/weeks & actual inputs | Exact command/flags (no credentials) | Outcome/artifact link | Comparable baseline? |
|---|---|---|---|---|---|
| A1 baseline stock | pending | seed 8213, 8, 52 | pending | pending | pending |
| A1 realistic tier fixture | pending | select second seed, realistic budgets/rosters | pending | pending | pending |
| A2 matched candidate | pending | same configs as A1 | pending | pending | pending |
| A3 selected final long-run | pending | stock + authentic if available; explicit limitations | pending | pending | pending |

## Evidence per run
Capture initial/ending cash, full income/expense (gate/media/PPV/sponsor/merch costs/staff/talent/venue/production/fixed), worst/median distributions and financial distress; venue choices, price, occupancy/demand and tier moves; matches by tier/type/length/heat/risk/event, rating histogram/4.5+/5, crowd effects; eligible appearance exposure, injury severity/weeks/absences/interim eligibility, age/decline/retire/regens; AI bids/revisions/renewals/awards/expiry/failed offers and roster depth; fan trend and manager effects; curveball incidence/choice/consequence; merchandise income/cost/net/attribution. Reconcile ledger and once-only events. Capture 2/8/13 workload requests/statements/rows/bytes/physical writes/duration, cold/warm/deferred asset transfer, idle zero requests, ordinary screen budgets, providerRequests=0. Include scenario limitations, exact test results/skips and rationale for selected reruns. No raw private logs.
## Tuning decision record
| Rule/constant | Old | Candidate | Why / evidence | Trade-off / owner decision |
|---|---|---|---|---|
| Biological ageing | 0.18 | 0.5 starting hypothesis | pending combined evidence | owner review before release |


## LW1.1 signed revision freshness

Released app `3e2f4b83eec35fe4b98fdbe7e0741727999e4a0a` reproduced a cached Finances view displaying Week 1 and $145,000 after the operator had published Week 3. The synthetic loopback journey used two independent signed Chromium contexts and the actual Control Room confirmation flow. Both promotions confirmed television in Weeks 1 and 2, with a Crown PPV in Week 2. Atlas started with $145,000 and a contract expiring at the end of Week 2. Its fixture balance at Week 3 was $108,000.

The candidate refreshed in the same document using one signed revision check and one Business projection. The revision check used one statement, one result row, 68 encoded SQL result bytes and 150 response bytes, with zero writes. Business used four statements, one result row, 2,621–2,625 encoded SQL result bytes and 2,912–2,916 response bytes, with zero writes. A rapid same-week Business pane change reused the warm view with zero requests. Browser history restored the current roster, including the Week 2 contract expiry. The probe is driven by cached navigation or foreground return. Cached navigation uses a 1.5-second freshness window, the in-flight request is shared and the request deadline is 2.5 seconds.

Run via `node scripts/ppw.mjs playtest milestone17-world-freshness.spec.ts` with a migrated loopback `ppw_m8_*` database, Chromium and `PPW_M17_IDLE_SECONDS=65`. The candidate passed the 65-second idle check with zero requests and recorded zero provider requests. The same run verified stale command rejection, rejection of a rival private-card read, discarded-account cache isolation, an out-of-order read, and unsaved card order after navigation and foreground detection. Scope is a signed two-company repro. The stock season and matched 2/8/13 workloads remain separate.


## LW1.2 shared PostgreSQL client

The signed Premium journey on `f96e914b7a46ac404a0f6b2de33ca8a2d504b228` emitted the pg warning about calling `client.query()` while that client was already executing. The five affected paths in the Press Scrum, weekly editorial, News, world honours and Legends now await each statement before submitting the next on the same lease. The AI Lab already leases independent clients. The provider batching loop also makes independent calls, and preserves its existing bounded pacing.

The focused disposable PostgreSQL tests passed 13 cases with zero skips. The signed News projection stayed at five statements, with 50 SQL result rows, 17,841 encoded SQL result bytes and a 16,479-byte response in that fixture. The 643-wrestler six-view budget stayed at 15 statements, 86 result rows and 44,393 encoded bytes. The weekly editorial test used an in-process synthetic transport. The signed host instrument records same-client overlap independently of pg's warning deduplication.

Signed Premium and Dynasty each passed with no pg shared-client warning and zero overlaps. Four transaction lifecycle tests passed, including rollback and one-connection commit.


## LW1.3 browser identity dependency

Vite production outputs measured with Node gzip. The bundled original identity guide was reachable through the Industry featured-card fallback. The same existing two-statement public projection now returns the displayed archetype and primary style. The wrestler dossier imports the shared style constants without the guide. The build checks every emitted browser chunk for the full guide and all audit waves.

| Asset | Released raw / gzip bytes | LW1.3 raw / gzip bytes |
| --- | ---: | ---: |
| Card Browser JS | 1,124,515 / 265,690 | 700,650 / 224,460 |
| Card Browser CSS | 21,537 / 3,843 | 21,537 / 3,843 |
| Card Editor JS | 185,074 / 60,617 | 185,074 / 60,615 |
| Home entry JS | 143,689 / 49,514 | 146,344 / 50,426 |
| Home entry CSS | 855,245 / 160,133 | 855,245 / 160,133 |

Card Browser fell by 423,865 raw and 41,230 gzip bytes. The Home entry comparison includes LW1.1 revision freshness. These are bundle sizes. Browser transfer and navigation measurements belong to LW1.4.


## LW1.4 matched signed workload

Exact released backend `3e2f4b83eec35fe4b98fdbe7e0741727999e4a0a` and LW1.4 checkpoint. Fresh loopback database per version and size. `PPW_M17_MEASURE_WRITES=1 node scripts/ppw.mjs benchmark world . <2|8|13> <replicate>`, stock synthetic benchmarks, seed 8213, one owner and the remaining AI companies, one published week. Figures in each paired cell are released / LW1.4.

| Companies | Publication requests | Statements | SQL result rows | Encoded SQL result bytes | SQL changed rows | Local publication seconds |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2 | 4 / 4 | 510 / 510 | 544 / 538 | 98,868 / 98,616 | 197 / 197 | 2.02 / 2.83 |
| 8 | 4 / 4 | 808 / 808 | 2,126 / 2,120 | 461,066 / 460,816 | 701 / 701 | 1.67 / 3.83 |
| 13 | 4 / 4 | 1,096 / 1,096 | 3,542 / 3,542 | 774,659 / 774,689 | 1,121 / 1,121 | 2.08 / 6.73 |

After statistics fully flushed, physical insert/update/delete totals including identical fixture setup were 168/113/0, 558/437/0 and 883/707/0 on both versions. The early 1.6-second stats sample undercounted five updated rows in two released runs. Signed session opening used two statements instead of three by reusing its owner-scoped unseen Legend count. Business and planner used four each, booking load six, post-publication Home one, Results five and dossier seven. Both runs certified every promotion and recorded providerRequests=0.

The weekly counts match the PC5 evidence's publication-only scope. The independent report's 582/1,000/1,394 statement figures lack the same captured request boundaries, so their difference cannot be attributed to code or to individual queries. Small result-row and byte differences remain in the matched runs. Local times varied under shared runner load and cannot establish WAN performance or Neon bills.

For the signed Chromium route check, run `PPW_M17_BENCHMARK_COMPANIES=8 PPW_M17_BROWSER_REPETITIONS=1 PPW_M17_IDLE_SECONDS=65 node scripts/ppw.mjs benchmark browser . <replicate>` on each build. One matched browser sample per version, 390 × 844. Encoded JS/CSS bytes on cold Home were 49,514/160,133 versus 50,425/156,801. Browser transferred bytes including response overhead were 49,814/160,433 versus 50,725/157,101. Warm Home transferred zero JS/CSS bytes. The first deferred championship route transferred 265,990/4,143 versus 224,765/7,904 JS/CSS bytes and used one request and five statements on either build. Cold and warm Home used one session request each. Roster, Backstage, history return to Roster, Business, Career and Cosmetics used 1/1/0/1/1/1 requests and 2/5/0/4/2/9 statements respectively on both builds. Both 65-second idle runs made zero requests and recorded zero provider requests. The LW1.1 repro separately measures the bounded stale-cache refresh.


## LW1.5 title and contract semantics

On the previous build, the 390 px example displayed “1 of 1 championships · 2 active” with one owned title and one rival title. The candidate displays “1 of 1 championship · 1 active”. The denominator and the expanded title totals describe the selected promotion scope. The visible and active numbers apply current level, status, division and search filters. Lineal and interim holders remain on a single belt and both are searchable. Fourteen focused Chromium cases and five disposable PostgreSQL cases passed. The owner-scoped 600-person Contract Desk stayed at five statements and 75,520 SQL result bytes. The seven-statement dossier budget held.


## LW1.6 offline certified chronology

Reproduction: the News writer said “Alice won the match. Bob got two. Alice kicked out.” from the sealed near-fall in the source row. The candidate orders the recorded action before the finish. The certification regression reads a stored v1 replay through the actual PostgreSQL News publisher. Local Ringside shares certified title consequences across old and current receipt shapes. A tag or elimination victory uses the actual winning side. A draw or medical interruption with no winner leaves the title with its recorded holder or vacant. Only witnessed match events and exact authorised dialogue enter the fallback. Existing digest and provider dispatch policy were preserved.


## LW1.7 signed mobile controls

Two-manager stock loopback fixture, matching Ascension TV and The Lottery PPV in Week 1 with six saved matches in each. The before UI build is LW1.5 (`1b7cb1a5db7d72f022a6de09b046303d3cf7374d`). Both runs use signed Chromium pages and the same card authoring commands. Run `node scripts/ppw.mjs playtest milestone17-mobile-foundations.spec.ts` with `PPW_M8_EVIDENCE` for the original captures and geometry.

| CSS width | Before readiness height | After readiness height | Before reorder earlier width | After reorder earlier width |
| ---: | ---: | ---: | ---: | ---: |
| 320 px | 66 px | 56 px | 36 px, clipped | 44 px, reachable |
| 390 px | 72 px | 56 px | 1 px, clipped | 44 px, reachable |
| 430 px | 72 px | 56 px | 1 px, clipped | 44 px, reachable |

Before, the grip intercepted the reorder arrows at all widths and the rail intercepted the PPV Add controls at 390 and 430 px. Afterwards, all Add and reorder targets passed the hit test at all widths. Pointer and keyboard moves preserved the local draft. A reduced viewport checked focus, scroll range and the independent Save and Confirm group above the dock. The Contract Desk Back control was reachable before and after. Chromium results do not establish physical iPhone or Safari behavior.

The following comparisons use the actual signed screenshots. Readiness is on the left, TV reorder on the right, before above after. The exact-head Actions artifact `ppw-living-world-mobile` retains the candidate TV, PPV and keyboard captures.

- [320 px](evidence/mobile-320px.webp)
- [390 px](evidence/mobile-390px.webp)
- [430 px](evidence/mobile-430px.webp)

## World News verification follow-up

[Run 47298523694](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/actions/runs/47298523694) stopped at 471 browser passes, 22 skips and one failure. The local trace showed the unmatched revision URL returning 200 with the Vite HTML shell. Parsing failed and invalidated the desk, so switching desks reread both projections. The mock now returns the signed revision and records the same revision in Industry.

All seven focused News cases passed. At the same revision, the desk change uses one revision probe when due, zero additional Industry and News reads, and zero requests on the immediate return. Two foreground signals share one probe. A newer revision refreshes each projection once. On a transient revision failure, the workspace requests its own signed projections once. A rejected scope clears the workspace and starts a new session read, with zero reads of the old desk. The real signed two-manager test passed with a 65-second zero-request idle window and zero provider requests. The active revision read keeps one indexed statement, and an inactive membership, retired control or dormant promotion returns no revision payload. No schema change.
