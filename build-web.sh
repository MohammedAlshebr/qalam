#!/bin/bash
# Builds the web app for publishing: compiles the TypeScript in ./src to ./app/js, then copies ./app to ./dist/web with
# the JavaScript minified (no comments or spaces, short local names) and without the source maps, which would carry the
# full TypeScript source, and with versioned file addresses in index.html (so browsers load a new version at once).
# ./app stays readable for development (tsc --watch, the browser, IntelliJ); dist/web is what gets published:
#   • Cloudflare Pages runs this script: build command `bash build-web.sh`, build output directory `dist/web`;
#   • ./build-mac.sh and ./build-windows.sh run it and put dist/web inside the apps.
# Minified code is hard to read, not secret: never put passwords or API keys in the web app. (The Claude assistant uses
# each person's own API key, which they type in and which stays on their device: none is built in.)
#
# The Claude assistant needs Anthropic's TypeScript SDK (package.json): this script installs it into node_modules/ when
# it's missing (npm ci), tsc reads its types, and esbuild bundles it for the browser into app/vendor/anthropic-sdk.js
# (with its licences in app/vendor/anthropic-sdk.LICENSE.txt), which the app loads the first time the assistant is used.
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

# Anthropic's SDK, for the Claude assistant: installed from package-lock.json when node_modules/ lacks this version
SDK_VERSION=$(node -p 'require("./package.json").dependencies["@anthropic-ai/sdk"]')
if [ "$(node -p 'try { require("./node_modules/@anthropic-ai/sdk/package.json").version } catch (e) { "" }')" != "$SDK_VERSION" ]; then
  echo "› Installing Anthropic's SDK $SDK_VERSION (npm ci) …"
  npm ci --ignore-scripts --no-audit --no-fund --loglevel=error
fi

echo "› Compiling TypeScript (src/ → app/js/) …"
if command -v tsc >/dev/null && [ "$(tsc -v)" = "Version $TS_VERSION" ]; then
  TSC=(tsc)
else
  TSC=(npx --yes -p "typescript@$TS_VERSION" tsc)
fi
rm -rf app/js
"${TSC[@]}" -p . || { echo "✗ TypeScript errors (above) — fix them and run again."; exit 1; }

# The SDK as one browser script that sets window.AnthropicSDK (io/claude.ts loads it on first use), and its licences
echo "› Bundling Anthropic's SDK $SDK_VERSION for the browser (app/vendor/anthropic-sdk.js) …"
mkdir -p app/vendor
SDK_MINIFY=(--minify)
[ "${QALAM_MINIFY:-1}" = "0" ] && SDK_MINIFY=()
echo "export * from '@anthropic-ai/sdk';" | npx --yes "esbuild@$ESBUILD_VERSION" --bundle --format=iife --global-name=AnthropicSDK \
  --platform=browser --target=es2022 ${SDK_MINIFY[@]+"${SDK_MINIFY[@]}"} --charset=utf8 --legal-comments=eof --sourcefile=anthropic-sdk.js \
  --banner:js="/*! Anthropic TypeScript SDK $SDK_VERSION and the packages it uses, bundled for Qalam. Licences: anthropic-sdk.LICENSE.txt */" \
  --metafile=app/vendor/.meta.json --outfile=app/vendor/anthropic-sdk.js --log-level=warning
node -e '
  const fs = require("fs"), path = require("path");
  const meta = JSON.parse(fs.readFileSync("app/vendor/.meta.json", "utf8")), inputs = Object.values(meta.outputs)[0].inputs, pkgs = new Set();
  for (const f in inputs) { const m = /node_modules\/((?:@[^/]+\/)?[^/]+)\//.exec(f); if (m && inputs[f].bytesInOutput) pkgs.add(m[1]); }
  const parts = [...pkgs].sort().map((name) => {
    const dir = path.join("node_modules", name), pj = JSON.parse(fs.readFileSync(path.join(dir, "package.json"), "utf8"));
    const lic = fs.readdirSync(dir).filter((f) => /^(licen[cs]e|notice)/i.test(f)).map((f) => fs.readFileSync(path.join(dir, f), "utf8").trim());
    return `${name} ${pj.version} — ${pj.license}\n${pj.homepage || ""}\n\n${lic.join("\n\n") || "(no licence file in the package; its package.json says " + pj.license + ")"}`;
  });
  fs.writeFileSync("app/vendor/anthropic-sdk.LICENSE.txt", "Third-party code in anthropic-sdk.js\n\n" + parts.join("\n\n" + "=".repeat(80) + "\n\n") + "\n");
  fs.unlinkSync("app/vendor/.meta.json");
'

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

# Versioned addresses: every file index.html loads (js/, css/, img/), and the SDK bundle, gets ?v=<start of its SHA-1>.
# The site lets browsers keep those files for 4 hours (Cloudflare's Browser Cache TTL) but checks index.html on every
# visit, so a published change reaches people at their next reload, and files that didn't change stay cached. The Mac
# and Windows apps ignore the ?v= part (their qalam:// handlers read only the path).
echo "› Versioning the file addresses in $OUT/index.html …"
node -e '
  const fs = require("fs"), path = require("path"), crypto = require("crypto");
  const dir = process.argv[1], page = path.join(dir, "index.html");
  const hash = (file) => crypto.createHash("sha1").update(fs.readFileSync(file)).digest("hex").slice(0, 10);
  // the SDK bundle is loaded by script (io/claude.ts), not by index.html: version its address in the JavaScript first
  const sdk = "vendor/anthropic-sdk.js", sdkV = sdk + "?v=" + hash(path.join(dir, sdk));
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
  walk(path.join(dir, "js")).filter((f) => f.endsWith(".js")).forEach((f) => {
    const js = fs.readFileSync(f, "utf8");
    if (js.includes(sdk)) fs.writeFileSync(f, js.split(sdk).join(sdkV));
  });
  const html = fs.readFileSync(page, "utf8").replace(/((?:src|href)=")((?:js|css|img)\/[^"?#]+)"/g, (m, attr, file) =>
    attr + file + "?v=" + hash(path.join(dir, file)) + "\"");
  fs.writeFileSync(page, html);
' "$OUT"
echo "✓ Web app: $(pwd)/$OUT ($(du -sh "$OUT" | cut -f1 | tr -d ' '))"
