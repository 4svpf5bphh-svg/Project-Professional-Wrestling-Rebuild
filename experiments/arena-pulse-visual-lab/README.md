# Arena Pulse V6

[Broadcast review and integration plan](V6.md) · [Mobile and desktop gallery](v6-evidence/README.md) · [Standalone ZIP](preview/arena-pulse-v6.zip)

Extract and serve the root over HTTP. Start in **Ringside**, then try **House style**, **Book**, **Tapes** and the **Reaction guide**. V6 is a standalone candidate. V1–V5 remain available under the V5 archive. The release notes below record their original handovers.

# Arena Pulse V5

[Review notes and measurements](V5.md) · [Arena, game and results comparisons](v5-evidence/README.md) · [Static ZIP](preview/arena-pulse-v5.zip)

Serve the extracted root over HTTP. Try **Arena Studio**, **Event Planner** and **Watch Show**. The ZIP carries V1–V4 unchanged. V5 has not been deployed. The earlier release notes below describe their original handovers.

# Arena Pulse V4

[Review the Blender arena experiment](V4.md) · [Matched images](v4-evidence/README.md) · [Static ZIP](preview/arena-pulse-v4.zip) · [Rebuild and verify](v4/BUILD.md)

Extract the ZIP and serve the directory containing index.html over HTTP. The lab opens on The Meridian. Try **Compare crowds**, then the three entrance production levels. V1, V2 and V3 remain available in the archive. This candidate has not been deployed.

# Arena Pulse V3

[Review guide and measurements](V3.md) · [Comparison gallery](v3-evidence/README.md) · [Static ZIP](preview/arena-pulse-v3.zip) · [Portable V3 HTML](preview/arena-pulse-v3.html)

Open the extracted site at its root. Choose **Open PPW** to compare game screens or **Watch show** to start the seven-segment broadcast. The original labs remain below.

# Arena Pulse Visual Experience Lab V2

Download [the single-file V2 lab](preview/arena-pulse-v2.html) with GitHub’s **Download raw file** button. Save it and open it in a browser that runs local HTML. The [standalone static package](preview/arena-pulse-v2.zip) is the delivery for the isolated Vercel project.

## Compare the two versions

Start in **Broadcast Studio**. Pick the world championship, switch to Cinematic PPV, and tap **Compare with V1**. The switch keeps your match, styling selections and current replay beat. Replay pauses so you can compare the shot. **Return to V2** brings back the new composition. The unmodified [original offline build](preview/arena-pulse-offline.html) also remains available.

In **Watch Show**, play from the start or tap a segment. The grudge match, surprise appearance and championship finale are the most useful sequence to watch together. In **Arena Builder**, use the same camera, lighting, attendance and venue for both renderers. Run each test to completion with the tab in front. Change visual quality in **Settings**. Reduced motion suppresses timed camera movement.

[Comparison gallery](v2-evidence/README.md) · [Creative and technical assessment](V2.md) · [Original assessment](ASSESSMENT.md)

## Build and test

From this directory with the repository’s development tools installed, run `npm ci` for the lab-local Three.js dependency and `node build.mjs`. The build uses esbuild from the repository’s Vite toolchain. It creates the site at `dist/index.html`, adjacent media, plates, renderer and licences, and the optional portable file at `dist/arena-pulse-v2.html`. The Three.js module is loaded on demand. The standalone HTML embeds the module and all images.

Run `node verify.mjs` with Playwright Chromium installed. Set `LAB_CHROMIUM` to use an available system executable. Set `LAB_CAPTURE=1` for images in `dist/evidence`. `LAB_WEBKIT=1` adds a Playwright WebKit run when installed. The committed WebP camera plates allow normal builds without GPU access. To regenerate them after changing geometry, run `node bake.mjs` with a WebGL2-capable Chromium and the repository's Sharp dependency. Barlow Condensed uses the SIL Open Font License. Three.js uses MIT.

## Isolated preview handoff

After separate authorization, extract the V2 ZIP and use its root as static output in the existing isolated preview project. The archive contains only the site and licences. Serve JavaScript with a JavaScript MIME type. Revalidate the HTML, module and stable media paths on release. A short cache lifetime and ETags allow repeat visits to reuse unchanged assets. The lab needs no secrets, functions, database or authentication configuration. Check playback, full-screen availability, audio unlocking and thermal behavior on the target iPhone.
