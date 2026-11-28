---
name: ppw-release
description: Prepare an authorised PPW release, check migration safety, deployment or rollback.
---

# ppw-release
Read CURRENT.md and relevant release gates in docs/PHASE17-PLAYTEST-RELEASE-GATE.md (historical phase specifics are not current requirements). Use ppw release-check as local preflight only. Verify exact accepted SHA/tree, green CI, intended Vercel project, migration rehearsal if needed, backup/rollback and idle World. Obtain explicit owner approval before merge, production migration or deployment. Never activate World Lock cron or advance live World without separate authority.
