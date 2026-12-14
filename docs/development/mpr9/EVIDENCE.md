# MPR9 verification and handover

Commissioned branch `multiplayer-readiness/mpr9-invited-multiplayer` started at `3cbda9de4595c97658fc30ef7458700aebc3721c`. The remote default HEAD was released MPR8.6 `dc252966b1c1796d3411eb5da4e3931e4bf9cd1d`. Source review used the pinned [MPR8.4 signed playtest report](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/tree/89a49a6e73460b24e47f22784ef27f5d549dce50/docs/reviews/mpr84-independent-player-experience). Issue [#192](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/issues/192) supplies the original requirements.

## Initial implementation checkpoint

The two-manager fixture combines a legitimate fortnightly off-week, an authored premium-only card and a separate regular show. Released MPR8.6 refuses the manual lock even after the premium is confirmed. On the candidate, the same fixture blocks while the premium draft is unfinished, then certifies the two real cards with no cancellation row or fabricated off-week card. Programme stale responses refresh the private desk and canonical shell week, preserve the unsaved cast and require a new click. The create receipt binds the original cast, format and title.

Targeted disposable verification passed 15 tests, including existing two-player signed host, premium-only and solo continuity, sealed World arbitration and programme workspace. These checks are an implementation checkpoint. Continue with signed three- and five-manager journeys, the populated migration proof, matched efficiency and the exact-tip hosted gates before release review.

## Access and game rules

- Both configured managers can still use their original access codes. New signed cookies bind the World and access generation. Older cookies require a fresh sign-in at upgrade.
- Capacity starts at two claimed active managers. Verified accounts may browse eligible promotions before claiming. Those unclaimed accounts hold no seat. The World row lock serializes claims and joins against World Lock. An eligible active company can have one human controller.
- The owner can stage an expiring one-use code through Game Settings. Redeeming it gives the invitee a signed session and their independent sign-in key. The key and invitation are stored as digests. Revocation checks the authoritative access record on each protected request, including when the invitation controls are disabled. Management uses the configured World owner rather than the manual simulation role.
- Return to AI preserves signed terms, certified shows, promotion identity, cash, roster, championships and actual calendar. A confirmed show defers handover. Unconfirmed cards, unsent creative, delegated authority, queued private renewals and unsigned competitive bids are cleared transactionally. A revoked account needs owner reissue and a separate eligible claim. Existing controller claims are never displaced.
- The exceptional veto applies to a specific promotion's current World-level cancellation or pre-clearance recovery. It requires unanimity from the current active eligible electorate, including the affected controller. Membership and target-card changes invalidate prior approvals. Two-manager pre-clearance recovery retains the old blocked unconfirmed submission case. Three- and five-manager recovery protects submitted cards.
- Owner review is required before enabling `PPW_MPR9_ENABLED` and `PPW_MPR9_OWNER_ID` for a live World. Approve or revise unanimity, owner-only reissue, clearing unconfirmed creative and the confirmed-card handover boundary. No live flag action was performed.

## Integration checkpoint

The same Calendar regression failed on both pinned MPR8.4 review `89a49a6e73460b24e47f22784ef27f5d549dce50` and released MPR8.6 `dc252966b1c1796d3411eb5da4e3931e4bf9cd1d`. Both rejected World Lock after the premium card was confirmed because the rival's actual off-week appeared unfinished. Candidate lock publishes the confirmed premium and regular shows with no dark-week row. The pinned review's Programme form retained the old revision after a rejected attempt. The new signed Chromium journey proved a competing manager's real write makes the first click stale, then retains the cast for an explicit successful retry and reload.

The first hosted checkpoint caught two regressions. Genesis required the established AI fallback flag to survive a human claim. The active control row remains the authority, and the original flag is preserved. Signed WebKit showed the opening implementation added a verification query to default legacy views, including the one-query Notebook read. The default pre-invitation World stays on its original query path. An enabled beta uses one indexed access check per protected request. The paused admissions flag preserves that verification and still allows revocation. [First Genesis run](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/actions/runs/49268376587) · [First Verify rebuild run](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/actions/runs/49268376568)

### Authority audit

| Surface | Authority or fairness check |
| --- | --- |
| Auth, session revision, join and claim | Configured World only. The cookie signature binds the World and access generation. The request cannot choose its actor. Activation is a one-use database update, and the World lock serializes admission and claim against clearance, closure and operator lock. The capacity count includes active controls for active members and active promotions. |
| Invitation administration and Game Settings | Membership changes use the configured owner and the existing session and CSRF boundary. Profile, promotion rename and settings remain personal or scoped to current control. Control Room, operator preview and manual advance keep the existing separate explicit operator settings. |
| Booking, planners, private results, PPV posters, roster, contracts, staff, creative and Backstage | The signed card bridge rejects a mismatched World. Private data reads and writes use active membership and the specific controlled promotion. Public result routes use published certified projections. Settings and caches are scoped by World, actor and promotion. Sign-in loss clears suspended private editing state. |
| Resource scheduling and contract, staff and commercial bids | The World command and existing clearance serialize changes. The allocation seed and resource keys drive arbitration independently of claim order. Market settlements recheck active control, deal eligibility and capacity. Losing bids remain private. |
| Ratings challenges and bilateral pacts | Opponent choices enumerate active controllers. Acceptance checks the two actual parties. Two signers in the pact code represent the two companies on one agreement. Accepted ratings contests remain promotion-level comparisons of certified shows. Pending invitations remain tied to their original participants and expire normally. |
| Readiness and exceptional recovery | Home reads up to five status rows and carries no rival card or term content. Scheduled off-weeks use the same eligibility in lock and settlement. Changed drafts, electorate and pre-clearance conflict evidence invalidate consent. Readiness and even unanimous consent leave advancement with the operator. |

### Populated migration rehearsal

The authentic original main factory at `039a76481412df289704a5710d1622dc20f74fec` exported seed `20261019`. On the released schema, two independently signed managers claimed and confirmed cards, then a disposable World Lock certified 13 shows and reached Y1 W2 OPEN at revision 32. Applied 0245 twice to that same populated copy. Fourteen existing projections, excluding newly added columns, retained identical counts and checksums on both applications. This includes 478 contracts, 645 people including two manager-only records, 26 titles, 13 completed shows and the original memberships and controls.

The combined SHA-256 was `403c1cce9126b9be61fe893f8ed839f904d1a2bacc0546378395b39fb1131865` before the migration and after each application. Hashes are over canonicalized row projections sorted by their JSON representation. [Projection counts and checksums](migration-projections.txt)

### Matched authentic two- and five-manager workload

Fresh disposable databases used the same World identity, real Genesis export and seed. The same two AI weeks preceded admission. The benchmark used identical base actors and promotion selection, then explicitly authorized Head Booker continuity for each signed controller. The normal operator request certified W3. W4 introduced one missing obligation and tested pre-clearance operator recovery after the full current electorate approved the affected promotion. There were no provider requests or tokens and no overlapping SQL on one client. The new workload uses 13 promotions, so the released two-company 587-statement example is a different fixture.

| Scope | Requests 2 → 5 | SQL 2 → 5 | Rows returned 2 → 5 | Metered changed rows 2 → 5 | Encoded SQL bytes 2 → 5 |
| --- | --- | --- | --- | --- | --- |
| Initial join and claims | 4 → 4 | 48 → 48 | 20 → 20 | 14 → 14 | 921 → 921 |
| Optional three-seat expansion | 0 → 16 | 0 → 121 | 0 → 59 | 0 → 36 | 0 → 5,859 |
| Signed private contract reads | 2 → 5 | 12 → 30 | 42 → 105 | 0 → 0 | 24,920 → 62,228 |
| Signed public news reads | 2 → 5 | 12 → 30 | 116 → 290 | 0 → 0 | 67,888 → 169,720 |
| Signed Home/session reads | 2 → 5 | 6 → 15 | 4 → 10 | 0 → 0 | 7,402 → 21,616 |
| Two concurrent writes and explicit retry | 4 → 4 | 43 → 43 | 56 → 56 | 20 → 20 | 5,432 → 5,432 |
| Normal weekly lock and publication | 6 → 9 | 1,491 → 1,597 | 7,420 → 7,450 | 1,848 → 1,858 | 2,049,229 → 2,078,838 |
| Blocked lock, approvals and recovery | 5 → 8 | 707 → 761 | 4,982 → 5,258 | 1,103 → 1,121 | 1,455,869 → 1,547,367 |

Both normal locks certified 14 shows across 13 active promotions and published one World news edition. Five humans used 7.1% more SQL statements and 1.4% more encoded SQL bytes on the ordinary lock. Contract and public news reads retained six statements per authenticated request with the beta ledger enabled, including its access check. Home retained three statements per request. The expected increase comes from more requested private views, a larger status panel and the different human staff and editorial work. No idle requests were added. The two-command race produced one stale response and one explicit retry at both populations. Per-World logical access, control and consent storage was 0/186/365 bytes at two and 615/552/995 bytes at five. These figures exclude indexes, padding between rows, TOAST overhead, connection traffic and actual Neon billing. The changed-row meter counts top-level write commands. [Raw matched workload](matched-workload.json)

### Signed mobile and release procedure

Local Chromium at 320, 390 and 430 px exercised two, three and five managers, takeover of a certified company, invitation issue and redeem, private views, rival denial, programme refresh, leave, old-session rejection and explicit rejoin. The three- and five-seat runs used the authentic export with real rosters and existing history. Captures hide invitation codes and session keys. Chromium and WebKit evidence is retained by the hosted workflows. Local WebKit download was unavailable through the selected Cloud network. Physical iPhone and genuine provider acceptance remain owner playtesting.

Before a release review, compare the branch tip to both successful push workflows. Any later code or documentation commit needs the same exact-tip verification. Rehearse the additive migration on a separate populated backup, preserve the prior World, and roll the application only after owner authorisation. After first live enablement, keep `PPW_MPR9_ENABLED=1` so the access ledger remains authoritative. Use `PPW_MPR9_ADMISSION_OPEN=0` to pause issuing, redeeming and claiming while retaining sign-in checks, player leave and owner revocation. An application rollback to pre-MPR9 after admissions requires owner review of new claims and revoked configured credentials before serving traffic. Preserve the database and certified history. Revoked legacy identities and old sessions need equivalent access invalidation in any rollback plan. Do not drop the new data, merge, deploy, issue live invitations or activate cron as part of this assignment.

The [candidate workflow history](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/actions?query=branch%3Amultiplayer-readiness%2Fmpr9-invited-multiplayer) include each run’s exact head SHA. Use the successful push run pair for the commit containing this evidence.

The final control-tenure check withdraws queued Talent Manager renewal instructions at handover. A former manager who is later invited back cannot revive those tasks by reclaiming the same promotion before the next lock. The existing expiry-instruction trigger and the handover transaction preserve agreed renewals and signed terms.

The first integrated Genesis run reached the authentic signed partnership journey. That journey still requested exceptional cancellation on a normal fortnightly rest week. Its acceptance now checks both managers are on the calendar off-week, the operator publishes with zero approvals, and neither cancellation rows nor fabricated results are created. The existing loan, clash and joint-show checks continue across the following week. [Run](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/actions/runs/49270848695)

Fourteen targeted PostgreSQL cases passed after the compatibility pass. Backstage mail and event-economics fixtures establish control before constructing certified history. The capacity gate belongs to admission, and the established eligible-promotion projection keeps its financial comparison without exposing former managers’ finances. The signed authentic partnership journey passed through the normal off-week and retained the later loan and joint-show settlements.
