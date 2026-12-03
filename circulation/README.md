# Drilling mud circulation: the full loop

An 84-second clip built from seven still images that come alive. Flows are textured streams moving along each
pipe and channel; the bit, stabilizers and motor turn for real (`tools/prep_rot.py` re-maps each part around its axis
into a 36-frame sprite), the bull gear and crank turn, the shaker basket vibrates. Result: [`out/mud-circulation.mp4`](out/mud-circulation.mp4).

| # | Scene | Image | What moves |
|---|---|---|---|
| – | Title | overview | |
| 1 | Mud pump | pump | piston stroke, bull gear and crank pin, valves lifting in turn, suction and discharge streams moving only on their strokes; inset: three pistons 120° apart give near-steady flow |
| 2 | Standpipe | standpipe | mud rushing up the pipe and through the gooseneck; standpipe pressure gauge pulsing with the pump |
| 3 | Top drive & drill string | string | the string turning, mud down the axis, cuttings up the annulus, MWD pressure pulses, motor rotor turning |
| 4 | Bit & annulus | bit | mud down inside the string, nozzle jets, cuttings lifted off the bottom and carried up the annulus (slower than the jets) |
| 5 | Shale shaker | shaker | inlet pour, feed-box overflow, liquid dropping through the screen into the pan, cuttings hopping to the bin, counter-rotating motors, vibration |
| 6 | Solids control & tanks | solids | flow between stages, cone underflow, centrifuge bowl spinning, agitators stirring, cuttings to disposal |
| 7 | The whole loop | overview | a glowing pulse travels pump → standpipe → string → bit → annulus → flowline → shaker → desander → desilter → centrifuge → tanks → pump |

How things move (checked against equipment references):
- **Mud pump:** a slider-crank on one shaft. The bull gear sits on the crankshaft and turns with it (motion-blurred,
  with its lightening windows and teeth); the rod's big end orbits the shaft, the small end rides the crosshead pin,
  and the crosshead, pony rod and piston slide in a straight line (`tools/prep_pump.py` cuts these parts out and
  paints the background behind them). The second visible rod belongs to another throw, 120° out of phase.
- **Shale shaker:** two counter-rotating vibrators give a straight-line throw at about 45° to the screen; the pool at
  the feed end drains through the screen, the cuttings walk off the end as a bed. All painted mud is removed
  (`tools/prep_shaker.py`) and replaced by moving layers: inlet pour, feed-box overflow, pool, cuttings bed (from the
  image's own cuttings photo), liquid raining into the pan, the pan running to the outlet, cuttings falling into the bin.
- **Standpipe, drill string, bit:** painted flows and arrows inside the pipes and the annulus are replaced by moving
  fluid and travelling arrows; the bottom-hole assembly and the callouts are kept on top (`tools/prep_misc.py`).

Liquids that must look real are rendered per pixel in image space (a small software shader in `src/main.js`):
- **pump cylinder:** between the piston and the valves the whole mud column moves with the piston (plug flow);
  at the valves it turns and rises (in through the suction valve, out through the discharge valve); flow-aligned
  streaks and slow eddies show the motion; the valve discs lift and mud squeezes past their edges;
- **mud tanks:** the painted surface itself turns about each agitator shaft as a vortex (the middle faster than the
  rim), using two time-shifted copies cross-faded so the distortion never builds up; the shafts turn.
Cuttings use non-repeating textures synthesized from the images' own cuttings (`synth_texture` in `tools/layers.py`)
and photographic rock-chip sprites for the falling stream; the pile in the bin creeps where the stream lands.

Sound is synthesized (`audio.py`): pump knocks in time with the strokes, standpipe hiss, top drive whine, grinding bit,
shaker buzz with rattling cuttings, centrifuge whine, whooshes on the cuts. No narration.

Build: `./build.sh` (about 4 minutes). Test frames: `node snap.mjs <dir> 10 36 ...`.
