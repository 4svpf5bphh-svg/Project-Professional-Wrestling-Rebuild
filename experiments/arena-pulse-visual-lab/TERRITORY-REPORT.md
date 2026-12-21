# Territory War · standalone research

[Open the board](https://ppw-arena-pulse-lab.vercel.app/#territory) · [Build and sources](BUILD.md#territory-war) · [Handover](TERRITORY-HANDOVER.md)

**Recommendation — change it, then trial it with two promoters.** The strongest moment is choosing Central with the scores level, then discovering both promoters sent somebody there. The board makes that risk legible. The sample starts with Crown better known in 17 markets yet the week eight score is three each. Keeping awareness in detail helps, but the difference between a one-point lead and actually holding a market still takes explaining.

On iPhone, tap **Central**, then **Send a wrestler**. Pick Axiom and lock the trip. Scroll to Demo controls, switch to Crown Pro and send someone to Central too. Tap **Reveal trips**. The **A clash** jump goes straight to that moment. All choices are local and disappear on reload.

## Six markets at 390 px

| A · Cycles and ID mask | B · glTF and Three.js |
|---|---|
| ![Rendered relief](evidence/territory/A.png) | ![Tilted relief](evidence/territory/B.png) |
| 101,802 source bytes, 162 ms | 707,573 source bytes, 237 ms |
| 18 of 18 taps, 60 fps | 18 of 18 taps, 60 fps |

Single cold loopback Chromium runs, one centre and two offset probes per market, 44 frame intervals. A tilted the plate with CSS and B turned the geometry. Both share the same camera bake. The bevel and cast shadow read better on A. B's tilt gave a subtle sense of height but shaved the edge shadows and would need label reprojection during movement. A needs a matching mask on each geography change. B adds mesh export, loader, picking and fallback maintenance. Neither needs a new render for a score or brand change. **Use A.** The test bundle and glTF stay outside the site.

## Phone journey

| Full board | Selected | Send | Clash | Finish |
|---|---|---|---|---|
| ![Map](evidence/territory/map.png) | ![Central](evidence/territory/selected.png) | ![Shortlist](evidence/territory/send.png) | ![Clash](evidence/territory/clash.png) | ![Win](evidence/territory/finish.png) |

The sheet keeps the destination and crowd fit together. The three suggested portraits fit comfortably on the 390 screen. On a small phone the full names are easier to scan in List view. The sheet can cover a southern selection, and the demo switch and replay controls require scrolling. Browser pinch and scrolling remain native. Zoom in provides a separate scrollable enlargement with Reset view. The rendered surface cannot rotate to show depth.

## Measurements and checks

- [Cold load and frame sample](evidence/territory/timings.json). 406,688 bytes transferred including the lab shell, 10,177 bytes gzipped for both new modules and CSS. At 390 × 844 with 9 Mbps down, 1 Mbps up, 50 ms latency and fourfold CPU slowdown, the plate decoded and the controls and font were ready in 1.36 seconds. Travel sampled at normal CPU speed averaged 60 fps over 44 intervals, with a 16.8 ms worst interval. Loopback static files, one trial. No idle animation loop or polling. Only local static assets loaded. The reveal timer pauses while hidden.
- Chromium 156 on Linux. All 20 by touch, Enter and keyboard List view, Back dismissal, rotation with selection, zoom reset, switched perspective, skipped and timed scenes, flag carry and a full reduced-motion season. The mask has exactly 20 distinct land indices plus sea. Each centre matches the expected suffix. Tested normal and long renamed brands and replacement colours at 320 × 568, 390 × 844, 430 × 932, 844 × 390 and 1366 × 900. Checked for sideways overflow, script errors, failed files and external requests. Reviewed protanopia, deuteranopia and tritanopia simulations. Marks remain distinct when colours converge.
- Pinned presentation, receipt, release, media, manifest, Three rebuild and all nine V3 Chromium journeys passed. Rule tests cover repeatability, double gain, a tie, a repeat, all four exclusion reasons, an empty side and week 12. Playwright WebKit download returned HTTP 403 including the retry. No WebKit, physical iPhone or live screen-reader session. Browser accessibility snapshots were checked. Verify Safari edge swipes, VoiceOver, scroll, memory and thermal behaviour before adoption.
- Draft choices for review include three ground per trip, one more for fit, one less for a repeat, one for TV, and a gap of at least two to hold. A tied clash night alternates priority by road week. No available wrestler means sitting out. A single unopposed TV show still leaves a market contested. That is the most surprising rule. Trial a separate “first foothold” label and test how often draws occur before settling the threshold.

## Integration outline only

Store a season baseline and resolved weekly changes against the existing World, promotion and market IDs. Preserve existing awareness, loyalty and strength records. Authorise each promoter against current control. Save a single private choice per season, week and promoter with a server-side availability check, including injuries, suspensions, exile and travel. Return only the rival's decision status. Keep private picks out of shared responses, broadcasts, caches, logs and replay until publication. The lab tests page text, DOM and accessibility snapshots in both directions. A shared browser process cannot establish network secrecy.

At the existing scheduled World Lock, recheck eligibility, handle missing or invalid picks under an agreed rule, resolve once transactionally and publish both trips together. Both choosing early must never advance the World. Keep canonical TV and title records separate. Store the final winner for the following season. Production requires a separate brief and approval.

For two promoters, budget 12 private road choices and 12 weekly summaries per season, plus 20 baseline rows. At 1 KB per row this is roughly 44 KB before indexes and history. Two cold loads per week for 12 weeks would transfer about 9.8 MB. With spare included storage, requests, compute and bandwidth the estimated incremental bill is $0. Paid overages depend on actual plans, cache behaviour and database wake time. No account usage or live data was queried.

## Verified delivery

The [standalone alias](https://ppw-arena-pulse-lab.vercel.app/#territory) resolved to READY deployment `dpl_4NEkGu39Q4492QbFNUsbrQDRKFM9` on `experiments/arena-pulse-visual-lab`, SHA `2626a2669a3a6e413faf5ccbf1bbe131e0096b4e`. Project `prj_fU5PRxJ6ih3HQCZ101qKDvnJNBbV`, root `experiments/arena-pulse-visual-lab/preview`, public tree `e947ae9c37e036086d2cd1d03d4dbcf3cf72e443`. Vercel Authentication remains in place. One deployment created. The initial request failed validation before creation due to the 256-character build command limit. Moving the same checks to check.sh left the tested public tree identical. Git automatic deployment stays off.

Authenticated HTTP 200 bodies for /, broadcast.js, war/map.js, war/rules.js, war/map.css and war/markets.json matched Git exactly. The protected fetch tool decodes binary responses as text. Both decoded bodies matched the same decoding locally. For binary verification the served lengths and ETags also matched local byte counts and MD5 digests.

| File | Bytes | ETag |
|---|---:|---|
| war/board.webp | 249376 | 6906a47d5ba884f446a12e2ed94b1a34 |
| war/mask.png | 28034 | 8ac5beeb28b08a1c0136e967d6a16c7c |
