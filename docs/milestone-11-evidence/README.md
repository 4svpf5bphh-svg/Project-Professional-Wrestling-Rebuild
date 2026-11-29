# Milestone 11 — Making Stars

[Draft PR #151](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/pull/151) · [Released baseline](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/commit/c39f5531a92d6e5937c50413c33011523aed081a) · [Original premium assessment](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/blob/2678930db485f70779611af074fdb6059fcaa812/prototypes/premium-ppw/ASSESSMENT.md)

[Independent review balance correction](balance.md) compares the accepted Milestone 11 head with the revised settlement. It covers 13, 52 and 156 certified weeks, the signed development and ordinary-booking seasons, and the matched efficiency checks.

## Gameplay decisions

- Each promotion can carry three development projects, including paused ones. A promoter can revise an approach, change the mentor, pause, resume or abandon a project. Revising its approach or mentor starts a new evidence window. An eight-week review looks at the strongest qualifying opportunity from each certified week. A quiet stretch or disappointing crowd reaction leaves room for another approach.
- Mentorship uses a signed veteran or special attraction who has craft to teach and an established working relationship. A rated, well-executed bout together or against each other can add a small match-craft lesson in the existing career update. The cap is 0.025 before the career formula applies diminishing returns. One wrestler can earn at most one lesson per week across the World.
- Television uses televised matches and live angles. Proving grounds uses singles against experienced or recognisable opposition. Character development uses the wrestler's own on-air roles and the established consent workflow. Match outcomes and crowd response are shown together where the recorded side permits it.
- A public breakthrough belongs to the wrestler. It needs two well-received match weeks at the promotion within the lookback, followed by a standout closing TV or live match or one of the top two matches on a premium card. The named result appears in Ringside, the dossier and news. A one-time 1.25 recognition increase feeds the existing market valuation and offer calculations. The existing contract text, booked finish and championship rules retain their authority.
- A promoter can expressly announce an existing Backstage title opportunity using a solo promo or interview. Certification ties the announcement to the exact promise and broadcast. One public title promise can be open per promotion. The existing promise assessment handles subsequent title booking, clearance and availability. The public wire reports the opportunity and result while the medical, negotiation and trust details stay in Backstage.
- Season-end intake allows two fresh prospects within an eight-worker reserve above the Genesis target for regular talent. Legends have their existing independent arrival limit. The season-end pair covers both divisions when two places are available. Existing vacancy recovery, prospect generation, contract recruitment and retirement continue through the normal career system. AI programme selection gives development routes more weight when the company's style and roster support them.

## Persistence and ownership

Migration 0171 adds three keyed roster slots per promotion and a unique ledger index for public breakthroughs. A slot stores its approach, optional wrestler reference and up to eight compact observations. Abandoning a slot deletes it. A past observation ages out of the read view and expires from storage as newer observations arrive. The public title announcement adds a bounded broadcast reference to an existing request. The partial unique index disallows two simultaneous public title promises per promotion.

Project mutations use the existing controller, World revision, deadline and command receipt. The signed season exercises a shared performer under two owners, a concurrent private project, replay of a signed request and the project cap. Project settlement reads the current completed card in one batch for Worlds with active projects. Evidence updates happen together only when a project has a qualifying appearance. News uses the existing current-week publication and bounded previous-week lookup. The completed-show receipt and World lock govern retries. Older saves begin with empty project slots and use the recorded career history already available.

## Verification and evidence

### Signed 13-week season

Two separate managers signed into the disposable World. Crown started Will Ospreay's mentorship through the dossier. Atlas could plan its own project for the same performer without seeing Crown's plan and was denied a mutation to Crown's project. The season exercised the three-slot cap, an abandoned plan, an unused opportunity, pause and resume, and a character change negotiated after the shared agreement ended. An AI promotion booked and certified 13 shows alongside them.

| Evidence | Thoughtful development | Ordinary booking |
| --- | ---: | ---: |
| Week 1 scripted win with an unsuitable opponent | 44.5 crowd, 3.00★ | 44.5 crowd, 3.00★ |
| Week 4 scripted match outcome | Defeat, 85.4 crowd, 4.50★ | Victory, 51.7 crowd, 2.75★ |
| Week 13 overness | 67.00 | 49.92 |
| Week 13 recognition | 51.77 | 50.52 |
| Week 13 indicative weekly market value | $5,047 | $4,988 |
| Recorded breakthroughs | 1 | 0 |

At Week 5 the mentorship dossier showed four rated weeks alongside Samoa Joe. Each was recorded as a strong performance in defeat and produced a match-craft lesson. The released baseline ended the comparable booking run at 77.7523 match craft. The candidate ended at 77.7746 and retained the opening $1,250 weekly guarantee and $1,750 appearance fee. The candidate's indicative value was $4,960 after Week 1.

The title-announcement scenario began with a signed Backstage agreement. The public wire stayed empty until the assigned interview was certified. A clearance fixture attached to an actual appearance blocked the intended next card. A later certified title match fulfilled the same announcement and preserved the booked winner.

A copy of the released signed season was used for the migration rehearsal. The negotiated portable persona, prior identity, contracts, attributes and 13-match career file produced identical signed read responses after applying and replaying migration 0171. Recorded wrestler rows, 40 completed shows and 13 week seals also matched across the migration.

### Visual evidence

The evidence uses signed Chromium captures. Widths were 320, 390, 430 and 1280 pixels. The project, role and result layouts were checked at those widths. The career dossier's focus trap and the reduced-motion session were exercised. The visual comparison uses released Milestone 10 data and the candidate's certified season.


| Screen | Released baseline | Candidate |
| --- | --- | --- |
| Roster | [390px](before/roster-390.png) | [390px](after/roster-390.png) |
| Wrestler dossier | [390px](before/dossier-390.png) | [390px](after/dossier-390.png) |
| Contract workflow | [390px](before/contract-390.png) | [390px](after/contract-390.png) |
| Career history | [390px](before/career-390.png) | [390px](after/career-390.png) |
| Promoter’s Office | [390px](before/office-390.png) | [390px](after/office-390.png) |
| Talent Scout | [390px](before/scouting-390.png) | [390px](after/scouting-390.png) |
| Talent Market | [390px](before/market-390.png) | [390px](after/market-390.png) |
| Ringside | [390px](before/ringside-390.png) | [390px](after/ringside-390.png) |
| After the Bell | [390px](before/after-the-bell-390.png) | [390px](after/after-the-bell-390.png) |
| Official News | [390px](before/news-390.png) | [390px](after/news-390.png) |
| Dirt Sheets | [390px](before/dirt-sheets-390.png) | [390px](after/dirt-sheets-390.png) |
| Hot Tag | [390px](before/hot-tag-390.png) | [390px](after/hot-tag-390.png) |

- Mentorship at [320px](after/mentorship-320.png), [390px](after/mentorship-390.png), [430px](after/mentorship-430.png) and [desktop](after/mentorship-1280.png). Dossier at [320px](after/dossier-320.png), [430px](after/dossier-430.png) and [desktop](after/dossier-1280.png).
- Purchased [Results skin](purchased/cosmetic-skin.png), [TV presentation](purchased/certified-tv.png) and [animated PPV poster](purchased/certified-ppv.png).
- [Signed application review](after/signed-review.webm) of the completed season at double speed.

### Matched disposable workloads

Two repetitions per size and mode used the same seeded opening card, booking actions and certified World advance. The project variant did the same work with a television project active. The table uses medians. Rows changed are the database meter's top-level mutation counts. The elapsed times include local process contention.

| Promotions | Mode | API requests | API bytes | SQL statements | Rows returned | Rows changed | SQL result bytes | Elapsed seconds |
| ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2 | Released | 4 | 940 | 576 | 632 | 227 | 111,926 | 3.54 |
| 2 | Candidate | 4 | 940 | 576 | 632 | 227 | 111,989 | 4.67 |
| 2 | One project | 4 | 940 | 578 | 633 | 228 | 112,243 | 5.12 |
| 8 | Released | 4 | 996 | 982 | 2,623 | 828 | 546,621 | 8.03 |
| 8 | Candidate | 4 | 996 | 982 | 2,623 | 828 | 546,846 | 11.85 |
| 8 | One project | 4 | 996 | 984 | 2,624 | 829 | 547,100 | 10.94 |
| 13 | Released | 5 | 1,176 | 1,367 | 4,422 | 1,322 | 924,414 | 16.22 |
| 13 | Candidate | 5 | 1,176 | 1,367 | 4,422 | 1,322 | 924,774 | 17.32 |
| 13 | One project | 5 | 1,176 | 1,369 | 4,423 | 1,323 | 925,028 | 16.58 |

Opening an active project used seven statements in one request and returned 1,329 SQL bytes and 1,872 API bytes. Saving it used eight statements and one request. The existing 643-wrestler mobile budget passed with 15 statements, 86 result rows and 44,034 SQL result bytes across six workspaces. Provider calls were zero throughout the measured advance, signed career and visual scenarios. These figures measure disposable PostgreSQL and local traffic. Hosted Neon billing needs separate measurement. [Raw workloads](measurements)

### Browser transfer

| Build | Samples | Cold encoded JS | Cold encoded CSS | Cold JS and CSS transferred | Warm JS and CSS transferred |
| --- | ---: | ---: | ---: | ---: | ---: |
| Released | 6 | 359,319 | 123,144 | 483,063 | 0 |
| Candidate | 6 | 363,452 | 123,614 | 487,666 | 0 |

The same profile and route were used on cold and warm loads. The candidate transfer sample includes the final Scout control. [Browser samples](measurements)


### Release readiness

The application checkpoint includes the repaired Scout selector, signed verification and repeatable migration. The authoritative hosted results for the PR head are available from its checks. The 156-week balance gate uses the repository's eight-company fixture and the established injury-neutral replay. The separate signed title case exercises the medical availability branch. [Application checkpoint](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/commit/758352122d91ed770dbf384ff9b93a3e9147104e) · [PR checks](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/pull/151/checks)

Independent acceptance, physical iPhone and Safari review, and owner release authorisation are open. Local workload figures describe disposable PostgreSQL and browser transfer. The promotion and wrestler fixtures represent repeatable evidence for those paths. Longer seasons, roster strategies and territories may produce other outcomes.
