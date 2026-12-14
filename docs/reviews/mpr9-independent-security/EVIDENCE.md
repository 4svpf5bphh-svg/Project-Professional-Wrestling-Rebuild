# MPR9 independent evidence · 14 December 2026

[Review and verdict](REVIEW.md) · [Assignment](ASSIGNMENT.md) · [Local observation scripts](evidence/)

Application `ada0c9c0b6f26b7d6fd4d0690b0329e19ab9c3a3` compared to `dc252966b1c1796d3411eb5da4e3931e4bf9cd1d`. Fetched origin, then fetched the review ref explicitly because the checkout tracked only main. Switched to `reviews/mpr9-independent-security`. Verified `8d32ea01275db72ecdd7ef51910cae4323bb82c8^` is the candidate and only ASSIGNMENT.md changed at commissioning. Inspected the diff, changed tests, prior evidence, migration and transitive routes and stores. The first remote evidence checkpoint was `095a537147d4d419224539019d34031139b24c94`. Documentation pushes use the workflow skip marker to avoid repeating annual verification.

## Reproduce locally

Linux, Node 24.22.3 with repository dependencies, tsx and PostgreSQL 16.16. The following Bash commands run from the repository root in an isolated development environment. Use a **new empty disposable container**, an unused loopback port and no real service configuration. Run serially. The local PostgreSQL instance uses trust only for this short-lived isolated rehearsal. The scripts guard the exact disposable URL. The fixture imports only synthetic data from `tests/fixtures/mpr9-world.ts`, seed 20261019, 13 companies, five eligible. No certification loop.

```bash
set -e -o pipefail
d=docs/reviews/mpr9-independent-security
export PPW_NEON_TEST_URL=postgres://postgres@127.0.0.1:55649/ppw_test_review
unset PPW_MPR9_GENESIS
docker_local() {
  env -u DOCKER_HOST -u DOCKER_CONTEXT -u DOCKER_TLS -u DOCKER_TLS_VERIFY -u DOCKER_CERT_PATH \
    docker --host=unix:///var/run/docker.sock "$@"
}
review_psql() {
  docker_local exec -i mpr9-assessment psql -Xq -v ON_ERROR_STOP=1 -U postgres -d ppw_test_review "$@"
}
docker_local run -d --rm --name mpr9-assessment -p 127.0.0.1:55649:5432 \
  -e POSTGRES_HOST_AUTH_METHOD=trust -e POSTGRES_DB=ppw_test_review postgres:16
sleep 4
cat db/migrations/0{0,1}*.sql db/migrations/02[0-3]*.sql db/migrations/024[0-4]*.sql | review_psql
node --import tsx "$d/evidence/pre.mjs" seed
for pass in 1 2; do
  review_psql < db/migrations/0245_invited_multiplayer.sql
  node --import tsx "$d/evidence/pre.mjs"
done
```

Both rehearsals returned **179 existing tables, 10 nonempty, 1,271 rows** and identical pre/first/second SHA-256 within each run. First scratch run `df98aae7c77ef8265f35f475b6bcb00fd15e02ccde8ae9977a429ce359615b7d`. Fresh replay via `pre.mjs` gave `6e8479f993c09f34566af92f53301c4a96844394ea1e5d14204c8330dbfe7a80` three times. Compare within a run because fresh imports include generated values. `pre.mjs` hashes sorted old row projections, excluding only the two new tables and four new columns. Reapplication gave expected existence notices. For the separate populated-history rehearsal see the [candidate projections](../../development/mpr9/migration-projections.txt). I did not regenerate certified history.

## Existing focused suites

```bash
node --import tsx --test tests/{invite-session,resource-arbitration,world-commands,world-operations,promotion-claim-feedback,week-arbitration-postgres,recorded-week-arbitration-postgres,backstage-history-privacy-postgres,promotion-command-postgres,sealed-markets-postgres}.test.ts
node --import tsx --test tests/manual-contract-offers-postgres.test.ts
node --import tsx --test tests/{card-http,manual-playtest-permission,preview-host-isolation,vercel-host-entrypoints,ppv-poster-image,board-seasons-postgres}.test.ts
node --import tsx --test --test-name-pattern='sealed Terra edition|saved Story Blueprint|programme advice uses anonymous' tests/{world-news-postgres,programme-creative-intent-postgres,right-hand-postgres}.test.ts
node --import tsx --test tests/{public-completed-show,premium-media-scrum,owner-identities,ratings-challenges}-postgres.test.ts
```

**54 passed, 0 failed, 0 skipped** in the selected cases. In command order, 27 session, authorization, command, arbitration and sealed-market tests, 3 roster/contract tests, 17 route, environment, image and career tests, 3 selected editorial and creative tests and 4 projection, identity and challenge tests. The selection excludes unrelated tests. Terra's two mocked public inputs were identical at 6,255 bytes. The commissioned hosted results are supporting evidence only.

## Independent observations

```bash
for name in auth policy tenure; do node --import tsx "$d/evidence/$name.mjs"; done
for scenario in current future linked; do node --import tsx "$d/evidence/bookings.mjs" "$scenario"; done
for name in privacy race career partners offers consent five news score; do
  node --import tsx "$d/evidence/$name.mjs"
done
docker_local stop mpr9-assessment
```

All **15 cases completed** in the final fresh replay. They record observations including failures of expected protections. Exit code zero only means the script completed. `base.mjs` creates new synthetic identities and a new World for each host case, generates ephemeral keys, blocks outbound fetch and passes Web Requests to `handlePpwHostApi` with genuine sign-in cookies, session CSRF, origin and current revision except deliberate negative controls. No live HTTP endpoint. `score` is a pure domain comparison. `race` uses separate transactions and waits for database lock waiters, so the database must otherwise be idle. Winner identity and response order may vary.

