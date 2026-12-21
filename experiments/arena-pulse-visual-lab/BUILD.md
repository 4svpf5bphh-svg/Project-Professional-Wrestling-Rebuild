# Broadcast & Motion V3 · current build

Serve the committed static directory from this lab folder. The app needs no credentials, environment variables, game server or database.

```sh
python -m http.server 4173 --bind 127.0.0.1 --directory preview/public
```

Open `/#show`, `/#motion` or `/#research`. Show Director contains Final Bell and the After the Bell handoff. Motion Desk's Home, Book, Roster, World and More lead into the embedded demonstrations. The research page links the past experiments and integration assessment.

Use Node 22+ and the pinned npm dependencies for QA. Set `CHROMIUM` if the local browser is outside `/usr/bin/chromium`. Playwright's WebKit runner requires an installed browser via `npx playwright install webkit`.

```sh
npm ci
node sync-presentation.mjs --check
node validate-card.mjs
node release-check.mjs
python verify-media.py
sha256sum --check --quiet evidence/assets.sha256
node v3-check.mjs
node v3-check.mjs webkit
```

The pinned release source for the generated browser module and pure receipt checks is `6530b8d6e9bb235aa12f4e8efc79cd4fb4fd6fec`. Fetch that Git object when absent. Use `node sync-presentation.mjs` to regenerate the release-derived helpers for the current pin. Browser evidence defaults to `.build/v3`. Set `PPW_V3_EVIDENCE` to use another local output directory. Use `bash manifest.sh` after intended assets or preview edits. V2 evidence and its fixture are recoverable at `b3126ba1`.

Only the existing project `ppw-arena-pulse-lab` (`prj_fU5PRxJ6ih3HQCZ101qKDvnJNBbV`) is in scope. Deploy by exact branch SHA using `experiments/arena-pulse-visual-lab/preview` as the root. Keep Git auto-deployment disabled and verify the existing alias serves the selected commit. The production PPW repository paths and deployment are outside the lab.

---

# Broadcast & Motion V2 · historical build

A fresh checkout of experiments/arena-pulse-visual-lab contains the entire ready-to-serve site and the archive. Start from this lab directory. The active entry point is preview/public/index.html. No environment variables, paid accounts or game server required.

```sh
sha256sum --check --quiet evidence/assets.sha256
python -m http.server 4173 --bind 127.0.0.1 --directory preview/public
```

Open http://127.0.0.1:4173/ and use #show, #motion, #title or #research. V2 is plain browser modules, with no bundling. Edit preview/public/broadcast.js, broadcast.css, receipt.js and index.html. The old selector lives at archive.html. Historical A–J hash links in earlier instructions belong on that archive. Keep the retained Blender files and packed imagery out of preview.

Use Node 22+ and npm ci for testing. Set CHROMIUM to a system Chromium with H.264 support if outside /usr/bin/chromium. Tested with Node 24.22.3, Python 3.12, Chromium 156 and FFmpeg 7.1.5. From a complete Git checkout, fetch the pinned release `git fetch origin 6530b8d6e9bb235aa12f4e8efc79cd4fb4fd6fec` and the V1 base `git fetch origin 185a6b95af73d47b39ed917655a955c9c61452b7` if missing. No branch switch needed.

```sh
npm ci
node validate-card.mjs
node release-check.mjs
python verify-media.py
node v2-check.mjs
# Only when performance or payload has changed
node v2-check.mjs perf
python v2-budget.py
```

The local runner starts and closes its own random loopback server. Use modes show, films, motion, title or safety to focus. UI checks rewrite evidence/v2 captures. The perf mode overwrites measurements.json. Keep before-thumbnails.json as the historical comparison. The receipt validator extracts pure release modules to ignored .build/contracts and writes a synthetic receipt only to evidence. No calls to the game.

Only if regenerating media, run `python v2-assets.py` for the six original films and selected artwork, then `bash desk-thumbnails.sh` to regenerate inbox derivatives. Reuse the existing roster, TV backdrops and released captures. The archived instructions below describe their sources. Recreate the full manifest with `bash manifest.sh` after intended asset or preview edits. Verify it again after staging. The current vercel.json mandates the V2 entry files. Deploy manually by exact SHA to the existing lab project only. Confirm alias, Git metadata and served index.html, broadcast.js, receipt.js and broadcast.css. Keep the old site as a recoverable Git checkpoint. Record the deployment in evidence/v2.

