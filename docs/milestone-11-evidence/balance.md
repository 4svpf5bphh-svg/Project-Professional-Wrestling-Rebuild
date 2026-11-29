# Certified overness balance correction

Independent review accepted the Making Stars gameplay and identified a shared progression issue. The preceding 156-week comparison found 100 overness at the 90th percentile on both released Milestone 10 and Milestone 11. Certified successes were adding overness at the same rate near 100 as at the start of a wrestler’s career. The comparison below uses the independently reviewed Milestone 11 commit `8d6da069d73f20604263089cc4495b1edd76829f` as the baseline. [Exact candidate and hosted checks](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/pull/151/checks)

## Settlement

- Ordinary positive credit tapers between 55 and 88 overness. Stronger performances can carry wrestlers past that range. Certified crowd response, quality and, where available, audience investment together determine how far a standout result can move a wrestler. Cards without audience details require a stronger crowd response for this credit. The route to 100 applies to every career stage.
- The strongest and weakest appearances determine the ordinary overness award for the show. Duplicating a successful slot cannot increase the award or stack standout credit. An off-screen mention earns nothing and an on-screen supporting angle still earns partial ordinary credit.
- A familiar pairing can cool an act when certified interest falls. Established connection absorbs more of an isolated poor performance. A pairing that remains well received can hold its ground, while strong fresh or escalated booking can rebuild support.
- The change applies to newly certified shows through the existing per-show update inside the World transaction. Existing stored values require no migration or backfill. Gimmick reception uses its existing calculation. Popularity, recognition, momentum, signed contract terms and career project rules keep their existing settlement paths.

## Matched World replay

Both builds started the same 643-wrestler Genesis fixture with eight AI promotions, seed 5711, the same World identity and age-varied talent, with injuries enabled. Each replay advanced 156 certified weeks on disposable PostgreSQL. The snapshots at 13, 52 and 156 use active talent and the same read-only diagnostics on both builds. The signed fixture below uses its own matched seed 8213. [World replay](../../tests/phase17-certified-three-year-world-postgres.test.ts) · [Snapshot recorder](../../tests/fixtures/certified-overness-snapshot.ts)

The matched Genesis overness was 54.10 at the median, 64.72 at the 75th percentile, 72.85 at the 90th and 76.85 at the 95th. Nobody started at 90. The first table reports the whole active roster, including the displayed fallback for talent without a stored value.

| Certified weeks | Build | Active | P10 | Median | P75 | P90 | P95 | Maximum |
| ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 13 | Accepted | 642 | 33.88 | 55.47 | 68.42 | 78.10 | 82.35 | 100.00 |
| 13 | Corrected | 642 | 33.88 | 55.47 | 67.32 | 75.38 | 78.98 | 87.45 |
| 52 | Accepted | 644 | 34.63 | 57.67 | 74.31 | 94.17 | 100.00 | 100.00 |
| 52 | Corrected | 644 | 34.63 | 57.62 | 71.30 | 80.42 | 84.42 | 89.80 |
| 156 | Accepted | 663 | 34.40 | 58.90 | 79.56 | 100.00 | 100.00 | 100.00 |
| 156 | Corrected | 661 | 34.35 | 58.85 | 77.70 | 87.97 | 91.70 | 100.00 |

The first three threshold columns show the active roster's values at the end of the week. The other columns count active wrestlers who had reached a threshold in any weekly snapshot up to that point.

| Certified weeks | Build | At 90+ | At 95+ | At 100 | Reached 90+ | Reached 95+ | Reached 100 |
| ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 13 | Accepted | 15 (2.3%) | 2 (0.3%) | 1 (0.2%) | 15 (2.3%) | 2 (0.3%) | 1 (0.2%) |
| 13 | Corrected | 0 (0.0%) | 0 (0.0%) | 0 (0.0%) | 0 (0.0%) | 0 (0.0%) | 0 (0.0%) |
| 52 | Accepted | 75 (11.6%) | 62 (9.6%) | 55 (8.5%) | 75 (11.6%) | 62 (9.6%) | 55 (8.5%) |
| 52 | Corrected | 0 (0.0%) | 0 (0.0%) | 0 (0.0%) | 0 (0.0%) | 0 (0.0%) | 0 (0.0%) |
| 156 | Accepted | 142 (21.4%) | 137 (20.7%) | 129 (19.5%) | 142 (21.4%) | 137 (20.7%) | 129 (19.5%) |
| 156 | Corrected | 48 (7.3%) | 15 (2.3%) | 6 (0.9%) | 48 (7.3%) | 15 (2.3%) | 6 (0.9%) |

