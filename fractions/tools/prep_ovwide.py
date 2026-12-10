"""The finale's picture: the overview (its plate from tools/prep_overview.py) with the vacuum unit (vac_unit.webp)
set to its right, so the whole chain is in one picture.

On the overview the first column now has four products (gas, naphtha, kerosene, gas oil) and its residue: the
side draw at y~670 and its tank are taken off, the residue's tank too, and the residue's pipe runs on to the right
into the vacuum unit's furnace. The vacuum unit is cut out of its own backdrop (alpha from the difference to a
fitted backdrop), scaled to the overview's measure (its inlet pipe then has the residue pipe's own diameter, ~16 px)
and set where its inlet meets that pipe; it stands a little in front (its pads lower than the overview's), with a
soft contact shadow and a faint reflection on the glossy floor.

In:  src/assets/ov_plate.png (2x), src/assets/overview.webp, src/assets/vac_unit.webp
Out: src/assets/ov_wide.png (2x), src/geo_ovw.js (where the unit sits, in overview px)
"""
import json
import sys
import numpy as np
from PIL import Image
import cv2

K = 2
P = np.asarray(Image.open('src/assets/ov_plate.png').convert('RGB')).astype(np.float32)
H2, W2 = P.shape[:2]; W, H = W2 // K, H2 // K
rng = np.random.default_rng(11)
def grain(h, w): return rng.normal(0, 1.4, (h, w, 1)).astype(np.float32)
def R(a): return int(round(a * K))   # overview px -> plate px

# ---- 1. the side draw at y~670: pipe, valve, flanges, its support; the wall behind it filled from above/below ----
x0, x1, y0, y1 = R(1155), R(1468), R(644), R(702)
top, bot = P[y0 - 4:y0].mean(0), P[y1:y1 + 4].mean(0)
t = np.linspace(0, 1, y1 - y0)[:, None, None]
P[y0:y1, x0:x1] = (top[None] * (1 - t) + bot[None] * t)[:, x0:x1] + grain(y1 - y0, x1 - x0)
# its root on the shell: the shell's edge copied from lower down (plain there)
sx0, sx1 = R(1144), R(1156)
P[R(650):R(690), sx0:sx1] = P[R(700):R(740), sx0:sx1]

# ---- 2. the two lower tanks (and their pads, railings, floor reflections): the backdrop, row by row, blended
#         from its value left of them to its value at the picture's right edge ----
X0, X1, Y0, Y1 = R(1446), W2, R(600), R(878)
L = np.median(P[Y0:Y1, R(1440):R(1446)], axis=1)            # left boundary column
Rr = np.median(P[Y0:Y1, R(1650):R(1668)], axis=1)           # right edge (plain backdrop)
# where pipes cross the left boundary, take it from the rows around them
def bridge(arr, ya, yb):
    a, b = R(ya) - Y0, R(yb) - Y0; tt = np.linspace(0, 1, b - a)[:, None]; arr[a:b] = arr[a - 1] * (1 - tt) + arr[b] * tt
for ya, yb in ((644, 702), (766, 800)): bridge(L, ya, yb)
u = np.clip((np.arange(X0, X1) - X0) / (R(1640) - X0), 0, 1)[None, :, None]
u = u * u * (3 - 2 * u)
P[Y0:Y1, X0:X1] = L[:, None] * (1 - u) + Rr[:, None] * u + grain(Y1 - Y0, X1 - X0)
# feather the fill's top edge into the gas oil tank's pad above it (keep the pad)
# (the pad ends at ~y 598; the fill starts at 600: nothing to do)

# ---- 3. the wide canvas: the overview's right edge carried on ----
WW = 2800                                                     # overview px
out = np.concatenate([P, np.repeat(P[:, -6:-2].mean(1, keepdims=True), R(WW) - W2, axis=1)], axis=1)
out[:, W2:] += grain(H2, R(WW) - W2)

# ---- 4. the residue's pipe on to the right: its own cross-section (taken from a plain stretch) carried on ----
prof = P[R(770):R(796), R(1290):R(1310)].mean(1)              # rows across the pipe at x 1290..1310
ys = np.arange(R(770), R(796)); vm = np.clip((np.minimum(ys - R(770), R(796) - 1 - ys)) / 3, 0, 1)[:, None]
PX0 = R(1448)
# the vacuum unit's placement (set in 5); the pipe runs to where the unit's own inlet pipe starts
S = .66; VX, VY = 1650.0, 782.0 - 770.0 * S
PX1 = R(VX + 142 * S)
for x in range(PX0, PX1):
    hm = min(1, (x - PX0) / 6)
    a = vm * hm
    out[ys, x] = out[ys, x] * (1 - a) + prof * a

