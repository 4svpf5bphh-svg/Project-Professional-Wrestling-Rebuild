# Current PPW development state — Milestones 12–17
Updated 2026-12-01. Verify remote state before acting.
- Production V22.2 confirmed READY at 818ad018fb571a5459226fadbb6667ec369d2f8f, Vercel dpl_8GfppHapaGsEm9TK4x2sEWZQz9aj. [Full CI](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/actions/runs/46693285512); [Genesis](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/actions/runs/46693285584). No cron; no live change in this assignment.
- Active development branch: milestone-12/integrity-reliability. Baseline: 818ad018fb571a5459226fadbb6667ec369d2f8f. Latest checkpoint: remote branch HEAD, see git log. Last full verified application SHA: baseline. No review PR on this branch yet.
- Authoritative prospective plan: [MASTERPLAN](MASTERPLAN.md), [DECISIONS](DECISIONS.md), [DEVELOPMENT-LOG](DEVELOPMENT-LOG.md), [active brief](milestones/12-integrity.md), [start/resume prompts](CODEX-START.md).
- 12A simulation integrity: all three defects reproduced and corrected in the focused checkpoint. The history-aware signed singles journey passed. 12B sealed staff and commercial awards, fixed broadcast nights and shared dark-week consent are implemented. A capacity-blocked week can now recover with fresh mutual dark-week consent before clearance. 12C interface changes are in place and under regression verification. The integrated candidate remains under review. M13–17 are held for acceptance.
- Next exact action: finish signed mobile and reversed-order recovery checks, compare the 2/8/13-company telemetry and 13/52/156-week seed snapshots, and verify the exact candidate in GitHub Actions. See [milestone evidence](../milestone-12-evidence/README.md).
- Focused 12A verification on disposable PostgreSQL 16: 25 passes, zero skips (scoring, singles progression, living World, news publication and rumour variants). Migration 0173 applied and replayed after the V22.2 CI migration sequence. Local TypeScript and production web build passed. The milestone remains unverified pending all acceptance gates.
- Known limitations: review findings need independent reproduction, full editorial art library deferred, physical iPhone sign-off and production Neon billed workload not yet established. No release authorisation for this new cycle.

## Historical handover (superseded as active queue; retain evidence)

