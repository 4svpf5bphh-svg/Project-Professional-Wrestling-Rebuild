# MPR15 Creative batches

Owner-approved 21 December 2026 (22:59 to 23:01, Josh). Claude is the sole writer. Three stacked branches, one draft PR each.
**No merge to `main` (it deploys), no production or live World writes, no World Lock, until Josh says so.**

## Exact next step

The newest live build is the 16:05 UTC one in "Fixes from the live game" below.

**Released 22 December 2026, 13:05 UTC**, on Josh's word. PRs 220, 221 and 222 merged together as main `58b2359e`, Vercel
`dpl_H8iqBDP3AUJTkq2FprrMMknVZZiP`, players' domain promoted by hand. Code rollback `dpl_EEjomSv2Xv8wgm7G663vBygwByhM`. Database backup
`ppw-pre-mpr15-release-2026-12-22`. Migrations 0272 to 0276 are on production, so the next number is 0277. The three notification keys are set in
Vercel production. Next: Josh's iPhone check, then the World reset, which also removes the retired results skins.

**Daily World Lock: do nothing until Josh asks** (22 Dec: already configured, disabled during testing). For whoever switches it on: the
daily schedule is in the original repository's `vercel.json`. This repository has no `crons` entry or scheduled route, on purpose,
and tests assert that. A schedule here must go through the publish step in `/api/playtest-week`
(`src/web/ppw-host-api.ts`), or "the World has advanced" is not sent.

**Television calendar** (Josh, 22 Dec): player promotions run TV every other week because they are not big enough for more. If they grow,
broadcasters expect a show a week. Built on batch 3:

- A network agreement a player signs while NATIONAL or GLOBAL is due every week (`ppw_commercial_deals.weekly_tv`, migration 0276). A week
  without a show then counts as missed in the existing reviews and mandate. The calendar is never changed for them, pay is unchanged, and an
  agreement signed before they grew keeps its own schedule. AI agreements are untouched. `networkExpectsWeeklyTv`, `agreedScheduleSql`.
- Road weeks are every other week for everyone, whatever their calendar (`src/domain/road-week.ts`), including rivals and supershow weeks.
  Whoever travels cannot appear on any card or dark match that week, through `incidentRestrictedSql`, which every booking path already used.
  Someone already on a card cannot be sent. A trip can be called off until World Lock. Only their own promoter sees why they are away.

Home, Settings and Business have tests that count their reads. New panels must load on a tap or arrive with an existing read.

## Rules for every batch

- Match star ratings do not change. AI match reports appear word for word. No finance changes, no new paid AI calls,
  no per-wrestler cards, no developer companies, no realtime 3D arena.
- Migrations are additive only, numbered from 0272, and listed under "Release notes".
- Player wording is British English, says "Rivalry", and shows no formulas or decimals. Only the chosen Right Hand speaks.
- Never touch `experiments/arena-pulse-visual-lab`.
- **The results screens stay exactly as they are on `main`** (Josh, 22 Dec).
- Left out on purpose: star rating changes, any results change, fuller cards, portrait hosting.

## Batch 1, before the World reset

Branch `claude/project-thread-pccuyc`.

- [x] Real alignments for all 567 wrestlers. Data `src/domain/roster-alignments.ts`, readable list `MPR15-ROSTER-ALIGNMENTS.md`.
      Face against heel now counts in tag and multi-person matches, and moves the crowd but never the stars.
- [x] Booking Room shows the card first. Advice, challenge, delegation and rivalry shortcuts follow it.
- [x] Style sliders sit behind "Fine tune the style". A Right Hand who cannot book this show says so in one line.
- [x] Home hides empty rivalry and promise panels. Desks show whole numbers. The results screens are untouched (Josh, 22 Dec).
- [ ] Remaining code for the four retired results skins goes with the World reset, not before.

## Batch 2, before the beta

Branch `claude/project-thread-pccuyc-batch2`, stacked on batch 1.

- **Removed 22 December.** Josh said no to the results change: playing the report out before the winner, and the after-the-bell call.
      Watching a rival's show unspoiled went with it, because it changed the results screen. **Every results screen and its reads match
      `main`. Do not propose this again.** The playback now lives only in the tryout match (`src/ui/tryout-playback.ts`).
