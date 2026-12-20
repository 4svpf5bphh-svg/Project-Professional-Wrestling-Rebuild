#!/bin/sh
set -eu
cd "$(dirname "$0")"
node_modules/.bin/esbuild src/view.js --bundle --format=esm --minify --outfile=preview/public/view.js
# Three embeds multi-line GLSL. Normalize trailing spaces in generated shader lines.
sed -i 's/[[:blank:]]*$//' preview/public/view.js
