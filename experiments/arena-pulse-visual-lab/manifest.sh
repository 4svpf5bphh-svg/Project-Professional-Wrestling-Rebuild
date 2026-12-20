#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
# These are current delivered assets. evidence/sizes.json covers historical Meridian only.
find preview/public studio renders -type f ! -name '*.blend1' ! -path '*/__pycache__/*' ! -path 'studio/blank/*' -print0 | LC_ALL=C sort -z | xargs -0 sha256sum > evidence/assets.sha256
