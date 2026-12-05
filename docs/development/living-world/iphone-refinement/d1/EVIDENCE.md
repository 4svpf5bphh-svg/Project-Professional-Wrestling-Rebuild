# D1 gameplay and player-experience verification

## D01 weekly Staff Meeting

The signed two-manager fixture uses an active contract discussion, employed specialists and vacant departments. The meeting groups the private conversation and evidence, preserves the matching next actions and keeps financial guidance in the agenda. The second manager sees their own workspace and is denied reads and consultation for the first manager.

- Staff Meeting with the open contract case at [320 px](staff-meeting-320.webp), [390 px](staff-meeting-390.webp), [430 px](staff-meeting-430.webp) and [1280 px](staff-meeting-1280.webp). Inspected rendered Chromium captures using 47 px top and 34 px bottom insets on mobile. The signed test verifies all five tabs fit with controls at least 44 px high and no horizontal overflow. The captures show the compact masthead, selected tab, role attribution and navigation dock.
- `npm run typecheck` and the release build with approved Legends/championship media checks passed. After the signed 320 px check exposed clipped labels, moved the Staff Office grid into the shared cascade and reran the signed test on a fresh Vite build.
- `tsx --test tests/staff-meeting-brief.test.ts tests/staff-meeting-voice.test.ts tests/staff-consultation.test.ts tests/staff-context-advice.test.ts` passed all 26.
- `tsx --test tests/staff-workspace-postgres.test.ts tests/staff-office-postgres.test.ts tests/gorilla-position-postgres.test.ts tests/backstage-staff-disagreement-postgres.test.ts` passed all five on disposable schema 0217. Existing payroll, exact buyout, delegation, privacy and query-budget assertions passed.
- Focused Chromium across Staff Office, themes, meeting voices, Gorilla, Backstage story and commitment recovery passed all 16 after updating the tab-count assertion from three to five. The consultation test verifies pending, unavailable, explicit retry, ready notes in the relevant brief, and reuse on tab return without another request.
- `playwright test --config playwright.milestone8.config.ts milestone17-iphone-refinement.spec.ts --grep 'signed Staff Meeting'` passed. The signed journey confirmed one Office read, no reading side effects when expanding or changing panes, one optional consultation request, and denied cross-promotion reads. Provider calls were disabled. No D01 migration. Next migration 0218. Exact integrated CI and owner device review remain pending.

## D06 locked Legend privacy

- Signed locked entry after crossing the hidden threshold at [320 px](legends-locked-320.webp), [390 px](legends-locked-390.webp), [430 px](legends-locked-430.webp) and [1280 px](legends-locked-1280.webp). Inspected each rendered capture for the shrouded name, static clue, layout and absence of progress or arrival metadata. The narrow capture is scrolled to the locked card.
- Typecheck, Vite build, nine domain and six disposable PostgreSQL checks passed. Both managers received identical locked data across threshold crossing. The verified debut still joins the signed talent market and reveals independently to each manager. Existing AI opportunity and sealed recruitment assertions passed.
- Signed Chromium before/after the hidden threshold passed with identical API payload, then certified debut and acknowledged reveal. The fixture captured four widths without horizontal overflow and sent zero provider requests.
- All 129 unlocked catalogue paths and eight recorded tier cases passed. The first video run lacked Playwright's expected ffmpeg executable. The recorded rerun used the system ffmpeg. The catalogue search preserves pagination, one read, the correct clue and no locked DOM identifier. Nine other Vault, login or Achievements cases passed during the subsequent focus run.
- No migration. Next migration 0218. One fewer SQL read per Vault open. No change to spending, disclosure cadence or entitlement rules. Exact integrated CI awaits the final D1 candidate.

## D02 Results and D10 recap disclosure

One timeline reveals the certified segments individually or in full. Saved progress persists per World, player and show. Own Home, recap, Tape Library and Media previews stay neutral until revealed. Other companies' published news remains available. The public opponent path uses the same timeline with the existing public data boundary. Recap takes its date from the published update and the actual show.

