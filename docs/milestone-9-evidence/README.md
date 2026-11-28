# Milestone 9 verification

Baseline `78edf71700c8a40baff50653097890ce947c9832` is the accepted Milestone 8.5 build. The gameplay candidate is `94a00c039960ac33990ab992f40a60aecbe0cdfd`. The captures and measurements use the built PWA, signed player sessions, and disposable PostgreSQL. The two builds use the same wrestling fixtures and game seed.

## The signed business journey

In the recorded run, Crown Wrestling began with $185,000 in cash and a TV deal in its final two weeks. The owner reviewed the cash impact of the expiry, saved a $165,000 reserve, and compared ticket prices and venue costs. The owner booked the same weekly TV series twice and scheduled a separate PPV alongside Week 2 television.

| Certified event | Booking decision | Attendance | Audience | Event profit or loss |
| --- | --- | ---: | --- | ---: |
| Week 1 Ascension | Crown Pavilion, accessible tickets | 2,500 | 0.11 TV rating | +$65,600 |
| Week 2 Ascension | Metro Stadium, standard tickets | 4,684 | 0.11 TV rating | −$583,688 |
| Week 2 The Lottery | PPV at Crown Pavilion | 2,500 | 540 PPV buys | +$101,400 |

The stadium had 18,000 seats. Confirmed demand was 5,663 tickets. The certified receipt records demand of 4,896 after competition and attendance of 4,684 after the remaining attendance calculation. The venue attracted more people and its hire cost still exceeded the gate by a wide margin. After the Bell linked the owner to Finances, where the owner could review the forecast and voluntary restructuring. Crown remained active and human-managed. The owner then signed Jack’s Crematorium and could see why healthy finances were required for a move from Local to Independent. [Recorded journey](business-journey.mp4) · [Signed test](../../tests/browser/milestone9-business.spec.ts)

The separate signed season journey certified four consecutive weeks, including a dark week, a steel-cage title change, a title defence and separate TV and PPV reports in the same week. Two independently signed managers also contested the same venue. The shared World blocked advancement while one card was unfinished, preserved private cards, arbitrated the venue and published each certified result once. The cosmetic follow-up used a signed save to purchase and apply Retro Booker ’02 and reopened the Inferno PPV poster through browser reload. [Four-week test](../../tests/browser/milestone8-authenticated.spec.ts) · [Multiplayer test](../../tests/browser/milestone8-multiplayer.spec.ts) · [Cosmetic capture](cosmetic-skin-390.webp)

## Presentation review

Each 390px comparison shows the accepted build on the top row and the working Milestone 9 build on the bottom row. The stills and video come from separate signed Worlds and can show slightly different attendance and PPV figures. The gameplay recording uses a 390px Chromium touch viewport with reduced motion and starts after sign-in. The recording is sped up.

| Screens | Before and after |
| --- | --- |
| Promoter’s Office, More, Finances, Show Planner | [Compare Office and planning](compare-office.webp) |
| Booking Room, Roster, World, Contract Desk | [Compare booking and roster](compare-booking-room.webp) |
| Staff Office, Backstage, wrestler dossier, After the Bell | [Compare management and results](compare-staff.webp) |

Individual captures show [320px six-week cash outlook](six-week-outlook-320.webp), [390px Booking Room forecast](confirmed-box-office-390.webp), [390px Commercials](commercials-390.webp), [430px stadium comparison](ambitious-venue-430.webp), [430px After the Bell](after-the-bell-430.webp) and [desktop Business](business-1280.webp).

The review caught mismatched primary buttons in the Office and Planner, a long first group in More that buried Business, and a wrapped currency value at 320px. The candidate uses the Office amber for primary actions, a shared shape and focus treatment, and visible destructive styling for buyouts and restructuring. Currency values fit on one line. More brings weekly work and Business forward. Keyboard Escape returns focus to More. Booking, Business, the roster, dossiers, Staff, World, Backstage and Ringside were inspected on the working app. The shell and Business screens also assert no horizontal overflow in the captured widths.

## Matched local workloads

Each size used three sequential pairs with matching World IDs, seeds, contracted wages, commercial terms and ready cards. PostgreSQL 16.16 ran locally. SQL bytes are JSON-encoded result rows. Changed rows use the top-level PostgreSQL command tag. Protocol traffic, writes inside top-level `SELECT` statements, and actual Neon compute and transfer bills are outside these measurements.

