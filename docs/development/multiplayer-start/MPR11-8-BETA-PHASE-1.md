# MPR11.8 · Beta readiness phase 1

Owner-approved on 19 December 2026. Claude is the implementation writer by default; the owner names any hand-over to Codex or Antigravity. Branch `claude/project-thread-69ve8n` from released MPR11.7 `3b439f58287c76f5becda90784d9ff51202f7b73`.

Source: the independent two-player playtest (Assignment 001, ten weeks plus the Week 8 joint supershow on a disposable World) and the approved improvement plan. Both are owner artifacts outside the repository; this file is the authoritative in-repo brief.

## Standing rules

- No merge to main, deployment, production Neon mutation, live World advance or reset, or World Lock cron without explicit owner authorisation.
- Migrations additive only. No new paid infrastructure or routine paid AI calls. No content or artwork removed.
- Finances stay exactly as they are (no cash, wage, cost or commercial term changes).
- Control Room is admin-only and temporary. Leave it unchanged.
- Existing features not to be rebuilt: end-of-year awards, booker tactical audibles, human talent loans, tag teams/trios/stables, development talent.

## Checklist

| # | Item | Owner rule or cause | Status |
| --- | --- | --- | --- |
| 1.1 | Agreed shared supershow visible on Home, Planner and Calendar before its week | Planner read only the current week's supershow; Home and Calendar never read it | Done: one shared SQL helper (`upcomingSharedSupershowSql`) feeds Planner next-event panel and week card, Home hero countdown, Calendar week focus. No extra queries; mobile SQL budget unchanged |
| 1.2 | KP rewards accrue until the player claims; one claim collects every waiting show | Owner rule 19 Dec: players claim, forgotten rewards accrue. Claim used to read only the latest news week | Done: claim collects all uncredited certified shows since the beta KP reset; limit is one claim per UTC day. Migration `0259_kp_accrued_claims.sql` drops the one-grant-per-day unique key (needs owner authorisation at deploy; without it claims still work, one show per day) |
| 1.3 | Founding guests may work any match and any angle during their temporary term; supershow confirm shows its reason | Owner rule 19 Dec. Editor refused title matches, video packages, after-bell attacks, turns, run-ins and tournament bouts | Done: founding guests exempt from the content checks in `show-card-editor.ts` (date and term limits kept; talent-loan guests unchanged). Supershow confirm maps to `SHARED_APPROVAL` / `SHARED_CONSENT` messages and scrolls the reason into view. Tests: favour-championship Postgres (beatdown now accepted; fails on old code), card-error-feedback |
| 1.4 | Right Hand booking brief shows live risks instead of "No specific concerns" | Playtest: Omega "Likely to refuse" while the brief said no concerns. Brief only used staff notes | Done: slot brief adds Right Hand items for readiness (concerns / likely to refuse, with reasons) and high fatigue or wear; the "no concerns" line only shows when none apply. Home-brief live items (offers, expiries, rewards) are already surfaced by Home attention, KP and the Contract Desk panel; a richer Home brief stays in phase 3.5. Browser: phase25-guided-booking-crew spec |
| 1.5 | Calendar explains the Year 1 PPV position and links to the annual supershow | Current-year dates are protected by design; recommended-dates button disabled without explanation | Done: protected-year explainer names the first own PPV next year and the annual supershow (or how to propose one); "Use recommended dates" hidden while the year is protected. Rule unchanged. Browser: annual-premium-year-planner spec |
| 1.6 | Home "results ready" opens the results reveal | Line sat inside the Ratings War tile | Done: separate "Reveal your show results" button opens the latest certified show; tile copy now "Ratings appear after your results reveal". Browser: promotion-competition spec |
| 1.7 | "The World has advanced" notice at the top of the Home hero card after an update | Owner rule 19 Dec; no timed refresh | Done: device-local `ppw.home.lastSeenWeek.<worldId>`; Home hero shows "The World has advanced to Year Y · Week W" once after an advance (in-session refresh too). No polling. Browser: playtest-shell-journey spec |
| 1.8 | Contract Desk counts contracts expiring within eight weeks | Desk showed 0 needing attention while the founding roster expired at W13–14 | Done: Contract Desk early-warning panel for renewable contracts ending in 5–8 weeks, linked to the Expiring filter (which now includes them). UI-only, no SQL change. Browser: contract-renewal-context spec at 320px |

Phase 2 polish (seven items) follows after phase 1 is verified. Phases 3–4 need further owner direction.

## Owner checks and deploy notes

- Migration `0259_kp_accrued_claims.sql` must be applied to production Neon, with owner authorisation, before or with the deploy. Without it, claims still work but collect only one waiting show per UTC day.
- Physical iPhone pass (installed PWA) on Home hero (supershow countdown, World advanced notice, reveal button), Wallet claim, Calendar protected year, Contract Desk early-warning panel and the booking brief.
- World Lock cron stays disabled. The "World has advanced" notice works with manual advances too.

## Verification

Per item: targeted unit tests, disposable PostgreSQL 16 tests where the database is touched, and a browser check at 390px. Full `npm run typecheck` and `npm test` before the pull request. Hosted workflows run on the pull request head. Physical iPhone and live AI providers cannot be tested from the cloud container and are listed as owner checks.

## Progress log

- 19 Dec 11:15 UTC: owner authorised release. Neon backup branch `ppw-pre-mpr11-8-release-2026-12-19` (`br-proud-truth-zalyvpkr`) created; migration 0259 applied to production and verified (old unique key gone, `ppw_kp_week_grants_player_day` present, 3 existing grants untouched); PR #209 merged as `c47a9903`; Vercel production `dpl_BRQZf39s3pQjMDD3d7K7e5uahx5a` READY; smoke: index 200, `/api/card` 401 JSON as expected, no runtime errors. Rollback: Vercel `dpl_BJqhSj3ogEtA5U7XTc6FzuqoDaRh`. No World advance, reset or cron change.
- 19 Dec: branch created, brief written.
- 19 Dec: hosted CI applies migrations by explicit list; extended its `025[1-8]` glob to `025[1-9]` so 0259 is applied (and rehearsed twice). Only remaining hosted failure was `kayfabe-backlog-postgres` without 0259.
- 19 Dec: all eight items done. Verification on the branch: `npm run typecheck` pass; `npm test` 1,611 pass / 0 fail / 334 DB-gated skips; `npm run test:postgres` on a fresh disposable PG16 with all 259 migrations 340/340 pass; Playwright Chromium (390px default, 320px specs) 518 pass, 75 skipped, 8 fail only because the container lacks the ffmpeg video binary (phase32 legend reveal recordings, unrelated). Hosted workflows run on PR #209.
- 19 Dec: 1.2 done (owner then chose manual claim with accrual over auto-credit; reworked). 1.1 done. Tests: `kayfabe-backlog-postgres`, `shared-supershow-visibility-postgres`, existing KP, overview, home attention, calendar, planner and mobile budget tests pass on disposable PG16.
