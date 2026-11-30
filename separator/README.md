# Three-phase separator: closed → see-through

A 28-second clip built from two still images (`src/assets/closed.webp`, the real-looking photo, and
`src/assets/open.webp`, the cutaway). Result: [`out/three-phase-separator.mp4`](out/three-phase-separator.mp4).

1. The photo of the separator on site, slow push-in.
2. Match dissolve to the same vessel, still closed: `tools/prep.py` paints a steel shell over the cutaway
   window, textured and lit from the vessel body in the photo (welds and stencil included).
3. The shell turns transparent in a light sweep.
4. Camera tour of the live interior, with a caption for each step of the working principle:
   inlet diverter (spray), gravity separation (gas bubbles rising, water droplets settling, waves on the
   interfaces), demister (mist carried in by the gas, drops draining off the pad), oil passing over the weir,
   flow in the outlet pipes.
5. Wide shot; the working-principle rows light up in turn.

Sound is synthesized location sound (`audio.py`): wind and compressor hum outside, inlet rush, bubbles,
drips and the weir trickle inside, following the camera. No narration.

Build: `./build.sh` (about 2 minutes). Test frames: `node snap.mjs <dir> 7.5 12 ...`.
