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
