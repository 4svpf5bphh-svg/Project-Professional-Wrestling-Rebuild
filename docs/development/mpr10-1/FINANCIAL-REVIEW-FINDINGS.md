# MPR10.1 financial review — preliminary evidence checkpoint

Status: partial, no rebalance authorized or implemented. Baseline 0fdf77847a6338456c73d3e6a5abd7ca9a9892e3; assigned candidate a86e297f9c6195c15c63afa6bdfc04e52823c3fd; published matched evidence uses gameplay e47e05a157983e39ef0cc82226b5660416f8048f. Hosted detailed candidate receipt is from f3c98f393629b273d7b83113055f0c5f52b78c72 (run 49555724342, job 152581628412). Do not conflate exact refs. Seed 20261019, 52 locks, 416 regular shows each, 77 vs 53 PPVs.

## Measured findings
EVIDENCE.md reports closing cash 224037953 vs 208386318 (delta -15651635); annual movement -23477743 vs -39129378. Event net 33575277 vs 31791831 (delta -1783446); remaining arithmetic difference -13868189 is not yet a ledger attribution. Gate -5714053, PPV revenue -335188, live merchandise gross -222221, remote gross -37981; guarantees down 1233206, appearances down 1502448, production down 2385348, venues down 509041. Do not add appearance costs twice. TNA six PPVs in both, closing cash approximately 9.64m vs 3.78m; AEW +3.21m per published comparison; NXT and STARDOM lower.

## TNA candidate actual cash bridge (USD)
Hosted log line MPR10.1 authentic annual, promotion-005:
| Category | Amount |
|---|---:|
| Event net (32 shows, six loss-making) | 883582 |
| Media | 6432907 |
| Sponsor | 4384656 |
| Fixed overhead | -14273636 |
| Staff | -107520 |
| Guarantees | -2840116 |
| Commercial bonus | 87686 |
| Remote merchandise gross | 43922 |
| Remote merchandise cost | -28778 |
| Featured-act spend | -4633 |
| Total | -5421930 |

Closing cash 3777227, opening cash inferred exactly 9199157, debt zero, healthy, cash residual zero, unreconciled events zero. Media+sponsor minus overhead = -3456073. Weekly average burn 104267.88; runway at unchanged annual average burn 36.23 weeks, not a forecast. Event net already includes appearance 2828404, production 2206281, venues 511398, travel zero and live merchandise costs. Gate 6208375, PPV revenue 142344, live merchandise gross 174417 and cost 95471. Do not double count. This is a level bridge, not a baseline delta attribution.

Other candidate risks: AEW (promotion-002) annual movement -20956322, WWE -14770647, STARDOM -5041638 with 29/30 loss-making events and event net -661181; Apex -2999392, Northstar Pro -2818446. These are candidate levels, not measured regressions. All 13 active/healthy/no debt.

## PPV policy
src/db/annual-premium-calendar.ts lines 288-334 selects annual mean PREMIUM net and attendance / min(expected demand, capacity), not all-show margin. src/domain/annual-premium-plan.ts nextAiPremiumSeason expands by one only when healthy, runway >=12, mean net >0, demand >=.8, available talent >=12, subject to other guards. TNA plan grows six to seven (Hard to Kill week 34); this is code-backed evidence of positive mean PPV margin, not exact margin or proof of next event profit. RISING max eight, min gap four. No recommendation to add beyond seven or alter rules now. Review structural recurring deficit and marginal PPV economics first.

## Reproduction and unresolved work
Read EVIDENCE.md and assignment. Baseline hosted run 49480685514 job 152323129400 logs inspected; no matching annual finance receipt found. Candidate run above has exact per-company finance and calendar receipt. Both runs list a ppw-genesis-partnership artifact; contents not inspected. Existing harness tests/phase17-certified-three-year-world-postgres.test.ts calls captureFoundationsSeason in tests/fixtures/living-world-season-evidence.ts; existing read-only query reconciles incrementalCash + recurring net - guarantees - appearances + bonuses + discipline - one-offs. For a matched pair, reuse .github/workflows/verify-original-genesis.yml original-main factory, seed 20261019, disposable PostgreSQL 16, zero providers. Pin original factory revision identically for both. Capture finance and add per-promotion booking_class group by joining ppw_show_economics to ppw_booking_drafts on world_id and show_id=draft_id; report counts, losses, attendance, expected demand, gate, PPV, merch gross/cost, production, venue, travel, appearance and net. Record ledger incrementalCash and actual appearance settlement separately, reconcile to cash. Compare commercial revenue, roster decisions and overhead by company; do not infer causation from integrated changes. No new run executed; ordinary connector exposes historical logs and reruns but no workflow dispatch action discovered. No diagnostic code tested or committed. Further matched evidence required before definitive balancing recommendation.

Sources: https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/actions/runs/49555724342 and https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/actions/runs/49480685514 ; repository EVIDENCE.md and source paths above. No production, deployment, reset, cron, paid providers or Codex.
