# Deepwater Horizon: how the Macondo blowout happened (84 s)

Built from six still pictures in `src/assets`: the rig on station over the well with the riser down to the seabed
(`calm.webp`), the bottom of the well in cutaway (`well.webp`), the blowout preventer in cutaway (`cut.webp`, the same
picture as the BOP film), the rig on fire (`fire.webp`), the oil slick from the air (`slick.webp`) and the capping
stack over the well (`cap.webp`). Result: [`out/deepwater-horizon.mp4`](out/deepwater-horizon.mp4).

A. 20 April 2010, Gulf of Mexico: the rig holds position over the Macondo well (waves, thrusters); the camera
   dives 1,522 m down to the seabed, the depth gauge running.
B. 5,596 m below sea level: the production casing with too few centralizers, the foamed cement with mud channels
   and voids; the negative pressure test (1,400 psi on the drill pipe, 0 on the kill line) is accepted; the heavy
   mud is displaced with seawater; at 20:52 oil and gas get past the cement and the float valves and rise up the
   well, unnoticed for almost 50 minutes (the clock runs).
C. 21:40, mud on the rig floor: the annular closes but leaks, the pipe rams close and seal, but gas is already in
   the riser; the pressure buckles the drill pipe off-centre inside the preventer.
D. 21:49: the gas cloud reaches the engines (general alarm), the explosion, the fire, the fireboats, the lifeboats:
   11 killed, 115 of 126 escape.
E. The blind shear rams fire, but the bent pipe is off-centre: the blades cannot cut all of it and the well stays open.
F. The rig sinks on 22 April; for 87 days oil flows into the Gulf (days and barrels counted: about 4 million).
G. July: the capping stack is lowered onto the well, an ROV flies in, the oil vents through the stack until its
   valves are wound shut on 15 July; on 19 September the relief well seals the well for good.
H. Every barrier failed: the cement, the pressure test, the watch on the well, the blowout preventer.

Moving parts are cut out of the pictures (`tools/prep_*.py`) and the background is painted in behind them. Rams move
with their operating rods, which slide through the bonnet glands; the annular packer is opened by squeezing each row
of it back toward the housing. Sea, mud, oil, smoke and fire are animated with flow shaders. English narration
(Kokoro-82M, voice am_michael; lines and start times in `src/lines.json`), captions in `out/captions.srt`; sound is
synthesized (`audio.py`) and ducked under the voice.

Build: `./build.sh`. Test frames: `node snap.mjs <dir> 12 36 50 ...`.