- [x] Crowd signs: hold one up at a rival's last show from Home. They see it on their Home, not in their results.
- [x] Call the rival's main event. Bragging rights only. Never reveal a planned winner.
- [x] Promoter statement in your own words, 140 characters, one a week, printed in the Hot Tag.
- [x] Forfeits: loser flies the winner's banner for four weeks, or the winner names the loser's next show.
- [x] Phone notifications, two only (Josh, 22 Dec): another player has made a move, and the World has advanced. The World moves on by
      itself at a daily deadline, so nothing announces a ready show or a closing deadline. A public move reaches every other player, a
      private deal only its partner. `playerMove` and `notifyWorldAdvanced` in `src/db/phone-notifications.ts`, `src/web/web-push.ts`
      (no dependency), switch in Settings. Hidden until the three keys below exist. `notifyWorldAdvanced` is called where a week is
      published, so a scheduled job must publish through the same path (see "Daily World Lock" above).
- [x] Tryout match during Preparation. Own roster, saved nowhere. `src/domain/tryout-match.ts`, `src/ui/tryout-match.ts`.

## Batch 3, after beta feedback

Branch `claude/project-thread-pccuyc-batch3`, stacked on batch 2.

- [x] Road weeks: every other week, send one wrestler to one territory. No money involved. A trip raises how well known the
      promotion is there by a small amount. `src/domain/territory-war.ts`, `src/db/territory-war.ts`.
- [x] Territory War: 12-week season, ground gained, a clash in the same territory counts double for its winner, and the season's winner
      picks the main event stipulation of their own next supershow. Business, Territories, "Territory War" tab.
      **Any number of players.** Everyone who sends someone to the same place clashes: the best night counts double, every other counts half,
      and one story names them all. A territory is held by whoever is clear of second place; otherwise everyone still level is shown.
      Most territories wins the season, and level at the top is a draw. Tested with eight.
- [x] The map is a printed touring map that Josh supplied on 22 December. It **replaces Codex's Blender board**, which he said looked like a
      fantasy map and did not suit PPW. Do not bring the old board back. Artwork `apps/web/public/assets/territory/map.webp`, outlines
      `src/ui/territory-shapes.ts`, painting `src/ui/territory-map.ts`. Each player has a colour and badge. Stripes in several colours are a
      close fight, stripes in one colour a narrow lead, and a solid colour a clear lead. The rules did not change.
- [x] Contract talks: the wrestler opens with what matters most to them, raises a broken or kept promise from the last 26 weeks, and
      reacts to each approach or package. `src/domain/contract-talk.ts` is wording only. Offers and decisions are unchanged.
- [x] Dark matches: one per show, booked above match 1 in the running order, in the week of the show. An unsigned tryout, or a return for someone left off the
      card. Own table, never a card slot, so running time, dates, fees, ratings, records and stars cannot see it. A tryout tells you what the
      wrestler wants. A return gives a small morale lift after three weeks off the shows, once a month at most. You read how
      it went in the same Booking Room panel, never in the results.
      `src/domain/dark-match.ts`, `src/db/dark-match.ts`, `src/ui/dark-match.ts`.

## Josh's tweaks after the screenshots (22 Dec)

- **No purple.** It is the old PPW style. Use the Arena Pulse navy, cyan and gold. Shared fields and buttons (`apps/web/polish.css`) and the
  contract, booking and Business screens are changed. Some older corners (news poster and Hot Tag avatars, a few old desks) still have it.
- Batch 1: the MPR14 angles (mystery attacker, attacker revealed, refused handshake, surprise return, handshake of respect, authority makes the
  match) were only in the "Purpose" list. They are now scenes in Add angle (`src/ui/angle-story-goals.ts`). Same stored values as before.
- Batch 1: Promoter Prestige shows the closest achievement as "Up next" (`promoterPrestige.nextUp`, on the existing overview read).
- Batch 2: crowd signs in the player's own words, 40 characters, filtered like statements (`src/domain/own-words.ts`), with six designs.
  Migration 0272 gained a `design` column.
- Batch 3: the dark match opens the running order. If the player leaves it empty, their Right Hand picks one at World Lock from people who are
  free. They can also ask for a pick. Migration 0275 gained a `right_hand` column.
- Batch 3: tryouts are limited to unsigned, available lower-card and enhancement talent (`TRYOUT_DRAW_LIMIT`), checked on the server too.
- Batch 3: contract talks are rows in blocks, inspired by the results design. Wording and decisions are unchanged.

## Fixes from the live game (22 Dec, 14:56)

Josh's reports after the release. **Live since 22 December 2026, 16:05 UTC**, on his word: PR 223 merged as main `30850d62`, Vercel
`dpl_CayENNdbjhZq4Vvn2zHeo71DUfYQ`, players' domain promoted by hand. Code rollback `dpl_H8iqBDP3AUJTkq2FprrMMknVZZiP`. No migration, so no new backup.