# Current PPW development state
Updated 2026-11-29. Verify against GitHub before acting.
- Released gameplay baseline is Milestone 10 on main at `c39f5531a92d6e5937c50413c33011523aed081a` (PR #150). Manual World Lock is in effect.
- Current development is Milestone 11 Making Stars in [draft PR #151](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/pull/151). Independent review accepted the core milestone and requested a long-term overness balance correction. Independent acceptance of the corrected candidate, Safari and physical iPhone review, and owner release authorisation are open.
- Subsequent milestones are 12 Industry Fights Back, 13 Wrestling Legacy, 14 Shared World, and 15 Premium Finish. The creative and database efficiency contracts remain authoritative.
- Production: https://project-professional-wrestling-rebu.vercel.app. No automated release or World advancement from development tooling.

## Milestone 9 — The Wrestling Business

- Development branch `milestone-9-wrestling-business` from the accepted Milestone 8.5 baseline.
- The Business Desk gives owners direct routes to its reports and a six-week cash outlook based on signed wages, accepted renewals, current commercial terms and planned event costs. Event estimates in the Planner and Booking Room use the existing demand and cost formulas. Ringside compares confirmed demand with certified attendance and links financial outcomes to the next decision.
- Commercial reports present signed and available terms, entry requirements and separate TV and PPV measures. Company Standing explains the existing annual tier review. Contract Desk shows audience evidence alongside ongoing wages, appearance fees and availability. Shared action roles and More grouping apply across the weekly journey.
- Integrated gameplay checkpoint `94a00c039960ac33990ab992f40a60aecbe0cdfd` passed the full hosted gate, including the 52-week World simulation. Local runs passed 1,329 unit and 231 disposable PostgreSQL tests. The isolated local year advanced to Year 2, Week 1 after 52 certified weeks. The final presentation pass keeps currency values legible at 320px and passed the signed scenario again.
- The signed journey, before-and-after captures, purchased cosmetics, local 2-, 8- and 13-company workload pairs, and known limitations are in [Milestone 9 evidence](../milestone-9-evidence/README.md). Business is four SQL statements and one signed request. The matched World advance retains the same statement counts, returned rows and API bytes.
- Milestone 9 was accepted and merged, with gameplay evidence at [integrated gameplay verification](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/actions/runs/46162940057).

For each milestone record objective, branch/PR, baseline SHA, last verified SHA, completed slices, outstanding work, exact test evidence, limitations, and next action. Update only changed facts; no running diary. Commit the state with the work and push a scoped checkpoint before changing sessions.

## Milestone 10 — Fans Decide & Wrestling Storytelling

- Accepted Milestone 9 main and Milestone 10 baseline `3058588ff04b9ac32d7bf429d844af80db21ee66`. Development branch `milestone-10/fans-decide`, [draft PR #150](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/pull/150). The premium assessment was read at `2678930db485f70779611af074fdb6059fcaa812`.
- The existing promotion profile, market and recent programme history inform the certified crowd response. Ringside shows crowd investment, match quality, and commercial results. Locked angle beats drive the immediate recap and the existing Terra article can supply an angle's headline and lead.
- Application commit `ba06349cee8257b7cf51a213e56dc0398c6da035` passed the production build, artwork verification, and the signed season, business, multiplayer and cosmetic journeys. Format-aware programme names, TV audience context, USD formatting and responsive financial presentation are in the [Milestone 10 evidence](../milestone-10-evidence/README.md).
- Milestone 10 passed independent acceptance and was released at `c39f5531a92d6e5937c50413c33011523aed081a`.

## Milestone 11 — Making Stars

- Development branch `milestone-11/making-stars` starts from released Milestone 10 main at `c39f5531a92d6e5937c50413c33011523aed081a` (PR #150). The career proposals in the original premium assessment were reviewed at `2678930db485f70779611af074fdb6059fcaa812`.
- Promoters can run three private career projects through the wrestler dossier. Mentorship, television, competitive proving grounds and character work use certified broadcast evidence. The same public breakthrough criteria apply to player-managed and AI-controlled promotions. Migration 0171 adds the project slots and one public breakthrough per wrestler. The annual prospect reserve is scoped to regular talent, alongside the existing Legends arrivals.
- Certified title announcements share the private title-promise workflow. The signed test verified a private promise, certified on-air announcement, medical clearance and fulfilment on a later show.
- Application checkpoint `758352122d91ed770dbf384ff9b93a3e9147104e` includes the signed 13-week development and announcement scenarios and the visual review. The evidence directory contains the matched comparison, screenshots, capture and operational decisions. Check the exact PR head through the hosted verification pipeline before independent acceptance. [Milestone 11 evidence](../milestone-11-evidence/README.md)
- The balance correction uses `8d6da069d73f20604263089cc4495b1edd76829f` as the accepted comparison. Newly certified shows use diminishing ordinary credit, audience evidence for standout gains and cooling for stale booking. The balance evidence records the matched World horizons, repeated signed seasons, and measured toolkit workloads. The PR description records the exact candidate and hosted run. [Balance evidence](../milestone-11-evidence/balance.md)

## Arena Pulse — No-winner match finishes

- Integration branch `arena-pulse/integration-1-shell`, based on verified count-out checkpoint `0a0b338195fbdf22f19495ccfd5d74da5c7ec8f5`.
- Double count-out, double disqualification and time-limit draw can be booked in standard two-sided matches. Iron Man also permits a level score at the time limit. The booked minutes set the bell. Elimination matches, tournament bouts and run-ins require other finishes.
- World certification preserves the null winner. A major or severe injury can stop one of these bouts early without a decision. Career and rivalry records count these results as draws, with crowd and performer consequences based on execution and booking context. Draws leave a decisive finale pending. Held titles stay with their champions without a defence credited. Vacant titles stay vacant.
- Migration 0172 records no-winner career and title contests. The signed two-manager acceptance fixture exercises all three finishes, retention and vacancy, career and rivalry totals, private cards, publication and retry safety. Local tests use disposable PostgreSQL and Chromium mobile emulation.
- Verification passed TypeScript and the production web build, 1,349 unit and toolkit tests (228 database-gated skips), 233 PostgreSQL tests, two signed multiplayer scenarios, and both the 52-week and 156-week World simulations. Chromium passed 433 tests with nine gated skips, then all eight recording cases passed with system FFmpeg. This includes ordinary count-out and the corrected Backstage palette assertion. Arena Pulse checksum verification covered 13 source and 15 built files.
- Production data, Arena Pulse media, main, deployment and World Lock scheduling were outside this assignment. Release decisions remain with the owner.
