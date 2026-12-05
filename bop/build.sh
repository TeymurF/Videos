#!/usr/bin/env bash
# Builds out/bop.mp4 from the three source images in src/assets (exterior, cutaway, geology).
# Requires: python3 + numpy + pillow, node + playwright (with Chromium), ffmpeg.
set -euo pipefail
cd "$(dirname "$0")"
export NODE_PATH="${NODE_PATH:-$(npm root -g)}"
python3 tools/prep.py
python3 ../circulation/tools/prep_tex.py   # caustic / turbulence textures
node render.mjs --meta
NODE_USE_ENV_PROXY=1 node narrate.mjs   # English narration (Kokoro, voice am_michael)
python3 audio.py
node render.mjs --workers "${WORKERS:-4}" --name master.mp4
ffmpeg -loglevel error -y -i out/master.mp4 -c:v libx264 -preset slow -crf 23 -pix_fmt yuv420p -c:a copy -movflags +faststart out/bop.mp4
