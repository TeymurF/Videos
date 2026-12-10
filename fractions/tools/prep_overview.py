"""The overview picture (src/assets/overview.webp, 1672 x 941) made ready for the finale: its small pumpjack works.

The picture's pumpjack is taken apart:
  beam    the walking beam with the horsehead (sprite, 2x): turns about the saddle bearing S
  crank   the counterweights on the crank arm (sprite, 2x): turn about the gearbox's output shaft O
  fence   the yellow railing in front of the crank's sweep (sprite, 2x)
The pitman, the hub, the bridle, the carrier bar and the polished rod are drawn by the page. The picture's pitman
ends at the crank's hub (it would not move anything) and a red arm points away from the counterweights with nothing
on it: both are left out. The wrist pin is on the crank arm, between the hub and the counterweights, as on a real
crank. Where those parts stood, the background is inpainted and the gearbox is drawn whole (box and bearing boss).

Writes src/assets/ov_plate.png (2x), ov_beam.png, ov_crank.png, ov_fence.png and src/geo_ov.js (picture px).
"""
import json
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
import cv2

SRC = 'src/assets/overview.webp'
DBG = sys.argv[1] if len(sys.argv) > 1 else None
im1 = Image.open(SRC).convert('RGB')
W, H = im1.size
A = np.asarray(im1).astype(np.float32)
K = 2   # sprites and plate at 2x

S = (170.0, 635.0)          # saddle bearing (beam pivot)
O = (74.2, 732.5)           # crankshaft
Q0 = (95.0, 651.0)          # equalizer pin under the beam's tail (the pitman's top)
ARM = np.array([-.975, -.22]); ARM /= np.linalg.norm(ARM)
RC = 18.0                   # wrist pin: on the crank arm, towards the counterweights
P0 = (O[0] + RC * ARM[0], O[1] + RC * ARM[1])
XROD = 252.5                # the polished rod (and the bridle's line)
Y_SB = 739.0                # top of the stuffing box
Y_CARRIER = 686.0           # carrier bar


def poly_mask(pts, dil=0):
    m = Image.new('L', (W, H), 0); ImageDraw.Draw(m).polygon([tuple(p) for p in pts], fill=255)
    a = np.asarray(m) > 0
    if dil: a = cv2.dilate(a.astype(np.uint8), np.ones((2 * dil + 1, 2 * dil + 1), np.uint8)) > 0
    return a


def disc(c, r):
    yy, xx = np.mgrid[0:H, 0:W]
    return (xx - c[0]) ** 2 + (yy - c[1]) ** 2 <= r * r


# ---- what moves (picture px) ----
BEAM = [(79.5, 631.5), (213.5, 594.0), (222.5, 596.5), (222.5, 616.5), (176, 629.0), (164, 631.5), (84.5, 654.0), (79, 651.5)]
HEAD = [(215.0, 563.0), (229.5, 562.0), (238.5, 574.5), (249.5, 592.0), (257.0, 612.0), (258.0, 635.0), (256.0, 655.5),
        (247.0, 665.0), (239.5, 658.0), (233.5, 638.0), (225.0, 621.0), (215.5, 611.0)]
