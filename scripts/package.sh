#!/usr/bin/env bash
# Build the Chrome Web Store upload: dist/discreet-auto-incognito-<version>.zip
#
#   scripts/package.sh
#
# - Packages src/ only (README, scripts and git files never ship).
# - Removes the manifest's "key": the Web Store assigns its own ID.
# - Fails if a referenced file is missing, the version is malformed,
#   or a private key (*.pem) is inside src/.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SRC="$ROOT/src"
DIST="$ROOT/dist"

for tool in python3 zip; do
  command -v "$tool" >/dev/null || { echo "error: $tool is required" >&2; exit 1; }
done

if find "$SRC" -name '*.pem' | grep -q .; then
  echo "error: a private key (*.pem) is inside src/. Move it out before packaging." >&2
  exit 1
fi

STAGE="$(mktemp -d)"
trap 'rm -rf "$STAGE"' EXIT
cp -R "$SRC/." "$STAGE/"
find "$STAGE" -name '.DS_Store' -delete

# Validate the manifest and strip the key. Prints the version.
VERSION="$(python3 - "$STAGE" <<'PY'
import json, os, re, sys
stage = sys.argv[1]
path = os.path.join(stage, 'manifest.json')
m = json.load(open(path))

errors = []
if not re.fullmatch(r'\d+(\.\d+){0,3}', m.get('version', '')):
    errors.append(f"version {m.get('version')!r} must be 1-4 dot-separated numbers")
if '128' not in m.get('icons', {}):
    errors.append('a 128 px icon is required by the Web Store')
refs = [m['background']['service_worker'], m['options_page'],
        *m.get('icons', {}).values(), *m.get('action', {}).get('default_icon', {}).values()]
errors += [f'missing file: {r}' for r in refs if not os.path.isfile(os.path.join(stage, r))]
if errors:
    sys.exit('error: ' + '\nerror: '.join(errors))

m.pop('key', None)
with open(path, 'w') as f:
    json.dump(m, f, indent=2)
    f.write('\n')
print(m['version'])
PY
)"

NAME="discreet-auto-incognito-$VERSION.zip"
mkdir -p "$DIST"
rm -f "$DIST/$NAME"
(cd "$STAGE" && zip -qrX "$DIST/$NAME" .)

echo "Built dist/$NAME ($(du -h "$DIST/$NAME" | cut -f1 | tr -d ' '))"
zipinfo -1 "$DIST/$NAME" | sed 's/^/  /'
