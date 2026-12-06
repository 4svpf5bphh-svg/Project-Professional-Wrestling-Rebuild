# MPR4 verification evidence

## Broadcast introductions

The approved manifest contains 12 portrait H.264/AAC films at 540 × 960 and 28,242,847 bytes in total. Standard TV resolves to Arena Pulse. The nine equipped packages map directly to Prime Time Combat, Saturday Night Territory, Midnight Frequency, Prizefight, Renegade TV, The Grand Stage, BookerVision 2002, Strong Style Network and Lucha Fiesta. PPV resolves to Vegas Lights for a certified Vegas Lights series assignment and Premium Live for standard and all 17 other poster identities. Missing or unknown styles use the standard film for the event kind. The build verified every source and built hash.

The shared renderer used system fonts and each skin's Georgia, Arial or monospace stack. It scaled the show name by character count, then permitted a break inside any word. The approved footage reproduced “Ascensio / n” in BookerVision 2002 and Renegade TV at 320 px. The field now uses the rendered portrait frame and browser layout metrics for both promotion and show. It checks both axes, keeps words intact, and fits again when the frame or loaded fonts change. Each placement, type treatment and entry cue follows the surfaces and motion in the actual film. Gradients and shadows replace the opaque title boxes. The title becomes visible in the last three seconds based on the video clock.

| Evidence | Coverage |
| --- | --- |
| [Released intro frames](intro-baseline-320.webp) | All 12 real films with Ascension at 320 px. |
| [Refined intro frames](intro-chromium-320.webp) | All 12 real films with Ascension at 320 px after the title entry animation. |
| Chromium regression | 13 passed. All 12 films decoded with short, Ascension, longer single-word and multiword titles at 320, 390 and 430 px. Includes timing, safe control geometry, fallback-font reflow, landscape and reduced motion. The test reports full-size captures. |
| WebKit | 13 passed in the hosted run on `ac4e8716f1206da707dcf323f19c33c87e8773b4`. [Rendered frames](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/actions/runs/47669576771/artifacts/15996067272). The Cloud environment blocked local download of the browser and capture archive. Visual inspection used Chromium at the three phone widths. |

TV and PPV have separate player/world preferences. The initial page and unopened report request no introduction. Playback still starts on demand with muted inline video, a tap fallback, skip, and media failure handling. The regression checked that each fixture requested only its selected film path. Matched cold/warm transfer and signed Results measurements are pending in the integrated slice.

## Legend discovery

The signed disposable fixture certified Dean Malenko at the active threshold of 54 certified matches rated at least 4¾ stars after checking that his locked identity was unavailable. The previous reveal offered “Watch the Awakening” only after entry. The new account control defaults off and is available with milestone videos enabled. The opted-in manager automatically gets the existing muted inline film. A rejected attempt shows Play video and Skip cinematic. The film skips or resolves to the reveal finale, where Continue, Dossier and Market remain.

[Signed Chromium frames](legend-chromium-390.webp) show the gesture fallback, the actual film and the finale. The signed test checks the same controls at 320, 390 and 430 px. It exercises actual playback to completion, blocked media, skip, reduced motion, reload before acknowledgment, and two discoveries for both managers. The browser scope test changes Worlds on the same origin and repeats the same discovery for the same account. The other Legend and cinematic tests passed, including eight recorded tier/width cases.

The film attempt uses existing local persistence keyed by World, player, Legend and certified year/week. It creates zero SQL writes and zero provider requests. The signed fixture recorded only the four existing acknowledgment writes after explicit Continue actions. A browser with storage disabled retains the attempt for that tab. Until the existing server acknowledgment, an independently stored browser or device can offer the film again.

## Results baseline

The released `a1a7b13cb21fbf3c85d3f4ce1c9dde530a621523` app served the signed Ascension report from the matched disposable fixture with 5 SQL statements, 9 result rows, 3,909 serialized SQL result bytes, 3,488 HTTP body bytes and 0 changed rows. The test waits for the archive card before sampling to exclude the separate archive response. The candidate comparison follows with Results acceptance.

## Owner Results and feedback

Unopened owner reports show a date and event type, one reveal action, and a show selector only when the week contains multiple events. The existing scoped progress retains earlier reveals and finished reports in the Tape Library. The signed Chromium fixture opened Crown's TV and PPV, then logged in as Atlas, confirmed denial of Crown's private Results, read its public projection, and opened and revisited Atlas's own single event. The public result retains its existing controls and does not expose equipped owner skins. [Signed Crown report at 390 px](results-signed-390.webp)

