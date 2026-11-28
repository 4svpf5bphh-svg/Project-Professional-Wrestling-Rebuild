# Project Professional Wrestling — Rebuild

**Current development entry point:** [AGENTS.md](AGENTS.md), [current handover](docs/development/CURRENT.md), and `npm run ppw -- help`. The dated checkpoint below is historical. For premium presentation requirements see [the consistency standard](docs/development/PREMIUM-UI.md).

> **Current rebuild checkpoint — 17 October 2026**  
> The feature-by-feature narrative below is a historical implementation log, not a
> statement of which features remain unimplemented. For the latest integrated
> surface and remaining production gates, use this checkpoint instead.
>
> **Verified:** `main` commit `73937cec6a70be04be327c355b5568dd9053c0ce`,
> GitHub Actions **CI #627 passed**. This includes the real PostgreSQL
> regression suite, migrations 0001–0068 and an integrated 643-wrestler mobile
> read-budget test. No production deployment or World reset has been performed.
>
> **Integrated gameplay and screens:** World Lock and resolution, signed contract
> offers/renewals/appearances, emergency and AI show booking, named PPVs alongside
> weekly TV, multi-person matches, segments, championships, programmes, portable
> identities, wrestler relationships and private Backstage conversations. Mobile
> Home, Planner/Calendar, Card Editor, Results/Archive, Roster/Market, Contracts,
> Business, Staff (including opt-in same-terms Talent Manager) and Industry are
> implemented as typed browser components with authenticated RPC services.
> The Home clock is server-calibrated, and read screens use bounded indexed
> queries rather than full World snapshots.
>
> **Host integration update:** A Vite-powered, Vercel Node-compatible PWA host now
> exists under `apps/web` and `api`, with independent invite-only player
> sign-in, server-signed sessions, join/claim, CSRF, and a CI-built web bundle.
> See `docs/alpha-pwa-host.md`. The previous hosting gap below is superseded:
>
> **Originally required before player playtesting:** Compose those screens and the
> `handleCardHttp` boundary into a deployable, authenticated Next.js/PWA host;
> configure its real player session/CSRF flow, private database connection and
> an explicit existing World/promotion selection route. The original Next.js
> application is a reference, not a safe plug-and-play auth system (its
> Alpha environment selected a player ID server-side). **Do not silently
> substitute unauthenticated test identity.** Then run the joined-up browser
> smoke tests, multiplayer World Lock recovery test and measured real Neon
> usage before a consciously authorized preview deployment.
>
> **Release safety:** Do not deploy or reset the World, connect the original
> production Neon project, or enable any Vercel cron yet. When approved later,
> test the one-week World Lock cron **once**, then disable it during playtesting
> until scheduled advancement is explicitly desired.
>
> **Local verification:** `npm run typecheck`, `npm test`, and
> `npm run test:postgres` against disposable PostgreSQL with all numbered
> migrations applied. GitHub Actions performs the full migrated PostgreSQL
> pipeline automatically.


This repository is the clean-room rebuild of Project Professional Wrestling (PPW), a persistent multiplayer wrestling management game.

## Source of truth and preservation
- Historical implementation and feature reference: [original PPW repository](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling).
- Frozen references: `archive/pre-rebuild-main-20261015` and `archive/pre-rebuild-alpha-1a-20261015` in the original repository.
- Original production Neon project: `holy-bar-13925911` (do not modify, migrate or reset).
- Pre-rebuild database snapshot: `snap-broad-cloud-zaw50rjd`.
- New isolated Neon project: `orange-flower-99606272` (`ppw-rebuild-2026`).
- No production deployment or migration until parity, deterministic simulation, concurrency and recovery gates pass.

## Rebuild contract
1. Multiplayer-first, server-authoritative World; real-time access offers choices, never simulation advantage.
2. Preserve all agreed mechanics, wrestler identities, promotions, roster, contracts, segments, calendar, World Lock, outcomes, relationships, backstage, UI decisions and roadmap.
3. Do not copy the old monolithic World JSON persistence as the primary architecture. Design relational authoritative state, bounded transactions, efficient player-scoped reads, versioned projections and immutable historical ledgers.
4. Player scripts match and segment outcomes. Simulation determines consequences, not whether a scripted outcome happens.
5. PPW year is 52 weeks; career time is separate; a real day is one PPW week; a single weekly deadline and one asynchronous World Lock are canonical.
6. Each feature must identify dependencies in and out, simulation versus presentation, and the smallest complete first version.
7. Preserve recovery and replay paths. No deletion of original resources without explicit approval.
8. Target Neon transfer below 5 GB/month, preferably 2.5 GB/month for two players; validate with measured network usage and workload tests.

