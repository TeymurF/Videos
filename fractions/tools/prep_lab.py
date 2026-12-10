"""The lab distillation picture (src/assets/lab.webp, 1672 x 941) made ready for animation.

  lab_plate2x  the picture with: the flask's crude taken out (an empty flask: the wall behind it seen through the
               glass, with the glass's own highlights); the receiver bottle taken away (it becomes a sprite, so
               bottles can fill and be swapped); the thermometer's visible red column taken out (it is drawn, so it
               can rise); the right side continued (mirrored) so a row of filled bottles fits beside the receiver
  lab_liquid   the crude as it is in the picture, for the flask's liquid (drawn below the falling level)
  lab_bottle   the receiver bottle's glass: its light over the dark wall (drawn added), with its reflection
Writes src/geo_lab.js (picture px).
"""
import json
import numpy as np
from PIL import Image, ImageFilter
import cv2

SRC = 'src/assets/lab.webp'
A = np.asarray(Image.open(SRC).convert('RGB')).astype(np.float32)
H, W = A.shape[:2]
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
EXT = 420                                              # px added on the right
TABLE = 868                                            # the table's edge (wall above)

FL_C, FL_R = (448.5, 533.5), 126.5                     # the flask's sphere
LEVEL0 = 487.0                                         # the crude's surface
TH_X, TH_Y0, TH_Y1 = 447.6, 22.0, 191.0                # thermometer: the column's line, the scale's top and bottom
BOT = dict(x0=1272, x1=1438, y0=545, y1=941, cx=1353.5, inner=(1285, 1422), floor=861, shoulder=662,
           neck=(1327, 1381), mouth=555)
TIP = (1352.5, 535.0)                                  # the condenser outlet's tip: drops form here
# the vapour's way: flask surface -> still head -> side arm -> adapter -> condenser's inner tube -> outlet -> tip
PATH = [(448.5, 480), (448.5, 410), (448.5, 330), (452, 302), (470, 298), (520, 300), (585, 309), (645, 322),
        (690, 331), (750, 344), (1220, 420), (1240, 428), (1300, 450), (1330, 466), (1347, 490), (1352, 515), TIP]
NIP = [(752, 238), (1172, 528)]                        # the condenser jacket's water nipples (upper out, lower in)
BURNER = (452.5, 678.0)                                # the burner tube's mouth
RING = (330, 612, 562, 650)                            # the ring clamp in front of the flask

grain = cv2.GaussianBlur(np.random.RandomState(4).randn(H, W).astype(np.float32), (0, 0), .6)

