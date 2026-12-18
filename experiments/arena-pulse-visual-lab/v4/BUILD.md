# Rebuilding the isolated review

Use the experimental branch and work from `experiments/arena-pulse-visual-lab`. The committed renders, projections and models are build inputs, so Blender is optional for repackaging. Use a clean working directory with an empty or absent ignored `dist/v4` directory. No PPW services or environment secrets are needed.

## Static package

```sh
npm ci
npm ci --prefix v4
node v4/build.mjs --zip
python v4/verify.py
```

The script bundles the read-only result component with V3's guarded source boundaries. Importing the V3 renderer through a build adapter substitutes the matched camera and hardcam near plane. It leaves the original file unchanged. If upstream component boundaries, camera signature or assets change, review the adapter before updating the archives. The three V3 hero captures in v4-evidence are intentional build inputs for WebGL-disabled comparisons.

The verifier needs Python 3, Pillow, Playwright and Chromium at /usr/bin/chromium. It extracts the delivered ZIP to a fresh temporary folder inside dist, checks CRCs, compares V3 entries with the old ZIP and serves only that folder on loopback. It records screenshots, configuration and performance. Run it from a trusted copy of the repository. The build and test paths use no database or live PPW server.

## Offline asset generation

Tested on Blender 4.3.2 for Linux, four CPU threads, Python 3.12 outside Blender, Node and FFmpeg. Install v4/requirements.txt in a local Python environment. The OIDN package supplies an external native denoiser. Use DejaVu Sans Bold at the Linux path in terraces.py. The scripts are built for this workstation layout. All commands below are offline after installing dependencies.

```sh
mkdir -p dist/render
(cd dist/render && blender -b -t 4 -P ../../v4/probe.py)
(cd dist/render && blender -b -t 4 -P ../../v4/probe.py -- eevee)
bash v4/render.sh
node v4/build.mjs
python -m http.server 3964 --bind 127.0.0.1 --directory dist/v4
```

In another terminal in the lab, generate the three flat reference frames through the same layered compositor with reduced motion. Repack and verify.

```sh
python v4/bake.py http://127.0.0.1:3964/
bash v4/formats.sh
node v4/build.mjs --zip
python v4/verify.py
```

The last command asserts that current V3 pictures still resemble the checked-in comparison frames. If switching renderer versions, inspect the V3 output before accepting different captures. No packaged file requires Python, Blender or FFmpeg on the player's device.

## Editing

- Open models/ring.blend and select Hardcam or Ringside. Models are batched by component, material and bevel. The scripting source owns the dimensions. Rebuild a single part with `blender -b -t 4 --python-exit-code 2 -P v4/scene.py -- 1600 16 ring`. Stage generation takes width, samples, stage, venue and spend, for example `1600 10 stage 1 2`. Roof generation takes width, samples, roof and venue. All paths are relative to the lab.
- models/s12.blend holds the hero premium set. models/roof1.blend is the independent overhead pass. models/instances.blend holds the linked audience trial with packed atlas and render border. Beauty frames assemble these passes and the painted bowl in the browser. A single F12 render of a module cannot reproduce the complete broadcast.
- In art, bVA-F is the background for venue V, angle A and attendance F. The frontV cards sit behind the projected barrier lip. sVP is the stage at production P. 0/1/2 mean hall/arena/stadium, hardcam/ringside/entrance, and lean/standard/premium respectively. shots.json contains 1600 × 900 screen quads, fixture positions and camera parameters. The GLB files use meshopt compression. Raw glTF exports are in dist/render during generation.
- For the original mask work, obtain the four source files listed in CREDITS.md in this argument order. Run `python v4/atlas.py Shield.jpg EightMan1920.jpg Moshpit1280.jpg WrestleMania32.jpg` with the two original Discart files at 4383 × 2331 and 4575 × 2573, the Kskhh image at 1920 × 813 and the arm reference at 1280 × 1280. Use Wikimedia's stated thumbnail sizes. These source files are unnecessary for normal regeneration. The committed WebP atlas is the source for the final seating backgrounds. The original study uses dist/atlas.png before WebP compression.
- For a new show, reuse the scene and supply a local, licensed emblem, event name, artwork and colours to paint.mjs. New venues need a seating profile, entry distance and width, roof arrangement, front-row mask and a check against all three cameras. Avoid cloning every combination of venue, brand and event.
