# PPW development
Preserve the released game, original wrestling mechanics and creative authority, multiplayer fairness and measured Neon economy. Reuse existing working code. Deliver complete playable features, not isolated scaffolding.

Active roadmap: docs/development/REALISM-REFINEMENT.md (R1–R3, owner-authorised 2026-12-05). Start by fetching origin and locating the documented active branch/PR, then `node scripts/ppw.mjs status` and docs/development/CURRENT.md. Read CODEX-START.md, REALISM-REFINEMENT.md, relevant DECISIONS.md and latest DEVELOPMENT-LOG entries before coding. LIVING-WORLD.md and IPHONE-REFINEMENT.md preserve accepted baseline requirements, not active queues. MASTERPLAN.md and PROMOTERS-CUT.md preserve accepted mechanics, not active queues; Living World test policy supersedes repeated historical long-run gates. Read only relevant files and skills in .agents/skills.

- Use `node scripts/ppw.mjs help` for existing verification commands. Prefer targeted tests first and the existing hosted verification once per integrated candidate. Store verbose output outside the model context; inspect failures and concise summaries.
- Default to a single agent. Split work only when independent changes justify the added context. Continue through routine failures; preserve scoped, tested checkpoints on the development branch.
- For UI changes, apply the premium consistency standard in docs/development/PREMIUM-UI.md and the presentation skill. Review actual mobile screens, not just CSS or concept art.
- Never reduce test coverage or increase query budgets simply to get a pass. No new routine paid AI calls without explicit owner approval.
- No production deployment, merge to main, production Neon mutations, live advancement or World Lock cron activation without explicit owner authorisation. The toolkit is not a production release tool.
- End with exact SHA, test results, evidence, remaining defects and decisions needing review; update the milestone handover before switching sessions.

- Maintain CURRENT.md, active assignment checklist, DEVELOPMENT-LOG.md and relevant CALIBRATION.md evidence in every coherent pushed checkpoint (not merely at end of session). Verify remote HEAD after each push; never keep essential progress only in chat. Follow CODEX-START.md for cross-account recovery. Follow the single-writer cross-workspace handoff protocol; do not commission independent reassessments or begin another phase without owner direction.

- Owner-approved artwork workflow in PREMIUM-UI.md: ChatGPT creates and owner approves all new artwork; Codex integrates only approved assets. Do not generate or substitute art. Gameplay progress must not wait for pending images.

- Both managers ready must not trigger World advancement. Manual Control Room advance is operator/testing only; preserve scheduled World Lock architecture with cron disabled until separately authorised. Introduce LW2 features before coordinated LW3 calibration; use one reusable baseline and targeted checks, no repeated full balance matrices or independent reviews per slice. Assignment A2 spans both phases; do not stop at the LW2/LW3 boundary.

- December refinement: finish R1 realism, R2 mobile polish and R3 integrated acceptance cumulatively, use exact green D1 recovery point; no six-month Whiteboard or new annual awards/Year in Review. Existing annual honours remain. No unnecessary desktop/CSS rewrite. One combined balance calibration after gameplay changes, focused tests per slice; keep mandatory gates. Follow the updated CODEX-START checkpoint protocol before account/usage handoff.