- Unopened at [320 px](d1-results-unopened-320.webp), [390 px](d1-results-unopened-390.webp), [430 px](d1-results-unopened-430.webp), [1280 px](d1-results-unopened-1280.webp). Four-way reveal at [320 px](d1-results-four-way-320.webp), [390 px](d1-results-four-way-390.webp), [430 px](d1-results-four-way-430.webp), [1280 px](d1-results-four-way-1280.webp). After the Bell at [320 px](d1-results-after-bell-320.webp), [390 px](d1-results-after-bell-390.webp), [430 px](d1-results-after-bell-430.webp), [1280 px](d1-results-after-bell-1280.webp). Inspected signed captures for poster containment, portrait alignment, text legibility and scroll access with mobile insets.
- Signed `milestone17-iphone-refinement.spec.ts --grep 'signed show results'` passed with deliberate release of the 4.25 match rating, winner, financial totals and crowd response, partial recovery and one available cached editorial read. The eligible request used one SQL read and no writes or provider calls. The report stays usable even if editorial is pending or inaccessible.
- Ten focused PostgreSQL cache, certified report, public opponent and cross-promotion assertions passed. The 91-case focused Chromium pass finished with 90 passes, then the one remaining spectator case passed by itself after the fixture supplied the signed revision response. The spectator still checks that filtering and re-entry avoid unnecessary Industry reads. W46 reconciliation remains with D03.

## D07 Promoter Relations

- Solo Relations at [320 px](d1-relations-320.webp), [390 px](d1-relations-390.webp), [430 px](d1-relations-430.webp) and [1280 px](d1-relations-1280.webp). Inspected the dialog within all viewports, including visible wrapped tab labels at 320 px.
- Signed `milestone15-forbidden-door.spec.ts` passed with two managers using their actual cross-promotion terms. Signed `milestone12-mobile.spec.ts --grep 'signed solo Promoter Relations'` passed with Media accessible, no empty counterpart picker and no new supershow read. The first isolation attempt used the wrong Media locator. The updated test uses the existing button. No added requests or changes to settlement.

## D09 Backstage People

- Signed directory at [320 px](d1-people-320.webp), [390 px](d1-people-390.webp), [430 px](d1-people-430.webp) and [1280 px](d1-people-1280.webp). The first visual inspection exposed white row backgrounds with pale labels. The verified captures show the corrected high-contrast rows, legible names, wrapped detail and filter selection.
- Signed `milestone12-mobile.spec.ts --grep 'signed People directory'` passed. Verified roster and staff names, existing and empty conversations, return focus and the signed search boundary. Local search and filters send no requests. The two wrestler conversations use the existing reads. Staff without history opens locally. Zero provider calls.
- Four focused PostgreSQL checks passed. The 600-person inbox stays at five SQL statements, 101 rows and 19,688 SQL result bytes. Staff data reuses the scoped inbox read. No schema change in this batch. Next migration 0218.

The previous hosted run stopped at the grouped signed visual step. Separate signed invocations now isolate each World's host configuration. Exact integrated D1 verification remains due.


## D03 and D10 confirmed annual edition poster

- The signed Week 38 annual Calendar displays The Lottery at Week 46 under its recurring Showdown series. That edition accepts optional artwork before the booking window, and a regular television slot stays distinct. Existing annual and archive read paths keep actual booked and certified dates and names. No production data was accessed.
- Signed attachment editor at [320 px](d1-annual-poster-320.webp), [390 px](d1-annual-poster-390.webp), [430 px](d1-annual-poster-430.webp) and [1280 px](d1-annual-poster-1280.webp). Inspected rendered modal fit, preview framing, readable field labels and the native file input. The fixture uses geometric test pixels for the upload.
- Both signed cases in `milestone17-ppv-posters.spec.ts` ran in separate processes. The early path verifies exact year/week/series, signed scope, idempotent replay, no card or cash change at Week 38, rename retention, reschedule cleanup, explicit removal and cancellation. Inside six weeks it books TV and PPV separately and reopens the same asset under the real booking. The existing case verifies format validation, failed upload cleanup, retry, purchased artwork, fallback, signed outcome and certified poster immutability.
- Twenty-one focused schedule and PostgreSQL cases passed, including alternate-week anchors, across-year recurrence, and precedence of booked edition names. Migration `0218_confirmed_ppv_posters.sql` was applied twice to both populated disposable databases. The next migration is 0219. Attachment metadata stays in existing private Calendar and Planner reads, artwork stays in the existing object store and delivery stays at one SQL statement. Provider requests were zero.


