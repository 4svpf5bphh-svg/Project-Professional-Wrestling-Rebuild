#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/preview/public/media/lab"
for source in boardroom tournaments world; do
  width=250
  if [[ $source == boardroom ]]; then width=720; fi
  ffmpeg -v error -y -i "$source.webp" -vf "scale=$width:-2:flags=lanczos" -frames:v 1 -c:v libwebp -quality 86 "desk-$source.webp"
done
