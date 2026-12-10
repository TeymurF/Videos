# Crude oil fractions: from the well to the products

A 90-second clip with short on-screen captions (English) and no voice. Crude oil is heated, and it separates
into fractions by boiling point. The clip shows this first in a lab flask, then in a refinery's furnace and
distillation column. It is built from nine still images in `src/assets`:

| Image | Shows |
| --- | --- |
| `pumpjack.webp` | the pumpjack |
| `flask.webp` | the flask of crude |
| `lab.webp` | the lab distillation set |
| `refinery.webp` | the refinery |
| `furnace.webp` | the furnace |
| `column.webp` | the column |
| `tray.webp` | a tray close up |
| `products.webp` | the six products |
| `overview.webp` | the whole chain in one picture |

Result: [`out/oil-fractions.mp4`](out/oil-fractions.mp4).

1. **The well (0–8 s).** The pumpjack works. It is solved as a four-bar linkage every frame, and the polished
   rod hangs plumb from the horsehead's arc. The camera follows the pipeline towards the refinery.
2. **What crude is (7–15 s).** A flask of crude oil. The camera dives into it, among 3D ball-and-stick
   alkanes with real bond lengths and angles, from propane to C35. Caption: the bigger the molecule, the higher
   it boils.
3. **The lab (15–41 s).** The flask is heated by a Bunsen burner, and a thermometer reads the vapour
   temperature. The fractions come off one after another, each in its own colour:
   - gas (below 40 °C), which does not condense;
   - gasoline (40–180 °C);
   - kerosene (180–270 °C);
   - diesel (270–350 °C).

   Each fraction rises as vapour, condenses along the condenser and drips into a receiver. Full receivers are
   moved aside. The residue stays in the flask, which grows darker.
4. **The refinery (41–45 s).** The same process runs non-stop. The fractions are sorted by height, not by time.
5. **The furnace (45–51 s).** The crude runs through the convection bank and the radiant coil above the
   burners. It goes in dark red and comes out yellow-hot at about 370 °C, part liquid and part vapour. The flames
   move, through a warp of their part of the picture that is still at its edges.
6. **The column (51–57 s).** The feed enters near the bottom. Vapour rises from tray to tray, and liquid runs
   down the downcomers. The residue collects at the bottom. A readout shows the temperature falling with height.
7. **A tray (57–62 s).** On each tray, clear liquid stands at the weir's height. The vapour leaves the bubble
   caps' slots and boils up through the liquid as froth. The heavier parts condense, and the lighter ones rise on.
   Liquid spills over the weir into the downcomer, and the downcomer from the tray above feeds the inlet.
8. **The draw-offs (62–71 s).** Each fraction leaves at its own height: gas from the top, gasoline, kerosene,
   diesel, heavy gas oil, and residue from the bottom. A bar shows the column running from ~370 °C at the
   bottom to ~100 °C at the top.
9. **The products (71–79 s).** Each fraction with its main use:
   - gas: bottled LPG, for cooking and heating;
   - gasoline: fuel for cars;
   - kerosene: jet fuel;
   - diesel: trucks, trains and ships;
   - heavy gas oil: cracked into more gasoline and diesel;
   - residue: asphalt for roads, fuel oil and lubricants.
10. **The whole chain (79–90 s).** Well, tank, furnace, column and tanks are shown in one picture, and
    everything moves. `tools/prep_overview.py` takes the picture's small pumpjack apart so it can work too. Its
    wrist pin is on the crank arm, and the arm's counterweights pass behind the railing. Each pipe is coloured by
    what it carries, and the tanks are labelled with their boiling ranges.

## Build

```
./build.sh
```

The build needs python3 with numpy, pillow and opencv, node with Playwright and Chromium, and ffmpeg. The
`tools/prep_*.py` scripts turn the pictures into plates, sprites and measured geometry (`src/geo_*.js`).
`audio.py` makes the sound from the picture's timings, and `render.mjs` renders the frames and muxes the
result. To see any moment, open `src/index.html?t=<seconds>`.
