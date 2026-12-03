# Drilling mud circulation: the full loop

An 83-second clip built from seven still images that come alive. Flows are textured streams moving along each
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

Sound is synthesized (`audio.py`): pump knocks in time with the strokes, standpipe hiss, top drive whine, grinding bit,
shaker buzz with rattling cuttings, centrifuge whine, whooshes on the cuts. No narration.

Build: `./build.sh` (about 4 minutes). Test frames: `node snap.mjs <dir> 10 36 ...`.
