# PPW development
Preserve the released game, original wrestling mechanics and creative authority, multiplayer fairness and measured Neon economy. Reuse existing working code. Deliver complete playable features, not isolated scaffolding.

Active roadmap: docs/development/ROAD-TO-MULTIPLAYER.md; MPR5C active checklist docs/development/MPR5C-RIGHT-HAND.md (Issue #184). Start with CODEX-START.md and CURRENT.md; read latest DEVELOPMENT-LOG. Read relevant skills only.

- Use `node scripts/ppw.mjs help` for existing verification commands. Prefer targeted tests first and the existing hosted verification once per integrated candidate. Store verbose output outside the model context; inspect failures and concise summaries.
- Default to a single agent. Split work only when independent changes justify the added context. Continue through routine failures; preserve scoped, tested checkpoints on the development branch.
- For UI changes, apply the premium consistency standard in docs/development/PREMIUM-UI.md and the presentation skill. Review actual mobile screens, not just CSS or concept art.
- Never reduce test coverage or increase query budgets simply to get a pass. No new routine paid AI calls without explicit owner approval.
- No production deployment, merge to main, production Neon mutations, live advancement or World Lock cron activation without explicit owner authorisation. The toolkit is not a production release tool.
- End with exact SHA, test results, evidence, remaining defects and decisions needing review; update the milestone handover before switching sessions.

- Maintain CURRENT.md, active assignment checklist, DEVELOPMENT-LOG.md and relevant CALIBRATION.md evidence in every coherent pushed checkpoint (not merely at end of session). Verify remote HEAD after each push; never keep essential progress only in chat. Follow CODEX-START.md for cross-account recovery. Follow the single-writer cross-workspace handoff protocol; do not commission independent reassessments or begin another phase without owner direction.

- Owner-approved artwork workflow in PREMIUM-UI.md: ChatGPT creates and owner approves all new artwork; Codex integrates only approved assets. Do not generate or substitute art. Gameplay progress must not wait for pending images.

- Both managers ready must not trigger World advancement. Manual Control Room advance is operator/testing only; preserve scheduled World Lock architecture with cron disabled until separately authorised. Introduce LW2 features before coordinated LW3 calibration; use one reusable baseline and targeted checks, no repeated full balance matrices or independent reviews per slice. Assignment A2 spans both phases; do not stop at the LW2/LW3 boundary.

- MPR1–5B released; MPR5B at 47bf372fa25fec20e6fed46d2357f3e6b6fba6c9. Active assignment MPR5C B/C + login on multiplayer-readiness/mpr5c-assignment-2. Read docs/development/mpr5c/ASSIGNMENT-2.md. MPR6 requires separate owner direction.

- Optional exploration efficiency: prefer narrowly scoped native searches. If an approved RTK installation is already available in a credential-free environment, use explicit commands only for verbose read-only exploration; see docs/development/RTK-TRIAL.md. Never install automatically, enable rewriting/hooks/proxies, or substitute RTK for exact evidence or PPW verification. Continue natively if unavailable.

- MPR5C Phase A released. Active B/C + login branch is multiplayer-readiness/mpr5c-assignment-2; use approved ZIP and mpr5c/ASSIGNMENT-2.md. No parallel writer, new model research or MPR6.