## D05 Tag Teams

- Signed confirmation at [320 px](d1-disband-320.webp), [390 px](d1-disband-390.webp), [430 px](d1-disband-430.webp) and [1280 px](d1-disband-1280.webp). Inspected all four for control size, confirmation copy, safe desktop and mobile placement and the visible Cancel choice.
- Signed `milestone17-iphone-refinement.spec.ts --grep 'signed tag team'` passed with both managers. Cancel restores focus without a change. Confirmation retires the team, and selecting the same partners re-forms one active identity.
- Eight focused PostgreSQL tag, title and trio cases passed, including blocked title, outstanding tournament and submitted card, replay and preserved roster contracts. The older chemistry counter can be supplemented by distinct certified matches. Historical title lineage with no verified World match remains visible as lineage. The focused three-way championship rerun confirms the old identity is reused when the pair wins a vacant title.
- The feature uses the existing signed command and active state. No migration or additional history read. Next migration 0219.


## D08 Company Standing and goals

- Standing at [320 px](d1-standing-320.webp), [390 px](d1-standing-390.webp), [430 px](d1-standing-430.webp), [1280 px](d1-standing-1280.webp). Goals at [320 px](d1-objectives-320.webp), [390 px](d1-objectives-390.webp), [430 px](d1-objectives-430.webp), [1280 px](d1-objectives-1280.webp). Inspected the rendered cards and long criteria at all four widths.
- Signed `milestone17-iphone-refinement.spec.ts --grep 'signed company objectives'` passed. Two results in the same week give one qualifying live week. Only one is regular television. The sporting period crosses Year 1 Week 50 through Year 2 Week 10. A projected 82 crowd target becomes the signed Board mandate without changing standing. The House Style save rejects totals other than 100% and an accepted blend begins its eight-week transition.
- Fifteen focused domain and PostgreSQL cases passed. Company Standing claims counts from the authoritative annual-scale predicates. Business still uses four SQL queries within its existing byte ceiling and no provider calls. No migration. Next migration 0219.


## D04 wrestling manager talent

- Signed dossier at [320 px](d1-manager-320.webp), [390 px](d1-manager-390.webp), [430 px](d1-manager-430.webp) and [1280 px](d1-manager-1280.webp). The dedicated managers use the existing initials fallback. The original-main export and rebuild catalogue audit found no duplicate canonical identities for the three named examples. Paul Heyman and Prince Nana are the two released contemporary managers.
- Signed `milestone17-wrestling-managers.spec.ts` uses the ordinary Talent Market and private signed offer. The verified fixture signed Heyman, assigned him to Samoa Joe, saw AJ Styles as a dual-role wrestler and blocked rival control. The match was rejected, certified segment evaluation used the actual manager with the existing 5-point upper bound, and the shared fee ledger charged one date and one fee for two angles. The manager selection disappears at expiry. Provider requests were zero.
- Focused PostgreSQL covered idempotent seeding, an existing dual-role alias, protection for a human offer, needs-based AI recruitment and ordinary booking and finance regressions. The two-query market budget passed after the projection was packed. Repeated migration on the authentic populated disposable World retained 643 original wrestlers, two dedicated managers, 478 original starting contracts and 643 original personas. 0219 adds columns and a seed function. Production migration remains 0217. Next migration 0220.
- Bobby Heenan joins the released catalogue as a secret Immortal manager with stable ID `legend:bobby-heenan:0`. His authored 175-angle milestone scales to 1,050 completed angles with at least 88 crowd response. The normal Year 3 and shared three-week gates apply. The stored historical fixture exercises the released catalogue, including an 87.9 reaction, a refused 95 reaction, one completed 88 reaction, certification, cooldown and replay.
- The signed fixture verifies the shrouded Vault entry, market absence, and refused offer and card purchase before debut. After the reveal, both players see the same discovery, with separate acknowledgment and ownership. One player spends 4,000 KP. The purchase persists with that owner and the identity stays shrouded in a fresh World. The same signed player recruits him on ordinary terms, assigns him as manager, books him in two angles and is prevented from using him in a match. One $5,000 manager fee and one appearance date are charged for the show. The existing $3,500 in wrestler fees still reconciles. The signed test records zero provider requests.
- The supplied WebPs match the enclosed hashes and decode at 960 × 1440 and 480 × 624. Release verification checks both files in source and the built PWA. The previous 129 Legend definitions and 142 portrait mappings compare equal to the accepted checkpoint. The approval covers the private hobby build and the source photograph's rights remain unverified. [Artwork manifest](../../../../../data/bobby-heenan-artwork-manifest.json)

