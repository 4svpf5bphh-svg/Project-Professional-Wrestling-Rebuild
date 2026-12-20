#!/bin/sh
set -eu
cd "$(dirname "$0")"
node_modules/.bin/esbuild src/view.js --bundle --format=esm --minify --outfile=preview/public/view.js
