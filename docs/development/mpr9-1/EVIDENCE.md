# MPR9.1 verification and handover

## Competitive decisions and public results

Work starts at commissioned `ec9e75ba239ac1424eff01084293d154e48eb2e3` on the MPR9.1 branch. The pinned review remains at `23de17805b39aa527b0b24f6863b0f6ca93456dc`. The following results use loopback PostgreSQL 16 with migrations 0001–0245 and synthetic data.

- **M5** Human contract resolution derives the deterministic draw from the World seed, wrestler, bidding promotion and decision week. Existing exclusively signed talent and server-generated AI bid contexts keep their established draws. The close sealed-round fixture uses seed 10 to exercise the same final-round path under the new draw, in both submission orders. The manual-offer decision checks the resolved score against the server context, including short- and long-term trust.
- **M6** The public rival projection requires a published World edition and an eligible viewer. The fixture checks the same completed result through human, AI and successor custody, the Industry broadcast link, and denial without publication. The result projection still uses three SQL statements.
- **L1** The displayed count incorporates show day and venue. In resolving weeks Home distinguishes saved recovery votes from confirmed readiness and explains that the operator will check current conflict evidence before executing them. The full execution fingerprint still applies.

`node --import tsx --test tests/{public-completed-show,manual-contract-offers,contract-final-round,premium-only-week,board-seasons}-postgres.test.ts` passed 17 cases with zero skips. The lifecycle and partnership implementation, integrated browser and migration evidence, and the exact-candidate hosted runs remain pending at this checkpoint.

## Lifecycle and partnership integration checkpoint

Migrations 0246 and 0247 add durable access and tenure markers, preserve prior creative decisions and separate the access decision from the existing World-locked transfer. The request returns with the account denied and keeps a reservation if transfer must wait. A transfer can run after publication opens the next booking week or through an explicit retry. Existing environment switches pause grants. A persisted owner binding is required for a previously enabled World, including on cold workers.

Partner menus enumerate active human promotions. The live pact and joint proposal are filtered by their actual signatories. An agreed loan keeps its existing dates, prices and settlement rules while the promotion is reserved. Fully confirmed Supershows retain the original bilateral path. The original limit of one live talent pact per World and one active annual Supershow per World still applies.

Typecheck and build passed. The signed synthetic invitation journey passed at 320, 390 and 430 pixels in Chromium and observed no external model requests. It verified admission up to five, signed departure before reissue and preserved certified shows after rejoining. A targeted local PostgreSQL set passed 39 cases with zero skips, including both sealed contract orders, existing Forbidden Door mechanics, public outcomes across custody, scoped Backstage reads, professional advice and the existing career offer. It did not certify a suspended manager’s future booking. The next checkpoint needs that coverage, counterpart substitution and retained-custody settlement, a populated migration rehearsal, matched measurements, and both exact-SHA hosted gates.

## Integrated candidate

| Finding | Corrected behavior and evidence |
| --- | --- |
| H1 | Suspension denies access before transfer. A disposable World certified a suspended manager’s confirmed Week 3 and Week 5 cards through the intervening off-week. The seat remained reserved until the final publication. |
| H2 | Cleanup removes draft activity links before slots. An injected cleanup failure left the account suspended and reserved. Retrying the same suspension finalized it. |
| H3 | Handover clears discretionary plans and hides former-tenure correspondence, offer results, programme decisions and advice. Existing Backstage, adviser and creative consent tests passed. The signed journey confirmed certified shows survive same-account return under a new tenure. |
| H4 | A persisted owner binding makes lifecycle verification mandatory through flag changes. Signed Chromium checked denial while disabled, after reissue and after logout with a retained session. |
| H5 | An earned career move uses the same safe admission and cleanup atomically for both offices. The earned move and existing asset retention test passed. |
| M1 | Signed writes recheck authorization under the final account lock, and private responses and storage effects recheck access. Signed checks exercised a retained session, a second browser tab and a new tenure. |
| M2 | Signed replays check account generation, tenure and canonical payload. Contract terms and poster images have explicit receipt fingerprints. Existing exact retries, sealed bids and original workshop flows passed focused tests. |
| M3 | Admission defaults closed for configured and invited managers. Signed Chromium checked configured join and claim without an admission-open setting. |
| M4 | Actual parties govern consent and visibility. Signed Chromium followed the same agreed loan and mutually approved Supershow terms at two, three, five and two managers. Other managers received empty views. PostgreSQL preflight retained a fully confirmed Supershow during a reservation. Existing loan, fee, date, invasion, excursion and conflict tests passed. |
| M5 | Human bid scores use stable server decision context. Close sealed-round, trust, and exclusive contract checks passed. |
| M6 | Public rival results require a published edition. The three-query projection returned the same data through AI and successor custody and rejected a show without publication. |
| L1 | Home invalidates evidence after schedule changes and labels recorded recovery votes as provisional. The operator still checks the full fingerprint and the current electorate. |

