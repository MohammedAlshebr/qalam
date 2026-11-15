#!/bin/bash
# Builds the web app for publishing: compiles the TypeScript in ./src to ./app/js, then copies ./app to ./dist/web with
# the JavaScript minified (no comments or spaces, short local names) and without the source maps, which would carry the
# full TypeScript source. ./app stays readable for development (tsc --watch, the browser, IntelliJ); dist/web is what
# gets published:
#   • Cloudflare Pages runs this script: build command `bash build-web.sh`, build output directory `dist/web`;
#   • ./build-mac.sh and ./build-windows.sh run it and put dist/web inside the apps.
# Minified code is hard to read, not secret: never put passwords or API keys in the web app.
#
# Usage:  ./build-web.sh
#         QALAM_MINIFY=0 ./build-web.sh   (also works for build-mac.sh and build-windows.sh) keeps the code readable,
#                                         with source maps, for debugging. Never publish that build.
set -euo pipefail
cd "$(dirname "$0")"

TS_VERSION=5.1.3        # the TypeScript compiler (an installed tsc of this version is used, otherwise npx fetches it)
ESBUILD_VERSION=0.28.2  # the minifier, fetched by npx
OUT=dist/web

command -v npx >/dev/null || { echo "Node.js (npx) is missing. Install it from https://nodejs.org"; exit 1; }

echo "› Compiling TypeScript (src/ → app/js/) …"
if command -v tsc >/dev/null && [ "$(tsc -v)" = "Version $TS_VERSION" ]; then
  TSC=(tsc)
else
  TSC=(npx --yes -p "typescript@$TS_VERSION" tsc)
fi
rm -rf app/js
"${TSC[@]}" -p . || { echo "✗ TypeScript errors (above) — fix them and run again."; exit 1; }

rm -rf "$OUT"
mkdir -p "$OUT"
cp -R app/. "$OUT/"
find "$OUT" -name '.DS_Store' -delete
if [ "${QALAM_MINIFY:-1}" = "0" ]; then
  echo "› Copied app/ to $OUT/ with readable code and source maps (QALAM_MINIFY=0: for debugging only, don't publish it)"
else
  echo "› Minifying the JavaScript ($OUT/js/) …"
  find "$OUT" -name '*.map' -delete
  npx --yes "esbuild@$ESBUILD_VERSION" "$OUT/js/**/*.js" --minify --target=es2022 --charset=utf8 \
    --outbase="$OUT/js" --outdir="$OUT/js" --allow-overwrite --log-level=warning
fi
echo "✓ Web app: $(pwd)/$OUT ($(du -sh "$OUT" | cut -f1 | tr -d ' '))"
