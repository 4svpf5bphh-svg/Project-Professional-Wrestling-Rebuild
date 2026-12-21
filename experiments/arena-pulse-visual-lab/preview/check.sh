#!/bin/sh
set -eu
cd public
for f in war/map.js war/rules.js war/map.css war/markets.json war/board.webp war/mask.png index.html broadcast.js after-bell.js motion.js receipt.js released-presentation.js broadcast.css v3.css archive.html media/lab/intro-arena-pulse.mp4; do
  test -s "$f" || exit 1
done
