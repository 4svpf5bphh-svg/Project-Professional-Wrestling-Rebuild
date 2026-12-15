## MPR10.1 final affordability candidate — 15 December
Matched annual run [49621838738](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/actions/runs/49621838738), artifact 16919720379, succeeded at gameplay commit cdada5cd29e673bd32c1a83495c5703e5332e203. World closing cash $219,745,890 vs released $224,037,953, blanket safeguard $293,539,094; WWE $84,134,784, AEW $26,008,346, NJPW $33,065,080, TNA $9,656,204, STARDOM $12,857,879. TNA regression corrected, no excess World wealth. Affordability rule accepted as candidate, no gameplay formula change in follow-up. Integrated run 49621756517 failed one existing auction test: fixture $5m cash and 50 signed talent per AI cannot afford lower guarantees, so sponsor only correctly signed. Preserve original competition assertions with explicitly affordable reserves for both bidders, add disposable PostgreSQL regression for declining then accepting same class of lower guarantee as actual reserves change. Verify exact-tip full rebuild plus authentic Genesis, including annual simulation; no release yet. MPR11 commercial expansion remains separate. No production/reset/cron.
 
# MPR10.1 release candidate evidence

## Checkpoints

| Remote commit | Evidence |
| --- | --- |
| `d8a1a95cebde27b71ede4a43e37984211741861c` | Prepared checkpoint. Verify rebuild [49541170133](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/actions/runs/49541170133) passed. |
| `a8a247189fba5d072286ab8e72bfdabc7a627337` | Genesis-only roster boundary. Authentic hosted PostgreSQL and two-manager browser workflow [49551810661](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/actions/runs/49551810661) passed. |
| `0d05f7816655a6cc8862e2901dfea440eecb4131` | Approved alternate-universe promoter identities, shared voices, portraits and films. Authentic hosted workflow [49552717581](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/actions/runs/49552717581) passed. |

The integrated checkpoint includes the 13 authenticated Genesis calendars, annual PPV capacity and scheduling, selected Right Hand guidance, annual comparison instrumentation and the separate exact-ID art approval workflow. The integrated checkpoint is [e47e05a1](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/commit/e47e05a157983e39ef0cc82226b5660416f8048f). Its first authentic hosted run exposed an outdated assertion counting only television. The assertion now checks 13 regular shows, NJPW’s separately certified Wrestle Kingdom, and two authored human cards.

## Matched certified annual comparison

Released MPR10 `0fdf77847a6338456c73d3e6a5abd7ca9a9892e3` and candidate gameplay at `e47e05a157983e39ef0cc82226b5660416f8048f` used the same genuine original-main export seed `20261019`, 13 autonomous companies, rules, starting cash, and 52 World Locks. Both completed the season and rolled into Year 2, with zero provider requests. The six exclusions remove five original signed rows across WWE, NJPW, TNA and Crown Pro. None of the 12 authentic teams was affected. The two runs compare the integrated candidate, so cash differences cannot be attributed independently to schedules, talent or downstream simulation.

| Financial or delivery metric | Released MPR10 | MPR10.1 | Change |
| --- | ---: | ---: | ---: |
| Certified regular shows | 416 | 416 | 0 |
| Certified PPVs | 77 | 53 | −24 |
| Closing cash | $224,037,953 | $208,386,318 | −$15,651,635 |
| Annual net cash movement | −$23,477,743 | −$39,129,378 | −$15,651,635 |
| Gate revenue | $102,475,794 | $96,761,741 | −$5,714,053 |
| PPV revenue | $7,818,626 | $7,483,438 | −$335,188 |
| Live merchandise gross | $3,275,883 | $3,053,662 | −$222,221 |
| Remote merchandise gross | $660,963 | $622,982 | −$37,981 |
| Weekly guarantees | $100,061,743 | $98,828,537 | −$1,233,206 |
| Appearance fees | $24,584,164 | $23,081,716 | −$1,502,448 |
| Production costs | $45,354,625 | $42,969,277 | −$2,385,348 |
| Venue costs | $7,304,506 | $6,795,465 | −$509,041 |
| Event net | $33,575,277 | $31,791,831 | −$1,783,446 |


Every company's cash reconciled to the ledger. All 13 ended active and healthy with zero debt. TNA had the largest company-level cash decline, from $9.64M to $3.78M, despite six certified PPVs in both runs. Its annual cash burn of $5.42M implies roughly 36 weeks of cash at the observed average burn if that rate persists. This is a scenario measure, not an in-game forecast. NXT and STARDOM also finished with less cash. AEW finished $3.21M higher. Review the TNA margin before enabling the candidate on a shared World. The simulation's operating and settlement formulas were kept intact.

