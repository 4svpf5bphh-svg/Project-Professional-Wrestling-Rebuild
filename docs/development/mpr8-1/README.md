# MPR8.1 visual comparison and reliability evidence

The ten sheets contain 35 comparisons. Open an image at its original size to read the text. Each row shows the [approved HTML](../mpr8/DESIGNS.md), released MPR8 (`2b41bcb83faa3a1a7d9d8c6b9f3f6c642d8f6a43`) and this candidate. All three columns use 390 × 844 CSS pixels. The application columns are authenticated Chromium sessions on separate builds with the same disposable PostgreSQL 16 fixture. Native demo data stays in the first column.

The comparison follows each content region, so scroll offsets differ when a section moved. The prototype lacks an empty Booking Room and the original audience gauge. Those rows show its default screen for context. The approved amendments preserve the live gauge, hero art, three-step wizard and existing navigation. The mobile shell remains centred on desktop. External portraits were unavailable in the isolated captures. Initials show the fallback, while bundled art, belts, logos and Brick are visible. No new artwork was created.

## Inspected screens

| Sheet | Finding and disposition |
| --- | --- |
| [01 Booking Room](evidence/01.webp) | The event, airtime and tools now precede a programme starter. Three authored slots include a linked assault. The grip, two move buttons and expand control take more room than a demo ticket. Save and Review sit beneath the order so neither overlays a movable row. The empty draft shows cached advice when available. |
| [02 Wrestler Dossier](evidence/02.webp) | The shorter identity block retains the champion strip and three actions. The gold ring and three meters follow In the picture. Career puts recent form and the active project first. This first-week wrestler has no certified record yet. Missing age is disclosed in the timeline. Character groups styles, moves and manager controls. Contract separates signed exposure from renewal estimates. |
| [03 Living Locker Room](evidence/03.webp) | The real Backstage image, Inbox, People, Promises and Locker Room remain. An outstanding request, published briefing, signed working ties, projects and commitments replace the two-list view. Influence uses professional evidence. The two promise filters now share the row equally. Narrow devices fit all four workspace labels. |
| [04 Talent Market](evidence/04.webp) | Recruitment uses cash, guarantees or remaining wage room, and signed exposure. Search, sort, active refinements and paging stay available. The first candidate is visible above navigation. Interest and value share a wrapping line. The signed 390px proposal drops from 5,971 to 2,388px of document height. Contract family and date rules are readable separately. The full editor retains seven roles and advanced terms. |
| [05 Home and Right Hand](evidence/05.webp) | The event hero and Brick briefing precede three decision groups. Alternative links do not increase counts. The first-week fixture has no settled results to reveal. The existing crest, championship, programme, readiness and cash remain in the dashboard. |
| [06 Competitive Industry](evidence/06.webp) | The public landscape compares real reach and published form. No certified crowd score is shown as a dash. The challenge is in Ratings War under the owner amendment. The former three-column layout broke Atlas Wrestling mid-word even with pop-outs. Full-width selectors now stack above Preview invitation. |
| [07 Touring Strategy](evidence/07.webp) | Territory context stays visible. The four-week request supplies route totals, dates, venue, estimated appearance costs, attendance and break-even. The first date opens for inspection. Three routes × three demand scenarios use the existing forecast. Planner retains control. |
| [08 Production and Investment](evidence/08.webp) | Overview, Spending and Investment retain the financial position. The production comparison requests an actual draft and names the venue, ticket strategy and saved level. The quote is before cast, staff and rival adjustments. The producer comparison remains separate. No extrapolation from a historic receipt. |
| [09 Commercial Negotiations](evidence/09.webp) | Network and sponsor cards retain branding, performance and conditions. Next-term rows compare weekly guarantees and timing. The confirmation names the partner and explains sealing. The signed journey cancels a network bid, sends one sponsor bid and checks expiry. |
| [10 Career Development and Dojo](evidence/10.webp) | Active and paused projects have portraits, eight-week evidence and Review project actions. Empty weeks carry no invented results. The status stays on one line at 320px. The Dojo shows a real trainer, capacity, stipend, lessons and match weeks. A new prospect cannot graduate yet. The existing adviser supplies no distinct development-note category. No new advice request was introduced. |

## Reproduction and bounds

