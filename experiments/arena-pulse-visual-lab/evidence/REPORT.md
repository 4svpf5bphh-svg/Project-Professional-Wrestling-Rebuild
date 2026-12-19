# Meridian render and delivery measurements

## Recommendation

Choose stills with local branding for repeat PPW use. The optional studio adds 657 KiB before cache, independently of the number of promotion names. The film costs 4.17 MiB per uncached play. At 1,000 full uncached plays the movie alone would transfer 4.37 GB. Neither media transport nor device energy is free. There is no new metered compute path in the game. The whole public directory is 8.18 MiB including alternate sizes and fallbacks.

## Offline production

Blender 4.3.2 reported a single AMD EPYC 9V45 CPU device. The container quota was four CPU cores with 16 GiB of memory. No GPU was exposed. The installed Blender build lacked Open Image Denoise support. Multilayer EXRs and the free standalone Intel Open Image Denoise 2.3.3 utility made CPU rendering practical. A first 768 × 432, four-sample front test took 3.83 seconds. The table gives elapsed Cycles render and EXR save time per shot, excluding scene creation, development and encoding. Some jobs ran concurrently, notably House and Clean. These are observations under load.

| Camera | Pixels | Samples | Seconds | Full WebP, KiB | 960 px, KiB |
| --- | --- | ---: | ---: | ---: | ---: |
| Main | 1920 × 1080 | 16 | 67.49 | 447.9 | 116.7 |
| House | 1920 × 1080 | 16 | 121.47 | 466.2 | 128.3 |
| Detail | 1600 × 900 | 20 | 79.60 | 102.5 | 36.4 |
| Hard | 1600 × 900 | 14 | 49.41 | 267.1 | 89.1 |
| Walkout | 1600 × 900 | 14 | 55.57 | 299.8 | 108.6 |
| Floor | 1600 × 900 | 15 | 53.10 | 349.8 | 118.1 |
| Grid | 1600 × 900 | 14 | 46.52 | 348.6 | 128.2 |
| Clean | 1920 × 1080 | 12 | 137.29 | 443.9 | — |

The 64 moving Cycles frames took 599.6 seconds in total, with a median of 9.05 seconds per frame. A full eight seconds at that median would require about 29.0 minutes of CPU render time at the same 1152 × 648 settings. The actual cut uses 64 moving Cycles frames and 128 frames of lighting and lens animation derived from four developed plates. The MP4 contains 192 frames at 24 fps. No audio. [Timing data](cycles.json) · [Decoded film checks](film.json) · [Shot inspection](edit.jpg).

## Browser measurements

Chromium 156.0.8078.79 ran headless against a local HTTP server with an emulated 10 Mbps down, 3 Mbps up and 80 ms latency. Each viewport had one cold navigation in a fresh context followed by one warm navigation. Transfer includes HTTP overhead. LCP is the observed largest contentful paint. The server used the lab media cache policy. These single-run results do not estimate Vercel edge latency, real-user percentiles or native iPhone performance.

| Viewport | DPR | Cache | Transfer, KiB | LCP, ms | Load, ms |
| --- | ---: | --- | ---: | ---: | ---: |
| 390 × 844 | 3 | cold | 589.1 | 704 | 668 |
| 390 × 844 | 3 | warm | 0.6 | 216 | 213 |
| 1366 × 768 | 1 | cold | 607.4 | 772 | 693 |
| 1366 × 768 | 1 | warm | 0.6 | 152 | 183 |

[Raw browser timings and initial request paths](performance.json) · [Size of each deployed file](sizes.json)

The gallery initially requests one camera resolution and small thumbnails. The player defers the JPEG poster and film until Play. Studio imports its own module, registration PNG and blank plate. Live lens adds 61.8 KiB for the depth texture and shader. Media is cacheable for one day with a seven-day stale-while-revalidate window. On a future art update, version the media paths or invalidate cached files.

WebGL 2 used Chromium software rendering and measured 46 fps in the desktop test at a 1152-pixel draw width. The measurement window is short and machine-specific. Earlier tests alongside Blender reached 5–8 fps. Below 12 fps the studio pauses continuous lighting and retains manual repositioning. Reduced-motion mode disables the continuous loop from the start.

## Coverage

The [test](../verify.py) covers 320, 390, 430, 844 and 1366 px layouts, full-frame viewing, all camera changes, keyboard navigation, typed custom names, preset switching, WebGL interaction and fallback, media failure and recovery, deferred requests, video close and end behavior. The responsive checks use Chromium emulation. A physical iPhone was unavailable. Playwright WebKit downloads were denied by the network policy, so Safari decoding, memory pressure, thermal response and touch feel still need native testing. Both packed scene files were reopened in Blender and had all twelve images present.

[Desktop](gallery-1366.jpg) · [Portrait](gallery-390.jpg) · [Landscape](gallery-844.jpg) · [Atlas](atlas.jpg) · [Custom identity](custom.jpg) · [Live lens](lens-1366.jpg)

## Compression choice

Three encodes of the same silent H.264 sequence were compared against the uncompressed edit after conversion to 4:2:0. FFmpeg SSIM is a structural similarity check. The cropped lettering, distant audience and thin ropes were also inspected visually.

| x264 CRF | Bytes | SSIM | Use |
| --- | ---: | ---: | --- |
| 17 | 7,861,899 | 0.9843 | [Higher-bitrate archive](../renders/Intro.mp4) |
| 21 | 4,373,814 | 0.9754 | [Web delivery](../preview/public/media/intro.mp4) |
| 23 | 3,265,603 | 0.9695 | Rejected after comparison |

CRF 21 saved 44% of the archive size while keeping the small type and fine texture more legible than CRF 23. The gallery does not fetch either file on initial load. [Browser run](browser.txt) · [Blender checks](packed.txt)
