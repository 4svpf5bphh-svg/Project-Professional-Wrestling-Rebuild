# Milestone 16 acceptance evidence

Milestone 16 started from the released Milestone 15 merge `c8553df34784413c0c7558972c3c59b3c162a256`. The signed captures and comparative workloads use checkpoint `df23f437c86afcc4f0659a73cdebe7a999776471`. The candidate also bounds older tournament fixture reads. Draft PR #158 records the exact final SHA and its checks. The development fixtures use disposable PostgreSQL and signed browser sessions. [Draft PR](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/pull/158) · [M15 release record](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/pull/157)

## The signed seven-week journey

Two bookers and one AI promotion ran the existing weekly operator path. The bookers authorised and reviewed Gorilla calls, read certified Ringside with the providers unavailable, swiped the optional recap, and dismissed it across a reload. The recap covered one TV event, a TV event plus a PPV, and a certified dark week for both bookers with an AI broadcast. The two-human-only attempt to certify both promotions dark exposed the existing World rule that requires a promotion in the running order. The signed fixture preserves that rule.

The Crown Tag Cup certified two semifinals and a tag-title final. The Night Shift earned the vacant Crown Tag Championship through ordinary title settlement. The signed route also rejects a draw where two teams share a wrestler, so a wrestler cannot be drawn against themselves. The Crown Grand Prix used four singles wrestlers. A repeated replacement request returned its original receipt. Atlas could not replace Crown’s entrants, and Crown could no longer replace an entrant after the first certified round. All block fixtures ended in time-limit draws, leaving every entrant on three points. The declared first seed, Will Ospreay, earned a legitimate title opportunity and subsequently won the Crown World Championship in an ordinary certified match. The record book retains the block and marks the chance used. The six-entrant tests verify all 15 distinct fixtures and one appearance per entrant in each of five rounds. [Signed journey](../../tests/browser/milestone16-experience.spec.ts) · [Format tests](../../tests/milestone16-formats.test.ts)

The signed replay certified Chris Sabin's tag to Alex Shelley, Kurt Angle's two-count and AJ Styles's kickout at The Lottery, and Samoa Joe's Uranage in the title match. Ospreay escaped Joe's cover and went to the Hidden Blade for the decisive three-count. Those events came from the stored version 1 replay. They were readable while Terra and Groq were unavailable.

Crown learned from booking AJ Styles with Kurt Angle as opponents and as tag partners. The singles note moved from an early impression to established after three certified weeks. Atlas’s dossier for the same wrestler had no Crown observations. The signed Forbidden Door replay checked the joint PPV in each company’s recap, the original tag-title and guest booking paths, concurrent confirmations, request replay, and exact private creative rules. The partner’s recap excludes the anchor’s private road-agent report. [Partnership regression](../../tests/browser/milestone15-forbidden-door.spec.ts)

## Matched booking decision

The two signed runs used the same World identity, seed, show, opponent, bout and original workloads. The only booked change was authorisation of the two-minute extension.

| Certified outcome | Control | Extend a hot match |
| --- | ---: | ---: |
| Winner and finish | Will Ospreay, clean pin | Will Ospreay, clean pin |
| Bell-to-bell minutes | 18 | 20 |
| Show crowd response | 88.1 | 89.3 |
| Samoa Joe fatigue after the bout | 11.4 | 12.1 |
| Will Ospreay fatigue after the bout | 11.4 | 12.1 |

The result receipt carried the applied call with its time and fatigue consequences. A hot crowd held the separate recovery call. Focused matched cases exercise lack of time, a declining tired finish, an employed agent recovering a cold crowd, no eligible agent, and an actual two-minute cut to unallocated transitions. The tuning thresholds and seed tiebreak remain proposals for owner acceptance. [Design rules](../development/DECISIONS.md) · [Gorilla tests](../../tests/gorilla-position.test.ts)

## Verification and measurements

`workloads.json` contains the local workload measurements and matched decision record. Each size used the same signed seed, World identity, match, request sequence and release/candidate fixtures. PostgreSQL row bytes are application-serialized result rows. Physical tuple changes come from `pg_stat_user_tables` over the fixture and the same complete benchmark. These measurements describe loopback PostgreSQL. Actual billed Neon transfer and compute have yet to be measured.

| Promotions | Weekly statements | Weekly returned rows | DB result bytes M15 → M16 | Weekly API bytes | Physical inserts / updates / deletes, both versions |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 2 | 576 | 641 | 114,527 → 116,224 | 940 | 195 / 134 / 0 |
| 8 | 982 | 2,656 | 559,920 → 568,283 | 996 | 692 / 526 / 0 |
| 13 | 1,366 | 4,482 | 946,677 → 961,269 | 1,176 | 1,104 / 850 / 0 |

