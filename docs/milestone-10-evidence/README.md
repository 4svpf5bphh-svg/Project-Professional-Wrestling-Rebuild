# Milestone 10 evidence

Milestone 9 baseline `3058588ff04b9ac32d7bf429d844af80db21ee66`. Verified application commit `ba06349cee8257b7cf51a213e56dc0398c6da035`. The gameplay and screenshots use the production PWA build, signed local manager sessions, disposable PostgreSQL 16, and the same opening fixture and seed. [Draft PR #150](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/pull/150)

## A signed season

Crown Wrestling opened Ascension with Alex Shelley and Chris Sabin in a technical match. The main event was a nine-minute storyline match. Samoa Joe's foreign-object win over Will Ospreay remained exactly as scripted. The crowd response recorded heel heat and backed Ospreay in defeat. The show certified 51.1 crowd investment for the opener and 75.5 for the main event. Both matches retained their separate critic ratings.

Before the main event, Joe cut in on Ospreay and used a steel chair. Ospreay fought back and the exchange became a brawl. A separate solo promo turned AJ Styles's booking direction into reported speech. The same completed show could be read immediately with both providers unavailable. Reopening returned the original entries and made zero external provider requests. Show Planner rendered AJ Styles's storyline as a solo journey.

Crown certified both TV and the Lottery PPV in Week 2. Ospreay took the Crown World Championship at the Lottery, and the existing programme closed on the certified payoff. The report carried the previous week's match and angle into that conclusion. The crowd recorded escalation and 78.9 investment for the title match. Week 3 was dark. The manager booked another TV show in Week 4 and reached Week 5 with four weekly seals. [Recorded signed journey](certified-season.mp4)

The signed multiplayer test used separate accounts for Crown and Atlas. Each manager retained access to their own card. An unfinished booking prevented publication, and venue arbitration let both cards proceed once the alternative had been approved. The restart test separately certified finance and programme effects once. [Signed season](../../tests/browser/milestone10-fans-decide.spec.ts) · [Multiplayer](../../tests/browser/milestone8-multiplayer.spec.ts) · [Restart and settlement](../../tests/world-resolution-journey-postgres.test.ts)

## What changed on screen

Each comparison shows Milestone 9 on the top row and the verified Milestone 10 build on the bottom row. These are actual authenticated Chromium captures. The match and box office comparisons preserve the same opening fixture. Variations in certified crowd response and downstream commercial outcomes are visible.

| Screens | Evidence |
| --- | --- |
| Promoter's Office, More, cash outlook, box office | [390px comparison](office-and-business.webp) |
| Booking Room and wrestler dossier | [390px comparison](booking-and-dossier.webp) |
| Results highlights, the brawl, the solo promo, After the Bell | [390px comparison](ringside.webp) |
| Programme planning and the championship change | [390px comparison](programme-and-title.webp) |
| Official News, Dirt Sheets and Hot Tag | [390px comparison](media.webp) |
| Ringside and the championship result | [320px highlights](highlights-320.webp) · [430px title change](title-change-430.webp) · [Desktop title change](title-change-1280.webp) |
| Box office and a purchased cosmetic | [320px forecast](box-office-320.webp) · [430px forecast](box-office-430.webp) · [Retro Booker ‘02](purchased-retro-booker.webp) |

The inspected 320px, 390px and 430px results kept the headline, report link and order of the action readable. Moving the TV explanation into a disclosure kept the compact broadcast card. The cash chart uses a zero line and the same scale for positive and negative balances. Booking Room keeps airtime visible and puts profit, attendance, occupancy, break-even tickets, revenue and costs above the expandable estimate. The signed cosmetic check purchased and applied Retro Booker ‘02, then reloaded the archive with its Inferno poster. The contrast suite also covered Default, Territory TV, Fight Night and Underground Zine.

## Editorial sources and audience memory

The old highlights used the saved segment summary directly. That summary quoted the mixed dialogue and direction field and printed a numbered action list. The validated Terra response updated the full article separately. Results now compose a playable recap from the locked cast, angle outcome and action sequence. The existing Terra response can supply a concise highlight lead for an angle. Championship and medical headlines keep their verified receipts. The Week 1 Official News report added that Joe’s foreign-object finish drew heat. Hot Tag can carry different readings of the shortcut and the prospective rematch. Dirt Sheets continues to label its rumours as in-game speculation. Groq retains its existing dispatch and accepted articles retain their provenance.

Territory interest, promotion identity and market loyalty weight four crowd preferences. The resolver applies them to the existing crowd calculation, with separate signals for drama, pacing, a heel's shortcut and support for a losing underdog. The latest relevant story beat comes from the prior three weeks of indexed programme activity. The existing bounded heat and repetition summaries carry forward. Ringside continues to read up to twelve prior weeks for per-programme context. The design uses existing receipts and market rows and adds no tables, migrations, polling or ordinary workspace requests.

The TV calculation starts with a household rating and independently rounds the estimated number of viewers. The older one-decimal recording can pair a displayed 0.10 rating with a 125,000 viewer estimate. The historical rows were preserved. Current Ratings War transfers apply the same viewer change to both sides of a transfer using the established household universe. PPV continues to count buys.

## Matched workload

Each size used three interleaved baseline and candidate pairs with the same fixture IDs, seed, planned card and migrated PostgreSQL 16 schema. The tables show medians. SQL response bytes are JSON-encoded application result rows, and changed rows use PostgreSQL’s top-level command tag. Wall time includes the shared development machine and is sensitive to load. The figures describe local application traffic and processing time. Hosted Neon billing remains outside this measurement.

| Promotions | Advance requests | SQL statements | SQL rows returned | SQL rows changed | SQL result bytes, baseline → candidate | API response bytes | Advance wall time, baseline → candidate |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2 | 4 | 576 | 629 | 227 | 111,257 → 111,819 | 940 | 8,618 → 7,532 ms |
| 8 | 4 | 982 | 2,620 | 828 | 543,680 → 546,550 | 996 | 8,143 → 4,627 ms |
| 13 | 5 | 1,367 | 4,422 | 1,322 | 919,629 → 924,435 | 1,176 | 3,045 → 2,808 ms |

The 13-promotion candidate adds about 0.52% to weekly SQL response bytes through audience evidence and editorial projection. Statement, request and row counts stayed within the existing budgets. All matched advances and frontend runs recorded zero external calls in both versions. Provider fakes separately exercised the existing dispatch, failure, cache and retry limits. [Baseline workload samples](baseline-workload.ndjson) · [Candidate workload samples](candidate-workload.ndjson)

| 13-promotion workspace | API requests | SQL statements | Returned rows | SQL result bytes, baseline → candidate | API response bytes, baseline → candidate | Median API time, baseline → candidate |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Home | 1 | 3 | 3 | 1,734 → 1,734 | 1,702 → 1,702 | 176 → 263 ms |
| Business | 1 | 4 | 2 | 3,644 → 3,644 | 4,122 → 4,122 | 30 → 40 ms |
| Business after advance | 1 | 4 | 16 | 13,446 → 13,441 | 12,547 → 12,542 | 26 → 23 ms |
| Planner | 1 | 4 | 16 | 6,615 → 6,615 | 7,973 → 7,973 | 17 → 15 ms |
| Booking Room | 1 | 6 | 1 | 956 → 956 | 1,085 → 1,085 | 26 → 30 ms |

These signed workspace reads changed zero rows. Three cold Chromium Home openings transferred a median of 480,858 → 483,063 JS and CSS bytes including response headers. Warm reloads transferred zero JS and CSS bytes. Cold display took 879 → 818 ms and warm display took 266 → 288 ms. [Baseline frontend samples](baseline-frontend.json) · [Candidate frontend samples](candidate-frontend.json)

## Verification and limitations

- The application commit passed TypeScript, the production PWA build, original Legends artwork verification, 434 hosted browser checks, and 1,335 hosted unit tests. The unit run excludes disposable PostgreSQL cases. The browser run excludes signed cases without a configured test database. The hosted run enforced the exact application SHA and Manual World Lock configuration. [Application verification](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/actions/runs/46173024042)
- Local signed season, signed business, multiplayer arbitration and purchased cosmetic tests passed. The 62 browser regressions covering the affected Ringside, Ratings War and Business routes passed. The focused editorial, cache and audience suite passed all 172 checks. The disposable 13-week two-manager scenario and 52-week eight-promotion simulation passed, as did the publication restart and provider-budget retests.
- The application run reached the signed tests after the browser and unit gates. An incorrect accessibility attribute in the new Dirt Sheets assertion stopped that run. The assertion now checks the desk’s real selected state, and the corrected signed test passed locally. The final hosted pipeline is linked from the pull request.

The deterministic recap interprets supported creative directions and structured angle beats. Directions outside that vocabulary still have verified action and role context for the existing Terra request. A standalone move, kick-out, injury, crowd chant or quote requires recorded evidence. Scoring the emotional impact of a finish does not establish new match action.

The television example was investigated through the calculation and history format, using the figures from the brief. The physical iPhone screenshots and production receipts were not available in this workspace. Chromium touch emulation and desktop capture were used. Safari and physical iPhone verification remain open. Independent acceptance and owner release authorisation remain required.
