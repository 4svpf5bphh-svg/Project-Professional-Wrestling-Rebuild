# MPR8.4.1 · Engineering and owner review

## Ringside acceptance pack

**Genuine provider quality and acceptance remain open.** All results below are disposable synthetic HTTP replays. There was no provider dispatch, production inspection, historical rewrite or release. No raw W46 text exists here. The observed AAAAFARARAF mask means zero of four recaps retained. Neither the synthetic triggers nor successful replays establish what Sol actually wrote that week.

### Owner run

Use [classic.request.json](classic.request.json) and [lottery.request.json](lottery.request.json), once each in the authorised test playground. Each file contains the exact Chat Completions body captured and compared at the HTTP boundary. Copy both messages verbatim and use the embedded strict JSON schema including the three separate press tails, model gpt-6.1-sol, medium reasoning, store false and the file's completion ceiling. Do not use the old unstructured workshop settings. Record model, elapsed time, stop reason, provider usage including reasoning and billing tier separately. Save just the untouched assistant JSON as classic.json and lottery.json in a private local directory. A truncated response or missing slot is a failed acceptance. No automatic retry.

With migrated loopback PostgreSQL through 0241, dependencies, a built web app and Playwright installed, run from the repository root. Set PPW_M8_DATABASE_URL to a disposable loopback database named ppw_m8 or ppw_m8_* and set PPW_RINGSIDE_IMPORT to the absolute directory of those two JSON files. Use one worker process per World because the signed host pins its World.

```sh
npm run web:release
export PPW_M8_EVIDENCE="$PWD/test-results/owner-ringside"
for card in classic lottery; do
  node_modules/.bin/playwright test --config playwright.milestone8.config.ts "milestone17-mpr841-$card.spec.ts" || exit 1
done
```

Read the comparison JSON and slot screenshots there. The import substitutes only HTTP with a completed response. Usage counters on this transport are placeholders, never billing evidence. The tests check request equality, real lease and cache, sealed read, signed progressive reveal and reopen. Inspect text even on a green run. Require every valid recap retained, factual decisions, no private material, no invented lasting events, entertaining copy and substantive match coverage. Review edited text individually. A failure after publication leaves comparison evidence. Do not commit owner returns. With PPW_RINGSIDE_IMPORT unset the same commands exercise the committed examples. To re-export only the fixed synthetic fixtures run node_modules/.bin/tsx scripts/mpr841-pack.ts.

### Matched replays

Same receipts and lease against commissioned f7a507cb and candidate. Source files use .raw.json for synthetic input, .before.json for the original publication and first failed recap checks, .published.json for the new saved article and field mask. Only archive.raw.json is an exact later owner-returned Results sample from tests/mpr5b-playground-samples.test.ts. The 9.2 K transcript is unavailable. Classic reconstructs its scenario from FINDINGS. The four-match PPV uses invented durations, ratings, spots and injury absence. All fixtures seed canonical completed receipts, card sides, report facts, evidence and title contests, then use readCompletedShowView. These are controlled receipts, not stochastic resimulations. The chair DQ is explicit fixture evidence with a matching foul and actor. Normal authoring permits choosing a prop only for FOREIGN_OBJECT. No prop is inferred from a DQ alone.

| Input | v15 fields | v16 fields | Match recaps | Request bytes | Completion ceiling | Generate SQL / rows / JSON bytes | Cache SQL / rows / JSON bytes |
|---|---|---|---|---|---|---|---|
| [Classic](classic.raw.json) | AAAARAAAAARARAR | AAAAAAAAAAAAAAA | 1/5 → 5/5 plus interview | 10899 → 10992 | 3310 | 14 / 31 / 9970 | 1 / 1 / 2699 → 3885 |
| [Lottery](lottery.raw.json) | AAAAAARARAA | AAAAAAAAAAA | 2/4 → 4/4 | 9098 → 8974 | 2820 | 14 / 24 / 7339 | 1 / 1 / 2355 → 3121 |
| [Archive](archive.raw.json) | MMAAR | AAAAA | 0/1 → 1/1 | 4202 → 4161 | 1905 | 14 / 11 / 2934 | 1 / 1 / 991 → 1759 |

Generation includes allowance and fence statements, excludes transaction control. Both versions used one substituted dispatch per show. More prose increased cache bytes. Signed Lottery commentary measured one statement, one row, zero writes, 3121 SQL / 2889 HTTP bytes. Show reopen returned the identical cached article. The five-slot weekly claim test also checks concurrent work, malformed responses and repeat publication.

### Decisions

World Updating selects the configured incentive route. loadRingsideCommentary checks control, visibility, prior versions and lease. readCompletedShowView projects canonical sides and settled outcomes, narration and fallout. boundedRingsideFacts and ringsideRequestPayload feed buildIncentiveEditorialRequest on both inspection and generation. Existing conditional Gemini fallback remains on transport failure, with no additional retry or model change. Strict legacy editorial routes are separate. A single stopped choice decodes by card key to immutable slot IDs. finalizeCreativeRingside checks each field. The claim-fenced update saves the article and compact diagnostics. Viewer reads validate cached shape without regenerating. Each revealed slot gets only its own text. Opening and closing appear after the last reveal.

v15 already had the Lab's balanced word targets but made decisions optional, dropped DQ context and sent ambiguous title winner data. v16 distinguishes holder from match winner, omits title IDs and marks unknown decisive moves and multi-person falls. Marty can build legal exchanges, selling and opinion with the original lengths and current schema. The certified-action option was not a global switch for Sol. Its bookend check remains explicit. Actual false positives included a dropkick listed elsewhere, a dive, a powerbomb, hot-tag phrasing and the Lab's combined kickout versus the database's adjacent signature and near fall. Mask letters after the first three fields are headline/recap pairs. Uppercase rule letters mean engine copy, lowercase edited copy, A unchanged, C typography. A bounded second string identifies the first failed recap check. No rejected text enters operational storage. A separable material error can keep an independently checked lead of at least 40 words and half the original, with a rechecked decision if needed. Short fragments are replaced. Natural-language rules remain fallible.

Checkpoint tests passed 191 focused cases with disposable PG plus three new semantic cases. Signed Chromium passed classic, archive and Lottery at 320/390/430 with a fresh worker for Lottery after reproducing host pinning. Remaining phone changes and integrated checks follow.
