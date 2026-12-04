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
