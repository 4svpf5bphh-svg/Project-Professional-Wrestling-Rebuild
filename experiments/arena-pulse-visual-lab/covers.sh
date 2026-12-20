#!/bin/bash
# Small delivery sizes. Only regenerate after updating the corresponding art.
set -eu
cd preview/public/media/lab
for pair in A:Encore B:fallbackB F:Gorilla G:Global H:fallbackH I:fallbackI; do
  name=${pair#*:}
  if test -s "$name.webp" && test "$name.webp" -nt "thumb${pair%:*}.webp"; then
    ffmpeg -loglevel error -y -i "$name.webp" -vf scale=512:-2 -quality 85 "thumb${pair%:*}.webp"
  fi
done