### Populated migration rehearsal

On a disposable MPR8.6 database, the authentic original-main `039a76481412df289704a5710d1622dc20f74fec` factory at seed `20261019` supplied the World. Released code certified 13 shows, made two human claims and agreed a two-date loan at 750 per appearance. The fixture also contained an answered Backstage request. Two applications of migrations 0245–0247 preserved all 179 original table projections, including 61 populated tables and 3,553 rows. Both passes matched the original-column SHA-256 `2491aaf9f03ddf44b3ff393e7243d2cca2bc7dced02d8cea20dac37bd1dc4b2f`. The rehearsal sorted row JSON within each projection before hashing.

### Matched workload

The existing `scripts/measure-invited-multiplayer.ts` used the authentic seed and matching 13-promotion worlds on disposable PostgreSQL. Both certified 14 Week 3 shows in one edition, with one expected stale command and one explicit retry. There were zero provider requests and zero overlapping queries on one client.

| Scope | MPR9 SQL at 2 / 5 managers | MPR9.1 SQL at 2 / 5 | MPR9.1 encoded SQL result bytes at 2 / 5 |
| --- | ---: | ---: | ---: |
| Signed Contracts | 12 / 30 | 14 / 35 | 25,432 / 63,508 |
| Signed news | 12 / 30 | 14 / 35 | 68,400 / 171,000 |
| Signed Home | 6 / 15 | 8 / 20 | 7,914 / 22,896 |
| Competing commands and retry | 43 / 43 | 50 / 50 | 7,218 / 7,218 |
| Normal lock and publication | 1,491 / 1,597 | 1,640 / 1,755 | 2,072,927 / 2,104,120 |
| Exceptional recovery | 707 / 761 | 793 / 853 | 1,469,817 / 1,562,845 |

Normal lock kept six and nine HTTP requests and 1,848 and 1,858 changed rows. Authorization raised lock statements by about 10% and result bytes by about 1.2%. The five-player ledger used 615 logical bytes. Signed promoter statements retained their existing query budget. These are local proxies. Production cost remains unmeasured.

### Owner review and remaining verification

- Both hosted workflows must pass on the exact branch tip. Cloud network policy denied the local WebKit binary download. The canonical hosted WebKit job covers the signed invitation journey.
- Apply migrations before serving the host. Keep admission closed until authorized and keep the persisted invitation owner binding. Retired keys stay denied. A rollback host must preserve equivalent ledger, receipt and tenure enforcement. Pause service if no compatible rollback is available.
- Review retaining unanimous deliberate pre-lock cancellation at three to five. Genuine recovery requires matching conflict evidence, consent from the affected office and the full current electorate. A reserved unavailable manager keeps that exception on hold. Normal bookings and scheduled off-weeks are independent of voting.
- The candidate retains one current talent pact and one annual Supershow at World level, with two actual parties in each. Agreed loan terms stay in force through settlement or expiry. Unsigned proposals grant no authority from suspended tenure. Review explicit authorized recovery for a reserved future obligation that cannot certify.
- A previously authorized storage or provider request can finish in flight. Private responses are checked before delivery. Already-rendered material in another tab remains until navigation, foreground validation or a signed request observes suspension. Physical iPhone and live provider acceptance remain separate.

### Hosted follow-through

Authentic Genesis run 49347935753 passed on the first integrated candidate. Verify rebuild run 49347936442 flagged the existing ten-statement signed Business budget on WebKit. The revised command records its receipt and performs the final account fence in one statement. Default-mode Business reads check access inside their existing bounded projections. The unchanged signed Business budget passed in local Chromium. Exceptional cancellation locks and rechecks its current electorate before recording the decision. Unconfirmed prepared drafts from a suspended manager cannot submit.

