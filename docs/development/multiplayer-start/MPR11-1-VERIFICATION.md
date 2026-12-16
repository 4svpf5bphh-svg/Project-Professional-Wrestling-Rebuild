# MPR11.1 verification

Application baseline `392384c8ea92b853f0f0a303596dadc52faccbf1`. Owner launch checkpoint `32c076e103c99106f14b6d157a3cafc857499f78`.

Milestone 1 adds Best opportunities ahead of pagination, signed foundation preparation with optional read-only dossier previews, and show obligations from the World calendar. PostgreSQL 16 ran locally with repository migrations. The authentic fixture comes from original-main `039a76481412df289704a5710d1622dc20f74fec`, seed `20261019`. TypeScript and the release build passed. Matched mobile, SQL and final CI evidence follow the integrated checkpoint.

## Implementation and regression coverage

1. **Talent Market** ranks by signing-week eligibility and the manager's own pending offers, then existing interest, popularity, name and stable ID. PostgreSQL covers mixed eligibility across two pages, no duplicate or missing IDs, and a filter with no eligible talent. The original explicit Interest sort remains available.
2. **Founding preparation** joins a fresh founder after their name is saved and keeps the explicit join fallback for resume or retry. Both signed managers preview real dossier data before signing and see the sealed bids pending on Home. PostgreSQL covers opening Week 1 when a founder skips the favour, distinct assistant pools, replay, and three later manager seats.
3. **Home** distinguishes competitive TV and live obligations, scheduled off weeks, planned cards and published reports. The server uses the same calendar off-week rule as Week Lock. The premium-only, TV slot and fortnightly PostgreSQL checks passed.
4. **Media** opens the latest published edition. The week picker requests one selected edition and desk. Pages carry at most 16 stories, in stable order. The 20-season PostgreSQL fixture opens Year 1 Week 52, pages through 33 stories without duplication, and preserves the empty Year 2 Week 1 edition. Promoter reply context and the owner’s spoiler boundary remain tied to the selected edition.
5. **Fallback prose** rotates advice about the same actionable facts, keeps urgent risks in view, and uses different premise groups in consecutive Dirt Sheets editions. Certified results use one interference and title consequence per match article. Tests cover both assistants across three weeks, deterministic reload and a title defence with a successful run-in.
6. **Competition** puts active human managers first, with a full-name selector when several are available. Solo managers retain the closest AI comparison. The comparison displays certified public form and treats live results without TV figures separately from TV and PPV. PostgreSQL covers one, two and five managers, an inactive seat, and a provisional result without a publication record.

## Run-in compatibility

| Booking | Supported result |
|---|---|
| Standard or Hardcore / No DQ, singles or tag, with a winning side | Save and reopen retain the authored run-in. A successful spot can make the finish protected while retaining the winner. A thwarted spot leaves the original decision. Medical stoppage or unavailable talent can abort the spot. |
| No-winner finish | Existing validation disallows a run-in. The finish change explains the removal and requires confirmation. |
| Steel Cage, Ladder, TLC, Tables, Falls Count Anywhere, Last Man Standing, Casket, I Quit, and other special stipulations | Existing validation and scoring permit run-ins only under Standard and Hardcore. The editor explains the restriction and confirms before removing the booked spot. Participants and winner stay selected. |
| Multi-side or larger team formats | The existing scoring layouts reserve run-ins for singles and tag. The card editor does not offer the unsupported action. |

The trace covered editor transitions, canonical save/reopen, roster and winner validation, post-medical resolution and certified Results. The assignment retains original simulation rules.

## Matched measurements

The market comparison used the same signed Northstar Pro fixture in Preparation Week 1. Explicit Interest put Xelhua first, followed by 11 inaccessible exclusives from Mason Rook to Myles Borne. It returned 17 inaccessible people on the first page of 25. Best opportunities returned 25 approachable people in the same fixture.

| Market measure | Baseline | Candidate |
|---|---:|---:|
| SQL statements | 2 | 2 |
| SQL result rows including one lookahead | 27 | 27 |
| SQL result JSON bytes | 17,292 | 17,473 |
| Directory response JSON bytes | 27,614 | 28,192 |

The candidate returns different people on the first page. These are local PostgreSQL and JSON measurements. Neon billing was outside this run.

Week 6 measurements use a single copy of the signed two-founder World immediately after Week 6 published. Both revisions read the same records. The original Wire snapshot included Official and Dirt stories across weeks. The candidate request returned the selected week's Official desk.

