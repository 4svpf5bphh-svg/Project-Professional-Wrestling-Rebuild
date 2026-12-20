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
