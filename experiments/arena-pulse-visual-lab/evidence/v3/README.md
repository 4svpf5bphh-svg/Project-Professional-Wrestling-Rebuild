# V3 verification

Run the documented static checks from the lab folder. The browser checks serve only committed lab files through a local HTTP server, using the lab's content security policy. They exercise the actual V3 entry points at 320, 390, 430 and 1366 CSS pixels. The production release source is used only for pure validations and verified local artwork. No signed game routes or live services participate.

Starting branch SHA `b3126ba158217cfb7a2494267ae74d7b27c51afc`. Released read-only source `6530b8d6e9bb235aa12f4e8efc79cd4fb4fd6fec`. Deployed V2 recovery SHA `902af2bebc13d0eb512cd0d73dc205bfb53c7bbe`.

Physical iPhone and PWA measurements require a separate device pass. Desktop browser mobile emulation does not measure iPhone battery use or thermal behavior.

## Chromium results

Chromium 156.0.8078.79 completed nine journeys. Four tested all seven show segments and management handoffs including the local PPV press answer, four tested Motion Desk with normal or reduced motion, and one tested the complete film matrix and individual TV/PPV preferences. Inspected the 320 px three-way bill, 390 px arena reveal, heel response and long main-event copy, 390 and 1366 px After the Bell, and the signing, rival challenge and business examples.

- [320 px triple threat](chromium-320-bill-4.png)
- [390 px arena reveal](chromium-390-arena.png)
- [390 px After the Bell with details open](chromium-390-after.png)
- [390 px signing confirmation](chromium-390-signing.png)
- [390 px weekly statistics](chromium-390-business.png)

The browser recorded zero script errors, out-of-origin or non-GET requests. The 390 px local resource sample recorded 41,968 transferred bytes on warm opening reload, 625,566 bytes into the arena reveal for the existing full-resolution plates, and 49,608 bytes into After the Bell. Click through to rendered images and two animation frames took 169 ms for the arena and 86 ms for After the Bell on this run. The 30-frame result sample measured 16.7 ms median and 16.8 ms p95. These local timings describe the test machine and do not predict device or CDN performance. [Raw timings and journey matrix](chromium.json) · [Validated example receipt](sample-receipt.json)

The initial HTML, CSS and JS payload is 24,359 bytes gzip versus 20,358 bytes for V2, an increase of about 4.0 KB. The deferred modules load only when their screens are opened. Three reused PPW WebPs total 70,118 bytes on disk. The retained archive is served separately and does not enter the normal journeys.

Playwright's WebKit CDN returned a domain-denied 403. The pinned Playwright Docker image also failed to pull its layers with a network-policy denial. The browser runner accepts `webkit` on a host with the Playwright browser already installed. No access settings were changed.
