#!/usr/bin/env bash
set -eu
python v4/front.py
for key in ring s{0..2}{0..2}; do
 v4/node_modules/.bin/gltf-transform meshopt "dist/render/$key.glb" "v4/art/$key.glb"
done
cp dist/render/{ring,s12,roof1}.blend v4/models/
python - <<'PY'
from pathlib import Path
import json
Path('v4/shots.json').write_text(json.dumps({p.stem:json.loads(p.read_text()) for p in sorted(Path('dist/render').glob('*.json'))},indent=1)+'\n')
PY