The two angle fixtures isolate the original default `STYLE_FIT` reason. The stored audience taste is selected at market level and can be `TECHNIQUE` for either angle even though the resolver assigns angles a technical affinity of 20. The old display treated that taste as advice for every slot. The Results feedback now reports the certified reaction to the booked promo or interview and its creative purpose. Sparse or refused angles use the available certified account. For matches the style-fit note requires matching booked intent. The existing editorial request and certified projections are unchanged.

Crowd response and investment are separate. The simulation calculates investment from the pre-adjustment reaction, story score and contextual inputs such as buildup and stakes. In the matched unit fixture a 99 pre-adjustment reaction and story score of 30 produce 100 crowd response and 60.1 investment. The report labels those as crowd response and Story investment · Steady. No certified measures were recalculated.

## Matched Results and media measurements

Both workloads used the same Crown owner and Ascension fixture on disposable PostgreSQL. The archive request finished before sampling the report. Times are single local observations and include host and browser noise.

| Owner Results read | Released MPR3 | MPR4 |
| --- | ---: | ---: |
| Requests | 1 | 1 |
| SQL statements | 5 | 5 |
| SQL result rows | 9 | 9 |
| Serialized SQL result bytes | 3,909 | 3,909 |
| HTTP response body bytes | 3,488 | 3,488 |
| Rows changed | 0 | 0 |
| Provider requests | 0 | 0 |
| Local request elapsed time | 71.63 ms | 103.9 ms |

Chromium played the actual approved films to completion from matched local Vite origins. Each cold case used one 206 response with a range starting at byte 0. Same-page repeats were warm. CDP transfer includes response overhead.

| Film | Cold body bytes, both revisions | Cold wire bytes, both revisions | Warm requests / bytes, both revisions | Time to playing, released → MPR4 |
| --- | ---: | ---: | ---: | --- |
| Arena Pulse | 1,988,412 | 1,988,758 | 0 / 0 | 344 → 257 ms cold, 38 → 49 ms warm |
| Vegas Lights | 2,659,063 | 2,659,409 | 0 / 0 | 174 → 128 ms cold, 88 → 46 ms warm |

Initial navigation recorded zero requests for either film on both revisions. The release entry transfer measured 220,568 → 221,807 gzip bytes, against the existing 606,000-byte ceiling. No production Neon usage or deployed CDN timings were sampled.

[Final feedback fixtures](results-feedback.webp) show the 100 crowd response alongside steady story investment, and the two distinct angle purposes. [Dock comparison](results-nav.webp) shows the in-flow Back to top control clear of both the visible result actions and the dock at 320, 390 and 430 px. The keyboard checks return focus to the heading with reduced motion enabled. The Tape Library shares the same control.

## Integrated candidate checks

- Local typecheck and approved-media release build passed. The build verified all 12 original intro copies, 95 approved Legends and existing brand assets.
- The complete unit command passed 1,440 cases with 280 database-gated skips. The separate migrated PostgreSQL 16 command passed 284 + 4, including the Genesis import and scoped Results regressions, with no failures or skips.
- Chromium passed 13 actual-film matrix tests and the 17 Legend, expanded ceremony and other cinematic cases. The Results/public suite passed 62 cases on the initial run. The 15 remaining cases passed on focused rerun after retaining the public test path, constraining the title shade to its field, and correcting archive heading focus. The signed Results and Legend journeys passed, as did the existing signed MPR2 skins and entitlements journey.
- [Draft PR #179 checks](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/pull/179/checks) record the coordinated hosted result against the final candidate commit. The WebKit job runs the same approved-film title matrix and retains its frames.
- The standalone Genesis workflow did not trigger because the candidate leaves its watched paths unchanged. The optional 156-week replay and physical iPhone review are outside the current automated pass. The MPR1 calibration remains the simulation baseline.

### Hosted fixture correction

[Run 47669576771](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/actions/runs/47669576771) passed the 13 WebKit cases, 509 Chromium browser cases and the signed business, multiplayer, booking and cosmetics stage. The signed Legend fixture raced its first Vault response against Malenko certification. The local trace captured the film before the fixture's deliberate reload, which then correctly suppressed a repeat. The corrected fixture checks the locked tile and arms the rejection before certifying. It passed with the hosted motion settings. The application and approved assets are identical to the first hosted candidate. The corrected candidate's integrated run is linked from the draft PR checks.
