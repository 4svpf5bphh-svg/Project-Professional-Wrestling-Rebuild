# PPW Broadcast & Motion V2

[Watch Ignition](https://ppw-arena-pulse-lab.vercel.app/#show) · [Open the inbox](https://ppw-arena-pulse-lab.vercel.app/#motion) · [Inspect the World title](https://ppw-arena-pulse-lab.vercel.app/#title) · [Environment and sourcing](ENVIRONMENT.md) · [Full assignment](BROADCAST-V2.md) · [Build](BUILD.md)

## Decision

Pilot the **Show Director** reveal sequence and the best **Motion Desk** cues if approved separately. Keep Arena Pulse for the venues. The title viewer is a viable single-image inspection treatment. It cannot show the reverse or reproduce changing reflections. Defer a multi-angle release until the owner can supply cleared views or an authored model. The previous experiments remain [archived](https://ppw-arena-pulse-lab.vercel.app/archive.html).

| Area | Estimated integration effort | Decision and remaining work |
|---|---:|---|
| Show Director | 6–10 engineer-days for the reveal UI and representative profiles, plus 3–6 days for remaining palette, layout and regression coverage | Keep the same saved result view. Wire to existing controls, history and scoped playback progress. Test multiple sides, no winner, missing title data, substituted personas, long translations, public views and stale entitlements. |
| Motion Desk | 3–5 days for shared effects, 2–4 days for event wiring and accessibility checks | Use the contract stamp, challenge comparison, achievement reveal and brief statistics transitions. Run them on actual confirmed events. Keep routine navigation quiet. Do not create a second inbox or new award rules. |
| Championship | 1–2 days for the still viewer, another 3–5 days for a matched angle player if assets arrive | High detail at normal phone size. The original studio lighting and relief read better than the prior procedural model. Magnification exposes the 720 × 480 resolution. Model acquisition, licensing and art production are separate unknowns. |

Ranges are estimates for a developer familiar with PPW, excluding review time and physical device QA. No integration has been performed.

## How to review

Select a broadcast identity, set the TV or PPV film preference and press **Watch show**. Skip the film or watch it through the final name overlay. Step from the venue to each introduction, then reveal the written result at your own pace. **Broadcast settings** compares identities without advancing the card. A completed show permits individual reviews from its summary. No future summary, winner badge or execution measure appears on the introduction. Reloading the lab resets the card. Opening preferences persist locally where storage is available.

Motion Desk shows a separate Crown Wrestling week so a news or championship notice cannot give away Ignition. Open a message, replay it or interrupt it by leaving. Escape returns to the inbox. Crown's tenth broadcast unlocks The Regular. The 100 KP weekly show grant and 50 KP Talk is money bonus are shown separately from trophy progress. No claim is issued. An Atlas invitation follows the released Week 13 to Weeks 15–18 delay and two-show eligibility requirement. World Lock is a retrospective fixture with no scheduler or advancement control.

The World Title tab uses the approved PPW class artwork. Compare its full silhouette with the crown, centre and side crops, or zoom and drag. This is one still. The directional highlights are part of the source. Replacing the old geometry with this view makes engraving, leather contrast and studio lighting clearer without loading a 3D renderer. There is no claim of a newly sculpted product or recovered 3D surface. [Asset handoff](ENVIRONMENT.md#championship-handoff) describes the next quality step.

## Released source and trust boundaries

Read-only source at [main 6530b8d6](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/tree/6530b8d6e9bb235aa12f4e8efc79cd4fb4fd6fec), checked against the remote default branch. No player saves or live database were accessed.

- `src/db/show-results-view.ts`, `src/domain/completed-show-receipt.ts`, `verified-broadcast-fallout.ts` and `src/ui/show-results.ts` separate authoritative receipts from the scoped CompletedShowView. [Fixture](preview/public/receipt.js) builds its public-facing field shapes from seven authored records. It illustrates a certified title change in a fictional show. No World certification was issued. The [release compatibility test](release-check.mjs) validated the [sample receipt](evidence/v2/sample-receipt.json) and all seven profiles through the released pure receipt, scene, arena and intro functions. It also checked the office challenge rules. The browser never scores, chooses a finish, writes narrative or simulates a consequence. A static fixture is inspectable in source. Spoiler protection concerns the viewer.
- One singles opener, a promo, tag match, backstage interview, triple threat, debut and World title match follow position order. Portraits use the in-tree ID register and match sides. Mentioned targets stay off camera. Factual results use winnerNames, outcome, actualMinutes, fallout.ratingStars and segmentRatingStars. Fractional stars and two decimal scores preserve precision. Temperature follows `segment-temperature.ts`. Only fallout.title.changed with a named new holder triggers the celebration. Overall crowd response out of 100 and the TV rating or PPV buys are separate. No invented overall star average.
- `src/db/arena-snapshot.ts` checks tenure and ownership of saved cosmetics with a current viewer fallback. Account results skins remain distinct from television packages and series posters. The lab switcher selects **already eligible synthetic views**. It is never an entitlement check. Production must continue using the server projection, owner-scoped custom poster fetch, standard public opening and original fallback precedence. No public or account routes, private images, purchase or upload APIs were added. Templates interpolate trusted constants only. Use PPW's existing element/text APIs when binding real player data.
- `src/domain/broadcast-packages.ts`, `event-poster-skins.ts`, `broadcast-intros.ts`, `src/ui/custom-ppv-poster.ts` and `cinematic-player.ts` informed the resolver. The seven previews cover standard TV, Midnight Frequency, The Grand Stage, Prizefight, standard PPV, Vegas Lights and a custom PPV sample. All use the same result renderer. The custom example uses an approved local image and falls back to its Vegas series graphic. The series still determines the opening film. For the remaining packages map resolved IDs to assets, colour, typography and transition tokens. Reuse PPW's original scoped preferences and intro-handled state in production.
- `src/ui/arena-broadcast.ts` and [released renderer capture](released.mjs) supply the existing full-house stage and hard camera. They are fixed snapshots for this fixture. An integrated version should reuse the existing snapshot renderer. The six [original film hashes](evidence/v2/release-media.json) cover the unchanged 540 × 960 opening files. The earlier [portrait register](preview/public/media/lab/portraits.html) carries individual credits. Images remain still. Effects are on graphics, wipes, meters and interface elements.
- `src/domain/promoter-achievements.ts`, `bookers-challenge.ts`, `ratings-challenge.ts`, `src/db/kayfabe-points.ts` and `src/ui/world-home.ts` informed the office examples. CSS keyframes and native Web Animations handle all seven. Every action is available immediately. Reduced motion disables both paths. No timeline library, permanent animation loop or additional runtime service was needed.

## Performance and economics

[Measurements](evidence/v2/measurements.json) · [Before inbox optimisation](evidence/v2/before-thumbnails.json) · [Static sizes](evidence/v2/sizes.json) · [Test harness](v2-check.mjs)

| Route | Initial cold bytes | Ready cold / warm ms | Full route cold bytes | Warm route bytes | Cold callback rate |
|---|---:|---:|---:|---:|---:|
| Show Director | 55,678 | 527 / 356 | 1,389,632 | 38,050 | 60.1 fps |
| Motion Desk | 197,546 | 627 / 353 | 589,896 | 38,050 | 60.2 fps |
| World Title | 116,030 | 556 / 343 | 116,030 | 38,050 | 60.7 fps |

Single local Chromium runs at 390 × 844, DPR 2, 10 Mbps down, 3 Mbps up and 80 ms extra latency. Text was gzip-compressed, media cached for a day and other files re-requested. Ready includes initial DOM selector, image decode, fonts and two frame callbacks. Transfer sums Resource Timing values including estimated overhead after an additional 350 ms. A full route steps through every result without video, opens all inbox messages or changes magnification. Callback rates sample 1.8 seconds during repeated reveal, chart replay or lens changes. They do not measure video playback or prove smooth frames on an iPhone. Observed JS heap at the end of cold runs was roughly 3.2–3.5 MiB excluding decoded images, video, native allocations and GPU memory. Final premium title alignment added 228 gzip bytes of CSS after timing. No media changed in that refinement.

The first inbox loaded 499,405 bytes and opened full-size graphics behind tiny thumbnails. Smaller derivatives and the existing signing icon cut initial bytes by 60.4%. Full graphics remain available on demand. The static package grew by 7,261,088 bytes from the V1 checkpoint, including 6,957,127 bytes of additional original films. The four current page, script and style files total 20,358 bytes compressed with Python gzip, including the lab fixture. The archive and Three.js are absent from normal V2 loads.

At 1,000 completely uncached watches the observed full show corresponds to about 1.39 GB plus 1.80–2.66 GB if each viewer plays one complete opening. A thousand measured repeat watches without video are about 38 MB. These are **total standalone transfer scenarios**. PPW already serves the films, portraits and Arena Pulse assets. An incremental scenario for 1,000 first views of just the new styles and main script is about 16 MB before overhead, with no new image or film charges assumed if existing cached assets are reused. Delivery, storage and build traffic depend on cache behaviour and provider allowances. These estimates do not establish a bill. No routine extra Neon lookup, AI request, server-side graphics process or paid account is needed.

## Review evidence

[Opening](evidence/v2/start390.jpg) · [Tag at 320](evidence/v2/bill320-3.jpg) · [Three-way](evidence/v2/bill390-5.jpg) · [Final report with spoilers](evidence/v2/result7.jpg) · [Inbox](evidence/v2/inbox.jpg) · [World plate](evidence/v2/belt390.jpg)

The first layout covered part of long reports with a sticky control bar. Report actions now follow the last paragraph. Narrow tag entries stack portraits and names. The broadcast title sits inside the original Vegas frame. The visual pass also replaced a missing arrow glyph, checked image crops and removed the earlier procedural belt from primary navigation. The archived selector is retained for recovery.

Tests covered 320, 390, 430 and 1366 px, identity changes, all films, the three profile-specific PPV openings, broken poster and video recovery, separate local preferences, fixed portrait IDs, report equality, title gating, replay, interruption, reduced motion, pan and keyboard zoom, the archive and horizontal fit. The lab has no authenticated accounts. Real Safari playback, thermal behaviour, assistive technology and full production parity across every historical card remain unverified.
