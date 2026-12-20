#!/bin/sh
set -eu
cd "$(dirname "$0")"
node_modules/.bin/esbuild src/view.js --bundle --format=esm --minify --outfile=preview/public/media/lab/view.js
# Three embeds multi-line GLSL. Normalize trailing spaces in generated shader lines.
sed -i 's/[[:blank:]]*$//' preview/public/media/lab/view.js
version=$(sha256sum preview/public/media/lab/view.js | cut -c1-16)
sed -i -E "s/view\.js\?v=[a-z0-9]+/view.js?v=$version/g" preview/public/lab.js
