# MPR8.6 Player Experience Finalisation

## Checkpoint and review baseline

The commissioned branch started at `cbfdbb0864da9c10a339018904f46dd48ac8179f`, with application code from released MPR8.5 `bd74ab4a8e510a6c5b8066980a660df8db9e76ed`. Reviewed [the independent MPR8.4 report and diary at their pinned commit](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/tree/89a49a6e73460b24e47f22784ef27f5d549dce50/docs/reviews/mpr84-independent-player-experience). The review branch was read without merging it.

| Finding | Released MPR8.5 comparison | Candidate status |
| --- | --- | --- |
| A · Starter TV | Six-show input reproduces both pay cuts. MPR8.5 already caps the sampled delivery mandates at 0.08 and 0.07. | Existing regional rights anchor replacement quotes. Verified preview-to-ledger reconciliation. |
| B · Frequent booking | Unread deep link expands filters. The guide compares only the latest show ID, and editing duration can replace the next tap target or overwrite the edit from a stale control. Angle review always opens. New matches inherit the last format. | Signed comparison and touch regressions passed. Clear angles complete directly, warning review still opens and the guide waits for the last reveal. |
| C · Navigation and wrestling | Flat index duplicates departments. The format parser treats stipulated singles as tag. Draft/in-ring displays discard exact team billing and first Home briefing lacks a planning suggestion. | Department-first navigation and the signed phone check passed. Certified team billing survives a later rename, including the public report. |
| D · Press | Exact-once statements and publication already worked. Raw demand hints exposed dominated choices. | Choice between audience promotion and credit that can lift a certified performer's morale. Verified both effects and exact-once receipt behavior on disposable PostgreSQL. |
| E · PPV build | MPR8.5 already implements delegated creative authority, a certified four-chapter rivalry and PPV finale, solo management and revocation. Its full 12-week regression passed locally. | Preview and certification passed for the hot rivalry, TV build and decisive PPV. Low heat and an absent date still allow the TV match. |
| MPR9 | Scheduled off-week approvals, stale shared revisions and broader multi-manager readiness belong to #192. | Deferred as commissioned. |

## Commercial replay

The review seed `20261213` from original main `039a76481412df289704a5710d1622dc20f74fec` supplies River City Wrestling's original Titan Pro rights at $79,014 weekly (25 reach) and Coastal Strike Pro's Ironclad Federation rights at $53,024 (38 reach). On the same six-show input with five certified TV episodes averaging 0.09, CircuitOne moves from $29,635 to $90,076 and PulseStream from $27,555 to $83,755. CircuitOne offers four reach points for 26 weeks on Wednesday. PulseStream offers two for 13 weeks on Sunday. Terms use the existing regional offer premiums over the inherited weekly package where market valuation is lower. The existing forecast/sign/settle paths agree. A disposable fortnightly ledger recorded $79,014 before signing and $83,755 in the week after signing, including an unchanged $48,571 sponsor line. The new terms replace the former rights and remain subject to the existing delivery reviews, scheduling obligations and expiry rules. The signed market at 320, 390 and 430 px showed different schedules, guarantees and reach. CircuitOne pays $11,062 more than inherited rights each week, with a 0.15 weekly review target and a 0.08 delivery mandate. PulseStream pays $4,741 more at a 0.09 weekly target and a 0.07 mandate. The offer cards now label the review target and mandate separately.

The matched 52-week authentic all-AI World passed on both builds with all 13 promotions active, healthy and debt-free. Both closed Year 1 with $234,894,568 aggregate cash and the same standing distribution (1 Global, 2 National, 3 Rising and 7 Independent). The AI choices on this seed do not exercise the newly attractive player offer. The targeted settlement above deliberately signs it.