| Promotion | MPR10 PPVs | MPR10.1 PPVs | Distinct MPR10.1 series | Year 2 AI commitments |
| --- | ---: | ---: | ---: | ---: |
| WWE | 11 | 12 | 12 | 12 |
| AEW | 10 | 10 | 10 | 11 |
| NJPW | 10 | 6 | 6 | 7 |
| NXT | 6 | 4 | 4 | 3 |
| TNA Wrestling | 6 | 6 | 6 | 7 |
| CMLL | 4 | 3 | 3 | 4 |
| ROH | 4 | 3 | 3 | 2 |
| STARDOM | 6 | 4 | 4 | 5 |
| Northstar Pro | 4 | 1 | 1 | 2 |
| Crown Pro | 4 | 1 | 1 | 2 |
| Revolution Championship Wrestling | 4 | 1 | 1 | 2 |
| Northstar Championship Wrestling | 4 | 1 | 1 | 2 |
| Apex Alliance | 4 | 1 | 1 | 2 |

All 53 planned PPV slots certified. WWE's Week 9 retained the existing transparent Chamber-unavailable replacement and the planned series ID. AEW and NJPW expanded by one date in Year 2, while NXT and ROH reduced by one. No Year 2 shows were played for this evidence run.

Local certified-week SQL samples for Weeks 1, 13 and 52 were 1,511 / 1,483 / 640 statements on released MPR10 versus 1,565 / 1,414 / 740 on the candidate. Result rows were 7,111 / 7,806 / 5,994 versus 7,458 / 7,426 / 6,427. The Year 2 plan uses two batched SQL statements at rollover. The certified show mix and resulting match work also differ across the sampled weeks. In the separate matched 13-company signed Chromium navigation sample, both builds used 12 HTTP requests, 67 SQL statements, 113 result rows, zero row writes, no idle app requests and zero provider calls. JSON response bytes were 65,931 versus 66,242. These are local workload measures, not billed Neon usage.

## Hosted checks

The complete authentic Genesis workflow [49555724342](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/actions/runs/49555724342) passed on `f3c98f393629b273d7b83113055f0c5f52b78c72`, including the 52-week annual check and four signed Chromium and WebKit journeys. The exact final candidate must pass [Verify rebuild](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/actions/workflows/verify.yml?query=branch%3Amultiplayer-readiness%2Fmpr10-1-authenticity-assets) and [Verify authentic original-main Genesis](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/actions/workflows/verify-original-genesis.yml?query=branch%3Amultiplayer-readiness%2Fmpr10-1-authenticity-assets).

On `a5eaee0609e704b6bd508068876bce4562c48147`, [authentic Genesis](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/actions/runs/49557237220) passed. [Verify rebuild](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/actions/runs/49557237205) passed its WebKit job and found one stale browser mock for the Five-Star fallback. The corrected mock tests the exact cache-versioned request. The focused fallback test, 11 scoped Chromium browser fixtures, 15 targeted disposable PostgreSQL tests and the 1,585-test local unit run passed. The unit run separately reported 319 environment-gated database skips.

## Signed mobile evidence

- Signed Chromium played Five-Star Club and The Awakening from the candidate build. Both were captured at 320, 390, and 430 CSS pixels. Controls, milestone reveal and existing playback preferences were exercised. [Five-Star at 390px](captures/five-star-390.png) · [Legend film at 390px](captures/legend-playing-390.png)
- The Chromium two-manager authentic Genesis journey passed, including independent Brick and Syble selection, talent loan, card booking and certified results. The Industry dossier rendered the approved Vince portrait at its native 480-pixel width and used published public fields. [Brick at 390px](captures/capacity-brick-390.png) · [Syble at 390px](captures/capacity-syble-390.png) · [Vince dossier at 390px](captures/vince-dossier-390.png)
- Local WebKit download was blocked by the Cloud host. WebKit coverage is provided by the hosted workflow. Physical iPhone playback and release rights remain owner acceptance items.

## Prospective saved-World calendar review

`PPW_PLAYTEST_DB_URL=<loopback PPW disposable URL> npx tsx scripts/mpr10-1-calendar-preview.ts <world-id>` prints the exact upcoming-season names and dates, existing television names and protected-company reasons with a read-only transaction. Both the fresh fixture and a disposable MPR10-format save returned 53 proposed Year 2 dates. A second disposable snapshot returned 45 dates after it held human-controlled CWA, a customized ROH series, and a committed NXT year. It resolved Anniversary Show, No Man’s Land, World Collision and Total Domination for the four exact aliases. No live-World count was inferred from these fixtures. It preserves the current season and holds human-controlled companies, non-AI companies, custom series or companies with next-year plans or booked cards. CWA retains owner control over Ascension, Armageddon, Showdown, Extreme Warfare and The Lottery. Existing saved Worlds continue to use their existing series and editions. Any release adoption of the prospective mapping is a separate operator decision. Stable ID and exact approved alias determine the proposed content. Original Northstar Pro and Crown Pro retain their fictional promoter names, with no new portrait substitution. Original RCW, NCW and Apex Alliance keep their identities and use the Mercer, Sterling and Kane personas.

