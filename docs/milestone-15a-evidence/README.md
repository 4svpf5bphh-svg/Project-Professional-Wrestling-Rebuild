# Milestone 15A evidence

## Released Milestone 11 baseline

GitHub main was `b3c47c5812495fdf5af98501dec6266b484989cc`. The production PWA was built from that commit and run against signed, disposable PostgreSQL. The existing Crown Wrestling fixture carried a title programme, an appearance commitment and a commercial market. Its four-week run confirmed the scheduled cards and opened the certified PPV. Chromium emulated touch input at 390px. The original premium assessment at `2678930db485f70779611af074fdb6059fcaa812` was read alongside the live flows.

| Player perspective | Finding | Design consequence |
| --- | --- | --- |
| First session | PPW announces three identities in the first screenful: the shell, the promotion panel and the next show. The show is the first playable decision, but it reads as a small status card. | Give the next event the visual lead and put a short promotion and week signature beside it. |
| Returning promoter | The previous show sits below the event identity, action list and a second event module. More exposes related destinations in a long scrolling directory. | Elevate the decision or published report pertinent to this week. Make More scan by department and keep direct routes. |
| Weekly mobile play | Booking asks players to scroll past a box-office panel and talent fee summary before reaching casting. The dossier can show six similarly weighted actions before the career tabs. | Put creative actions ahead of supporting economics. Preserve detail behind labelled disclosures and group related wrestler actions. |
| Wrestling fan | The certified PPV's event switcher, report switcher, certification strip and performance panel collectively outweigh its best moment. | Establish one event header and give verified highlights editorial prominence. Keep the running order and analysis accessible immediately. |
| Paying player | Promotion treatments, navy gradients, purple panels, gold actions, cyan actions and the messenger shell compete for visual authority. At phone width many labels shrink while containers stay large. | Use shared type, spacing and controls. Reserve branded surfaces for the event, wrestler or owned cosmetic they represent. |

The baseline has strengths worth keeping. A direct Office action opens the weekly card. Compact pop-outs preserve detailed creative control. Certified reports and forecasts carry real game facts. Account and show-specific cosmetics supply their own artwork. Browser history restores scoped show context.

## Design exploration and decision

Both explorations ran on the signed Milestone 11 application. They used the same Office, booking card, dossier and certified PPV, with CSS changed in the browser. The top row explores an event programme with light paper, editorial serif headlines and an early event lead. The bottom row explores a continuous dark broadcast desk with a paper booking decision, strong event type, and a fixed reading order for management. The print treatment made the event immediate. Its light surfaces needed additional work for management text and existing cosmetics. The broadcast treatment scaled to editors and the report without losing the distinction between a task and a live event. The prototype also exposed the risk of squeezing prestige and the promotion name into a narrow row. The application gives the name and crest room to wrap. [Working explorations](working-explorations.webp)

The [programme stylesheet](exploration-programme.css) and [broadcast stylesheet](exploration-broadcast.css) can be applied with Playwright’s `page.addStyleTag` to the same signed Milestone 11 routes. Each uses the app’s real controls and current promotion data.

The implementation moves the Office decision above its promotion and activity sections, keeps owned opening packages with the show list, and uses approved artwork for the current event. Booking places casting and the run sheet ahead of cost details. A populated, editable mobile card keeps its save and confirmation actions near the dock. Dossiers make booking the leading action when eligible and keep contracts, Backstage and development within reach. Programmes show the cast and story name before mechanical detail. Ringside leads with the actual event and its certified moments. It retains the existing production figures, reports, press and follow-up. Finances presents the cash position as a register with forecast assumptions available below.

## Visual inventory

The comparisons show the released Milestone 11 build above the Milestone 15A application commit `ba47a7ea29d007751913afe304a9785853b2462d`. The wide and narrow pairs show the baseline on the left. Both applications opened the same signed World after four certified weeks. The sequence used Chromium at 320px, 390px, 430px and 1280px. All images show the running game.

| Workspace | Screens in order |
| --- | --- |
| Weekly preparation | Sign-in, Office, More, Booking Room, Show Planner. [390px comparison](weekly-office.webp) |
| Show night | Results archive, Ringside, Programmes, Showtime. [390px comparison](weekly-results.webp) |
| Talent | Roster, dossier, Talent Market, contracts, Backstage. [390px comparison](talent.webp) |
| Titles and relationships | Championships, tournaments, tag teams, stables, working connections. [390px comparison](titles-and-teams.webp) |
| Commercial | Business, finances, commercial agreements, event accounts, Ratings War. [390px comparison](commercial.webp) |
| Operations | Calendar, Staff Office, company standing, financial activity, territories, Control Room. [390px comparison](operations.webp) |
| Industry and media | Industry, Official News and Hot Tag entry, promotions, broadcasts, records. [390px comparison](world-and-news.webp) |
| Industry history | Hall of Fame, annual awards, World Moments. [390px comparison](world-history.webp) |
| Player expression | Achievements and Promoter Prestige, Legends Vault, collection, Kayfabe Points and cosmetic entry. [390px comparison](collections.webp) |
| Office widths | [320px](home-320.webp) · [430px](home-430.webp) · [1280px](home-1280.webp) |
| Show Planner widths | [320px](planner-320.webp) · [430px](planner-430.webp) · [1280px](planner-1280.webp) |
| Ringside widths | [320px](ringside-320.webp) · [430px](ringside-430.webp) · [1280px](ringside-1280.webp) |

