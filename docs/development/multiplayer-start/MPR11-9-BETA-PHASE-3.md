# MPR11.9 · Beta readiness phase 3 (improvements)

Owner direction, 19 December 2026: polish, fixes and improvements all land before the fresh beta World; beta starts with two players. Because of Vercel deployment limits, phases are stacked on `claude/project-thread-69ve8n` (PR 210) and released together in one owner-approved release. Owner chose on 19 Dec: each founder may add one own PPV in the second half of Year 1; protected dates stay untouched.

Source: plan doc phase 3 (https://claude.ai/artifact/By9X5LxWkocYejXx19rix8). Standing rules as [phase 2](MPR11-9-BETA-PHASE-2.md). Owner rules: no finance changes, no development companies, no legend one-off appearances; existing awards, audibles, loans, tag teams/stables/trios and development talent are not new features.

## Release note

**Released 19 Dec 2026 15:04 UTC (MPR11.9, phases 2 and 3).** Owner approved at 15:01. Neon backup branch `ppw-pre-mpr11-9-release-2026-12-19` (`br-plain-butterfly-zavvp2jj`, no compute); migrations 0260 and 0261 applied to production; PR #210 merged to `main` as `1cb0135f`; Vercel production `dpl_7k7UBzKoSGMh256zp66QHqyvUoZo` READY (index 200, `/api/card` 401 JSON, no error logs). Code rollback: `dpl_BRQZf39s3pQjMDD3d7K7e5uahx5a` (MPR11.8); both migrations are additive and tolerated by the old code.


Phase 3 adds migrations **0260** (additive: widens the year-end honours category CHECK) and **0261** (additive: `ppw_backstage_requests.personality_bank`, false for existing rows, default true for new ones). Apply both to production before merging, after a Neon backup branch, as for MPR11.8.

## Checklist

| # | Item | Status |
| --- | --- | --- |
| 3.2a | Head Booker card quality | Done (9b6f9593): an angle on every card (booker interview by the main event's best presenter when none is planned), squash singles with a big star gap capped at 6 minutes, recent pairings from the last three show weeks avoided. Measured: no-angle cards 4/12 → 0, repeats ≈14% → 11%. AI promotions unchanged. Postgres: ai-programme-world |
| 3.2b | Brick or Syble presents the card | Done (dd0f3b6c): Right Hand choice shapes the Head Booker profile (Brick safer and quality-led, Syble bolder and star-led) and adds a short booking note. Unit: booker-note; browser: mpr84-head |
| 3.1a | One own PPV in Year 1 | Done (4ceb74f4): a season that began without a plan allows one own PPV, Week 27–52 with four weeks' notice. Calendar explainer form. Postgres: late-own-ppv; browser: annual-premium-year-planner |
| 3.1b | PPV of the Year, Promoter of the Year | Done (e6872c09, migration 0260): best-crowd certified premium event; best player-run promotion (subject is the promotion, never the player id). Postgres: world-honours; browser: world-honours |
| 3.1c | PPV build-up | Done (516b809c): Home countdown from four weeks out with the go-home week called out; Planner marks the go-home show. Overview read only, no extra query. Postgres: late-own-ppv; browser: playtest-shell-journey, six-week-production-board |
| 3.4a | The Wire covers player promotions | Done (f2822fe0): "Who won the week?" leads the edition when two or more player promotions ran certified shows (public crowd + stars); a player promotion otherwise left out gets a spotlight. Unit: human-week-news; full test:postgres |
| 3.4b | TV ratings move with the show | Done (77216495). Owner chose 19 Dec "Yes, average stays the same". Regular TV rating × form multiplier (±35%): tonight's stars and crowd vs the promotion's own last six certified shows, plus last week's momentum. Own-form centring keeps average rating and sponsor income. Delegated two-player world: 0.110 flat → 0.10–0.15. Unit: tv-show-form |
| 3.5a | Adviser priorities | Done (fb219021): after urgent items Brick leads with programme/contracts/card, Syble with venue/results/finance. Unit: right-hand-priorities; Postgres: right-hand |
| 3.7a | Contested commercial bids explained | Done: partner desk states the existing rule (best certified audience fit, then fixed World draw, never bid order); unsigned bids say why. Terms unchanged. Browser: milestone17-mpr11-founding (hosted Genesis) |
| 3.8 | Alignment from the dossier | Done. Owner rule 19 Dec 12:41: change face/heel/tweener from the dossier; free in the preparation week, before a wrestler's first appearance for you, after 4+ weeks off your shows or after a 4+ week injury; otherwise an unexplained switch costs −8 momentum and −2 popularity (stated before confirming). Alignment stays World-wide and portable (a heel elsewhere arrives a heel); a wrestler shared with another player needs a turn angle. Recorded in ppw_promotion_alignment_changes (INITIAL_PRESENTATION / JUST_SIGNED / RETURNING / OFFSCREEN_SWITCH). Note: the archived alignment show-context scoring stays gated by ppw_worlds.alignment_history_loaded (false everywhere), unchanged. Unit + Postgres: wrestler-alignment; browser: dossier-alignment |
| 3.5b | Adviser follow-ups and track record | Done (c7f5561b): a contract left open is named with the weeks it has stayed open; a programme repeated after a repetition warning gets its own follow-up (REPEATED); once two or more items have been followed up, the line adds a track record (acted on vs left alone, retained 12 weeks). Written into the existing weekly packet, no extra read. Unit: right-hand-priorities; Postgres: right-hand-follow-up, right-hand |
| 3.7b | Head to head on your TV night | Done (219d8596): the Planner lists other TV shows in your contracted day and hour (the Ratings War window) and each rival's main event once that card is marked ready (announced), with the choice to stack your card or request another broadcast day. Inside the existing owner query, bounded to six deals and six cards. Postgres: broadcast-slot; browser: planner-safe-save |
| 3.6 | Backstage requests vary by personality | Done (migration 0261): new requests choose between the wrestler's temperament lines (Leader, Politician, Loyalist, Volatile, Craft purist; seven request kinds) and the existing voiced line, instead of one fixed sentence per temperament. Saved requests keep their exact words; named star lines and evidence-preserving messages unchanged. Unit: backstage-personality-bank |
| 3.7c–d | Talent raids, media plays aimed at a rival | Already in the game (outside approaches, right to respond, media plays); see [MPR12 batch 2](MPR12-PRE-BETA-BATCH-2.md) |

## Progress log

- 19 Dec: 3.2a, 3.2b, 3.1a–c implemented. Verified: typecheck; `npm test` 1,615 pass / 0 fail; targeted Postgres (world-honours, late-own-ppv, shared-supershow-visibility, ai-programme-world, annual-premium-calendar) and browser specs listed above pass locally (Chromium). Migration 0260 applied twice cleanly on disposable PG16.
- 19 Dec: 3.4a, 3.4b, 3.5a, 3.7a. `npm test` 1,624 pass / 0 fail; `npm run test:postgres` 342/342 on disposable PG16 (260 migrations). Local signed milestone17-mpr5c-right-hand fails at the first-visit mentor dialog on a reused local database both with and without these changes; hosted CI runs it on a fresh database.
- 19 Dec: 3.1 adviser PPV nudge and 3.8 dossier alignment. `npm test` 1,625 pass; `npm run test:postgres` 344/344.
- 19 Dec: 3.5b, 3.7b, 3.6 (migration 0261 applied cleanly on disposable PG16).
