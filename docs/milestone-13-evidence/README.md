# Milestone 13 gameplay evidence

Development branch `milestone-13/every-decision-matters` starts from the released Milestone 12 application at `20a120b0762f48f37591c642a1c5aa34173626b3`. The locally verified application and test checkpoint is `01c527a45972e489d70af3f3f8aa0ff12ecec9fa`. The review commit adds this handover to that checkpoint. All runs use disposable databases. Acceptance is pending. [Exact review checks](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/pull/155/checks)

The targeted economic follow-up compares all five tiers, corrects inherited expansion eligibility and reconciles the 84.1% cash difference. The figures below describe the earlier integrated review, before the targeted change. [Economic acceptance assessment](economic-balance.md)

## Reproduced and verified locally

| Decision | Released behavior | Candidate evidence |
| --- | --- | --- |
| Show order | Swapping the same opener and closer certified both cards at 64 crowd. | The stronger closer scored 66.5 crowd. Reversing the same bouts scored 61 with the same winners and finishes. The final match carries 1.26 times the base weight with normalization. |
| Dirty finish context | A known dirty-finish modifier left the certified score at 80. | The forecast's finish context appears once in certified crowd alongside the original audience reaction. |
| Story repetition | Activity density could penalize a distinct match and angle within the same week. | Six different weekly chapters with identical impact scored 78.6 heat and zero repetition. Six repeats scored 64.43 heat and 52.5 repetition. |
| Backstage commitment | The missed promise reduced trust, while a kept promise left promotion trust unchanged. | Certified delivery lifts promotion trust from 50 to 52. A missed promise still ends at 47 and settlement replay leaves the values in place. |
| PPV accounting | The Milestone 12 matched ledger recorded PPV buys with zero separate distributor receipts. | Matched TV and PPV fixtures record ticket gate independently. Premium certification adds distributor receipts exactly once and the ordinary TV ledger retains its existing shape. |
| Tier change | The full production fee followed company tier immediately. | A National promotion can book the smaller production package when the same venue and signed terms support it, with the ordinary tier fee remaining the ceiling. |
| Championship lineage | The current holder could not voluntarily vacate through the Championship Desk. | The owner's action closes the recorded reign, preserves the belt and its history, and replays without creating a second vacancy. A short injury leaves the holder in place. |

## Matched verification

The released eight-company seed 8213 completed 156 certified weeks. The first candidate completed 136 weeks before tag title validation blocked week 137. An integrated repeat completed all 156 weeks. A separate repeatable TV-plus-PPV fixture then reproduced duplicate vacant tag title booking. The corrected card generation produces one contest across two broadcasts and publishes successfully.

The authentic original-main Genesis export populated 643 wrestlers and 13 promotions. Two signed managers submitted their own shows. The disposable live simulation certified 13 shows and moved to Year 1, Week 2. Both managers could open their own results.