Promotion claim, owner naming and first-show guidance use the access shell. Match and angle editors, talent selectors and reorder controls are part of the Booking Room. Persona, development projects, mentorship and availability open within the dossier or the relevant management action. Talent Scout and Gorilla have contextual Staff Office and card entry points. Dirt Sheets and Hot Tag are editions inside the news and result workflow. After the Bell is a report tab. Settings are presented with their owner scopes in account, business, wallet or operator controls. The backstage conversation intentionally uses the established light phone treatment for message reading. The operator screens retain their diagnostic controls and role boundaries.

## Critical review after implementation

| Finding from the signed review | Correction or remaining issue |
| --- | --- |
| The forecast could still put save and confirmation below the screen on a populated card. | The mobile action rail is sticky when the card has a match and can be edited. Empty cards and desktop keep it in document order. The 320px Quick Book regression checks that the rail enters the viewport and has a 44px save control. |
| Dossier shortcuts and programme tabs could still compete visually with the leading action. | Booking is filled when it is available. Related dossier actions read as links. The current Programme tab uses the shared selected treatment. |
| The roster filter strip retained mismatched chip borders and colours. | The search surfaces share sizing, border and pressed-state tokens. |
| Established result skins and the private messenger have strong presentation identities of their own. | Their CSS remains scoped. Wide names, early load states and existing images still deserve physical iPhone inspection. |
| Secondary workspaces retain some historical presentation, especially inside Operator, staff and long commercial forms. | Their shell and common controls are shared. Distinct operator and cosmetics treatments remain visible. Independent review should judge the resulting consistency across these workspaces. |

Opening Contracts inside a dossier also moved focus to the page after replacing its controls. The follow-up keeps keyboard focus in the dialog, labels the close action accurately and restores roster focus on Escape.

This review was a separate read-through of the signed game and visual inventory by the implementation agent. The independent ChatGPT review and owner acceptance remain open.

## Actual play

The [mobile recording](office-to-ringside.mp4) starts at the signed Office at 390px and shows Crown book, save and confirm matches, certify four consecutive weeks, and open its PPV Ringside report and After the Bell. Week 2 certified Crown's TV and PPV, and Week 3 was dark. The recording is accelerated and starts after sign-in. The matched new-player run at 320px used the actual owner naming, World membership, promotion claim and first-show workflow. [First show](first-show-320.webp)

The signed business journey compared a modest gate with an ambitious loss, then checked certified profitability, existing venue and ticket choices, and a purchased results skin with its assigned PPV poster. The signed audience season confirmed a foreign-object finish, a scripted interruption and brawl, a solo programme and a championship change. The signed career run played 13 weeks with visible project and mentorship evidence. The signed title-promise scenario passed through the existing medical delay and later fulfilment. The signed two-manager scenario verified independently owned cards, venue arbitration and certified reporting. [Venue risk](box-office-risk-430.webp) · [Title change](championship-430.webp) · [Dirt Sheets](dirt-sheets-390.webp) · [Hot Tag](hot-tag-390.webp)

An additional signed 390px journey booked a triple threat and a singles match, selected Will Ospreay by submission, moved the triple threat to the opening slot with the keyboard and dismissed the unsaved navigation prompt. The saved card retained the three sides and authored finish. The manually certified show loaded immediately through its Office result link. [Triple-threat review](triple-threat-review.webp) · [Certified result](triple-threat-results.webp)

## Interaction and workload

Three Chromium measurements of each action used the same signed, established save and a 390px viewport. Taps exclude typing. The timings include actual browser interaction and real local HTTP, and were affected by other workloads on the machine.

| Task | Taps | Screen transitions, including dialogs | API requests | Median baseline → candidate |
| --- | ---: | ---: | ---: | ---: |
| Office to Add match | 1 | 1 | 1 | 431 → 397 ms |
| Roster search to focused contract | 4 | 3 | 3 | 1,494 → 3,062 ms |
| Office to certified highlights | 1 | 1 | 2 | 868 → 381 ms |

