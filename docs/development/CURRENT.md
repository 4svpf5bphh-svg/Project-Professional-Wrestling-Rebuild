## Standing artwork policy

The owner consolidated all 235 approved wrestler and Legend overlays into the standard build. The original 197 are preserved. The 38 additions are tracked with source and output hashes and unverified redistribution rights. No gameplay or calibration change accompanies artwork consolidation.

Approved game artwork ships from the public repository in ordinary builds. This applies to future Claude, Codex and Antigravity work. Keep the approved content, accurate credits and licensing status. Do not create a separate private artwork release requirement or remove existing content based on speculative commercial concerns. Bring genuine rights-holder requests to the owner. The release archive and unrelated material are excluded. Player-submitted private portraits keep their existing access rules.

## Active assignment — MPR14 Top-tier rivalry system

Owner launched Codex on `multiplayer-start/mpr14-rivalry-system` from the PR #215 merge `3d3fd8cd`. The M0 touchpoint audit is complete. The next work item is the existing catalogue completeness gate. Follow the [brief](multiplayer-start/MPR14-RIVALRY-SYSTEM.md) and [handover](multiplayer-start/MPR14-HANDOVER.md).

## MPR13.2 Home, contracts and rivalry polish (merged)

Owner feedback 21 Dec. Branch `claude/project-thread-m6715h` from released MPR13.1 `5f92b1f7`. One Right Hand voice on Home, Booker's Challenge as a Booking Room pop-up only, contract renewals led by Talent Manager approach cards, rivalry page redesign. Presentation only, no migration. [Brief and checklist](multiplayer-start/MPR13-2-HOME-CONTRACTS-RIVALRY.md).

## Active assignment — MPR13 Broadcast Experience

Integration branch `multiplayer-start/mpr13-broadcast-experience` from `096dc14d`. Approved lab `cfcc723a` stays recoverable. Show Director, existing completed analysis and selective announcements are integrated. Matched local SQL budgets, 24 PostgreSQL checks and the signed delivery journey passed. The arena uses its existing Barlow lettering. Follow the [brief and checklist](multiplayer-start/MPR13-BROADCAST-EXPERIENCE.md) for verification and the isolated owner preview.

