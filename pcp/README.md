# Progressing cavity pump: closed → cutaway → pumping

A 36-second clip with no words, built from two still images (`src/assets/closed.webp`, the pump closed, and
`src/assets/open.webp`, the same pump with a window cut into the stator). Result:
[`out/progressing-cavity-pump.mp4`](out/progressing-cavity-pump.mp4).

1. The pump lies closed; slow push-in. The cut opens along it, left to right: the rotor in the dry stator.
2. Well oil seeps into the intake's slots. The rotor starts and comes up to speed.
3. The oil enters the lowest cavity and is carried up, cavity by cavity; the camera follows it up the pump.
4. At the top of the stator each cavity opens into the head's chamber, which fills (slower: it is wider), then
   the coupling and the tubing beside the rod.
5. Close-up of the cavities moving, then the rotor head with its cross pin, then the whole pump again.

The window is not taken from the picture: `src/main.js` draws it per pixel from the geometry of a 1:2 lobe
(Moineau) pump. The stator's bore is a slot (a stadium) that turns half a turn per rotor pitch; the rotor's axis
orbits the stator's at the eccentricity E while the rotor turns the other way about its own axis, so its section
always touches both sides of the slot and runs from end to end of it. The near half of the stator is cut away:
the rubber's cut face, the far wall of the bore, the rotor in front of or behind the cut, and the oil in the two
cavities each side of the rotor, each filled up to its own sealing line, are all worked out from that. The
rotor's surface is a tile from the picture's own rotor (a turning helix looks like the same helix moving along
its axis). Above the stator the oil level rises by volume: the cavities deliver 4·E·D per unit of travel into the
wider chamber, coupling and tubing. Gas bubbles ride with their cavity on a helix.

Sound is synthesized (`audio.py`): a quiet room, a metallic sweep as the cut opens, the drive's hum rising with
the speed, the rotor's rub on the rubber twice per turn, gurgling oil, a soft gulp each time a cavity opens at the
top of the stator (twice per turn), flow in the tubing, whooshes on camera moves.

Build: `./build.sh` (about 5 minutes). Test frames: `node snap.mjs <dir> 10.4 17.5 23 ...`.
