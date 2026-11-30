# Three-phase separator: closed → see-through → filling

A 34-second clip built from two still images (`src/assets/closed.webp`, the real-looking photo, and
`src/assets/open.webp`, the cutaway). Result: [`out/three-phase-separator.mp4`](out/three-phase-separator.mp4).

1. The photo of the separator on site, slow push-in; match dissolve to the same vessel, still closed
   (`tools/prep.py` paints a steel shell over the cutaway window, textured from the photo).
2. The shell turns transparent: the vessel is **empty** (`tools/prep_fill.py` builds the empty interior and keeps
   the inlet diverter, weir and demister).
3. The wellstream bursts in: a gushing fan of liquid off the diverter, a falling sheet, a surge running along the
   bottom; the camera shakes and follows. The vessel fills with a churning, foaming mixture.
4. The level tops the weir and oil spills into the oil chamber.
5. Gravity separation: the water clears from the bottom up, the oil clears from the top down, gas bubbles break
   out, water droplets settle; the settled layers are the original image's own oil and water texture.
6. Steady operation: mist carried to the demister, drops draining back, flow in the outlet pipes; then the wide
   shot with the phase labels and the working-principle rows lighting up.

Sound is synthesized location sound (`audio.py`): wind and hum outside; valve thump, inflow roar, splashes,
a resonance rising as the vessel fills, bubbling, the weir spill and demister drips inside. No narration.

Build: `./build.sh` (about 3 minutes). Test frames: `node snap.mjs <dir> 9.4 13 17.6 ...`.