| Promotion | Annual media | Annual sponsor | Gate and PPV | Event costs | Year-end cash |
| --- | ---: | ---: | ---: | ---: | ---: |
| Titan Pro | $4,108,728 | $2,525,692 | $5,409,345 | $3,794,481 | $8,660,027 |
| Ironclad Federation | $2,757,248 | $2,140,398 | $3,009,835 | $2,804,613 | $3,946,930 |
| CMLL | $2,683,928 | $1,371,500 | $4,192,302 | $2,855,533 | $2,731,759 |
| ROH | $3,383,172 | $1,386,476 | $3,895,931 | $2,076,945 | $6,504,000 |
| WWE | $38,330,923 | $35,681,363 | $20,842,885 | $19,775,282 | $64,328,005 |

These annual figures are identical between the compared runs. Event costs exclude recurring overhead, wages and staff. For example, Ironclad Federation's overhead and guarantees total $7,252,609, compared with Titan Pro's $5,717,309. Normal first-week World certification used 1,514 SQL statements, 7,088 returned rows and 486 write statements on both builds. Encoded result rows were 1,969,845 → 1,971,168 bytes. These are disposable PostgreSQL workload measurements.

## Signed phone journeys

The same owner booked Ascension through the normal editor on released MPR8.5 and the candidate. On both builds Quick Singles took six taps from Edit card through Add match. The clear angle took seven taps on MPR8.5 and six on the candidate, from Add angle through Complete angle. Saving and confirming the whole card follow both workflows. A separate touch regression saved 22 minutes when the next tap selected Epic, and verified a fresh Singles 1v1 editor after an existing tag match. Angles with actual staff concerns still require review.

At 320, 390 and 430 px the signed Chromium owner opened unread Backstage and More, then found Contract Desk through search. Unread stays selected when opening the collapsed filters. More opens directly from Backstage and Promoter Relations is available in the World navigation and the existing Almanac header. The signed December journey kept the first record within the established 535 px bound, verified keyboard focus return from Relations, and measured the Backstage buttons after opening the collapsed filters. On the candidate, completing Ascension's full Ringside reveal from the Tape Library finished the Home guide. The original guide stayed incomplete on that route. A pre-existing fully revealed record recovered the candidate guide on Home reload. The guide stayed live after the first of two reveals. The signed owner inspected the real Week 2 Lottery press conference at all three widths, submitted a reply and ended the session. The test captured answer wording and visible consequences at all three widths. Signed hosted Chromium and WebKit steps retain the captures as Actions artifacts.

The same signed booking ticket billed Alex Shelley and Chris Sabin individually in MPR8.5 and Motor City Machine Guns on the candidate at 320, 390 and 430 px. An independent disposable tag match certified Motor City Machine Guns against AJ Styles & Kurt Angle. Road Agent identified the same sides before certification. Both owner and public Reports still named Motor City Machine Guns after the established team was renamed, and the certified winner IDs stayed individual. Stipulated singles, certified tag layouts, individual multi-person matches and draw wording each have targeted coverage. The first-day briefing now reads roster, booking and financial facts already present in Home. Existing manager verdicts and archived copy remain available.

## Press choices and creative authority

The signed conference replaces the numeric demand spoilers with short descriptions of what a public statement can accomplish. In PostgreSQL, praise lifted Samoa Joe's morale by two and left his opponent unchanged. A separate promotional answer earned one demand point for the regular show in the next open week. The regular-show forecast reads the receipt for its effective week. Replaying a saved reply earned no second effect. The receipt checks cap promotion at once per conference and praise at once per wrestler. Stored replies appear in the transcript and published editorial. Legacy partial transcripts continue using the choices already offered to those owners.

The hot-rivalry fixture recreates the review's booking conditions with Samoa Joe and Will Ospreay. Heat 86 and a confirmed Week 4 Lottery kept the direct matchup off the Week 2 TV preview. The first TV angle was linked to the story. The preview produced no draft slots or certified activities. The same scout restored the TV match at heat 60 or with the PPV removed. With only the two rivals eligible, it could write a standard draw rather than cancel the scheduled TV or script a decisive finish. Weekly World Lock certified the build and the first decisive bout at the PPV. The selector also matched a proxy team on TV, selected the exact established tag sides at the PPV and switched back to a legal card when a reserved wrestler was unavailable. The existing season-length opt-in, solo story and revocation tests continue to run. The signed MPR8.3 return-match journey exposed a conflict in hosted WebKit on `68859545`. A title rematch that the owner promised for Week 3 could be omitted from the Week 2 suggestion because the payoff had a future due date. An established return-match commitment now takes precedence while it is still open. The test still requires the exact title and challenger before the owner advances.

