# MPR15 Creative batches

Owner-approved 21 December 2026 (22:59 to 23:01, Josh). Claude is the sole writer. Three stacked branches, one draft PR each.
**No merge to `main` (it deploys), no production or live World writes, no World Lock, until Josh says so.**

## Exact next step

All three batches are built and wait for Josh's review. Release in order (batch 1, 2, 3) only when he says so. Then: remove the
retired results skins with the World reset, and swap in Codex's Territory War map if he approves it.

Home, Settings and Business have tests that count their reads. New panels must load on a tap or arrive with an existing read.

## Rules for every batch

- Match star ratings do not change. AI match reports appear word for word. No finance changes, no new paid AI calls,
  no per-wrestler cards, no developer companies, no realtime 3D arena.
- Migrations are additive only, numbered from 0272, and listed under "Release notes".
- Player wording is British English, says "Rivalry", and shows no formulas or decimals. Only the chosen Right Hand speaks.
- Never touch `experiments/arena-pulse-visual-lab`. Codex is building the Territory War map there from
  `TERRITORY-WAR-MAP-LAB.md`.
- Left out on purpose: star rating changes, fuller cards, portrait hosting.

## Batch 1, before the World reset

Branch `claude/project-thread-pccuyc`.

- [x] Real alignments for all 567 wrestlers. Data `src/domain/roster-alignments.ts`, readable list `MPR15-ROSTER-ALIGNMENTS.md`.
      Face against heel now counts in tag and multi-person matches, and moves the crowd but never the stars.
- [x] Booking Room shows the card first. Advice, challenge, delegation and rivalry shortcuts follow it.
- [x] Style sliders sit behind "Fine tune the style". A Right Hand who cannot book this show says so in one line.
- [x] Home hides empty rivalry and promise panels. Results and desks show whole numbers. Results lines regain their margin.
- [ ] Remaining code for the four retired results skins goes with the World reset, not before.

## Batch 2, before the beta

Branch `claude/project-thread-pccuyc-batch2`, stacked on batch 1.

- [x] Results play out: the AI report a sentence at a time, crowd meter moving, winner, headline and stars last, Skip always there.
- [x] After-the-bell call: handshake, beatdown or walk away. Never changes the result. Sets the mood of the rivalry's next chapter.
- [x] Watch a rival's show unspoiled, with crowd-sign reactions.
- [x] Call the rival's main event. Bragging rights only. Never reveal a planned winner.
- [x] Promoter statement in your own words, 140 characters, one a week, printed in the Hot Tag.
- [x] Forfeits: loser flies the winner's banner for four weeks, or the winner names the loser's next show.
- [x] Phone notifications: show ready, rival move needs an answer, booking closes soon. `src/web/web-push.ts` (no dependency),
      `src/db/phone-notifications.ts`, switch in Settings. Hidden until the three keys below exist. There is no scheduled job, so
      "closes soon" goes out when anybody opens the game in the last three hours; the other two are sent straight away.
- [x] Tryout match during Preparation. Own roster, saved nowhere. `src/domain/tryout-match.ts`, `src/ui/tryout-match.ts`.

## Batch 3, after beta feedback

Branch `claude/project-thread-pccuyc-batch3`, stacked on batch 2.

- [x] Road weeks: send one headliner to one territory in a week off television. No money involved. A trip raises how well known the
      promotion is there by a small amount. `src/domain/territory-war.ts`, `src/db/territory-war.ts`.
- [x] Territory War: 12-week season, ground gained, a clash in the same territory counts double for its winner, and the season's winner
      picks the supershow main event stipulation. Drawn by `src/ui/territory-map.ts` (Business, Territories, "Territory War" tab). Codex's map
      from the visual lab can replace that one file: it takes the same territories, sides and tap handler.
- [x] Contract talks: the wrestler opens with what matters most to them, raises a broken or kept promise from the last 26 weeks, and
      reacts to each approach or package. `src/domain/contract-talk.ts` is wording only. Offers and decisions are unchanged.
- [x] Dark matches: one per show, booked under the card in the week of the show. An unsigned tryout, or a return for someone left off the
      card. Own table, never a card slot, so running time, dates, fees, ratings, records and stars cannot see it. A tryout tells you what the
      wrestler wants. A return gives a small morale lift after three weeks off the shows, once a month at most.
      `src/domain/dark-match.ts`, `src/db/dark-match.ts`, `src/ui/dark-match.ts`.

## Release notes

- Batch 2: apply `0272_rival_night.sql` and `0273_phone_notifications.sql` (both additive) before merging.
- Batch 3: apply `0274_territory_war.sql` and `0275_dark_matches.sql` (both additive) before merging.
- Batch 2, optional: notifications need `PPW_VAPID_PUBLIC_KEY`, `PPW_VAPID_PRIVATE_KEY` and `PPW_VAPID_SUBJECT` (an https or
  mailto address) in Vercel. Generate the pair with `npx web-push generate-vapid-keys`. Never commit them. Keep them the same
  between releases or every phone has to opt in again. On iPhone the game must be on the Home Screen.
- Batch 1: no migration. Existing Worlds show the new alignments at once; the match engine only knows them after a World reset.

## Test log

- Batch 1: `tsc` clean, `npm test` 1,848 pass, 0 fail (346 database-gated skips). 10 local PostgreSQL journey files pass.
  150 Chromium booking, Home, results and right-hand specs pass. Not tested: WebKit and a physical iPhone.
- Batch 2: `tsc` clean, unit suite 1,862 pass, 0 fail (348 database-gated skips). 55 local PostgreSQL files that touch results,
  Home, rivalries, statements and query budgets pass. New Chromium specs `mpr15-rivals-and-playback` and `mpr15-tryout-and-phone`
  pass at 320, 390 and 430 px. Encryption matches the RFC 8291 worked example. Not tested: a real phone receiving a notification,
  WebKit, the signed-host browser journeys.
- Batch 2 follow-up: hosted CI caught an extra read on Home and in Settings. The notification key now arrives with the session, and the
  rival view loads on a tap unless a forfeit is outstanding (`forfeitDue` on the overview).
- Batch 3: `tsc` clean, unit suite 1,871 pass, 0 fail (351 database-gated skips). 86 local PostgreSQL files that touch World Lock, news,
  results, contracts, supershows and read budgets pass, the three-year World included. All unsigned Chromium specs pass (the eight
  Phase 32 reveal recordings need an ffmpeg this container lacks). Signed journeys pass; specs with several tests ran one test at a time.
  The old `milestone17-foundations-baseline` calibration spec looked for Merchandise outside its tab and was corrected.
- Hosted CI now applies every `027x` migration twice. Add new number ranges to `.github/workflows/verify.yml` with their migration.
- Not tested: a physical iPhone, and a real phone receiving a notification.
