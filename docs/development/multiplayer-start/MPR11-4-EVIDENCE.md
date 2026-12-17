# MPR11.4 verification

The authentic fixture used the reviewed original-main export from
`039a76481412df289704a5710d1622dc20f74fec`, seed 20261019. The export contains 643
people across 13 promotions. The founding World carries the approved 567-person
slate. All account and World writes for this assignment used disposable PostgreSQL.

| Area | Evidence |
| --- | --- |
| Preparation | The two-founder PostgreSQL case covers different exclusive wrestler terms, a withdrawn and resubmitted bid, shared exclusive broadcaster and sponsor bids, contested staff, sealed outcomes, the actual contract dates, cash and the payroll ledger. It tests a stale retry, an early deadline attempt and the explicit operator lock. The legacy preparation 2 fixture replays its first payment and settles only the remaining obligation. |
| Opening Night | The signed fixture opens the private recaps for both founders, verifies dismissal and reopening, reads the public Wire before either founder has certified a match, and checks a single signing story in the certified Week 1 archive. The PostgreSQL case verifies that the opening edition cannot award KP. |
| First card and guest term | The signed fixture verifies TV ratings, the off-air gate, real return-to-TV availability and a later certified TV card with payment. Both premium visiting contracts use dates in Weeks 1, 5 and 9, retain their home contract rights and expire after Week 10. |
| Right Hand | Signed managers choose Brick and Syble. The fixture checks opening preparation, Market, Broadcast, separate Sponsorship, Promoter Relations, Roster and Settings. It checks selected portraits, Escape, focus restoration, permanent dismissal, reopening, fresh-device persistence and disabling/re-enabling automatic briefings. The existing signed advice test retains its separate gameplay assertions. |
| KP reset | The populated disposable case exercises all ownership and equipment tables, old request replay, old grant and publication protection, provider test credit, a failed backup, a database failure after mutations, an exact retry and the first new eligible reward. The other manager and shared history are compared before and after. The CLI dry run, apply, private file permissions and unchanged second wallet were also checked separately. [Operator runbook](BETA-KP-RESET.md) |

## Cash and workload

The matched one-period Northstar Pro payroll was **$133,172** ($109,791 overhead
and $23,381 guarantees). Crown Pro paid **$135,821** ($109,791 overhead and
$26,030 guarantees). The fixture had no incumbent staff wages due. One fewer
identical payroll adds $133,172 and $135,821 respectively to opening cash
compared with two periods, with the same guest choices and settled bids.
A new hire starts at competitive index 0. Guest appearance fees are charged
only on certified dates. The tested Week 1 TV show drew 2,356 and took $118,059
at the gate. The house show drew 3,313 and took $170,487 at the gate.

The unchanged 643-person six-view mobile budget case measured **15 SQL
statements, 86 result rows and 46,952 result bytes**. The existing Home statement
carries the optional private recap and the account’s bounded guidance preference.
News uses the current edition read and does not create a Week 1 publication seal.
First-visit guidance makes no page-load request of its own. Saving preferences uses
one scoped update and the existing authenticated commit check. There are no new
provider calls. These are application and local SQL measurements.

## Visual and build evidence

Local checks passed 1,603 unit tests, 335 PostgreSQL tests, seven authentic
founding cases, the full ten-week Chromium founder journey and the signed
Right Hand regression. The signed capture suite uses 320, 390 and 430 px viewports for Brick, Syble,
Opening Night on TV and live, and opening/archived news. Check the uploaded
`ppw-genesis-partnership` artifact for Chromium and WebKit. Chromium contact sheets show widths 320, 390 and 430 px from left to right.
[TV and house-show reveal](mpr11-4-screens/opening-night-chromium.webp) ·
[Brick and Syble on Broadcast](mpr11-4-screens/right-hand-chromium.webp)

The private 38-portrait ZIP remains with the owner for the separately staged beta
package. The public candidate verifies 197 overlays, 95 original Legend
assets and the existing Arena Pulse media. [Authentic Genesis workflow](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/actions/workflows/verify-original-genesis.yml?query=branch%3Amultiplayer-start%2Fmpr11-4-opening-night) · [Verify rebuild workflow](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/actions/workflows/verify.yml?query=branch%3Amultiplayer-start%2Fmpr11-4-opening-night)