## Disposable database and transfer measurements

Matched two-company workload, same entry points and ordinary World Lock. Row counts show rows returned to the app. The signed press write row count is the host's top-level SQL command count, so the tested ledger and morale outcomes establish the underlying effects of the candidate's compound statement.

| Operation | SQL statements MPR8.5 → candidate | Result rows MPR8.5 → candidate | Response bytes MPR8.5 → candidate |
| --- | ---: | ---: | ---: |
| Home session | 2 → 2 | 2 → 2 | 1,717 → 1,715 |
| Published Home | 1 → 1 | 1 → 1 | 2,613 → 2,617 |
| Booking | 6 → 6 | 1 → 1 | 1,350 → 1,350 |
| Business / Commercials | 4 → 4 | 2 → 2 | 3,195 → 3,195 |
| Programmes | 7 → 7 | 17 → 17 | 1,580 → 2,020 |
| Published Results | 5 → 5 | 5 → 5 | 3,411 → 3,411 |
| Start press | 7 → 7 | — | 1,390 → 1,519 |
| Submit press reply | 11 → 11 | — | 151 → 186 |
| End press | 13 → 13 | — | 31 → 31 |
| Weekly lock | 587 → 587 | 634 → 634 | 940 → 940 |

The weekly lock took four requests and 223 metered changed rows on both builds. PostgreSQL counted 133 physical inserts, 128 updates and zero deletes on each. Weekly encoded SQL output was 129,335 → 129,446 bytes. The Press READ, ANSWER and DISMISS calls stayed on demand and had 0/2/3 → 0/1/3 top-level changed rows. Provider transport calls were zero. Programmes carry the existing photo and roster details needed by the picker in the same read. Matched gzipped build assets were 235,598 → 236,073 bytes for initial JS and CSS and 66,431 → 66,793 bytes for the lazy card editor, compressed with the same settings. No load or billing measurements used live Neon.

## Migration and release review

Migration 0244 adds two nullable fields to the existing owner press receipts. Both applications to the populated disposable database preserved the original answers, demand receipt and certified show. The original projection digest stayed `51a360b6fbb8aa9a95dee4ee18b64f0c`. A future authorised release should apply the additive migration before switching traffic and retain both columns on rollback. An MPR8.5 rollback can read its legacy index but would display its original wording for replies first recorded by MPR8.6. Keep the saved receipts and review that presentation difference before rollback after the feature has been used.

## Handover

The initial checkpoint `a0ff98edb8d53519b906c2d221a7210f39de11be` passed authentic Genesis. Its rebuild exposed eight old drawer locators and a signed Business Office locator, all updated to follow the visible departments or search. The 83 affected Chromium smoke cases passed locally after the correction. Local toolkit, domain and PostgreSQL gates passed, including 328 PostgreSQL cases across the three commands. Resolve the assignment branch upstream before continuing. Require both hosted workflows on the same remote candidate and check the annual and signed WebKit steps there. The interim `44f7d324` local quick build staged generated Legends images. The following commit restored all 95 tracked files to their commissioned contents. The final application diff contains no artwork change. Exact `26f27a69` cleared authentic Genesis, browser smoke and signed Chromium and WebKit gameplay. The subsequent signed iPhone step found the extra World navigation moved the first Almanac record to 613 px at 320 px. The compact header now contains the same Relations action without a second navigation row. Physical iPhone and genuine provider acceptance are separate owner playtests. [Exact branch workflow history](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/actions?query=branch%3Amultiplayer-readiness%2Fmpr8-6-player-experience)
