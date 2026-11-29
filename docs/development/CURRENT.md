# Current PPW development state
Updated 2026-11-29. Verify against GitHub before acting.
- Released gameplay baseline is Milestone 11 Making Stars on main at `b3c47c5812495fdf5af98501dec6266b484989cc` ([PR #151](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/pull/151)), including migration 0171 and the accepted long-term overness correction. Manual World Lock is in effect.
- Current development is Milestone 15A Premium Interface & Experience Redesign on `milestone-15a/premium-interface` in [draft PR #152](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/pull/152).
- The next gameplay milestones are 12 Industry Fights Back, 13 Wrestling Legacy and 14 The Shared World. Milestone 15B covers Premium Finish and commercial readiness. The creative and database efficiency contracts remain authoritative.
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
- The balance correction uses `8d6da069d73f20604263089cc4495b1edd76829f` as the accepted comparison. Newly certified shows use diminishing ordinary credit, audience evidence for standout gains and cooling for stale booking. The balance evidence records the matched World horizons, repeated signed seasons, and measured toolkit workloads. PR #151 merged the corrected balance and main released it with migration 0171. [Balance evidence](../milestone-11-evidence/balance.md)

## Milestone 15A — Premium Interface & Experience Redesign

- The draft starts at released Milestone 11. The original premium assessment at `2678930db485f70779611af074fdb6059fcaa812`, the signed Milestone 11 baseline and two live explorations informed the broadcast direction.
- The application checkpoint `b07592f443c68eb45edfefd0ea194237d80d34d2` establishes the shared canvas and controls, five-root navigation, Office event lead, booking run sheet and mobile save rail, dossier actions, programme front, Ringside highlights and commercial hierarchy. The local review corrected action placement and the dossier-to-contract keyboard return. See [Milestone 15A evidence](../milestone-15a-evidence/README.md).
- TypeScript, the production build, Legends artwork, local unit and PostgreSQL regression, the 52-week disposable World and all 434 runnable browser regressions passed. Hosted verification passed on exact candidate `c3ce886e3e110cb1f2ae226ae7d851749c912ea9`, including signed gameplay and the 52-week World. The evidence follow-up changes documentation and captures. Signed local captures and matched 2-, 8- and 13-company workload pairs are recorded. [Passing hosted verification](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/actions/runs/46249210667)
- Safari, physical iPhone, independent ChatGPT evaluation and owner release authorisation remain open. Manual World Lock remains in effect.

### Creative overhaul after independent visual rejection

- Draft PR #152 remains on `milestone-15a/premium-interface`. The revised visual work starts from `b68c785d8c978a3afd8f3dfef6bf01106d66730f`. Released Milestone 11 remains the gameplay baseline.
- Two signed creative explorations compared Fight Bill and Signal Room. Fight Bill leads the shell, Office, run sheet, results and dossier. Signal Room informed finance density. The first integrated build passed 55 targeted browser checks and a signed four-week journey with a title change and certified PPV. [Overhaul and independent review evidence](../milestone-15a-fight-bill/README.md)
- The independent reviewer requested improvements to Planner entry, picker and roster density, event artwork, and hub scanning. The candidate implements those changes. The follow-up adds compact roster columns, a shared storyline week matrix, browser Back restoration, and fixes for owned Retro Booker results. Local unit, PostgreSQL, 52-week and signed gameplay gates passed. The exact-head hosted run and independent visual acceptance are tracked on the draft.
