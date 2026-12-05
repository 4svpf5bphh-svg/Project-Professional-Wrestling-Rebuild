# PPW development toolkit
Run from a repository checkout with Node 24:
```sh
node scripts/ppw.mjs help
node scripts/ppw.mjs status
node scripts/ppw.mjs setup
node scripts/ppw.mjs verify quick
node scripts/ppw.mjs verify browser tests/browser/iphone-host.spec.ts
node scripts/ppw.mjs verify unit
node scripts/ppw.mjs verify postgres
node scripts/ppw.mjs verify year
node scripts/ppw.mjs playtest milestone8-multiplayer.spec.ts
node scripts/ppw.mjs playtest milestone9-business.spec.ts
node scripts/ppw.mjs playtest milestone14-industry.spec.ts
PPW_BALANCE_SEED=8213 PPW_BALANCE_COMPANIES=2 PPW_BALANCE_WEEKS=156 node scripts/ppw.mjs verify three-years
node scripts/ppw.mjs benchmark world . 8 one
node scripts/ppw.mjs benchmark browser . one
node scripts/ppw.mjs compare <baseline-sha>
node scripts/ppw.mjs checkpoint
node scripts/ppw.mjs review <baseline-sha>
node scripts/ppw.mjs release-check <baseline-sha>
```

Setup installs existing dependencies only if absent, checks Node, and lists missing browser/database prerequisites; use existing onboarding helpers for services. Browser install is explicit: `node scripts/ppw.mjs setup browser`. It does not create, migrate or reset databases. Use the existing CI migration sequence in .github/workflows/verify.yml to prepare fresh local PostgreSQL; do not replace its repeatability checks with a guessed migration runner.

Set PPW_NEON_TEST_URL for postgres/year to a disposable loopback database named ppw_test or ppw_test_<suffix>. For signed playtests and benchmarks set PPW_M8_DATABASE_URL to a fresh, migrated loopback ppw_m8 or ppw_m8_<suffix> database; see the M8 evidence README for flags and matched fixtures. The wrapper rejects non-loopback hosts, connection overrides and unexpected database names. Existing raw scripts may have different safeguards; never use production credentials. Use independent fresh fixtures for repeated benchmarks. The three-year reporter accepts `PPW_BALANCE_SEED`, `PPW_BALANCE_WEEKS` (13, 52 or 156 for a named seed), `PPW_BALANCE_COMPANIES` (2 or 8 in the stock fixture) and `PPW_BALANCE_GENESIS` for a matching isolated original export. No database access is required for quick/unit/browser checks. Unit tests deliberately omit database-dependent cases; postgres verification is a separate gate.

Run each signed browser scenario in a separate toolkit invocation. The app caches its World configuration for the lifetime of the host process. Set `PPW_M8_CHROMIUM` when the workspace uses a system Chromium installation. `PPW_M8_EVIDENCE` enables local screenshots and `PPW_M8_APP_ROOT` selects the built checkout for a matched baseline run. Keep signed recordings and authentication data in workspace scratch until reviewed.

The wrapper captures verbose child output in a private temporary directory, prints exit codes and a short diagnostic summary, and propagates failures. Inspect the relevant local log only; never publish raw logs or authentication state. For long commands use hosted CI when equivalent. Review/release-check are read-only local preflight tools, not proof of hosted acceptance. Check exact-head CI, independent review, migration rehearsal where relevant, live idle state, backup/rollback and explicit owner authorisation separately. Checkpoint lists changes and suggested explicit git steps; it never stages, commits or pushes automatically. Commit selected files only and push the authorised development branch, not main.

Skills are short routers, not duplicates of long contracts. Load only relevant skills. For handover update CURRENT.md and include exact SHA/PR and next action. Compare allowance or token metrics only if supplied by the platform; track proxy measures (commands, repeated setup, log volume, brief length) without claiming a percentage of actual token savings.

## M12–17 cross-workspace continuity
Follow MASTERPLAN.md, DECISIONS.md, DEVELOPMENT-LOG.md and the active milestone brief. One writer on the active branch; fetch/inspect remote before starting. Update CURRENT and append concise factual checkpoint entries with work and push coherent slices throughout, not only at session end. Use remote HEAD and git log to resolve checkpoint SHA; no self-referential commit hash. See CODEX-START.md. If abruptly interrupted, only remote pushed work is guaranteed available to another account. Never store private audit, raw signed logs, player data or secrets in public repository. Antigravity review deferred until completion of all six milestones; owner/ChatGPT acceptance and standard technical gates at each milestone.


## Promoter's Cut continuity (historical)
The successor queue is PROMOTERS-CUT.md and CURRENT.md, with phase-specific checklists. CODEX-START.md now contains the mandatory one-writer, fetch/fast-forward, tested checkpoint and handoff procedure for both workspaces. Historical M12–17 workflow remains valid for tooling and gates; its old queue and independent-review timing are superseded by the new phase sequence. Use exact candidate CI and preserve previous verified evidence, record unresolved steps. No production authority implied.
## Living World continuity (active)
Use LIVING-WORLD.md and its active assignment checklist instead of previous queue. CODEX-START.md is mandatory across Personal/Business; branch living-world/development, single writer, push code + CURRENT + checklist + log + calibration evidence at each coherent tested checkpoint. A1 reusable baseline, A2 feature implementation then one coordinated calibration, A3 final integration. No repeated historical long-run matrix per feature. Keep required tests and existing disposable/provider guards. Run new signed specs in separate invocations; add wrapper allowlist only with safety tests if needed. No automatic advancement when both managers ready, no production authority.

## December realism refinement continuity (active, supersedes older queues)
Use REALISM-REFINEMENT.md and CODEX-START.md. Same branch living-world/iphone-refinement, PR #167; exact D1 recovery 20c44751e10fab66b18e01494d4717ba05aebd81. Single writer, fetch/fast-forward, push coherent tested code plus CURRENT/checklist/log/evidence before long checks or account changes. R1–R3 one cumulative owner-authorised assignment, one coordinated calibration after gameplay work, focused tests in each slice, required exact final integrated and Genesis. No repeated long-run matrix, no production authority. Existing Annual Awards preserved; no Whiteboard or parallel awards system.

## Q1–Q3 calibration continuity (released)
December released 0808ee50f31f47382edbce3dc946ceb492551de1. New branch calibration/ratings-injury-refinement; follow RATINGS-INJURY-REFINEMENT.md and CODEX-START.md. One writer, no repeat of R or prior work. Small complete rating and medical tuning, one paired season after both changes, targeted rare-tail samples, mandatory exact final CI/Genesis. Push code plus handover at each coherent tested checkpoint. No production or new expenditure authority.


## Broadcast Experience Volume 1 continuity

Follow [CODEX-START](CODEX-START.md) and the [B1–B3 checklist](BROADCAST-EXPERIENCE-VOLUME-1.md) on `presentation/broadcast-experience-volume-1`. Keep one writer across accounts. Push coherent changes and handover together, resolve the remote HEAD after each push and retain the exact tested candidate for the draft PR. Use the accepted calibration evidence and the existing integrated gates once on the complete candidate.
