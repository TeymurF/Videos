#!/usr/bin/env bash
# Builds out/oil-fractions.mp4 from the source images in src/assets.
# Requires: python3 + numpy + pillow + opencv, node + playwright (with Chromium), ffmpeg.
set -euo pipefail
cd "$(dirname "$0")"
export NODE_PATH="${NODE_PATH:-$(npm root -g)}"
python3 tools/prep_pumpjack.py        # the pumpjack apart: beam, pitmen, cranks, rod, fence (2x)
python3 tools/prep_lab.py             # the lab: empty flask, receiver bottle, thermometer, the vapour's path
python3 tools/prep_furnace.py         # the furnace: burners and the oil's way through the tubes (geometry only)
python3 tools/prep_column.py          # the column: two extra nozzles off, pipes carried to the edge, padded plate
python3 tools/prep_overview.py        # the overview: its small pumpjack apart (beam, crank, fence), the gearbox drawn whole
python3 tools/prep_ovwide.py          # the overview with the vacuum unit set to its right: the whole chain in one picture
node render.mjs --meta
python3 audio.py
node render.mjs --workers "${WORKERS:-4}"
