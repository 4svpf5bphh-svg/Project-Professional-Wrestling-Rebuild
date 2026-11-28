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
- The Business Desk gives owners direct routes to its reports and a six-week cash outlook based on signed wages, current commercial terms and planned venue hire. All existing settlements remain authoritative.
- Workspace setup, typecheck, production build, original asset verification and targeted Business and mobile SQL budget checks passed for the opening slice. Full gameplay and release verification are pending.
- Next checkpoint covers event decisions and certified accounting, commercial and growth context, talent investments and shared premium interaction styles. Authenticated journeys, matched workloads and full verification follow on the integrated candidate.

For each milestone record objective, branch/PR, baseline SHA, last verified SHA, completed slices, outstanding work, exact test evidence, limitations, and next action. Update only changed facts; no running diary. Commit the state with the work and push a scoped checkpoint before changing sessions.
