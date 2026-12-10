# MPR7 acceptance evidence

PR #189 · branch `multiplayer-readiness/mpr7-art-business`. Git fetch and the PR head agreed at the commission checkpoint `802cabe7ea8274d9f373a794a57a12dbaff7c79c`. Released runtime `3c98a7c4b2e4d868f30e9e8724ab7c782bb413ab`.

## Approved Business designs

[Integrated screens, assignment reconciliation and viewport captures](BUSINESS-DESIGNS.md). This presentation pass uses the same gameplay runtime and three-year comparison below.

## Earlier Business Office overview approval

The owner approved replacing the existing Management Hub Business overview, using its current route and approved Arena Pulse styling. The six original destinations remain in a three-column, two-row grid. The initial mockups below contain illustrative figures. The implemented overview uses the same signed Business read and featured-act control as the existing desks. The other Business screens retain their layouts while separate designs are prepared.

- [Standalone HTML](business-office-review.html)
- [390px overview](business-office-390.webp)
- [390px campaign disclosure](business-office-campaign-390.webp)
- [1280px overview](business-office-1280.webp)

## Baseline

Use the [recovered year-one results](../MPR7-ADVISORY-INVESTIGATION.md) for seed 7241 and the same eight-company fixture for the bounded Y2 W13 rollover extension. The reporter captures opening state and every 13 settled weeks. It observes existing certified receipts, contract IDs and terms, venue capacity and gate yield. PostgreSQL 16 migrations 0001–0230 were applied to an empty loopback database. The previously cloned onboarding schema was stale and was set aside. One early reporter query used an invalid deal column and stopped at opening state. Both attempts stopped before Week 1.

```sh
PPW_BALANCE_MPR7=1 PPW_BALANCE_FOUNDATIONS=tiers PPW_BALANCE_SEED=7241 PPW_BALANCE_WEEKS=65 \
  node scripts/ppw.mjs verify three-years
```

Set `PPW_NEON_TEST_URL` to the migrated disposable loopback database. The runner blocks and counts attempted provider fetches. The finished replay passed in 78 seconds with zero provider requests. [Synthetic quarterly records through Week 65](baseline-7241-rollover.json) include each promotion's cash movements, roster terms, commercial deals and venue cohorts. All 40 promotion-quarter cash movements reconcile exactly. Year-one closing cash matches the recovered run for all eight promotions.

Global promotion 0 paid $2,426,424 in Y1 Q4 and $2,426,424 in Y2 Q1 guarantees. National promotion 1 was flat and National promotion 2 rose from $850,698 to $887,811. The largest decline was Independent 6, from $92,001 to $69,453. The cohort includes in-place AI retentions, which keep guarantee and appearance rates and can refresh limited dates subject to the shared service-capacity checks. New exclusive deals must meet the original valuation floor. The broader duration and date policies are older balancing decisions. The current evidence establishes neither a general wage cliff nor the need for new retention or wage formulas.

The Independent companies with positive gate exposure also ran loss-making shows. In Y2 Q1, Independent 5 earned $438,309 combined event net on six home 3,400-seat regular shows while six away shows at the same capacity lost $6,058 combined. The existing AI venue policy compares incremental gate, hire, production and downside within the booked market. The larger venue totals therefore do not, by themselves, indicate a pricing exploit. No venue or ticket formula adjustment.

### First renewal-cycle observations

In seed 7241, the Global promotion began with eight exclusive contracts at a median $10,000 weekly guarantee versus $3,583 original formula value. All eight were retained, with five additional exclusive agreements by Week 65. The National starting cohort had twelve exclusive agreements with a $4,050 median guarantee and a $6,513 median market value. It retained all twelve and added five. These are fixture cohort statistics, not requested wages or new minimums.

Existing automatic retention preserved the original guarantee and per-appearance price for limited contracts. It reset the Global incumbent cohort's average entitlement from 10.36 to 32 dates over the new 26-week term. The National limited cohort averaged 9.76 to 31.87 dates. The dates remain subject to other contracts and service capacity, and used dates still incur the contracted appearance charge. Human renewals and contested offers follow the existing negotiation and contract window rules. This behaviour is reproducible in the existing expiry fixture and preserved here because the released replay demonstrated neither a payroll collapse nor a resulting imbalance that could be isolated from the different starting agreements and roster strategies. The full matrix preserves the underlying dates, salaries and family so reviewers can revisit the policy.

## Commercial mechanics checkpoint