| Week 6 read | Baseline SQL statements / rows / JSON bytes | Candidate SQL statements / rows / JSON bytes | Response JSON bytes |
|---|---:|---:|---:|
| Media | 5 / 123 / 73,848 | 5 / 12 / 7,752 | 70,594 → 7,570 |
| World Hub | 4 / 51 / 16,558 | 4 / 51 / 17,658 | 15,755 → 16,312 |

The Wire starts with 9 selected stories, down from 110 returned in the original snapshot. A historical edition or another page is read on demand. The public competitor projection adds published form and delivery evidence in the existing World Hub reads. Local elapsed times vary with concurrent checks, so the claims above use statements, rows and serialized bytes.

## Signed browser and test evidence

The two-founder signed Chromium journey passed at 320 and 430 CSS pixels. It covered setup, guest preview and signing, competing broadcaster bids, the first TV and live obligations, a fortnightly off week, six certified player shows, the Week 6 Wire and Week 1 archive, and the losing founder's Week 7 bid and first certified TV rating in Week 9. Both Ready commands left the World week unchanged. The disposable host observed zero server-side provider requests.

The separate signed promoter exchange passed at 390 CSS pixels. Both managers saw the published reply and its parent. The reply disclosure measured at least 44 × 44 CSS pixels and remained actionable. Media and championship extent checks used 320 and 390 CSS pixels. The combined focused run passed 165 tests. The multi-manager selector keeps keyboard focus while switching between all four rival promotions at 320 CSS pixels. TypeScript and the release build ran locally, and the build verified the existing approved media and portraits.

- [Preparation at 430 px](mpr11-1-screens/preparation-430.png)
- [Market at 320 px](mpr11-1-screens/market-320.png)
- [Week 1 television obligation at 320 px](mpr11-1-screens/week-one-home-320.png)
- [Week 1 live obligation at 430 px](mpr11-1-screens/week-one-home-430.png)
- [Certified Results at 390 px](mpr11-1-screens/results-390.png)

Local captures use Linux Chromium with mobile viewport and touch emulation. Physical iPhone Safari, PWA installation and the private portrait import were outside this assignment's verification. The owner retains review and beta launch authority.

### Matched mobile newsroom

| Viewport width | Baseline Wire height | Candidate Wire height |
|---|---:|---:|
| 320 px | 23,691 px | 2,988 px |
| 390 px | 20,922 px | 2,846 px |
| 430 px | 19,796 px | 2,763 px |

The cold newsroom opened with three authenticated HTTP requests at each width, including the session and Industry Hub. The two workspace responses at 390 px fell from 86,349 to 23,882 JSON bytes. Opening Week 1 cost one additional request and 14,714 JSON bytes on this fixture. The measured Wire, Industry, Market and Results views had zero horizontal overflow. Chromium reported intermittent script-fetch messages on the local HTTPS fixture and four blocked outbound resource requests on the Market capture.

- [Week 6 Wire at 390 px](mpr11-1-screens/news-390.png)
- [Week 1 archive at 320 px](mpr11-1-screens/media-week-one-archive-320.png)
- [Human rivalry at 390 px](mpr11-1-screens/industry-390.png)

### Hosted fixture correction

The earlier authentic Genesis run stopped in the suspension regression when `WRESTLER_UNAVAILABLE` blocked certification. The synthetic fixture booked the same pair in both future cards. The revised fixture pre-confirms Week 3 and Week 5 with distinct eligible casts and still checks that the departing manager's existing cards certify across the intervening off week. All three invitation and suspension regressions passed on disposable PostgreSQL with the genuine import. The existing authentic workflow now triggers when this test changes.

The final local signed journey passed with an additional Crown Pro off-air reveal. The match was hidden until the manager selected Reveal next segment. [Off-air reveal at 430 px](mpr11-1-screens/revealed-live-results-430.png).

The hosted signed WebKit Results fixture exposed a published recap that said “Gunther kept the title” alongside a redundant certified line. The rendering correction preserves published paragraphs verbatim and adds a separate certified note only for outcomes the recap omits. The focused fallback and Results checks cover both cases.

The broader hosted smoke suite still expected a Media archive button. The 320 and 390 px tests now use the native disclosure's accessible label, verify focus stays in the workspace as the edition loads, then open the archive with Enter and Tab into the year field. Both widths passed locally. A separate 77-case Chromium compatibility run passed across World News, the archive, World Hub, the MPR10 player experience and Ringside.
