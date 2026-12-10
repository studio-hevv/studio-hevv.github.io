#!/bin/sh
# Render the social images in brand/social/ from the brand files.
#
#   python3 -m http.server 4173 &          # from the repository root
#   CHROME=/path/to/chrome tools/build_social.sh
#
# CHROME is any Chrome or Chromium binary that can run headless. Run this again
# after changing the logo, the palette, the hero sentence or the list of apps
# (tools/social/og.html is the picture's source; update its wording to match).
set -eu
cd "$(dirname "$0")/.."
CHROME="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
BASE="${BASE:-http://127.0.0.1:4173}"
OUT=brand/social
mkdir -p "$OUT"

shot() {  # shot <url> <file> <width> <height>
  "$CHROME" --headless --disable-gpu --hide-scrollbars --force-device-scale-factor=1 \
    --virtual-time-budget=4000 --window-size="$3,$4" --screenshot="$OUT/$2" "$1" >/dev/null 2>&1
  echo "wrote $OUT/$2"
}

shot "$BASE/tools/social/og.html" og-1200x630.png 1200 630
shot "$BASE/tools/social/tile.html?size=1080" profile-1080.png 1080 1080
shot "$BASE/tools/social/tile.html?size=180" apple-touch-icon.png 180 180
