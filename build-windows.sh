#!/bin/bash
# Builds the signed Windows installer for Qalam (Qalam-Setup-<version>-x64.exe and -arm64.exe in windows/dist/).
# Compiles the TypeScript in ./src to ./app/js, then packages the web app in ./app with the Electron shell in ./windows
# as an NSIS installer, signing the app and the installer with a code-signing certificate.
#
# Certificate:
#   • Your own (from a certificate authority, so Windows trusts it):
#       WIN_CSC_LINK=/path/to/cert.pfx WIN_CSC_KEY_PASSWORD=… ./build-windows.sh
#   • Otherwise a self-signed certificate is made once in windows/certs/ and reused. Windows shows "Unknown publisher"
#     for it unless windows/certs/Qalam-CodeSigning.cer is installed on the PC (see README).
#
# Usage:  ./build-windows.sh            build for x64 and arm64
#         ./build-windows.sh --x64      build for x64 only
set -euo pipefail
cd "$(dirname "$0")"

echo "› Compiling TypeScript (src/ → app/js/) …"
command -v tsc >/dev/null || { echo "The TypeScript compiler (tsc) is missing. Install it with:  npm install -g typescript"; exit 1; }
command -v npm >/dev/null || { echo "Node.js (npm) is missing. Install it from https://nodejs.org"; exit 1; }
rm -rf app/js
tsc -p . || { echo "✗ TypeScript errors (above) — fix them and run again."; exit 1; }

# ---- code-signing certificate ----
CERTS="windows/certs"
if [ -z "${WIN_CSC_LINK:-}" ]; then
  PFX="$CERTS/Qalam-CodeSigning.pfx"
  if [ ! -f "$PFX" ]; then
    echo "› Making a self-signed code-signing certificate ($CERTS/) …"
    command -v openssl >/dev/null || { echo "openssl is missing (brew install openssl)"; exit 1; }
    mkdir -p "$CERTS"
    openssl rand -hex 24 > "$CERTS/password.txt"
    cat > "$CERTS/openssl.cnf" <<'EOF'
[req]
distinguished_name = dn
prompt = no
x509_extensions = ext
[dn]
CN = Qalam
O = Qalam
[ext]
basicConstraints = critical, CA:FALSE
keyUsage = critical, digitalSignature
extendedKeyUsage = critical, codeSigning
subjectKeyIdentifier = hash
EOF
    openssl req -x509 -newkey rsa:3072 -sha256 -days 1825 -nodes -config "$CERTS/openssl.cnf" \
      -keyout "$CERTS/key.pem" -out "$CERTS/cert.pem" 2>/dev/null
    openssl pkcs12 -export -legacy -inkey "$CERTS/key.pem" -in "$CERTS/cert.pem" -name "Qalam Code Signing" \
      -passout "file:$CERTS/password.txt" -out "$PFX" 2>/dev/null \
    || openssl pkcs12 -export -inkey "$CERTS/key.pem" -in "$CERTS/cert.pem" -name "Qalam Code Signing" \
      -passout "file:$CERTS/password.txt" -out "$PFX"
    openssl x509 -in "$CERTS/cert.pem" -outform DER -out "$CERTS/Qalam-CodeSigning.cer"
    rm -f "$CERTS/key.pem" "$CERTS/openssl.cnf"
  fi
  export WIN_CSC_LINK="$(pwd)/$PFX"
  export WIN_CSC_KEY_PASSWORD="$(cat "$CERTS/password.txt")"
  echo "› Signing with the self-signed certificate $PFX"
else
  echo "› Signing with $WIN_CSC_LINK"
fi
unset CSC_LINK CSC_KEY_PASSWORD   # never let a Mac signing identity leak into the Windows build

# ---- icon (the Mac app's icon, drawn by mac/make_icon.swift) ----
mkdir -p windows/build
if [ ! -f windows/build/icon.png ] || [ mac/make_icon.swift -nt windows/build/icon.png ]; then
  echo "› Drawing the icon …"
  TMP="$(mktemp -d)"
  swiftc -O -swift-version 5 -o "$TMP/make-icon" mac/make_icon.swift -framework Cocoa 2>&1 | grep -v "warning:" || true
  "$TMP/make-icon" "$TMP/AppIcon.iconset"
  cp "$TMP/AppIcon.iconset/icon_512x512@2x.png" windows/build/icon.png
  rm -rf "$TMP"
fi

# ---- package ----
echo "› Building the installer …"
cd windows
[ -d node_modules/electron-builder ] || npm install --no-audit --no-fund
ARCHS=(--x64 --arm64)
[ "${1:-}" = "--x64" ] && ARCHS=(--x64)
rm -rf dist
npx electron-builder --win nsis "${ARCHS[@]}" --publish never

echo "✓ Done:"
ls -1 "$(pwd)"/dist/*.exe