- Dark match: it was only bookable in the show's own week, so Edit card looked locked when the next show was a week away. It now opens as soon as the show is on the calendar and closes when that week locks. Availability is checked for the show's week. If somebody in it is later put on the card, the panel says so.
- On the road: the trip was saved but Home never changed. Home now names the traveller and the place (`roadTrip` on the existing overview read) and offers "See or change the trip".
- Contracts: only the "Negotiate a new package" panel had the new look. `src/ui/deal-sheet.css` now covers the open contract, handing it to the Talent Manager, letting it end, extra dates, pending offers, decisions, and offers to new signings. When restyling, cover every screen that shows the same thing.

Tested: typecheck, 1,873 unit tests, 98 Postgres tests from the affected files, and 559 Chromium tests. The 8 Phase 32 reveal recordings need ffmpeg and cannot run in the cloud container; they run in hosted CI.

## Contract colours (22 Dec, 16:21)

Josh liked the new contract layout, but its colours were too close to the results screens. Colours and lettering only, no migration. Waiting for his word to release.

- `src/ui/deal-sheet.css` and the `.ppw-deal` rules in `contract-desk.css` now use the Arena Pulse management palette (`arena-pulse-management-v22.css`): navy panels, cyan labels and selections, gold money and main buttons, 16px corners, the normal game lettering.
- The blue plate, red edge and Anton lettering belong to match results. Do not reuse them on management screens. Borrowing a layout from results is fine; its colours are not.
- Also fixed: "Send negotiated renewal" ran past the right edge of its panel.

## Pre-beta once over (22 Dec, stacked on the contract recolour)

A two-player run on a disposable World found two bugs. Josh approved both fixes. No migration. Waiting for his word to release.

- Commercial bids: any move by another player made the bid stale, and the notice rendered far above the visible area. The bid is now sent again
  while the week and exact terms are unchanged (at most four attempts), and the notice is scrolled into view. Staff offers scroll their notice too.
- Road trips: a supershow only becomes an ordinary card at World Lock, so its cast looked free to travel, and one trip cancelled the confirmed event.
  Anyone on a shared supershow match that week is now "Booked on a show this week", and Home names the supershow instead of saying "You have no show".

Missed shows are always covered. Josh chose "Always on for everyone" (22 Dec 18:59 UTC). Before this, a new World started with cover off, a missed
show refused the manual advance or left a deadline lock stuck in RESOLVING, and "Emergency cover" on its own stopped the World half-way through the
update for good. Now, on both a manual advance and a deadline lock, for every active human manager:

| Player has booked | What happens |
| --- | --- |
| Nothing, or a date with no matches | The Right Hand books a full card, and a planned PPV if one is empty |
| Some matches, not confirmed | The saved matches run as they are, nothing added |
| Saved matches that can't run (expired deal, injury, no venue, guest without consent) | The Right Hand replaces the card. A confirmed card is never replaced |
| No card is possible (no usable roster, venue or budget) | That promotion sits the week out (`UNCOVERED_DARK_WEEK` in the ledger), everyone else carries on |

- Two saved, unconfirmed cards that clash (same wrestler or venue): one runs as saved and the Right Hand rebooks the other.
- The World still waits in three cases: a suspended or departed manager holds a promotion with an unfinished show; no promotion at all could run a show;
  or two confirmed cards use the same wrestler on the same day or past their weekly limit.
- Two confirmed cards can no longer clash. Confirming a card checks every other confirmed card that week and refuses if a wrestler is already on one the same day,
  or would pass their weekly limit. The first to confirm keeps the wrestler; the message never names the other card. World Lock and Right Hand cards don't run this check,
  because they only ever fill the gaps around confirmed cards.
- In preparation week Brick or Syble adds a "Heels and faces" briefing when one side is at least double the other, or a division has no heel or no face
  (`src/domain/roster-balance.ts`). Tweeners and founding guests are left out. Starting rosters are unchanged.
- `recordWeekContinuity` freezes cover for every active controller, so `ppw_promotion_controls.ai_head_booker` no longer decides anything at World Lock.
  Managing rivalries (`ai_head_booker_programmes`) stays opt-in. The column, the API field and `allow_unfinished_fallback` remain, so no migration is needed.
- The "books missing shows" and "Emergency cover" switches are gone from the Staff desk. `staff-schedule-fallback.ts` was only reachable from its own test
  and was removed. The emergency branch in `generate-staff-fallback-cards.ts` (status `STAFF_FALLBACK_ELIGIBLE`) can no longer run and can be deleted later.
- A solo manager with no show no longer gets an automatic off-week. The Right Hand books it. All managers can still approve a shared dark week.
- Covered by `tests/missed-show-cover-postgres.test.ts` (eight no-show cases and the clash, both ways of advancing).

