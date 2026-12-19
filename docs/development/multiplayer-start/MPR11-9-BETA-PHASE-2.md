# MPR11.9 · Beta readiness phase 2 (polish)

Owner-approved on 19 December 2026: "We will be doing the polish, fixes, improvements before world reset and going into beta with 2 players. Phase 2 can begin now." Claude is the implementation writer by default. Branch `claude/project-thread-69ve8n` from released MPR11.8 `c47a9903f9903a6771ab9f2fa24386eb038817f3` (production `dpl_BRQZf39s3pQjMDD3d7K7e5uahx5a`).

Source: Assignment 001 playtest bugs 9 and 11–16 and plan phase 2. Phase 3 (improvements) follows; the fresh beta World reset comes after phases 2 and 3.

## Standing rules

Same as [MPR11.8](MPR11-8-BETA-PHASE-1.md): no main merge, deploy, production Neon change, live World advance/reset or cron without owner authorisation; additive migrations only; no paid infrastructure; no content or artwork removed; finances and Control Room unchanged.

## Checklist

| # | Item | Cause | Status |
| --- | --- | --- | --- |
| 2.1 | KP Wallet lists staff by name | Wallet only read staff IDs, so it showed "STAFF CREATIVE 004" | Done: the existing wallet staff query also resolves alumni names and the World-seed catalogue name (`worldStaff`); picker shows alias (real name). Postgres: kayfabe-points |
| 2.2 | No-TV promotion's planner stops saying TV | Regular shows were labelled TV whether or not a broadcast deal covered the week | Done: Planner tiles say LIVE EVENT and week cards "Live event week" outside a broadcast agreement; Calendar year grid says LIVE. UI only |
| 2.3 | 320px header layout | Production-head Back button shrank to "Bac k"; shell season line used nowrap + ellipsis | Done: Back button `flex:none; nowrap`, title takes the remaining width and wraps by word; shell season line wraps instead of truncating. CSS only |
| 2.4 | Supershow slot form | Two unlabelled search boxes per wrestler slot (own and partner roster) | Done: one search per slot with an "Our roster / Their roster" switch and a named placeholder. Browser: genesis-partnership spec |
| 2.5 | Box office forecast on AI drafts | Unsaved AI suggestion lacked `presentation`, so the forecast had incomplete drawing data | Done: Head Booker preview returns `presentation`; editor merges suggestion talent into loaded roster details. Browser: mpr84-head spec |
| 2.6 | Programme suggestion works in one tap | "Continue a programme" angle started uncast and was refused until "Side A initiates" was pressed | Done: rivalry suggestions arrive cast with Side A initiating (player can switch). Cancelling an untouched suggestion still closes without a discard prompt. Browser: mpr81-visual |
| 2.7 | Renamed promotion renames its shows | Rename updated titles only | Done: on rename, series whose name is a stock name generated for the old brand follow it (full name, brand stem or initials, e.g. Northstar Showcase → Northern Rising Showcase, RCW Uprising → NRW Uprising). Player-chosen names and series IDs untouched; rename status lists renamed shows. Unit: rebrand-show-names; Postgres: owner-identities |

## Progress log

- 19 Dec: brief written; all seven items implemented on the branch.
- 19 Dec verification: `npm run typecheck` pass; `npm test` 1,613 pass / 0 fail / 334 DB-gated skips; `npm run test:postgres` 340/340 on disposable PG16 with 259 migrations, plus owner-identities and kayfabe-points Postgres tests with new assertions; `web:build` pass. Browser (Chromium, local): arena-pulse-shell 320/390/430, kayfabe-points, annual-premium-year-planner, calendar-unified-week, signed mpr84-head (new AI-draft box office assertion) and mpr81-visual pass. First 2.6 version made Cancel prompt a discard dialog and broke mpr81-visual's reorder step; fixed by treating an untouched suggested cast as not player work. genesis-partnership (new supershow roster-switch check) needs the original-main Genesis export and runs in the hosted Genesis workflow. 320px production header checked by screenshot.
