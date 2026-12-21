# MPR13.2 Home, contracts and rivalry polish

Owner feedback 21 Dec 2026 (iPhone screenshots, Week 6). Claude sole writer on
`claude/project-thread-m6715h` from released MPR13.1 `5f92b1f7`. Presentation
only: no migration, no new queries, no new paid AI calls, no finance changes.

## Checklist

- [x] **One Right Hand voice.** The other adviser's "Syble/Brick would start
  somewhere else" second opinion no longer shows on Home or After the Bell.
  `rightHandBrief` stops attaching `secondOpinion`; the domain helper and its
  unit test remain for reference.
- [x] **Booker's Challenge only in the Booking Room, as a pop-up.** Home no
  longer shows a challenge card (it used the World week while the booking
  room used the show's week, so they disagreed). Opening a draft show offers
  that show week's challenge in a dialog: "Take the challenge" pins it to the
  card, "Not this week" leaves a small chip to reopen it. The choice is kept
  per show on the device (`localStorage ppw.bookersChallenge.<showId>`).
  Judging and the +50 KP bonus are unchanged and server-side, so a declined
  challenge that is met still pays. Browser automation does not auto-open the
  dialog unless `window.__ppwChallengePrompt` is set (see the new spec), so
  the other 160+ booking specs are not blocked.
- [x] **Contract renewals reorganised.** One "Renew <name>?" block now leads
  the contract (before Request more dates): (1) Hand it to the Talent Manager
  with four visual approach cards (Same terms, Fair market, Keep them, Save
  money), limits shown only when the approach can change pay, one "Hand to
  <manager>" button; (2) Or negotiate it yourself; (3) Or let the deal end
  (Do not renew). The separate "Offer same-terms renewal" button is removed
  when a Talent Manager exists (Same terms is an approach card); it stays for
  promotions without one. Request more dates moves below.
- [x] **Rivalry page redesign** (owner: "happy for you to take the lead").
  Compact one-line rivalry rows (faces, names, heat number and band, status)
  replace full-height cards, so five rivalries fit above the selected one.
  The selected rivalry adds a tale-of-the-tape strip (weeks, chapters,
  record, last crowd) and an always-visible "Up next" card with the suggested
  beat or booked chapter and the Book/Review button. A saved story direction
  reads as a summary with "Edit story direction" folding the form away. Plan
  drops two repeated disclaimers; History replaces 0/0/0 tiles with "No match
  between them yet". Tabs, classes and actions are unchanged. Styles in
  `apps/web/arena-pulse-rivalry.css`, loaded after the V22 creative sheet.

## Verification

- `npm run typecheck` clean.
- Full Chromium browser suite: 515 passed, 75 skipped (DB-gated), 0 failed,
  plus the new `bookers-challenge-prompt.spec.ts` (2 passed).
- Updated specs: contract delegation (approach cards), Home second opinion
  (now asserts absent), story direction reopen (fold), programme booked
  chapter selector, signed head-booker challenge step (DB-gated).

## Release

No migration. Release = merge the PR, then check the player domain serves the
new build (promote manually if it lags, as on 20 Dec).