# ---- 5. the vacuum unit: cut out of its backdrop, scaled, set in ----
V = np.asarray(Image.open('src/assets/vac_unit.webp').convert('RGB')).astype(np.float32)
vh, vw = V.shape[:2]
Lm = V.mean(2); sat = V.max(2) - V.min(2)
cand = cv2.erode(((Lm < 62) & (sat < 14)).astype(np.uint8), np.ones((9, 9), np.uint8)) > 0
cand[884:] = False                                           # the wall only
yy, xx = np.mgrid[0:vh, 0:vw].astype(np.float32)
def basis(x, y): x, y = x / 100, y / 100; return np.stack([np.ones_like(x), x, y, x * x, y * y, x * y, x ** 3, y ** 3, x * x * y, x * y * y], -1)
Xc = basis(xx[cand], yy[cand]); vbg = np.zeros_like(V)
for c in range(3):
    co, *_ = np.linalg.lstsq(Xc, V[..., c][cand], rcond=None); vbg[..., c] = basis(xx, yy) @ co
res = np.abs(V - vbg).mean(2)[cand]
dist = np.sqrt(((V - vbg) ** 2).sum(2))
alpha = np.clip((dist - 9) / 22, 0, 1)
# only near what is clearly equipment (the fitted backdrop is off by a little in the corners: no grey haze there)
near = cv2.dilate((dist > 30).astype(np.uint8), np.ones((15, 15), np.uint8)) > 0
alpha *= cv2.GaussianBlur(near.astype(np.float32), (0, 0), 2)
alpha[897:] = 0                                              # not its floor: it stands on the overview's
alpha[:150, :700] = 0                                        # the empty top-left corner (the backdrop's fit is off there)
# near the floor only what is clearly there (pads, feet): not its own horizon line and floor sheen
low = np.clip((dist[850:] - 28) / 20, 0, 1); alpha[850:] = np.minimum(alpha[850:], low)
alpha[:, :127] = 0; alpha[:, 127:136] *= np.clip((xx[:, 127:136] - 127) / 9, 0, 1)   # its inlet pipe (blurred at the picture's edge) fades in over the joint
# solid where clearly equipment (fills pinholes in dark steel), soft at the edges
solid = cv2.morphologyEx((alpha > .6).astype(np.uint8), cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8)) > 0
alpha = np.maximum(alpha, cv2.GaussianBlur(solid.astype(np.float32), (0, 0), .8) * (alpha > .05))
alpha[897:] = 0
col = np.where(alpha[..., None] > .04, (V - (1 - alpha[..., None]) * vbg) / np.maximum(alpha[..., None], .04), V)
col = np.clip(col, 0, 255)
sw, sh = int(round(vw * S * K)), int(round(vh * S * K))
rgba = Image.fromarray(np.dstack([col, alpha * 255]).astype(np.uint8), 'RGBA').resize((sw, sh), Image.LANCZOS)
ra = np.asarray(rgba).astype(np.float32); vc, va = ra[..., :3], ra[..., 3:] / 255
ox, oy = R(VX), R(VY)
# its contact shadow and a faint reflection on the floor
foot = va[:, :, 0].copy(); rows = np.where(foot.max(1) > .5)[0]; ybot = rows.max()
sh_m = np.zeros((H2, R(WW)), np.float32)
band = (foot[ybot - R(6):ybot + 1].max(0) > .5).astype(np.float32)
for k in range(R(10)):
    yv = oy + ybot + k - R(2)
    if 0 <= yv < H2: sh_m[yv, ox:ox + sw] = np.maximum(sh_m[yv, ox:ox + sw], band * (1 - k / R(10)))
sh_m = cv2.GaussianBlur(sh_m, (0, 0), R(4))
out *= (1 - .55 * sh_m[..., None])
refl_h = R(70)
src = cv2.GaussianBlur((vc * va)[ybot - refl_h:ybot][::-1], (0, 0), 1.5); sa = cv2.GaussianBlur(va[ybot - refl_h:ybot][::-1], (0, 0), 1.5)[..., None]
fade = np.linspace(.16, 0, refl_h)[:, None, None]
yr = oy + ybot + 1
hh = min(refl_h, H2 - yr)
reg = out[yr:yr + hh, ox:ox + sw]
reg[:] = reg * (1 - sa[:hh] * fade[:hh]) + src[:hh] * fade[:hh]   # a dim mirror
# the unit itself
reg = out[oy:oy + sh, ox:ox + sw]
reg[:] = reg * (1 - va) + vc * va

Image.fromarray(np.clip(out, 0, 255).astype(np.uint8)).save('src/assets/ov_wide.png')
geo = dict(W=WW, H=H, VX=VX, VY=VY, S=S)
open('src/geo_ovw.js', 'w').write('// measured by tools/prep_ovwide.py (overview px)\nconst OVW = ' + json.dumps(geo) + ';\n')
if len(sys.argv) > 1:
    d = sys.argv[1]
    Image.fromarray(np.clip(out, 0, 255).astype(np.uint8)).resize((WW // 2, H // 2)).save(d + '/ovw_small.png')
    Image.fromarray(np.clip(out[R(560):R(900), R(1100):R(1900)], 0, 255).astype(np.uint8)).save(d + '/ovw_joint.png')
print('ok', WW, H, 'unit at', VX, VY, 'scale', S, 'backdrop residual %.2f' % res.mean())
