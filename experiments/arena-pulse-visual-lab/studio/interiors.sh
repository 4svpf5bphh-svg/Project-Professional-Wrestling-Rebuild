#!/bin/bash
set -eu
for name in ${ROOMS:-Global Lockers Gorilla Press Interview Office National Local};do
 if test -s "preview/public/media/lab/$name.webp" && test "${REDO:-0}" = 0; then continue; fi
 SHOTS="$name:${WIDTH:-512}:${SPP:-3}" blender -b studio/Backstage.blend -S "$name" -t 3 --python-exit-code 1 -P studio/render.py
 INTERIOR=1 python studio/grade.py "frames/$name.exr"
 if test "${FINAL:-0}" = 1;then ffmpeg -loglevel error -y -i "frames/$name.jpg" -quality 93 "preview/public/media/lab/$name.webp";fi
done