| Companies | Advance requests | SQL statements | SQL rows returned | SQL rows changed | SQL response bytes | API response bytes | Advance wall time, baseline → candidate |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2 | 4 → 4 | 576 → 576 | 635 → 635 | 227 → 227 | 111,536 → 111,536 | 940 → 940 | 1,403 → 1,356 ms |
| 8 | 4 → 4 | 982 → 982 | 2,620 → 2,620 | 828 → 828 | 543,755 → 543,755 | 996 → 996 | 1,879 → 1,709 ms |
| 13 | 5 → 5 | 1,367 → 1,367 | 4,422 → 4,422 | 1,322 → 1,322 | 919,964 → 919,964 | 1,176 → 1,176 | 2,705 → 2,663 ms |

The candidate appends venue capacity and competitive demand to the existing event ledger entry. Timing is end-to-end on the shared workspace, and the raw repetitions show normal variance. [Baseline samples](baseline-workload.ndjson) · [Candidate samples](candidate-workload.ndjson)

| Signed workspace | Requests | SQL statements | Rows returned | SQL response bytes, baseline → candidate | API response bytes, baseline → candidate | Median API time, baseline → candidate |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Business, 2 companies | 1 | 4 | 2 | 1,511 → 2,164 | 1,680 → 2,642 | 38.9 → 40.1 ms |
| Business, 8 companies | 1 | 4 | 2 | 2,315 → 2,968 | 2,484 → 3,446 | 28.4 → 29.1 ms |
| Business, 13 companies | 1 | 4 | 2 | 2,991 → 3,644 | 3,160 → 4,122 | 26.5 → 31.3 ms |
| Business after settlement, 13 companies | 1 | 4 | 16 | 12,869 → 13,519 | 11,625 → 12,555 | 20.4 → 24.3 ms |
| Show Planner, 13 companies | 1 | 4 | 16 | 6,569 → 6,620 | 7,925 → 7,978 | 12.7 → 12.9 ms |
| Booking Room, 13 companies | 1 | 6 | 1 | 585 → 956 | 699 → 1,085 | 24.3 → 24.4 ms |

Each workspace request changed zero rows. Business adds six projected weeks using its existing four SQL statements. The certified event and signed browser workloads made zero external AI provider calls.

Three signed Chromium Home openings used one session request and three SQL statements each. The median cold display took 981 → 737 ms and warm reload took 317 → 350 ms in the local measurements. Compressed initial JS and CSS totalled 474,123 → 480,238 bytes. Warm reloads transferred zero JS and CSS bytes. [Baseline browser samples](baseline-frontend.json) · [Candidate browser samples](candidate-frontend.json)

## Verification

- The workspace passed TypeScript, the production PWA build, Legends asset verification, 1,329 unit tests and 231 disposable PostgreSQL tests. The unit invocation excluded the database-dependent cases, which ran separately.
- The local signed business scenario, four-week journey, two-manager arbitration, and cosmetic journey passed in independent host processes.
- The first local 52-week run hit its existing timeout while other checks ran. The isolated retry passed in 66 seconds and opened Year 2, Week 1 after eight promotions completed the season and annual recalibration.
- Hosted verification passed on the gameplay checkpoint. It covered the exact checkout, browser suite, signed journeys, disposable PostgreSQL, the full 52-week simulation, manual World Lock and deployment safeguards. The final 320px correction also passed the signed scenario locally. [Gameplay checkpoint workflow](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/actions/runs/46162940057)

## Decisions and release status

- The cash outlook uses existing commitments and currently planned event costs. It shows a scenario before ticket sales, appearance fees, staff production savings, travel for the cast, unagreed renewals and performance bonuses. The Booking Room resolves the additional known show costs for the booked cast. These choices keep uncertain income separate from certified results.
- Commercial offer entry rules use the existing certification evidence. Company Standing shows established annual review requirements and current market measures. Both are advisory. The resolver and deal commands retain their existing authority.
- The workspace’s original onboarding database contained active fixtures. Verification used fresh loopback databases prepared from the repository’s migration sequence. The skills and toolkit narrowed the files, commands and private logs needed for verification. The toolkit now passes the signed evidence options and reports Node’s concise test counters. The three signed suites run in separate processes because each hosted adapter caches one World configuration.
- The visual review used Chromium touch emulation and desktop layouts. Safari and physical iPhone verification remain outstanding. Independent acceptance and owner release authorisation are still required.
