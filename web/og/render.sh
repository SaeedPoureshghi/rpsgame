#!/usr/bin/env bash
# Renders the share images with Microsoft Edge. Run from anywhere: bash web/og/render.sh
set -e
cd "$(dirname "$0")"
EDGE="${EDGE:-/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe}"
HERE="$(pwd -W 2>/dev/null || pwd)"
shot() { # width height output
  "$EDGE" --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=1 \
    --allow-file-access-from-files --user-data-dir="$(mktemp -d)" --virtual-time-budget=3000 \
    --window-size="$1,$2" --screenshot="$HERE/$3" "file:///$HERE/card.html" >/dev/null 2>&1
}
shot 1200 630 ../public/og.png
shot 1080 1080 ../../promo/square.png
