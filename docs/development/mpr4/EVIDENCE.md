# MPR4 verification evidence

## Broadcast introductions

The approved manifest contains 12 portrait H.264/AAC films at 540 × 960 and 28,242,847 bytes in total. Standard TV resolves to Arena Pulse. The nine equipped packages map directly to Prime Time Combat, Saturday Night Territory, Midnight Frequency, Prizefight, Renegade TV, The Grand Stage, BookerVision 2002, Strong Style Network and Lucha Fiesta. PPV resolves to Vegas Lights for a certified Vegas Lights series assignment and Premium Live for standard and all 17 other poster identities. Missing or unknown styles use the standard film for the event kind. The build verified every source and built hash.

The shared renderer used system fonts and each skin's Georgia, Arial or monospace stack. It scaled the show name by character count, then permitted a break inside any word. The approved footage reproduced “Ascensio / n” in BookerVision 2002 and Renegade TV at 320 px. The field now uses the rendered portrait frame and browser layout metrics for both promotion and show. It checks both axes, keeps words intact, and fits again when the frame or loaded fonts change. Each placement, type treatment and entry cue follows the surfaces and motion in the actual film. Gradients and shadows replace the opaque title boxes. The title becomes visible in the last three seconds based on the video clock.

| Evidence | Coverage |
| --- | --- |
| [Released intro frames](intro-baseline-320.webp) | All 12 real films with Ascension at 320 px. |
| [Refined intro frames](intro-chromium-320.webp) | All 12 real films with Ascension at 320 px after the title entry animation. |
| Chromium regression | 13 passed. All 12 films decoded with short, Ascension, longer single-word and multiword titles at 320, 390 and 430 px. Includes timing, safe control geometry, fallback-font reflow, landscape and reduced motion. The test reports full-size captures. |
| WebKit | Pending. The Cloud environment rejected the Playwright WebKit CDN download with HTTP 403. Run the same matrix on hosted WebKit. |

TV and PPV have separate player/world preferences. The initial page and unopened report request no introduction. Playback still starts on demand with muted inline video, a tap fallback, skip, and media failure handling. The regression checked that each fixture requested only its selected film path. Matched cold/warm transfer and signed Results measurements are pending in the integrated slice.