| Case | Observed outcome |
| --- | --- |
| `auth` | Owner register 200, nonowner, unauthorized admin/preview/manual requests, missing CSRF, foreign origin, wrong World and owner leave 403. Secure HttpOnly Lax cookie, no-store session. Activation race 200/401, repeat and expired 401. Issue replay had no token, changed label 409. Paused redemption 401, invitation and guest join 409, configured join and claim succeeded. Disabled management 404, retired configured login and cookie 200, inactive rejoin 409, invited cookie 200 and join APPLIED. Missing owner desk 403, leave advertised. Logout cleared cookie, retained copy 200. Ninth login 429. |
| `policy` | Cold default third claim WORLD_FULL, register 404. On enabling, only one nonowner listed despite another joined configured user. Wallet marker seen by owner, denied to rival, retained by same-ID recovery. Nonexpired approved creative decision and answered PASS each fell from one row to zero. After reissue and reclaim, old configured cookie and login 401/401, disabled 200/200 plus contracts 200, re-enabled cookie 401. |
| `tenure` | Invited current/future ready, future submitted, LOCKED and RESOLVING each produced revoke/leave 409/409, cookie/key/contracts 200/200/200, zero revision change, generation 1, active control. Safe OPEN revoke while paused gave APPLIED, 401/401, generation 2, membership inactive and control false. Reissue granted no seat. Ready hashes in this gate test are placeholders. |
| `bookings current`, `future`, `linked` | Signed match saves with real confirmation in weeks 1 and 4, or one unconfirmed programme link. Rival load 400, revoke/leave 409/409, own load 200, new note APPLIED, draft hash unchanged in all three. Linked service raised 23503 on the activity-to-slot foreign key. Programme start/retry/changed title APPLIED/REPLAYED/400. |
| `privacy` | Incumbent planner markers 0/4/5, Backstage 1/2/3, Contracts and Business 6. Successor retained 0, 1/2/3 and 6. In order these mean outline, declined persona, answered request, promise, private programme, future draft and spending reserve. The draft and staff setting disappeared, programme was hidden and poster QUEUED. One mock store read for owner, none added by rival or successor. Reissued predecessor received PROMOTION_TAKEN, new planner 400, old receipt REPLAYED with note. |
| `privacy` substitutions | At 2/3/5 managers rival Planner, Backstage, Programmes, Industry News, Contracts, Staff, Notebook, Business, Talent Sharing and Shared Supershow each returned 400. Right Hand history was an empty 200. Own news excluded all markers. Rival rename and scrum read 409, missing commentary 404. Profile changed only the signed actor. |
| `race` | Last seat, company and same-account races each yielded APPLIED/STALE, identical retry REPLAYED, changed company 400. Fresh loser retries WORLD_FULL, PROMOTION_TAKEN, PLAYER_HAS_PROMOTION. Seats, distinct players and companies matched at 2/3/4. Shrink and locked company 409. Future submitted AI office HANDOVER_PENDING. Removal before claim APPLIED/STALE then 401. Profile queued before revoke committed 200 after 401 with status REVOKED. Late join 400, zero memberships added. Lock before removal APPLIED/409, Y1 W1 LOCKED. |
| `career` | Seeded Y2 W1 earned offer and target draft. Direct claim HANDOVER_PENDING, move APPLIED, target draft visible. Vacated company claim true, old note visible. |
| `partners` | Signed proposal and agreement 200/200, joint proposal APPLIED. Both hidden at three, new pact 400. Both returned at two and after same-party reissue. Three-party phase lock changed pact to INVALID at W1 LOCKED. |
| `offers` | APPLIED/STALE then retry APPLIED. Each desk saw one own pending ID. Changed pay replayed with original amounts 8,000/8,100 intact. Leave removed one bid, withdrew delegation and removed expiry instruction. 64 access entries, one manager, new invite 409, expired reissue APPLIED. |
| `consent` | Synthetic W2 rest, zero dark rows. Unfinished premium blocked, ready premium protected. In RESOLVING, MISSING_SCHEDULE and EMPTY_CARD. Unaffected and confirmed vote attempts 400. Two unconfirmed approvals remained displayed after changed schedule, execution rejected stale evidence. Refreshed approval pair and explicit service recovery APPLIED, one dark row, same W2 RESOLVING. |
| `five` | Changing electorate reset 2 and 3 votes. Retry REPLAYED, changed payload 400, duplicate counted once. Four votes without affected owner blocked, five allowed one provisional mark, withdrawal blocked, edit reset. Inactive fixture session 200, contracts and approval 400. Five ready, zero marks, W1 OPEN. Submitted recovery denied, genuine missing target received five votes, seal blocked voting and joining. No controller blocked preparation. |
| `news` | Stub historical receipt and publication fixture. Public result 200/400/200 across human → AI → human. Stored completed hash unchanged. Public news included public marker only. Counted pg client queries for Home, revision, Notebook, news and contracts. Off at two gave 2/1/1/5/5. Enabled at 2/3/5 and after succession gave 3/2/2/6/6, all 200. |
| `score` | Only identifier changed. Scores 77.6/76.7 without active exclusive, 75.8/75.8 with one. No market award simulated. |

`finish` checked tracked runtime credential values, digests, cookies and CSRF against sampled command receipts, World news and intercepted warning/error arguments. Zero matches. This covers the sampled process only. Poster storage, publication receipts and some phase, electorate, schedule and authorization states are fixtures. Readiness previews roll back provisional marks. Two local lock calls stop at LOCKED. Explicit service recovery never advanced a week. No live provider, browser or production evidence was collected. See [limits and decision gates](REVIEW.md#efficiency-and-release-gates).
