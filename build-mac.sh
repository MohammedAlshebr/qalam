#!/bin/bash
# Builds Qalam.app (the native macOS app): compiles the TypeScript in ./src to ./app/js, then bundles the web app
# in ./app with the Swift shell in ./mac.
# Usage:  ./build-mac.sh             build Qalam.app here (run again after changing anything in src/, app/ or mac/)
#         ./build-mac.sh --install   …and install it in /Applications (replaces an older copy there)
set -euo pipefail
cd "$(dirname "$0")"
APP="Qalam.app"
BUILD=".build"
echo "› Compiling TypeScript (src/ → app/js/) …"
command -v tsc >/dev/null || { echo "The TypeScript compiler (tsc) is missing. Install it with:  npm install -g typescript"; exit 1; }
rm -rf app/js
tsc -p . || { echo "✗ TypeScript errors (above) — fix them and run again."; exit 1; }

echo "› Building $APP …"
rm -rf "$APP" "$BUILD"
mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources" "$BUILD"

swiftc -O -swift-version 5 -o "$APP/Contents/MacOS/Qalam" mac/main.swift \
  -framework Cocoa -framework WebKit -framework UniformTypeIdentifiers 2>&1 | grep -v "warning:" || true
[ -x "$APP/Contents/MacOS/Qalam" ] || { echo "Swift build failed"; exit 1; }

cp mac/Info.plist "$APP/Contents/Info.plist"
rsync -a --exclude '.DS_Store' app/ "$APP/Contents/Resources/app/"

swiftc -O -swift-version 5 -o "$BUILD/make-icon" mac/make_icon.swift -framework Cocoa 2>&1 | grep -v "warning:" || true
"$BUILD/make-icon" "$BUILD/AppIcon.iconset"
iconutil -c icns "$BUILD/AppIcon.iconset" -o "$APP/Contents/Resources/AppIcon.icns"

codesign --force --deep --sign - "$APP" >/dev/null 2>&1 || true
rm -rf "$BUILD"
touch "$APP"
echo "✓ Done: $(pwd)/$APP  — double-click it to start Qalam."

if [ "${1:-}" = "--install" ]; then
  DEST="/Applications/$APP"
  echo "› Installing to $DEST …"
  rm -rf "$DEST"
  ditto "$APP" "$DEST"
  codesign -v "$DEST" || { echo "✗ The installed copy failed its signature check."; exit 1; }
  # let Spotlight, Launchpad and "Open With" know about it
  /System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister -f "$DEST" >/dev/null 2>&1 || true
  echo "✓ Installed: $DEST"
  if pgrep -x Qalam >/dev/null; then echo "  Qalam is running: quit it (⌘Q) and open it again from Applications to use the new version."; fi
fi
