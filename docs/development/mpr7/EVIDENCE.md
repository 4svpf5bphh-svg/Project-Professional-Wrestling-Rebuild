# MPR7 acceptance evidence

PR #189 · branch `multiplayer-readiness/mpr7-art-business`. Git fetch and the PR head agreed at the commission checkpoint `802cabe7ea8274d9f373a794a57a12dbaff7c79c`. Released runtime `3c98a7c4b2e4d868f30e9e8724ab7c782bb413ab`.

## Business Office layout for owner approval

The proposal uses the existing Business route and links into the current desks. 320, 390, 430 and 1280px Chromium renders fit the viewport, and the campaign disclosure opened at each width. Business figures are illustrative.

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

## Commercial mechanics checkpoint

- Broadcaster review dates and progress reuse the contracted cadence and probation rules. Benefits and warnings continue to come from actual delivery. A missed cycle warns, two misses reduce the uplift and a successful cycle restores it. Sponsor terms display the same bonus conditions used by weekly accounting and the owner's actual last published credit.
- The matched PPV scenario holds tier, appeal inputs, rating and demand constant. A built programme sells more PPV buys than stale filler. The supported trilogy retains a positive crowd modifier. TV stays separate. Existing programme and audience formulas are retained.
- One featured-act commitment draws from the last certified week's sellers. The same fixed quote and remote merchandise math apply to each manager and AI, and only the current owner can change their commitment before World Lock. The regular treasury receipt records settlement cost and proceeds. A comparable hot act made a profit, a cold act made a loss and an unavailable act made no additional sales. An actual certified managed scene can contribute the existing bounded spotlight input for the client. There is no separate popularity, title or match outcome effect.
- The Staff Office shows the production spending needed to cover each producer's offered salary. Existing producer savings, planning forecasts, venue effects, ongoing wages and signed terms remain the basis for decisions. Results uses the event's private certified merchandise and production amounts. Brick and Syble retain the existing certified finance and attendance context and request route.
- Migration 0231 applied and replayed on two disposable PostgreSQL 16 databases. The focused 13-case run passed, along with the 22 existing commercial, booking, contract and manager checks and the production SQL 156-week targeted scenario. Release asset verification passed 41 media files, 12 broadcast introductions, 95 original Legends and the approved Heenan assets.
- Signed Chromium passed with two accounts and 320, 390, 430 and 1280px layouts on the existing Financial Activity screen. The edit measured 8 statements, 382 SQL result bytes and 3 changed rows including the World revision and command receipt. Business reads took 4 statements, at most 3,389 SQL result bytes and 4,251 HTTP bytes in the signed fixture with zero writes. Zero external requests from the signed host. Local WebKit installation hit the Cloud domain restriction. Exact-head hosted CI runs the signed test on WebKit in its existing browser job.

The significant overview layout is awaiting the owner's design decision. Financial Activity, Deals, Staff, Planner and Results use their existing layouts. The matched 156-week matrix runs the same three seeds from the independent MPR6 review, 7241, 1301 and 3107, on disposable PostgreSQL with the exact released runtime checked separately from the campaign candidate. This Cloud run is the local paired evidence. Independent Colab review is a separate environment.
