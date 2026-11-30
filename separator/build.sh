#!/usr/bin/env bash
# Builds out/three-phase-separator.mp4 from the two source images in src/assets.
# Requires: python3 + numpy + pillow, node + playwright (with Chromium), ffmpeg.
set -euo pipefail
cd "$(dirname "$0")"
export NODE_PATH="${NODE_PATH:-$(npm root -g)}"
python3 tools/prep.py                 # 2x images + the closed steel shell over the cutaway
python3 tools/prep_fill.py            # clean liquid texture + the empty-vessel image
node render.mjs --meta
python3 audio.py
node render.mjs --workers "${WORKERS:-4}"
