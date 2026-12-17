# Arena Pulse Visual Experience Lab

A standalone browser playground for PPW. The eight demos run on fictional fixtures and approved artwork copied from this checkout.

## Run the lab

Download [the offline HTML](preview/arena-pulse-offline.html) and open it in a browser. On GitHub, use **Download raw file**. It contains the artwork, font, CSS and scripts. A restrictive file viewer may display source or block JavaScript. In that case, save the file and use a regular browser, or use an authorized static preview.

Use **Settings** to enable sound, reduce motion or set visual quality. The Arena Builder camera test records a short timed sample in the selected renderer. Run the same venue, camera, attendance and quality in both modes for a comparison. Keep the tab in the foreground.

## Build and verify

From this directory run `node build.mjs`. This copies the approved sources into `dist/media` and builds both `dist/index.html` and `dist/arena-pulse-offline.html`. Source assets are resolved relative to the repository. The build has zero package installs. Barlow Condensed 5.3.1 is bundled under the SIL Open Font License.

Run `node verify.mjs` from this directory with the repository's existing Playwright installation. Set `LAB_CHROMIUM` to a system Chromium executable if its bundled browser is unavailable. Set `LAB_WEBKIT=1` to include an installed Playwright WebKit. Set `LAB_CAPTURE=1` to write screenshots to `dist/evidence`.

## Prepare an iPhone preview

After owner approval, extract the [static package](preview/arena-pulse-static.zip) on an isolated HTTPS static host and point its document root at the extracted package. It contains an `index.html` and its adjacent `media/` directory. Allow compression for HTML and revalidation on the HTML and media paths. Use an access-controlled preview if these PPW assets should stay private. On iPhone, open the preview URL in Safari, enable sound inside the lab, and compare both Arena Builder renderers at the same settings. Keep the PPW production domain, deployment configuration and databases outside the preview.

[Assessment and measurements](ASSESSMENT.md) · [Screenshots](evidence/README.md)
