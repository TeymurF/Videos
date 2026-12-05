# Subsea BOP: shutting in a gas kick (60 s)

Built from four still images: the drillship over the well with the riser down to the seabed (`ship.webp`), and in one continuous world: the subsea stack on the seabed (`ext.webp`), its cutaway in
the same view (`cut.webp`) and the well below the seabed (`geo.webp`). Result: [`out/bop.mp4`](out/bop.mp4).

0. The drillship on station (waves, thrusters holding position, fish, aviation lights); the camera plunges and
   follows the riser down 1,500 m to the BOP, and the view dissolves into the stack.
1. The stack on the seabed (the ROV hovers beside it); the steel sweeps away to the cutaway. Parts are labelled: flex joint, annular
   preventers, control pods, blind shear / casing shear / pipe / variable-bore rams, choke & kill valves,
   accumulators, wellhead connector.
2. Down the well: the pipe turns, mud returns up the annulus, the bit drills into a gas sand.
3. Kick: gas flows from the pores into the well and rises up the annulus, growing as it rises; the pit volume climbs.
4. Pumps off, rotation stopped, tool joint kept clear of the rams.
5. Close command: the control pods fire, the accumulators discharge (N2 expands, fluid level drops).
6. The upper annular squeezes shut around the pipe; the upper pipe rams drive in, seal and lock; gas is held below.
7. The fail-safe valves open (stem and gate lift, spring compresses); the choke valve opens and gas is bled off up the choke line; heavy mud goes in through the kill line.
8. Last resort: the blind shear rams cut the pipe and seal the bore.
9. Status: well secured.

Moving parts are cut out of the cutaway (`tools/prep.py`) and the background is painted in behind them; the annular
packer is animated by drawing each half pulled back (open) or squeezed in (closed); the bit turns from a sprite sheet.
Sound is synthesized (`audio.py`). No narration.

Build: `./build.sh` (about 3 minutes). Test frames: `node snap.mjs <dir> 21 36 ...`.
