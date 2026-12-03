# PC0 — Final Edition: release corrections
Active: milestone-17/premium-edition, draft PR #159; M16 released eb8756601e6c70b3daf88e6a408fdde2c5dea9ed; reviewed app f110b26846b8b899e596d952fde4b39091f90d5c; reviewed docs tip ce0d2f8a76acaa01f82995fd8f4fe68af5da4756. Independent review 7.6/10 vs 5.9 baseline, conditional release. Do not publish private report. The following are actionable findings, not claims of completed fixes. Reproduce first.
- [x] PC0A Authentic ownership blocker: human-promotion-partners.ts incorrectly filters controlled.management_mode='HUMAN' although claimPromotion records control separately. Use active control + active membership + active promotion as canonical authority; retain exact partner eligibility, two-manager rules, current authorization and no AI access. Check all readers/settlers, including exactHumanPartnershipSql. Do not mutate legacy flags or production records as a workaround. Real Genesis export/import, claim two via actual onboarding, exercise loan, guest promo/match, joint card/consent/settlement, media, revoked/stale/wrong-world controls and one-owner state. No fabricated HUMAN flags.
  - [x] Ownership patch and signed onboarding regression. The unpatched first claim returned 400. The fixed 643/13 import passed with both legacy flags intact, one/two owners, revoked control, AI-company and wrong-World checks. Three PostgreSQL partnership/media cases passed.
  - [x] Signed authentic Chromium journey passed. Two independently claimed imported promotions activated a loan and settled a guest promo plus match as one date and a $750 transfer. Both received the certified two-match supershow and the fulfilled media challenge. Captured at 320, 390, 430 and 1280 px.
- [x] PC0B Hosted run 46958252633 failed 52-week at Week 13, readCertifiedAiProgrammeNews statement timeout. Reproduce/inspect indexed plan with populated and longer histories, concurrent runner load; correct bounded query or harness contention as evidence warrants, investigate pg concurrent-client warning if same root. No blind timeout increases, weakening tests or claiming green from earlier f110b26. Verify exact final head.
  - [x] Bounded lookup and targeted season gate. Authentic Year 1 Week 13 cached blocks fell from 87,064 to 1,098 and Week 26 from 206,109 to 283. The stock 52-week check asserts a single completed-show scan in Weeks 13 and 52. Hosted exact head remains in PC0E.