## First implementation gate
Document and inventory old domain types and invariants, then build the new schema, deterministic fixtures and tests for World creation, player/promotion control, contracts, booking, and lock/resolution. Bring over gameplay in verified slices, not a blind source copy.

The old repository remains an archival reference, not a deployment dependency.

## One World Lock (approved 15 October 2026)
- One deadline per 24-hour PPW week, seven days a week; the authoritative timestamp is a UTC-compatible PostgreSQL timestamptz, not device time.
- Talent/venue arrangements, negotiated commitments and show cards close together at that one deadline. Show conflicts need deterministic, fair server arbitration, never an online-first advantage.
- Booking mutations must atomically require BOTH phase OPEN and next_lock_at > now(). A late scheduler must not extend the player deadline.
- OPEN → LOCKED → RESOLVING are internal processing phases of ONE lock, not three player deadlines.
- World reopening, result publication and next-lock scheduling are only permitted after all shows are committed. Scheduler and conflict rules are not yet complete and must not be deployed prematurely.

## World advancement guard
The server-only `advanceResolvedWorldWeek` operation requires all active promotions' submitted cards to have resolution receipts AND an explicit week certification from the future conflict/AI/staff resolver. This ensures the rebuild cannot silently skip another promotion, publish unresolved conflicts or award extra booking time when jobs run late. Certification production, fair conflict arbitration, staff fallbacks and automated scheduling are still unimplemented; the new operation is not connected to a production scheduler.

## Current collision-inspection slice
`inspectWeekConflicts` is a server-only, transaction-bound inspection of current-week submitted shows. It checks missing shows, show day/venue details and exact same-day wrestler/venue collisions, while permitting non-exclusive talent to work different days. It returns provisional blockers, not permission to finalize the World. Full conflict resolution, real venue catalog checks and service-capacity validation are still pending.

## World resource eligibility slice
Current-week inspection also verifies each scheduled venue exists in the World registry, each wrestler is active, and the attached promotion-specific contract covers the week and has remaining dates (including exclusive rights). A wrestler can be booked on multiple **different** PPW days subject to their configured weekly service capacity; no contested booking is automatically awarded based on submission order. Historical workload rules and full financial/creative permissions are not yet integrated.

## New pre-resolution clearance
`clearWorldWeekResources` is a trusted-only atomic World command. It refuses to clear a week with any missing show, venue/talent collision, invalid contract or weekly capacity conflict; contested bookings never win simply because their show's date charging ran first. A durable week clearance must exist before `consumeShowAppearances` can charge dates or before advancement can complete. Full arbitration, staff-run show fallback, immutable post-lock persistence and certification of remaining simulation consequences are not yet complete.

## Deterministic provisional resource arbitration
A pure server-side planner ranks competing venue-day and wrestler-day/weekly-capacity bookings from World seed, PPW week and promotion identity. It does not reward early submissions, and does not silently change scripted finishes. `previewWorldWeekArbitration` reuses bounded World Lock inspection reads. The resulting outcomes remain **proposals only**, not definitive allocation or permission to charge dates; durable decision receipts, staff/AI alternatives and actual conflict remediation remain to be implemented.

## Recorded provisional arbitration (not enforced allocation)
`recordWorldWeekArbitration` persists a small World-week proposal before resource clearance, using revision/idempotency protections and a fingerprint of all inspected evidence. `readRecordedWeekArbitration` returns CURRENT/STALE/NONE and never changes shows. Only server resolution may call these functions. Resolution alternatives, staff/AI decisions and binding resources remain future work.

## Staff/AI booking alternatives (preview only)
The trusted `previewWorldWeekRemediations` operation rechecks the persisted arbitration result and offers an available venue on the same show day, or a free PPW day for the unchanged show. A weekly wrestler capacity problem instead requires an explicit creative booking decision. No alternative is automatically executed; human authorship and scripted outcomes are preserved.

## AI-only authoritative booking alternative (not deployed)
The server-only `applyAiWeekRemediation` now commits one revalidated venue or show-day alternative for an explicitly AI-managed promotion, never a human-controlled or dormant promotion. It preserves every saved card slot and scripted finish, rejects changed proposals or commenced resolution, and records a durable decision ledger. Remaining disputes can be re-planned after each atomic update. No staff delegation or human post-lock approvals exist yet.