beam_m = poly_mask(BEAM, 1) | poly_mask(HEAD, 1)
# the crank (counterweight sectors and the arm between them), the hub, the picture's red arm, the second
# "counterweight" right of the hub, the pitman
cw = np.zeros((H, W), bool)
reg = np.zeros((H, W), bool); reg[690:766, 26:72] = True
warm = (A[..., 0] > A[..., 2] + 40) & (A[..., 0] > 90)
cw |= reg & warm
cw = cv2.morphologyEx(cw.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8)) > 0
cw |= poly_mask([(44, 722), (72, 724), (74, 736), (46, 734)])      # the grey arm between the two sectors
crank_m = cv2.dilate(cw.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0
crank_m &= ~(np.mgrid[0:H, 0:W][0] > 763)                            # not the railing
hub_m = disc(O, 8.5)
redarm_m = poly_mask([(70, 726), (100, 734), (103, 744), (96, 747), (70, 740)], 1)
cw2_m = poly_mask([(83, 718), (92, 711), (105, 711), (114, 718), (118, 730), (117, 737), (100, 736), (85, 731)], 1)
pit_m = poly_mask([(83, 648), (107, 648), (108, 672), (95, 700), (84, 726), (75, 727), (73, 718), (80, 690), (83, 672)], 1)
rod_m = np.zeros((H, W), bool); rod_m[655:737, 245:262] = True
rm = beam_m | crank_m | hub_m | redarm_m | cw2_m | pit_m | rod_m
rm = cv2.dilate(rm.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0
# keep: the saddle bearing under the beam, the railing, the stuffing box
keep = poly_mask([(161, 630), (179, 630), (179, 646), (161, 646)])
yel = (np.minimum(A[..., 0], A[..., 1]) - A[..., 2] > 45) & (A[..., 0] > 120)
fence_reg = np.zeros((H, W), bool); fence_reg[759:812, 20:200] = True
keep |= fence_reg & cv2.dilate(yel.astype(np.uint8), np.ones((3, 3), np.uint8)).astype(bool)
rm &= ~keep

# the backdrop behind the pumpjack is a smooth studio gradient: fitted (a cubic in x and y, residual ~1.5) to its
# visible pixels and laid, with the picture's own grain, where the moving parts stood
by0, by1, bx0, bx1 = 520, 790, 0, 345
sub = A[by0:by1, bx0:bx1]; Lm = sub.mean(2); sat = sub.max(2) - sub.min(2)
cand = cv2.erode(((Lm < 80) & (sat < 16)).astype(np.uint8), np.ones((7, 7), np.uint8)) > 0
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
def basis(x, y): x, y = x / 100, y / 100; return np.stack([np.ones_like(x), x, y, x * x, y * y, x * y, x ** 3, y ** 3], -1)
Xc = basis(xx[by0:by1, bx0:bx1][cand], yy[by0:by1, bx0:bx1][cand])
bgfit = np.zeros_like(A)
for c in range(3):
    co, *_ = np.linalg.lstsq(Xc, sub[..., c][cand], rcond=None); bgfit[..., c] = basis(xx, yy) @ co
grain = np.random.default_rng(7).normal(0, 1.4, (H, W, 1)).astype(np.float32)
plate = A.copy(); plate[rm] = (bgfit + grain)[rm]

# ---- the gearbox, drawn whole where the crank and the red arm hid it ----
gb = Image.fromarray(plate.astype(np.uint8)).convert('RGBA').resize((W * 4, H * 4), Image.LANCZOS)
lay = Image.new('RGBA', gb.size, (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
def R4(b): return [v * 4 for v in b]
x0, y0, x1, y1 = 64, 723, 118, 762
for y in range(y0 * 4, y1 * 4):
    t = (y / 4 - y0) / (y1 - y0)
    c = tuple(int(v) for v in np.array([142, 146, 156]) * (1 - t) + np.array([74, 77, 86]) * t)
    d.line([(x0 * 4, y), (x1 * 4, y)], fill=c + (255,))
d.rectangle(R4([x0, y0, x1, y0 + .8]), fill=(196, 200, 208, 255))           # its lit top edge
d.rectangle(R4([x0, y0, x0 + .9, y1]), fill=(108, 112, 122, 255))
d.rectangle(R4([x1 - 1, y0, x1, y1]), fill=(54, 56, 63, 255))
d.rectangle(R4([x0, 748, x1, 749.2]), fill=(60, 62, 70, 255))               # the split line of the case
for bx in range(70, 117, 8): d.ellipse(R4([bx - .9, 747.6, bx + .9, 749.4]), fill=(170, 174, 182, 255))
# the bearing boss round the shaft
for r, c in [(9.5, (60, 62, 70)), (8.5, (150, 154, 164)), (6.8, (112, 116, 126)), (5.2, (84, 87, 96))]:
    d.ellipse(R4([O[0] - r, O[1] - r, O[0] + r, O[1] + r]), fill=c + (255,))
gb = Image.alpha_composite(gb, lay).resize((W, H), Image.LANCZOS).convert('RGB')
gbA = np.asarray(gb).astype(np.float32)
gbox = np.zeros((H, W), bool); gbox[y0 - 10:y1 + 1, x0 - 10:x1 + 1] = True
gbox &= ~(fence_reg & yel)
plate[gbox] = gbA[gbox]
# the railing, from the picture, over everything
fr = fence_reg & cv2.dilate(yel.astype(np.uint8), np.ones((3, 3), np.uint8)).astype(bool)
plate[fr] = A[fr]

# ---- sprites: colour pulled off the inpainted background (alpha from the difference) ----
def cutout(mask, x0, y0, x1, y1, name, bg=plate, lo=10, hi=34, force=None):
    sub = A[y0:y1, x0:x1]; b = bg[y0:y1, x0:x1]
    dist = np.sqrt(((sub - b) ** 2).sum(2))
    a = np.clip((dist - lo) / (hi - lo), 0, 1)
    if force is not None: a = np.maximum(a, force[y0:y1, x0:x1].astype(np.float32))
    a *= cv2.GaussianBlur(mask[y0:y1, x0:x1].astype(np.float32), (0, 0), .7)
    a = np.clip(a, 0, 1)
    col = np.where(a[..., None] > .05, (sub - (1 - a[..., None]) * b) / np.maximum(a[..., None], .05), sub)
    rgba = np.dstack([np.clip(col, 0, 255), a * 255]).astype(np.uint8)
    img = Image.fromarray(rgba, 'RGBA').resize(((x1 - x0) * K, (y1 - y0) * K), Image.LANCZOS)
    rgb = img.convert('RGB').filter(ImageFilter.UnsharpMask(1.2, 55, 2)); img = Image.merge('RGBA', (*rgb.split(), img.split()[3]))
    img.save(f'src/assets/ov_{name}.png')
    return [x0, y0, x1 - x0, y1 - y0]

core_beam = cv2.erode(beam_m.astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
BOX_BEAM = cutout(beam_m, 76, 558, 262, 670, 'beam', force=core_beam)
core_cw = cv2.erode(crank_m.astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
BOX_CRANK = cutout(crank_m, 22, 686, 78, 768, 'crank', force=core_cw)
BOX_FENCE = cutout(fr, 18, 757, 202, 814, 'fence', bg=np.zeros_like(A), lo=-1, hi=0)

Image.fromarray(np.clip(plate, 0, 255).astype(np.uint8)).resize((W * K, H * K), Image.LANCZOS) \
    .filter(ImageFilter.UnsharpMask(1.4, 50, 2)).save('src/assets/ov_plate.png')

# ---- the linkage at a glance: the beam's swing over a turn of the crank ----
a_ = np.hypot(Q0[0] - S[0], Q0[1] - S[1]); L_ = np.hypot(Q0[0] - P0[0], Q0[1] - P0[1])
phi0 = np.arctan2(P0[1] - O[1], P0[0] - O[0]); sw = []
for ph in np.linspace(0, 2 * np.pi, 361):
    P = (O[0] + RC * np.cos(phi0 + ph), O[1] + RC * np.sin(phi0 + ph))
    dx, dy = P[0] - S[0], P[1] - S[1]; dd = np.hypot(dx, dy); ex, ey = dx / dd, dy / dd
    xd = (a_ * a_ - L_ * L_ + dd * dd) / (2 * dd); h = np.sqrt(max(0, a_ * a_ - xd * xd))
    c1 = (S[0] + xd * ex - h * ey, S[1] + xd * ey + h * ex); c2 = (S[0] + xd * ex + h * ey, S[1] + xd * ey - h * ex)
    Q = min([c1, c2], key=lambda q: np.hypot(q[0] - Q0[0], q[1] - Q0[1]))
    al = np.arctan2(Q[1] - S[1], Q[0] - S[0]) - np.arctan2(Q0[1] - S[1], Q0[0] - S[0]); al -= 2 * np.pi * np.round(al / (2 * np.pi))
    sw.append(np.degrees(al))
print('beam swing deg: %.1f .. %.1f; rod stroke px %.1f' % (min(sw), max(sw), np.radians(max(sw) - min(sw)) * (XROD - S[0])))

geo = dict(W=W, H=H, K=K, S=S, O=O, Q0=Q0, P0=P0, RC=RC, XROD=XROD, Y_SB=Y_SB, Y_CARRIER=Y_CARRIER,
           BEAM=BOX_BEAM, CRANK=BOX_CRANK, FENCE=BOX_FENCE)
open('src/geo_ov.js', 'w').write('// measured by tools/prep_overview.py (picture px)\nconst OVG = ' + json.dumps(geo) + ';\n')
if DBG:
    v = A.copy(); v[rm] = v[rm] * .4 + np.array([255, 0, 255]) * .6
    Image.fromarray(v.astype(np.uint8)).crop((0, 540, 340, 840)).resize((1020, 900)).save(DBG + '/ov_mask.png')
    Image.fromarray(np.clip(plate, 0, 255).astype(np.uint8)).crop((0, 540, 340, 840)).resize((1020, 900)).save(DBG + '/ov_plate.png')
print('ok', BOX_BEAM, BOX_CRANK, BOX_FENCE)
