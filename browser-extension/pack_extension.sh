#!/usr/bin/env bash
set -euo pipefail

# Usage: run inside the browser-extension folder to create deepface-detector.zip
OUT=deepface-detector.zip
DIR=$(pwd)

if [ ! -f "manifest.json" ]; then
  echo "manifest.json not found in $(pwd). Run this script from the browser-extension folder." >&2
  exit 1
fi

echo "Creating $OUT (will overwrite if exists)..."
rm -f "$OUT"
zip -r "$OUT" . -x "*.DS_Store"
echo "Created $OUT in $DIR"
