# Matched financial evidence — 15 December
Original factory 039a76481412df289704a5710d1622dc20f74fec; seed 20261019; released MPR10 0fdf77847a6338456c73d3e6a5abd7ca9a9892e3 vs MPR10.1 a86e297f9c6195c15c63afa6bdfc04e52823c3fd. Successful disposable PostgreSQL run [49615967311](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/actions/runs/49615967311), evidence artifact 16916316406. Both 52-week simulations reconcile all 13 promotions. No live data or provider requests.
| Promotion | Closing cash delta | Media delta | Event net delta |
|---|---:|---:|---:|
| WWE | -342823 | +999346 | +167332 |
| AEW | +3210740 | +1834813 | +128884 |
| NJPW | -3313106 | -2156126 | -1045901 |
| NXT | -3755332 | -4019928 | -24628 |
| TNA | -5860667 | -6118957 | +83801 |
| CMLL | +104078 | +186914 | -62145 |
| ROH | -196743 | +117656 | -142669 |
| STARDOM | -4737762 | -5216764 | +67995 |
| Northstar Pro | +5491 | +191686 | -203457 |
| Crown Pro | -348828 | 0 | -411932 |
| RCW | -158336 | 0 | -172398 |
| NCW | -128879 | 0 | -39992 |
| Apex | -129468 | 0 | -128336 |

Total closing cash -15,651,635; media -14,181,360; overhead 0; guarantees -1,233,206 (expense decreases); event net -1,783,446. TNA original weekly media 241382, candidate W10 87630, W23 98950, W49 102399. TNA regular net improved 320425 -> 526663; premium net 479356 -> 356919; all 6 PPVs profitable in both. STARDOM and NXT show similar media-income steps. Commercial pricing, AI auction, weekly settlement and mandate review code identical in baseline and original candidate; the different season changes bidding outcomes. AI currently accepts lower guaranteed quotes even when ongoing legacy income is available. Candidate bd0d9bf9c4612584d6b16758c0ae0434f78b2f0f prevents that voluntary downgrade for AI only; human choices, existing deals and actual cancellation remain intact. Strict no-reduction is a testable policy, not a guaranteed balance improvement: if it preserves excessively generous original income for major companies, revise rather than release. Rerun same pinned released baseline versus safeguard candidate; compare total wealth, all promotions, income, runway, scarcity, bookings and existing exact-tip integrated checks. No formula inflation, production action or release.

## Safeguard calibration, 15 December
Successful run [49619899309](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/actions/runs/49619899309), artifact 16916988357: blanket no-lower-guarantee rule increased world closing cash to $293,539,094 (+$69,501,141 versus released MPR10; +$85,152,776 versus original MPR10.1). TNA $9,648,710, but WWE $127,564,080, AEW $33,537,892 and NJPW $46,294,334. Reject blanket rule. Candidate cdada5cd29e673bd32c1a83495c5703e5332e203 permits lower guarantees when actual cash covers the projected recurring deficit over the offer term plus 52 weeks of reserve. Existing overhead, next-week signed talent payroll and staff, current sponsorship; zero assumed future gate/PPV/merchandise income. No change to price formulas, human offers, expiry/cancellation, or current agreements. The 52-week buffer is an explicit test assumption. No new SQL round-trip; grouped payroll and staff aggregates in existing World-scoped query. Exact candidate annual rerun and integrated tests required. No release until review.