# Standalone lab

Run commands from experiments/arena-pulse-visual-lab. The committed preview/public directory is ready to serve as-is. No secrets or backend. Use Node 22+, npm ci, Chromium and FFmpeg for rebuilding. Set CHROMIUM if outside /usr/bin/chromium.

```sh
mkdir -p .build
npm ci
sh build.sh
python -m http.server 4173 --bind 127.0.0.1 --directory preview/public
# In a second terminal from the same folder, only if updating the belt
node capture.mjs C
ffmpeg -i .build/C.png -quality 94 -y preview/public/media/lab/fallbackC.webp
```

Open /#C to inspect. The models are editable JS in src, bundled into media/lab/view.js with the pinned Three.js dependency. Keep three-license.txt. The original /meridian.html runs separately. Follow studio/README.md for that build only. Do not serve the repository root.

Run `python sources.py` using Python 3.12 to copy the approved in-tree media and regenerate the stratified ID list with its licensing page. The three original intro films and portrait WebPs are identical Git blobs shared with apps/web/public. Use `node released.mjs` only to regenerate the production comparison from the read-only release commit (fetch 6530b8d6e9bb235aa12f4e8efc79cd4fb4fd6fec if missing). Playwright intercepts requests locally.

For A, studio/Encore.blend links //Meridian.blend. From the lab folder, follow studio/README.md for OIDN 2.3.3 and Blender 4.3.2. Python 3.12 packages for these new renders are in studio/lab-requirements.txt. Use `bash studio/encore.sh` for two previews. Use `SHOTS="Encore:2304:32 Salute:1920:24" bash studio/encore.sh` for finals. This regenerates the linked scene. To render an edited file, omit the first Blender command. Convert each graded JPG in frames with `ffmpeg -i frames/Encore.jpg -quality 94 preview/public/media/lab/Encore.webp` (likewise Salute). The EXRs stay local.

B uses the released b10-100.webp as stands.webp (same bytes, original credits alongside). The floor and mat light falloff are painted into generated textures, not GI. Source modules share geometry helpers. The full arena and belt run without runtime imports outside this directory. Test the reduced motion path with OS motion reduction enabled.

## Backstage and merchandise

The eight rooms share a packed scene library in studio/Backstage.blend. Select the scene by name. To rebuild all editable scenes from scratch, run `blender -b -t 3 --python-exit-code 1 -P studio/rooms.py`. The six packed monitors use Meridian mobile plates. Use the same Python/OIDN setup as Encore.

```sh
# Preview only. REDO bypasses the skip for already published rooms.
ROOMS="Lockers Global" REDO=1 bash studio/interiors.sh
# Deliver missing rooms. Set ROOMS to limit to specific shots.
WIDTH=1440 SPP=20 FINAL=1 bash studio/interiors.sh
```