The published Home overview used one statement, one row and at most 2,837 PostgreSQL result bytes. Ringside used five statements, five rows and at most 3,648 bytes. The dossier used seven statements, three rows and 1,457 bytes. Their largest candidate responses were 2,624 B, 3,069 B and 2,213 B respectively. The three signed Chromium trials recorded one session request per Home load, three SQL statements per session, and zero warm JS and CSS transfer bytes. Cold gzip JavaScript was 340,520 → 344,084 bytes. CSS was 168,460 → 168,946 bytes. The test requests recorded zero provider calls. The application uses the existing Terra and Groq dispatch and retry policies.

Local verification passed the production-equivalent build and approved media checks, 1,368 unit cases and four toolkit cases. The 243 database or external-fixture unit skips were gated separately. All 249 local PostgreSQL cases and the separate 52-week test completed. Focused Chromium verified 18 existing tournament and dossier cases. The signed Milestone 16 case completed. The Milestone 15 route also passed with confirmation order reversed. The draft PR records exact final-head hosted results. [Draft PR](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/pull/158/checks)

The exact-head authentic Genesis workflow passed. It exported 643 wrestlers and 13 promotions from original main `039a76481412df289704a5710d1622dc20f74fec` and certified the first World week with two separately controlled bookers and 13 shows. [Authentic Genesis CI](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/actions/runs/46933236850)

The eight-promotion stock seed 8213 and the authentic 13-promotion seed 20261019 each certified 156 weeks on M15 and M16. The first stock pair closed at $119,540,888 and $119,407,032 with zero companies in Crisis. The first authentic pair closed at $458,364,196 and $457,950,234 with two companies in Crisis on each. The cash differences are observed replay variation. The comparison does not isolate a causal change in economy. The measurement file includes the paired checkpoints at weeks 13, 52 and 156. The candidate repeat at `df23f437` also certified both 156-week histories.

Opening 20 complete six-entrant blocks originally returned 142,039 serialized SQL bytes. The revised archive shows 20 summaries, up to five recent full draws and up to 12 record-book series. A deeper stress fixture with 200 editions returned 69,967 database bytes in seven statements. Opening one older visible draw returned 76,435 database bytes and 52,371 API bytes in seven statements. The signed 320 px test opened all 15 fixtures in one scoped request. With 20,000 extra archived tournaments in a rolled-back fixture, PostgreSQL used the archive order index and read 21 recent or 201 record-book index entries. [Archive regression](../../tests/tournament-postgres.test.ts) · [Workload data](workloads.json)

## Gameplay captures

These are signed Chromium captures, including 320, 390 and 430 px mobile widths and a 1280 px responsive viewport. The approval pack uses the existing Arena Pulse UI and media. The 320 px review caught and corrected the protection checkbox narrowing the label. Safari, WebKit and physical iPhone remain outside the observed environment.

| Gameplay | 320 px | 390 px | 430 px | 1280 px |
| --- | --- | --- | --- | --- |
| Booking audibles | [Open](screens/booking-audibles-320.png) | [Open](screens/booking-audibles-390.png) | [Open](screens/booking-audibles-430.png) | [Open](screens/booking-audibles-1280.png) |
| Certified match | [Open](screens/certified-match-320.png) | [Open](screens/certified-match-390.png) | [Open](screens/certified-match-430.png) | [Open](screens/certified-match-1280.png) |
| Offline Ringside | [Open](screens/ringside-offline-320.png) | [Open](screens/ringside-offline-390.png) | [Open](screens/ringside-offline-430.png) | [Open](screens/ringside-offline-1280.png) |
| TV and PPV recap | [Open](screens/weekly-recap-320.png) | [Open](screens/weekly-recap-390.png) | [Open](screens/weekly-recap-430.png) | [Open](screens/weekly-recap-1280.png) |
| Dark week recap | [Open](screens/dark-week-320.png) | [Open](screens/dark-week-390.png) | [Open](screens/dark-week-430.png) | [Open](screens/dark-week-1280.png) |
| Booker’s Notebook | [Open](screens/bookers-notebook-320.png) | [Open](screens/bookers-notebook-390.png) | [Open](screens/bookers-notebook-430.png) | [Open](screens/bookers-notebook-1280.png) |
| Completed tag cup | [Open](screens/tag-cup-320.png) | [Open](screens/tag-cup-390.png) | [Open](screens/tag-cup-430.png) | [Open](screens/tag-cup-1280.png) |
| Tied block standings and prize | [Open](screens/round-robin-320.png) | [Open](screens/round-robin-390.png) | [Open](screens/round-robin-430.png) | [Open](screens/round-robin-1280.png) |

[Migration and rollback procedure](migration.md)