### Wrestler progression

The cohorts track active members of the opening roster. Regular booking means verified appearances on at least half of the certified weeks. Inactive means zero verified appearances. Established attraction means an opening overness of at least 75. The prospect cohort starts in the Prospect career stage and receives regular booking. Changes are medians of individual gains or losses from Genesis. Retention shows attractions still at or above 75.

| Certified weeks | Build | Regular count / change | Inactive count / change | Established count / change / retained | Regular prospect count / change | Median regular prospect overness |
| ---: | --- | --- | --- | --- | --- | ---: |
| 13 | Accepted | 42 / +11.25 | 398 / 0.00 | 46 / +5.15 / 46 | 10 / +8.90 | 75.47 |
| 13 | Corrected | 42 / +6.07 | 398 / 0.00 | 46 / +1.34 / 46 | 10 / +5.14 | 71.85 |
| 52 | Accepted | 40 / +30.65 | 321 / 0.00 | 45 / +14.40 / 45 | 8 / +32.77 | 100.00 |
| 52 | Corrected | 40 / +14.96 | 321 / 0.00 | 45 / +2.81 / 45 | 8 / +14.91 | 84.10 |
| 156 | Accepted | 53 / +25.90 | 306 / 0.00 | 45 / +18.40 / 45 | 15 / +25.90 | 100.00 |
| 156 | Corrected | 53 / +18.69 | 306 / 0.00 | 45 / +8.83 / 45 | 15 / +22.02 | 94.56 |

### Popularity, recognition and breakthroughs

Each spread shows P10, median, P75, P90 and P95. The certified ledger supplies the cumulative public breakthrough counts.

| Certified weeks | Build | Popularity spread | Recognition spread | Breakthroughs | Opening prospect breakthroughs |
| ---: | --- | --- | --- | ---: | ---: |
| 13 | Accepted | 19.00 / 51.00 / 71.78 / 83.07 / 87.22 | 17.00 / 49.00 / 69.78 / 81.05 / 85.22 | 13 | 13 |
| 13 | Corrected | 19.00 / 51.00 / 71.78 / 83.07 / 87.22 | 17.00 / 49.00 / 69.78 / 81.05 / 85.22 | 13 | 13 |
| 52 | Accepted | 19.00 / 52.17 / 72.50 / 84.09 / 88.00 | 17.00 / 50.30 / 71.00 / 82.14 / 85.98 | 28 | 28 |
| 52 | Corrected | 19.00 / 52.17 / 72.50 / 84.09 / 88.00 | 17.00 / 50.30 / 71.00 / 82.14 / 85.98 | 28 | 28 |
| 156 | Accepted | 19.00 / 54.00 / 75.26 / 86.95 / 90.00 | 17.00 / 52.00 / 73.28 / 84.99 / 87.93 | 30 | 30 |
| 156 | Corrected | 19.00 / 53.49 / 75.15 / 86.67 / 90.00 | 17.00 / 51.89 / 73.16 / 84.92 / 87.59 | 30 | 30 |

The 156-week tail still produced six wrestlers at 100. All 45 surviving opening attractions stayed at or above 75, and the 23 with regular booking ended at a median of 91.81. Regular opening prospects gained a median of 22.02 overness. Both Worlds generated six prospects across the three seasons, two of whom had a verified appearance. The two final rosters differ by two additional Legend arrivals in the accepted replay. Both recorded 27 retirements and 30 breakthroughs.

To reproduce the snapshots, use a separate migrated disposable database for each checkout and run the same recorder and test harness with both builds. The baseline checkout uses only the diagnostic test changes from the corrected branch.

