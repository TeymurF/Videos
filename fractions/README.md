# Crude oil fractions: from the well to the products

A 109-second clip with short on-screen captions (English) and no voice. Crude oil is heated, and it separates
into fractions by boiling point. The clip shows this first in a lab flask, then in a refinery: a furnace and an
atmospheric distillation column, then a second furnace and a vacuum column for the heavy oils. It ends with all
seven fractions: gas, naphtha, kerosene, gas oil, lubricating oil, fuel oil and residue. It is built from the
still images in `src/assets`:

| Image | Shows |
| --- | --- |
| `pumpjack.webp` | the pumpjack |
| `flask.webp` | the flask of crude |
| `lab.webp` | the lab distillation set |
| `refinery.webp` | the refinery |
| `furnace.webp` | the furnace |
| `column.webp` | the atmospheric column |
| `tray.webp` | a tray close up |
| `vac_unit.webp` | the vacuum unit: furnace, column, steam ejectors |
| `vac_column.webp` | the vacuum column cut open |
| `products7.webp` | the seven products |
| `overview.webp` | the whole chain in one picture |

Result: [`out/oil-fractions.mp4`](out/oil-fractions.mp4).

1. **The well (0–8 s).** The pumpjack works. It is solved as a four-bar linkage every frame, and the polished
   rod hangs plumb from the horsehead's arc. The camera follows the pipeline towards the refinery.
2. **What crude is (7–15 s).** A flask of crude oil. The camera dives into it, among 3D ball-and-stick
   alkanes with real bond lengths and angles, from propane to C56. Each is coloured by its fraction (C1–C4 gas
   up to C50+ residue). Caption: the bigger the molecule, the higher it boils.
3. **The lab (15–41 s).** The flask is heated by a Bunsen burner, and a thermometer reads the vapour
   temperature. The fractions come off one after another, each in its own colour:
   - gas (below 30 °C), which does not condense;
   - naphtha (30–180 °C);
   - kerosene (180–260 °C);
   - gas oil (260–350 °C).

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
8. **The draw-offs (62–71 s).** Each fraction leaves at its own height: gas from the top, then naphtha,
   kerosene and gas oil from the side. The atmospheric residue (C20+, above 350 °C) leaves at the bottom. It
   still holds the heavy oils. `tools/prep_column.py` removes the picture's extra nozzles, so there are exactly
   as many draws as fractions.
9. **The vacuum unit (71–77 s).** The heavy oils would crack before they boil at normal pressure. So the
   residue goes through a second furnace (~400 °C) into a column held under vacuum by steam ejectors. The flames
   flicker, the transfer line glows and the ejectors vent steam.
10. **The vacuum column (77–86 s).** At low pressure, oil boils at a lower temperature. The feed flashes in at
    ~400 °C. Vapour rises through beds of packing, and the liquid sprayed onto each bed runs down through it. The
    heavier parts condense, collect on chimney trays and are drawn off at the side: lubricating oil and fuel
    oil. The vacuum residue leaves at the bottom. Boiling ranges are given at normal pressure.
11. **The products (86–95 s).** Each fraction with its main use:
    - gas: bottled LPG, for cooking and heating;
    - naphtha: gasoline for cars, and chemicals;
    - kerosene: jet fuel;
    - gas oil: diesel fuel for trucks and trains;
    - lubricating oil: motor oils and lubricants;
    - fuel oil: fuel for ships and power stations, and paraffin wax;
    - residue: bitumen, for asphalt roads and roofs.
12. **The whole chain (95–109 s).** Well, tank, furnace, column, tanks and the vacuum unit are shown in one
    picture, and everything moves. `tools/prep_overview.py` takes the picture's small pumpjack apart so it can
    work too. `tools/prep_ovwide.py` widens the picture, removes the column's extra draw and sets the vacuum unit
    beside it on the residue line. Each pipe is coloured by what it carries, and each product is labelled with
    its boiling range.

## Build

```
./build.sh
```

The build needs python3 with numpy, pillow and opencv, node with Playwright and Chromium, and ffmpeg. The
`tools/prep_*.py` scripts turn the pictures into plates, sprites and measured geometry (`src/geo_*.js`).
`audio.py` makes the sound from the picture's timings, and `render.mjs` renders the frames and muxes the
result. To see any moment, open `src/index.html?t=<seconds>`.
