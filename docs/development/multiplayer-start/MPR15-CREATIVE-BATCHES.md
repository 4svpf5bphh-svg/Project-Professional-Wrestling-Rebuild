# MPR15 Creative batches

Owner-approved 21 December 2026 (22:59 to 23:01, Josh). Claude is the sole writer. Three stacked branches, one draft PR each.
**No merge to `main` (it deploys), no production or live World writes, no World Lock, until Josh says so.**

## Exact next step

See "Status" below. Take the first unticked item in the lowest unfinished batch, on that batch's branch.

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

- [ ] Road weeks: send one headliner to one territory in a week off television. No money involved.
- [ ] Territory War: 12-week season, ground gained, clash weeks count double, winner picks the supershow main event stipulation.
- [ ] Contract talks as a Backstage conversation. The numbers stay the same.
- [ ] Dark matches: untelevised, no TV time, no effect on TV rating or star averages.

## Release notes

- Batch 2: apply `0272_rival_night.sql` and `0273_phone_notifications.sql` (both additive) before merging.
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