```sh
PPW_BALANCE_OVERNESS=1 PPW_BALANCE_SEED=5711 PPW_BALANCE_WEEKS=156 \
  PPW_NEON_TEST_URL="$PPW_DISPOSABLE_URL" npm run test:world-three-years
```

## Signed development and recovery

The two development runs used the same signed managers, programme, cards and fixture. The corrected ordinary-booking run used that fixture with repeated showcases and booked wins. All three certified 13 weeks, replayed the final signed request without changing the result and kept the $1,250 weekly guarantee and $1,750 appearance fee. Each run made zero provider calls.

| 13-week result | Accepted development | Corrected development | Corrected ordinary |
| --- | ---: | ---: | ---: |
| Opening overness | 46.00 | 46.00 | 46.00 |
| Week 1 overness after a 44.5 crowd response | 46.12 | 46.12 | 46.12 |
| Week 4 overness | 50.88 | 50.88 | 46.74 |
| Week 13 overness | 67.00 | 63.07 | 49.92 |
| Week 13 match craft | 77.7746 | 77.7746 | 77.5916 |
| Week 13 popularity | 52.65 | 52.65 | 52.19 |
| Week 13 recognition | 51.77 | 51.77 | 50.52 |
| Indicative weekly market value | $5,047 | $5,047 | $4,988 |
| Breakthroughs | 1 | 1 | 0 |

In the corrected development run, Week 1 produced no qualifying project evidence. Week 2 drew 77.7 at 4.75 stars in defeat and moved overness to 47.61. Week 4 drew 85.4 at 4.50 stars, also in defeat, and earned the breakthrough. The signed scenario then exercised mentorship, the switch to television, pause and resume, negotiated character work, and two owners booking the same talent under separate private project authority. Ordinary booking advanced overness by 3.92 over the season. Developed booking added 17.07 and held its match-craft, recognition and market-value outcomes from the accepted development run.

The focused PostgreSQL test starts an established attraction at 97, verifies ordinary booking holds that score, observes modest losses from one poor show and two stale bookings, then reaches 100 through standout escalation. The same test verifies an inactive wrestler's stored overness and the attraction's popularity, recognition and momentum. [Settlement regression test](../../tests/certified-overness-postgres.test.ts) · [Signed game scenario](../../tests/browser/milestone11-making-stars.spec.ts)

Both builds opened the same migrated copy of the accepted signed save and returned identical wrestler profile and career records. The comparison included earned overness, gimmick reception, negotiated persona and history, development project, public breakthrough, contract terms and all 13 matches. The corrected signed title-promise journey also passed.

## Matched efficiency workloads

The Milestone 8.5 toolkit certified the same opening card with both builds at 2, 8 and 13 promotions. Each size used two repetitions. An additional 8-promotion pair ran with an active television project. The table shows medians on disposable PostgreSQL. Elapsed times include local process contention.

| Promotions | Requests | API bytes | SQL statements | Rows returned | Rows changed | SQL result bytes | Accepted seconds | Corrected seconds |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2 | 4 | 940 | 576 | 632 | 227 | 111,989 | 2.09 | 2.02 |
| 8 | 4 | 996 | 982 | 2,623 | 828 | 546,846 | 6.48 | 5.90 |
| 13 | 5 | 1,176 | 1,367 | 4,422 | 1,322 | 924,774.5 | 5.37 | 5.17 |
| 8 with one project | 4 | 996 | 984 | 2,624 | 829 | 547,100 | 2.27 | 1.77 |

In six Chromium samples per build, the cold load transferred 487,666 JS and CSS bytes and the warm load transferred zero. The signed benchmarks and the two 156-week replays completed without provider calls. The settlement uses the original batch and no migration. These timings and payload sizes measure local workloads. [Benchmark samples](balance-measurements.json)

Local verification passed TypeScript, the PWA build with all 95 approved Legends assets, 1,336 unit tests and four toolkit tests, and 13 focused unit and PostgreSQL tests. The first hosted run stopped at dependency installation because the registry returned 404 for Rollup 4.69.0. The build pins Rollup 4.68.9, the version already used for the local build and measurements. Independent acceptance of the correction and owner release authorisation are open. [Exact-head hosted verification](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/pull/151/checks)
