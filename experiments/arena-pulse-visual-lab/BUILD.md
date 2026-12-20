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

Open /#C to inspect. The models are editable JS in src, bundled into view.js with the pinned Three.js dependency. Keep three-license.txt. The original /meridian.html runs separately. Follow studio/README.md for that build only. Do not serve the repository root.

Run `python sources.py` using Python 3.12 to copy the approved in-tree media and regenerate the stratified ID list with its licensing page. The three original intro films and portrait WebPs are identical Git blobs shared with apps/web/public. Use `node released.mjs` only to regenerate the production comparison from the read-only release commit (fetch 6530b8d6e9bb235aa12f4e8efc79cd4fb4fd6fec if missing). Playwright intercepts requests locally.

For A, studio/Encore.blend links //Meridian.blend. From the lab folder, follow studio/README.md for OIDN 2.3.3 and Blender 4.3.2. Python 3.12 packages for these new renders are in studio/lab-requirements.txt. Use `bash studio/encore.sh` for two previews. Use `SHOTS="Encore:2304:32 Salute:1920:24" bash studio/encore.sh` for finals. This regenerates the linked scene. To render an edited file, omit the first Blender command. Convert each graded JPG in frames with `ffmpeg -i frames/Encore.jpg -quality 94 preview/public/media/lab/Encore.webp` (likewise Salute). The EXRs stay local.

B uses the released b10-100.webp as stands.webp (same bytes, original credits alongside). The floor and mat light falloff are painted into generated textures, not GI. Source modules share geometry helpers. The full arena and belt run without runtime imports outside this directory. Test the reduced motion path with OS motion reduction enabled.