The final local code passed 1,359 unit tests, four toolkit tests and 237 PostgreSQL tests with zero database skips. Build and typecheck passed. The standard no-database unit invocation reported 232 scoped skips. Signed business, solo, mixed and singles draw, both offer orders, locked capacity recovery, cosmetics, mobile at 320/390/430, programmes and the three career variants all ran through the real host and disposable database. The first hosted Chromium run identified two mobile challenger tests whose locator selected both the belt and the new vacancy disclosure. The correction targets the direct belt control. [Draft PR #155](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/pull/155) · [First hosted run](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/actions/runs/46754937660)

### Eight-company comparison

Stock seed 8213 used the same wrestlers, contracts, dates, venues and World rules in both runs. Cash is the total across the eight companies at publication. Buys and distributor receipts cover the 13 weeks ending at each checkpoint.

| Week | Released cash | Candidate cash | Released → candidate PPV buys | Candidate distributor receipts | Retirements, both versions |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 13 | $29,815,148 | $31,147,913 | 1,426,330 → 1,434,090 | $1,243,828 | 1 |
| 52 | $48,502,813 | $51,641,193 | 2,528,450 → 2,789,520 | $2,319,043 | 6 |
| 156 | $54,034,626 | $99,483,767 | 8,788,110 → 8,773,190 | $7,300,821 | 26 |

The separate 52-week certification run passed. Across 156 matched weeks, distributor receipts totalled $48,916,727 with zero unreconciled event rows. Both versions ended with zero debt. At Week 52 the lowest promotion cash moved from −$43,893 to $2,374,306. At Week 156 the richest promotion held $18.74m in the released version and $18.66m in the candidate. All eight promoted to Global in both runs by Week 156, so the final window compares companies at one tier. The first-year snapshots include Independent, Rising, National and Global. Both versions ended with six generated prospects. Aging stayed at its released rate.

Candidate median overness moved from 54.1 at the start to 55.1, 57.85 and 59.1 at weeks 13, 52 and 156. The 90th percentile ended at 88.9 and two of 665 recorded wrestlers reached 100. In a second matched seed, 7214, opening-quarter cash was $30,016,848 released and $31,447,600 candidate, with $1,267,564 in added distributor receipts and three retirements on each side. Both runs completed all 13 weeks.

## Played results

- **The Lottery, Year 1 Week 2.** 510 buys generated **$358** in distributor receipts. The $134,400 ticket gate and $33,000 event cost reconcile to **$101,758** net. The television show from the same week had $134,400 gate, $24,000 cost, $110,400 net and no distributor receipt. The same signed season had a dark Week 3 and another certified title match in Week 4. [After the Bell at 390 px](after-the-bell.png)
- **World Championship, Year 1 Week 5.** The signed promoter recorded Will Ospreay's voluntary vacancy after a certified defence. The belt became vacant. Ospreay's reign kept its dates and defence, and Samoa Joe's earlier reign stayed in the lineage. Disposable relational cases verify that lawful remaining dates retain the champion, permanent exclusive departure vacates the belt and disbanding a tag pair preserves its previous reign. [Championship lineage at 390 px](certified-title-lineage.png)
- The 13-week career journey kept the authored losses and two private promotion workspaces. The structured push ended at 63.28 overness, 52.35 recognition, 83.97 presentation and one public breakthrough. Ordinary showcase wins ended at 49.17 overness, 50.52 recognition, 82.17 presentation and zero breakthroughs. Adding two copies of each interview to the same card during the five-week character phase produced the same week-13 overness, character reception and presentation as the structured push. Both variants earned five character lessons. [Career playtest](../../tests/browser/milestone11-making-stars.spec.ts)

## Calibration

- Certified crowd response reuses archived pacing and character context. Match grades can move by one quarter star after a five-point crowd swing, with a five-star ceiling. Earlier certified eliminations apply less routine fatigue and wear, using a factor from 40% to 100%. The approved medical rules still set stoppages and injury load.
- An earned career week gives either the existing mentorship lesson, up to 0.55 recognition for a connected television appearance, up to 0.32 in-ring ability for a strong competitive loss, or up to 0.40 presentation for a connected character angle. Experience or existing recognition tapers the gains. One wrestler earns at most one project gain for the week, including shared wrestlers.
- A finale requires two distinct earlier chapters across two different weeks before the up-to-2.5 crowd payoff applies. The strongest verified finales also give the participating cast up to 1.2 momentum once per wrestler, per week. A kept booking promise can give two points each of promotion trust and morale. An excused promise remains neutral and a missed promise retains the existing three-point trust loss.
- Premium payout uses marginally diminishing receipts from certified buys, with tier rate anchors of $1.10, $1.20, $1.30, $1.35 and $1.40 for Local through Global. Production may use 75%, 60% or 52% of the former fee as a floor at Rising, National or Global. Revenue capacity and current signed commercial support set the package within that floor and the original tier ceiling. Cash runway uses up to four reported weeks with an immediate low-cash check. Current contract obligations and the wrestler-specific exclusive guarantee floor stay in effect.

## Schema rehearsal

Migration 0178 was applied and replayed on cloned disposable schemas. Existing show rows keep their original finance values and their distributor field remains unset. A separate bounded table records newly certified singles working evidence. Championship reasons are added to new lineage closures. An application rollback can retain the additive schema and the new receipts. The previous application would omit the distributor line in its reports. Historical rows and cash settlements should remain in place.

## Routine workload

The matched signed workload used 13 prior certified weeks. Home stayed at three SQL statements, Business and Planner at four each, and the lightweight Card entry read at six. World resolution held the same request count, API bytes and instrumented changed rows. At 2, 8 and 13 companies respectively, statements were 578 → 583, 984 → 1,001 and 1,368 → 1,395. Returned SQL bytes were 83,401 → 84,229, 342,248 → 345,917 and 575,095 → 581,117. The additional bounded match evidence contributes to these changes. The 13-company repeat took 2.05 and 2.00 seconds respectively after the other local suites ended. All ordinary runs logged zero provider requests. These measurements cover the local PostgreSQL and signed API path. Billed Neon usage was outside the rehearsal.