- Broadcaster review dates and progress reuse the contracted cadence and probation rules. Benefits and warnings continue to come from actual delivery. A missed cycle warns, two misses reduce the uplift and a successful cycle restores it. Sponsor terms display the same bonus conditions used by weekly accounting and the owner's actual last published credit.
- The matched PPV scenario holds tier, appeal inputs, rating and demand constant. A built programme sells more PPV buys than stale filler. The supported trilogy retains a positive crowd modifier. TV stays separate. Existing programme and audience formulas are retained.
- One featured-act commitment draws from the last certified week's sellers. The same fixed quote and remote merchandise math apply to each manager and AI, and only the current owner can change their commitment before World Lock. The regular treasury receipt records settlement cost and proceeds. A comparable hot act made a profit, a cold act made a loss and an unavailable act made no additional sales. An actual certified managed scene can contribute the existing bounded spotlight input for the client. There is no separate popularity, title or match outcome effect.
- The Staff Office shows the production spending needed to cover each producer's offered salary. Existing producer savings, planning forecasts, venue effects, ongoing wages and signed terms remain the basis for decisions. Results uses the event's private certified merchandise and production amounts. Brick and Syble retain the existing certified finance and attendance context and request route.
- Migration 0231 applied and replayed on two disposable PostgreSQL 16 databases. The focused 13-case run passed, along with the 22 existing commercial, booking, contract and manager checks and the production SQL 156-week targeted scenario. Release asset verification passed 41 media files, 12 broadcast introductions, 95 original Legends and the approved Heenan assets.
- Signed Chromium passed with two accounts and 320, 390, 430 and 1280px layouts on the existing Financial Activity screen. The edit measured 8 statements, 382 SQL result bytes and 3 changed rows including the World revision and command receipt. Business reads took 4 statements, at most 3,389 SQL result bytes and 4,251 HTTP bytes in the signed fixture with zero writes. Zero external requests from the signed host. Local WebKit installation hit the Cloud domain restriction. The hosted job ran the signed test on WebKit at the same four widths, rehearsed the complete migrations and passed the approved broadcast film tests. [Hosted WebKit job](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/actions/runs/48549184305/job/149161572615).

Financial Activity, Deals, Staff, Planner and Results retain their layouts. The matched results are recorded below. Independent Colab review remains separate from this Cloud verification.


## Additional local verification

- The full unit invocation passed 1,527 tests. The separate PostgreSQL invocation passed 313 tests with zero skips. The unit invocation had 301 database-gated skips. The signed two-manager readiness and venue-arbitration journey passed independently.
- The 24-case commercial and creative comparison passed on disposable PostgreSQL 16.16. It covered limited and exclusive terms, rival bidding and private offers, certified programme chapters, network slot amendments, territory choice, shared staff ownership, and an actual medical absence after a featured-act commitment was funded. The injury charged the agreed $250 once, with zero incremental sales.
- One matched eight-company signed Chromium benchmark per tree used the existing browser harness. The ordinary Business read stayed at four statements with zero writes. Encoded SQL results grew from 3,086 to 3,180 bytes and HTTP bodies from 3,105 to 3,122 bytes. Each 65-second Home idle watch recorded zero requests, and both hosts recorded zero provider transports. These are local application measurements.


## Matched three-year verification

Three independent synthetic seeds per application version, 7241, 1301 and 3107, with eight companies each and 156 certified weeks per seed. The released worktree's runtime matched `3c98a7c4b2e4d868f30e9e8724ab7c782bb413ab`. Only diagnostic test files were overlaid. Candidate runtime `956fa463c68e2e3d9ae8ff0b1b4247ddf6343af0`. Both versions ran against isolated PostgreSQL 16.16 databases in the same Cloud environment. Both certified 468 World weeks and 3,744 promotion-weeks with zero provider requests. Cash reconciled for all 144 promotion-years across the six runs.

| End-of-year totals across 24 promotions | Released Y1 | Candidate Y1 | Released Y2 | Candidate Y2 | Released Y3 | Candidate Y3 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Cash | $137,277,984 | $137,406,700 | $309,258,537 | $309,924,050 | $500,642,673 | $499,831,139 |
| Guarantees paid during year | $51,139,321 | $51,139,321 | $55,781,487 | $55,986,680 | $61,717,034 | $61,981,970 |
| Gate revenue during year | $258,505,877 | $258,505,877 | $340,438,231 | $340,395,027 | $397,014,311 | $395,302,654 |
| Distinct active contracted wrestlers per company, summed | 586 | 586 | 581 | 581 | 582 | 580 |
| Featured-act net during year | $0 | $127,884 | $0 | $222,021 | $0 | $250,957 |

