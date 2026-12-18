#!/usr/bin/env bash
# Authoring only. Invoke from experiments/arena-pulse-visual-lab.
set -eu
mkdir -p dist/render
function render_pass {
 local name=$1
 shift
 blender -b -t 4 --python-exit-code 2 -P v4/scene.py -- 1600 "$@" >"dist/render/$name.log" 2>&1
}
render_pass ring 16 ring
python v4/finish.py hardcam ringside
for venue in 1 0 2; do
 render_pass roof$venue 6 roof "$venue"
 python v4/finish.py roof$venue
 for production in 2 1 0; do
  render_pass s$venue$production 10 stage "$venue" "$production"
  python v4/finish.py s$venue$production
 done
done
python v4/terraces.py 1 0 2
bash v4/prepare.sh
# Use the checked-in texture when the optional high resolution source is absent.
if [ ! -f dist/atlas.png ]; then
 python -c "from PIL import Image; Image.open('v4/art/terrace.webp').save('dist/atlas.png')"
fi
blender -b v4/models/ring.blend -t 4 --python-exit-code 2 -P v4/instances.py >dist/render/linked.log 2>&1