Business Codex resumed from confirmed remote `19c257da`. Signed arena coverage now asserts both painted shots, the billing shot and the Participants disclosure. The rebuilt fixture includes the standalone preview root and local custom posters. The [delivery report](multiplayer-start/MPR13-BROADCAST-EXPERIENCE.md#17-delivery-report) tracks exact-candidate gates, visual evidence and the isolated preview.

Following review of `73312617`, the embedded Director card keeps its score colours across all four legacy skins. Night in Numbers notes and the Right Hand highlight also keep their dark-surface colours. All 35 presentations were exercised at 390 px. The owner authorised one protected fixture-only preview retry on the standalone project. Release still requires owner review.

## MPR12.1 Right Hand booking fixes (released)

Owner feedback 20 Dec on the MPR12 release: Head Booker still named "AI Head Booker" in the booking room, cards always tag/singles/singles, approach option hard to find, Booker's Challenge not seen. Fixes stacked on `claude/project-thread-69ve8n` from `main` `6530b8d6` for one owner-approved release. [Brief and checklist](multiplayer-start/MPR12-1-RIGHT-HAND-BOOKING.md). Adds additive migration 0263 (apply to production before merging). Code rollback after release: `dpl_EACb8ih1wK43tCr42z363kFToL9Y`.

## MPR12 Pre-beta batch 2 (released)

**Released 19 Dec 2026 18:03 UTC.** Owner approved at 18:00. Neon backup branch `ppw-pre-mpr12-release-2026-12-19` (`br-rough-flower-zal2c1dg`, no compute); migration 0262 applied to production; PR #211 merged to `main` as `6530b8d6`; Vercel production `dpl_EACb8ih1wK43tCr42z363kFToL9Y` READY (index 200, `/api/card` 401 JSON, no error logs). Code rollback: `dpl_7k7UBzKoSGMh256zp66QHqyvUoZo` (MPR11.9).

Owner 19 Dec (after the 15:04 release): finish phase 3, then the three top phase 4 ideas, stacked on `claude/project-thread-69ve8n` (draft PR 211, restarted from `main` `1cb0135f`) for one owner-approved release before the fresh beta World. [Brief, checklist and progress log](multiplayer-start/MPR12-PRE-BETA-BATCH-2.md). Adds additive migration 0262 (apply to production before merging). All items implemented: PPV night presentation, Head Booker tone, second opinion, locker-room ripple, Head-to-Head Night, The Booker's Challenge, shareable show card. Talent raids and rival media plays already exist. Remaining owner gates: physical iPhone pass and the fresh beta World reset decision.

## MPR11.9 Beta readiness phases 2 and 3 (released)

**Released 19 Dec 2026 15:04 UTC (MPR11.9, phases 2 and 3).** Owner approved at 15:01. Neon backup branch `ppw-pre-mpr11-9-release-2026-12-19` (`br-plain-butterfly-zavvp2jj`, no compute); migrations 0260 and 0261 applied to production; PR #210 merged to `main` as `1cb0135f`; Vercel production `dpl_7k7UBzKoSGMh256zp66QHqyvUoZo` READY (index 200, `/api/card` 401 JSON, no error logs). Code rollback: `dpl_BRQZf39s3pQjMDD3d7K7e5uahx5a` (MPR11.8); both migrations are additive and tolerated by the old code.

Owner 19 Dec: polish, fixes and improvements all land before the World reset; beta starts with two players. Branch `claude/project-thread-69ve8n` from released MPR11.8 `c47a9903`. [Brief, checklist and progress log](multiplayer-start/MPR11-9-BETA-PHASE-2.md). All seven items implemented and verified. Phase 3 (improvements) is stacked on the same branch: [phase 3 brief](multiplayer-start/MPR11-9-BETA-PHASE-3.md). Phase 3 adds additive migrations 0260 and 0261. One combined release after owner approval; nothing is merged or deployed per phase.

## MPR11.8 Beta readiness phase 1 (released)

Branch `claude/project-thread-69ve8n` from released MPR11.7 `3b439f58`. [Brief, checklist and progress log](multiplayer-start/MPR11-8-BETA-PHASE-1.md). Claude is writer; any AI picking this up continues from the checklist and the branch tip. No production action without owner authorisation.

**Released 19 Dec 2026 11:15 UTC.** PR #209 merged to `main` as `c47a9903f9903a6771ab9f2fa24386eb038817f3`; Vercel production `dpl_BRQZf39s3pQjMDD3d7K7e5uahx5a` READY. Migration 0259 applied to production Neon (main branch `br-wispy-block-zagss9wk`) before the merge. Backups: Neon branch `ppw-pre-mpr11-8-release-2026-12-19` (`br-proud-truth-zalyvpkr`, no compute, taken at LSN 0/E617E08 just before the migration); code rollback = Vercel `dpl_BJqhSj3ogEtA5U7XTc6FzuqoDaRh` (`3b439f58`). Rolling back code alone is safe: 0259 only drops a unique key and adds an index, which the old code tolerates. Outstanding owner check: physical iPhone pass.

All eight phase 1 items are implemented and verified locally (PR #209). Owner rules applied: founding guests work any match or angle during their term; KP accrues until the player claims and one claim collects it all (migration 0259, owner-authorised apply needed); "The World has advanced" on the Home hero card; finances and Control Room unchanged. Next: hosted CI on the PR head, owner review, then phase 2 polish.

## MPR11.7 · Arena Pulse broadcast

[Integration handover](multiplayer-start/MPR11-7-EVIDENCE.md) on multiplayer-start/mpr11-7-arena-pulse-broadcast. MPR11.6 retained. Approved 714e4089 graphics and cosmetic-first opening. Offline Genesis angle sweep (11,574 scores, median 64.7, 99th percentile 88.6) and Legends sweep (7,668, median 88.3) support the approved 0/20/35/50/70/85/97 presentation bands. No simulation adjustments. Final release verification follows the standard artwork build. No deployment or live writes.

Hosted follow-up at 7ab4898b passed Genesis and WebKit. Chromium timed out at the second disposable sign-in in one process. Separate signed processes passed locally with unchanged assertions. The corrected candidate reruns both workflows. Local Ringside and MPR11.6 browser checks passed 71/71. Public build tree grew from 68,038,713 to 80,694,733 bytes. No calibration or production change.

## Active assignment — MPR11.6 Multiplayer Rehearsal Corrections

Branch `fixes/mpr11-6-multiplayer-rehearsal` from verified `main` commit `c567c34dc54fe7e9342507fdd49691c519ed0d82`. All six rehearsal corrections are implemented and verified locally: (1) completed achievement descriptions and recorded qualifying values without generic "Achievement unlocked" copy or extra DB queries, (2) Human Rivalry mobile wrapping and rival-result spacing (`Crown Pro`, `Next Level Entertainment`, and 56-character max company name), (3) centralised Arena Pulse standard fallback event graphics (`createStandardEventGraphic`) removing the four obsolete purple-and-blue generic SVGs while preserving all purchased skins and entitlements, (4) Right Hand favour championship eligibility, certified voluntary promo vacancy, automatic expiry vacancy (`0257_favour_championship_vacancy.sql`, `FAVOUR_EXPIRED`, singles & tag, idempotent PPW Wire news, concise Brick/Syble advice), (5) Promoter Relations Media Plays full-width statement card layout, and (6) removal of `Promoter Relations` from Almanac navigation (`Record Book`, `Hall of Fame`, `Annual Awards`, `World Moments`). Verified via `npm run typecheck`, `npm test` (1,607/1,607), disposable PostgreSQL 16 (17/17 including all 11 favour championship lifecycle scenarios and double replay of migration `0257`), `npm run web:build`, `verify-legend-release-bundle.mjs`, and mobile Playwright captures at 320, 390, and 430 px (34 browser tests passed). No merge to `main`, production deployment, live Neon mutation, World reset, cron activation, or interference with Codex's Arena Pulse V4 branch. [Evidence and screenshots](multiplayer-start/MPR11-6-EVIDENCE.md).


Hosted verification follow-up: Genesis passed at `04b550521f940f617be99a0fd977d1ec25d100fd` (run 50305849981); Verify rebuild (run 50305850011) failed in both Chromium and WebKit at the legacy signed booking poster test because the new HTML fallback has no image `src`. The targeted test now checks the standard booking PPV graphic, Crown Wrestling mark, event name and absence of premium or custom art both after failed premium artwork and after entitlement removal. Existing premium/custom image checks are retained. Hosted verification of the follow-up is pending; no production action.

Second hosted verification follow-up: Verify rebuild run 50309211591 at `92c7b729ca19fc88d90961f6eb9ccc3f6bb7a732` progressed beyond the legacy PPV fallback test, then failed in both browser jobs at `milestone17-mpr86-player.spec.ts:64`, which still required Promoter Relations on the Record Book. The signed journey now asserts the Record Book is visible and Promoter Relations absent at all three phone widths, and confirms the action remains visible on Industry. Baseline mode and the remaining signed booking/results journey are preserved. Exact-tip hosted verification is pending. No production changes.

Third hosted verification follow-up: Verify rebuild run 50313144771 at `488e9554a16c8d4a495845a52374dbea2584402b` passed the full WebKit job and progressed beyond the signed Almanac regression. Chromium stopped at `milestone8-authenticated.spec.ts:301`: the certified championship was vacant, but the test searched for the legacy label `Voluntary` instead of the explicit `Vacated Voluntarily` now rendered by `championship-desk.ts`. The signed test retains the actual vacancy and lineage verification and asserts the exact new reason label. The subsequent workflow browser specs were inspected for related stale UI assertions; no further confirmed conflict was found. Exact-tip hosted verification remains pending; no production changes.

## Active assignment — MPR11.5 Final Multiplayer Polish & Rivalry

Business Codex sole implementation writer on `multiplayer-start/mpr11-5-final-multiplayer-polish` from released MPR11.4 `d947e37b6a43285265364c74f06ac0e855b3663c`. A through E are implemented. The integrated candidate includes rehearsal polish, a disposable account and World reset rehearsal, living preparation, five media categories and 14 tenure-scoped rivalry trophies. The signed TV showcase regression is fixed and verified locally. Resume from the remote branch tip and match both hosted runs to that SHA. Release authorization, the private overlays and any live reset remain with the owner. Preserve current World history and accounts. Main, deployment and cron are outside this assignment. [Full assignment](multiplayer-start/MPR11-5-FINAL-MULTIPLAYER-POLISH.md) · [Verification and handover](multiplayer-start/MPR11-5-EVIDENCE.md).

## Active assignment — MPR11.4 Opening Night & New Manager Experience

Business Codex sole writer on owner launch, branch `multiplayer-start/mpr11-4-opening-night` from released MPR11.3 `eaabce6ce52d93dfc7f0965583575868228521fb`. Read [full assignment](multiplayer-start/MPR11-4-OPENING-NIGHT.md). One preparation period, eventful opening reveal/no video, first-visit Right Hand guidance, rehearsed account-scoped KP reset procedure. Preserve existing World, private artwork and accounts; no deployment, reset, cron or production mutation. Earlier assignments are historical.

The integrated candidate covers A–D with additive migrations 0251–0253. The single preparation lock settles private bids and opens Week 1 with a private debrief and confirmed public Wire. Brick and Syble offer private first-visit guidance. The offline KP reset was rehearsed for an explicit disposable account. Signed Chromium covered the ten competitive weeks, including the two opening formats and both guest terms. Returning-manager fixtures use the automatic-guidance preference while checking weekly advice and shared creative. The hosted Genesis gate reports the new signed mobile WebKit journey separately. Follow the [acceptance evidence](multiplayer-start/MPR11-4-EVIDENCE.md) and [beta reset procedure](multiplayer-start/BETA-KP-RESET.md). Release, the private 235-overlay source package and any owner KP or World reset remain separately authorised work.

## Active assignment — MPR11.3 multiplayer rehearsal corrections

Work on `multiplayer-start/mpr11-3-rehearsal-corrections` from released MPR11.2 commit `626492d113216ac5c04908518eb7fce66dfe7e8d`. Production deployment `dpl_5mdryfPmPffLBVBchd3pACsJ1ApR` is the rollback candidate. Keep both rehearsal accounts and the current World. The release needs no database migration.

- [x] Traced support references `1fce3f7e683e` and `91652a7f242c` to the two preparation command restrictions. Ratings challenges open in competitive Week 1. New recruitment offers can be submitted and withdrawn in both preparation weeks and settle together before competitive Week 1. Existing-contract addenda and renewals open in competition. Opening Week 1 uses competitive index zero.
- [x] Use the current Arena Pulse launch mark through onboarding. Founders can name their promotion in the same transaction as the claim. Home puts adviser selection first, then shows the chosen adviser's private preparation briefing and existing guest favour. Preparation finances reflect the payroll charged by the rollover. Marcus Kane uses the approved portrait and the promoter dialogs fit phone widths.
- [x] The recovered MPR11.2 release staged the 38 private portraits, registry and credits alongside an exact Git tree, then built and verified every output file. The saved beta inputs reproduced all 38 deployed portrait bytes. Use the verified private-source packaging procedure and all 235 overlays for this release.
- [x] Restore the incomplete-finance disclosure for ordinary new managers, without introducing speculative founding weekly margins. The previously failing signed promotion comparison, first-show booking and certified results journey passed locally at all four capture widths.
- [ ] Verify the exact corrective tip through the existing hosted workflows. Production merge and deployment await one owner approval. Keep World Lock cron and automatic advancement disabled.

## Historical handover — MPR11.2 premium Right Hand favour

Use only `multiplayer-start/mpr11-2-premium-favour` from its verified remote head. The owner launched this branch from `055b30c2ddad4ef9fa61c60423d50cf69788002e`. MPR11.1 is complete. The [assignment](multiplayer-start/MPR11-2-PREMIUM-FAVOUR.md) and [menu and finance evidence](multiplayer-start/MPR11-2-EVIDENCE.md) describe the ten-week, three-appearance feature. Migration 0250 adds the home-contract reference for fresh founding guest agreements.

The first implementation checkpoint at remote `7b84cd234e680a517cecdf53ef3e0acfba2c625b` certified six guest appearances over Weeks 1, 5 and 9 and expired both terms on Week 10 rollover on local PostgreSQL. The follow-up shows remaining dates and the expiry status on signed Home. Preparation and competitive status reuse the existing founding field. The ordinary 643-person mobile regression passed its original ceilings at 15 statements, 86 rows and 46,928 SQL result bytes across all six views. The evidence records the two signings, the eight options' observed open nights and the measured SQL/HTTP sizes. Hosted Genesis at `56a0fb5fe761edd79b84bbb135a85248b1bd2514` passed the calendar and earlier signed journeys. The extended founding browser case hit the session request limit during rapid hosted play. The fixture now uses the signed overview for revisions and keeps all booking, finance and expiry assertions. Finish both hosted gates on the integrated tip before handing off. Release stays with the owner.

## Historical handover — MPR11.1 player experience

Branch `multiplayer-start/mpr11-1-player-experience` only. Both milestones are implemented. The signed two-founder journey passed through Week 9 on disposable PostgreSQL, including Week 7 broadcast recovery. [MPR11.1 verification](multiplayer-start/MPR11-1-VERIFICATION.md) records the interference matrix, matched SQL and mobile measurements, and screenshots.

The signed Dynasty archive and Right Hand checks passed in the hosted rebuild on `2b5650a71df3d25a607a32ad6d8b750a8ccb82fe`, alongside signed WebKit and iPhone refinement. The same run exposed a roster SQL payload regression. The directory now returns the signing eligibility flag for Market only, and the 643-person mobile fixture passes all original query and byte limits locally. Hosted verification of the corrected candidate is pending. [Rebuild with the payload failure](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/actions/runs/49830318658)

Physical iPhone Safari, PWA installation and the private portrait import were outside MPR11.1 verification. The owner retains beta and release authority.

## MPR11 final roster and portraits · 16 December 2026

Resume `artwork/mpr11-final-roster-and-portraits` from the verified remote tip.
The final owner ZIP supersedes the earlier 94-person retention slate and any
further portrait sourcing. Ordinary and founding fresh Genesis include 567
wrestlers after exactly 76 exclusions. All ten founder pairs and the five-seat
PostgreSQL journey passed. CMLL retains its 21 incumbent deals and opens with
26 after the five priced 13-week, five-date agreements. The 197 public
overlays are preserved. A private source snapshot imported 38 owner portraits
and passed the 235-overlay release and mobile checks. See the [roster and
verification handover](multiplayer-start/EVIDENCE.md#final-roster-and-portraits--owner-directed-mpr11-integration)
and [private import procedure](multiplayer-start/PRIVATE-PORTRAIT-IMPORT.md).
Existing Worlds stay on their original records. Release and the real reset
remain separate owner decisions.

## Retained wrestler portraits · artwork handover

The [94-person worklist](mpr10-1/portraits/FINAL-RETAINED-WORKLIST.csv) reconciles all roster stable IDs. The public artwork branch now carries four retained-roster overlays. BDE, Fuwa-chan and Zak Knight were added after the Super Crazy checkpoint. The [licensed contact sheet](mpr10-1/portraits/contact-sheets/final-retained.webp) shows the packaged crops.

Thirty-four more official portraits are ready in a private-beta overlay patch and consolidated owner review sheet. The repository is public and their public reuse rights are unverified. The [sourcing and access handover](mpr10-1/portraits/RETAINED-PORTRAIT-REVIEW.md) records the required hosts, the failed change request and the 56 remaining identities. The worklist captures each official image URL that was found.

The [separate 18-WebP import](mpr10-1/portraits/FINAL-OWNER-IMPORT.md) remains tracked at archive SHA-256 `67c0c01644dc592e1e1b7fd55348bef57d60b3b0e51083e56fb5d9d54bad41f7`. The checkpoint's private manifest comparison recorded zero overlap with the 94 retained stable IDs. The original stable-ID portrait entries and roster data remain intact.

The public checkpoint passed 39 focused portrait and roster tests, TypeScript and the release build. The build verified all 197 overlay assets and all 95 original Legend assets.

## MPR11 visiting champions · 16 December 2026

The signed TV recovery, all ten starting pairs including the 94 retained people, WebKit, iPhone and affiliated title defence checks passed at 582c0c63. Run 49757861942 exposed a direct-contract regression in championship-creation-postgres.test.ts. Restore the existing home appearance rule and apply the additional conflict check only to inherited parent rights. Keep the original assertions for dates remaining, exhausted dates, affiliate defence and expiry. Check the hosted result for this tip before release. No changes to booking authority, live data, deployment or World Lock scheduling.

## MPR11 retained roster and browser verification · 16 December 2026

The owner confirmed retaining all 94 wrestlers. The ten-pair retained-rights test, five-seat test, 52-week annual simulation and signed WebKit job passed on d9e00437. In [49752547052](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/actions/runs/49752547052) ten TV fixtures lacked certified TV audience data. In [49752547103](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/actions/runs/49752547103) the compressed nine-week test reached the 40-request manual limit in Week 9. Supply the TV fixture evidence, prove off-air shows skip films, and use the existing disposable World Lock service for Weeks 7–8 between signed operator advances. Verify the losing founder's own payment and Week 9 audience. No change to production limits, finance, data or repository visibility. Check both new hosted runs before release review.

## MPR11 approved overlay verification correction · 16 December 2026

The overlay candidate `765f8879298fc07de8f99df967430a8efe80eeef` was confirmed at the remote branch head, with 193/193 exact artwork blob IDs and exact approved resolver map. Explicitly test every approved SHA-256, stable-ID lookup and attribution entry, retain tests for all original collectible cards and underlying portrait files, and expose a linked accessible licence/creator/source/alteration list for the approved overlays in dossiers. Ordinary stable-ID overlays must not become Legends or prevent legitimate private portrait overrides. Recheck hosted gates on the new tip. No new artwork or live operation.

## MPR11 final beta candidate — presentation, artwork and recovery proof · 16 December 2026

Continue from remote tip of `multiplayer-start/founding-roster-audit`, following `33ff5c4f04832fbf64ae85be43f83a0cdd46baf6`. Integrated exact approved overlay blobs from artwork checkpoint `5fcb888e3bed7e161c824055dab77117e145348b` (193 entries: 185 roster/manager and 8 Legends; matched exact stable IDs and SHA-256 approval records). No unapproved or newly sourced portraits; separate owner-supplied 18-image archive not uploaded to this public repository because reuse rights are unverified. Retain remaining 94 wrestlers until explicitly approved; in particular do not deepen NXT's roster problem through portrait-only exclusions. See [approval slate](multiplayer-start/OWNER-DECISIONS.md). Added varied fallback opinions and actionable bounded portrait compression/slot usage without extra DB round trips. Extended signed founding journey to Week 10: losing founder must earn alternative, submit sealed bid, receive first payment and record certified TV rating; affiliate PostgreSQL regression includes defence after rollover. Local commercial and promoter unit tests 19/19, modified source syntax checks passed. Exact-tip hosted gates required (including actual browser, DB and build/art verification). No main merge, deployment, reset, cron or wider finance changes.

## MPR11 final beta remediation · 16 December 2026

Continue from the remote tip of `multiplayer-start/founding-roster-audit`, based on `8719532db15860a948131442b7230dcd352e392e` and the independent review at `14af0e16ad765bd1a6204a3883563abb0dbc0bd5`. Owner explicitly deferred further TNA/general economy rebalancing unless a proven defect is found. Implemented founder-only three-show regional network eligibility (same crowd, tier, terms and exclusive inventory); parent-affiliate title rights at rollover; sealed staff bids during both preparation weeks with Week 1 starts and no pre-start payroll; persistent stale commercial and wrestler conversation recovery; live-event card/results presentation. Regression tests added. Local stripped-TypeScript parse checks and commercial-offer unit tests passed (15/15). Hosted full and authentic PostgreSQL/browser gates are required on the new tip; no claim of full verification or release authority. Remaining: certified losing-founder first payment/TV re-entry, full affiliate defence/annual verification, independent phone review, P3 fallback/portrait usability, exact approval of screened portraits and additional exclusions. No production changes, main merge, cron, live reset or unapproved assets.

## MPR11 integrated multiplayer beta · 15 December 2026

Use the remote tip of `multiplayer-start/founding-roster-audit` following `458b310e00d2a348e4c25873373aa3aa14a58db2`. The earlier 0248 repair passed rebuild 49640462944. Fresh-only founding, two preparation weeks, commercial competition, Calling in a Favour, private portraits and later claims through seat five are integrated. Signed 320/390 Chromium reached Week 7 with both managers, six real shows, the correct first payment, expired guest deals and zero provider calls. Populated migration replay preserved 2,634 rows.

[Handover, exact-tip gates, signed captures and focused results](multiplayer-start/EVIDENCE.md) · [Active assignment](multiplayer-start/INTEGRATION-ASSIGNMENT.md). Check both GitHub gates and the annual summary on that tip. Continue only a genuine failure. No further exclusions, new public art, live reset, main merge, deployment, cron or paid services.

## MPR11 combined verification correction
Exact merge 7eb9cc1 passed focused founding checks (49633740058); full/authentic runs 49633739983/49633739956 stopped at migration 0248 SQL syntax. The prior idempotency edit accidentally collapsed the dollar delimiters; use a named PostgreSQL dollar quote and preserve relation-scoped constraint guard. No gameplay change. Combined exact-tip full and authentic checks still required; MPR10.1 standalone both green. No production action.

## Consolidated MPR11 starting point — 15 December 2026
MPR10.1 passed both exact release gates at c86725c5280d5c33a5212f462acb9c7a12d5aaca; all MPR11 work through 4992097eea45dd1eac5dcc000dcac6b9f9fa1d57 combined. MPR10.1 detailed history preserved in merge parent and docs/development/mpr10-1/EVIDENCE.md. Both branches' implementation and tests retained; combined exact-tip verification pending. Read docs/development/multiplayer-start/INTEGRATION-ASSIGNMENT.md before owner-authorised Codex launch. No production action.

## MPR11 migration verification repair
Run 49628226492: 517 browser passes, 73 skips; signed Business Office failed because the explicitly enumerated migration rehearsal in verify.yml stopped at 0247. Extend it with 0248 twice, matching existing replay verification. Make the new constraint idempotent using a relation-scoped pg_constraint check. No gameplay or data migration semantics changed. Focused run 49628226555 passed. Exact-tip integrated verification still required. No production changes.

## MPR11 — preserve approved opening commercial references through ordinary renewal
Owner accepted common quote basis $72,612 media/$43,316 sponsor (not booked income). Actual fresh source preview now contains optional equal references for exactly two eligible fictional independents with no paid agreements, validated by the existing import projection; migration 0248 adds two nullable checked columns, no backfill. The same bounded Business read, signing and AI settlement queries read references; ordinary certified offer calculation uses them only when actual income is zero, no automatic deals or payments and no compounding previous signed premium. Genuine last broadcaster cancellation suppresses its reference; existing live-stream recovery remains. All normal performance gates remain in place, including no offers before certified shows outside the explicit future preparation context. Tests: authentic preview, missing evidence and zero legacy income, real disposable import, signing, expiry, zero actual baseline and unchanged cash/earned quote. No runtime preparation phase or actual founding selection implemented, and no existing World is altered. Legend cross-World autoplay browser failure in 49624459085 unrelated to catalogue changes, needs exact-tip verification; focused catalogue and founding tests passed 49624459295. New migration and tests pending. MPR10.1 affordability branch remains separate pending full/authentic gates. No live DB, deployment, reset, cron or paid API.

## MPR11 commercial expansion (owner approved)
- 16 broadcasters and 18 sponsors (34), old 16 retained with unchanged catalogue terms; 18 new satirical/local identities, insignia, colours, voices and certified eligibility. Pinnacle Combat Network replaces proposed Paramount name to keep the fictional identity distinct.
- Eight opening broadcaster and seven sponsor quotes, common approved reference basis; normal earned offers retain gates, no fabricated shows. Existing signed terms unaffected. New offer terms reuse current valuation, not an extra stream of income. One active partner per kind, exclusive World partner. Existing AI award cap one per kind per rollover; human sealed market can resolve up to five distinct bids per kind; test five human plus eight AI with actual pure arbitration used by settlement. No cap change to AI, no query round-trip or paid-provider call. Bounded partner inventory now 34 rather than 24 (13 promotions could hold 26 agreements). Existing SQL membership and eligibility authoritative. New partner voice uses existing response system; no new injury/incident mechanics or AI editorial integration claimed. Founding expiry/recovery for zero sponsor income and pre-season signing remain integration tasks; no forced early PPV. New tests pending exact-tip hosted execution and full market economy review after MPR10.1 merge.

## 2026-12-15 — Founding Genesis import preview and opening commercial quotes
V2 roster verification passed [49617699015](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/actions/runs/49617699015), artifact 16917291145, exact 60d4002. Owner accepted marginal roster draw differences (no further balancing). Preview now internally derives all ten pair manifests and validates proposed fresh sources through the actual projectOriginalGenesis validator. Preserves all unchosen promotion rows/contracts except explicit provisional person exclusions; new signed rows are hypothetical seeded grants only, reserve signing bonuses once, preserve inherited rights, form approved historical team identities, maintain backed affiliations and persona references, apply proposed selected/guest ratings only. No authorisation, database, actual contract, activation, reset or clock. Common proposed $6m before recruitment, overhead $109791, reach 33, media quote reference $72612, sponsor quote reference $43316 (medians, numeric owner acceptance pending). Zero automatic weekly commercial income. Separate foundingCommercialOffers pure entry reuses existing catalogue and quote calculation for four regional broadcasters and three sponsors, without fictitious completed shows; normal commercialOffers uses unchanged gate. These are quote candidates only, not inventory awards. Runtime must explicitly scope eligibility to founding preparation, share existing exclusive inventory/sealed competition, prevent ordinary/repeated or later-entrant grants, implement timing/settlement/acceptance and owner-approved seeded contract path, retain actual existing gameplay. Forecast two preparation weeks without deals; no expenses posted. Hosted exact-tip tests pending. Original 100 exclusions and numerical grants remain review-gated. No live changes or cron.

## 2026-12-15 — Owner-approved V2 founding structure
Owner agreed to 10 men / 6 women, two men's headline anchors and one women's anchor, two historical tag partnerships, two enhancement roles, sufficient headline appearances, equivalent founding financial opportunity, and more desirable Right Hand favours. Explicit correction: three dates over six competitive weeks after two-week preseason; first three fortnightly regular shows, no early PPV assumed. Reuse original market pricing and availability gates. Revised offline candidates use one male developmental prospect per selected founder (Hikari Minami no longer relied on), targeted proposed recognition/popularity adjustments for established guest talent, and common median overhead/reach sensitivity (not approved numeric values or guaranteed deals). Enhanced dates priced at original rates; no live changes. V1 report is historical; V2 identities, numeric calibration, market/contract acceptability and normal negotiation/seeded allocation require review. Exact-tip hosted tests pending. MPR10.1 financial diagnostic run 49615967311 passed independently; investigate media rights income rather than changing event or wage formulas on this branch.

## 2026-12-15 — Isolated MPR11 offline balance candidate
ChatGPT took over after Gemini access failure. Authentic seed 20261019 from run 49579816623; five 16-person candidate packages across all ten founder pairs, stable IDs, four source-stage prospects, six historical team partnerships, seven targeted stature proposals, disjoint favour menus, real contract pricing and cash sensitivity. Six local tests passed; hosted exact-tip verification pending. See [FOUNDING-BALANCE-RESULTS.md](multiplayer-start/FOUNDING-BALANCE-RESULTS.md). Owner review required: fresh-Genesis contract grant vs limited normal offers, economic opportunity gap, career-stage/portrait authenticity. No integration, reset, live access, deployment or cron. Other development branches unchanged.

## 2026-12-15 — MPR10.1 final integration commissioned for release preparation

Portrait collection A1/A2 and follow-up complete at 657177762146ca53c68a0e94a1af6a44ea02d370; Verify rebuild 49535386639 passed. Owner requests release preparation; remaining development is [MPR10.1 final integration](MPR10-1-FINAL-INTEGRATION.md). Personal Codex sole writer once launched. Approved identity/PPV policy, Right Hand capacity guidance, AI expansion/contraction, ten approved portraits and two replacement films (one owner ZIP). 184 staged wrestler portraits and 9 Legend samples still approval-gated; missing artwork not a blocker. Six exclusions fresh Genesis/reset only; remove unsafe live adapter, preserve existing save. No production/deploy/reset/cron. Both mandatory exact-tip gates and matched annual evidence before separate release decision.

## 2026-12-15 — Owner decision: roster exclusions at multiplayer reset only

Owner explicitly states existing live World should NOT be changed for six roster exclusions; apply only during separately authorized multiplayer-test World reset/new Genesis. Preserve current save, signed contracts, results and all playable behavior. Keep exact six-ID canonical Genesis filter (637 playable source identities) and test authentic import, dependencies, retained Young Bucks and unrelated people. Remove or disable the unused existing-world retirement/apply adapter and its mock-only tests; no production retirement mechanism needed for this request. Do not run reset now. This supersedes A2 live-retirement work and the subsequent review requirement to repair that adapter for live use. All other MPR10.1 requirements remain pending integration.

Portrait follow-up: 48 outstanding identities with 50 source references recorded in [FOLLOWUP-PORTRAIT-SOURCES.csv](mpr10-1/portraits/FOLLOWUP-PORTRAIT-SOURCES.csv), including 4 licensed photo/crop references. These are not new collected assets: this environment failed to retrieve binary images from Commons/CDNs. Official profiles are reference only with reuse rights unverified; aliases must be confirmed. Keep the 184 staged assets and 114 unresolved count unchanged until actual files are retrieved, decoded, visually checked and approved. Do not restart broad searches or claim reference links are files. Next integration may use existing collector/importer and these specific references. No production mutation, deployment, reset or game code changes.

## 2026-12-15 — MPR10.1-A2 Complete: 6 roster exclusions, visual audit, promotion sweep, and v2 Legend restorations

Completed all MPR10.1-A2 work on `multiplayer-readiness/mpr10-1-authenticity-assets` with immutable source CSVs and live bundle untouched:
- **Six exact owner-directed exclusions**: `person-0003` Angel, `person-0245` OSKAR, `person-0554` Metálica, `person-0555` Valkyria (retaining Lyra Valkyria), `person-0266` AJ Francis, `person-0398` Elijah Holyfield excluded from future Genesis worlds (`src/domain/owner-roster-exclusions.ts`, canonical playable population 637, zero dangling team/contract/persona references), guarded from alumni staff resurrection (`src/db/retired-staff-succession.ts`), and supported by a safe prospective existing-world dry-run/retirement adapter (`src/db/owner-roster-exclusion.ts`) that defers active signed obligations and preserves history/IDs. Both Young Bucks (`person-0200`, `person-0355`) retained.
- **Visual audit, hardened collector & official promotion roster sweep**: Visually inspected all 204 retained candidates; hardened `evaluateCandidateQuality` (rejecting engravings, stamps, drawings, masks-without-wearer, multi-person group photos, unrelated sports, non-wrestling namesakes, and opponent-caption mismatches); recovered solo `Turbo Floyd (cropped).jpg`; swept 6 accessible official promotion roster indexes (STARDOM, WWE/NXT, TNA, CMLL, ROH, NJPW) matching 9 identities to official profile URLs (`CANDIDATE_LINK_ONLY`). Missing track (298 active + 6 `OWNER_REMOVED`): **184 `ELIGIBLE_LOCAL_FILE_PENDING_APPROVAL`** (8 clean contact sheets `eligible-staged-sheet-01..08.webp`), **20 `NEEDS_CORRECTION`** (separated in `questionable-needs-correction-sheet.webp`), **3 `AMBIGUOUS_IDENTITY`**, **7 `CANDIDATE_LINK_ONLY`**, **3 `FICTIONAL_CUSTOM`**, **81 `NO_ASSET`** (114 total rows in `unresolved-owner-list.csv`).
- **v2 Legend restorations (11/11)**: Archived v1 in `restorations/v1/`. Produced **9 `RESTORED_PENDING_APPROVAL`** with consistent large top-anchored upper-body framing (Doink, Ken Shamrock, Roddy Piper, Verne Gagne, Brian Pillman, Tully Blanchard, Bruiser Brody, Kane, plus hat-preserving Dusty Rhodes mask), **1 `VERIFIED_EXISTING`** (Undertaker original retained untouched), **1 `NEEDS_MANUAL`** (Mick Foley original preserved pending prime-era 1997–99 Mankind owner photo). Revised sheet: `restorations/legends-11-before-after.webp`.
- **Verification**: 33/33 portrait & roster exclusion tests passed + `npm run typecheck` (0 errors). No production access, merge to main, deployment, paid calls, or unrelated MPR10.1 gameplay/calendar changes. Ready for owner review and Codex integration. See [progress ledger](mpr10-1/portraits/PROGRESS.md).

## 2026-12-15 — MPR10.1-A2 Batch 3: Official promotion roster sweep, solo recovery & file-title hardening

Tightened `evaluateCandidateQuality` to require wrestler name confirmation in the Commons file title (preventing opponent-caption mismatches; 11/11 tests + `typecheck` passed). Recovered visually verified solo portrait `Turbo Floyd (cropped).jpg` (184 visually clean staged candidates). Completed polite single-pass sweep of 6 accessible official promotion roster indexes (STARDOM 57, WWE/NXT 114, TNA 35, CMLL 182, ROH 16, NJPW 0 static HTML), matching 9 unresolved/needs-correction identities to official profile URLs (`CANDIDATE_LINK_ONLY`, `OFFICIAL_PROMOTION_ROSTER_UNVERIFIED_RIGHTS`). Missing track (298 active + 6 `OWNER_REMOVED`): 184 `ELIGIBLE_LOCAL_FILE_PENDING_APPROVAL`, 20 `NEEDS_CORRECTION`, 3 `AMBIGUOUS_IDENTITY`, 7 `CANDIDATE_LINK_ONLY`, 3 `FICTIONAL_CUSTOM`, 81 `NO_ASSET`. Next: Legend restoration framing overhaul & revised visual sheets. See [progress ledger](mpr10-1/portraits/PROGRESS.md).

## 2026-12-15 — MPR10.1-A2 Batch 2: Visual audit of all 9 sheets & hardened collector matching

Visually audited all 204 retained staged candidates across sheets 01–09. Hardened `evaluateCandidateQuality` in `scripts/lib/portrait-pipeline.ts` and `scripts/mpr10-1-portrait-collector.mts` (rejecting engravings, stamps, drawings, masks-without-wearer, multi-person group photos, unrelated sports, and single-word non-wrestling namesakes) with regression tests (11/11 passed, `typecheck` clean). Moved 21 visually defective candidates (`NEEDS_CORRECTION`) out of `staged-eligible/` into `staged-questionable/`, leaving 183 visually clean staged candidates (`ELIGIBLE_LOCAL_FILE_PENDING_APPROVAL`, including Tavion Heights noted as improvement candidate), 21 `NEEDS_CORRECTION`, 3 `AMBIGUOUS_IDENTITY`, 2 `CANDIDATE_LINK_ONLY`, 3 `FICTIONAL_CUSTOM`, 86 `NO_ASSET`, and 6 `OWNER_REMOVED`. Next: official promotion roster source pass + solo Commons replacements for rejected/missing identities. See [progress ledger](mpr10-1/portraits/PROGRESS.md).

## 2026-12-15 — MPR10.1-A2 Batch 1: Six owner-directed roster exclusions implemented and tested

Implemented canonical Genesis exclusions (`src/domain/owner-roster-exclusions.ts`, wired into `original-genesis-projection.ts`, `import-original-genesis.ts`, `playtest-preview-readiness.ts`, `retired-staff-succession.ts`) and safe prospective existing-world dry-run/retirement adapter (`src/db/owner-roster-exclusion.ts`) for the exact 6 owner-directed IDs (`person-0003` Angel, `person-0245` OSKAR, `person-0554` Metálica, `person-0555` Valkyria, `person-0266` AJ Francis, `person-0398` Elijah Holyfield), retaining both Young Bucks and Lyra Valkyria. Marked the 6 `OWNER_REMOVED` in the portrait ledger and discarded their 6 staged WebPs (active scope: 298 missing-original identities = 204 retained staged candidates pending visual audit + 94 unresolved). Passed 10/10 disposable exclusion + pipeline tests and `npm run typecheck` (0 errors). No production DB changes. Next: visual audit of all 9 contact sheets, collector hardening, official promotion source sweep, and Legend restoration improvements. See [progress ledger](mpr10-1/portraits/PROGRESS.md).

## 2026-12-15 — MPR10.1-A2 owner-directed portrait corrections and roster exclusions

A1 complete at b825144c4809edbabdabb2831f86bb6b273e69bd, 16 pushed batches; 210 staged candidates (not approved), 94 unresolved, 344 technical checks, 10 restoration samples. Owner rejects six wrestlers entirely (Angel person-0003, OSKAR person-0245, Metálica person-0554, Valkyria person-0555, AJ Francis person-0266, Elijah Holyfield person-0398); retain both Young Bucks. Exact safe playable-roster removal with historical integrity, targeted second-pass collection and Legend framing in [A2 assignment](mpr10-1/portraits/ANTIGRAVITY-A2.md). Antigravity sole writer once owner launches, no production access or deployment. Existing checkpoint and approval workflow retained.

## 2026-12-15 — MPR10.1-A Complete: bulk portrait collection, verification, Legend restorations & contact sheets

Completed all 659 scoped identities on `multiplayer-readiness/mpr10-1-authenticity-assets` with immutable source CSVs and live bundle untouched:
- **Missing portraits (304/304)**: **210 `ELIGIBLE_LOCAL_FILE_PENDING_APPROVAL`** freely licensed Wikimedia Commons portraits staged as `480x624` WebP outside live bundle (`staged-eligible/` + 9 contact sheets `contact-sheets/eligible-staged-sheet-01..09.webp`, including P1 CWA Cara Noir & MIRAI and P2 Live managers Paul Heyman & Prince Nana), 2 `CANDIDATE_LINK_ONLY`, 3 `FICTIONAL_CUSTOM` (Aria Voss, Rex Rhodes, Iziah Hunter), 3 `AMBIGUOUS_IDENTITY` (duplicate-byte tag-team guard: Nicholas Jackson, Harv Sihra, Marq Quen), 86 `NO_ASSET` (all 94 unresolved listed in `unresolved-owner-list.csv`).
- **Existing external portraits (344/344)**: **344/344 `VERIFIED_EXISTING`** (Commons API metadata, licence, author, actual image decode, dimensions, SHA256, blur score).
- **Legend restorations (11/11)**: **10 `RESTORED_PENDING_APPROVAL`** non-destructive pixel restorations (`restorations/` + `restorations/legends-11-before-after.webp` + `restoration-manifest.json`), **1 `NEEDS_MANUAL`** (Dusty Rhodes preserved untouched to protect white cowboy hat).
- **Tooling & tests**: Reusable collector (`scripts/mpr10-1-portrait-collector.mts`), safe ZIP offline bulk importer (`scripts/mpr10-1-portrait-bulk-import.mts`), Legend restoration script (`scripts/mpr10-1-restore-legends.py`), shared library (`scripts/lib/portrait-pipeline.ts`), and 27/27 portrait tests + `npm run typecheck` (0 errors) passed. Ready for owner visual review and Codex integration (including the 10 separately held promoter portraits ZIP). See [progress ledger](mpr10-1/portraits/PROGRESS.md).

## 2026-12-15 — MPR10.1-A Batch 15: External Verification 7/7 (344/344)

Verified External batch 7/7. Cumulative external (344/344): {"VERIFIED_EXISTING":344}. Missing track complete (304/304: 210 staged eligible, 2 candidate-only, 3 fictional/custom, 3 ambiguous, 86 no-asset). Legend restorations: 11 pending. See [progress ledger](mpr10-1/portraits/PROGRESS.md).

## 2026-12-15 — MPR10.1-A Batch 14: External Verification 6/7 (300/344)

Verified External batch 6/7. Cumulative external (300/344): {"VERIFIED_EXISTING":300,"PENDING":44}. Missing track complete (304/304: 210 staged eligible, 2 candidate-only, 3 fictional/custom, 3 ambiguous, 86 no-asset). Legend restorations: 11 pending. See [progress ledger](mpr10-1/portraits/PROGRESS.md).

## 2026-12-15 — MPR10.1-A Batch 13: External Verification 5/7 (250/344)

Verified External batch 5/7. Cumulative external (250/344): {"VERIFIED_EXISTING":250,"PENDING":94}. Missing track complete (304/304: 210 staged eligible, 2 candidate-only, 3 fictional/custom, 3 ambiguous, 86 no-asset). Legend restorations: 11 pending. See [progress ledger](mpr10-1/portraits/PROGRESS.md).

## 2026-12-15 — MPR10.1-A Batch 12: External Verification 4/7 (200/344)

Verified External batch 4/7. Cumulative external (200/344): {"VERIFIED_EXISTING":200,"PENDING":144}. Missing track complete (304/304: 210 staged eligible, 2 candidate-only, 3 fictional/custom, 3 ambiguous, 86 no-asset). Legend restorations: 11 pending. See [progress ledger](mpr10-1/portraits/PROGRESS.md).

## 2026-12-15 — MPR10.1-A Batch 11: External Verification 3/7 (150/344)

Verified External batch 3/7. Cumulative external (150/344): {"VERIFIED_EXISTING":150,"PENDING":194}. Missing track complete (304/304: 210 staged eligible, 2 candidate-only, 3 fictional/custom, 3 ambiguous, 86 no-asset). Legend restorations: 11 pending. See [progress ledger](mpr10-1/portraits/PROGRESS.md).

## 2026-12-15 — MPR10.1-A Batch 10: External Verification 2/7 (100/344)

Verified External batch 2/7. Cumulative external (100/344): {"VERIFIED_EXISTING":100,"PENDING":244}. Missing track complete (304/304: 210 staged eligible, 2 candidate-only, 3 fictional/custom, 3 ambiguous, 86 no-asset). Legend restorations: 11 pending. See [progress ledger](mpr10-1/portraits/PROGRESS.md).

## 2026-12-15 — MPR10.1-A Batch 9: External Verification 1/7 (50/344 verified)

Verified 50/50 existing external Commons portraits (`VERIFIED_EXISTING`: metadata, licence, author, actual image decode, dimensions, SHA256, blur score). Cumulative: Missing 304/304 (210 eligible local, 2 candidate-only, 3 fictional/custom, 3 ambiguous, 86 no-asset); External 50/344 verified (294 pending); Legend restorations 11 pending. See [progress ledger](mpr10-1/portraits/PROGRESS.md). Next: External Verification 2/7 (50).

## 2026-12-15 — MPR10.1-A Batch 8: P3 Market 3/3 (35 identities) — all 304 missing portraits processed

Completed Batch 8 (P3 Market 3/3, 35 identities): 25 `ELIGIBLE_LOCAL_FILE_PENDING_APPROVAL`, 10 `NO_ASSET`. Missing track complete (304/304): **210 `ELIGIBLE_LOCAL_FILE_PENDING_APPROVAL`** staged outside live bundle, 2 `CANDIDATE_LINK_ONLY`, 3 `FICTIONAL_CUSTOM`, 3 `AMBIGUOUS_IDENTITY`, 86 `NO_ASSET`. Pending: 344 external portrait verifications, 11 Legend restorations, contact sheets. See [progress ledger](mpr10-1/portraits/PROGRESS.md). Next: External Verification batch 1/7 (50).

## 2026-12-15 — MPR10.1-A Batch 7: P3 Market 2/3 (40 identities)

Completed Batch 7 (P3 Market 2/3, 40 identities): 29 `ELIGIBLE_LOCAL_FILE_PENDING_APPROVAL`, 1 `AMBIGUOUS_IDENTITY`, 10 `NO_ASSET`. Cumulative missing track (269/304): 185 `ELIGIBLE_LOCAL_FILE_PENDING_APPROVAL`, 2 `CANDIDATE_LINK_ONLY`, 3 `FICTIONAL_CUSTOM`, 3 `AMBIGUOUS_IDENTITY`, 76 `NO_ASSET`, 35 missing pending; 344 external pending; 11 Legend restorations pending. See [progress ledger](mpr10-1/portraits/PROGRESS.md). Next: P3 Market batch 3/3 (35).

## 2026-12-15 — MPR10.1-A Batch 6: P3 Market 1/3 (40 identities)

Completed Batch 6 (P3 Market 1/3, 40 identities): 29 `ELIGIBLE_LOCAL_FILE_PENDING_APPROVAL`, 1 `CANDIDATE_LINK_ONLY`, 1 `AMBIGUOUS_IDENTITY`, 9 `NO_ASSET`. Cumulative missing track (229/304): 156 `ELIGIBLE_LOCAL_FILE_PENDING_APPROVAL`, 2 `CANDIDATE_LINK_ONLY`, 3 `FICTIONAL_CUSTOM`, 2 `AMBIGUOUS_IDENTITY`, 66 `NO_ASSET`, 75 missing pending; 344 external pending; 11 Legend restorations pending. See [progress ledger](mpr10-1/portraits/PROGRESS.md). Next: P3 Market batch 2/3 (40).

## 2026-12-15 — MPR10.1-A Batch 5: P2 WWE (27) + TNA Wrestling (22) — all P1 & P2 complete

Completed Batch 5 (P2 WWE 22/27, P2 TNA Wrestling 15/22): 37 `ELIGIBLE_LOCAL_FILE_PENDING_APPROVAL`, 12 `NO_ASSET`. All 189 P1/P2 missing identities processed. Cumulative missing track (189/304): 127 `ELIGIBLE_LOCAL_FILE_PENDING_APPROVAL`, 1 `CANDIDATE_LINK_ONLY`, 3 `FICTIONAL_CUSTOM`, 1 `AMBIGUOUS_IDENTITY`, 57 `NO_ASSET`, 115 P3 Market pending; 344 external pending; 11 Legend restorations pending. See [progress ledger](mpr10-1/portraits/PROGRESS.md). Next: P3 Market batch 1/3 (40 identities).

## 2026-12-15 — MPR10.1-A Batch 4: P2 STARDOM (32 identities)

Completed Batch 4 (P2 STARDOM, 32 identities): 28 `ELIGIBLE_LOCAL_FILE_PENDING_APPROVAL`, 4 `NO_ASSET`. Cumulative missing track (140/304): 90 `ELIGIBLE_LOCAL_FILE_PENDING_APPROVAL`, 1 `CANDIDATE_LINK_ONLY`, 3 `FICTIONAL_CUSTOM`, 1 `AMBIGUOUS_IDENTITY`, 45 `NO_ASSET`, 164 missing pending; 344 external pending; 11 Legend restorations pending. See [progress ledger](mpr10-1/portraits/PROGRESS.md). Next: P2 WWE (27) + TNA Wrestling (22).

## 2026-12-15 — MPR10.1-A Batch 3: P2 NXT (42 identities)

Completed Batch 3 (P2 NXT, 42 identities): 13 `ELIGIBLE_LOCAL_FILE_PENDING_APPROVAL`, 1 `CANDIDATE_LINK_ONLY`, 28 `NO_ASSET`. Cumulative missing track (108/304): 62 `ELIGIBLE_LOCAL_FILE_PENDING_APPROVAL`, 1 `CANDIDATE_LINK_ONLY`, 3 `FICTIONAL_CUSTOM`, 1 `AMBIGUOUS_IDENTITY`, 41 `NO_ASSET`, 196 missing pending; 344 external pending; 11 Legend restorations pending. See [progress ledger](mpr10-1/portraits/PROGRESS.md). Next: P2 STARDOM (32).

## 2026-12-15 — MPR10.1-A Batch 2: P2 NJPW (42 identities)

Completed Batch 2 (P2 NJPW, 42 identities): 32 `ELIGIBLE_LOCAL_FILE_PENDING_APPROVAL`, 10 `NO_ASSET`. Cumulative missing track (66/304 processed): 49 `ELIGIBLE_LOCAL_FILE_PENDING_APPROVAL` staged outside live bundle, 3 `FICTIONAL_CUSTOM`, 1 `AMBIGUOUS_IDENTITY`, 13 `NO_ASSET`, 238 missing pending; 344 external pending; 11 Legend restorations pending. See [progress ledger](mpr10-1/portraits/PROGRESS.md). Next: P2 NXT (42).

## 2026-12-15 — MPR10.1-A Batch 1: pipeline, tests, P1 CWA, Live additions, AEW, ROH, CMLL

Built and tested the reusable portrait collector (`scripts/mpr10-1-portrait-collector.mts`), safe ZIP offline bulk importer (`scripts/mpr10-1-portrait-bulk-import.mts`), shared pipeline library (`scripts/lib/portrait-pipeline.ts`), and fixture tests (`tests/mpr10-1-portrait-pipeline.test.ts`, 21/21 portrait tests + `typecheck` passed). Completed Batch 1 (24 missing identities: P1 CWA 2/2 Cara Noir & MIRAI, P2 Live additions 2/2 managers + 3 `FICTIONAL_CUSTOM`, AEW 2 eligible + 1 duplicate-guard `AMBIGUOUS_IDENTITY`, ROH 3/3, CMLL 8/11 + 3 `NO_ASSET`). Cumulative: 17 `ELIGIBLE_LOCAL_FILE_PENDING_APPROVAL` staged outside live bundle, 3 `FICTIONAL_CUSTOM`, 1 `AMBIGUOUS_IDENTITY`, 3 `NO_ASSET`, 280 missing pending, 344 external pending, 11 Legend restorations pending. See [progress ledger](mpr10-1/portraits/PROGRESS.md). Next: P2 NJPW (42).

## 2026-12-15 — MPR10.1-A portrait automation handoff

MPR10 released PR #207 at 0fdf77847a6338456c73d3e6a5abd7ca9a9892e3, Vercel READY. Next scoped assignment is bulk portrait collection/restoration/import on `multiplayer-readiness/mpr10-1-authenticity-assets`; Antigravity first writer when owner launches. Read [assignment](mpr10-1/portraits/ANTIGRAVITY-ASSIGNMENT.md) and collection lists. 304 missing, 344 existing unassessed, 11 Legend restoration candidates. Commit/push every source or 25–50 identities, persist ledger and approved evidence; no production or new gameplay/calendar work. Ten promoter portraits approved; ZIP deferred to Codex. Other MPR10.1 decisions in issue #204 remain queued.

# Current PPW development state — MPR10 recovery and continuation

## 2026-12-14 · MPR10 · hosted runner scope

The prior tip passed authentic Genesis, the Chromium smoke suite and signed WebKit. Removed the misplaced WebKit-helper invocation from the Chromium shell. The same cases remain wired to both engines through their respective helpers. Recheck both mandatory workflows on this tip. [Evidence](mpr10/EVIDENCE.md)

## 2026-12-14 · MPR10 · native signed film verification

A signed playback fixture now measures actual media progress and the timed title boundary in both engines. It verifies unchanged signed request counts, accepts native byte-range media reads, and checks the premium and milestone controls at 320, 390 and 430 px. The existing Chromium request-race assertions remain. Local signed Chromium and all 330 PostgreSQL cases passed. Finish both hosted workflows at the verified tip. [Evidence](mpr10/EVIDENCE.md)

## 2026-12-14 · MPR10 · final adviser routing

Recruitment, renewal and post-show advice now use the active Right Hand throughout. The Contract Desk exposes fixed wages, per-date fees and a clearly labelled usage example while preserving the specialist’s estimates and delegation. The signed rest fixture runs in its own host process so the previous fixture’s cached World scope cannot affect sign-in. Signed playback, exact financial evidence and the final hosted gates are tracked in [evidence](mpr10/EVIDENCE.md).

## 2026-12-14 · MPR10 · integrated verification candidate

All three 26-week authentic finance cases certified. Morgan Hartley used the actual delegated queue for 12 activated renewals. All 39 company balances reconcile. The matched 13-company benchmark preserves the release’s SQL and request counts. Signed player checks and original cinematic and portrait findings are in [evidence](mpr10/EVIDENCE.md). Verify rebuild and authentic Genesis must finish at the same exact remote tip. Owner choices remain gated.

## 2026-12-14 · MPR10 · player experience and asset audit

Rest requests fence replays and respect the real contract window. Rival dossiers use published evidence and existing identities. The Wire checks near-fall paraphrases together with material falsehoods. The portrait inventory now uses actual Genesis and Legend IDs and includes approved bundle frames. Next, record the matched 26-week financial assessment, complete signed playback and run both hosted gates on the integrated tip. [Evidence](mpr10/EVIDENCE.md)

## 2026-12-14 · MPR10 · approved Premium Live

The approved mobile film replaces the default Premium Live clip. Source verification passed for all 12 films. The six original milestone and opening films were sampled and two owner replacement files identified. The recovery workflows were cancelled, and the continuation checkpoint exposed a stale Chromium contract-label assertion. See [evidence](mpr10/EVIDENCE.md). Next, finish signed playback, rest and dossier regressions, and the matched financial assessment.

## 2026-12-14 — MPR10 Antigravity recovery / Codex continuation

Sonnet rescued unfinished implementation at 31593e82dcdc9bbc56139220177f77081aba6287 (60 files, one commit). A–D reported implemented and targeted tests passed individually; not release-certified. B local portrait inventory/contact sheets, 344 remote images uninspected, cinematic logo audit/approved film integration pending; E raw 26-week runs invalid as three-way comparison (all disciplined/delegated offers rejected; recommendation submitted manually, recurring ledger misreads wages/staff); F evidence and full integrated verification pending. Hosted runs 49408086753 / 49408087020 launched on recovery. See [continuation](mpr10/CODEX-CONTINUATION.md) and [recovery note](mpr10/RECOVERY-CHECKPOINT.md). Personal Codex sole writer; owner-approved PPV attachment verified separately, no unapproved content/finance changes. No production or cron.


## 2026-12-14 — MPR10 commissioned

MPR9+9.1 released PR #206 at a320093b718228e50935066ad2d26913b3f74b59, Vercel READY with production alias, exact candidate 0a57a9a43cc47856f9540574eb9ea0dc131fdad4 passed 49369973878/49369973907. Recovery branch br-restless-bird-zarq6qv6; 179 original projections and 31,969 rows preserved at migration, Y2 W3 OPEN rev1696. Managed invitations and cron remain disabled. Owner approved exceptional recovery consent and preserved obligations/fresh rejoin policies. MPR10 sole active assignment on `multiplayer-readiness/mpr10-wrestling-universe` from released main, issues #204/#205. [Full checklist](MPR10-WRESTLING-UNIVERSE.md). Antigravity first writer, no production or paid calls. Content/economy changes and owner assets gated; continue all independent implementation.


## 2026-12-14 · MPR9.1 · Hosted verification time budget

Verify rebuild completed signed Chromium, WebKit, iPhone emulation and PostgreSQL on the preceding candidate. The main job reached its 28-minute limit during Programme acceptance before the annual gates. Its 40-minute job limit gives the existing signed and database checks time to finish. The independent annual command deadlines still apply. Verify both workflows on this tip. [Evidence](mpr9-1/EVIDENCE.md)

## 2026-12-14 · MPR9.1 · Solo Promoter Relations

The signed gameplay suite passed on the preceding candidate. The last signed iPhone case exposed an extra Supershow request in a truly solo World. Promoter Relations now uses its existing controller read to keep the solo tab local. A suspended partner with retained control can still have a confirmed event. Verify both hosted workflows on this tip. [Evidence](mpr9-1/EVIDENCE.md)

## 2026-12-14 · MPR9.1 · Locked recovery test

Verify rebuild reached the signed locked-capacity test after passing the freshness and poster budgets. The test now checks the provisional recovery message, the unchanged World phase and contract dates before the operator acts, and actual certification after recovery. The existing pre-lock consent test still expects unanimous approval. Verify both workflows on this tip. [Evidence](mpr9-1/EVIDENCE.md)

## 2026-12-14 · MPR9.1 · Signed freshness and image budgets

The preceding candidate passed authentic Genesis, hosted Chromium smoke, WebKit and unit checks. The signed freshness probe now returns the active tenure in its original one SQL statement. An inactive membership returns the signed-access denial. Both signed poster journeys retained their one-query image reads. Verify both hosted workflows on this tip. [Evidence](mpr9-1/EVIDENCE.md)

## 2026-12-14 · MPR9.1 · Published-result smoke fixtures

The signed WebKit job passed the preceding candidate. The main smoke job caught four mocked browser cases that still supplied current control instead of publication for a public report. The fixtures now mark their published records explicitly. The four original assertions passed locally. Verify both hosted workflows on this exact tip. [Evidence](mpr9-1/EVIDENCE.md)

## 2026-12-14 · MPR9.1 · Private projection and budget checks

The successor can see the outstanding promise and its deadline while the archived predecessor reply stays private. An unsafe career target leaves both offices in place. The clean disposable PostgreSQL suite passed 328 tests before the final projection checks. On the repeated matched workload, normal lock used 1,617 and 1,732 statements with the same request and write counts. Confirm the two hosted gates for this verified remote tip. [Evidence](mpr9-1/EVIDENCE.md)

## 2026-12-14 · MPR9.1 · Hosted budget follow-through

Authentic Genesis passed on the first integrated candidate. The existing signed Business query budget exposed extra round trips on WebKit. The revised receipt now checks and locks the current authenticated account in its existing insert. Signed Business passed locally with the original assertion. The same checkpoint tightens suspended draft submission and electorate fencing. Verify both workflows on the new tip. [Evidence](mpr9-1/EVIDENCE.md)

## 2026-12-14 · MPR9.1 · Integrated verification candidate

The suspended manager’s two confirmed cards certified across an intervening off-week. Transfer followed the last publication. Signed Chromium followed the existing bilateral agreements across 2→3→5→2 managers. Two complete migration applications preserved 179 original projections. The matched 13-company workload measures the bounded authorization cost. Verify both hosted workflows on this exact tip before owner review. [Evidence](mpr9-1/EVIDENCE.md)

## 2026-12-14 · MPR9.1 · Lifecycle and partnership integration

Suspension now commits before World transfer and protects reserved seats, confirmed cards and signed partnerships. Login, signed commands and private reads consult durable access state. Career moves use the shared handover boundary. Promoter Relations lists active human partners while keeping the existing one-pact and annual-event limits. Typecheck, 39 targeted PostgreSQL cases and the 320/390/430-pixel signed Chromium invitation journey passed. Continue targeted frozen-tenure coverage, measurement and hosted gates. [Evidence](mpr9-1/EVIDENCE.md)

## 2026-12-14 · MPR9.1 · Competitive integrity checkpoint

Human roster bids now use the seeded decision window. Published rival reports remain available across custody. Home identifies saved recovery votes as provisional. Seventeen focused PostgreSQL cases passed. Continue access suspension, tenure cleanup and human partnership lifecycle work from the verified remote tip. [Evidence](mpr9-1/EVIDENCE.md)

## 2026-12-14 — MPR9.1 commissioned (implementation not started)

MPR9 ada0c9c0b6f26b7d6fd4d0690b0329e19ab9c3a3 passed exact-tip Verify rebuild 49280738796 and Genesis 49280739110, but independent review 23de17805b39aa527b0b24f6863b0f6ca93456dc blocks beta: 5 high, 6 medium, 1 low. Sole active assignment [MPR9.1](MPR9-1-SECURITY-INTEGRITY.md) on `multiplayer-readiness/mpr9-1-security-integrity` from UNRELEASED MPR9, not main. Owner clarified human-only talent sharing and bilateral joint Supershow are intentional: fix M4 lifecycle/partner selection, never remove features. Production remains MPR8.6. Preserve one World and 2–5 managers. No production, merge, release, live invitations, reset, paid calls or cron. MPR10 authenticity/portraits issue #204 deferred.


## 2026-12-14 · MPR9 · Hosted fixture reliability

The integrated candidate passed all 328 local PostgreSQL checks and signed Genesis passed on its hosted retry. Verify rebuild exposed two intermittent legacy fixtures after the signed journeys. The venue case now fixes the World identity that seeds its bookings. The correspondence case holds the mocked reply while it verifies the existing claim blocks the concurrent update, then checks disclosure before publication. The signed Genesis fixture waits for authenticated session readiness before onboarding. Resume from the remote assignment tip and verify both hosted gates at that SHA. [Evidence and run history](mpr9/EVIDENCE.md)

## 2026-12-14 · MPR9 · Final tenure and integration checks

The handover withdraws queued renewals from the former controller’s tenure. Authentic Genesis partnership verifies normal off-weeks without consent or fabricated results. The targeted compatibility cases passed for Backstage, show economics and the eligible-promotion comparison. The branch has a real signed 2/3/5-manager Chromium journey, genuine Genesis progression and handover tests, a matched 13-promotion workload, and two identical populated migration rehearsals. The first hosted checkpoint exposed the original AI fallback flag and a default signed read budget. The candidate preserves both. See [MPR9 evidence](mpr9/EVIDENCE.md) for verified policies, exact-tip gate history and release review. No live enablement has been authorised.

## 2026-12-14 · MPR9 · Initial implementation and baseline replay

The commissioned remote tip was verified against released MPR8.6. The repeated off-week advance failure and the Programme stale form from the pinned review are addressed. Fifteen targeted tests passed on disposable PostgreSQL. Invitation, safe claim and handover, and scalable consent are implemented with the private beta controls gated. Continue the signed manager journeys, migration rehearsal, matched workload and exact-tip hosted gates. [Evidence and policy](mpr9/EVIDENCE.md).

## 2026-12-14 — MPR9 commissioned

MPR8.6 released via PR #203 at dc252966b1c1796d3411eb5da4e3931e4bf9cd1d, Vercel READY; verified candidate 478fc1ac5d0f4a87cd18e27c98f589d7f534a58e, hosted checks 49172321012/49172321020. Recovery branch br-restless-tree-zahn8b6g READY without compute; migration 0244 preserves ten existing table projections, Y2 W2 OPEN rev1675. MPR9 sole active assignment on `multiplayer-readiness/mpr9-invited-multiplayer` from released main; issue #192 and [MPR9 checklist](MPR9-INVITED-MULTIPLAYER.md). Implementation not started. No production, release, paid calls, cron, reset or world advancement; preserve two-player defaults and gate new policy for owner approval.



## 2026-12-13 · MPR8.6 · Compact Almanac and signed iPhone verification

Hosted iPhone verification on `26f27a69` caught a second navigation row moving Almanac records below the approved initial phone layout. Promoter Relations now sits in the existing Almanac header, with its original archive tabs and keyboard focus behavior. The signed December journey confirms record position, filter hit areas, privacy and routes. Check Verify rebuild and authentic Genesis on the same remote tip. [Evidence](mpr8-6/EVIDENCE.md).

## 2026-12-13 · MPR8.6 · Existing return-match commitments

The hosted signed WebKit journey on `68859545` found that a PPV hold could remove a promised title rematch from the normal preview before its deadline. Existing return-match commitments now take priority. Review the signed journey with the dedicated PPV protection case and use GitHub Actions for verification of the exact tip. [Evidence](mpr8-6/EVIDENCE.md).

## 2026-12-13 · MPR8.6 · Integrated release-review checkpoint

A–E are complete on `multiplayer-readiness/mpr8-6-player-experience`. Signed Chromium, the matched authentic 52-week Worlds, certified tag and PPV story checks, and the two populated 0244 rehearsals passed locally. The clear-angle path dropped from seven taps to six. Signed offer cards distinguish the weekly review target from the mandate, and the booking ticket bills an established tag team by name. Ordinary two-company weekly lock remains at 587 SQL statements and 223 changed rows. F requires Verify rebuild, including signed WebKit and the annual gate, and authentic original-main Genesis on the same remote tip. See the evidence and workflow history before release review. [Evidence](mpr8-6/EVIDENCE.md).

## 2026-12-13 · MPR8.6 · Player experience implementation checkpoint

Rechecked the pinned MPR8.4 review against released MPR8.5. Implemented regional TV replacement quotes, shorter booking flows, department-first navigation, wrestling billing, press tradeoffs and Head Booker PPV build. The 34 targeted commercial, press and broadcast cases passed. Both matched authentic 52-week Worlds certified and all 13 companies survived. The prior 12-week programme lifecycle and revocation passed. Continue integrated mobile, billing and TV-to-PPV evidence from the verified assignment branch. [Evidence](mpr8-6/EVIDENCE.md).

## 2026-12-13 — MPR8.6 Player Experience Finalisation — commissioned, not started

Branch `multiplayer-readiness/mpr8-6-player-experience` from released bd74ab4a8e510a6c5b8066980a660df8db9e76ed. Complete [MPR8.6](MPR8-6-PLAYER-EXPERIENCE-FINALISATION.md) A–F from independent review issue #201, recheck against MPR8.5. No additional feature systems. MPR9 #192 retains scheduled off-week and concurrency corrections and up to five human managers. No production, release, paid calls, cron, reset or MPR9. Documentation-only commission.

## 2026-12-13 — MPR8.5 released

PR #202 at bd74ab4a8e510a6c5b8066980a660df8db9e76ed, exact candidate eab9f4c9c2b93ce8cfeb0606e83d737f73028aa4. Verify rebuild 49155571417 (242 main,16 WebKit) and Genesis 49155571371 (23) passed; 52-week AI World 471 shows, all eight AI promotions survived. Backup br-winter-violet-zaook4cb ready without compute. Migrations 0242/0243 applied in one guarded transaction; nine existing table projections identical, 605 shows/drafts, 514 contracts, 60 programmes, Y2 W2 OPEN rev1675 preserved. Production READY; public app 200, unauthenticated session expected 401. No cron or provider changes. Programme authority defaults off. Physical iPhone and genuine provider acceptance pending. Year 1 gap remains truthfully disclosed.

## 2026-12-13 · MPR8.5 · Signed Results and 52-week verification

Resumed from `2e2f89c5f7a2018a4e001051620d145a9961ef3c`. The signed journey returns from Brick’s report to the Tape Library before reopening the same certified show as Syble. The 52-week AI World passed on disposable PostgreSQL with all eight promotions surviving annual recalibration. See the exact-tip Actions checks and capture locations in the [handover evidence](mpr8-5/EVIDENCE.md#signed-results-return-and-52-week-verification).




## 2026-12-13 · MPR8.5 · Integrated review candidate

Parent `2af1f6c4579fe7e9822944b9097915f9e565a276`. A–F are integrated. Matched default lock used 592 SQL statements and 242 changed rows on both builds. The first opt-in rivalry chapter required 11 additional statements and eight metered row changes. Home, Contracts, Planner, booking and Results kept their request counts. Check Verify rebuild with WebKit and authentic original-main Genesis at the exact remote tip before release review. [Evidence](mpr8-5/EVIDENCE.md).

## 2026-12-13 · MPR8.5 · Integration checkpoint

Parent `a51a14ffdeed15a8e2f973790f94b7b5b5772eda`. Integration restored themed Road Agent contrast and linked optional crew findings to the certified receipt. The four historical v17 fixture requests and published reports match their commissioned snapshots byte for byte. Remaining F work is the matched read measurements and exact-head Actions status. [Evidence](mpr8-5/EVIDENCE.md).

## 2026-12-13 · MPR8.5 · E · Almanac and Results alignment

Parent `a5f4d7e5b6c57bea8f1aafc027f2519246b43165`. A certified 47-week archive now shows its actual coverage. Results portraits share a baseline and World ranks fit phones. Review the full and incomplete season evidence and continue F from the remote tip. [Evidence](mpr8-5/EVIDENCE.md).

## 2026-12-13 · MPR8.5 · D · Material Ringside facts

Parent `b5e716c184c3f199a8d62078bd61071985777b50`. The report separates the certified decision from the actual intervention and includes performed on-air stakes for a verified later bout. Ordinary v17 wrestling prose remains available. Ninety-two match, editorial and cache cases passed. Continue E from the remote checkpoint. [Evidence](mpr8-5/EVIDENCE.md).

## 2026-12-13 · MPR8.5 · C · After the Bell and on-screen managers

Parent `1e535f8e78b7bad91fc7124a0e048cc08d61b1a9`. Brick and Syble now debrief certified crowd, chemistry, contracts and staff contributions after the reveal. The signed manager shortcut and both advisers passed at phone widths. Metrics and crew notes stay available as optional details. Existing results cache and provider dispatch remain in use. Continue D on the verified branch tip. [Evidence](mpr8-5/EVIDENCE.md).

## 2026-12-13 · MPR8.5 · B · Delegated programme lifecycle

Parent checkpoint `098d21e8d04199fb829766a5e23301bff0c5e17e`. Programme management now requires a separate Staff Office instruction. The twelve-week disposable career certified a four-chapter rivalry and PPV finale, then a solo story that stopped advancing after revocation. The owner's confirmed programme remained active. Signed 320/390/430 preview and consent, 13 targeted cases, typecheck and build passed. Continue C on the verified branch tip. [Evidence](mpr8-5/EVIDENCE.md).

## 2026-12-13 · MPR8.5 · A · Contract renewal authority

Verified the commissioned parent `12503a08d4f33fe77db74f9d72d86caadced9fec`. Contract Desk and Talent Manager share the term-specific expiry instruction. Seven PostgreSQL checks covered the real mixed World Lock, takeover and expiry. The signed phone journey verified persistence and explicit reversal. Migration 0242 passed two populated disposable applications. Contract Desk still uses five reads. Continue B on the verified branch tip. Confirmed-departure debrief follows in C. [Evidence](mpr8-5/EVIDENCE.md).

## 2026-12-13 — MPR8.5 Creative Management — commissioned, not started

Branch `multiplayer-readiness/mpr8-5-creative-management` from released c3c4c1620fecf6a5ca77be39b2f4795dacda22ae. Read [MPR8.5](MPR8-5-CREATIVE-MANAGEMENT.md) and CODEX-START. Complete confirmed issue #200 scope A–F, including contract opt-out, Head Booker programmes, right-hand debrief, manager usefulness, results context, year-end and mobile polish. Independent review pending; do not act on unfinished review or start MPR9. No production, release, paid calls, cron or reset. Documentation-only commissioning.

## 2026-12-13 — MPR8.4.2 released; initial live acceptance improved

PR #199 at c3c4c1620fecf6a5ca77be39b2f4795dacda22ae, exact verified 2e9322c8 candidate; Verify rebuild 49129189810 and Genesis 49129189821 passed. No migrations, extra provider calls, credentials or cron changes. Backup br-holy-cherry-zak4xtiz READY without compute; Vercel READY, public app/auth checks passed. Y2 W1 live Ascension v17 (one Sol call) retained all three match recaps (two unchanged, one recovered), interview unchanged. Further context defects and creative-management feedback recorded issue #200. No claim of consistent long-run provider acceptance.

## 2026-12-13 · MPR8.4.2 · Ringside creative freedom candidate

v17 gives Sol ordinary match action and keeps certified outcomes and durable consequences with the World. Same-input publication retained all 13 legitimate recaps, up from 12, including all three synthetic Ascension recaps. Generation and cache stayed at 14 and 1 SQL statements with the same token ceilings. The matched signed weekly lock used 592 statements and 242 changed rows on both versions. Signed Results proves exact text through reveal and reload, plus certified recovery for malformed or contradictory model output. Resume from the verified remote branch tip. Exact-head Verify rebuild and authentic original-main Genesis are the release-review gates. The candidate distinguishes near-pinfalls in headlines from completed falls. Genuine live acceptance follows separate owner-authorised release. [Evidence](mpr8-4-2/EVIDENCE.md).


## 2026-12-13 — MPR8.4.2 Ringside creative freedom — commissioned, not started

Branch `multiplayer-readiness/mpr8-4-2-ringside-creative-freedom` from released 28863c915236b33efebb14cda08647223524cb7c. Owner approved material-facts-only editorial policy; ordinary reversible wrestling action is creative. Read [MPR8.4.2](MPR8-4-2-RINGSIDE-CREATIVE-FREEDOM.md), CODEX-START, prior evidence. Complete targeted implementation and real-pipeline automated acceptance, no API setup or extra provider calls. Genuine next-live acceptance remains pending. No production, merge, deployment, cron or MPR9. Documentation-only commission.

## 2026-12-13 — MPR8.4.1 released; live AI acceptance failed

PR #198 at 28863c915236b33efebb14cda08647223524cb7c, identical tree to verified candidate 759ecbdf8a7e9fc0798c2856e6d7c7a2cfb7d132. Verify rebuild 49120898049 and Genesis 49120898111 passed. Fresh backup br-crimson-bonus-za48xfuy READY without compute; no migrations or credentials changed. World Y1 W50 OPEN rev1579, 573 shows at release. Production READY. Y1 W51 v16 Sol report AAAAAARAr / AKO, 1 of 3 unchanged, 1 edited, 1 fallback. One call 24.285s, 2404 tokens. User rejects unnecessary replay and move ownership policing. Raw rejected text unavailable.

## 2026-12-13 · MPR8.4.1 · Four-way recovery in the signed iPhone journey

Parent `be46e40015110b2788abf5cce0e8a0c9132dd5a6`. Genesis passed 23 steps and WebKit passed 16. The main run cleared 513 smoke tests and the signed business journeys, then an iPhone assertion expected the old decisionless model paragraph. The unchanged input now proves exact lead plus certified ending through reveal and reload. The signed journey passed with six accepted fields, one edited and no fallback. No application changes. Require both matching push checks before release consideration. [Evidence and owner pack](mpr8-4-1/EVIDENCE.md). Resume only from verified remote tip of `multiplayer-readiness/mpr8-4-1-live-hotfixes`. Single writer. Genuine provider and physical iPhone acceptance pending. No release, live operations, paid calls, cron or MPR9.


## 2026-12-13 · MPR8.4.1 · Signed image verification follow-up

Parent `a494250b7d6bb22cdde1a103d21d057224b8f719`. Application candidate passed 322 PostgreSQL cases, 67 Ringside browser cases, 23 Genesis steps and both synthetic owner import rehearsals. Hosted WebKit cleared the 320 px tab check but the intercepted image did not appear. The revised signed host uses the authenticated poster endpoint and an in-memory WebP store. Chromium and typecheck passed again. No application changes. Check Verify rebuild and Genesis for this exact push. [Evidence and owner pack](mpr8-4-1/EVIDENCE.md). Resume only from verified remote tip of `multiplayer-readiness/mpr8-4-1-live-hotfixes`. Single writer. Genuine provider and physical iPhone acceptance pending. No release, live operations, paid calls, cron or MPR9.


## 2026-12-13 · MPR8.4.1 · Signed mobile and integrated candidate

Parent `39793a1334e833e9d957e0d6b098f2af7eb5f0a4`. Implemented all six phone corrections and reviewed the signed capture set. The same-input lock reached 516 statements and 196 writes on both servers. Three-way scored settlement and immutable press actions passed. The 194 focused cases passed, alongside the 5 psychology and 14 media cases, typecheck and release build. First checkpoint Genesis passed. Hosted WebKit caught a narrow Backstage tab and this candidate fixes the layout. Check both push workflows against the remote SHA. Owner review uses the two exact Sol exports. [Evidence and owner pack](mpr8-4-1/EVIDENCE.md). Resume only from verified remote tip of `multiplayer-readiness/mpr8-4-1-live-hotfixes`. Single writer. Genuine provider and physical iPhone acceptance pending. No release, live operations, paid calls, cron or MPR9.


## 2026-12-13 · MPR8.4.1 · Ringside replay and publishing

Parent `f7a507cbf62a802ef5cce37a66adeb502a95cb0f`. Both signed synthetic cards and the exact later archive survived. 191 focused cases plus 3 new cases passed. Generation and cached reads remain 14 and 1 statements in matched fixtures. Continue B and C. [Evidence and owner pack](mpr8-4-1/EVIDENCE.md). Resume only from verified remote tip of `multiplayer-readiness/mpr8-4-1-live-hotfixes`. Single writer. Genuine provider and physical iPhone acceptance pending. No release, live operations, paid calls, cron or MPR9.


## 2026-12-13 — MPR8.4.1 Live hotfixes and Ringside parity — original commission

Branch `multiplayer-readiness/mpr8-4-1-live-hotfixes` from 970ca223326e5b273551b40736a90595753c86b4. Read [MPR8.4.1](MPR8-4-1-LIVE-HOTFIXES.md), CODEX-START, original lab SYSTEM.txt and FINDINGS. P0 W46 Lottery mask AAAAFARARAF, zero of four AI recaps survived; exact raw rejected text not retained. Fix prompt-to-publish parity and six other owner defects. Genuine provider output acceptance outstanding; no paid call without approval. Complete A–C, no production, release, reset, cron, or MPR9. Documentation-only commissioning.

## 2026-12-13 — MPR8.4 released

PR #197 squash 970ca223326e5b273551b40736a90595753c86b4; exact tested 7117a155 tree, Verify rebuild 49105189650 and Genesis 49105189741 passed. Four authorised old backups deleted, fresh br-hidden-king-zauyrq8u READY no compute; migration 0241 applied, 537 booking records, 536 completed shows, 1 control, 566 assessments preserved, all delegation flags off. Y1 W46 OPEN revision 1460 at release. Vercel READY and public checks passed. Owner W47 playtest reported seven defects, AI all-four-recap fallback verified. No historical regeneration or live mutation in investigation.

## 2026-12-13 · MPR8.4 · Final release corrections

Parent `d5402935071d5d5378aad700d545fb71fcbc340c`. Notebook filters use the shared Arena Pulse selectors. Head Booker considers eligible established tag teams for vacant belts and permits standard three-ways when certified history or premium billing supports them and the cast fits. Signed phone review, shared lock, one-show preview and the focused booking replay are recorded in [Evidence](mpr8-4/EVIDENCE.md#final-release-corrections). Verify both hosted jobs against the pushed tip before release review. Physical iPhone acceptance remains open. Single writer.

## 2026-12-13 · MPR8.4 · Integrated review candidate

Parent `6945251a3b818f42fe9c59e576d7b8576115f60a`. A–D implemented. Twelve signed weeks on original-main plus the matched touring replay reached Y1 W13 OPEN. 13 delegated shows, 12 manual, no unfilled cards. New plans now use rival venue, ticket and production forecasts. Review the $180754 event deficit, all-singles sample and marginal W5 TV. Migration 0241 remains disposable-only. Build, 322 PostgreSQL cases, 107 browser cases and focused signed journeys passed. Require both Actions checks including WebKit on the exact reviewed tip. No physical iPhone acceptance yet. [Evidence](mpr8-4/EVIDENCE.md). Resume from the verified tip of `multiplayer-readiness/mpr8-4-player-experience`. Single writer. No release or MPR9.


## 2026-12-13 · MPR8.4 · Head Booker preview and weekly authority

Parent `83e5aec71708d3567dd7983aec18a3fee785a44c`. Both booking modes implemented with additive migration 0241. Typecheck, signed preview and revocation, 66 focused checks and the corrected disclosure test passed. Complete the running 12-week rehearsal and integrated checks before review. [Evidence](mpr8-4/EVIDENCE.md). Resume from the verified tip of `multiplayer-readiness/mpr8-4-player-experience`. Single writer. No release or MPR9.


## 2026-12-13 · MPR8.4 · Office, Booking Room and private Notebook

Parent `53b3d88d6bbab9036540ddccf35bf1456c64c7cc`. A and B implemented. Signed Chromium, 54 focused checks and 104 browser cases passed including three updated notification journeys on retry. Baseline lock 515 statements. Continue C and D with the authentic offline export and final evidence. [Evidence](mpr8-4/EVIDENCE.md). Resume from the verified tip of `multiplayer-readiness/mpr8-4-player-experience`. Single writer. No release or MPR9.


## 2026-12-13 — MPR8.4 Player Experience & Booking Efficiency — commissioned, not started

Owner approved Home/news/staff/Locker Room/Booking Room polish, consolidated Booker's Notebook and full optional AI Head Booker including one-show draft and ongoing explicit opt-in missing-card booking. Branch `multiplayer-readiness/mpr8-4-player-experience` from released 4b3a605efa0eae1542c3f16fd80685261dbb34c7. Read [MPR8.4](MPR8-4-PLAYER-EXPERIENCE.md), issue #196, CODEX-START. Complete A–D, no production, release, cron, reset, paid calls or MPR9. Documentation-only checkpoint; no new implementation or tests.

## 2026-12-13 — MPR8.2 & MPR8.3 released

PR #195 squash 4b3a605efa0eae1542c3f16fd80685261dbb34c7, identical tree to verified 7035f70d. Both hosted workflows passed (242 main, 16 WebKit, 23 Genesis). Production migrations 0239/0240 applied in guarded transaction, 536 existing drafts and completed shows preserved, Y1 W46 OPEN revision 1457 at release. Backup br-late-sound-zau5qkps READY without compute. Vercel dpl_Grf3D7AtRXG7RwkQh8S8ezk1idqp READY; public HTML 200 and unauthenticated session 401. No reset, paid upgrade or cron. Owner supplied physical iPhone feedback; issue #196. Authenticated game testing ongoing.

## 2026-12-13 — MPR8.3 · Signed promotion choice, career follow-up and editorial verification

Parent `291d376e095e8f574c6fa9989250217114344f03`. Recovered the existing work on 291d376e. Fixed the signed premium comparison label and partial commercial state. The original premium journey plus four career journeys pass in Chromium. Passed typecheck, release build, two-manager readiness, 322 PostgreSQL and 189 targeted tests, with the matched weekly SQL count unchanged at 515. Check both push workflows for this revision before acceptance, including WebKit and first-show coverage. Repeat only failed paths and preserve the MPR8.2 calibration. [Evidence](mpr8-3/EVIDENCE.md). Fetch `multiplayer-readiness/mpr8-3-living-careers` and compare HEAD to git ls-remote origin refs/heads/multiplayer-readiness/mpr8-3-living-careers before resuming. Single writer. MPR8.2 remains the unreleased baseline. No release, production, reset, paid calls, cron or MPR9.

## 2026-12-12 — MPR8.3 · Title commitments and starting companies

Parent `b7b1c1a169a16059c67209139f294ce07c17d67b`. C and D implemented, including additive 0240 after pending 0239. Three signed career journeys and authentic five-company Chromium comparison passed, five targeted PostgreSQL/domain tests passed. Existing consultation wording repaired. Next finish editorial and career edge cases and integrated measurements, then verify both workflows including WebKit on the final revision. [Evidence](mpr8-3/EVIDENCE.md). Fetch `multiplayer-readiness/mpr8-3-living-careers` and compare HEAD to git ls-remote origin refs/heads/multiplayer-readiness/mpr8-3-living-careers before resuming. Single writer. MPR8.2 remains the unreleased baseline. No release, production, reset, paid calls, cron or MPR9.

## 2026-12-12 — MPR8.3 · Certified career episodes and consent alternatives

Parent `dbb3e972ecbce99db532597ca8a74ffc2e18a10b`. A and B core implementation, 78 and 20 targeted checks passed plus 11 including new cases. Consent read still nine statements. Continue C and D, signed career and disagreement journeys and integrated E. [Evidence](mpr8-3/EVIDENCE.md). Fetch `multiplayer-readiness/mpr8-3-living-careers` and compare HEAD to git ls-remote origin refs/heads/multiplayer-readiness/mpr8-3-living-careers before resuming. Single writer. MPR8.2 remains the unreleased baseline. No release, production, reset, paid calls, cron or MPR9.

## 2026-12-12 — MPR8.3 · Ringside recovery

Parent `0d91d6c0a6e664d58cef8e24ba6d73e7bfd6cff5`. Synthetic production generator and related tests passed 173/173. Four allowance statements and one mock request unchanged. Continue A–D and complete E including integrated tests. [Evidence](mpr8-3/EVIDENCE.md). Fetch `multiplayer-readiness/mpr8-3-living-careers` and compare HEAD to git ls-remote origin refs/heads/multiplayer-readiness/mpr8-3-living-careers before resuming. Single writer. MPR8.2 remains the unreleased baseline. No release, production, reset, paid calls, cron or MPR9.

## 2026-12-12 — MPR8.3 Living Careers & AI editorial reliability — commissioned, not started

Branch `multiplayer-readiness/mpr8-3-living-careers`, parent verified MPR8.2 candidate `24d8ee518450dc51174dc26d36f88572f06e4339` (both exact-head checks passed). MPR8.2 is not released; live MPR8.1 unchanged. No production migration 0239 applied. Complete [MPR8.3](MPR8-3-LIVING-CAREERS.md) A–E including issue #194, using existing gameplay and scoped evidence. No release authority. Single writer. Documentation-only checkpoint; no new gameplay or tests. MPR9 remains deferred.

## 2026-12-12 — MPR8.2 · E · Protected rematch correction

Parent `59fa3b5ec24c4c26ff332e0fee1ff4bbd84c56d2`. Reproduced the mixed playtest failure at Revolution and fixed optional win conditions after protected finishes. Unchanged mixed acceptance and 49 focused tests plus typecheck passed. Fetch this tip and verify both exact-head workflows. Owner review only after both succeed. [Evidence](mpr8-2/EVIDENCE.md). Resolve this checkpoint with `git ls-remote origin refs/heads/multiplayer-readiness/mpr8-2-wrestling-authenticity`. Owner review and release remain separate.

## 2026-12-12 — MPR8.2 · E · Integrated verification

Parent `d157ca61b0f22f8d516c54102b820451ff2c5abb`. A–E implementation and paired evidence complete. Local unit and PG, signed Chromium, typecheck and release build passed. Exact revision acceptance requires both hosted checks green on the remote tip. Check Actions for this SHA before owner review. No other writer or release. [Evidence](mpr8-2/EVIDENCE.md). Resolve this checkpoint with `git ls-remote origin refs/heads/multiplayer-readiness/mpr8-2-wrestling-authenticity`. Owner review and release remain separate.

## 2026-12-12 — MPR8.2 · D · Premium proceeds

Parent `1297a24699a325d8715d25ede7bd54d08d798e4f`. Shared order valuation and forecasts complete. Typecheck, release build and 43 tests passed. Authentic candidate completed 13 weeks. Inspect paired evidence and finish signed screens and hosted verification in E. [Evidence](mpr8-2/EVIDENCE.md). Resolve this checkpoint with `git ls-remote origin refs/heads/multiplayer-readiness/mpr8-2-wrestling-authenticity`. Owner review and release remain separate.

## 2026-12-12 — MPR8.2 · C · Contract delivery

Parent `eaa1dcfd94caa1051433a6348bd3e897825fe0c2`. Certified runtime now affects both TV measures on new contracted cards. Paired 13-week checks and populated migration retry passed. D distribution and E integration remain. [Evidence](mpr8-2/EVIDENCE.md). Resolve this checkpoint with `git ls-remote origin refs/heads/multiplayer-readiness/mpr8-2-wrestling-authenticity`. Owner review and release remain separate.

## 2026-12-12 — MPR8.2 · B · Recurring series

Parent `e9d7bdba8b658891ce0b7fd1f593b67b8b1300c3`. Stock and inherited nights implemented, signed day overrides preserved. Typecheck and 70 tests passed. C delivery, D distribution and E integrated verification next. [Evidence](mpr8-2/EVIDENCE.md). Resolve this checkpoint with `git ls-remote origin refs/heads/multiplayer-readiness/mpr8-2-wrestling-authenticity`. Owner review and release remain separate.

## 2026-12-12 — MPR8.2 · A · Signature booking

Parent `0e3374752a3b53e92c62d62827b9ac8b92219ef0`. AI field selection, replacement billing, payoff rules and context angles implemented. 45 focused checks and the 52-week World passed. Continue B through E including the matched candidate. [Evidence](mpr8-2/EVIDENCE.md). Resolve this checkpoint with `git ls-remote origin refs/heads/multiplayer-readiness/mpr8-2-wrestling-authenticity`. Owner review and release remain separate.

## 2026-12-12 — MPR8.2 · Commissioning recovery

Parent `cb0918f7ed67f00861ac45de63776d70cc54f9d7`. Chromium focused offer heading corrected and checked after loading, 24/24 passed. Authentic 13-week baseline complete. Implement A next, then B–E. [Evidence](mpr8-2/EVIDENCE.md). Resolve this checkpoint with `git ls-remote origin refs/heads/multiplayer-readiness/mpr8-2-wrestling-authenticity`. Owner review and release remain separate.

## 2026-12-12 — MPR8.2 Wrestling Authenticity — NOT STARTED
Owner authorised preparation of the next Codex assignment. Branch `multiplayer-readiness/mpr8-2-wrestling-authenticity`, released parent `cd7a6e93adc29d9bdb6ab63c6480d54544c2b34a`. Read [MPR8.2](MPR8-2-WRESTLING-AUTHENTICITY.md) and CODEX-START.md. Complete A signature events/AI variety, B recurring TV nights, C contracted TV delivery consequences, D tier PPV economics, E integrated evidence. No broad economic overhaul; no production, release, reset, paid provider or cron. Documentation-only commissioning; no gameplay changed or new tests run. Resume from remote branch head, not earlier MPR8.1 instructions. MPR8.3 and MPR9 remain separate.

## 2026-12-12 — MPR8.1 released
PR #193 squash `cd7a6e93adc29d9bdb6ab63c6480d54544c2b34a`; exact candidate abd4371068f7f2be3f8397486c445f6394dfc6d3 passed Verify rebuild 49011940644 attempt 2 (242 main steps, 16 WebKit) and Genesis 49012129347 (23). First Chromium attempt had one intermittent Backstage-to-Market timeout; unchanged retry passed. Corrected obsolete Dojo assertion after final cosmetic pass, inspected signed WebKit screenshots. Neon backup br-holy-brook-zaqp47mu READY without compute; code-only release, no migration. Vercel production deployment dpl_BToHU9v7cD8dypGMd17DAXt8ifch READY. Physical iPhone acceptance and authenticated live smoke remain separate; no claim of those checks. Preserve all released behavior and approved layouts.

## 2026-12-12 — MPR8.1 · Owner-requested final cosmetic correction

After inspecting all ten comparison sheets on `0225c1f86ce1265496ed9d13ea524a7b16a82ec9`, the owner requested correcting remaining minor differences before release. Replaced market advanced contract-type, role and creative-rights native selectors with existing accessible choice dialogs; scoped legacy purple offer/preset styling to Arena Pulse navy/cyan/gold; condensed Dojo trainer, occupancy/stipend metrics and placement action rows; tightened current/next commercial card density. No changes to contract terms, production, simulation, permissions, data reads or writes. Updated the existing signed role/rights and exclusive-offer browser interactions for actual pop-outs, retaining original role set and persisted-offer assertions. **Source changes committed; exact-head CI and fresh visual checks pending.** Earlier ten comparison sheets describe pre-correction candidate. Physical iPhone acceptance remains separate. No production access or release authorised by this checkpoint.

## 2026-12-12 — MPR8.1 · Visual comparison and reliability candidate

Resumed at `edc7d6fd9e4003edfa523fc96cbb9df8d57f7348`. Implementation and [ten comparison sheets](mpr8-1/README.md) at `6253a7856c0ee332b1cb48dc613df8d06f246600`. The handover commit changes development records only. All ten screens and four reliability items are ready for owner review subject to the checks on the pushed commit.

Typecheck, build, legend bundle, 1,537 unit cases, 318 separate PostgreSQL cases, four recruitment browser cases and eight signed Chromium journeys passed locally. Verify rebuild (including signed WebKit) and Verify authentic original-main Genesis must both be green on the exact branch head. Check the [branch runs](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/actions?query=branch%3Amultiplayer-readiness%2Fmpr8-1-visual-fidelity) against `git ls-remote origin refs/heads/multiplayer-readiness/mpr8-1-visual-fidelity`. Physical iPhone acceptance and release decisions remain with the owner. No merge, deployment, production access, provider spend, economic changes, cron or new phase.

## 2026-12-12 — MPR8.1 · Scoped portfolio, weekly advice and renewal review

Parent `33bd543929b27ceebc00730ed9e4a0bf65a848dd`. Only the career portfolio requests signed mentorship and the eight-week progress strip. Restored the original roster response. Added partner, cash, timing and sealed status to commercial confirmations. Corrected the stale change summary to the effective start after settlement. Signed Chromium verified changed eligibility, no resend, cancelling a network bid, one sealed sponsorship and an expired receipt. Accounted for the earlier WebKit transport-abort failure by dropping a completed receipt at the browser fetch boundary and asserting server APPLIED before retry. Signed thirteen-week development, Right Hand, linked booking and visual journeys passed. Typecheck passed, local unit rerun 1537 passed and 305 database cases skipped after updating the obsolete three-count assertion. Full PostgreSQL 318 passed before the directory scope refinement. Repeat integrated gates.

Finish visual sheets and all final exact-commit checks. WebKit rerun pending. Resolve the checkpoint with `git log -1 origin/multiplayer-readiness/mpr8-1-visual-fidelity` after fetching. Release remains separate.


## 2026-12-12 — MPR8.1 · Booking Room and linked running order

Parent `0f196f13edf23e282cd68848e5a05a61c4ccafc6`. Plan and Delegate open Planner and Staff Office Delegation. Continue a programme uses the current editable angle starter. Explicit draft and review actions retain the consent and confirm path. Restored original Backstage navigation order after the hosted presentation-recovery failure. Typecheck and 35 local wizard, recovery, Home and full booking checks passed. The signed visual test passed across 320, 390, 430 and 1280 in Chromium. It checks Dossier transitions, owner-only working ties, Dojo placement and reload, stable ticket renders, and a signed programme promo, match and attached assault through mouse, keyboard, native touch, save and reopen. The same job is wired to hosted WebKit with a tap alternative. No submission on review.

Next inspect the paired evidence, refine density and verify the integrated candidate. Resolve the checkpoint with `git log -1 origin/multiplayer-readiness/mpr8-1-visual-fidelity` after fetching. Release remains separate.


## 2026-12-12 — MPR8.1 · Weekly priorities, sealed offers and current quotes

Parent `315ac05260d5c590055fe47d497b0aab2a9faad9`. Private market recovery retains edits and targets a single eligible person. Home groups real decisions, alternatives and updates. Public reach and territorial context share the existing Industry query. Ratings War uses pop-outs. Investment compares a real draft on demand and Touring renders the existing forecast by venue and scenario. Typecheck and signed Chromium mpr7-business, mpr8-competitive and mpr81-private passed including all nine route and scenario combinations, three levels, rival privacy, saved move edit, two stale submissions and a dropped successful receipt with one persisted offer. Thirteen Home, notice and commercial checks and the recruitment journeys passed. Inspected 390px captures. Added the private journey to the existing hosted browser jobs.

Next finish Booking, investigate the previous hosted smoke failure and compare the integrated captures. Resolve the checkpoint with `git log -1 origin/multiplayer-readiness/mpr8-1-visual-fidelity` after fetching. Release remains separate.


## 2026-12-12 — MPR8.1 · Private talent desks

Parent `d69170263e6f780c19513b80c3d693aff25f9cae`. Grouped all Dossier tabs, expanded the actual Locker Room and added project progress, trainer identity and Dojo links. One owner-checked query on opening Locker Room returns up to six signed working ties, three projects and scoped published advice. No new inbox query or polling. Seven targeted PG tests passed including the five-read inbox and two-read directory. Typecheck, signed living-crowd manager change and iPhone dossier history passed after retaining the 65px safe area. Inspected 390px empty and populated views. Remote Commons photos fall back to initials on network denial. The existing adviser has no career-specific category.

Next verify the stale market and implement the remaining comparisons. Final evidence and integrated gates pending. Resolve the checkpoint with `git log -1 origin/multiplayer-readiness/mpr8-1-visual-fidelity` after fetching. Release remains separate.


## 2026-12-12 — MPR8.1 · Planner and certified wording

Parent `23dadbbfd6123e9a05c3f1ddb6431f58625e1933`. The signed planShow handler now validates and carries optional production. Planner shows the cost component and saved level. The weekly rail fits complete names. Result copy uses the certified sides and quotes angle headlines. Typecheck and 24 focused result, economics, territory and AI preparation tests passed. Three isolated Chromium runs of milestone17-mpr81-production (-g LEAN, STANDARD, PREMIUM) each created and edited drafts, checked legacy omission, rejected invalid input and confirmed a card through manual disposable settlement. Identical Crown Pavilion TV inputs quoted and settled production at $25,118, $29,550 and $35,460 respectively. No multiplier or migration change.

Next complete the ten visual comparisons and stale recovery. WebKit CDN denied locally, use existing hosted job. Resolve the checkpoint with `git log -1 origin/multiplayer-readiness/mpr8-1-visual-fidelity` after fetching. Release remains separate.


## 2026-12-12 — MPR8.1 Visual Fidelity & Reliability commissioned

MPR8 released PR #191 at `2b41bcb83faa3a1a7d9d8c6b9f3f6c642d8f6a43`. Owner identified incomplete Locker Room and Dossier layouts; ten-design audit confirms partial integration. Independent Astra review 7.0/10 (two disposable saves, 11 weeks, 75 shows, 69 targeted tests) archived at `reviews/mpr8-independent-assessment` commit `89b0d103b8ca1a5c4f851a057726e859bb0512d5`. Owner authorised [MPR8.1](MPR8-1-VISUAL-FIDELITY.md) on `multiplayer-readiness/mpr8-1-visual-fidelity`. Complete all ten exact approved interfaces plus production persistence, stale offer recovery, mobile usability and deterministic result wording. No economic overhaul, additional provider expenditure or production release. Actual paired signed visual evidence required. Commission documentation only; implementation pending.

## 2026-12-12 — Targeted MPR8 industry correction ready for owner review

Application checkpoint `89e65b87656a43e6145040a20f37ce184825793e` on `multiplayer-readiness/mpr8-competitive-living-world`. The one matched 156-week replay on seed 7241 signed 44 of 50 offers against 56 of 135 on the economic baseline. Regular road dates moved from 47 to 136, net event proceeds from $1,340,895 to $3,119,507 and losing road dates from one to 18. Supporting signings rose from 22 to 28, but Enhancement Talent appearances fell from 404 to 293. Only nine offers were submitted across years two and three. Overall hiring volume and late competition remain open for owner review. [Seed 7241 evidence and commands](mpr8/EVIDENCE.md#targeted-industry-correction-for-owner-review)

The focused checks, full typecheck, approved release build, unit and PostgreSQL suites, and signed MPR8 Chromium passed locally. No schema or design changes. Check Verify rebuild on the pushed documentation commit for the hosted result. Owner review is next. No release or scheduled advancement is authorised.

## 2026-12-12 — Final targeted industry correction commissioned

Owner authorised correction of sealed recruitment awards and profitable touring opportunities on verified `144b127a48110518e69497ad427a4123d92f98e9` (run 48898248972). Retain the economic calibration, progression, signed-save compatibility and approved UI. Follow the active section of [ECONOMIC-BALANCE-ASSIGNMENT.md](mpr8/ECONOMIC-BALANCE-ASSIGNMENT.md#2026-12-12--owner-authorised-final-industry-correction-active-assignment). Diagnose actual offer outcomes and route/venue quote consistency, implement both corrections, then focused tests and one matched 156-week seed-7241 replay. No broad laboratory or automatic release. Documentation-only commissioning; implementation pending.

## 2026-12-11 — MPR8 economic acceptance handover

The three-seed comparison and five-year management replay are complete. The pooled year-three margin falls to 34.7% and each matched world finishes with one Global promotion. In seed 7241, the reckless operator loses eight consecutive quarters, reaches WATCH and recovers after returning to the adaptive policy. The 15–25% diagnostic range remains unmet. Road receipts and contract awards fell despite profitable road routes and active sealed recruitment. The application checkpoint is `e6528db2cac9c609f9fce78af59f1792209a8cea`. The handover carries the full replay and verification record for owner assessment. The hosted Chromium verification job now includes migrations 0237 and 0238 in its repeat rehearsal. [Final measurements and tests](mpr8/EVIDENCE.md#final-economic-replay-and-owner-handover)

## 2026-12-11 — MPR8 venue production and creative comparison

The early economic replay found that some small companies still kept over half of their core receipts. The next candidate prices crew and staging by venue capacity in the existing production account and keeps the earlier cost rules for cards already frozen. National overhead rises by $50,000 per week at the first annual review. The focused six-week signed replay measured lower week-six demand and loyalty for repeated filler at identical ticket, venue, production and appearance prices. The final seeded comparisons are running from the revised calibration. A follow-up preserves the original cost calculation on existing two-manager supershow agreements and applies the new quote to new proposals. [Evidence](mpr8/EVIDENCE.md#mpr8-capacity-based-venue-production)

## 2026-12-11 — MPR8 economic calibration candidate

The economic candidate continues from commissioned commit `549885c05c329cfad6bc222b4983b6737a46d574`. Tickets use spending-sensitive demand and AI compares actual prices and venue costs. The annual review applies the higher Global bar and prospective operating overheads. Certified broadcast samples price new offers, and cancelled guarantees end at rollover. Poorly received unlinked repeat bouts affect return demand. Focused unit and PostgreSQL checks, signed Chromium and the populated migration rehearsal passed. The integrated three-seed comparison, five-year management replay and hosted verification are in progress. Owner review and release approval remain separate. [Calibration and validation progress](mpr8/EVIDENCE.md#mpr8-economic-calibration-candidate)

## 2026-12-11 — Final economic balancing commissioned; RELEASE BLOCKED

Runtime checkpoint `33494cc1c02fc476afaf7fa5a78af68efeb1a302` passed exact-head hosted verification and independent 24/24 annual replay. Owner requires meaningful mature-world challenge. Three additional laboratories completed 19 cases; higher Global bar, elasticity and TV valuation/cancellation are promising, but blanket cost increases damage Global viability, touring and recruitment. Implement the [final economic balancing assignment](mpr8/ECONOMIC-BALANCE-ASSIGNMENT.md) before release. It supersedes the previous economic acceptance only; all existing approved designs and other mechanics remain. No production access, merge, deployment, cron or provider spend. The external compact evidence package is optional; assignment includes key figures and exact tested policies. This is documentation-only commissioning, not implementation.

## 2026-12-11 — Integrated MPR8 refinement for independent acceptance

The refinement runtime was tested at `f72c14fc9d5b7e5d43117485fd3c1f8c439c472b`. Checkpoint `75fc770a9270b7bdacbb09aa3914da8a947a3bd6` fixed types and verified all seven signed contract roles. The final handover is the latest remote head of `multiplayer-readiness/mpr8-competitive-living-world`. All three seeds certified 156 weeks and reconciled 72 promotion-years. All five previously blocked seed-7241 promotions toured. The three seeds produced 57 Enhancement Talent awards and 1,493 match appearances under those terms. Median week-156 SQL fell from 1,044 to 960 statements, with released MPR7 at 995. The signed Business sample held at four reads and zero writes or polling. The archive records fewer five-star matches, changes in TV delivery and remaining cash growth. Local unit, PostgreSQL, signed Chromium and release-asset checks passed. Match the remote head to the hosted run before independent acceptance. [Refinement matrix and all ten signed designs](mpr8/EVIDENCE.md#owner-acceptance-refinement) · [Branch verification runs](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/actions?query=branch%3Amultiplayer-readiness%2Fmpr8-competitive-living-world)

## 2026-12-11 — Owner's MPR8 refinement checkpoint

Resumed from verified `31d4858cc19a74cdb0e8d3ac713315a034d215d4`. The owner reproduced seed 7241 in Colab and identified the low-awareness touring gate, the concentration of recruitment offers in headline roles and the gap in late-lock SQL counts. The candidate budgets road development from protected cash, expected contribution and six weeks of certified road receipts. Recruitment considers dated role capacity, and AI cards and retention recognise supporting work. Show preparation now reads and saves one bounded batch. The Dossier and Booking Room refinements are under signed browser verification. The three-seed final matrix is running, with the released and accepted MPR8 archives as references. [Refinement evidence](mpr8/EVIDENCE.md#owner-acceptance-refinement)

## 2026-12-11 — Signed Industry acceptance fixture

Continuing from verified remote `f8b1e4abff21f4aa2556c5b5d040abe0eb711de0`. That head cleared hosted Chromium and signed WebKit. Its signed Industry fixture still expected the former away route. The revised assertion checks the AI rival's own market, original TV day and zero certified travel cost, alongside the original contract award and simultaneous-TV assertions. This test-only checkpoint uses the preceding runtime and matched evidence. Local verification passed 1,531 unit tests, 317 PostgreSQL checks and both hosted-equivalent 52-week runs. The recovery probe passed with the streaming slot held by a rival. Match the latest branch SHA to the full hosted run for final acceptance. [Verification](mpr8/EVIDENCE.md)

## 2026-12-11 — Integrated candidate and matched evidence

Continuing from verified remote `fe2e4a96e2202f114d6931ba0bebf69008969078`. The three-seed matrix reached week 156 and all 144 promotion-years reconciled. Same-fixture Business reads, idle traffic, featured-act edits and signed migration preservation are recorded. A separate star and TV loss showed that zero historical income blocked re-entry. The candidate now offers the existing short PulseStream deal through certified live performance and the sealed market. The earlier hosted checkpoint passed WebKit and Genesis. Updated the Chromium journeys to find the approved navigation without losing their original assertions. Resume by checking `Verify rebuild` on the exact latest branch SHA before independent review. [Measurements, screenshots and independent replay](mpr8/EVIDENCE.md)

## 2026-12-11 — Booking Room and signed workspace integration

Continuing from verified remote `1ba11a44826dd5da88cb1c0282efc2759afd56a2`. Booking Room can explicitly save a private skeleton and apply it to an empty draft. It preserves attached angles and keeps talent and finishes in the existing editor. Finance and Show Planner share production budgets. Backstage uses the approved artwork and existing conversations, Dojo shows trainer availability, and Home separates current concerns, earned opportunities and updates. The populated release migration and backup restore preserved the original row digests. Signed two-manager challenge, existing multiplayer and focused booking, rest and career tests passed. The matched three-year run, full PostgreSQL rerun and hosted verification are in progress. [Checkpoint evidence](mpr8/EVIDENCE.md#booking-room-signed-workspaces-and-migration-rehearsal)

## 2026-12-11 — Contract hierarchy, competitive challenges and locker-room workload

Continuing from remote `5fe353b2c9c67227020aa1b1c42999375d538224`. The seven contract roles are available in negotiation, retention and roster filtering. Legacy signed values, wages, rights and dates are retained. Earned billing uses recent certified work and is shown separately in the dossier. Ratings War supports exact-preview human challenges with a four-week scoring window, certified results and a cooldown. The existing Backstage correspondence now supports agreed rest, and the Locker Room reads current roster conversations. Next, finish the saved Booking Room skeletons, signed screen parity, career safeguards and integrated acceptance. [Evidence](mpr8/EVIDENCE.md#contract-roles-ratings-war-and-locker-room)

## 2026-12-11 — Phase A touring and show production checkpoint

Started from verified commission `84f136ed62f8624e6e6280fdf2844bc7a10bc349`. The signed Show Planner saves a per-event production level. Territories offers an on-demand comparison of three routes using the same scheduled dates. AI compares active venues against the same financial forecast and budgets travel. Existing signed cards keep their fingerprints and Standard production. Migration 0232 was applied on disposable PostgreSQL 16 and replayed. Next, calibrate market-priced renewals with calendar-aware recruitment, then continue the seven-role contract and earned-standing integration. [Verification and limits](mpr8/EVIDENCE.md#phase-a-touring-and-show-production)

## 2026-12-11 — MPR8 commissioned; design/research complete, implementation NOT started
MPR7 released at b0416c5fa974e129a6b5694ecb519b25d22a0f2a (PR #189). Owner approved all ten designs and expanded roster hierarchy. Commission branch multiplayer-readiness/mpr8-competitive-living-world. Exact prototypes and amendments, five adviser reports, Phase0/0B findings committed. Start A economic foundations; then B competitive industry and roles, C locker room/careers, D integration, E final verification. No production access or release. Raw Colab archives supplied separately. No new gameplay tests run for this documentation-only checkpoint. Read CODEX-START and active assignment before editing.


## 2026-12-10 — Owner-approved Business designs integrated

Continued from the verified remote checkpoint `73ddb422db55777e29c57e782f3f4f572d945129` on PR #189. The existing Management Hub Business destination now presents all seven approved layouts. Finances retains warnings, recovery, spending limits and Right Hand advice after removing the separate Talent Manager financial outlook dropdown. The [design and assignment reconciliation](mpr7/BUSINESS-DESIGNS.md) records the working commercial and financial controls, the one-week featured-act term, and the deferred investment, contract and touring proposals. The three-year calibration evidence carries forward because the gameplay runtime is identical. The existing signed dynasty, broadcast market and Kayfabe journeys follow the approved navigation and retain their original assertions. The Ratings War shortcut keeps its shared Business read and the overview reserves more room for full cash figures on narrow phones. The signed freshness journey follows the Finance header and Event Accounts link and checks exact money after navigation, a stale response and a manager change. Match this branch's latest commit to **Verify rebuild** for integrated acceptance. Owner review and release are separate decisions.

## 2026-12-10 — Exact-head diagnostic reconciliation
The approved overview commit `cb40326eb85fe5b27ee8d98a7969389438094d75` passed hosted WebKit, browser, signed multiplayer and PostgreSQL checks. The hosted 52-week tier diagnostic still used the earlier recurring cash equation. Updated its read-only assertion to subtract featured-act costs, and to validate the receipt's cost, fulfilment, sales, availability and net. The same seed 7241 52-week diagnostic passed locally. The application tree is unchanged from the approved overview. The complete three-seed matrix remains applicable. Await the new exact-head Verify rebuild result and then deliver PR #189 for independent review.

## 2026-12-10 — Owner-approved Business overview
The approved design replaces the existing Management Hub Business overview at `#/business`. It keeps Finances, Activity, Event Accounts, Commercials, Territories and Company Standing in the requested 3×2 grid. It reuses the existing signed projection and mechanic controls. The other Business screens retain their layouts for separate owner-directed designs. The three-seed commercial matrix and migration rehearsal apply to the unchanged simulation. Signed overview captures and test results are in [MPR7 evidence](mpr7/EVIDENCE.md). Finish the final exact-head verification on PR #189 and hand the draft to independent review. Release and MPR8 remain separately authorised.

## 2026-12-10 — MPR7 matched verification checkpoint
The commercial runtime at `956fa463c68e2e3d9ae8ff0b1b4247ddf6343af0` passed 1,527 local unit cases, 313 PostgreSQL cases, signed two-manager Chromium and hosted WebKit, approved media, and 468 candidate weeks matched against released MPR6. Populated migration rehearsal preserved the promotion and ledger digests. Every promotion-year reconciled, 24 promotions finished healthy in each version, and year-three combined cash was $500.643m released versus $499.831m candidate. [Evidence, raw data and reproduction commands](mpr7/EVIDENCE.md). The branch's new evidence/test checkpoint requires its own hosted status. The major Business Office overview awaits a decision on the supplied rendered HTML. Existing desks implement and expose the commercial features. Next: incorporate the owner's layout decision and finish its signed acceptance if required. No independent Colab rerun has been performed in this Cloud session.

## 2026-12-10 — MPR7 certified commercial decisions
Baseline seed 7241 certified 65 weeks and all promotion-quarter cash reconciled. Current evidence did not establish a general wage cliff, venue exploit or need for a new PPV or network formula. Featured acts now use editable owner-fenced spending, the same deterministic AI pathway, one recurring receipt, actual managed-scene spotlight and private reporting. Deals exposes real review dates and bonus terms. Existing Staff and Territory routes surface cost trade-offs. Local commercial, release asset and signed 320/390/430/1280 Chromium checks passed. [Evidence and owner layout decision](mpr7/EVIDENCE.md). Next: complete the running three-seed released-versus-candidate matrix, exact-head CI and signed WebKit. Apply the significant Office overview only after owner approval of the supplied rendered layout.

## 2026-12-10 — MPR7 baseline and layout review
Fetched PR #189 and its branch at commission checkpoint 802cabe7ea8274d9f373a794a57a12dbaff7c79c. The released runtime is unchanged in this checkpoint. PostgreSQL 16 migrations were replayed from 0001 through 0230 on an empty disposable database. The seed 7241 rollover replay uses the new quarterly reporter through Y2 W13. The HTML Business Office proposal and Chromium captures are in [MPR7 evidence](mpr7/EVIDENCE.md) for owner approval. Next: verify first rollover cash/contract cohorts and focused counterfactuals, then implement commercial commands and receipts independently of the layout decision.

## 2026-12-10 — Owner commissions MPR7
Owner confirms previous raw three-year Colab archive unavailable and authorises proceeding. PR #189 on `multiplayer-readiness/mpr7-art-business` is the active implementation branch, released base 3c98a7c4. Follow MPR7-ART-BUSINESS.md and MPR7-ADVISORY-INVESTIGATION.md. Existing seed 7241 first-year P&L is available; reconstruct only missing causal evidence using focused disposable tests and bounded rollover replay; do not stall for archived files or repeat full matrix before implementation. Deliver one integrated commercial/creative/investment candidate, preserve current game and financial/AI/Neon guardrails. MPR8 remains provisional, no live operations or release authorised. Next concrete action: inspect existing finance/contract/venue/PPV/merch/manager and investment flows and add diagnostic comparisons before tuning. No gameplay changes made in this commissioning commit.

# Current PPW development state — MPR7 preparation

## 2026-12-10 — MPR6 release and consolidated advisory investigation
MPR6 PR #188 released at 3c98a7c4b2e4d868f30e9e8724ab7c782bb413ab; exact verified candidate ae007cb passed 253 mandatory steps; migration 0230 applied and production READY. Live Y1W45 OPEN revision 1425 unchanged at release. Current branch `multiplayer-readiness/mpr7-art-business` is planning only. Five Gemini advisory reports reviewed against released code, current 52-week seed7241 full per-company cash/P&L recovered from run 48523962295; all 8 ledgers reconcile. Smaller promotions also profitable; historical Y2 payroll cliff not confirmed in current Y2/Y3. Raw 3-year archive not retrieved; obtain from owner or focused disposable evidence if necessary. Read MPR7-ADVISORY-INVESTIGATION.md, MPR7-ART-BUSINESS.md, MPR8-COMPETITIVE-LIVING-WORLD.md. No gameplay changes or new simulation commissioned. Next: owner review/commission MPR7, then diagnostic and integrated candidate. No production changes, cron, reset, paid upgrades or extra AI calls.

# Current PPW development state — MPR6

## 2026-12-10 — Signed iPhone verification correction

Run 48517860847 cleared the earlier browser smoke failure and passed 235 main-job steps and all 11 WebKit steps. The signed show-results journey still opened PPV and weekly TV playback preferences in the old profile dialog. Follow the relocated Game Settings path in the signed fixture, preserving independent toggles and reload persistence assertions, all results/preview/privacy checks and subsequent KP journey. Fresh exact-head gate required; no production changes.

## 2026-12-10 — Integrated UI verification correction

Run 48504158253 passed WebKit and 507 browser tests, failing six: three shell fixtures retained the old hidden Administration expectation, video preview and Legend preference fixtures still opened the old profile panel, and desktop Ratings War label wrapped. Update tests to follow actual Game Settings route and assert non-operator visibility restrictions, retain all playback/no-extra-read and world-isolation checks, and compact desktop six-cell link typography without changing mobile geometry. Fresh exact-head verification required. No production or provider activity.

## 2026-12-10 — MPR6 player settings polish

Owner requested universal Administration department with player Game Settings and operator-only Admin, assistant preference moved to settings, no AI checkbox (new adviser selection saves existing opt-in true), and video preferences consolidated. Existing server authorisation and private advice fences remain unchanged. Existing players who previously saved an explicit opt-out can enable advice by reselecting the adviser; production CWA already opted in. Device video settings remain scoped to World/player. Browser assertions updated. Pending integrated verification; no production changes.

## 2026-12-10 — MPR6 final targeted acceptance checkpoint

Prior refinement 65535847e32d5839adf95d489e7ce16c2b5a61e2. Preserve factual boundaries for promoter claims: a third-person future transaction is not established by commentary; a rating must belong to its actual promotion. Added targeted regression cases. The existing hosted gate now includes one matched 52-week seed 7241 tier run with certified broadcast slot/delivery breakdown; no additional 156-week matrix. No production or live AI calls. Verification pending on this exact head. The live release remains unchanged.

## 2026-12-10 — MPR6 consolidated creative freedom refinement

Owner approved consolidated source refinement after Y1W44 read-only audit. Production advice flag configured for next authorised deployment, no budget increase. Public evidence validation and named wrestler voice/prompt changes are in 55a475bb0334b3f5aea67c8bea6d4bb743f263f4. Brick/Syble now receive bounded own-promotion blueprint, side aliases and previous chapter within existing claim query; no provider names or new per-screen reads. Offline diagnostic adds certified broadcast slot/status breakdown. Previous live release read-only sample: 36 AI-origin TV receipts, 27 fulfilled, 4 marginal, 5 short (CMLL 2, Titan 2, RevPro 1). Not the synthetic National outlier; no card-count or financial changes. Focused regressions added; exact-head hosted tests pending. No live model calls, production writes, merge, deployment or cron.

## 2026-12-10 — MPR6 creative freedom checkpoint

Owner approved consolidated refinement after Y1W44 audit. Public and wrestler dialogue changes implemented: shared evidence validation replaces promoter blanket ban on numerical figures and signing/result vocabulary, lively fan prompt and diverse topics, named voice precedence and representative new character profiles. Focused regressions added. Next checkpoint enriches private adviser context and broadcast delivery evidence before integrated verification. No live provider transport, production changes or release.

## 2026-12-09 — MPR6 integrated review candidate

Resume from the remote HEAD of `multiplayer-readiness/mpr6-intelligent-rivals` using CODEX-START. The draft PR points to the integrated candidate. The contract safeguard follows `d12f820471bbad06c7c409128828e28b790095b5` and binds second programme scenes to the contracts reserved for their bouts. The latest checkpoint isolates the mocked Terra test allowance ledger from the parallel PostgreSQL suite. Both tracks are playable. Migration 0230 adds the public statement archive and fenced editor copy. Managers confirm exact words using signed News actions. Both managers see the same published threads, including older AI attribution after ownership changes. Local focused, signed and paired tier checks passed. The draft PR tracks the exact-head integrated hosted run. Next owner actions are independent matched Colab and review of card volume, voices and mobile behavior. [Gameplay and screen evidence](mpr6/EVIDENCE.md) · [Calibration](living-world/CALIBRATION.md#mpr6-integrated-candidate)

## 2026-12-09 — MPR6 certified booking checkpoint

Resume from the verified remote HEAD of `multiplayer-readiness/mpr6-intelligent-rivals` following CODEX-START. The Track A checkpoint replaces the narrow pair lookup with eight weeks of certified, side-aware rotation and stages a second independent programme angle on suitable shows. The exact checkpoint is the first branch commit after prepared parent `ab1d6082e784172a7c30b66ecca2255441c9575b`. Track B, the paired candidate tier run and integrated verification are next. Local baseline and focused test evidence are in [CALIBRATION](living-world/CALIBRATION.md#mpr6-rival-booking-baseline).

## 2026-12-09 — MPR6 scope amendment: promoter wars

Owner explicitly approved genuine AI-generated promoter dialogue, persistent public thread continuity and AI/human/human public exchanges with player-confirmed exact responses. See the Track B extension in MPR6-INTELLIGENT-RIVALS.md. Existing provider/spend caps unchanged; prioritize shared weekly public editorial batch, at most one bounded extra World-level dispatch only if necessary within existing caps; zero live provider calls in development. No automatic human quotes, mechanical relations effects, rating/economy changes, production access or cron. This is the latest assignment instruction; earlier zero-new-dispatch wording is superseded only for bounded dialogue. Documentation checkpoint only, implementation and tests outstanding.

## 2026-12-09 — MPR6 prepared
Released parent `ef265bc3289560edf43593dd41c4656822136cfd` (PR #187 verified 252 CI steps and three 156-week independent Colab runs, Vercel READY). MPR5C complete/released. Active branch `multiplayer-readiness/mpr6-intelligent-rivals`; read [MPR6 integrated assignment](MPR6-INTELLIGENT-RIVALS.md). Booking and public promoter personalities; existing systems, unchanged ratings/economy, no new provider calls or production writes. Planning checkpoint only; implementation and verification outstanding. Older entries below are historical, not active instructions.

## Assignment 2 — owner-review editorial correction

The preceding exact candidate passed hosted CI, but owner review identified that Sol only selected scripted alternatives. This correction requests original paired Brick/Syble recommendations in one existing Sol Low batch, retains evidence-bound deterministic details and fallback per slot, and adds bounded certified standout cast/finish/position and crowd contrast to Results at weekly snapshot time only. Performer names and private IDs stay server-side; aliases are resolved locally. Selected voice is read with existing scope and stale/reveal fences. Migration 0229 is still unreleased; its additive column supports disposable replay. Exact-head hosted verification and live writing quality remain outstanding; no live call, activation, production access or deployment authorised.

## 2026-12-08 — Assignment 2 integrated candidate: Right Hand, staffing and sign-in

Track B is integrated on `multiplayer-readiness/mpr5c-assignment-2` after the Arena Pulse sign-in checkpoint `a58124a43a81eeb55803746b7df65c4e121d2830` and Track C `932a1ae42be0cefcb0f19e3b2ce743edd54f8975`. Brick/Syble selection and private weekly briefings are available on Home and in the existing desks. The Staff Office and match-scoring readers agree on per-seat vacancy grace. The two approved portraits and production-logo sign-in are in the release build. Read [the Assignment 2 handover](mpr5c/ASSIGNMENT-2.md#integrated-handover) and [the measured workload](living-world/CALIBRATION.md#mpr5c-assignment-2-integrated-workload). Match the branch HEAD to **Verify rebuild** on its draft PR for the hosted gate. The next decision is owner review, including physical iPhone presentation and any separate release or paid-editorial approval.

## 2026-12-08 — Assignment 2 checkpoint: Arena Pulse sign-in

The branch continues from the verified Track C head `932a1ae42be0cefcb0f19e3b2ce743edd54f8975`. The real login now uses the approved Arena Pulse hero and form, production PPW logo, and accessible access-code visibility. The six existing Chromium sign-in, sign-out and onboarding/control checks passed, and the release build verified the approved media. The ZIP manifest matched all six checksums. Next: finish the owner-scoped Right Hand cache, integrate both verified portraits and all advice surfaces, then run the combined disposable two-manager checks.

## 2026-12-08 — Assignment 2 Checkpoint 1: Track C Staff Evolution complete (Track B & Zip visual/login next)
Phase A released at `89f783f77929d1ec41d9790850c29d9682d05a53`. Branch `multiplayer-readiness/mpr5c-assignment-2` (prepared checkpoint `cfd812e35bfd38acbc411e53b4b6471dc7dd8354`) now completes **Track C (Staff Evolution & Consolidation)**:
- **Schema & CI**: Added idempotent migration `db/migrations/0228_staff_evolution.sql` (`role_slot` 1|2 for dual Commentators, `ppw_promotions.staff_grace_until_week_index`, slot-aware constraints on `ppw_staff_employments` and `ppw_sealed_staff_offers`); applied twice cleanly on disposable PostgreSQL and registered twice in `.github/workflows/verify.yml`.
- **Mechanics & Consolidation**: Implemented tier-based staffing bands (`LOCAL`/`INDEPENDENT`=0, `RISING`=3, `NATIONAL`=7, `GLOBAL`=10), 4-week grace on fresh Worlds and upward tier upgrades (`weekIndex < staffGraceUntilWeekIndex`), dual Commentator market hiring (`Lead` / `Co-Host`), proportionate soft coverage penalties (`coverageDrag <= 1.2`, `+4%` production surcharge past grace, Medical/Trainer fatigue recovery drag up to `1.5`), Trainer Dojo craft/safety scaling, Head of Refereeing lead, batched 4-weekly AI staffing parity (`settleAiStaffCoverage`), and compact Staff Office coverage UI. Optional weekly Staff Meeting preserved; audited `src/db/postshow-voice-batches.ts` (only invoked by `tests/postshow-voice-postgres.test.ts`, zero World Updating auto-dispatch).
- **Verification**: `npm run typecheck` (0 errors); `npm run web:release` (286 modules, 39 approved built media files); domain tests (`staff-coverage-domain`, `staff-office-domain`, `staff-meeting-brief`, `staff-meeting-voice`: `20 pass, 0 fail`); PostgreSQL suites (`staff-office`, `staff-workspace`, `staff-evolution` 3/3, `sealed-markets`, `mobile-workspaces-budget` 15 queries / 45,302 bytes, `show-economics`, `developmental-dojo`, `medical-availability`, `legacy-match-scoring`: 0 failures); Chromium `staff-office.spec.ts` + `backstage-staff-story.spec.ts` (`6 passed`); matched 52-week `tiers` seed `7241` calibration (`1 pass, 0 fail` in `120.8s`, all 8 promotions `HEALTHY`, `cash_residual = 0`).
- **Next**: Push Checkpoint 1, then implement **Track B (The Right Hand — Brick & Syble + cached advice + tests)** as Checkpoint 2 while awaiting owner attachment of `PPW-Assignment-2-Design-Handover.zip` for portrait WebPs, prototype visual parity, and the Arena Pulse Login redesign. No production deploy, merge to `main`, live Neon access, real AI requests, World advance, or cron activation.

## 2026-12-08 — MPR5C Phase A integration checkpoint

Phase A of the Week 43 correction is integrated from prepared head `6ed6003f97809cbabd995a8b7886ec9fefee5134`. The five-slot Sol fixture retained nine fields verbatim, cleaned one and replaced three from certified results. The two-manager Terra fixture retained 24 of 27 fields in one five-anchor batch using byte-identical public requests across altered private data. Signed Results and News still use five statements. Migration 0227 was rehearsed twice on disposable PostgreSQL. Draft PR #185 tracks the candidate. The first CI run caught the Sol angle prompt type mapping and the follow-up corrects it. The Business TV Watch reader now applies the same publication fence and keeps either accepted field independently. Hosted Chromium also caught a routine network warning being promoted by the phrase “signed agreement.” Priority now uses the verified network milestone key. Match the draft PR head to **Verify rebuild** before owner review. [Phase A handover](mpr5c/PHASE-A-HANDOVER.md) · [Workload evidence](living-world/CALIBRATION.md#mpr5c-phase-a-creative-freedom)

## 2026-12-08 — MPR5C active planning checkpoint
MPR5B released 47bf372fa25fec20e6fed46d2357f3e6b6fba6c9 (PR #183; 252 exact-candidate checks). Live W43 investigation: Sol FACT_VALIDATION after bounded recovery cap, Terra partial (Wire 1/2, Dirt 2/2, Hot Tag 3/8), Hydrogen/Sol correspondence 3/3 accepted. Owner directs substantially more creative freedom, selectable Brick/Syble assistant, staff mechanics and consolidation; see [MPR5C assignment](MPR5C-RIGHT-HAND.md), Issue #184, branch multiplayer-readiness/mpr5c-right-hand. A immediate correction first; B/C integrated after separate owner review/release. Planning only, no runtime code, new provider calls, production operations or MPR6. Next: complete A end to end on this branch, then draft PR and owner release review. Existing production stays unchanged. Exact staffing thresholds and character art/name design require later owner agreement.

## 2026-12-08 — Release preparation
Exact-head fe5ae7e517e146fd4fcf774a4bcf6392cdb9d09d passed 252 mandatory hosted rebuild steps (47941552974) and all 23 Genesis steps (47941539506). Main and the latest ready production deployment match released MPR5 c875d43d83bc03f2e8f21b869aebe8d73613c51b. Pre-release source review found a correspondence validation/storage mismatch: creative validator accepted 12–19 characters although migration 0226 requires at least 20. Restored DB-compatible code-point minimum and added paired regression tests; exact new-head verification pending. No database writes, provider calls, key changes, deploy, merge or cron. See [release handover](mpr5b/RELEASE-PREPARATION.md) for approvals and safe rollout.

## 2026-12-07 — Independent creative refinement review
Exact-head hosted Verify rebuild 47929839432 on 6f3f866bddba74dca65fe11e6b5c7e611b375a91 passed 252 mandatory steps (241 test + 11 WebKit), optional three-year gate skipped. Reviewed the production creative routes, preservation of strict legacy paths, actual raw-sample tests, workload evidence and private/public separation. Tightened two material factual holes found by source review: explicit losing-wrestler victory assertions without a named opponent in Sol match recaps, and Terra signing claims naming a different employer even if the correct wrestler and promotion appear elsewhere. Added paired offline regression assertions; no provider calls, budget/SQL changes or deployment. Exact new-head verification pending; no claim these new tests executed locally. No new broad model research; physical iPhone, live connectivity and consent/credit approval remain separate release decisions.

## 2026-12-07 — Creative Intelligence Refinement integrated candidate

Resume the fetched MPR5B branch on draft PR #183. The prepared remote was `fa250f2eab0c7a42014eb38510291c08ac9391d2`. Its local unit suite passed 1,492 cases with 288 PostgreSQL-gated skips. Hosted [47924564630](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/actions/runs/47924564630) passed WebKit but stopped before unit/PostgreSQL at a mobile Contract Desk masthead measurement taken while the portal was replacing its contents. The candidate uses a locator measurement that retries and still requires real bounds below 300 px.

- **Results:** Sol gets a shorter whole-card brief with styles, current names, repertoire, actual duration and crowd, ordered replay and per-slot history. It accepts temporary legal tactics and grounded paraphrase. It checks decisive spots, ownership, winner, format, title, unknown team fall, weapons, and spoken-angle cast and bookings. It keeps supported slot text and uses bounded deterministic recovery. Historical cache keys and the strict Groq/Terra-preview/Gemini Results validators are preserved.
- **Backstage and Staff:** Hydrogen/Sol use current portable ring identity and idiomatic messages. Match references are checked against certified opponents and results, and requests, preferences and jokes remain distinct from saved decisions. Sol Staff chooses existing options and explains the trade-off in each specialist’s voice, with financial evidence and clearance controlled by the game. One supplied Toni Storm sample is cleaned at the interface phrase `character proposal below`; all five raw responses remain verbatim in the test fixtures.
- **Wire, Dirt and Hot Tag:** Terra receives explicit distinct voices, confirmed public facts, one bounded optional premise, and recurring accounts. Public validation checks outcome direction, pin qualifier, number roles, reporting versus speculation, and reply grounding. Only the unsupported clean-finish post and its dependent reply are dropped from the raw Terra sample. The two-world disposable fixture changes private cards and correspondence, uses same-name identities, and captures byte-identical requests.
- **Local evidence:** approved-media release build, 1,499 unit checks (289 PostgreSQL-gated skips), 73 mobile Chromium cases, signed multiplayer, signed Staff and signed Results, and 28 targeted PostgreSQL cases passed. The expanded two-manager privacy run passed eight cases including weekly correspondence and sealed Terra. [Prompt and SQL measurements](living-world/CALIBRATION.md#mpr5b-creative-intelligence-refinement). The first integrated push, `a29ae7da`, failed hosted typecheck in [47929308639](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/actions/runs/47929308639) because two existing fixtures still unwrapped the former nested recovery type and the PPV fixture needed to narrow its wire token field. All three fixture types were corrected. Follow **Verify rebuild** on the exact current draft head. Local WebKit download was denied by the Cloud package allowlist; hosted WebKit is the candidate verification path.

No new provider calls, keys, deployment, production operations or MPR6 work. The 52-week/Genesis reference is retained and the optional three-year matrix is outside this pass. Owner release checks still include a physical iPhone, provider eligibility and participant consent.

## 2026-12-07 — ACTIVE assignment: Creative Intelligence Refinement
Owner approved a single consolidated Codex implementation pass to recover the stronger-model creative quality demonstrated in the Intelligence Lab, not another research phase. Start with [the active assignment](mpr5b/CREATIVE-INTELLIGENCE-REFINEMENT.md); its editorial direction supersedes older restrictive instructions but retains simulation, multiplayer, budget and production safeguards. Parent 5c8985a, hosted run 47917593737: 1491 unit passed, 1 failed, 288 PG-gated skipped; only failure was new R-Truth voice >160 characters, shortened in this checkpoint (not yet retested). WebKit and exact-parent Genesis passed. All five manual samples are checked into tests/mpr5b-playground-samples.test.ts. Earlier integrated run 47904867413 passed 252 mandatory steps. No further real AI calls authorised. No deployment/merge/activation/cron/MPR6. Implement all six surfaces, validate and push coherent checkpoints, record exact next steps for cross-account continuation.

## 2026-12-07 — Owner playground samples and bounded quality corrections
Five authorised manual synthetic requests completed; no additional calls, API keys, production provider activation, Neon access, live sharing, deployment or cron. Owner-reported generation time/token counts: Sol Medium Results 18.2s/435, Hydrogen Low routine 3.7s/1720, Sol Low complex 8.5s/174, Sol Medium staff 12.5s/380, Terra Low media 10.8s/576 (usage categories unspecified; no billing equivalence or runtime API proof). Exact-head hosted verification of parent a1546777dd7fae2815824201ced18698d9f480fe passed 252 mandatory steps, optional three-year gate skipped (47904867413). Retain routing. Raw outputs preserved in tests/mpr5b-playground-samples.test.ts, with actual fixture validators and adversarial tests. Results: admit tightly scoped singles near-fall paraphrases preserving actor, recipient, count and replay order; permit grounded survival headline and single-bout reference, retain other exact replay rules. R-Truth receives a named playful veteran voice; private messages avoid UI references. Staff and media prompts favour natural speech, Dirt speculation rather than repeated disclaimers. Public copy must not infer a clean win from pinfall alone; reject unsupported qualifier and dependent reply, not whole edition. Previous approved reports, gameplay, quotas and schema unchanged. New exact-head CI and local execution outstanding; no provider retries authorised. Playground runs establish prose and observed latency only, not real API authentication, quota entitlement, billing, privacy consent or production enablement.

## 2026-12-07 — Results terminology audit
The phrase `foreign object` is valid wrestling journalism for an actual certified foreign-object finish; moved it from the blanket technical jargon ban to a show/slot-scoped fact check. Other finish, weapon, interference and replay checks remain unchanged. Staff first-person `I won't` no longer trips the past-tense `won` filter. Added targeted regression cases; no live execution or new hosted verification claimed.

## 2026-12-07 — Pre-smoke validator audit (owner authorised five isolated requests)
Reviewed Results, wrestler dialogue, Staff and shared public edition restrictions. Keep immutable facts, private-data boundaries, replay/finish mechanics and per-field fallback. Relaxed only clearly innocuous language: short 20-character first-person texts and omitted final punctuation, generic conditional wrestler bravado, ordinary Staff wording/first-person leads, Hot Tag contractions, figurative victories and explicit rematch wishes. Added accepted/rejected regression pairs. Corrected actual portable `personaName` projection and stopped passing ring safety as professionalism. Smoke routine/complex timeouts now match runtime 40s/55s; synthetic evidence is retained by prior correction. No provider calls: this connector runtime has no isolated test credentials or repository checkout/network. Do not read production secrets or change production flags. Exact-head hosted verification and isolated test execution remain outstanding; use separately configured test keys and the existing five-call smoke harness. No merge, deployment, cron or live sharing.

## 2026-12-07 — Weekly reply receipt publication
Weekly response publication now resets the original read receipt atomically at OPEN, including deterministic fallback, and the inbox uses the latest published activity for ordering, archive revival and timestamp. Prevent mark-read during World Updating. Added a partial responded-week index to the unreleased migration 0226 and a disposable PostgreSQL unread assertion. One additional indexed UPDATE at weekly publication, no extra inbox SQL statement or provider call; new head workload and hosted verification pending. No production access or provider calls.

## 2026-12-07 — Independent weekly correspondence review
Exact-head hosted rebuild 47890802149 passed 252 mandatory steps (optional three-year run skipped). Corrected the personality-enabled private thread so a recorded response shows a pending receipt until the next weekly publication, even while UPDATING; legacy non-personality threads retain their old presentation. Avoided duplicating canonical promise copy when accepted editorial copy exists. Added publication-boundary assertions. Synthetic smoke now retains raw and validated synthetic writing, rejects a matching live Gemini key, checks single stopped Gemini completion and records per-call transport failure without aborting remaining tests. No live calls or production changes; new exact-head verification required.

## 2026-12-07 — MPR5B Final Intelligence Integration (weekly correspondence & six-surface candidate)

Resumed `multiplayer-readiness/mpr5b-living-intelligence` from reviewed checkpoint `b3d58ece9dd31da3a16e49e773bd71915cdd85ef` (exact-head hosted run [47877972143](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/actions/runs/47877972143) passed both `test` and `Approved broadcast films on WebKit`). Removed synchronous AI generation from `backstageDecision` RPC (`src/web/card-rpc.ts`) and moved wrestler correspondence onto the weekly World Updating cycle: Week 1 incoming messages and manager decisions save and apply existing authoritative rules immediately with deterministic fallback copy; after simulation certification, `processWorldUpdate` processes bounded promotion-scoped batches (`ppw_world_update_dialogue_jobs`, migration `0226`) across all meaningful conversation types (incoming messages, decision replies, and promise settlements) using personality, portable identity, career ambition, morale, trust, professionalism, intervening certified show events, active programmes, and up to four promotion-scoped prior conversations, publishing consistently at the Week 2 `phase = 'OPEN'` boundary with strict early-disclosure fencing during `UPDATING`.

Provider routing matches owner-approved architecture: routine wrestler correspondence on Gemini 4 Hydrogen Low (`gemini-4-hydrogen`, shared Gemini monthly USD ledger at doubled $1.50/$7.50 MTok including thinking tokens), complex wrestler correspondence on GPT-6.1 Sol Low (`SOL_ASTRA`), Results and Staff Meetings on GPT-6.1 Sol Medium (`SOL_ASTRA`), and Wire, Dirt Sheets & Hot Tag on GPT-5.6 Terra Low (`TERRA_LUNA`). Bounded promotion batches never mix different human promotions, never hold database transactions open during model calls, remove the 8-second interactive timeout (40s Hydrogen / 55s Sol within a 105s invocation budget and 120s claim lease), recover cleanly on interruption or HTTP/malformed failure with deterministic fallbacks and zero duplicate calls, and prevent stale `PROMISED` editorial copy from surviving promise settlement. The relaxed factual validator (`validateWrestlerEditorialTextDetailed`) allows natural wrestler speech with grounded names, numbers, and intervening events while rejecting invented bookings, contracts, promises, match outcomes, consent, medical claims, unverified numbers/names, and simulation leaks.

Local verification passed with zero real provider calls: `verify quick` (0 TypeScript errors), `web:release` (`total: 222,516` gzip bytes, all 39 approved built media, 12 intros, 95 original Legends + Heenan verified), `verify unit` (`1,485` passed, `0` failed, `288` PG-gated skipped), `verify postgres` (`293` passed + `4` Groq allowance passed, `0` failed, `0` skipped, including migration `0226` rehearsed twice and new `weekly-correspondence-postgres.test.ts`), targeted Chromium suites (`40` passed across `backstage-texting`, `phase47-commitment-recovery`, `manual-playtest-week`, `shortform-ai-lab`, `backstage-world-inbox`, `wrestling-ai-benchmark`), and five signed disposable PostgreSQL journeys (`promoters-cut2-backstage`, `milestone17-mpr5-living-world`, `milestone8-multiplayer`, `signed Staff Meeting`, `signed show results`). Prepared fail-closed isolated six-surface synthetic smoke harness (`scripts/mpr5b-real-provider-smoke.ts` + `scripts/mpr5b-synthetic-fixtures.ts`, dry-run and refusal guard verified; zero live calls made). [Checklist and provider inventory](MPR5B-LIVING-INTELLIGENCE.md) · [Workload evidence](living-world/CALIBRATION.md#mpr5b-weekly-wrestler-correspondence-and-final-intelligence-integration) · [Draft PR #183](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/pull/183).

Remaining owner-side items: exact-head hosted CI check on PR #183, owner-authorised isolated real-provider smoke run using synthetic fixtures and test keys, physical iPhone acceptance, live provider eligibility/credit verification, and partner private-data consent. No merge, deployment, production Neon mutation, live provider activation, paid requests, World Lock cron activation, or MPR6 work occurred.

## 2026-12-07 — Review hold: intelligence quality and completion guards

Review of `67a5bc02280ae37381367321a856bed8b90d668d`: exact-head rebuild 47867937996 and Genesis 47867974567 reported successful. The provisional Hydrogen routine / Sol complex wrestler routing is not implemented; the existing Sol Talk enrichment only picks one of three generic endings. Do not mark conversational intelligence complete or activate these providers until substantive bounded character dialogue, route-specific tests, real synthetic provider validation and owner/partner approvals are satisfied. Results diagnostics now distinguish Sol's grouped allowance from legacy Terra paid preview, preserve allowlisted error codes and require a single stopped completion for new incentive routes (Results, Staff and public edition). No production changes, provider calls or new paid charges. New branch CI is required for these edits.

## 2026-12-07 — Quiet-week Wire correction

Hosted run [47865527932](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/actions/runs/47865527932) passed WebKit and 512 Chromium cases. Its V22 World journey found that screening low-significance provider work also removed the public Hot Tag thread on quiet weeks. The threshold now applies only when dispatching the optional weekly batch. The Wire can still feature the best available public story. The disposable fixture verifies that story remains readable with zero calls. Review the corrected exact head on draft PR #183.

## 2026-12-07 — MPR5B integrated review candidate

Resume the remote `multiplayer-readiness/mpr5b-living-intelligence` head. The six surfaces use the existing Results, Backstage, Staff Office and public edition entry points. [Checklist and provider inventory](MPR5B-LIVING-INTELLIGENCE.md) · [Workload comparison](living-world/CALIBRATION.md#mpr5b-intelligence-lab-implementation)

The optional OpenAI routes require explicit feature and project approval. Sol 6.1 handles Results, Staff and the private Talk reply. Terra 5.6 handles the shared Wire, Dirt and Hot Tag edition. Existing provider settings and cached articles remain available. Migrations 0224 and 0225 add the grouped incentive ledger and cached Backstage voice choice. Both were rehearsed twice in disposable PostgreSQL.

Local checks include typecheck, the approved-media build, 112 focused tests, 63 targeted fixture and PostgreSQL tests, matched workload checks, and signed mobile Backstage and Staff journeys. Staff sign-in timed out after the first mobile journey in a shared process. Staff passed in a fresh process. The first full unit run caught six Terra-only cache mocks. The corrected nine-test suite covers both Terra and Sol. Use **Verify rebuild** and **Verify authentic original-main Genesis** on the exact head of [draft PR #183](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/pull/183). Owner review covers physical iPhone, live provider eligibility and partner consent. No live sharing, provider activation, paid requests or production operations occurred.

## 2026-12-07 — Results evidence implementation
Results now gives Terra and Gemini the same certified replay policy as the shared fact validator. Exact action beats can survive finalisation in order. Unknown decisive moves stay unnamed. The bounded brief carries repertoire as style context, and uncompleted angle dialogue stays out of the provider brief. The existing claim/cache version and production flags are unchanged. 102 focused Results, recovery and Gemini cases passed using fixtures. Next work covers Dialogue, Staff and the shared Wire, Dirt and Hot Tag edition.

## 2026-12-07 — Intelligence Lab initial research complete
Initial playground research A–AB complete (28 labels, exploratory single samples across six areas). See [findings](mpr5b/intelligence-lab/FINDINGS.md) and [implementation handover](mpr5b/intelligence-lab/IMPLEMENTATION.md). Provisional Sol 6.1 Results/Staff/complex dialogue, Hydrogen low routine dialogue candidate vs Terra 5.6, Terra 5.6 Wire/Dirt/Hot Tag; secondary providers only if validated. PPW Test Sol incentive billing verified by owner; live sharing not authorised, other model billing and Gemini key/credit unverified. Raw later prompts/transcripts remain in chat; repository records scenario summary and observed evidence, not complete raw archive. Runtime validation, exact provider IDs/prices, actual single-turn latency, rumour premise variety and integrated checks outstanding. Research-only checkpoint, no runtime or production changes, paid calls, deployment or cron. Next: implement on this same branch only with owner direction, according to the handover, preserve existing game and Neon budgets.

## 2026-12-07 — Intelligence Lab research checkpoint
Owner authorised dedicated AI quality research before further MPR5B integration. Google recurring credit £7.63 and enforced £7 cap shown by owner; owner reports GEMINI_API_KEY saved production-only as Vercel Secret, no redeploy; key not tested, activation flags not changed. Exact-head 08dd98c integrated run 47706516435 succeeded (including PostgreSQL 287 tests and 52-week simulation; optional three-year replay skipped); physical iPhone and live writing outstanding. Results audit found contradictory creative permission vs Terra/Gemini evidence override, conditional repertoire omission, and local recovery affecting published prose. Workshop pack at docs/development/mpr5b/intelligence-lab/ with six synthetic fixtures (five adapted from existing benchmark), matched A/B instructions and hard-fact rubric. No runtime code, schema, tests, provider calls, production access, deployment or new Neon load; research only, no new CI claimed. Next: owner first Gemini A/B pair, evaluate and compare raw vs validated output; complete remaining call-site audit and wider dialogue after results.

## 2026-12-06 — Integrated regression correction and workload evidence
Run 47703177858: WebKit 11/11, unit 1468 passed (283 skipped PostgreSQL-gated), signed browser gates passed, PostgreSQL 286/287; sole failure was fixture teardown FK from new portable persona. Fixed cleanup dependency order without weakening assertions. Genesis 47703177780 passed 23 steps. Added actual read-only populated story mail and cached Terra/Gemini report measurements; final CI pending. Matched released MPR5 run 47688910001 vs candidate 47703177858: signed owner Results 5 SQL/9 rows/3922 SQL result bytes/3501 HTTP bytes unchanged, zero changed rows; Backstage 600-person inbox 5 SQL/101 rows/20288 bytes unchanged; Contract Desk 5/122/75520 unchanged; six-view 643-person mobile session 15/86/45270 unchanged. Private creative advice mail 1 SQL/2 rows/3295→3545 bytes (+250, within prior budget); elapsed timings not comparable on shared runners. Interrupted report settlement records claimed model with unknown dispatch, duration and tokens (never zero or invented actual provider); admin shows fallback without recorded attempt separately. No new routine reads or provider calls, no production access; Gemini key absent per owner, flags off. Physical iPhone, real model quality/billing and final exact-head gate pending.

## 2026-12-06 — Staff fallback and typecheck correction
Run 47701681971 reported TS2514 from the tuple index in private request voice; narrow index explicitly. Added optional once-only Gemini-to-Groq private Staff consultation backup, requiring separate owner-approved flag, remaining time, same scoped pending claim, valid membership/control/open revision and same validator. No automatic paid retry or fallback after valid partial content. Added mock routing/privacy/deadline/fence tests. No provider activation; exact-head CI and measured workload still pending. Prior run 47699629784 reached 234 integrated + 11 WebKit successes with no failures before supersession; not a final gate.

## 2026-12-06 — Private conversation and historical persona integration
Ordinary Backstage creative/morale/momentum/contract/omission requests use shared voice under persisted personality flag; canonical management facts, specific counts, choice semantics and legacy non-opted requests preserved. Promise replies vary on fulfilled/broken without changing dates or status. Inbox preview adds one existing boolean. Story correspondence uses persona as of certified scene, projecting ring name/gimmick through existing indexed history pattern. History fixture and private/group/finale tests; corrected inferred near-fall/finisher attribution. Generated opted-in copy may change once at upgrade; no owner-authored text or mechanics changed. Extra indexed history lookups bounded to story candidates; measured bytes/latency and CI outstanding.

## 2026-12-06 — Expanded character/public voice and certified match copy
Added 30 named fictional profiles (34 total), guide-archetype fallback for story correspondence, shared Hot Tag public event voice and existing post-show prompt context. Existing gameplay personality, certified story decisions, team post voice and public-source gating preserved. Guide remains server-side for Backstage; public show uses existing projected identity, weekly awards fall back to named/stable voice. No roster cuts, added SQL statements, schema change or provider calls. Enhanced 4.75–5-star deterministic match judgments, actual replay and long-match duration, exceptional Final Bell headline with title priority. Added targeted tests; actual integrated verification, prose breadth, negotiations and wider private AI remain outstanding.

## 2026-12-06 — Fenced fallback journey regression
Extended the existing real disposable-PG certified Ringside journey for both primary Terra success and early 502 followed by Gemini success. Both retain stale/concurrent claim assertions, sealed publication and immutable facts; fallback variant asserts two dispatches, actual model/diagnostics including thinking tokens, no-call cache and rejected intruder. Global reservations mocked here; separate atomic allowance test exercises real SQL. Exact-head CI pending. No live provider calls.

## 2026-12-06 — Signed fixture migration correction
Prior reliability hosted run 47698342094 exposed the signed browser fixture’s fixed migration list ending at 0221: owner admin diagnostics attempted to read the missing column, causing a signed business timeout. Both 0222 and 0223 now rehearse twice before cloning the signed fixture. No production change or test relaxation. Exact-head rerun pending. Initial voice gate 47691403977 passed; diagnostics/Gemini integration and broader MPR5B work still require verification.

## 2026-12-06 — Metered Gemini integration checkpoint
Native Gemini 3.5 Flash-Lite bounded JSON transport, conservative shared monthly USD ledger (migration 0223 unapplied to production), explicit paid-project and main World feature flags, early Terra-failure fallback on same fenced claim, existing explicit cached Staff consultation opt-in, AI Studio budget/provenance display. No real provider call, account/credit check, activation or production access. Terra retains preference and 150s limit; Gemini fallback starts only within first 100s with 45s timeout, late failure uses existing deterministic fallback. Groq publication unchanged. Added mock and atomic PG tests; exact-head hosted gate pending. Previous reliability ac1df5926da8b8362fe924de6fc1c37b873f5b7f not fully verified at this checkpoint. Next: integrated fallback/caching and staff route tests, broaden personalities/Results prose, workload evidence and integrated D. Staff Groq fallback and broader wrestler conversation integration outstanding. No merge/deploy/cron.

## Prior records
# Current PPW development state — MPR5B

## 2026-12-06 — Live editorial reliability checkpoint
MPR5 PR #181 released at c875d43d83bc03f2e8f21b869aebe8d73613c51b, Vercel dpl_H3CAbFUkVDiy2swdwg7zgLxTAvxw READY. Initial voice checkpoint b28a33d3c566a410f313228ba7c9c372398d2735 passed run 47691403977 (251 mandatory steps). This checkpoint adds migration 0222 (unapplied to production), bounded live Ringside attempt metadata settled with existing cache updates, safe owner-only AI Studio display, preserved prior diagnostics in explicit retry audit, and tests. No new normal Results reads/writes or provider calls, no change to existing Terra/Groq budgets or retries. No local full repository execution; hosted checks pending. Actual workload, mobile and integration results outstanding. Historical failed W41 cause remains unknown; no historical regeneration. Next: verify gate, implement Gemini integration and routing, remaining A–D.

## Prior records
# Current PPW development state — MPR5B

## 2026-12-06 — Initial character voice implementation
Parent 82124a21f7395db318e6f962e494b5172f85a6e6 (MPR5 PR #181, run 47688910001 passed 251 mandatory steps; not merged). Issue #182, branch multiplayer-readiness/mpr5b-living-intelligence. Application checkpoint 77b8db7579415da418b7695237fdbb314ffaeaa2 implements named fictional voices for Undertaker, MJF, Regal, Omega plus five existing archetypes. Connected to certified story Backstage correspondence and existing Groq post-show prompt. Added unit/PG assertions; hosted verification pending, no local full checkout/test execution available in connector session. No extra query count; three bounded fields in existing inbox read, bytes pending. No provider requests, schema or production changes. Next: verify tests, expand character coverage, durable Terra diagnostics, Gemini integration per checklist. No MPR5 merge authority, paid activation or MPR6.

## Prior records
# Current PPW development state — MPR5

## 2026-12-06 — MPR5 integrated review candidate (Sections A–D locally verified, draft PR ready)
Branch `multiplayer-readiness/mpr5-living-world`, Issue #180, released MPR4 baseline `cd0c06242872953c12acd794b674c8f344f36e9e` (PR #179; prior checkpoints `77a37b4b8cccfd27cc4037cd48c9aed007442686` and `bbf6f5ffce9af86882bcb65d1246c4a4666a7086`). All MPR5 Sections A–D are implemented and verified locally, with signed two-manager disposable PostgreSQL playtest `tests/browser/milestone17-mpr5-living-world.spec.ts` registered in `.github/workflows/verify.yml`:
- **Section A**: Rival completed published shows open directly to their full certified public card using approved Arena Pulse art (`weekly-match.webp`/`home-arena.webp`) and visible promotion emblems (including `.ppw-public-brand-crest-img img` z-index fix over `.ppw-results-premium-intro`), certified PPV buys (positive, genuine zero, explicit `Unavailable` for missing buys) separate from TV ratings, non-clipping `STARDOM` / long crests, zero legacy `/events/*.svg` requests, and zero private fields; MPR4 owner progressive Results and archives preserved.
- **Section B**: SQL and UI significance ranking elevates revealed Legend arrivals (per-player gated via `ppw_legend_reveals_seen` inside the existing 4-query hub read) and career breakthroughs (`breakthrough:*` / `CAREER_BREAKTHROUGH`, deduplicated) ahead of routine 4.50–4.75★ strong matches; routine `match:*` stories diversified to 1 per promotion per week while keeping special matches and harmless colourful Dirt Sheets rumours; Dirt Sheets category/badge spacing and outlet/byline baseline aligned at 320/390/430 px.
- **Section C**: Browser-local scoped `Reveal post-show updates` persistence (`[worldId, playerId, publishedYear, publishedWeek, worldYear, worldWeek]`) across Home and Notifications with storage-throws in-tab fallback, future/unpublished sealing, and 0 DB calls/writes (does not sync across devices); MPR4 `Back to top` (Node-safe via `apps/web/src/workspace-styles.ts`, full-page top=0 scroll + nested scroller support, hidden on short/empty views, clear of floating dock) rolled out across News, Broadcasts, Promotions, Almanac, Legends Vault/Collection, Wrestler Dossier, Roster, Talent Market and Backstage.
- **Section D local verification**: `npm run typecheck` (0 errors), `npm run web:release` (`total: 222,481` gzip bytes; all 39 approved built media + 12 intros + 95 original Legends + Heenan verified), `verify unit` (1,442 passed, 0 failed, 281 PG-gated skipped), `verify postgres` (289 passed, 0 failed, 0 skipped), full Chromium browser suite (513 passed across 2 shards, 0 failed, 43 PG-gated skipped), and signed disposable PostgreSQL playtests (`milestone17-mpr5-living-world`, `milestone17-mpr4-broadcast`, `milestone17-mpr2`, `milestone17-iphone-refinement` Vault + Results: 5 passed, 0 failed; signed owner Results unchanged at 5 statements / 9 rows / 3,909 SQL bytes / 3,488 response bytes / 0 writes). Zero schema migrations, 0 paid AI calls, 0 new artwork.

[MPR5 evidence](mpr5/EVIDENCE.md) · [MPR5 checklist](MPR5-LIVING-WORLD.md) · [start/resume](CODEX-START.md). Resolve exact remote head with `git ls-remote --heads origin multiplayer-readiness/mpr5-living-world` and verify exact-head hosted CI checks on the draft PR. Physical iPhone acceptance remains owner-side. No merge, deployment, production Neon access, World advance/reset, cron activation or MPR6.

## 2026-12-06 — MPR5 Sections B & C checkpoint (News ranking, Dirt Sheets alignment, disclosure persistence & Back to top)
Branch `multiplayer-readiness/mpr5-living-world`, Issue #180, released MPR4 baseline `cd0c06242872953c12acd794b674c8f344f36e9e` (PR #179; Section A checkpoint `77a37b4b8cccfd27cc4037cd48c9aed007442686`). Sections A, B and C are complete and verified locally:
- **Section B**: Aligned SQL and UI editorial significance ranking so genuine Legend arrivals (gated per player on `ppw_legend_reveals_seen` inside the existing 4-query hub read) and substantial career breakthroughs (`breakthrough:*` / `CAREER_BREAKTHROUGH`, deduplicated) rank ahead of repetitive 4.50–4.75★ strong-match cards; capped routine `match:*` stories to 1 per promotion per week while keeping special matches; preserved colourful harmless Dirt Sheets rumours and aligned category/badge spacing and outlet/byline baseline across 320/390/430 px.
- **Section C**: Scoped `Reveal post-show updates` persistence keyed by `(worldId, playerId, publishedYear, publishedWeek, worldYear, worldWeek)` across Home and Notifications with storage-unavailable in-tab fallback, zero DB calls/writes and strict future/unpublished sealing (browser-local, does not sync across devices); rolled out MPR4 `Back to top` (scrolling full-page views cleanly above the sticky header, supporting nested scrollers, hidden on short/empty views and clear of the floating dock) across News, Broadcasts, Promotions, Almanac, Legends Vault/Collection, Wrestler Dossier, Roster, Talent Market and Backstage.

Verified locally: `npm run typecheck`, `npm run web:build` (`total: 222,413` gzip bytes), unit (`tests/weekly-world-editorial.test.ts`: 25 passed), disposable PostgreSQL 16 (`tests/world-news-postgres.test.ts`, `tests/industry-world-hub-postgres.test.ts`: 5 passed, 0 skips, 4/5 query budgets unchanged), and Chromium suites (`mpr5-news-disclosure-nav`, `world-news`, `news-editions`, `injury-news`, `championship-news`, `v22-world-review`, `mpr5-rival-broadcasts`, `ringside-review`: 88 cases passed, 0 failed) with visual inspection of 320/390 px captures. [MPR5 evidence](mpr5/EVIDENCE.md) · [MPR5 checklist](MPR5-LIVING-WORLD.md) · [start/resume](CODEX-START.md). Next: Section D signed two-manager disposable PostgreSQL playtest, full coordinated local verification (`web:release`, unit, PostgreSQL, browser, signed journeys), matched workload record and draft PR for Issue #180. Resolve exact remote head with `git ls-remote --heads origin multiplayer-readiness/mpr5-living-world`. No MPR6, merge, deployment, production access, World advance or cron.

## 2026-12-06 — MPR5 Section A checkpoint (rival broadcasts and public Results)
Branch `multiplayer-readiness/mpr5-living-world`, Issue #180, released MPR4 baseline `cd0c06242872953c12acd794b674c8f344f36e9e` (PR #179; planning parent `380753883ceac86bccde8ffa9136f4516892a82a`). Section A complete and verified locally: rival completed published shows open their entire certified public card directly (no progressive controls, intro, private management brief, accounts, costs or rival skin preferences), use approved Arena Pulse opening art (`weekly-match.webp`/`home-arena.webp`) with actual promotion identity instead of legacy `/events/*.svg`, expose certified PPV buys (positive, genuine zero, explicit `Unavailable` for missing historical buys) separately from TV ratings, and fit `STARDOM` and long abbreviations inside crests cleanly at 320/390/430 px. Owner progressive-only Results and archives preserved.

Verified locally: `npm run typecheck`, `npm run web:build` (`total: 221,864` gzip bytes), disposable PostgreSQL (`public-completed-show-postgres`, `industry-world-hub-postgres`: 2 passed, 0 skips, 3/4 queries unchanged, zero forbidden fields), and 7 Chromium browser cases (`mpr5-rival-broadcasts`, `public-spectator`, `ai-programme-news`, `v22-world-review`, `phase50-media-edition-links`) with visual inspection of 320/390 px captures. [MPR5 evidence](mpr5/EVIDENCE.md) · [MPR5 checklist](MPR5-LIVING-WORLD.md) · [start/resume](CODEX-START.md). Next: implement and verify Section B (News editorial ranking & Dirt Sheets alignment) and Section C (scoped `Reveal post-show updates` persistence & `Back to top` rollout), then coordinated Section D integrated verification and draft PR. Resolve exact remote head with `git ls-remote --heads origin multiplayer-readiness/mpr5-living-world`. No MPR6, merge, deployment, production access, World advance or cron.

## 2026-12-06 — MPR5 assignment authorised
MPR4 PR #179 merged at cd0c06242872953c12acd794b674c8f344f36e9e; exact tested candidate 2f8eaff6ed9c01d926eef1ab14c79d3f14ddb046 passed 251 mandatory hosted steps in run 47671564785 (optional three-year replay skipped). Vercel production dpl_B9g1TWKfvdABJNxjGWaPF8WkUq5v READY, production alias assigned, no error/fatal logs returned for sampled 30-minute window. No migrations or cron; rollback backup/pre-mpr4-release-20261206 retained. Physical iPhone checks remain owner-side; WebKit frames not independently reviewed. Legend playback attempt may repeat across devices before server acknowledgment.

## Prior records
# Current PPW development state — MPR4

## 2026-12-06 — Hosted Legend fixture correction

The first integrated candidate `ac4e8716f1206da707dcf323f19c33c87e8773b4` passed the hosted WebKit matrix, 509 Chromium browser cases and signed multiplayer/cosmetics. Its signed mobile gate exposed a race in the new Legend fixture. The Vault's first read could observe certification before the fixture had armed the autoplay rejection. The local trace reproduced a film attempt before the deliberate reload. The test now waits for the locked Malenko tile, arms the rejection, then certifies. It passed locally under the hosted motion configuration. Application code and assets are unchanged from the first integrated candidate.

[Dated evidence and measurements](mpr4/EVIDENCE.md) · [Exact-head draft PR #179 checks](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/pull/179/checks). Verify the branch ref with `git ls-remote --heads origin multiplayer-readiness/mpr4-broadcast` and match it to the PR head and workflow run. The corrected integrated candidate must finish hosted verification before review.

## 2026-12-06 — Integrated MPR4 review candidate

Issue #178 on `multiplayer-readiness/mpr4-broadcast`, from released MPR3 `a1a7b13cb21fbf3c85d3f4ce1c9dde530a621523`. Verified prior Legend checkpoint `99a07c0faddce593f6136e3f134d5c7c9b9b4418`. The app changes and local acceptance are complete for broadcast titles, opted-in Legend discovery, progressive owner Results, Back to top and certified feedback. Typecheck, approved-media release, local unit and PostgreSQL, focused Chromium and signed two-owner journeys passed. The matched Ascension read and selected intro transfer retained the released workload. [Measurements and rendered evidence](mpr4/EVIDENCE.md).

The coordinated hosted verification, including WebKit, is tracked on [draft PR #179 checks](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/pull/179/checks). On resume, verify the branch ref with `git ls-remote --heads origin multiplayer-readiness/mpr4-broadcast` and match it to the PR head and workflow run. The WebKit test artifact contains full-size rendered frames. Resolve any exact-head failure before owner review. Physical iPhone acceptance remains owner-side. [Checklist](MPR4-BROADCAST.md).

## 2026-12-06 — Legend discovery checkpoint

Verified remote intro checkpoint `af1d1359b8e3bf3d86f900d58b12f6fcf79537c3`. Legend discovery now attempts the existing film for explicitly opted-in managers, with a gesture fallback and the existing reveal and acknowledgment actions. The signed two-manager Malenko/Raven test passed on disposable PostgreSQL. All 17 focused Chromium cinematic and Vault cases passed. The same-origin World scope test confirms independent attempts. [Captures, persistence limits and measured released Results baseline](mpr4/EVIDENCE.md).

Next, finish Section C Results navigation and certified feedback, then run Section D. The remaining Section A WebKit matrix will run on the hosted candidate because the Cloud browser CDN rejected the download. Resolve the branch head using `git ls-remote --heads origin multiplayer-readiness/mpr4-broadcast`. [Assignment checklist](MPR4-BROADCAST.md).

## 2026-12-06 — Intro renderer checkpoint

Issue #178 on `multiplayer-readiness/mpr4-broadcast`. Started from remote planning checkpoint `4a4687f1771caa913d6312b79078aec9c02ca58c` and released MPR3 `a1a7b13cb21fbf3c85d3f4ce1c9dde530a621523`. The 12 approved introductions retain their mappings, preferences and footage. Browser-measured titles now stay inside the portrait frame, wrap at spaces, and use the film's type treatment and entry cue. The actual-film Chromium matrix passed 13 cases and the approved-media release build passed. [Captures and verification](mpr4/EVIDENCE.md).

Next, implement and verify the Legend discovery slice, then Results and integrated acceptance. Section A's WebKit matrix remains open because the Cloud environment returned 403 on the browser download. Schedule it with the final hosted verification. Use `git ls-remote --heads origin multiplayer-readiness/mpr4-broadcast` for the remote checkpoint and the [assignment checklist](MPR4-BROADCAST.md) for remaining work. Physical iPhone acceptance remains owner-side.

## Prior records
# Current PPW development state — MPR3


## 2026-12-06 — MPR3 review candidate ready for owner review
Branch `multiplayer-readiness/mpr3-booking` (Issue #175, released MPR2 baseline `9fe6b9e4ccafdec4de4152cae4e8423e2b00ade2`, Section A checkpoint `2bc9874b979f3ab504cd990147c9405938d74415`). Sections A, B and C complete locally and tracked on a draft PR against `main`. Adapted the existing guided match editor into a single authoritative 3-step mobile sheet (`1 Participants`, `2 Creative`, `3 Psychology` visible by default with pacing, directive, after the bell, interference, 6-slider match style and staff briefing), preserving `Quick singles`, all 9 match formats, clean/non-clean/draw finishes (`winnerSide: null`), championships, creative consent, Back/Next/Cancel restoration and existing angles. Resolved all four UI defects (non-purple Arena Pulse running-order cards & drag grip under all 9 MPR2 broadcast packages, unified 44px/16px match editor controls & custom checkbox, contained Cara Noir `"CN"` fallback initials, and compact picker layout with single-row search & side-by-side Bookmark/Dossier actions). Local verification passed: `web:release` (`initialJs: 52,900`, `initialCss: 167,668`, `total: 220,568`, `bookingEditor: 61,351` gzip bytes), `typecheck`, `verify unit` (1,439 passed, 0 failed, 280 PG-gated skipped), `verify postgres` (284 + 4 passed, 0 failed, 0 skipped), browser suite (0 failures across 535 tests), and 7 signed PostgreSQL playtests (`milestone8-authenticated`, `milestone9-business`, `milestone16-experience`, `milestone17-player-booking`, `milestone17-premium`, `milestone17-mpr2`, `milestone17-mpr3-booking`). Zero extra routine DB reads (card 9 queries, programme 7 queries, Results 5 statements / 0 writes), 0 paid AI calls, 0 schema migrations. Visually inspected mobile screenshots at 320/390/430px. Resolve exact remote head with `git ls-remote --heads origin multiplayer-readiness/mpr3-booking`. Remaining owner items: exact-head hosted CI review on the draft PR and physical iPhone review. No merge, deploy, production access, World reset/advance, cron activation or MPR4–6.

## 2026-12-06 — MPR3 Section A blocker checkpoint
Parent planning checkpoint `9e2b6697e60e85a73f1b38ae97f770ceafe67865` on `multiplayer-readiness/mpr3-booking` (Issue #175, released MPR2 baseline `9fe6b9e4ccafdec4de4152cae4e8423e2b00ade2`). Section A priority live defects reproduced in disposable PostgreSQL 16 and resolved without bypassing wrestler creative authority or increasing query budgets (card read remains 9 queries, programme desk 7 queries). Fixes: canonical `PROGRAMME_PAYOFFS` validation in `card-rpc.ts` (allowing `FINAL_CHAPTER` angle finales), `RIVALRY`-scoped standing consent eligibility in `programme-workspace.ts`, six-week advance-window + `UPDATING` phase + accepted renewal + `PARENT_COMPANY` alignment in `match-creative-consent.ts`/`world-commands.ts`, equal-rank booked-contract tie-break in `domain/match-creative-consent.ts`, `PROTECTED_FINISHES` + `BEATDOWN` draft prompt parity in `card-editor.ts`, and safe non-leaking error classifications (`CONSENT`, `CONFIRMED`, `PROGRAMME_*`) in `card-error-feedback.ts`. Verified locally: typecheck, `web:build`, legend bundle, 18 targeted unit/PostgreSQL cases (0 skips). Next: Section B guided 3-step match booking editor, visual/picker corrections, signed 320/390/430px verification and draft PR. No production access, merge, deploy, cron or MPR4.

## 2026-12-06 — MPR3 handoff
MPR2 PR #174 released at 9fe6b9e4ccafdec4de4152cae4e8423e2b00ade2; production dpl_HnZwXX759fF3BAQERwx4jWZXJSPc READY. Final candidate 4b2769d1 passed 240 required checks. MPR3 Issue #175, branch multiplayer-readiness/mpr3-booking. Two live MPR1 gameplay rejections investigated read-only; evidence and reproduction requirements in MPR3-BOOKING.md. Root causes not confirmed. No code changes or live data mutation. Next: reproduce and fix blockers, then complete approved guided booking scope. Antigravity/Codex share the same branch, one writer; MPR4–6 separate.

## Previous records
# Current PPW development state — MPR2

Issue #173 is active on `multiplayer-readiness/mpr2-presentation` from released MPR1 `ea3ba4fc96ee02d4dc94e3600e40a3e6d186d03f`. The four approved archives have been verified and extracted to `docs/design/mpr2-approved/`. Standalone verification passes for all 40 designs and 124 design files. The renderer checkpoint was `6d61b4ad2caeb2ff29cb1ca0327458bafbb27ade`. The signed mobile matrix and targeted checks passed on the review candidate, including the Office agenda contrast correction after inspection of checkpoint `8709dee07abfe7bf689992ac457fb7339fb796bd`. [Draft PR #174](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/pull/174) tracks integrated verification on the current remote head. Physical iPhone review is pending. See [MPR2 checklist](MPR2-PRESENTATION.md), [asset evidence](mpr2/EVIDENCE.md) and [resume instructions](CODEX-START.md).

Resolve the checkpoint with `git ls-remote --heads origin multiplayer-readiness/mpr2-presentation` and compare with local HEAD. The import parent was `a6b7ec90ca88472df8f69468bbacc0c8c7a26858`.

## Owner visual correction

The owner requested one visual correction pass on draft PR #174 after candidate `258526199069af2456b624107b666d385feb76e6`. Checkpoint `36c6b3c8b476c3d219ddd2f1c4e816ed68263b97` restored the approved PPV SVG artwork. Checkpoint `82e765a527f31149fdc4a52bfc1d669e34e2eec0` implemented the approved Staff Office mastheads and agenda styling, Results opening through management summary treatments, and TV event lettering and edition metadata. The final candidate includes full-size Ringside poster lettering and the signed comparison gallery. Local signed, build and reference checks passed. Use the draft PR checks for exact-head hosted verification and the Premium Edition artifact. Owner review comes before any release. [Correction evidence](mpr2/EVIDENCE.md#owner-visual-correction) · [Side-by-side gallery](mpr2/fidelity/README.md)

## Prior handover records

# Current PPW development state — MPR1 review candidate

MPR1 is the active assignment on `multiplayer-readiness/mpr1-simulation`. The released application is `0b9e10cefd042510e86d8e49e61a69cf8e57c95f` and the verified planning checkpoint was `ac80aeaf93ef38f35afa45b54eeecd7188bf3a5d`. Resume the current remote branch through [CODEX-START](CODEX-START.md), the [MPR1 checklist](MPR1-SIMULATION.md) and [calibration evidence](living-world/CALIBRATION.md#mpr1-world-and-simulation-integrity). [Issue #171](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/issues/171) · [Draft PR #172](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/pull/172)

The candidate scales AI cards to the programme, contract dates and resources, and uses the same runtime assessment for the AI and both human managers. Booking shows the agreed slot and gives a shortfall warning before confirmation. Certified economics carry the actual programme, satisfaction and repeat-demand effect. The existing network review applies bonus and mandate rules. The star correction uses already-certified programme repetition at the exceptional margin. Migration 0221 is additive and the next number is 0222. The follow-up checkpoint bounds the Backstage recent-show and aired-segment inputs and completes the previously stalled mixed human/AI replay. The programme and balance inputs from `4f17caf15281bd0da7e9e4b5d9f0df9bc89272cb` are preserved. The final query-shape test verifies the shared owner window, indexed date range and one-statement publication.

The owner-review correction was tested at application checkpoint `12b99b732c6e3742265e413cfd2265c88cde2947`. In the paired season, one-match cards fell from 51 to 1 and delivered programming rose from 28,781 to 30,014 minutes across the same 471 events. Release delivered 29,840 minutes. RAW averaged 83.3 against release's 67.4. In the naturally progressed authentic year, the five-star rate fell from 1.59% to 0.26% and one-match cards from 105 to 53. The mature stress rate fell from 4.76% to 2.39%. Earned title payoffs still reach five stars. The remaining thin authentic cards, long-slot misses, injury exposure and revenue trade-offs are in the [coordinated comparison](living-world/CALIBRATION.md#coordinated-owner-review-comparison).

The first hosted rebuild of the corrected application exposed two older certified-rating assertions that expected five stars with the former organic crowd curve. The test fixtures now verify 4.75 at those inputs and five at sustained near-peak inputs, including the achievable short showcase. The runtime and coordinated comparison are identical to the tested application checkpoint. A second hosted run reached the signed Premium journey and exposed an inherited scroll position after the screenshot resized the viewport. The test now scrolls the static action group into reach after returning to phone width, checks zero overlap with the dock and confirms the show. The complete journey passed locally.

Typecheck, the approved-media build, 40 focused cases, 14 PostgreSQL checks, the signed two-owner and AI journey and the three measured workloads passed. The prior exact head `5ff0387c4dfdce7a3d93f76fb2483fb1dea65e59` passed 240 integrated steps and all 23 authentic Genesis steps. The corrected candidate's exact-head verification is tracked on [draft PR #172](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/pull/172/checks). Resolve the current remote SHA with `git ls-remote --heads origin multiplayer-readiness/mpr1-simulation`. Owner acceptance and release authority are separate.

## Historical record — Broadcast Experience Volume 1 and earlier

## Broadcast assignment — Issue #169

The owner approved B1–B3 and confirmed PR #168 was merged. GitHub and the fetched `origin/main` agree on `880a8bdb68096966eaa00f931ce8c2068e2047e5`. The active development branch is `presentation/broadcast-experience-volume-1`, created from that commit. Run `git ls-remote --heads origin presentation/broadcast-experience-volume-1` to resolve the current checkpoint and compare with local HEAD.

The active [checklist](BROADCAST-EXPERIENCE-VOLUME-1.md) records the completed local B1–B3 work and the hosted review gates. Follow [CODEX-START](CODEX-START.md) to continue from the last verified branch checkpoint. Preserve the released ratings and medical calibration, existing mechanics and KP prices. [Issue #169](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/issues/169) · [Merged PR #168](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/pull/168)

### Broadcast checkpoint for continuation

The verified implementation checkpoint was `712ccd5c447b6293552d942fef2092458c94a7f8`. The candidate integrates all 12 mobile encodes from the hash-verified owner masters, dynamic branding, progressive Ringside playback, independent preferences, existing KP previews and the Arena Pulse corrections. Original material is outside the checkout. The release build verifies the mobile MP4s and their versioned manifest. [Media, signed tests and mobile captures](broadcast-volume-1/EVIDENCE.md)

The matched results budget remains one request, five statements, nine result rows, 3,883 SQL result bytes, 3,488 API body bytes and zero changed rows on both revisions. The encoded collection is 28,242,847 bytes, down 63.0% from the source. The evidence includes per-film SSIM and measured cold and warm playback bytes. [Draft PR #170 and exact candidate gates](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/pull/170)

The first hosted run exposed two prior Backstage assertions that still expected the old fill at 320 and 390 px. The follow-up checks the shared fill and 44 px minimum on the same buttons. The next hosted run reached 494 browser passes and found a CSS import when Node loaded the Industry filter. The search wrapper now lives in a DOM-only module. Typecheck, approved-media build and the full local unit suite passed. See draft PR #170 for exact-head verification.


## Release history
Released The Living World on 2026-12-04: PR #166 merged as 4af84b30de353664f93f7794c8e54b082286c848, exact accepted application 4ec0d4fb5babfc0607f287045ed46c6e84dadeca, hosted integrated 47381995670 (234 successful steps; optional 156-week repeat skipped), Genesis 47382008167 (22 passed). Production Vercel dpl_9jX1yJJDMEszMaXtx8k6pKVwcAyS READY, alias /api/session returned expected 401; postflight Y1 W38 OPEN rev1251, 654 people, 13 promotions, 472 completed shows, no unfinished current card. Production schema through 0217; next 0218. 23 pre-existing normalized fingerprints preserved in atomic migration; repeat rehearsed across 26 tables. Backup ppw-pre-living-world-release-2026-12-04 retained. Private dev and production Blob stores separately bound, actual disposable adapter upload/read/unauthorised denial/delete passed; owner has not confirmed a real signed upload. No cron or budget changes. See PR #166 release comments for details. These are historical release observations, not current live state; do not inspect production for development.

## Previous assignment — D1 gameplay and player experience
Draft PR #167, branch `living-world/iphone-refinement`. V1 technical acceptance: owner authorised progression to D1 on 2026-12-04. Accepted exact checkpoint ba053b30747c77a19c53ddcfc5afa7287b07f83e, [Verify rebuild 47432917721](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/actions/runs/47432917721) completed successfully: 236 successful steps, 482 browser passes, zero failures, 27 browser skips; signed gameplay and database verification passed. Optional three-year real AI World Lock run skipped. ChatGPT independently inspected 15 before/after comparisons. V01–V15 accepted within visual-only scope, not as completion of D1 functionality or privacy. D11 subsequently integrated the final artwork. Physical iPhone/Safari checks and a real signed production poster upload remain outstanding. No release authorised for this refinement.

D01 is implemented and verified locally. Staff Office opens the weekly agenda, groups shared evidence, integrates optional staff views, and uses separate Gorilla Position and Delegation tabs. The signed test verified owner scope, five reachable controls at each width, zero extra reads while opening advice, and the disabled-provider fallback. The [D1 evidence](living-world/iphone-refinement/d1/EVIDENCE.md) includes captures and test results.

D06 is implemented and verified locally. The signed Vault projection stays identical across a hidden earned threshold and reveals identity, date and ceremony only at a certified debut. The two-manager database fixture confirms both managers get the same locked presentation and retain independently seen reveals. The Vault uses one fewer SQL query.

D02, D07 and D09 are implemented and verified locally. Results uses one progressive timeline for owned and public shows, with saved local disclosure, protected Home/Media/Tape previews and a single cache-only editorial retrieval. Promoter Relations explains approvals, dates and costs and keeps Media available in solo Worlds. Backstage People opens current contracted or employed contacts, existing threads and empty conversations. The [D1 evidence](living-world/iphone-refinement/d1/EVIDENCE.md) records focused and signed tests, four-width review and read budgets. D10 recap disclosure and date provenance are in place.

D03 and D10 are implemented locally. At Year 1 Week 38, the confirmed Week 46 edition is The Lottery, under the recurring Showdown series. Its private poster follows the date into a real booking when the six-week window opens. The recap uses actual show dates, and Calendar retains existing booked and certified edition names. Additive migration 0218 passed repeat rehearsal on populated disposable PostgreSQL. Poster delivery remains one indexed read.

D05 is implemented locally. The controlling manager can disband an active tag team after confirmation. The command protects future submitted bookings, unresolved tournaments and active titles, retains World identity and history, and reuses the identity when the members form again. The signed and PostgreSQL examples verify both managers and show actual certified match evidence.

D08 is implemented locally. Standing now shows the actual certified TV and live qualifying weeks, second-half requirements, repeat markets and annual review. The optional Board Mandate preview uses the same terms as the command. Sporting goals report exact dates across years and the house-style editor describes the audience blend and its eight-week transition. The signed case verified that opening Standing and accepting a board mandate leave the official standing unchanged.

D04 covers Paul Heyman and Prince Nana through the existing signed contract path. Migration 0219 supplies the management-only role and skill in authentic Worlds. Bobby Heenan is now the 130th Legend, with his owner-approved card and portrait. The existing certified settlement admits him as a secret Immortal at 1,050 completed angles with at least 88 crowd response, subject to the Year 3 gate and shared three-week arrival interval. Once he debuts, access to a signed management contract and personal card collection follows the established mechanics. His stable person ID is `legend:bobby-heenan:0`, with managing skill 98 and no match eligibility. The 129 prior definitions and 142 portrait mappings match the accepted checkpoint. The source photograph's rights remain unverified.

D11 uses the supplied icon and blue Match and magenta Angle backgrounds from `PPW_Arena_Pulse_D1_Artwork.zip`. The release build verifies the local WebPs and four PNG icon outputs, including the maskable and Apple touch sizes. The manifest still opens `/` in standalone mode. The signed Media journey verifies both decorative images after the show's reveal. The artwork handover and inspection record are in the [D1 evidence](living-world/iphone-refinement/d1/EVIDENCE.md).

## D1 candidate and independent review

The accepted technical checkpoint `be1d4ee084d084df86c9d943a771ee91a306ca16` passed all 238 mandatory workflow steps, with only the optional three-year repeat skipped. The final candidate adds Heenan and the focused verification in the D1 evidence. The earlier matched seasons and 2/8/13 workload measurements remain the calibration record. Candidate migrations are 0218 and 0219. The next migration number is 0220. Production schema was last recorded through 0217. [Accepted checkpoint CI](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/actions/runs/47497759410) · [D1 evidence](living-world/iphone-refinement/d1/EVIDENCE.md) · [Matched calibration](living-world/CALIBRATION.md#d1-manager-recruitment-and-appearance-accounting)

Use the verification on the draft PR's exact head for the technical gate. The next assignment is the independent Antigravity game-design and release-readiness review against the same 14 areas and prior 5.9/10 composite. Review the signed evidence, cite concrete play or release blockers, and keep implementation out of the review. Physical iPhone standalone/Safari play and real signed production Blob upload remain owner release checks. Artwork approval covers the private hobby build. Commercial use requires verified photographic clearance. Final owner acceptance and separate release authorisation remain outstanding. [Draft PR #167 and exact-head checks](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/pull/167/checks)

## December R1–R3 — verified and ready for owner review

Draft PR #167 on `living-world/iphone-refinement` remains the single active branch. The exact D1 recovery checkpoint is `20c44751e10fab66b18e01494d4717ba05aebd81`. D1 passed 238 mandatory integrated and 23 authentic Genesis steps. The independent review scored 7.6/10 versus a comparable 6.5/10. The owner authorised December realism, presentation and coordinated verification. [Active acceptance checklist](REALISM-REFINEMENT.md) · [D1 integrated](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/actions/runs/47501842781) · [D1 Genesis](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/actions/runs/47501838550)

R1 and R2 are implemented. R1 certifies exceptional stars using execution, actual pacing, the crowd and earned build, shares injury exposure across match types, and gives Backstage decisions distinct certified consequences based on the applicable evidence and wrestler priorities. R2 compacts the Almanac and adds a direct Rivalry Ledger route, harmonises Backstage navigation and focus, gives Business one overview return, and clarifies the distinct career and Dojo paths. Existing annual awards remain available. Focused and signed verification is recorded in the [December calibration](living-world/CALIBRATION.md#r11-certified-match-ratings) and [signed presentation comparison](living-world/iphone-refinement/december/EVIDENCE.md#signed-four-width-comparison).

R3.1 and R3.2 are locally verified. The one paired 52-week tier-7241 comparison certified 1,926 bouts per branch. Five stars fell from eight to zero in the AI fixture while 137 bouts in each scored at least 4.5. Injuries moved from 14 to 16 and net event proceeds fell 0.097%. The 2/8/13 benchmark retained four requests, 510/808/1,096 SQL statements and identical physical write counts. All measured provider calls were zero. Additive migration 0220 matched all 94 pre-existing fixture rows across 24 tables on initial and repeat apply. [Coordinated calibration and workload](living-world/CALIBRATION.md#r3-coordinated-december-calibration)

**Exact verified application** `3eedfb237380a2d7a6a131d9c83bb977fbe40482`. Hosted rebuild passed 239 steps, including 482 browser smoke cases, the complete signed gameplay and iPhone comparison gates, repeat migration 0220, concurrent claims and rollback, mixed human/AI programme play and the required 52-week disposable AI World check. The optional three-year repeat was skipped. Authentic original-main Genesis passed all 23 steps on the same commit. The checklist and this completion record are a documentation-only handoff following that application commit. [Rebuild](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/actions/runs/47514504144) · [Genesis](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/actions/runs/47514507679) · [Hosted signed captures](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/actions/runs/47514504144/artifacts/15930881124)

Draft PR #167 is ready for owner review under the December roadmap. Candidate migrations are 0218–0220 and the next number is 0221 if needed. The assignment used disposable Worlds and the existing hosted test infrastructure. Physical iPhone Safari and standalone play, one real signed production poster, production migration backup and rehearsal, artwork rights, billed Neon usage and real provider output remain owner release checks under separate authorisation. Follow [CODEX-START.md](CODEX-START.md) for cross-account handover. [Draft PR #167](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/pull/167)

## Owner-authorised release preparation — 2026-12-05
Owner accepted the December review and authorised final minor visual fixes and release of V1+D1+R1–R3 together. The final handover `3889cf78b9fdb925bae5abfaa80a7fb4f6d1295d` passed hosted run 47516362514 (239 mandatory steps, optional long repeat skipped). Visual cleanup before release: singular People count, wider two-row identity/actions on 320px Backstage threads, explicit paused Dojo training when no Trainer is employed. Added matching signed December assertions. No simulation, cost, schema, or artwork changes in this patch. Exact-head visual/integrated gate required. Production migration set 0218–0220, fresh backup + populated rehearsal required before main merge. Current Neon project retains 10 branches; do not delete/reset any without specifically authorised targets. Next after release: owner wants one matched prospective tuning pass for exceptional match rating distribution, injuries and rare unexpected injuries even for otherwise healthy/rested wrestlers. Preserve deterministic/replay-safe medical evidence, bounded exposure risk and medical-only finish override; don't change current release tuning. No automatic World advancement, cron activation or extra spend. Physical iPhone and real signed poster still owner smoke checks. No release has occurred at this checkpoint.

## Released December refinement and Q1–Q3 calibration history
Production release confirmed 2026-12-05: PR #167 squash main `0808ee50f31f47382edbce3dc946ceb492551de1`, same tree eb096b13f8d6696c57bb372d2702010242f66cf6 as final candidate 3cfc455d; 239 required checks passed in 47517974845, optional three-year skipped. Vercel dpl_BQgwJH2FQLqJrfWzM2Jv1tpY3fuE READY, live alias exact main; /api/session unsigned expected 401. Postflight Y1 W38 OPEN rev1253, 656 people, 472 completed shows, 2 manager-only. Migrations 0218–0220 applied atomically after populated repeat; 168 existing tables/22316 rows preserved, repeat 169/22318 unchanged. Backup br-purple-cherry-zai8sjp4 retained, rehearsal br-steep-salad-zamga5tu suspended. Only owner-authorised M15/M16 backups deleted. No cron/advance/budget change. Physical iPhone and real signed poster smoke remain owner checks. These are historical observations, not permission to access live data.
Owner authorises new calibration branch `calibration/ratings-injury-refinement`. Read RATINGS-INJURY-REFINEMENT.md and CODEX-START.md. At the planning checkpoint, Q1–Q3 were open. The assignment covers reproduction of released ratings and injuries, modest changes to rare 5★/4.75 ratings and unexpected accidents, and combined acceptance. No other development. No release permission for Q. One writer, maintain continuous handover. Planning-only change.

Q1 and Q2 are complete on draft PR #168. The released tier-7241 comparison base comes from reporter checkpoint `fec9f519170e259b6f6c4fe1d6c585ff2603450c`, with the application equivalent to `0808ee50`. It certified all 52 weeks, 471 shows, 1,926 matches and 3,988 wrestler appearances. This implementation checkpoint adjusts only the exceptional crowd curve and the shared injury draw. Typecheck, approved-media build, 70 focused unit and disposable PostgreSQL tests, and the signed two-manager journey with three authored no-winner finishes passed. [Calibration and command](living-world/CALIBRATION.md#q1-released-match-and-medical-baseline)


The Q3 paired season is complete. The combined application `c5dcb91ad3a8e8ca5031cfac519e36f648699533` certified 471 shows, 1,929 matches and 3,988 appearances. The release/candidate comparison recorded 12 → 14 at 4.75, zero five-star matches in both seasons and 16 → 17 injuries. Five stars remain attainable in the focused representative bookings. Both seasons had 14 Legend debuts, zero year-end debt and zero active medical absences. The signed standard and no-winner variants independently certified the managers' authored outcomes. Q1–Q3 are complete and the candidate is ready for owner review in draft PR #168. [Calibrated season, receipts and operating measures](living-world/CALIBRATION.md#q3-coordinated-match-and-medical-calibration)

The exact verification checkpoint `c8c910148ceb8e7ff289581ebb6ba1f0d38d942d` passed 239 integrated steps. The optional three-year AI World step was skipped. Authentic original-main Genesis passed all 23 steps on the same commit, including the 643-person export from original main `039a76481412df289704a5710d1622dc20f74fec`, disposable one-week publication and signed partnership journey. This documentation-only handoff follows that verified checkpoint. The normal application and signed test inputs match the verified commit. [Integrated rebuild](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/actions/runs/47524123121) · [Authentic Genesis](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/actions/runs/47524124645)

The owner approved PR #168 and GitHub records the squash merge as `880a8bdb68096966eaa00f931ce8c2068e2047e5`. Physical iPhone play and the signed production poster remain owner checks. [Merged PR #168](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/pull/168)


## 2026-12-05 — Road to Multiplayer, MPR1 active
PR #170 released as 0b9e10cefd042510e86d8e49e61a69cf8e57c95f; Vercel dpl_AvZtnZH4mSaKJyuMPoxED8fw784F READY and production alias assigned. Pre-release backup br-young-mode-zae3l3fy ready without compute; previous Vercel dpl_6xPfwNpHkiLr4YE8doSPn34BVdri and Git branch backup/pre-broadcast-volume-1-20261205 retained. PC1/PC2 backup branches removed with owner authorisation. No schema/cron change. Owner iPhone feedback Y1 W39–40 prompted approved Road to Multiplayer programme; all symptoms recorded in roadmap. Active branch multiplayer-readiness/mpr1-simulation, issue #171. MPR1 A–D all OPEN; planning-only checkpoint. Next action: trace and reproduce real AI underfilled cards and exceptional ratings in disposable worlds; implement coherent obligations, satisfaction and rating calibration, then coordinated verification. No code/tests executed for MPR1 yet. Prior release tests are historical. No production access or reset authorised. Future MPR2–6 await owner direction; approved skin redesign separately.


## 2026-12-06 — MPR2 approved design handoff
MPR1 PR #172 released at ea3ba4fc96ee02d4dc94e3600e40a3e6d186d03f; Vercel dpl_23JiJEsWSDAarA1KZWQLNyKvXkEj READY on production alias. Migration 0221 applied after populated repeat rehearsal (23,310 rows / 169 tables unchanged; 486 historical receipts retained); pre-MPR1 backup br-quiet-mouse-zakgrt59 retained. No World reset, advance, cron or paid upgrade. All 40 designs approved, four separate category ZIPs (124 verified design files), MPR2 Issue #173 and branch multiplayer-readiness/mpr2-presentation. Planning checkpoint only; A–C implementation pending. Next: import/check manifests and inventory existing cosmetic renderers; preserve approved references for cross-account handoff. MPR3–6 remain pending. No production changes authorised.

## One-command asset intake
Use `python3 scripts/import-mpr2-designs.py /path/to/attachment-directory` with the four original ZIPs on the first Codex session. The script checks pinned archive hashes, per-file hashes, counts and safe paths, then extracts atomically into `docs/design/mpr2-approved/`. Commit and push the extracted reference directory only, not duplicate ZIPs. On subsequent sessions run `python3 scripts/import-mpr2-designs.py` to verify the existing references without attachments. Do not inspect every screenshot/HTML simultaneously: load only the relevant category/skin while implementing. The importer passed actual archive import, standalone verification and repeat no-change import locally (40 skins, 124 design files). Direct binary upload was unavailable in the planning session; archive attachment is required once unless the references have already been committed. No game changes.


## 2026-12-06 — Contract decisions, filmed angles and dock clearance
Run 47701965412 passed WebKit and typecheck; unit suite failed one tag replay exact-phrase regression. Restored original earned-three-count wording for non-near-fall cases without inferring individual fall scorer. Limited HOT_TAG/NEAR_FALL headline to clean pin. Added fictional Contract Desk accepted/counteroffer voice while retaining authoritative terms and skipping system declines; refused/interrupted angle fallback no longer describes planned actions as aired, with strong/weak completed angle reception. Corrected Backstage inbox/people/promise scroll padding when dock is visible; actual iPhone acceptance outstanding. Explicit no-key Gemini fail-closed regression. No real key installed, no activation, no live calls or production changes. Exact-head integrated verification and measured workloads remain pending.


## 2026-12-07 — Billing evidence update
Owner dashboard evidence now reconciles all 11 OpenAI test requests (34,540 tokens) across Terra 5.6, Sol 6.1 and Astra 6 to the Data sharing incentive tier; see FINDINGS billing addendum. Hydrogen conditional upper-cost estimates recorded; actual single-turn cost and Gemini billing unverified. This supersedes prior single-Sol-only evidence, not live data-sharing or provider activation authority. Owner ready to start Codex.

**MPR5B review follow-up (2026-12-07):** Generated Talk reactions replace canned tone selection for new eligible decisions, with separately gated Hydrogen low for routine cases and Sol low for complex cases. Existing deterministic text and old tone receipts remain. Added model-specific Gemini accounting and bounded validation. This is a candidate pending exact-head CI, isolated real-model testing, workload review and explicit activation approval; not released.
