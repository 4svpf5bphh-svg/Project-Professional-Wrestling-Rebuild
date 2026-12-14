# Independent MPR9 evidence • 14 December 2026

Application `ada0c9c0b6f26b7d6fd4d0690b0329e19ab9c3a3` • release comparator `dc252966b1c1796d3411eb5da4e3931e4bf9cd1d`. Fetched origin, then fetched the requested branch explicitly because the checkout tracked only main. Switched to `reviews/mpr9-independent-security`. Verified `8d32ea01275db72ecdd7ef51910cae4323bb82c8^` is the candidate and the commissioning delta consists only of ASSIGNMENT.md. All line references use that application tree.

## Local reproduction

Linux, Node 24.22.3, repository tsx, disposable PostgreSQL 16.16 (postgres:16), fresh database ppw_test_review on 127.0.0.1 port 55649. Use a dedicated empty local database only. Point PPW_NEON_TEST_URL at it. No production configuration or external service is needed. Apply the numbered scripts in lexical order through 0244 with psql ON_ERROR_STOP. Import only seedInvitedWorld from tests/fixtures/mpr9-world.ts with PPW_MPR9_GENESIS unset, World ID review-migration. This is synthetic seed 20261019 with 13 companies, 5 eligible. Do not call certifyAiWeeks. Apply 0245 twice to that populated copy.

The pre-migration and both post-migration SHA-256 values matched, `df98aae7c77ef8265f35f475b6bcb00fd15e02ccde8ae9977a429ce359615b7d`. Counted 179 public ppw_ base tables, 10 nonempty, 1,271 rows. In table name order, hash consecutive JSON.stringify([table, rows]) strings from node-postgres. Rows use `SELECT (to_jsonb(t)-$1::text[])::text AS item FROM <table> t ORDER BY 1`. Exclude the two new tables and only the four added columns on their respective old tables. This independent check covers fresh data. See [candidate projections](../../development/mpr9/migration-projections.txt) for populated certified history, which was not regenerated here.

Ran from repository root in Bash with that disposable URL exported.

```bash
node --import tsx --test tests/{invite-session,resource-arbitration,world-commands,world-operations,promotion-claim-feedback,week-arbitration-postgres,recorded-week-arbitration-postgres,backstage-history-privacy-postgres,promotion-command-postgres,sealed-markets-postgres}.test.ts
```

27 passed, 0 failed, 0 skipped. Includes receipt collision/staleness, two-way claim protections, session signing and expiry, contract dates, seeded arbitration, durable racing proposals, historic cross-company scoping, and sealed staff and commercial outcomes in both orders. These are focused component and integration tests. They do not exercise the whole signed lifecycle.

## Signed observations

Fresh synthetic World per run. Generated separate configured codes, invitation and session secrets at runtime. Used Web Request objects through handlePpwHostApi, cookie from real sign-in, CSRF from session, same-origin headers and current database revision for each new command except intentional retry and race cases. No actual HTTP listener, production keys or remote calls. Outbound fetch disabled. Rows below are sanitized observations, including unexpected results.

| Check | Result |
| --- | --- |
| Roles and request binding | Owner register 200, nonowner 403. Owner without operator permission denied admin. Ordinary account denied preview and manual booking. Missing CSRF, foreign origin, wrong card World and owner leave all 403. Secure HttpOnly Lax cookie and no-store session. |
| Lifecycle | Concurrent activation 200/401, repeat 401. Expired 401 and EXPIRED in register. Issue replay REPLAYED without token, changed label 409. Local login bucket accepted 8 requests then returned 429. Logout sent Max-Age=0, a retained cookie still authenticated. Missing owner setting denied management and offered leave to the former owner. |
| Pause and disable | Pause preserved existing session and owner revoke, denied activation, invitation and invited join. Configured join and claim succeeded. After configured revocation cookie/login 401/401. Disabling ledger made these 200/200, rejoin 409. Invited cookie 200 and new join APPLIED with flag off. Restoring ledger restored configured denial. |
| Deferred transfer | Current ready DRAFT, future ready DRAFT, future SUBMITTED, LOCKED and RESOLVING each gave owner/self 409/409, session, fresh login and contract view 200/200/200, zero revision change, same generation and active control. Safe OPEN revoke while paused returned APPLIED, 401/401, generation 1 to 2, membership inactive, control false. Reissue did not restore control or old key. |
| Three claim races | Configured versus invited last seat, same company with space, same account for two companies. Each returned APPLIED and STALE. Correct retry replayed, changed company with same request ID returned 400. Loser retry respectively WORLD_FULL, PROMOTION_TAKEN, PLAYER_HAS_PROMOTION. Active controls, distinct players and companies agreed at 2, 3, 4. Shrink to two and locked company both 409. Future AI submission gave HANDOVER_PENDING. |
| Ordered transactions | Revoke before queued claim produced APPLIED/STALE, then 401. Profile edit blocked on existing profile row completed 200 after revoke and 401 session. Join queued beyond cutoff gave 400 and zero new memberships. Phase-only lock before revoke gave APPLIED/409 at Y1 W1 LOCKED. No resolution or week advancement. |
| Handover | After transfer to a distinct identity, planner and Backstage both returned 200 with predecessor markers. Future draft gone, attached poster QUEUED, staff setting gone, private programme hidden. Cash 5,001,000, debt 0, 20 signed contracts and 2 titles unchanged. Reissued predecessor denied occupied claim and fresh planner read. Same old save receipt returned prior note as REPLAYED. |
| Rival and public checks | With 2, 3 and 5 managers, substituted planner, Backstage, programmes, news, contracts, staff, notebook, business, talent sharing and shared show requests returned 400. Right Hand history returned 200 without tested markers. Own news had no private marker. Identity rewrite rename and media read 409, nonexistent commentary 404. Profile ignored body actor. Mock poster store read once for owner and zero additional times for rival or successor. |

## Handover checkpoint

Preliminary verdict **block invitations**. Remaining work is focused consent, schedule and partnership checks, transitive store and route review, remedies, limits and final verdict. Preserve this review-only branch. No implementation work, annual suite, live actions or World progression. Review-only push uses the GitHub Actions skip marker because verify.yml runs the annual suite on every push.
