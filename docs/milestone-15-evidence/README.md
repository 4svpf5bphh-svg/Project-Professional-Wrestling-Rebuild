# Milestone 15 acceptance evidence

The application candidate is `cf7485c3042a2b640b086e287815745f2634742f`, based on released M14 main `3dd81f9c3b8224b7d8faf093fa9d0e116d56ff71`. The branch and draft are available for independent review. [Draft PR #157](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/pull/157)

## Signed gameplay

Crown Wrestling and Atlas Wrestling signed into separate Chromium browser contexts with the game's session and CSRF flow. Both used signed commands and the manual World Lock endpoint. W1 settled a one-way loan after a counteroffer and cancelled a separate unsigned supershow at the cutoff. The ordinary cards certified. W2 charged the guest's signed appearance and exact-match creative approval once, reduced the contracted dates and guest allowance once, and moved the negotiated $750 from the borrower to the lender. Both promotions booked their own W3 regular cards.

The W3 supershow used four authoring slots per promotion. The managers shared one slot each, explicitly approved the partner matches and agreed the running order. Each could see their private draft and the published version of the other manager's slot. A simultaneous confirmation produced one applied command and one stale command. A duplicate request returned the original receipt, and the stale manager confirmed after refreshing. The World resolved one singles cross-promotional match and one Atlas title match with a null winner. The vacant title stayed vacant and gained one applicable prestige credit. The shared event had one clearance, one resource receipt, one show receipt and one economics record. Both managers opened the certified report and saw their own event share in Business. A second signed run reversed the confirmation submission order. The partner's ordinary results and press answers remained private.

W4 certified both independent shows. A further same-year proposal was rejected. A fixture clock moved to Y2 W1 to exercise following-year eligibility with the Y1 receipt still present. The four-week journey used consecutive live gameplay on disposable PostgreSQL. The year-boundary eligibility check used that separate test clock adjustment.

The challenge earned a one-week +3% demand modifier. A missed surprise promise earned −3%. One timely PPV press reply earned a +1% modifier and an identical reply reused the answer. The editorial queue contained the two regular shows. The shared PPV used the canonical deterministic report and the existing public edition. The signed host recorded zero network requests to providers.

## Sample settlement

This signed edition drew 2,500 people and 530 PPV buys. Each partner had one financial posting for the event and paid the appearance fees on its own signed deals. The canonical venue was hired once. Performance-based event prestige rose to 1.30.

| Item | Canonical event | Crown share | Atlas share |
| --- | ---: | ---: | ---: |
| Gate revenue | $134,400 | $67,200 | $67,200 |
| Net PPV revenue | $367 | $184 | $183 |
| Venue | $8,500 | $4,250 | $4,250 |
| Production | $21,000 | $10,500 | $10,500 |
| Travel | $0 | $0 | $0 |
| Appearance fees | $7,000 | $1,750 | $5,250 |
| Net result | $98,267 | $50,884 | $47,383 |

The pre-event estimate covered the shared costs before counting revenue, then added the participating wrestlers' signed appearance fees to their responsible promotions. The fixture used a $45,000 event cap. Odd dollars in each category went to the same canonical anchor. Attendance was capacity-limited in this edition, so the sample cannot quantify an incremental media effect on gate at a sold-out venue.

## Adverse cases

- PostgreSQL rehearsed the same agreed event against newly insufficient cash, injury, retirement, expired contracts, membership revocation and an ordinary service-capacity conflict. Each case released the optional event with zero resource receipts. A zero-budget proposal, unauthorized promotion identity, AI lender and oversized loan fee were rejected.
- The signed journey exercised exact-revision approval, a signed creative-rights response, a future draft without guest access, dual control, same-year rejection, cutoff cancellation, response replay, and owner-scoped accounting and publication.
- A focused editorial fixture exercised a certified rival fact, a citation to an unpublished edition, an attempted use of the owner's own result, a duplicate media action and a failed kayfabe tease. The Dirt Sheets rumour remained speculative. The Wire printed the published 2.50-star result and applied a +1% reaction. The exposed rumour cost 1% demand. A second settlement emitted zero stories.

## Workloads

The same hosted-app benchmark used identical seed, input cards and release/candidate fixtures at 2, 8 and 13 companies. The figures include SQL statements and transaction commands during the signed operator route. Result bytes are serialized PostgreSQL rows observed by the application. Tuple counts are PostgreSQL's database-local table counters across fixture setup and the complete benchmark run. Each pair uses identical fixture setup. Measurements use PostgreSQL 16 and a loopback connection.

| Active companies | SQL statements M14 → M15 | Result rows | DB result bytes M14 → M15 | API bytes | Physical inserts / updates / deletes per run |
| ---: | ---: | ---: | ---: | ---: | --- |
| 2 | 580 → 576 | 635 | 114,388 → 114,275 | 940 | 197 / 133 / 0 on both |
| 8 | 998 → 982 | 2,656 | 559,929 → 559,922 | 996 | 692 / 526 / 0 on both |
| 13 | 1,392 → 1,366 | 4,482 | 946,947 → 946,648 | 1,176 | 1,104 / 850 / 0 on both |

One warm sample per size took 1.15 → 1.39 s, 2.28 → 2.19 s and 3.10 → 2.56 s. These timings include application and local connection overhead. Home, Business and Planner retained their starting SQL and byte counts in the opening views. Booking remained six statements with a 23-byte SQL result increase and the same API bytes. Card save remained 14 statements in the fixture. The 643-person mobile session remained within its fixed statement and byte budgets.

The driver samples `sqlChangedRows` from SQL results. It observes fewer statements after two financial writes share one CTE. The physical tuple counters still record both writes. Billed Neon transfer and compute need a separate hosted observation.

In the two-human signed fixture, the control and experimental run played identical first two weeks, including the loan and media plays. Both booked the same two W3 regular cards. The experimental run also resolved the shared PPV. Statements were 495 → 569, rows 412 → 547 and serialized DB bytes 62,600 → 95,460. Five operator requests and 953 API bytes were recorded in each case. The command-reported changed-row proxy rose from 149 to 199. The extra work includes two matches, exact title/contract checks, a single canonical economics row and two ledger allocations.

The 390 px Chromium Home comparison used three signed cold loads and three reloads. Gzip JavaScript was 339,804 → 340,519 bytes and CSS remained 168,460 bytes. Home made one three-statement session request per load in both applications. The new partnership views load on explicit navigation.

## Long-run integrity

The stock eight-company simulation and the authentic 13-company replay each certified 156 weeks. A separate 52-week run passed. The authentic replay used original main `039a76481412df289704a5710d1622dc20f74fec`, seed 20261019, 643 wrestlers and 13 companies. The repeated baseline used the same export and World identity.

| Authentic checkpoint | M14 run | M14 repeat | M15 candidate |
| --- | ---: | ---: | ---: |
| Week 13 total cash | $242,073,488 | $242,073,488 | $242,073,488 |
| Week 52 total cash | $253,332,495 | $253,332,495 | $253,332,495 |
| Week 156 total cash | $458,211,695 | $458,225,236 | $458,287,325 |

The final candidate's recorded snapshots matched the first M14 run through Week 91. The two M14 runs first differed in recorded snapshots at Week 78. The M15 closing total was 0.0165% above the first M14 run. This establishes some repeat-run variation in the released simulator and leaves exact long-term financial parity unverified. All runs completed every weekly certificate and passed the fixture's integrity assertions.

## Populated screenshots

| Scene | 320 px | 390 px | 430 px | 1280 px |
| --- | --- | --- | --- | --- |
| Shared running order and main event | [320](screenshots/supershow-card-320.png) | [390](screenshots/supershow-card-390.png) | [430](screenshots/supershow-card-430.png) | [1280](screenshots/supershow-card-1280.png) |
| Certified Ringside report | [320](screenshots/supershow-ringside-320.png) | [390](screenshots/supershow-ringside-390.png) | [430](screenshots/supershow-ringside-430.png) | [1280](screenshots/supershow-ringside-1280.png) |

The captures were taken in signed, populated Chromium contexts. Physical iPhone, Safari and billed Neon observation remain outstanding. [Counteroffer](screenshots/talent-counteroffer-390.png) · [Delivered media play](screenshots/media-delivered-390.png)

## Migration rehearsal and recovery

The application requires migrations [0186](../../db/migrations/0186_human_talent_sharing.sql), [0187](../../db/migrations/0187_strategic_media.sql) and [0188](../../db/migrations/0188_shared_supershow.sql) in that order. They create partnership, media and supershow tables and indexes. Existing contracts, title reigns, press answers, financial facts and World rows have no data conversion.

The verification workflow installs and reapplies all three migrations. A second rehearsal applied them twice in a bounded-lock transaction to a populated M14 schema exported from disposable gameplay. Identical before and after counts and hashes covered 718 contracts, 376 ledger entries, 33 reigns, 74 promotions, 64 show receipts, 10 press answers and 18 Worlds. The source snapshot was from the disposable benchmark.

For an isolated rehearsal, save the current World phase/revision and the protected counts and checksums, then use the following transaction with the explicit scratch database URL:

```sh
{
  printf "BEGIN;\nSET LOCAL lock_timeout='2s';\nSET LOCAL statement_timeout='30s';\n"
  cat db/migrations/0186_human_talent_sharing.sql \
      db/migrations/0187_strategic_media.sql \
      db/migrations/0188_shared_supershow.sql
  printf "COMMIT;\n"
} | psql "$PPW_DISPOSABLE_DATABASE_URL" -X -v ON_ERROR_STOP=1
```

Repeat the transaction and compare the same checksums and clock. A lock or statement timeout rolls back the whole batch. A previous application build can use the old paths with the empty additive schema. Once players have booked or certified partnership activity, recovery must preserve new rows and use a compatible resolver. Restore testing with active partnerships and production rollout remain separate owner-authorized work.

## Reproduce

Start with the disposable migration sequence in [WORKFLOW](../development/WORKFLOW.md). Use the same server and fixture with these variants:

```sh
node scripts/ppw.mjs playtest milestone15-forbidden-door.spec.ts
PPW_M15_REVERSE=1 node scripts/ppw.mjs playtest milestone15-forbidden-door.spec.ts
PPW_M15_ORDINARY=1 node scripts/ppw.mjs playtest milestone15-forbidden-door.spec.ts
node scripts/ppw.mjs verify postgres
node scripts/ppw.mjs verify year
```

## Checks and limits

- Local production build and approved Arena Pulse/Legends media checks passed. The scoped candidate passed the signed Chromium journey in reversed confirmation order and eight focused PostgreSQL cases. The broader local run reported 1,360 unit and four toolkit passes and 247 PostgreSQL passes before the additional media-evidence case. All three focused partnership cases passed separately.
- The local Chromium suite passed 447 cases initially. Eight Legend recording cases needed the system FFmpeg executable and all eight passed in the targeted rerun. There were 14 gated skips in the general suite, including signed and explicitly enabled recording catalogue cases. The M15 signed journey ran separately.
- Exact-application hosted verification and authentic Genesis passed. The integrated gate recorded 455 Chromium passes with 14 gated skips, 1,360 unit passes with 242 gated skips, four toolkit passes, and 248 PostgreSQL passes with zero skips. The signed journeys and 52-week certification passed. A prior hosted checkpoint failed a unit import after the Promoter Relations CSS dependency became eager. The final application lazy-loads the panel.
- A shared card starts with singles bouts and singles championships. A title winner needs valid service with the title owner. Existing medical outcomes and normal conflict recovery still apply to ordinary guest bookings. Recheck these starting limits and the financial/media tuning before release. [Design decisions](../development/DECISIONS.md)
- Production release and World Lock authorization remain with the owner.

[Hosted verification](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/actions/runs/46886421894) · [Authentic Genesis](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/actions/runs/46886412870)
