"""The furnace picture (src/assets/furnace.webp): measured for the animation (writes src/geo_furn.js).

The flames are animated in place (their part of the picture redrawn with a moving warp that is still at its edges),
so the picture itself is used as it is. Here: the burners, and the oil's way through the tubes.
"""
import json
import numpy as np
from PIL import Image

SRC = 'src/assets/furnace.webp'
BURN = [637, 715, 793, 869, 947, 1021]      # flame centres (x)
BASE, TIP = 759, 664                         # flame base (top of the burner tip) and the tallest tip
W, H = Image.open(SRC).size

# 3) the oil's way: in at the left, through the convection bank (rows, back and forth), down at the right into the
#    radiant coil (six runs joined by U-bends), out at the lower right to the column
def arc(c, r, a0, a1, n=10):
    return [[round(c[0] + r * np.cos(a0 + (a1 - a0) * k / n), 1), round(c[1] + r * np.sin(a0 + (a1 - a0) * k / n), 1)] for k in range(n + 1)]
RUNS = [453, 494, 537, 580, 622, 664]
XL, XR = 618, 1038
path = [[1050, 400], [1050, 425]] + arc((1030, 433), 20, 0, np.pi / 2, 6)[1:] + [[XL, 453]]
for k in range(5):
    y0, y1 = RUNS[k], RUNS[k + 1]; r = (y1 - y0) / 2
    if k % 2 == 0:   # going left: U-bend on the left, then right
        path += arc((XL, y0 + r), r, -np.pi / 2, -3 * np.pi / 2, 12)[1:] + [[XR, y1]]
    else:
        path += arc((XR, y0 + r), r, -np.pi / 2, np.pi / 2, 12)[1:] + [[XL, y1]]
path[-1] = [1034, 664]
path += [[1050, 667], [1062, 678], [1070, 692], [1080, 704], [1100, 707], [1671, 707]]
CONV = [322, 338, 354, 370, 387, 403]       # the convection bank's tubes
INLET = [[275, 470], [275, 400], [278, 381], [288, 367], [302, 358], [320, 355], [575, 355]]
geo = dict(W=W, H=H, BURN=BURN, BASE=BASE, TIP=TIP, PATH=path, CONV=CONV, CONV_X=[600, 1045], INLET=INLET)
open('src/geo_furn.js', 'w').write('// measured by tools/prep_furnace.py (picture px)\nconst FURN = ' + json.dumps(geo) + ';\n')
print('ok', W, H, len(path))
