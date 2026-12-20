#!/bin/bash
set -eu
blender -b -t 4 --python-exit-code 1 -P studio/sparks.py
SHOTS="${SHOTS:-Encore:704:4 Salute:704:4}" blender -b studio/Encore.blend -t 4 --python-exit-code 1 -P studio/render.py
for i in ${SHOTS:-Encore Salute}; do python studio/grade.py frames/${i%%:*}.exr; done
