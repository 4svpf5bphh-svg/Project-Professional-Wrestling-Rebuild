# Current PPW development state
Updated 2026-11-28. Verify against GitHub before acting.
- Released gameplay baseline: main `a066b8c66f9e5e695e8f56027462f406dea98620`, Milestone 8, PR #147.
- Accepted candidate: `10f235d81a9c5269a4fe587fc065dd36b0d5450e`; same Git tree. CI run 46155622301 passed. Manual World Lock only; migrations through 0170; no M8 schema change.
- Accepted development baseline: `78edf71700c8a40baff50653097890ce947c9832` (Milestone 8.5, PR #148).
- Outstanding live feedback: owner is playtesting M8, noted inconsistent colours/buttons and consolidation of menu drawers into More. Preserve navigation functionality; implement coherent whole-game presentation as an ongoing acceptance criterion, with a cross-screen consistency pass in M9. Safari/physical iPhone verification outstanding.
- Next gameplay milestones: 9 Wrestling Business; 10 Fans Decide; 11 Making Stars; 12 Industry Fights Back; 13 Wrestling Legacy; 14 Shared World; 15 Premium Finish.
- Existing M8 evidence: docs/milestone-8-evidence/README.md. Existing creative and efficiency contracts remain authoritative; old README checkpoint is historical.
- Production: https://project-professional-wrestling-rebu.vercel.app. No automated release or World advancement from development tooling.

## Milestone 9 — The Wrestling Business

- Development branch `milestone-9-wrestling-business` from the accepted Milestone 8.5 baseline.
- The Business Desk gives owners direct routes to its reports and a six-week cash outlook based on signed wages, accepted renewals, current commercial terms and planned event costs. Event estimates in the Planner and Booking Room use the existing demand and cost formulas. Ringside compares confirmed demand with certified attendance and links financial outcomes to the next decision.
- Commercial reports present signed and available terms, entry requirements and separate TV and PPV measures. Company Standing explains the existing annual tier review. Contract Desk shows audience evidence alongside ongoing wages, appearance fees and availability. Shared action roles and More grouping apply across the weekly journey.
- Integrated gameplay checkpoint `94a00c039960ac33990ab992f40a60aecbe0cdfd` passed the full hosted gate, including the 52-week World simulation. Local runs passed 1,329 unit and 231 disposable PostgreSQL tests. The isolated local year advanced to Year 2, Week 1 after 52 certified weeks. The final presentation pass keeps currency values legible at 320px and passed the signed scenario again.
- The signed journey, before-and-after captures, purchased cosmetics, local 2-, 8- and 13-company workload pairs, and known limitations are in [Milestone 9 evidence](../milestone-9-evidence/README.md). Business is four SQL statements and one signed request. The matched World advance retains the same statement counts, returned rows and API bytes.
- Hosted verification is tracked at [integrated gameplay verification](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/actions/runs/46162940057). Confirm the branch head and its exact run before independent acceptance. The draft pull request is pending GitHub approval. Safari or physical iPhone acceptance and owner release authorisation remain open.

For each milestone record objective, branch/PR, baseline SHA, last verified SHA, completed slices, outstanding work, exact test evidence, limitations, and next action. Update only changed facts; no running diary. Commit the state with the work and push a scoped checkpoint before changing sessions.

## Milestone 10 — Fans Decide & Wrestling Storytelling

- Accepted Milestone 9 main and Milestone 10 baseline `3058588ff04b9ac32d7bf429d844af80db21ee66`. Development branch `milestone-10/fans-decide`, [draft PR #150](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/pull/150). The premium assessment was read at `2678930db485f70779611af074fdb6059fcaa812`.
- The initial integrated candidate connects the existing promotion profile, market and recent programme history to the certified crowd response. Ringside shows crowd investment separately from match quality and commercial results. Locked angle beats drive the immediate recap and the existing Terra article can supply the highlight headline and lead.
- The checkpoint includes format-aware programme names, TV audience context, USD formatting, financial presentation and the More menu. Signed evidence, workload comparisons and full verification are in progress. Independent acceptance and owner release authorisation remain open.
