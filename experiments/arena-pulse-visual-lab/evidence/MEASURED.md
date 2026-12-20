# Static lab measurements

156.0.8078.79 Chromium on Linux. Fresh context for each direct route at 390 × 844, DPR 2, software WebGL. Local HTTP with gzip for text, 10 Mbps down, 3 Mbps up, 80 ms added latency, one-day media cache. Warm means repeat with media cached and code requested again. These are single observations. See [raw numbers](browser-lab.json) and [runner](../check.mjs).

| Route | Cold KiB | Warm KiB | Cold ready ms | Warm ready ms | Cold JS MiB | Warm fps | Draws | Triangles |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Menu | 418 | 32 | 692 | 337 | 2.8 | 60 | – | – |
| A | 880 | 32 | 1157 | 336 | 2.5 | 60 | – | – |
| B | 294 | 32 | 2343 | 1902 | 9.4 | 13.5 | 18 | 15650 |
| C | 176 | 32 | 2225 | 2156 | 10.9 | 9.2 | 8 | 133348 |
| D | 103 | 32 | 431 | 345 | 2.5 | 54.7 | – | – |
| E | 220 | 32 | 607 | 343 | 2.5 | 60 | – | – |
| F | 178 | 32 | 506 | 341 | 2.5 | 60 | – | – |
| G | 122 | 32 | 424 | 342 | 2.5 | 60 | – | – |
| H | 209 | 32 | 2062 | 1707 | 50.8 | 12.9 | 4 | 43792 |
| I | 176 | 32 | 1248 | 911 | 5.2 | 30.3 | 4 | 10792 |
| J | 161 | 32 | 492 | 355 | 2.5 | 60 | – | – |

Ready is navigation through the initial view selector, fonts, eager image decode and two frame callbacks. Background requests can finish later. Transfer is Resource Timing transferSize including browser-estimated response overhead 450 ms after ready. No film plays in this measurement. JS heap excludes GPU, image decode buffers and native allocations. For scale, a decoded 1920 × 1080 RGBA surface uses about 7.9 MiB. Multiple maps in the branding studio can coexist.

Warm requestAnimationFrame rate over at least 1.5 seconds includes changing the key light for B, C, H and I, advancing D to house lights or replaying J. Other rates measure callback availability only. No synthetic phone GPU, battery, thermal or Safari inference. For B the table uses the actual LED loop over at least 2.8 seconds. The raw callback rate can include the automatic still. Values below 12 fps trigger the still. Draw and triangle counts describe the opening scene at rest. Browser timings vary with CPU contention and shader compilation.