STARDOM uses 5STAR Grand Prix Final. Annual dates are simulated. WWE's Fastlane and Clash were added to or normalized in the named slate and events were spaced to preserve the three-week rule. The authentic founder seasons are independent of subsequent deterministic World Lock adjustments. No new television income, paid provider call or polling path was added.

## Approved media

Verified ZIP SHA-256 `c2d92993b0c829a9ad46d27d2cc3353967468627cc5109ceac5adadca3ab3858`. Both included manifests are copied unmodified. Promoter manifest SHA-256 `19d12624d21b62008f063ce5b19b45523170408cc00f4cd141f192ea89ded71f`. Cinematic manifest SHA-256 `b467fc76447783fad907d4b2ba5737713d29153cd51923b57fd09b9bda7c6868`. All ten WebPs decode at 480 × 640. Only Five-Star and Legend films were replaced. Both decode as 540 × 960 H.264/AAC, fast-start, 8.042 seconds. The original master hashes listed in the manifests are provenance metadata because those master files were outside the ZIP. The 12 runtime media files total 3,778,273 bytes. Source and built verification check the exact files. The owner approved the promoter imagery for the private hobby game. Wider use requires a separate rights review.

## Wrestler and Legend approval

[Screened review and exact hashes](portraits/SCREENED-APPROVAL.json). 184 staged wrestler and manager portraits await individual approval. The eight recommended v2 Legend candidates are Doink, Pillman, Kane, Shamrock, Piper, Brody, Blanchard and Gagne. Dusty's current restoration is held for its rough edges around the hat. Foley retains the original while a suitable prime-era source is pending. Undertaker retains the original. 114 missing or questionable identities remain unresolved and 344 external portrait checks are technical only. No staged wrestler or Legend images are active.

For a batch, record owner approval for the exact stable ID and SHA-256 in a copy of the reviewed manifest. Run `npx tsx scripts/mpr10-1-portrait-bulk-import.mts --screened-approval=<copy.json>` for the default dry run. With approval, repeat with `--apply`. The importer verifies approved file bytes, dimensions, attribution and Legend source bytes, refuses replacements of existing approved overlays, and publishes the stable-ID registry atomically. An isolated batch commit can be reverted independently. A representative wrestler and Legend batch was dry-run, applied and reapplied idempotently in a scratch checkout. Original images and collectible cards are retained. The existing ZIP importer remains available for staging separately supplied images. Release verification includes approved overlay hashes.

No production operation, deployment, World reset or cron activation is part of this candidate.

## 2026-12-15 — Commercial AI replacement safeguard (candidate, not release)
Exact matched MPR10/MPR10.1 financial diagnostic run [49615967311](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/actions/runs/49615967311), artifact 16916316406: world closing cash -$15,651,635, media -$14,181,360, event net -$1,783,446, fixed overhead unchanged. TNA media -$6,118,957, cash -$5,860,667, event net +$83,801; regular net $320,425 -> $526,663; premium net $479,356 -> $356,919 (all six profitable in both). Weekly media $241,382 -> $87,630 at W10, $98,950 W23, $102,399 W49. Baseline/candidate commercial offer, AI auction, network audit and mandate settlement files were identical. Existing market permits AI to replace ongoing legacy income with a lower guarantee; lower quotes are legitimate trade-offs for human players. New candidate filters only AI broadcast awards that would reduce the currently recorded weekly guarantee. No offer price, sponsor, eligibility, player decision, mandate, cancellation, existing agreement, query, schema, or provider change. Test actual catalogue under incumbent and zero-income conditions. Strict no-voluntary-guarantee-reduction is a conservative design choice, not a permanent economic floor; verify whether it makes large companies too wealthy, removes growth trade-offs or reduces meaningful competition. Do not release before exact-tip gates and matched annual follow-up. Previous evidence remains historical. No production/reset/cron.
 

## 2026-12-15 — Reject blanket media safeguard; test affordability instead
Matched safeguard run [49619899309](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/actions/runs/49619899309), artifact 16916988357, same seed/factory/released baseline: all 13 reconciled, world closing cash $293,539,094 vs released $224,037,953 and prior candidate $208,386,318. WWE $127,564,080 vs released $84,481,699; AEW $33,537,892 vs $17,172,475; NJPW $46,294,334 vs $36,378,186; TNA $9,648,710 vs $9,637,894; STARDOM $17,012,605 vs $16,586,337. Blanket floor preserves overgenerous inherited large-company income; reject for release. Candidate now allows lower guarantees where actual cash covers proposed recurring deficit through the contract term plus a conservative one-season (52 weeks) reserve; assumes no event income, holds next-week signed payroll/staff and current overhead/sponsor constant. This threshold is an explicit calibration hypothesis, not a change to actual money, original pricing, human choice, contract cancellation or existing agreements. Adds two grouped World-scoped aggregates to existing commercial candidate SQL, no extra round-trip or provider calls. Check exact-tip tests and matched receipts; verify both economic outcomes and workload. If results unsatisfactory do not release. No deployment/reset/cron.

