# Broadcast Experience Volume 1 evidence

## Source verification and mobile encodes

The four owner ZIPs contained all 12 originals, the manifest, the integration notes and three screenshots. Every original SHA-256 matched the supplied manifest before encoding. The originals remain in the Cloud workspace outside the checkout. The [versioned manifest](../../../broadcast-intros-volume-1.json) records the source and mobile SHA-256 for every film.

The files went from 76,321,857 to 28,242,847 bytes total, a 63.0% reduction. Each copy is 540 × 960 H.264 High Level 3.1 with AAC audio and fast start, in the original 9:16 framing. FFmpeg used Lanczos scaling, x264 CRF 20 with a 2,600 kb/s peak and 5,200 kb buffer, and AAC at 112 kb/s. The encodes are 8.042 seconds long.

Frame-aligned SSIM against the masters scaled to the same dimensions ranged from 0.9780 to 0.9901. Visual review checked the actual final frames, with the title panel centered in the individual stage, arch or frame. The release build and hosted integrated workflow check the source tree and built files against the manifest.

## Playback and transfer

Captured Chromium playback using mobile viewport and safe-area emulation. Each real video began muted and inline. The tests opened only the selected film, kept outcomes hidden while it played, checked title timing and layout with short and multiline names, and resumed results on skip or natural completion. The signed two-manager fixture also verified real Vegas Lights playback for The Lottery, with the event's series named Showdown, alongside failure, revisit, preference persistence and rival privacy checks.

Cold and warm values are Chromium Resource Timing transfer bytes for complete video plays from the local Vite preview, with a fresh browser context per film and the same context for the second play after navigation. Each reported value includes 300 bytes of response overhead. The preview serves range responses under its existing cache policy and the browser reported the same transfer on repeat playback. Ordinary management, quick results and ordinary result revisits made zero Volume 1 media requests in the signed checks. CDN and physical iPhone behavior remain unmeasured.

| Film | Original bytes | Mobile bytes | SSIM | Cold bytes | Warm bytes | Capture |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| arena-pulse | 5,099,199 | 1,988,412 | 0.9887 | 1,988,712 | 1,988,712 | [Playback](playback/intro-arena-pulse-320.png) |
| bookervision-2002 | 8,384,299 | 2,621,819 | 0.9780 | 2,622,119 | 2,622,119 | [Playback](playback/intro-bookervision-2002-390.png) |
| lucha-fiesta | 8,659,391 | 2,863,782 | 0.9801 | 2,864,082 | 2,864,082 | [Playback](playback/intro-lucha-fiesta-320.png) |
| midnight-frequency | 6,189,745 | 2,526,502 | 0.9863 | 2,526,802 | 2,526,802 | [Playback](playback/intro-midnight-frequency-320.png) |
| premium-live | 6,113,527 | 2,370,564 | 0.9878 | 2,370,864 | 2,370,864 | [Playback](playback/intro-premium-live-390.png) |
| prime-time-combat | 7,267,038 | 2,788,719 | 0.9848 | 2,789,019 | 2,789,019 | [Playback](playback/intro-prime-time-combat-390.png) |
| prizefight | 4,885,715 | 1,863,353 | 0.9898 | 1,863,653 | 1,863,653 | [Playback](playback/intro-prizefight-390.png) |
| renegade-tv | 6,648,743 | 2,607,968 | 0.9841 | 2,608,268 | 2,608,268 | [Playback](playback/intro-renegade-tv-430.png) |
| saturday-night-territory | 4,658,602 | 1,812,336 | 0.9901 | 1,812,636 | 1,812,636 | [Playback](playback/intro-saturday-night-territory-430.png) |
| strong-style-network | 5,838,802 | 2,344,803 | 0.9878 | 2,345,103 | 2,345,103 | [Playback](playback/intro-strong-style-network-430.png) |
| the-grand-stage | 4,788,965 | 1,795,526 | 0.9883 | 1,795,826 | 1,795,826 | [Playback](playback/intro-the-grand-stage-320.png) |
| vegas-lights | 7,787,831 | 2,659,063 | 0.9792 | 2,659,363 | 2,659,363 | [Playback](playback/intro-vegas-lights-430.png) |

The signed Vegas Lights captures show The Lottery at [320](playback/signed-vegas-lights-320.png), [390](playback/signed-vegas-lights-390.png) and [430](playback/signed-vegas-lights-430.png) px. The owner master contains incidental arena signage, including RAW lettering on the Vegas Lights set. The in-game promotion and edition titles are separate dynamic text.

## Signed visual comparison

The owner Industry reference IMG_1019 showed a small Storytelling Era thumbnail and purple promotion search and Reach controls. The signed capture uses the same Rivalry Cycle graphic full width at its native ratio, with the era copy below and the blue-toned shared controls. Both search and the original sort choices remained functional.

IMG_1020 showed the Vault's legacy purple search field. The signed captures show the shared search field and magnifying glass while preserving the tier and discovery filters.

IMG_1021 showed the Backstage Back button and reply badges. The signed captures use the shared Back treatment and center REPLY on both axes in an active thread at each width.

| Surface | 320 px | 390 px | 430 px |
| --- | --- | --- | --- |
| Industry era | [320](captures/industry-era-320.png) | [390](captures/industry-era-390.png) | [430](captures/industry-era-430.png) |
| Industry controls | [320](captures/industry-controls-320.png) | [390](captures/industry-controls-390.png) | [430](captures/industry-controls-430.png) |
| Legends search | [320](captures/legends-search-320.png) | [390](captures/legends-search-390.png) | [430](captures/legends-search-430.png) |
| Backstage inbox | [320](captures/backstage-inbox-320.png) | [390](captures/backstage-inbox-390.png) | [430](captures/backstage-inbox-430.png) |

## Results read budget and acceptance

The released baseline `880a8bdb68096966eaa00f931ce8c2068e2047e5` and the candidate used separate disposable PostgreSQL copies of the same signed published-card fixture. Both used one owner results request, five SQL statements, nine returned rows, 3,883 SQL result bytes, 3,488 API body bytes and zero changed rows. Initial compressed application assets measured 211,275 bytes at baseline and 213,096 bytes on the candidate before any film load. Revealing results retained the existing one-statement commentary read. The playback action, KP previews and settings did not add a provider request, poll or database write.

Local typecheck, release build, focused projection and mapping tests, all 12 real-playback cases and both signed browser journeys passed. Prior focused browser regressions included the existing Legend and Five-Star Club cinematics. The [draft PR](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/pull/170) records the exact candidate SHA and the integrated and authentic Genesis results. Physical iPhone playback is an owner check.