Use the repository toolkit with migrated loopback-only PostgreSQL. The matched state uses `seedFidelityWorld`, `saveComparisonCard` and `seedCommercialReview` from [the fixtures](../../../tests/fixtures). Open the sponsor and network review after the booking comparison. The signed host blocks server-side external requests. The captures use reduced motion and disabled screenshot animations. The 320, 390, 430 and 1280px sweeps checked document width and included the dossier, Backstage, Finance, commercial and development tabs. Physical iPhone and owner aesthetic acceptance remain separate.

- `milestone17-mpr81-visual.spec.ts` checks tab changes, label fit, a working tie, project status, placement and reload, Plan, Delegate, programme starter, stable ticket images, linked moves, review without submission, save and reopen. Chromium uses native touch input and WebKit uses tap controls.
- `milestone17-mpr8-competitive.spec.ts` exercises invitations and acceptance, selector geometry, privacy, the market and skeletons. `milestone17-mpr81-private.spec.ts` covers saved character edits, quote changes, two stale revisions, lost receipt, retained terms, one stored offer, lost eligibility and commercial decisions.
- Run `milestone17-mpr81-production.spec.ts` separately with each of `--grep LEAN`, `--grep STANDARD` and `--grep PREMIUM` using `playwright.milestone8.config.ts`. The same TV inputs quoted and settled at $25,118, $29,550 and $35,460. Invalid levels were refused and omitted legacy input retained the saved choice. No formula, migration or repricing change.
- The signed manager test scopes Dossier to the named candidate. The checkpoint run [49005226267](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/actions/runs/49005226267) passed WebKit but found two matching manager buttons in Chromium after market actions became visible on closed cards. Both manager identities still require the correct heading and skill.

## Matched signed traffic

One local journey per build, same sequence and fixture. Measurements come from `startMilestone8Host.samples`. Each cell is **HTTP requests / SQL statements / SQL result rows / SQL result JSON bytes / response bytes**. The final column counts changed rows observed by the host on both builds. No latency or billing conclusion follows from local runs. Measurements cover application traffic, excluding static assets and the fixture seed.

| Action | MPR8 | MPR8.1 | Rows changed |
| --- | --- | --- | --- |
| Sign in and Home | 3 / 2 / 2 / 3028 / 3126 | same | 0 |
| Roster | 1 / 2 / 15 / 10425 / 12759 | same | 0 |
| Dossier | 1 / 7 / 3 / 1796 / 2319 | same | 0 |
| Backstage Inbox | 1 / 5 / 18 / 5283 / 4132 | same | 0 |
| Promises | 1 / 1 / 1 / 341 / 510 | same | 0 |
| Open Locker Room | 0 | 1 / 1 / 1 / 562 / 660 | 0 |
| Market | 1 / 2 / 13 / 8033 / 13575 | same | 0 |
| Industry | 1 / 4 / 3 / 851 / 896 | 1 / 4 / 3 / 907 / 950 | 0 |
| Ratings War and challenges | 2 / 6 / 4 / 2758 / 2566 | same | 0 |
| Career portfolio | 2 / 9 / 18 / 12221 / 15078 | 2 / 9 / 18 / 12276 / 15133 | 0 |
| Dojo | 1 / 2 / 2 / 248 / 289 | 1 / 2 / 2 / 327 / 320 | 0 |
| Territories | 1 / 4 / 3 / 2586 / 2388 | same | 0 |
| Compare routes | 1 / 4 / 11 / 4922 / 6111 | same | 0 |
| Finance after Territories | 1 / 1 / 1 / 67 / 141 | same | 0 |
| Compare next draft | 0 | 1 / 4 / 11 / 4922 / 6111 | 0 |
| Empty card | 2 / 8 / 5 / 5592 / 5700 | same | 0 |
| Session, load and save three slots | 3 / 22 / 16 / 7651 / 5845 | same | 3 |
| Reload saved card | 2 / 10 / 11 / 8619 / 8273 | same | 0 |
| Commercials | 1 / 4 / 7 / 7291 / 8859 | same | 0 |
| Three seconds idle on Home | 0 | 0 | 0 |

The two extra requests occur only on opening Locker Room or requesting the Finance comparison. Industry, portfolio and Dojo add 54, 55 and 31 response bytes respectively with unchanged statement counts. Dossier tab changes, People, custom terms, Spending, Investment and Sponsors added no requests in this sequence. Neither journey attempted a provider call. The Vite initial gzip graph grew from 230,309 to 234,288 bytes, within the unchanged 606,000-byte gate. The lazy booking editor grew from 62,155 to 62,532 bytes.
