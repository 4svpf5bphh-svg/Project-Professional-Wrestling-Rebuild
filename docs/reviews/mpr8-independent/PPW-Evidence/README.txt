PROJECT PROFESSIONAL WRESTLING   /   PLAYTEST EVIDENCE   /   12 DEC 2026 UTC

Companion to the independent review. All data is from isolated local saves of
main 2b41bcb83faa3a1a7d9d8c6b9f3f6c642d8f6a43. Use privately for evaluation.
The names, companies and results are game content. No real-world claims.

WHAT TO OPEN
screen/   Unedited Chromium PNGs at 1 CSS pixel per pixel. The number in a
          filename is a width when it is 375, 390 or 430. rumblefull is an
          additional full-page capture. All other dimensions are in viewports.csv.
          See lean and standard for the production reset. See one, finalcast,
          guided, tickets for the forecasting decisions. See lines, crown1,
          title, settled, rush, rushnext, stale, darkOK and won for consequences.
          Unavailable remote portraits reflect browser isolation.
notes/    The five extracted results texts preserve line breaks from the UI.
          iron is the first Ironclad card, crown the launch TV show and lottery
          the title match. results.log is a fresh test run. Its multi-tier
          comparisons and indexed ledger case are fixtures, separate from play.
          test-selection.txt lists the 22 test files. build.log records web:release.
data/     CSVs use a header, UTF-8 and point decimals. All money in gameplay
          data is fictional dollars. The database and any credentials are omitted.
          Checksums cover all files except the checksum list itself.

SAVES AND METHOD
gen = world-131225. Fresh offline original-data export, 13 promotions, 643 people,
478 contracts, 60 venues, 20 markets, 26 belts, 12 teams. Imported with the
release importer. Selected Ironclad Pro in W1 and Vanguard Alliance in W4.
duo = ring-duo. Milestone 8 fixture, seed 8213, 4 companies, secondManager and
commercial true. High skills, zero injury rate, constrained venue, limited
recurring data. Used for the TV comparison, not an industry-wide forecast.
One reviewer operated both roles in each save. 5 + 6 local advances via the
manual playtest interface. No external provider or live World. Local hosts
and disposable PostgreSQL stopped after export. No token, database or production
connection is needed to inspect this material.

READING THE DATA
shows, cards, programmes, weeks and deals are selected projections of local
PostgreSQL rows. Join shows to cards using world_id and show_id. Use booking_origin
at show time. Vanguard changed hands mid-run. A and B are side identifiers.
cast_list is a flat list, not a reconstruction of team boundaries. Slot numbers
start at one. Blank raw_production is the database default Standard. TV and PPV
are audience formats. An event net already includes talent appearance fees, but
excludes recurring items. A week seal covers promotions, not a count of shows.
deals is the four relevant bids only. startWeekIndex is a zero-based terms
value. Use actual contract dates, not the requested start, to infer availability.
Programmes are end-state rows. The W1 and W2 heat readings in the review were
observed earlier. For the rival challenge use only ring-duo, PLAYER, TV, W3–6,
grouped by promotion. For the industry audit use world-131225, AI.

gen-requests and duo-requests are in completion order. weekly-work groups the
successful /api/playtest-week stages in that order. The deliberately blocked 409
is excluded. sqlChangedRows counts command rowCount for INSERT / UPDATE / DELETE /
MERGE as reported by the client. CTE writes may be hidden and one row may be
counted more than once. sqlResultBytes measures JSON.stringify(rows) as UTF-8.
bytes is the response body captured by the host. Timings end at response.end,
excluding browser render and intervals between stages. read-samples contains the
signed read loop. Take the first five cycles (i < 5), not the rate-limited probe.
postgres-windows is a manual transcription of counters obtained around three
manual advances. Values include incidental calls. WAL is write-ahead log movement,
not retained disk or network traffic. Host and database counts overlap.
viewports is one row per retained viewport name, latest capture if repeated.
Controls measured were button, a, input, select, textarea and summary elements
passing checkVisibility with nonzero height including offscreen. under44 means
the smaller dimension was below 44 CSS pixels. This is a heuristic only.

ADDITIONAL NOTES
save-a-business combines the opening export with the closing cash reading.
The first cash field is at import. ironclad-opening is a selected projection
of the offline starting roster. ironclad-quotes and field-notes collate local
observations by stage. Bare venue quotes exclude cast. The first two human
shows on Save A settled at the Standard production level. notes/projections.sql
records the select statements used to export the five primary gameplay tables.
It is included as documentation. The archive is useful without a running game.
