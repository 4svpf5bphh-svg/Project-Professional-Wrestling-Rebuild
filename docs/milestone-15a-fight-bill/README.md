# Milestone 15A Fight Bill

The owner commissioned a whole-game overhaul after the independent visual review of draft PR #152 failed. The new work starts at draft head `b68c785d8c978a3afd8f3dfef6bf01106d66730f`. The released comparison remains Milestone 11 on main, `b3c47c5812495fdf5af98501dec6266b484989cc`.

## Working creative explorations

[Signed mobile explorations](creative-explorations.webp) shows Fight Bill above Signal Room. The columns show Office, Booking, wrestler selection, certified results, Finances and the contracted dock. Both directions used the existing controls and signed Crown Wrestling fixtures at 390px. The result panels used the certified PPV on the same simulated season.

Fight Bill explored the composition of a wrestling poster, with condensed lettering, halftone, a warm fight ticket and a wide booking action. Signal Room used an image strip, a segmented mobile console, decisions ahead of identity, quieter results and an easier-to-compare financial ledger. The first two references were the fantasy football Home screen and the 5 Star Booker result. The owner then supplied the six remaining references. The fantasy football player list and two fixture-ticker states informed aligned wrestler metrics, the week matrix and the dock's low footprint. The three additional wrestling screens informed ticket edges, stronger artwork framing and the treatment of contextual decisions.

Fight Bill has the stronger wrestling identity for active events and the emotional payoff. The financial rows and compact statistical comparisons carry over from Signal Room. The shipped assets are the original PPW arena illustration, existing approved PPW art and a 39 KB Barlow Condensed ExtraBold WOFF2. The typeface is from the Google Fonts Barlow Condensed distribution and the SIL Open Font License is stored beside the font. Signal Room's Space Grotesk was used locally in the study.

## Independent review

A separate visual reviewer operated a signed, populated disposable World at 390×844 in mobile Chromium. They inspected actual scrolling, the hub, Planner, Booking, the picker, roster, Finances and Ratings War, and selected an unsaved match winner. The dock retained a 44px target and contracted from 366×63 to 320×56 in their reviewed build. The poster and financial ticket were their strongest surfaces.

The reviewer found the current card too low in the Planner, the picker and roster too tall, the Booking art clipped, and department groups slow to scan. The iteration adds a first-screen current-card ticket, moves sorting into roster refinements, consolidates casting to a monogram row and 44px dossier control, gives artwork a defined area in Booking, and adds within-hub department jumps. The reviewer saw the empty Ratings War comparison and did not certify the final visual acceptance.

## Verification status

This is a development checkpoint. The first integrated build passed the 55 targeted iPhone host and Quick Book browser checks. The signed four-week journey booked and certified four weeks, preserved the authored title change, opened the premium report and made zero provider requests. Those runs preceded the independent review corrections. Run the full gate against the posted checkpoint and publish exact-revision evidence before requesting owner acceptance.

## Signed captures

The [normal-speed mobile recording](mobile-journey.mp4) starts from a signed, pre-authenticated disposable World. It shows the dock contracting and expanding, entering the hub, opening a match and an angle, casting, roster search and Finances. The viewport sequence uses a mouse wheel for reproducible scrolling. The independent reviewer also swiped on the phone-emulated viewport.

The [before-and-after comparison](before-and-after.webp) uses the same signed Crown Wrestling play at 390px. The [workspace inventory](workspace-inventory.webp) covers supporting desks. The individual core captures are available at their recorded resolution.

| Workflow | Signed captures |
| --- | --- |
| Office and shell | [390px Office](mobile/office.webp) · [Contracted dock](mobile/office-compact-dock.webp) · [Management hub](mobile/hub.webp) · [320px](mobile/office-320x700.webp) · [430px](mobile/office-430x932.webp) · [Desktop](mobile/office-1280x900.webp) |
| Weekly booking | [Planner](mobile/planner.webp) · [Calendar](mobile/calendar.webp) · [Programmes](mobile/programmes.webp) · [Booking](mobile/booking.webp) · [Match](mobile/match-editor.webp) · [Angle](mobile/angle-editor.webp) · [Landscape](mobile/booking-730x320.webp) |
| Talent | [Wrestler picker](mobile/wrestler-picker.webp) · [Roster search](mobile/roster-filtered.webp) · [Dossier](mobile/dossier.webp) · [Career](mobile/career.webp) · [Contracts](mobile/contracts.webp) · [Staff](mobile/staff.webp) |
| Certified results | [Title change](mobile/title-change.webp) · [PPV](mobile/ppv-results.webp) · [After the Bell](mobile/after-the-bell.webp) · [Title lineage](mobile/championships.webp) |
| Business and media | [Finances](mobile/finances.webp) · [Ratings War](mobile/ratings-war.webp) · [Commercials](mobile/commercials.webp) · [Official News](mobile/official-news.webp) · [Dirt Sheets](mobile/dirt-sheets.webp) · [Hot Tag](mobile/hot-tag.webp) |
| Owned cosmetics | [Inferno event poster](mobile/owned-inferno-poster.webp) · [Retro Booker applied to the same certified PPV](mobile/owned-retro-booker.webp) |

Desktop, landscape and iPhone portrait dimensions were exercised in Chromium. Playwright WebKit installation was attempted and the browser distribution endpoints refused the download. Safari and physical iPhone behavior remain unverified.

## Matched performance

The comparison is against the former draft `b68c785d`. Each workload pair used the same seed and World ID on separate, disposable databases. The first run with different World IDs produced different row counts. Matching the IDs reproduced every settlement counter, including SQL result bytes. No provider requests occurred.

| Promotions | Advance requests | SQL statements | Rows returned | Rows changed | SQL result bytes | API response bytes |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2 | 4 | 505 | 538 | 199 | 92,472 | 877 |
| 8 | 4 | 797 | 2,084 | 709 | 429,789 | 933 |
| 13 | 4 | 1,080 | 3,481 | 1,134 | 722,977 | 1,045 |

On three matched Chromium loads, compressed initial JS and CSS including headers grew from 485,265 to 493,413 bytes. Both builds transferred zero JS and CSS bytes on warm reload. The original arena illustration is 2.2 KB uncompressed and the local font 39 KB. Home used one session call with three SQL statements. The championship desk made one call with five statements. The previous and revised builds returned identical byte counts on those reads. The first samples, collected with concurrent tasks, measured median Home display at 2,297 → 3,933 ms cold and 764 → 1,273 ms warm. These timed samples vary with browser and database load.

This stage preserves the simulation, API handlers, schema, release configuration and Manual World Lock. The scoped PR workflow verifies the candidate. Independent visual acceptance and owner release authorisation remain open.