- [x] PC0C Backstage reply text on white (#fff important) in persona-desk.css; actual actionable thread contrast, header/name/subtitle and Archive wrap at 320, 390 and 430. Fix Ratings War clipped tab, contradictory ENDED EVEN when ahead, recap zero transfer wording; distinguish raw ratings, transferred share and winner. Reproduce sub-0.50 rating granularity: settle in existing 0.01 units (not 0.10) where appropriate; retain zero-sum cap, conservative limits, exact rounding, all competitors, order invariance; matched local/global tiers. If nontrivial balance impact record calibration and run long simulation gate. Close route-owned dialogs on navigation including Back/Forward without discarding draft.
  - [x] The actionable signed thread confirmed the pale reply also came from the higher-specificity shell rule. The reply and archive render at all four widths. Ratings displays the pre-transfer figure and reports zero transfer separately from the ratings comparison. The focused Chromium suite passed 29 cases.
- [x] PC0D Working connections strain floor vs UI threshold, truthful singles/opponent copy; use existing domain classification, defer numerical relationship calibration to PC2. Compact actual portraits, permitted fatigue/ability in picker using existing read/asset path, fix sticky booking action/dock crowding. First-show guide includes scheduling if no event (no automatic show creation); retain optional programme. Accessible confirmations incl manual Advance Week, no bypass. Clean remaining residual editorial copy (no compliance prose, championship champion, wrong reception band, Programme empty state, V22 badge, zero recap), preserve factual quotes and certified results. Fix deterministic sealed commercial/staff exact-tie bias with World/week/item/eligible-promotion seeded hash consistent with talent arbitration, reversed submission test; no retroactive award changes.
  - [x] Existing domain strain guidance, picker rights and price terms remain authoritative. The pure Ratings War checks include local/global tiers, exact zero-sum hundredths and viewer counts, caps and reversed input. Both PostgreSQL sealed market tests passed, including exact ties under reversed submissions. Integrated evidence remains in PC0E.
- [ ] PC0E Exact branch-head integrated gate and independent handoff. The final hosted outcome is recorded on draft PR #159. Completed local and visual evidence (reply options, Ratings War, picker, dock, real Genesis partnership). Record remaining debt separately: no speculative global CSS rewrite or wholesale code split; PC5 measures first-desk costs. Physical iPhone Safari and standalone PWA script on authorised disposable preview, mark unverified if unavailable. No live provider calls. Check schema/rollback; no migration unless needed. Provide evidence and draft PR #159 handoff. Ask owner for release separately. PC1 not started before acceptance.

  - [x] Local verification, signed evidence, workload and balance comparisons, plus schema and rollback preflight. See the results below.
  - [x] Reviewed candidate `4d017ac8c075cb41793ff7aeb7005ff110c91d12`: exact hosted integration and authentic Genesis passed; [46994958417](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/actions/runs/46994958417), [46994954784](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/actions/runs/46994954784). Independent acceptance with editorial cleanup. Final cleanup commit requires exact-head re-verification before release.

## Candidate evidence

The current application adds the intrinsic-width Ratings War tabs to cab2761b030c7186dbb75a7eab84410c4e00c602. Both signed Chromium journeys passed locally on the base application. The fixture export came from original main 039a76481412df289704a5710d1622dc20f74fec with seed 20261019. The latest Genesis result is linked on PR #159. [Base application Genesis run](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/actions/runs/46991090933)

The signed routes were examined at 320, 390 and 430 px and on a 1280 px desktop. The 320 px thread keeps the wrestler identity and subtitle together, wraps the Archive action, and passed the 4.5:1 reply contrast assertion. The picker shows compact portraits when the existing source is reachable and uses initials when it is unavailable. The local Commons images fell back to initials. The active booking rail clears the dock, and the confirmed rail returns to the document flow.

| Signed view | Capture |
| --- | --- |
| Actionable Backstage conversation | [320 px](evidence/backstage-320.webp) |
| Certified Ratings War | [320 px](evidence/ratings-war-320.webp) |
| Booking picker and condition | [390 px](evidence/booking-picker-390.webp) |
| Card actions above the navigation dock | [390 px](evidence/booking-dock-390.webp) |
| Real Genesis supershow | [430 px](evidence/genesis-partnership-430.webp) |

### Integrated verification

Local typecheck and approved-media build passed. The unit gate passed 1,369 domain and four toolkit cases, with 244 gated skips in the domain invocation. The disposable PostgreSQL gate passed all 250 cases. The stock 52-week replay passed with the 20-second statement ceiling and one completed-show lookup at Weeks 13 and 52. The signed M8 first show and multiplayer, M9 Business, M12 recovery in both submission orders and locked capacity, M15 Forbidden Door, M16, M17 and authentic Genesis journeys passed.

The earlier exact application run stopped at Chromium. Its full local reproduction exposed a legacy picker test expecting the portrait to be absent. The final test asserts compact portraits and the authorised condition metrics. The focused rerun passed. The locked-recovery test also passed after distinguishing continuation of an already-locked week from initiation of a new World Lock. The final hosted check tracks the entire matrix on the branch head. [Earlier hosted run](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/actions/runs/46991098881)

The next Chromium attempt exposed a timing race when the booking-recovery test navigated to Home immediately after confirming an asynchronous extension. The assertion waits for the visible receipt and still checks the reopened booking control and exact request count. Five focused repetitions passed. The same hosted run also caught a Ratings War navigation wrap. Rating tabs now use their text widths as column minimums. The focused Chromium pass covers all four single-line labels and checks their bounds at 320, 390, 430 and 1280 px. [Previous integrated run](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/actions/runs/46992571886)

### Ratings and market calibration

Same-day, same-hour traction and the 0.30-per-pair and 20%-per-promotion limits govern the transfer. The candidate moves whole hundredths and conserves household share and estimated viewers within each slot. Both the 8-company stock seed 8213 and the authentic 13-company seed 20261019 certified 156 weeks. Sampled economic windows were the 13 weeks ending at weeks 13, 52 and 156. The same set of companies stayed active in each matched run. No broadcaster mandates were lost in the sampled windows.

| Fixture | Week 13 cash, baseline → candidate | Week 52 cash, baseline → candidate | Week 156 cash, baseline → candidate | Week 156 TV range |
| --- | ---: | ---: | ---: | --- |
| Stock, 8 promotions | $31,809,678 → $31,832,144 | $54,353,392 → $54,455,209 | $119,551,011 → $119,800,723 | 0.74–6.10 → 0.74–6.12 |
| Authentic Genesis, 13 promotions | $242,073,488 → $242,137,432 | $253,332,495 → $253,400,230 | $458,292,023 → $459,370,598 | 0.05–5.60 → 0.04–5.60 |

The local/global test moves 0.04 from a 0.20 broadcast in a decisive pairing and preserves zero transfer when the available share is below one hundredth. The crowded-slot test checks 12 broadcasts, aggregate conservation, individual caps and reversed input. The sealed-market PostgreSQL replay chooses the same eligible promotion in both submission orders when its seeded rank beats the alphabetically earlier promotion. Higher salary, term and commercial score still decide unequal offers.

### Local workload

Matched against 899c207e5977bc674aeda6a00586931f0296d4a5 using identical World IDs, fixtures and manual operator requests. Local PostgreSQL 16, Node 24 and Chromium 156. One weekly publication per pair. Local timings include concurrent test load.

| Promotions | Requests | SQL statements | Returned rows | SQL result bytes, baseline → candidate | API bytes | Publication, baseline → candidate |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 2 | 4 | 576 | 635 | 115,961 → 115,981 | 940 | 2.29 → 2.44 s |
| 8 | 4 | 982 | 2,662 | 568,504 → 568,524 | 996 | 4.19 → 2.21 s |
| 13 | 5 | 1,366 | 4,482 | 961,222 → 961,242 | 1,176 | 4.70 → 5.10 s |

The weekly read returns 20 additional encoded bytes for the World seed used in market arbitration. The Home session, Business, Planner and card reads kept the same statement, row and byte counts in each pair. Physical inserts/updates/deletes were 455/503/0 at eight promotions and 722/817/0 at thirteen in both applications. At two promotions both settled databases showed identical final per-table totals. The early counter subtraction returned 132/123/0 and 132/128/0 while the final counters agreed.

Two 390 px client repetitions at 13 companies measured 204,860 → 205,271 initially encoded JavaScript/CSS bytes. Warm reloads transferred zero JavaScript or CSS bytes. First Championships transfer was 259,567 → 259,692 bytes. Backstage was 24,903 → 24,901 bytes. Returning to Roster took zero API requests. The 8-second idle samples recorded zero network requests. The measured cold Home renders were 758–1,392 ms before and 1,197–1,265 ms after. Warm was 411–1,042 ms before and 392–397 ms after. These two local repetitions do not establish a latency change or billed Neon usage.

### Remaining acceptance evidence

The candidate uses the M16 schema and the M16 rollback application. All 190 migration files replayed with the repeat steps defined in the integrated workflow. Chromium exercised the PWA web flow. The 52-week replay no longer emits the pg concurrent-client warning. A separate trace of the signed browser identifies a remaining queued read in the existing Legends Vault desk. Playwright WebKit download was blocked by HTTP 403, and the physical Safari and installed PWA script remains unverified. Production smoke, backup and rollback readiness, and billed Neon observation belong to the separately authorised release review. [Physical iPhone script](../../milestone-17-evidence/iphone-review.md)

### Independent review and release preparation (2026-12-03)
Reviewed source and hosted logs at `4d017ac8c075cb41793ff7aeb7005ff110c91d12`; all five retained screenshots inspected. Accepted technical and functional PC0 subject to residual angle wording cleanup. Corrected deterministic completed-angle narration and added regression coverage; no changes to outcome, authorisation, budget or data. Pending exact-head integrated and Genesis gates, release preflight and deployment. No new migration. Physical iOS and real billed usage remain unverified.