The Add match control moved from 142px below the usable viewport to fully visible on card entry. The highlights heading moved from 526px to 399px from the top of the screen. The signed single-match task took eight interactions through confirmation on both builds. In the paired recheck, it took 2,235 → 1,897 ms. These tested routes did not reach the proposed 20% tap reduction. The reduced-load repeat in reverse build order measured 101 → 180 ms for booking entry, 537 → 616 ms for the wrestler action and 119 → 145 ms for results. The wrestler action took longer in both sets. The measured routing times do not establish an overall latency improvement. [Baseline interactions](baseline-ux.json) · [Candidate interactions](final-ux.json) · [Reduced-load baseline](baseline-ux-quiet.json) · [Reduced-load candidate](final-ux-quiet.json)

Three matched pairs at each World size used the established workload fixture. Counts are medians. Returned bytes are encoded application rows, changed rows use PostgreSQL command tags and API bytes are response bodies. Provider requests were zero. The unchanged server paths produced the same settlement request, statement, row and byte counts at every size.

| Promotions | Advance API requests | SQL statements | Rows returned | Rows changed | SQL result bytes | API response bytes | Median baseline → candidate |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2 | 4 | 505 | 532 | 199 | 92,182 | 877 | 7,126 → 6,499 ms |
| 8 | 4 | 797 | 2,084 | 709 | 429,701 | 933 | 17,501 → 12,270 ms |
| 13 | 4 | 1,080 | 3,481 | 1,134 | 722,564 | 1,045 | 12,834 → 9,815 ms |

The final 390px frontend benchmark transferred 487,666 → 485,265 bytes of initial compressed JS and CSS including headers. A warm reload transferred zero JS and CSS bytes on both builds. These totals cover scripts and styles. The event lead uses the existing approximately 5 KB SVG for the signed fixture’s show. Median cold Home display took 1,488 → 1,857 ms and warm display took 407 → 1,132 ms in these shared-runner samples. Home used one request and three SQL statements, and opening the Booking Room used one request and six statements. SQL and API result sizes matched in those two reads. Local execution time varies with shared machine load. Operating cost was assessed through application counters. [Baseline workload](baseline-workload.ndjson) · [Candidate workload](candidate-workload.ndjson) · [Baseline frontend](baseline-frontend.json) · [Candidate frontend](candidate-frontend.json)

## Verification and acceptance

- Application code checkpoint `b07592f443c68eb45edfefd0ea194237d80d34d2` passed TypeScript, the production PWA build, original Legends verification, and the focused mobile Booking, Staff Office and dossier contract checks. The PWA manifest and service worker regression separately passed after the intentional theme-colour assertion update.
- The final local Chromium suite passed all 434 runnable browser regressions. Nine fixture-gated cases are skipped by the standard configuration. The required signed scenarios ran separately on disposable PostgreSQL.
- Local unit verification passed 1,336 tests with 227 PostgreSQL-dependent cases skipped by the unit configuration. The separate integration suite passed all 232 tests. The first annual run published Week 52 after the runner’s 420-second limit and was recorded as a timeout. The reduced-load rerun passed the original 52-week test in 156 seconds and certified eight promotions through the annual recalibration.
- Hosted verification passed on exact candidate `c3ce886e3e110cb1f2ae226ae7d851749c912ea9`. It verified the exact checkout, release safeguards, build and artwork, full browser and unit suites, signed gameplay, disposable PostgreSQL, multiplayer and mixed-World checks, and the full 52-week World. The final evidence commit changes documentation and evidence files. [Passing hosted verification](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/actions/runs/46249210667)
- The earlier application checkpoint `ba47a7ea29d007751913afe304a9785853b2462d` passed the hosted full browser step. Its signed local captures include new-player onboarding, four certified weeks, business and audience, the 13-week career journey, the title promise and multiplayer arbitration. The final change restores a dialog's keyboard focus and has a dedicated browser regression. [Earlier hosted verification](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/actions/runs/46248442870)
- In signed Chromium, the Office, Booking and Roster had zero horizontal overflow at 125% text size across 320px and 430px portrait and 730×320 landscape. The development reference confirmed 44px actions, disclosure, dialog dismissal and focus return. Its HTML is absent from the production bundle.
- Motion-enabled and reduced-motion presentation, all five results presentation choices, existing TV packages and Staff Office themes are covered by the existing browser regressions. Copyright and related commercial reuse rights for existing portraits and Legend source photographs still require the owner’s separate review.
- Safari and physical iPhone were unavailable in this environment. This evidence uses Chromium touch emulation, keyboard and desktop-width captures. Independent quality scoring and owner release approval remain open. No progression or settlement implementation changed.