### Signed Bobby Heenan captures

Chromium was verified at 320, 390, 430 and 1280 px with simulated safe-area insets on the three mobile widths. The cinematics control sits clear of the tier heading. The approved card, portrait, controls and debut date are visible in their respective views.

- Immortal reveal at [320 px](d1-heenan-reveal-320.webp), [390 px](d1-heenan-reveal-390.webp), [430 px](d1-heenan-reveal-430.webp) and [1280 px](d1-heenan-reveal-1280.webp).
- Manager dossier at [320 px](d1-heenan-dossier-320.webp), [390 px](d1-heenan-dossier-390.webp), [430 px](d1-heenan-dossier-430.webp) and [1280 px](d1-heenan-dossier-1280.webp).
- Personal collection at [320 px](d1-heenan-collection-320.webp), [390 px](d1-heenan-collection-390.webp), [430 px](d1-heenan-collection-430.webp) and [1280 px](d1-heenan-collection-1280.webp).

The release build, 50 focused unit checks and nine disposable PostgreSQL cases passed. The signed Heyman regression passed alongside the Heenan journey. The integrated verification and authentic Genesis status are recorded against the draft head. [Draft PR #167 checks](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/pull/167/checks)
- The [2/8/13 workload](../../CALIBRATION.md#d1-one-publication-workload) matches the accepted statement counts. The [matched 52-week calibration](../../CALIBRATION.md#d1-matched-authentic-season) reached the same 121 shows across 13 healthy promotions with zero debt in both runs. Both test paths verify zero provider calls.

## D11 approved artwork

- Source is the owner's `PPW_Arena_Pulse_D1_Artwork.zip`, SHA-256 `a617189d827b6cb267843ff9c407a967fc63c0efc10e2900aa5d95644edad1f8`. The exact 1254 × 1254 icon PNG is `c283b3832701605e8f2185e85353c16fd40655c52e1f66d4543f93faaf4dd8bb`. The 2172 × 724 Match PNG is `10d29f4270e19a13d96ff5f0f3092987057f540c9a5dd2e6b36d6bd66d314282`. The 2172 × 724 Angle PNG is `1293166f1f663b906b0b6bdfff1ba2a9e2cac89b3d342938887977190c2851f8`.
- `build-brand-assets.mjs` derives the 180 px Apple touch icon, 192 px and 512 px standard icons, and the opaque 512 px maskable icon. The four PNGs total 219,875 bytes. The 1440 × 480 Match and Angle WebPs total 127,704 bytes. The manifest keeps `/` and standalone mode. Shell cache v11 includes both highlight paths and all new icon outputs, uses the existing API exclusion, and clears previous static caches. The [icon proof](d1-install-icons.webp) shows the Apple, standard and circular mask results.
- Signed Match at [320 px](d1-weekly-match-320.webp), [390 px](d1-weekly-match-390.webp), [430 px](d1-weekly-match-430.webp) and [1280 px](d1-weekly-match-1280.webp). Signed Angle at [320 px](d1-weekly-angle-320.webp), [390 px](d1-weekly-angle-390.webp), [430 px](d1-weekly-angle-430.webp) and [1280 px](d1-weekly-angle-1280.webp). Reviewed both cards at each width. The second capture pass verified improved subject framing, dark text backgrounds, complete long-title wrapping, reachable show links after scrolling and no horizontal overflow.
- `milestone17-iphone-refinement.spec.ts --grep 'signed show results'` passed with both assets loaded and both existing show links visible after full reveal. The unrevealed own awards are absent, and the previous signed session and reveal progress still work across reload. Release checks verify 37 source files, 39 built media entries and 95 original approved Legend assets. The physical iPhone installed-icon review remains for the owner.