## Staff continuity / absence groundwork
A player-controlled promotion can explicitly opt into staff handling unfinished mandatory shows before the World Lock. The one-time lock-stage `recordWeekContinuity` identifies submitted shows, prepared-but-unsubmitted drafts, delegated unfinished work, unfinished work needing player attention and unassigned promotions. It saves only a small status per active promotion and changes no cards. Full validation/auto-submission for complete drafts, staff-authored fallbacks and actual absence consequences are **not** enabled yet.

## Confirmed prepared-show lock handoff
Players can explicitly confirm a valid draft as ready for World Lock before the deadline. The server remembers a fingerprint of the original authored card and venue/day. After Lock and the continuity snapshot, `finalizePreparedWorldShows` auto-submits only unchanged owner-confirmed drafts, or flags edited/invalid drafts for review without touching scripted finishes. This is structural validation; full typed wrestling outcome schemas, venue economics, conflicts and simulation still remain gates before the show can actually run.

## Delegated staff schedule salvage (first executable fallback)
After the prepared-card lock handoff, the trusted World resolver may submit an **incomplete-schedule** human draft with an existing authored match card, but only where its same controlling player opted in before Lock. Staff fills only missing day/venue fields using server-seeded conflict-free choices, retaining all match and segment outcomes. The post-change World check and ledger are atomic. Missing or truly unfinished cards are not invented or silently completed; a later creative staff fallback system remains outstanding.

## Emergency fallback singles card (backend, nonproduction)
`generateWeekStaffFallbackCards` now handles a genuinely **missing** booking (not an abandoned player draft) for an explicitly opted-in human promotion after World Lock and the prepared handoff. It deterministically books ONE emergency singles match using two contracted, active, same-division wrestlers with sufficient unused appearances and a venue/day that does not collide with submitted shows. Every generated card is visibly marked STAFF_FALLBACK; the staff selects and records the finish under its delegated booking authority. Inadequate roster or venue means an explicit unfilled report, not an invented booking. No wrestler dates are charged, and future simulation must enforce limited consequences on emergency cards before deployment.

## Legacy wrestling simulation migration — first pure kernel
The rebuilt architecture now carries **unchanged** original PPW deterministic RNG, match-style calculations (all six dimensions, physical and creative load, execution and readiness), and match-finish/cheater rules. Only their type imports point to a minimal type seam. `adaptBookedSinglesMatch` translates a new relational card-slot payload into these tested pure legacy calculations, requiring a scripted winner and existing wrestler skill input. It neither imports the original WorldState nor saves simulation results or consumes dates. The first adapter is singles-only and read-only; moving full match execution, show flow, programmes and consequences remains follow-up work. Source: archived `Project-Professional-Wrestling` branch `archive/pre-rebuild-main-20261015`.

## Original roster skills → booked singles evaluation
`db/migrations/0015_wrestler_simulation_attributes.sql` adds the original five wrestler skill scores plus fatigue and wear. The trusted `previewLegacyShowMatchStyles` adapter retrieves only the current submitted/cleared show slots and the matching World-scoped wrestler rows in indexed batches, then feeds exact original PPW match-style algorithms. Unknown roster data, inactive or mixed-division wrestlers and unsupported match types fail rather than quietly using fake ratings. No actual show results, contract charges or database-wide simulation snapshots are produced yet.

## Original pre-injury match rating and crowd calculations
The scoring slice now uses the exact legacy match execution, critic stars and opening crowd equations with the original seeded RNG draw order, including dimensional or intent-only branches and finish modifiers. This is a PRE_INJURY_PRE_INTERFERENCE_PRE_SHOW_FLOW read-only score; it is **not a completed match** and cannot substitute for later injuries, real finishes, load, programmes and full show resolution. New relational audience attributes, event importance and chemistry must be wired before database score previews can run.

## Relational pre-injury match scoring (migration 0016)
The new bounded server-only `previewArchivedShowMatchScores` reads a submitted current-week show, the wrestler's original audience/skill attributes and current World-owned singles chemistry in four targeted indexed queries. Unknown stats or event importance fail closed, whereas an absent first-time chemistry pair uses the **original deterministic seed** and first-encounter familiarity. Results are previews, not completed matches: no contract debit, injuries, momentum, booking changes, show-flow consequences or ledger writes.

