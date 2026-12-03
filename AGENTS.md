# PPW development
Preserve the released game, original wrestling mechanics and creative authority, multiplayer fairness and measured Neon economy. Reuse existing working code. Deliver complete playable features, not isolated scaffolding.

Start with `node scripts/ppw.mjs status` and `docs/development/CURRENT.md`. Read docs/development/CODEX-START.md, PROMOTERS-CUT.md, DECISIONS.md, latest DEVELOPMENT-LOG entries and the active phase brief before coding. MASTERPLAN.md preserves the M12–17 baseline and gates. Current-cycle rules supersede conflicting historical roadmap entries only as explicitly recorded in DECISIONS.md. The README and older phase reports are historical, not the current backlog. Check the actual branch/head and latest PR before trusting a handover. Read only relevant files and skills in .agents/skills.

- Use `node scripts/ppw.mjs help` for existing verification commands. Prefer targeted tests first and the existing hosted verification once per integrated candidate. Store verbose output outside the model context; inspect failures and concise summaries.
- Default to a single agent. Split work only when independent changes justify the added context. Continue through routine failures; preserve scoped, tested checkpoints on the development branch.
- For UI changes, apply the premium consistency standard in docs/development/PREMIUM-UI.md and the presentation skill. Review actual mobile screens, not just CSS or concept art.
- Never reduce test coverage or increase query budgets simply to get a pass. No new routine paid AI calls without explicit owner approval.
- No production deployment, merge to main, production Neon mutations, live advancement or World Lock cron activation without explicit owner authorisation. The toolkit is not a production release tool.
- End with exact SHA, test results, evidence, remaining defects and decisions needing review; update the milestone handover before switching sessions.

- Maintain CURRENT.md and DEVELOPMENT-LOG.md with each coherent pushed checkpoint. Follow CODEX-START.md for cross-account recovery. Follow the single-writer cross-workspace handoff protocol; do not commission independent reassessments or begin another phase without owner direction.

- Owner-approved artwork workflow in PREMIUM-UI.md: ChatGPT creates and owner approves all new artwork; Codex integrates only approved assets. Do not generate or substitute art. Gameplay progress must not wait for pending images.
