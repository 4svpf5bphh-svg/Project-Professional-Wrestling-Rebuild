# Milestone 14 gameplay and verification

The application under review is `572722f0120df73addbc11990ed58c6ac7dad9ef` on `milestone-14/industry-fights-back`. The released comparison is the Milestone 13 application `678c0261be29f58b6da54613d24bfcc1c646a459`, present in the starting development checkpoint `796a7d3e6d818ebe871807de73ae2326d79a5f2a`. All fixture settlements and schema rehearsals ran against disposable PostgreSQL. [Application verification](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/actions/runs/46866523826) · [Authentic Genesis](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/actions/runs/46866523872)

## Signed gameplay

Crown and Atlas submitted private exclusive bids for Morgan Vale against Territory Wrestling's AI offer. All three companies certified their Week 5 broadcasts. The agent opened one private final round for Week 6. Crown improved its weekly guarantee to $14,500 in the Contract Desk. Atlas's owner could still see only their own $7,000 offer. World Lock certified the second set of cards and recorded exactly one 26-week exclusive agreement beginning in Week 7. The two Wednesday broadcasts had certified head-to-head ratings. Territory Wrestling kept its Friday broadcast and toured its rival's market in a suitable arena. The optional club sporting goal stayed owner-private. Both owners then signed in again, booked Week 7 and certified a third set of cards. Territory Wrestling had an active solo programme with a certified segment and match plus a separate rivalry with its own certified opening angle. The host recorded zero provider requests.

The scenario passed in Chromium at 320, 390, 430 and 1280 px. Captures use the rebuilt application and a signed manager. Safari and physical iPhone checks were unavailable in this workspace. [320 px](final-offer-320.png) · [390 px](final-offer-390.png) · [430 px](final-offer-430.png) · [1280 px](final-offer-1280.png) · [Signed scenario](../../tests/browser/milestone14-industry.spec.ts)

The separate PostgreSQL cases covered reversed submission, staying in at existing terms, one revision, withdrawal and settlement retry. The mixed roster cases kept service commitments, player-authored finishes and titles intact. Eligible Legend teams enter the same bidding table together, after the human-only approach week. They sign atomically when the two packages both clear. A competing individual offer takes precedence over an AI team package, so a team cannot silently reserve an individual wrestler. Healthy AI companies scout every four weeks, use a four-week approach window for expiring contracts and cap weekly exposure to 22% of remaining recurring operating income. A further reserve check caps four weeks of proposed cost and the signing bonus at 15% of cash. An expiring-star rehearsal kept the original $7,700 guarantee through its final week. The rival could only approach once the deal entered the four-week window. The new $6,760 agreement started in the first legal service week.

AI programmes cap at one for smaller or financially constrained companies, two for well-staffed National companies and three for well-staffed Globals. In the focused seeded World, 23 programmes completed, including nine PPV payoffs and one title payoff. The programme fixture certified 115 shows across 13 weeks. Deep premium cards can use an occasional triple threat within date, division and payroll limits. A published market review can cause a rival-market visit or a defensive home date. Existing TV agreements retain their contracted day. [AI continuity test](../../tests/ai-programme-world-postgres.test.ts)

## Commercial and financial terms

The authentic incumbent Global started with $2,156,567 per week in inherited commercial support. In the baseline, $179,297,841 of net reserve growth reconciled to $112,098,576 of inherited margin after overhead and guarantees, $91,202,097 of new agreement uplift and bonuses, and $24,002,832 of net event costs. The payout curve and earned scale thresholds from Milestone 13 remain the acceptance reference. Offers that require a TV rating now require at least two certified regular TV episodes. The still-large incumbent gap follows the original starting rates, signed commercial uplift and the lower cost of later talent terms. [Recurring-income investigation](../milestone-14-commercial-economy.md)

A separate sealed signing rehearsal awarded BBS Sports and Titan Prime to different human promotions in the same Saturday 20:00 slot. Both agreements began in Week 15 and their signed ratings floors were 3.10 and 3.60 respectively. Each promotion had a certified 4.20 rating sample before the tender.

A disposable final-week renewal left a Wednesday agreement's $12,000 guarantee intact through its last paid week. Its first replacement week paid a newly agreed $11,200, based on the restored $10,000 rate and the verified audience. The new Wednesday terms carried a 0.06 rating floor. That tender used the same shared settlement as new agreements.

New broadcaster mandates assess a reachable fixed rating floor and timely delivery on 75% of scheduled TV episodes over 13 weeks. Warnings give a full review window to cure. A second failed review can halve the increase above inherited income. Cancellation follows further failure, notice and at least four weeks with two scheduled episodes to cure. The fail path ended a new deal in Week 43 and preserved a parallel legacy agreement at its original $12,000. The recovery path restored the full term. The owner can set a private 13-week crowd or event-margin goal.

