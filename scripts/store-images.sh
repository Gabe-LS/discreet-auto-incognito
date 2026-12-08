#!/usr/bin/env bash
# Render the Chrome Web Store images into store/images/ from the pages in store/pages/.
#
#   scripts/store-images.sh
#
# Uses macOS's built-in WebKit through scripts/render.swift (needs the Xcode
# Command Line Tools for `swift`: xcode-select --install). No browser needed.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PAGES="$ROOT/store/pages"
OUT="$ROOT/store/images"

command -v swift >/dev/null || { echo "error: swift not found; install the Xcode Command Line Tools: xcode-select --install" >&2; exit 1; }
mkdir -p "$OUT"

echo "Rendering with WebKit"
swift "$ROOT/scripts/render.swift" "$ROOT" \
  "$PAGES/store-icon.html|$OUT/store-icon-128.png|128|128|transparent" \
  "$PAGES/screenshot-1-list.html|$OUT/screenshot-1-list.png|1280|800" \
  "$PAGES/screenshot-2-locked.html|$OUT/screenshot-2-locked.png|1280|800" \
  "$PAGES/screenshot-3-menu.html|$OUT/screenshot-3-menu.png|1280|800" \
  "$PAGES/promo-small.html|$OUT/promo-small-440x280.png|440|280"

# Verify every size.
for spec in store-icon-128.png:128x128 screenshot-1-list.png:1280x800 screenshot-2-locked.png:1280x800 \
            screenshot-3-menu.png:1280x800 promo-small-440x280.png:440x280; do
  file="${spec%%:*}" want="${spec##*:}"
  got="$(sips -g pixelWidth -g pixelHeight "$OUT/$file" | awk '/pixel/ {print $2}' | paste -sd x -)"
  [[ "$got" == "$want" ]] || { echo "error: $file is $got, expected $want" >&2; exit 1; }
done
echo "All images are the right size."
