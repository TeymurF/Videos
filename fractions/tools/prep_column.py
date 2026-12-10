"""The column picture (src/assets/column.webp) made ready: two of its five side nozzles are taken off (at y~1013
and y~1209), so the side draws are exactly the fractions we name (naphtha, kerosene, gas oil; gas leaves at the
top, the residue at the bottom and goes on to the vacuum column). The wall and the shell's edge there are copied from ~1 nozzle-gap higher up.
The pipes that fade out in mid-air in the picture are carried on to its edge.
Out: src/assets/col_plate.png
"""
import sys
import numpy as np, cv2
from PIL import Image

im = np.asarray(Image.open('src/assets/column.webp').convert('RGB')).astype(np.float32)
H, W = im.shape[:2]
m = np.zeros((H, W), np.float32)
m[1170:1246, 561:745] = 1
m[974:1052, 561:745] = 1                # and the one at y~1013 (no heavy gas oil draw any more)
m = cv2.GaussianBlur(m, (0, 0), 2.5)
m[:, :558] = 0
src = np.roll(im, 96, axis=0)          # rows from 96 px higher
out = im * (1 - m[..., None]) + src * m[..., None]

# the pipes in the picture fade out in mid-air (a blur): carry each one on to the picture's edge with its own
# cross-section (taken just before the fade), so with the edge stretched they lead off the frame
def extend(yc, half, xs, x0, x1):
    prof = out[yc - half - 3:yc + half + 4, xs].copy()                   # rows of the cross-section
    rows = np.arange(yc - half - 3, yc + half + 4)
    vm = np.clip((half + 1.5 - np.abs(rows - yc)) / 2, 0, 1)            # soft top and bottom edges
    for x in range(min(x0, x1), max(x0, x1) + 1):
        hm = np.clip(abs(x - x0) / 8, 0, 1)                             # blend in over 8 px
        a = (vm * hm)[:, None]
        out[rows, x] = out[rows, x] * (1 - a) + prof * a
for yc in (422, 617, 812):
    extend(yc, 9, 690, 696, W - 1)
extend(1368, 19, 172, 168, 0)
# widened at full resolution (the wall is plain; the pipes go on), so a wide view never shows a stretched edge
PADL, PADR = 1300, 1300
wide = np.pad(out, ((0, 0), (PADL, PADR), (0, 0)), mode='edge')
Image.fromarray(np.clip(wide, 0, 255).astype(np.uint8)).save('src/assets/col_plate.png')
if len(sys.argv) > 1:
    Image.fromarray(np.clip(out, 0, 255).astype(np.uint8)).crop((520, 1060, 780, 1300)).resize((520, 480)).save(sys.argv[1] + '/col_noz_after.png')
print('ok', W, H, 'padded', PADL, PADR)