A signed 390 px review exercised the actual Finances recovery panel, goal setup and clearing, and the broadcaster warning on the Commercials screen. [Financial administration](administration-390.png) · [Mandate notice](network-warning-390.png)

The administration case survived a one-off loss and entered protection after six consecutive operating losses while cash was negative. The warning arrived after three. New signing bonuses and luxury venue upgrades were deferred, the smaller venue remained bookable and three sustainable weeks with positive cash cleared administration. These thresholds and commercial sanctions are proposals for owner acceptance. [Stakes cases](../../tests/industry-stakes-postgres.test.ts)

## Routine workload

The signed benchmark used the same week, roster, fixture and requests for each branch. Home stayed at three statements, Business and Planner at four and the Card entry read at six. The 100-year finance test still returned one row in three statements. The three browser repeats each used one signed Home request per load, with zero transfer for warm JS and CSS. Compressed initial JS and CSS went from 506,089 to 508,264 bytes in the local HTTP test. Timings below include concurrent test load. These are local workload measurements.

| Companies | Weekly requests | Weekly API bytes | SQL statements | Result rows | Changed rows | SQL result bytes | Weekly wall time |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2 | 4 | 940 | 580 | 641 | 227 | 114,339 → 114,585 | 3,279 → 3,165 ms |
| 8 | 4 | 996 | 998 | 2,656 | 828 | 558,556 → 559,798 | 4,163 → 4,028 ms |
| 13 | 5 | 1,176 | 1,392 | 4,482 | 1,322 | 944,553 → 946,625 | 3,328 → 3,525 ms |

The Business response added 132 bytes per company-count fixture. The longer seed runs include differing cards and activity as the World evolves. At Weeks 13 and 156 the recorded effects were as follows. Write statements count SQL statements containing a mutation.

| World | Week | Statements | Result rows | Encoded SQL bytes | Write statements |
| --- | ---: | ---: | ---: | ---: | ---: |
| 2 stock | 13 | 533 → 547 | 2,904 → 2,923 | 568,845 → 573,994 | 124 → 133 |
| 2 stock | 156 | 555 → 583 | 2,571 → 2,773 | 579,873 → 656,293 | 139 → 156 |
| 8 stock | 13 | 1,056 → 1,071 | 5,636 → 5,719 | 1,231,529 → 1,256,602 | 291 → 296 |
| 8 stock | 156 | 980 → 1,018 | 5,804 → 6,016 | 1,235,941 → 1,311,388 | 292 → 313 |
| 13 authentic | 13 | 1,476 → 1,520 | 7,207 → 7,163 | 1,611,497 → 1,602,011 | 453 → 462 |
| 13 authentic | 156 | 622 → 646 | 5,016 → 5,190 | 1,053,488 → 1,131,913 | 166 → 180 |

The benchmark and signed journeys recorded zero provider requests. Billed Neon use requires separate observation.

## Upgrade rehearsal

Migrations 0179 through 0185 ran and replayed on both a fresh Milestone 13 schema and a populated copy. The populated fixture retained checksums across 36 signed talent rows, three commercial agreements, one title reign and one Backstage request. Its World clock and revision matched. Existing Backstage messages keep their wording. New broadcaster agreements disclose their mandate before the owner submits a bid. Rolling back the application requires a pause and review of any active final-round bids, concurrent AI programmes, and mandates created since upgrade. Retain the migration data and certified results during that review.

## Matched certified simulations

Each scenario uses identical participants, schedule and seed across both applications. The stock runs use 8213. The authentic run uses original-main Genesis 20261019. Cash is the snapshot at the checkpoint. Events, PPV receipts and candidate bids and awards are cumulative. Each pair of histories certified all 156 weeks.

