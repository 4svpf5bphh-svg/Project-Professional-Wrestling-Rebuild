# Milestone 13 gameplay evidence

Development branch `milestone-13/every-decision-matters` starts from the released Milestone 12 application at `20a120b0762f48f37591c642a1c5aa34173626b3`. All runs use disposable databases. Acceptance is pending.

## Reproduced and verified locally

| Decision | Released behavior | Candidate evidence |
| --- | --- | --- |
| Show order | Swapping the same opener and closer certified both cards at 64 crowd. | Reversing the same bouts affects certified crowd while conserving the booked winners and finishes. The strongest closing slot carries 1.26 times the base weight with normalization. |
| Dirty finish context | A known dirty-finish modifier left the certified score at 80. | The forecast's finish context appears once in certified crowd alongside the original audience reaction. |
| Story repetition | Activity density could penalize a distinct match and angle within the same week. | Six different weekly chapters and a distinct match-plus-angle accumulate across the history. Six copies of the same chapter incur repetition pressure. |
| Backstage commitment | The missed promise reduced trust, while a kept promise left promotion trust unchanged. | Certified delivery lifts promotion trust from 50 to 52. A missed promise still ends at 47 and settlement replay leaves the values in place. |
| PPV accounting | The Milestone 12 matched ledger recorded PPV buys with zero separate distributor receipts. | Matched TV and PPV fixtures record ticket gate independently. Premium certification adds distributor receipts exactly once and the ordinary TV ledger retains its existing shape. |
| Tier change | The full production fee followed company tier immediately. | A National promotion can book the smaller production package when the same venue and signed terms support it, with the ordinary tier fee remaining the ceiling. |
| Championship lineage | The current holder could not voluntarily vacate through the Championship Desk. | The owner's action closes the recorded reign, preserves the belt and its history, and replays without creating a second vacancy. A short injury leaves the holder in place. |

## Matched verification

The released eight-company seed 8213 completed 156 certified weeks. The first candidate completed 136 weeks before tag title validation blocked week 137. An integrated repeat completed all 156 weeks. A separate repeatable TV-plus-PPV fixture then reproduced duplicate vacant tag title booking. The corrected card generation produces one contest across two broadcasts and publishes successfully.

The authentic original-main Genesis export populated 643 wrestlers and 13 promotions. Two signed managers submitted their own shows. The disposable live simulation certified 13 shows and moved to Year 1, Week 2. Both managers could open their own results.

The full local PostgreSQL suite passed 236 cases at the integrated checkpoint. The real signed business, two-manager, singles-draw, offer-order and locked capacity fixtures passed. The first hosted Chromium run identified two mobile challengers whose test targeted both the belt and the new vacancy disclosure. The regression now selects the direct belt control. [Draft PR #155](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/pull/155) · [First hosted run](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/actions/runs/46754937660)

## Played results

- **The Lottery, Year 1 Week 2.** 510 buys generated **$358** in distributor receipts. The $134,400 ticket gate and $33,000 event cost reconcile to **$101,758** net. The television show from the same week had $134,400 gate, $24,000 cost, $110,400 net and no distributor receipt. The same signed season had a dark Week 3 and another certified title match in Week 4. [After the Bell at 390 px](after-the-bell.png)
- **World Championship, Year 1 Week 5.** The signed promoter recorded Will Ospreay's voluntary vacancy after a certified defence. The belt became vacant. Ospreay's reign kept its dates and defence, and Samoa Joe's earlier reign stayed in the lineage. Disposable relational cases verify that lawful remaining dates retain the champion, permanent exclusive departure vacates the belt and disbanding a tag pair preserves its previous reign. [Championship lineage at 390 px](certified-title-lineage.png)
- The 13-week career journey kept the authored losses, two private and distinct promotion workspaces and one public breakthrough for the structured push. Ordinary showcase wins did not generate a breakthrough. Three copies of a television interview in a given week still yield at most one character lesson for that week. [Career playtest](../../tests/browser/milestone11-making-stars.spec.ts)

## Routine workload

The matched signed workload used 13 prior certified weeks. Home stayed at three SQL statements, Business and Planner at four each, and the lightweight Card entry read at six. World resolution held the same request count, API bytes and instrumented changed rows. At 2, 8 and 13 companies respectively, statements were 578 → 583, 984 → 1,001 and 1,368 → 1,395. Returned SQL bytes were 83,636 → 84,410, 342,223 → 345,553 and 575,025 → 580,461. The additional bounded match evidence contributes to these changes. All ordinary runs logged zero provider requests. These are PostgreSQL and signed API measurements from the disposable environment.
