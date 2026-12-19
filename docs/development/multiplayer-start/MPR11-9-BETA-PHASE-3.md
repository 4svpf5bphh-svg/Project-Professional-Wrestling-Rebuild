# MPR11.9 · Beta readiness phase 3 (improvements)

Owner direction, 19 December 2026: polish, fixes and improvements all land before the fresh beta World; beta starts with two players. Because of Vercel deployment limits, phases are stacked on `claude/project-thread-69ve8n` (PR 210) and released together in one owner-approved release. Owner chose on 19 Dec: each founder may add one own PPV in the second half of Year 1; protected dates stay untouched.

Source: plan doc phase 3 (https://claude.ai/artifact/By9X5LxWkocYejXx19rix8). Standing rules as [phase 2](MPR11-9-BETA-PHASE-2.md). Owner rules: no finance changes, no development companies, no legend one-off appearances; existing awards, audibles, loans, tag teams/stables/trios and development talent are not new features.

## Release note

Phase 3 adds migration **0260** (additive: widens the year-end honours category CHECK). Apply it to production before merging, after a Neon backup branch, as for MPR11.8.

## Checklist

| # | Item | Status |
| --- | --- | --- |
| 3.2a | Head Booker card quality | Done (9b6f9593): an angle on every card (booker interview by the main event's best presenter when none is planned), squash singles with a big star gap capped at 6 minutes, recent pairings from the last three show weeks avoided. Measured: no-angle cards 4/12 → 0, repeats ≈14% → 11%. AI promotions unchanged. Postgres: ai-programme-world |
| 3.2b | Brick or Syble presents the card | Done (dd0f3b6c): Right Hand choice shapes the Head Booker profile (Brick safer and quality-led, Syble bolder and star-led) and adds a short booking note. Unit: booker-note; browser: mpr84-head |
| 3.1a | One own PPV in Year 1 | Done (4ceb74f4): a season that began without a plan allows one own PPV, Week 27–52 with four weeks' notice. Calendar explainer form. Postgres: late-own-ppv; browser: annual-premium-year-planner |
| 3.1b | PPV of the Year, Promoter of the Year | Done (e6872c09, migration 0260): best-crowd certified premium event; best player-run promotion (subject is the promotion, never the player id). Postgres: world-honours; browser: world-honours |
| 3.1c | PPV build-up | Done (516b809c): Home countdown from four weeks out with the go-home week called out; Planner marks the go-home show. Overview read only, no extra query. Postgres: late-own-ppv; browser: playtest-shell-journey, six-week-production-board |
| 3.4–3.8 | Ratings, Wire, Right Hand follow-ups, backstage, rivals, roster balance | Pending |

## Progress log

- 19 Dec: 3.2a, 3.2b, 3.1a–c implemented. Verified: typecheck; `npm test` 1,615 pass / 0 fail; targeted Postgres (world-honours, late-own-ppv, shared-supershow-visibility, ai-programme-world, annual-premium-calendar) and browser specs listed above pass locally (Chromium). Migration 0260 applied twice cleanly on disposable PG16.