| World | Weeks | Total cash | Certified events | PPV distribution | Companies in Crisis | AI bids / awards |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 2 stock | 13 | $6,115,928 → $6,371,598 | 29 → 29 | $878,230 → $873,354 | 0 → 0 | 0 / 0 |
| 2 stock | 52 | $7,420,887 → $8,978,982 | 125 → 125 | $5,556,521 → $5,488,456 | 0 → 0 | 0 / 0 |
| 2 stock | 156 | $24,208,884 → $28,589,925 | 375 → 375 | $23,998,059 → $23,691,057 | 0 → 0 | 6 / 5 |
| 8 stock | 13 | $31,147,913 → $31,809,678 | 115 → 115 | $1,243,828 → $1,232,680 | 0 → 0 | 0 / 0 |
| 8 stock | 52 | $51,641,193 → $54,369,649 | 471 → 471 | $6,930,544 → $6,810,760 | 0 → 0 | 0 / 0 |
| 8 stock | 156 | $99,483,767 → $119,710,986 | 1,379 → 1,378 | $48,916,727 → $45,027,862 | 0 → 0 | 11 / 3 |
| 13 authentic | 13 | $239,268,684 → $242,073,488 | 125 → 125 | $898,596 → $1,089,351 | 0 → 0 | 6 / 5 |
| 13 authentic | 52 | $246,395,098 → $253,332,495 | 493 → 493 | $5,289,093 → $5,558,315 | 0 → 0 | 13 / 11 |
| 13 authentic | 156 | $421,518,086 → $458,044,885 | 1,452 → 1,454 | $17,635,786 → $18,190,990 | 2 → 2 | 52 / 48 |

Candidate bills and receipts reconciled for every show. At Week 156 the candidate logged 11, 39 and 157 championship lineage rows in the 2-, 8- and 13-company Worlds respectively. The two-company World kept the same throughput. The eight-company World certified the same 1,170 regular broadcasts and one fewer optional premium card. The authentic World certified two more regular broadcasts. The two stock scenarios had no Crisis companies at their checkpoints. The authentic World retained two negative-cash Independents and one on Watch. Organic replays produced zero triggered final rounds and zero mandate cancellations. The signed multiplayer and focused failure tests deliberately exercised those outcomes. All 25 Matched Milestone 13 management histories also passed with the existing competent and poor-strategy conclusions across five tiers.

### Week 156 authentic company distribution

Stock rosters ended between 24 and 26 own signings in the two-company World and 19 and 26 in the eight-company World. The authentic figures below count a promotion's own signed contracts. Affiliate services can also supply bookable wrestlers.

| Original ID | Tier | Cash | Own signed wrestlers | Candidate health |
| --- | --- | ---: | ---: | --- |
| 001 | Global | $278,207,364 → $284,601,734 | 31 → 31 | Healthy |
| 002 | Global | $37,191,291 → $53,825,577 | 32 → 30 | Healthy |
| 003 | Global | $56,295,438 → $69,621,112 | 37 → 31 | Healthy |
| 004 | Rising | $20,539,254 → $20,059,404 | 6 → 5 | Healthy |
| 005 | Rising | $443,505 → $515,521 | 35 → 36 | Healthy |
| 006 | Independent | $362,801 → $329,819 | 20 → 20 | Watch |
| 007 | Independent | $10,697,351 → $9,416,648 | 5 → 4 | Healthy |
| 008 | Rising | $6,700,450 → $7,626,939 | 19 → 16 | Healthy |
| 009 | Independent | −$1,104,047 → −$909,708 | 18 → 17 | Crisis |
| 010 | Rising | $5,937,441 → $6,380,419 | 24 → 18 | Healthy |
| 011 | Independent | $4,869,403 → $4,918,814 | 18 → 18 | Healthy |
| 012 | Independent | $2,838,766 → $2,991,650 | 18 → 18 | Healthy |
| 013 | Independent | −$1,460,931 → −$1,333,044 | 18 → 18 | Crisis |

The incumbent's closing reserve is $6,394,370 higher than under released Milestone 13. It received $2,696,864 more in ordinary commercial payments and $825,458 more in earned bonuses. Guarantees rose by $4,521,431. A $7,393,479 improvement in net event operations accounts for the rest. The original commercial advantage remains material. The simulated results support preserving opening rates and negotiated terms while measuring new offers, payroll and event economics separately.

## Verification and acceptance

The exact application commit passed the full hosted gate. The configured browser and signed journeys, unit tests, migration retries, concurrent PostgreSQL checks, mixed human and AI Programme scenario, and separate 52-week simulation completed. In the separate exact-head Genesis workflow the genuine original-main export passed. The seeded three-year histories ran locally on the same application. [Hosted verification](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/actions/runs/46866523826) · [Genesis verification](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/actions/runs/46866523872)

Local verification passed typecheck, the web build and approved bundle checks, 1,360 unit tests and four toolkit tests. That unit invocation had 239 environment-gated cases. The explicit PostgreSQL suite passed 245 tests with zero skips. The separate 52-week test, the matched 156-week runs and all four Milestone 14 signed viewports passed. Local Chromium had 447 passes and 13 gated skips in the first run. The eight video cases that needed an FFmpeg binary passed with the workspace's system FFmpeg. Owner acceptance of the sanctions and separate release authorisation are the remaining decisions.
