#!/usr/bin/env bash
# Builds out/progressing-cavity-pump.mp4 from the source images in src/assets.
# Requires: python3 + numpy + pillow, node + playwright (with Chromium), ffmpeg.
set -euo pipefail
cd "$(dirname "$0")"
export NODE_PATH="${NODE_PATH:-$(npm root -g)}"
python3 tools/prep.py                 # the cutaway: 2x image, the rotor's surface tile, head/shaft profiles, masks, geometry
python3 tools/prep_scenes.py          # the drive, the well and the pump apart: 2x images, the rotor and intake cut out, rod mask, geometry
node render.mjs --meta
python3 audio.py
node render.mjs --workers "${WORKERS:-4}"
