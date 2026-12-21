# MPR14 — Top-tier rivalry system

Owner commissioned 2026-12-21. Implementer: Codex (personal or business account; the work must survive a hand-over between accounts at any commit). Reviewer: Claude. Source review: [PPW rivalry system review](https://claude.ai/artifact/FndQhGz4Q4hT3yD1f71vqc) (Claude, 21 Dec 2026). Owner instruction: deliver **all** findings (R1–R13), traced through the entire game so that every option works and the player never meets a booking error.

## 0. Ground rules (read first)

- **Branch:** `multiplayer-start/mpr14-rivalry-system`. Base it on `main` once PR #215 (MPR13.2) is merged. If #215 is still open when you start, base it on the head of `claude/project-thread-m6715h` (PR #215) and merge `main` in after #215 lands. Never base on `experiments/arena-pulse-visual-lab` and never touch that branch.
- **One draft PR** for the whole assignment, against `main`. Do **not** merge it and do **not** deploy. Merging to `main` auto-deploys to Vercel, and the owner releases in rare, large batches.
- **Commit and push after every work item** (and at least every couple of hours of work). Small, named commits: `MPR14 M2.3: act-based blueprint data`. Never leave more than one work item uncommitted.
- **Handover file:** keep [`MPR14-HANDOVER.md`](MPR14-HANDOVER.md) current in the same commit as the work. It must always say: branch tip, what is done (with commit SHAs), what is in progress, the exact next step, open questions, test results with dates, and any migration added. A fresh Codex account must be able to continue from it alone. Also keep the "Active assignment" pointer at the top of `docs/development/CODEX-START.md` and an entry in `CURRENT.md` / `DEVELOPMENT-LOG.md`.
- **No production access.** No Neon production queries, no Vercel changes, no live World changes. Use local PostgreSQL and disposable test DBs.
- **Cost:** no new AI provider calls, no new polling, no extra per-page Neon round trips beyond what a feature strictly needs. Prefer computing from data already loaded for the show/rivalry.
- **Migrations:** additive only, numbered after the latest on `main` (0263 at the time of writing). List every one in the handover with its purpose. Existing rows must stay valid (defaults for old rows). Each migration must apply cleanly to a DB at the current production schema.
- **Saves must keep working.** Existing programmes, creative intents, blueprint ids, beat ids, chapters, finales and AI programmes in the live World must load and behave sensibly after release. Keep every existing id; add, don't rename.
- **Player-facing wording:** "Rivalry/Rivalries" (internal ids keep `programme`). No developer jargon, no formulas, no decimals in fan or wrestler copy (see MPR13.1 immersion pass). British English, matching the existing game voice.
- **Don't propose as new** (already exist): talent raids, media plays, Home recap, awards, audibles, talent loans, tag teams/stables/trios, development talent, the Right Hand (Brick or Syble — only the chosen one speaks), post-match directions, finales, review grades, special KP moments, story commitments (LAST_CHANCE, RETURN_MATCH).

## 1. The integration contract (why this assignment exists)

Earlier angle additions shipped with gaps: something new existed in one layer but the Booking Room, simulation, results or AI path didn't know it, and players got booking errors. **Every new or changed segment kind, purpose, location, intensity, beat, blueprint, stipulation, finale type or match intent must pass this contract before its work item is marked done.**

### 1a. Touchpoint map

For each new value, check and update every layer below (grep for an existing sibling value such as `POST_MATCH_ASSAULT`, `STABLE_RECONCILIATION`, `RETURN_HYPE`, `FALLS_COUNT_ANYWHERE`, `CASKET` to find the full list — at the time of writing `POST_MATCH_ASSAULT` alone appears in 30+ source files):

| Layer | Files (starting points, not exhaustive) |
|---|---|
| Types and rules | `simulation/legacy/show-segments.ts` (SegmentKind), `domain/segment-booking.ts` (SEGMENT_BOOKING_RULES), `domain/angle-scene.ts` (purposes, locations, defaults), `domain/match-stipulations.ts`, `domain/programme-finales.ts`, `domain/story-blueprints.ts` |
| Booking Room UI | `ui/card-segment-model.ts` (ANGLE_TYPES), `ui/card-editor.ts`, `ui/segment-creative-options.ts`, `ui/angle-story-goals.ts`, `ui/card-booking-readiness.ts`, `ui/card-running-order.ts` |
| Server validation and save | `db/show-card-editor.ts`, `db/canonical-segment-evaluation.ts`, `db/resolve-canonical-show.ts` |
| Simulation and scoring | `simulation/legacy/show-segments.ts`, `simulation/legacy/segment-crowd.ts`, `simulation/legacy/show-programmes.ts`, `db/legacy-match-scoring.ts`, `domain/programme-signals.ts`, `db/programme-resolution-history.ts` |
| Consequences | `domain/segment-consequences.ts`, `domain/segment-creative-beats.ts`, `domain/post-match-links.ts`, `db/segment-stable-settlement.ts`, injuries/availability, titles, contracts |
| Results and presentation | `domain/segment-results.ts` (labels, planned text, verbs), `domain/show-broadcast-review.ts`, `domain/show-match-story.ts`, `domain/show-finish-replay.ts`, `ui/programme-chapter-summary.ts`, After the Bell, Motion Desk announcements |
| Commentary and fans | `domain/ringside-editorial.ts`, `domain/ringside-narrative-director.ts` and its fact validator, `domain/postshow-voice-batch.ts`, `domain/hot-tag-wrestler-voice.ts`, `domain/pop-social.ts`, `domain/show-reaction-wire.ts`, `db/world-news.ts`, `db/ai-programme-news.ts` |
| Advice | `domain/programme-angle-recommendations.ts`, `domain/booking-choice-advice.ts`, `domain/staff-context-advice.ts`, Right Hand (`db/right-hand.ts`) |
| AI promotions | `domain/ai-programmes.ts`, `db/ai-programmes.ts`, AI booker card generation, `domain/wrestling-ai-benchmark.ts` |
| Persistence | any `CHECK (... IN (...))` constraint (e.g. finale kinds in migrations 0124/0152), JSON shape readers, archived-show assembly (`simulation/assemble-archived-show-resolution.ts`) |
| Tests | `tests/phase22-angle-catalogue.test.ts`, `tests/segment-booking.test.ts`, `tests/card-segment-model.test.ts`, `tests/segment-results.test.ts`, `tests/match-stipulations.test.ts`, `tests/programme-finales.test.ts`, browser specs |

Prefer `Record<Union, …>` (exhaustive) over `Partial<Record<…>>` and over `switch` with a silent `default`, so TypeScript fails when a layer is missed. Where a `Partial` or `default` is intentional, add a comment saying why.

### 1b. Automated completeness gate (build this first, M0)

Add `tests/rivalry-catalogue-completeness.test.ts` that iterates **every** value of every relevant union (segment kinds, purposes per kind, locations per kind, intensities, stipulations, finale kinds, blueprint ids, every beat of every blueprint, match story intents) and for each one proves:

1. The Booking Room model can create it with valid default people/scene (`newEditorSegment` → `buildEditorSegment`), and the readiness check accepts a correctly filled version.
2. Server-side card validation (`db/show-card-editor.ts` rules) accepts it.
3. The simulation resolves it without throwing and produces a finite crowd score.
4. Results produce a non-empty player label, planned text and summary with no raw ids (`/[A-Z]{3,}_[A-Z]/` must not appear in player copy).
5. Commentary, Wire, Hot Tag and News code paths accept it without falling back to an error.
6. The AI booker can book it (or it is explicitly marked human-only with a reason).
7. A blueprint beat's suggested booking opens the Booking Room pre-filled and is bookable as-is.

Add the same check as a Postgres test that saves and resolves one card containing every kind, and a signed browser spec that books at least every **new** option through the real Booking Room on a 390 px viewport.

### 1c. Booking-error sweep

Before final hand-off, run a **simulated 20-week season** in a disposable World with one human promotion and the AI promotions, where the human side books every blueprint at least once and every new beat/stipulation at least twice (scripted via the same APIs the UI calls). Record zero booking validation failures, zero unhandled errors, zero raw ids in player copy, and attach the log summary to the handover.

## 2. Design decisions (owner-approved direction; Claude has authority to refine)

These are the target behaviours. Where the code reveals a better way to reach the same player outcome, do it and record why in the handover.

### Heat and clarity
- **One threshold table** in `domain/programme-signals.ts` (e.g. `PROGRAMME_HEAT_BANDS`): Cold <40, Building 40–57, Hot 58–71, Must-see 72+, plus `payoffReady` (keep the finale gate, currently 53, but name it and show it). Bands, panel tint, finale gate and earned-build wording all read from it. No other file may hard-code a heat cut.
- **"Why it moved" explainer** on the rivalry page: up to three plain lines built from the existing signal components, e.g. "Last week's attack drew a big reaction", "Fans have seen this confrontation twice already", "Two weeks off TV cooled it". Plus a payoff status line: "Ready for the payoff" / "Needs one more strong chapter before the payoff" (from earned build + payoffReady).
- Surface the rules once, in a short "How rivalries work" sheet reachable from the rivalry page (not a tutorial wall).

### Blueprints: act structure
- Each blueprint becomes **acts**: Setup (1–2 beats), Build (2–3 beats, at least one **match beat**), Twist (optional, 0–1), Payoff (1 beat that names the recommended finale types). Total 4–6 beats. Add `recommendedWeeks` (e.g. 4–6, 6–10, 8–12) and `recommendedFinales`.
- **Keep the existing three beat ids** of each blueprint (they are stored in creative intent / progress and used by AI programmes). New beats get new ids.
- **Beat types:** `SEGMENT` (kind + purpose, as today) or `MATCH` (a match between the sides with a match intent, see story matches). A beat may list acceptable alternatives (e.g. ATTACK or POST_MATCH_ASSAULT).
- **Player text:** every beat gets a player-facing `title` and `pitch` written as a booker would say it ("Have Kane jump Reyes from behind on the ramp"). The current guardrail `intention` text stays internal (rename the field to `aiGuardrail` or similar) and is never shown to players. Write public names for **all** blueprints in `publicStoryBlueprintName` (currently only 9 of 16).
- **Order matters:** beats completed in order get the full bonus; out of order still count but at a reduced bonus; the payoff beat only counts after at least one Build beat. Keep the size of the reward modest but visible (e.g. +4 to +8 impact, shown in results as "Story beat landed").
- **Progress strip** on the rivalry page: done / next / to come per act, with the next beat's "Book it" button pre-filling the Booking Room.
- **New blueprints** (in addition to the 16): The Return, Mystery Attacker, Number One Contender, Loser Leaves Town, Last Stand (veteran career on the line), Respect Earned (handshake arc). Final list and wording are Codex's call, max ~8 new.
- **AI promotions** use the new act blueprints through the same path and must never produce an invalid card.

### Story matches (R7)
- A match inside a rivalry can carry a **story intent**: "Settle it" (today's behaviour, can be a finale) or "Keep it going" (non-decisive finishes — DQ, count-out, interference, run-in, double count-out, or a tainted/stolen win — count as a **build chapter** that advances the story and earns the `progressed` flag instead of being an indecisive finale).
- Results and commentary must explain it ("The feud is far from over"). Repeated "keep it going" finishes between the same pair are penalised like repeated segments.

### Segment choices that matter (R8)
- Add a **fit score** for location, intensity and purpose: does the scene suit the kind, the blueprint beat, the wrestlers (style/personality/alignment) and the current heat? Cap the effect so star power still dominates (target ±6 crowd at most).
- Show it in the Booking Room as a one-word fit with a reason ("Strong fit: a brawler attacking in the car park"), consistent with existing booking advice.

### Fans (R1, R5)
- **World News covers human rivalries**, built only from published show facts (no private booking data, no unpublished cards): a new rivalry, a hot chapter, a shocking attack/turn/return, the payoff, a feud going cold. Same weekly news budget, fair mix of human and AI stories.
- **Wire and Hot Tag react to segments**, not only matches: big attacks, turns, returns, reveals, refused handshakes. Grow the rivalry line pools to at least 30 lines across contexts (anticipation, fatigue, shock, payoff, sympathy) with no stats in the copy.
- **Commentary** references the last chapter ("after last week's ambush…") when known.
- **Fan pulse** on the rivalry page: one line on what the fans want ("Fans want the match at the PPV", "Fans are tired of this one"), from heat, trend and repetition.

### Payoff aftermath and branching (R9, R12)
- After a finale, offer **aftermath** suggestions: respect/handshake, loser takes time off (pairs with The Return later), winner moves up to a title picture, a new challenger, or start a follow-up rivalry seeded from this one (history linked).
- **Branching:** at the Twist beat (or any time after the Build), the player can switch blueprint (betrayal → vendetta, rivals → uneasy alliance) keeping history, heat and chapters. Record the switch in the rivalry history.

### New staple beats (R10)
Prefer new **purposes on existing kinds** over new kinds, to keep the blast radius small; add a new kind only when the scene truly can't be expressed. Each still passes the integration contract.
- **The return:** a wrestler back from injury or 4+ weeks off TV appears (interruption/attack/rescue/video). Bigger pop the longer and more meaningful the absence. Must respect medical holds (cannot return while injured).
- **Mystery attacker:** an attack whose attacker is hidden from fans (stored privately, revealed later by a reveal beat). Results, commentary, News, Wire and AI recaps must never leak the identity before the reveal. Reveal pays off with extra impact if it's a meaningful person.
- **Respect / refused handshake:** post-match purposes on CELEBRATION/CONFRONTATION, used by Respect, Generations and Mentor stories, and as a possible alignment-turn seed.
- **Authority makes the match:** the player as owner (or an on-screen authority figure if one exists) announces the match or adds stakes. Investigate existing authority/owner persona data first; don't invent a new character system.
- **Number one contender:** a contender's match/eliminator that creates a title-shot commitment (extend story commitments if suitable).
- **Go-home face-off:** the last show before a booked payoff gets recognised when it features a confrontation or contract signing between the sides.

### Higher stakes (R11)
- **Loser Leaves Town:** loser cannot appear on that promotion's shows for a set period (e.g. 12 weeks) unless brought back by The Return beat (with a penalty or a story reason). Contract, pay and morale handled sensibly; titles vacated or defended first.
- **Career on the line / retirement:** only for veterans (define by age/years in data) and only with an explicit confirmation step; a loss retires the wrestler from in-ring work.
- **Mask vs mask / hair vs hair:** mask only for masked wrestlers (reuse unmasking data); hair as presentation only.
- All three must work for AI promotions, talent loans, tag teams, champions, injured wrestlers and multiplayer fairness (a player can't use them to remove another human's contracted talent).

### Feud load and wrestler stakes (R13)
- Soft guidance above ~3 active rivalries per promotion (Right Hand warning, rivalry page note) and a mild crowded-card penalty for 4+ rivalry chapters on one show.
- Rivalry outcomes touch wrestlers: winning a payoff gives momentum, a hot rivalry lifts morale, a long cold one dents it. Check existing momentum/morale gains to avoid double counting.

## 3. Milestones

Each milestone ends with: typecheck clean, relevant unit + Postgres tests passing, targeted browser specs passing, handover updated, pushed. Mark checkboxes here as you go.

### M0 — Safety net
- [x] Touchpoint audit: list the files per layer for kinds, purposes, stipulations, finales and blueprints in the [handover](MPR14-HANDOVER.md#m0-touchpoint-audit).
- [x] Convert risky `Partial<Record>` / silent `default` branches to exhaustive forms where possible.
- [x] Build the completeness test (1b) against the **current** catalogue and fix anything it finds before adding new content.

The catalogue tests cover the 17 existing angle kinds and their scene options, all 16 match stipulations, all seven payoff types, all 48 blueprint handoffs and all eight existing match intents across the nine editor formats. The public reaction checks exercise Ringside, the show Reaction Wire, Hot Tag and World News, including publication eligibility and did-not-deliver outcomes. AI booking checks exercise the autonomous slot builder and delegated payload validation. The [handover](MPR14-HANDOVER.md) records the human-only options and signed PostgreSQL certification of a card containing every angle kind.

### M1 — Clarity and fans (R1–R5) — no migration expected
- [x] One heat threshold table; every consumer reads it.
- [x] Blueprint player text, all 16 public names, internal guardrails hidden.
- [x] "Why it moved", payoff status, fan pulse, "How rivalries work" sheet.
- [x] Human rivalries in World News.
- [x] Segment reactions in Wire/Hot Tag; 30+ rivalry lines; commentary references last chapter.

### M2 — Story structure (R6–R9)
- [x] Act-based blueprints with match beats, recommended weeks/finales; old beat ids kept; migration if beat progress needs storage.
- [x] Progress strip and pre-filled "Book it" per beat.
- [x] Order-aware beat bonus, shown in results.
- [x] Story match intent ("Settle it" / "Keep it going").
- [x] Segment fit score + Booking Room fit line.
- [x] Payoff aftermath suggestions and follow-up rivalry.
- [x] AI programmes on act blueprints.

### M3 — New content (R10–R12)
- [x] Return (complete), mystery attacker + reveal (complete), respect/refused handshake (complete), authority match (complete), number one contender (complete), go-home face-off (complete).
- [ ] Loser leaves town, career on the line, mask/hair stakes.
- [x] Blueprint branching.
- [ ] New blueprints using the new beats.

### M4 — Wrestler stakes and load (R13)
- [ ] Feud load guidance and crowded-card penalty.
- [ ] Morale/momentum links.

### M5 — Integration proof
- [ ] Completeness test green over the full new catalogue.
- [ ] 20-week booking-error sweep (1c) with zero errors; summary in handover.
- [ ] Signed browser journeys at 320/390/430 px: create rivalry → pick blueprint → book each act → story match → payoff → aftermath → follow-up; a mystery attacker reveal; a loser-leaves-town and return.
- [ ] Hosted WebKit job green on the PR head.
- [ ] Old-save check: load a DB at production schema with existing programmes, apply new migrations, confirm rivalries, creative intents and AI programmes render and resolve.
- [ ] Screens of every changed screen in `docs/development/multiplayer-start/mpr14/` (small PNGs) and an owner test script (what to tap, what to expect).

## 4. Verification commands (cloud container notes)

- Start with `node scripts/ppw.mjs help` for the existing verification commands.
- `npm install` in a clean export (the repo has no lockfile; don't commit one), `npm run typecheck`, `npm test`, `npm run web:build`.
- Postgres tests: local PostgreSQL 16, DB name `ppw_test_*` on 127.0.0.1, apply `db/migrations/*.sql` in order, set `PPW_NEON_TEST_URL`.
- Playwright pins 1.64.1; if the preinstalled Chromium differs, use a local, uncommitted config with `launchOptions.executablePath`. Restore `test-results/` after runs (it is tracked).
- Full-screen Motion Desk announcements can intercept taps; use `page.addLocatorHandler` to dismiss. The Booker's Challenge pop-up is skipped under `navigator.webdriver` unless `window.__ppwChallengePrompt` is set.

## 5. Release (owner only)

When M5 is done, mark the PR ready for review and stop. Claude reviews; the owner approves. Release then follows the usual pattern: Neon backup branch, apply MPR14 migrations, merge the PR, check the game domain itself serves the new build (promote manually if it lags), run checks.
