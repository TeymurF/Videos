# Progressing cavity pump: where it sits, how it is built, how it works

A 60-second clip with short on-screen captions (English) and no voice, built from four still images in
`src/assets`:

- `drive.webp`: the drive head on the wellhead;
- `well.webp`: a cutaway of the well;
- `exploded.webp`: the pump taken apart;
- `open.webp`: the pump with a window cut into the stator.

Result: [`out/progressing-cavity-pump.mp4`](out/progressing-cavity-pump.mp4).

1. **The drive (0–7 s).** The motor starts, and the gearbox turns the polished rod. Captions name the drive, the
   rods and the wellhead.
2. **Down the well (7–19 s).** The camera drops through the wellhead into the ground. It shows the casing, the
   tubing and the rod string turning inside it, then the oil layer. Oil runs in through the perforations, and the
   pump is seen working through a window.
3. **The pump apart (19–30 s).** Shown taken apart: intake, stator (rubber lining) and rotor (steel screw). The
   rotor slides in and screws into the stator, turning one turn per pitch of travel. Then the intake joins.
4. **Inside the pump (30–46 s).** The rotor turns in the cutaway, and each cavity is coloured so you can follow
   it up the pump. A cross-section inset shows the rotor rolling round the stator's slot: its axis orbits one
   way while the rotor turns the other. Oil leaves into the tubing.
5. **Up to the surface (46–60 s).** The camera returns to the well. The oil rises up the tubing to the wellhead
   and goes off along the flowline. The film ends on the whole well with its parts named.

The scenes are joined by camera moves that map one picture onto the next. For example, the pump in the well
becomes the pump lying on the bench, turned a quarter turn (`MAP` in `src/scenes.js`). Pictures carry their
edges outwards so a turned camera never shows where a picture ends.

The pump's interior is not taken from a picture: `src/main.js` draws it per pixel from the geometry of a 1:2
lobe (Moineau) pump.

- The stator's bore is a slot that turns half a turn per rotor pitch.
- The rotor's axis orbits the stator's axis at the eccentricity E, while the rotor turns the other way about its
  own axis.
- Cavities are bounded by the seal lines, which move up the pump as the rotor turns.

A perfect helix that turns looks exactly like the same helix sliding along its axis, so the rotor carries two
red lines along it, fixed to it and opposite each other. They stay at their height and go round, out of sight
and back, so its turning can be seen, in the well's window, in the cutaway, while it is screwed in, and in the
cross-section inset.

One rotation angle drives the drive's arrows, the rods, the pump's window in the well, the cutaway, the inset
and the sound, so they all turn together.

Sound is synthesized (`audio.py`, timings from `out/meta.json`):

- the drive's hum, gearbox and belt, rising with the speed and fading with depth;
- the ground and the rods' rumble;
- oil trickling in;
- the rotor screwing into the rubber, and the intake's clunk;
- the rotor's rub twice per turn, gurgles, and a gulp each time a cavity opens at the top of the stator;
- the rising ring of the filling tubing and the flowline's flow;
- whooshes on the cuts.

Build: `./build.sh` (about 5 minutes). Test frames: `node snap.mjs <dir> 3 15 27 36 ...`.
