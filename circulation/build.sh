#!/usr/bin/env bash
# Builds out/mud-circulation.mp4 from the seven source images in src/assets.
# Requires: python3 + numpy + pillow, node + playwright (with Chromium), ffmpeg.
set -euo pipefail
cd "$(dirname "$0")"
export NODE_PATH="${NODE_PATH:-$(npm root -g)}"
python3 tools/prep.py
python3 tools/prep_rot.py
python3 tools/prep_pump.py
python3 tools/prep_shaker.py
python3 tools/prep_misc.py
python3 tools/prep_tex.py
python3 tools/prep_solids.py
node render.mjs --meta
python3 audio.py
node render.mjs --workers "${WORKERS:-4}" --name master.mp4
ffmpeg -loglevel error -y -i out/master.mp4 -c:v libx264 -preset slow -crf 24 -pix_fmt yuv420p -c:a copy -movflags +faststart out/mud-circulation.mp4
