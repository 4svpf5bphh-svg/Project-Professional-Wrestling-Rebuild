#!/usr/bin/env bash
# Run in a copy of the lab directory. This regenerates the scene and replaces its delivered media.
set -euo pipefail
cd "$(dirname "$0")/.."
command -v "${OIDN:-oidnDenoise}" >/dev/null
command -v ffmpeg >/dev/null
command -v blender >/dev/null
render() {
  local scene="$1"
  shift
  blender -b "$scene" -t "${THREADS:-4}" --python-exit-code 1 "$@"
}
mkdir -p masters
python studio/art.py
python studio/art.py --blank
blender -b --factory-startup -t "${THREADS:-4}" --python-exit-code 1 -P studio/arena.py
OUT=masters SHOTS="Main:1920:16 House:1920:16 Detail:1600:20 Hard:1600:14 Walkout:1600:14 Floor:1600:15 Grid:1600:14" render studio/Meridian.blend -P studio/render.py
render studio/Meridian.blend -P studio/map.py
OUT=clean SHOTS="Main:1920:12" render studio/Meridian.blend -P studio/blank.py -P studio/render.py
python studio/delivery.py masters/{Main,House,Detail,Hard,Walkout,Floor,Grid,labels}.exr clean/Main.exr
render studio/Meridian.blend -P studio/motion.py
python studio/film.py locks travel
bash studio/encode.sh
for scene in studio/Meridian.blend studio/Travelling.blend; do
  render "$scene" -P studio/check_blend.py
done