The delegated renewal test retains the close acceptance threshold using the new server score instead of the request identifier. The focused delegation tests passed. The signed invitation journey adds a post-cutoff exact replay, different-payload rejection, same-person planning privacy and configured key denial across a flag pause. PostgreSQL exercises the match and segment links, injected cleanup failure and both profile commit orders. Verify the mandatory hosted results against the actual remote tip.

### Private projection follow-through

The manager’s previous programmes, dossier, career episodes, Staff Office and dialogue inputs use the same prior-tenure boundary. Ordinary signed promises still appear with their due dates. The successor fixture verifies the accepted promise survives while the private reply stays archived. The unsafe career target fixture confirms both offices stay in place until the target draft clears. Account refresh closes detached private dialogs, as well as dropping route caches.

The full disposable PostgreSQL run on a fresh database passed 328 cases without skips, including correspondence accounting. The new focused suite adds the private projection and unsafe career target cases. The signed Business Office passed its original limits in Chromium. The signed invitation journey also passed in Chromium on both synthetic and authentic Genesis fixtures.

The matched benchmark repeated after the receipt fence moved into the existing insert. Normal lock and publication used 1,617 and 1,732 statements, with 2,072,035 and 2,103,360 encoded SQL result bytes at two and five managers. Writes and HTTP request counts stayed at 1,848/1,858 and six/nine. The three representative signed read budgets remained as shown above. Both measured Worlds certified 14 shows and one edition, with zero provider requests. Those counts represent 8.5% more ordinary lock statements and about 1.2% more SQL result bytes than the pinned MPR9 run. The published-boundary and custody-specific security tests use their own fixtures.

Regression paths include `tests/invited-multiplayer-postgres.test.ts`, `tests/forbidden-door-postgres.test.ts`, `tests/board-seasons-postgres.test.ts`, `tests/{manual-contract-offers,contract-final-round,public-completed-show}-postgres.test.ts` and `tests/browser/milestone17-mpr9-invitations.spec.ts`. Keep the independent observations at their pinned SHA as the baseline record. Use the remote branch tip and its two exact-commit workflow runs for continuation.

Verify rebuild run 49349608785 passed the signed WebKit job. Four main browser smoke cases still supplied only the old human-manager flag when testing an otherwise published rival result. The three fixtures now include the publication bit from the Industry projection. The original navigation, privacy and result assertions passed all four cases in local Chromium. Application code is identical to the preceding candidate.

Authentic Genesis run 49351673128 passed on the previous candidate. Verify rebuild run 49351673125 passed Chromium smoke, the WebKit job and unit tests before the signed freshness case exposed a revision-response fixture mismatch. The corrected revision path returns the authenticated tenure and still uses one indexed SQL statement. The signed freshness test now verifies the new fields, active-office denial and the original one-statement budget. Signed poster image reads also retain the original one-statement budget on a never-enabled World. Managed hosts continue to guard response delivery after private object retrieval. The World freshness, player booking, saved PPV and confirmed annual PPV poster journeys passed locally.

Authentic Genesis 49354906174 passed on `f10fe2e4`. Verify rebuild 49354906299 passed WebKit, the signed World freshness probe and both poster journeys. The signed locked-capacity fixture still expected the pre-lock message. It now verifies the provisional notice in the affected office's row, unchanged phase and contract dates before the operator acts, and the existing exact settlement and certification results. The separate open-week fixture retains the unanimous approval assertion.

Authentic Genesis 49358426746 passed on `8b199ee1`. Verify rebuild 49358426748 passed signed WebKit and the full signed Chromium gameplay step, including locked-capacity recovery. The last signed iPhone scenario caught an extra Supershow lookup when the World had only one human controller. The desk now derives the solo state from its existing controller projection and opens the solo Supershow tab without an HTTP request. The signed invitation fixture confirms that the reserved partner remains in the controller state and is absent from the eligible pair list.

Authentic Genesis 49363892033 passed on `dd37015c`. Verify rebuild 49363891910 passed the signed solo regression, iPhone captures, WebKit, the full PostgreSQL suite and the atomic handover suite. The main job reached its 28-minute cap during the Programme acceptance case, before either annual check. The replacement limit is 40 minutes for the main job. The per-test, annual command and PostgreSQL statement deadlines and all acceptance assertions still apply.