# ---- the empty flask ----
d = np.hypot(xx - FL_C[0], yy - FL_C[1])
inside = (d < FL_R - 1.5) & (yy > LEVEL0 - 12)
wl = A[:, 280:300].mean(1); wr = A[:, 600:620].mean(1)          # the wall each side, per row
f = np.clip((xx - 290) / (610 - 290), 0, 1)[..., None]
WALL = wl[:, None, :] * (1 - f) + wr[:, None, :] * f
L = A.mean(2)
liq = cv2.GaussianBlur(cv2.erode(L, np.ones((9, 9), np.uint8)), (0, 0), 6)      # the liquid's dark level
mx_, mn_ = A.max(2), A.min(2); sat = (mx_ - mn_) / np.maximum(mx_, 1)
# the glass's own light over it (whitish; the orange glow at the edges is light through the oil: not glass)
hl = (np.clip(L - liq - 6, 0, None) * np.clip(1 - sat * 1.6, 0, 1))[..., None] * np.array([1, 1, 1.03])
hl *= ~((yy < 497) & (d < FL_R - 12))[..., None]          # the oil's surface line goes with the oil
ring = np.zeros((H, W), bool); x0, y0, x1, y1 = RING
ring[y0:y1, x0:x1] = (L[y0:y1, x0:x1] > 70)
ring = cv2.dilate(ring.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0
emp = inside & ~ring
plate = A.copy()
# the empty glass above the oil is a little lighter than the bare wall: match it (rows just above the surface)
band = (d < FL_R - 20) & (yy > 455) & (yy < LEVEL0 - 6) & (np.abs(xx - FL_C[0]) < 60)
lift = np.percentile((A - WALL)[band], 20, axis=0)
fillc = WALL + lift[None, None, :] * np.clip(1 - (yy - LEVEL0) / 160, .55, 1)[..., None] + hl * .9
plate[emp] = fillc[emp] + grain[emp][:, None] * 1.2
soft = cv2.GaussianBlur(emp.astype(np.float32), (0, 0), 1.0) * np.clip((yy - (LEVEL0 - 12)) / 10, 0, 1)
soft = soft[..., None]
plate = plate * soft + A * (1 - soft)
# the liquid as it is: everything inside the sphere from the surface down (the ring stays in front: left out)
la = np.clip((FL_R - 1.5 - d), 0, 1) * (yy > LEVEL0 - 5) * ~ring
liquid = np.dstack([A, la * 255])

# ---- the thermometer's visible column (red) taken out ----
red = (A[..., 0] > A[..., 1] + 40) & (A[..., 0] > 90)
thm = np.zeros((H, W), np.uint8); thm[150:195, 440:456] = red[150:195, 440:456]
thm = cv2.dilate(thm, np.ones((3, 3), np.uint8))
plate = cv2.inpaint(np.clip(plate, 0, 255).astype(np.uint8), thm, 3, cv2.INPAINT_TELEA).astype(np.float32)

# ---- the receiver bottle out ----
bx0, bx1, by0 = BOT['x0'], BOT['x1'], BOT['y0']
clean = plate.copy()
for y in range(by0 - 4, TABLE + 2):        # the wall: each row from its two sides
    l, r = plate[y, bx0 - 6:bx0 - 2].mean(0), plate[y, bx1 + 2:bx1 + 6].mean(0)
    t = np.linspace(0, 1, bx1 - bx0)[:, None]
    clean[y, bx0:bx1] = l * (1 - t) + r * t + grain[y, bx0:bx1, None] * 1.5
# the table: its texture from beside the bottle, feathered in
sh = 175
tab = plate[TABLE - 4:H, bx0 + sh:bx1 + sh]
fe = np.minimum(np.arange(bx1 - bx0), np.arange(bx1 - bx0)[::-1])[None, :, None]
fe = np.clip(fe / 10, 0, 1)
tt = np.linspace(0, 1, bx1 - bx0)[None, :, None]
edge = plate[TABLE - 4:H, bx0 - 1:bx0] * (1 - tt) + plate[TABLE - 4:H, bx1:bx1 + 1] * tt
clean[TABLE - 4:H, bx0:bx1] = tab * fe + edge * (1 - fe)
# a soft seam between wall fill and table
bottle = np.clip(plate[by0:H, bx0:bx1] - clean[by0:H, bx0:bx1], 0, None)
bottle = np.where(bottle.max(2, keepdims=True) > 3, bottle, 0)
plate = clean

# ---- the right side continued: mirrored ----
jj = np.arange(EXT) % 460
src = np.where(jj < 230, W - 2 - jj, W - 232 + (jj - 230))   # back and forth over the clean strip right of the bottle
ext = np.concatenate([plate, plate[:, src]], 1)
# a soft blend across the mirror line so its seam does not show
for k in range(24):
    a = k / 24
    ext[:, W - 12 + k] = ext[:, W - 12 + k] * a + plate[:, W - 1] * (1 - a) if W - 12 + k < W else ext[:, W - 12 + k]


def up2(arr):
    imx = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8)).resize((arr.shape[1] * 2, arr.shape[0] * 2), Image.LANCZOS)
    return imx.filter(ImageFilter.UnsharpMask(1.2, 60, 2))


up2(ext).save('src/assets/lab_plate2x.png')
lx0, ly0, lx1, ly1 = int(FL_C[0] - FL_R - 2), int(LEVEL0 - 8), int(FL_C[0] + FL_R + 3), int(FL_C[1] + FL_R + 3)
lq = liquid[ly0:ly1, lx0:lx1]
Image.fromarray(np.clip(lq, 0, 255).astype(np.uint8), 'RGBA').resize(((lx1 - lx0) * 2, (ly1 - ly0) * 2), Image.LANCZOS).save('src/assets/lab_liquid.png')
Image.fromarray(np.clip(bottle * 1.0, 0, 255).astype(np.uint8)).resize(((bx1 - bx0) * 2, (H - by0) * 2), Image.LANCZOS).save('src/assets/lab_bottle.png')
G = dict(W=W, H=H, EXT=EXT, FL_C=FL_C, FL_R=FL_R, LEVEL0=LEVEL0, TH=[TH_X, TH_Y0, TH_Y1], BOT=BOT, TIP=TIP, PATH=PATH,
         NIP=NIP, BURNER=BURNER, LIQ=[lx0, ly0, lx1 - lx0, ly1 - ly0], BOTBOX=[bx0, by0, bx1 - bx0, H - by0], TABLE=TABLE)
open('src/geo_lab.js', 'w').write('// measured by tools/prep_lab.py (picture px)\nconst LAB = ' + json.dumps(G) + ';\n')
Image.fromarray(np.clip(ext, 0, 255).astype(np.uint8)).save('/tmp/claude-0/-home-user-Videos/a4381eb3-b15e-55f9-9bbc-dec279ce7c8f/scratchpad/fr/lab_plate.png')
print('ok', G['LIQ'], G['BOTBOX'])