Check frames/*.jpg before re-rendering individual finals with REDO=1. For the 3D goods, cup and arena covers run `node capture.mjs H I B` against the local server. Encode each capture with FFmpeg as above using quality 92 instead of 94, e.g. .build/H.png to preview/public/media/lab/fallbackH.webp. All 3D effects are generated locally from src and approved assets.

Use `bash covers.sh` after A and F–I deliveries to refresh small thumbnails. The selector and all non-3D demos are plain HTML, CSS and JS in preview/public. The scene log is in evidence/RENDERS.md. F and G need all eight finals to display all options. See the root status for progress.

### Technology probes

Use the lab folder, the same Blender, Node and npm ci. These are optional measurement jobs and do not feed the 3D runtime. Keep intermediate GLBs under .build. The EEVEE comparison PNG lives in preview/public/media/lab.

```sh
blender -b studio/Backstage.blend -S Global -t 2 --python-exit-code 1 -P studio/eevee.py
cp .build/eevee.png preview/public/media/lab/
blender -b studio/Backstage.blend -S Global -t 2 --python-exit-code 1 -P studio/export.py
node_modules/.bin/gltfpack -i .build/office.glb -o .build/office-packed.glb -cc
node geometry.mjs
```

Run `node check.mjs ui` (390 px touch and controls), `node check.mjs fallback` (320, 430 and 1366 px with WebGL suppressed), then `node check.mjs perf` on an idle machine. The third command writes evidence/browser-lab.json. The first two save review images under evidence/screens. The checks start their own server with the lab CSP and cache rules. A second argument after the mode selects cases, e.g. DE. 0 means the selector. No account, connection to a game instance or server state is required.

After a performance run use `node publish-samples.mjs` to refresh the in-page notes and evidence/MEASURED.md. Then run the UI checks with the new numbers. Samples describe Chromium emulation. Keep the existing measurements when only editing prose.

## Checkpoint acceptance

- Run `sha256sum --check --quiet evidence/assets.sha256` in the lab and `(cd studio && sha256sum --check assets.sha256)` for original sources. Regenerate the full delivery list with `bash manifest.sh` only after intentional changes in a clean tree. Each preview file, actual scene, master and studio source has a path and digest. The only linked scene is Encore, relative to Meridian.
- Serve preview/public only. The Vercel project is ppw-arena-pulse-lab, ID `prj_fU5PRxJ6ih3HQCZ101qKDvnJNBbV`. Its lab root is experiments/arena-pulse-visual-lab/preview. Do not use the game's project. Automatic deployment is off. Keep it off.
- Deploy only a verified experimental ref to this existing standalone project, targeting its normal ppw-arena-pulse-lab.vercel.app alias. Verify READY, associated commit metadata or uploaded file hashes, alias and served HTML plus sample data. A documentation-only follow-up requires no new deployment. Never put credentials or deployment bypass tokens in git.

`python verify-media.py` checks the original video manifest and content-addressed portrait names. Regenerate thumbnails with FFmpeg 7 and a libwebp-enabled build. CDN compression, CPU times and WebGL captures can differ across machines. Use the committed outputs on resume.

The bundled engine is preview/public/media/lab/view.js. build.sh stamps its import URL with the first 16 hex digits of the bundle SHA-256. Run it after edits to src. Hashing avoids a stale module with the one-day media policy. On an artwork revision, version the media path or invalidate that asset. Static preview packaging is separate from the game build.

## Territory War

Serve preview/public as above and open /#territory. With port 4173 running on loopback, run `node road-test.mjs` then `node territory-check.mjs`. The browser test writes evidence/territory and .build screenshots. Use the original V3 checks above as well. The static site needs no build beyond checking required files.

### Rebuild the art and comparison

Use Blender 4.3.2, Python with Shapely 2.2 (GEOS ≥3.12 for ordered cells) and Pillow, ImageMagick and npm ci. Run from this folder. The pilot uses a separate temporary server for its local-only files. Start that server only on loopback and stop it afterwards.

```sh
mkdir -p .build
python studio/coast.py
PILOT=1 blender -b -t 4 --python-exit-code 1 -P studio/territory.py
convert .build/plate.png -quality 88 .build/bake.webp
cp preview/public/war/markets.json pilot.html .build/
node_modules/.bin/esbuild src/pilot.js --bundle --format=esm --minify --outfile=.build/pilot.js
python -m http.server 4180 -b 127.0.0.1 -d .build &
pilot_server=$!
node compare.mjs
kill "$pilot_server"
blender -b -t 4 --python-exit-code 1 -P studio/territory.py
convert .build/plate.png -quality 89 preview/public/war/board.webp
cp .build/mask.png preview/public/war/
bash manifest.sh
```

The .blend is self-contained. Its brass, slate, enamel, trees, towers, water and mountains are original procedural work for this repository under the project's terms. All materials are embedded nodes with no loose textures. The camera looks straight down, 390 by 500 at three pixels per unit. coast.py rasterises the identical slab outlines in that projection, with sea zero and market suffixes 1–20 as greyscale indices. No edge antialiasing is applied to IDs. Changing the camera requires matching that projection. The pilot projects the baked Cycles plate onto glTF geometry. Three.js is MIT (preview/public/three-license.txt). Existing Anton and approved roster portraits retain their lab credits in preview/public/credits.txt and media/lab/portraits.html. No imported geography, flags or new company artwork.
