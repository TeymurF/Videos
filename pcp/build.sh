#!/usr/bin/env bash
# Builds out/progressing-cavity-pump.mp4 from the two source images in src/assets.
# Requires: python3 + numpy + pillow, node + playwright (with Chromium), ffmpeg.
set -euo pipefail
cd "$(dirname "$0")"
export NODE_PATH="${NODE_PATH:-$(npm root -g)}"
python3 tools/prep.py                 # 2x images, the rotor's surface tile, head/shaft profiles, masks, geometry
node render.mjs --meta
python3 audio.py
node render.mjs --workers "${WORKERS:-4}"
