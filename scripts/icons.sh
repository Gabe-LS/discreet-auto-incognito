#!/usr/bin/env bash
# Regenerate the extension icons in src/icons/ from assets/icon.png (512 × 512).
#
#   scripts/icons.sh
#
# The source artwork spans about 398 px, centred. Each size is cropped to a centred
# square (lossless), then scaled down in one step, so the drawing fills the icon:
#   toolbar sizes (16, 32): 97% · 48 px: 94% · 128 px: 90%
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SRC="$ROOT/assets/icon.png"
OUT="$ROOT/src/icons"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

[[ -f "$SRC" ]] || { echo "error: $SRC not found" >&2; exit 1; }
size="$(sips -g pixelWidth -g pixelHeight "$SRC" | awk '/pixel/ {print $2}' | paste -sd x -)"
[[ "$size" == "512x512" ]] || { echo "error: assets/icon.png must be 512x512 (is $size)" >&2; exit 1; }

mkdir -p "$OUT"
for pair in 16:408 32:408 48:420 128:440; do
  px="${pair%%:*}" crop="${pair##*:}"
  sips -c "$crop" "$crop" "$SRC" --out "$TMP/crop.png" >/dev/null
  sips -z "$px" "$px" "$TMP/crop.png" --out "$OUT/icon$px.png" >/dev/null
  echo "  icons/icon$px.png"
done