All 24 companies ended healthy in each version. Both had 71 of 72 healthy year-end company snapshots. Seed 7241 retained the same booked lineups, programme summaries and TV delivery, with $198,704 more closing cash. Seed 3107 added $202,852 in closing cash. Seed 1301 had $1,213,090 less closing cash, including the largest company-level reduction of $1,306,235 at promotion 6. Promotion 5 finished National in the candidate and Rising in the release. These are downstream trajectory differences. The direct effect can be isolated in the $600,862 of combined net featured-act receipts. The change in aggregate closing cash, including all downstream effects, was −0.16%.

Both versions recorded 18,433 bouts. Lineups with three or more previous occurrences changed from 10,801 to 10,770, and repeated filler in the previous eight weeks changed from 6,424 to 6,474. Mean match rating went from 3.895 to 3.894, five-star matches from 20 to 24, and recorded injury incidents from 167 to 166. Out of 3,654 AI TV episodes in each version, short delivery went from 55 to 54, marginal from 509 to 520, fulfilled from 3,068 to 3,059 and overrun from 22 to 21. Match and repetition aggregates span each full run. The new annual reporter was verified read-only against the last in-flight candidate fixture and can emit year-by-year creative results on the independent rerun.

Across 18 measured weekly publications at matched ages, SQL statements went from 19,548 to 19,616 and returned data from 24,577,104 to 24,814,301 bytes. Returned rows went from 100,044 to 100,384 and write statements from 5,859 to 5,895. Physical database counters over the complete replays recorded 254,844 to 254,881 inserts, 706,084 to 710,243 updates and zero deletes before fixture cleanup. Node CPU was 94.33 to 96.63 seconds. SQL wall-clock time reflects overlapping tests and is not a latency or billing claim.

Migration 0231 also applied twice to a populated two-manager save built from the released migrations. The original promotion and ledger digests were identical after migration, and existing companies began with no featured-act commitment.

- [Annual per-company cash, P&L, roster and tier](matched-annual.json)
- [Gzipped raw quarter, contract, deal, venue, slot and workload records, with the six source log hashes](matched-matrix.json.gz)
- [Seed 3107 candidate's separately captured annual booking and ratings breakdown](candidate-3107-annual-booking.json)
- [Signed Chromium captures at 320px](signed-activity-320.webp), [390px](signed-activity-390.webp), [430px](signed-activity-430.webp) and [1280px](signed-activity-1280.webp)

For independent comparison, apply the migrations to separate disposable databases. On the runtime baseline, overlay the candidate's diagnostic fixtures and phase-17 test runner only, and verify the tracked application paths match the released commit. Run the same seed and tier inputs for both versions.

```sh
for ppw_seed in 7241 1301 3107; do
  PPW_BALANCE_MPR7=1 PPW_BALANCE_FOUNDATIONS=tiers PPW_BALANCE_SEED="$ppw_seed"     PPW_BALANCE_WEEKS=156 node scripts/ppw.mjs verify three-years
done
```

The wrapper reports the per-run local log path. Each log holds the full diagnostic payload. The subsequent approved overview revision changes presentation and its browser tests. The measured commercial simulation is identical to the recorded candidate runtime.


## Approved overview implementation

The existing Management Hub link opens `#/business`. The overview condenses cash, last settled net, commitments, broadcast and sponsor terms, merchandise, production and local-market signals. The six links resolve to Finances, Activity, Event Accounts, Commercials, Territories and Company Standing. The featured-act entry reuses the same command and permission checks as Financial Activity. A separate desktop browser context verifies the same actions without mobile emulation. The layout adapts figures to the width of the actual panel so currency stays on one line. The signed Chromium journey verified all six route targets, 44px touch targets, intact currency and the two-manager feature boundary. The signed World freshness check and 17 targeted browser regressions passed.

- [Live signed 320px overview](approved-overview-320.webp)
- [Live signed 390px overview](approved-overview-390.webp)
- [Live signed 430px overview](approved-overview-430.webp)
- [Live signed 1280px overview](approved-overview-1280.webp)

## Final year-one reconciliation check

The approved overview passed the browser, signed multiplayer, WebKit and full PostgreSQL checks in [hosted run 48552675022](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/actions/runs/48552675022). The year-one diagnostic still used the earlier recurring-finance equation. It now subtracts the campaign charge and independently checks the receipt's gross sales, fulfilment, availability and net. The exact hosted tier fixture passed locally with the correction. This is an evidence-only change, so the existing matched replays and overview captures apply.