### Daily lock (built, switched off)

Josh, 22 December: booking closes at 8pm and reopens at 8:30pm. It follows UK time all year. Migration `0277_daily_lock.sql` adds
`ppw_worlds.daily_lock` (default false) and `booking_opens_at`. Every World, including a new one after a reset, starts with it off.

- **To turn it on:** `CRON_SECRET` is already set in Vercel production (22 December). Press "Turn on the daily lock" in the Control Room.
  The same button turns it off and leaves booking open. "Keep booking open for 5 years" also turns it off. No release is needed either way.
- **Schedule:** `vercel.json` calls `GET /api/playtest-week` every 15 minutes from 8pm to 9:45pm Europe/London. Hobby starts each run up to 15 minutes late.
  Without the right secret it gets 401; with the lock off it does nothing. An unfinished update resumes on the next visit.
- **8pm:** the existing deadline (`next_lock_at`) closes booking on the second, whether or not the schedule has started.
- **8:30pm:** a week that finishes early waits. `booking_opens_at` is set and the deadline stays in the past, so every desk stays closed while results can be read.
  The first Home load after 8:30pm, or the next scheduled visit, opens booking. A week that finishes later opens at once.
- Advancing by hand still works. The next lock is the first 8pm at least four hours away.
- In preparation, 8pm opens Week 1. If a founder has not joined, preparation gets another day.
- Code: `src/db/daily-lock.ts`, `src/db/world-schedule.ts`. Tests: `tests/daily-lock-postgres.test.ts`, `tests/browser/daily-lock.spec.ts`.

### Released 22 December 2026, 21:03 UTC

PR #225 (with #224) merged to main as `47185665`, Vercel `dpl_75jv3kqJuFg9pAMr9bcU3m1HqEUm`, game domain promoted by hand. Migration 0277 applied first.
Backup: Neon `ppw-pre-beta-release-2026-12-22`. Code rollback: `dpl_CayENNdbjhZq4Vvn2zHeo71DUfYQ` (safe with 0277 in place). Daily lock off, World untouched at Year 1 Week 6.
Next: Josh's final playtest, then the World reset, beta launch and making the repository private, each on his word.

## Release notes

- Batch 2: apply `0272_rival_night.sql` and `0273_phone_notifications.sql` (both additive) before merging.
- Batch 3: apply `0274_territory_war.sql`, `0275_dark_matches.sql` and `0276_weekly_tv_deals.sql` (all additive) before merging.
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
- Batch 3: `tsc` clean, unit suite 1,871 pass, 0 fail (351 database-gated skips). All 198 local PostgreSQL files pass,
  the three-year World included. All unsigned Chromium specs pass (the eight
  Phase 32 reveal recordings need an ffmpeg this container lacks). Signed journeys pass; specs with several tests ran one test at a time.
  The old `milestone17-foundations-baseline` calibration spec looked for Merchandise outside its tab and was corrected.
- Hosted CI now applies every `027x` migration twice. Add new number ranges to `.github/workflows/verify.yml` with their migration.
- Not tested: a physical iPhone, and a real phone receiving a notification.
- 22 Dec screenshot pass (all three batches on a disposable World with the real roster, iPhone 14 size). Fixed what it showed:
  the match style fold had no open/close mark; Home's Prestige and Ratings War panels had uneven heights; tryout choices were pink;
  the rival panel only mentioned main event calls, even in weeks without one; the own-words field squeezed the ready-made lines;
  a forfeit banner flew for five weeks when four were agreed; road trip reasons repeated; "Your trip" was unreadable on a selected
  territory; the road week panel touched the panel above. `tsc` clean, unit 1,871 pass, the rival night and Territory War
  PostgreSQL files pass, 178 related Chromium specs pass.
- 22 Dec tweaks: `tsc` clean, unit 1,873 pass, 0 fail (353 database-gated skips). Dark match, rival night, overview, six-week and contract
  query-budget PostgreSQL files pass. Right Hand dark matches were filled and settled over two real World Locks on a disposable World.
- 22 Dec always-on cover: `tsc` clean, unit 1,873 pass, all 198 local PostgreSQL files pass, 550 unsigned Chromium specs pass (76 skipped). The signed specs
  pass, run one test at a time where a file has several, except two that also fail on main 30850d62: `milestone17-mpr2` (a results marquee overflow at
  320 px) and the first test in `milestone17-iphone-refinement` (one PPV intro film is requested early).
- 22 Dec new map: `tsc` clean, unit suite and the Territory War Chromium specs pass at 320, 390 and 430 px, and with eight players.