## Referee injury stoppages (preview)
The archive's per-wrestler injury probability, 4 injury-severity bands, weeks-out draws, and winner-injury stoppage rule now run after the EXACT three scoring RNG draws. If the scripted winner sustains a MAJOR or SEVERE injury, the referee stops the match, opponent wins, finish becomes INJURY_STOPPAGE, and the crowd response is reduced by 4. Other injuries keep the booked winner. This is **legitimate medical necessity**, not arbitrary simulation overriding a scripted winner. Ruleset injury-rate multiplier is nullable pending canonical import; when missing, the server returns no injury projection rather than guessing. The result is still preview-only: permanent injury records, full interference and show results await a later atomic resolver.

## Original wrestler interference, after injury stoppages
A pure, read-only preview now evaluates original scripted match run-ins: SUCCESS, THWARTED, or ABORTED if the interferer is unavailable/unbooked or a serious injury has stopped the match. It preserves the declared winner except for the previously ported legitimate injury stoppage, and faithfully carries the legacy crowd and protected-finish modifiers. Interferer identity and presentation are fetched in the existing bounded person query, not a per-interferer lookup. Official effects remain subject to the later authoritative resolver.

## Original post-match consequences (pure preview)
Ported the original match execution's fatigue/wear loads, injury-related recovery floors, momentum finish deltas, recognition media exposure and popularity changes to `previewArchivedMatchConsequences`. The read-only scoring endpoint now returns a consequences preview when BOTH canonical injury-rate rules and promotion media reach are populated; missing inputs remain null, not fabricated. Replaced integer progression storage with PostgreSQL float8, preserving legacy fractional values. The module simulates ONE singles match's immediate aftermath but does NOT write injury records or wrestler progression, and does not yet account for a wrestler appearing on multiple cards in a week. A later atomic World resolver must handle weekly ordering, shared wrestler updates, and final show effects.

## Archived match pacing restored (nonfinal)
The original show-flow pacing kernel is preserved in `src/simulation/legacy/show-pacing.ts`, including intent/style intensity, consecutive hot matches, breather effects, repeated style penalties, closer emphasis and late-card weighting. The existing bounded match-score preview exposes `showPacingPreview` only when injury and interference decisions are known. Segment crowd, alignment, programme heat/repetition and dirty-finish history still require their own authoritative projections and therefore the score is labelled `PACING_ONLY_NOT_FINAL`, never an official show result. No additional SQL requests or World mutations.

## Archived alignment context — read-only show preview
Migration 0019 stores canonical default alignment, promotion-specific presentation and small bounded alignment-change history, with an explicit World-level imported-history flag. When medical/run-in results are known AND history is confirmed AND each wrestler's alignment is populated, the scoring preview now returns `showAlignmentPreview`: original face/heel clarity, tweener tension, same-alignment, and eight-week offscreen-switch/turn confusion combined with original card pacing. Programme heat, dirty-finish history and segment crowd remain pending; this is not an official completed show rating. Two indexed reads only for valid, aligned shows, none for incomplete rulesets or missing baseline.

## Portable wrestler identity
A wrestler has ONE core alignment and one portable gimmick identity in their World-owned person record, carrying across all promotions. Promotion-specific alignment divergences are **exceptional, time-limited (max 26 PPW weeks), explained, and wrestler-approved**. An unapproved, pending or outside-window exception is ignored in match scoring, so a wrestler cannot routinely be a heel in one promotion and a face in another. Historical gimmick import, portable persona history, personality-based resistance and wrestler-response approval commands are upcoming, not implemented by this metadata. Until migrated, gimmick and core alignment may be NULL: do not invent them.

## Archived programme heat — bounded World read model
Migration 0021 adds promotion-owned programme records and explicit match activity links, with a `programme_history_loaded` gate to distinguish an imported empty history from missing historical data. The read-only match preview returns `showProgrammePreview` only when medical/interference and pacing are available and programme history is certified. The original heat, cooldown and repetition equations run without touching final results. At most two extra indexed reads for linked programmes (one when none linked). Match context still needs dirty-finish history and recorded segment crowds before an official show score can be calculated.

## Completed dirty-finish history
Migration 0022 stores compact, promotion-scoped, World-authoritative completed cheating finishes. An explicit import-completeness gate prevents a missing historical ledger being treated as no repeats. A read-only `showFinishPreview` uses actual post-injury/post-interference outcomes, wrestler-owned alignment with approved presentation exceptions, and at most eight earlier PPW weeks. Repeated dirty finishes erode heel cheating's bonus but do not double-penalize programme repetition. These projections are NOT committed match or show results.
