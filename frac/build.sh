#!/usr/bin/env bash
# Builds out/hydraulic-fracturing.mp4 from the twelve source pictures in src/assets.
# Requires: python3 + numpy + pillow, node + playwright (with Chromium) + kokoro-js, ffmpeg.
set -euo pipefail
cd "$(dirname "$0")"
export NODE_PATH="${NODE_PATH:-$(npm root -g)}"
python3 ../circulation/tools/prep_tex.py   # caustic / turbulence textures
for p in shale pad blender pump well casing toolstring plug block proppant stages pad_after after_tm; do python3 tools/prep_$p.py; done   # cut-outs, painted backgrounds, src/geo.js
node render.mjs --meta
NODE_USE_ENV_PROXY=1 node narrate.mjs   # English narration (Kokoro, voice am_michael), lines in src/lines.json
python3 audio.py
node render.mjs --workers "${WORKERS:-4}" --name master.mp4
ffmpeg -loglevel error -y -i out/master.mp4 -c:v libx264 -preset slow -crf 23 -pix_fmt yuv420p -c:a copy -movflags +faststart out/hydraulic-fracturing.mp4
