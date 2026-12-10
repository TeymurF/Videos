"""Assets for the scenes around the pump: the drive head, the well, the pump taken apart (1672 x 941, 941 x 1672,
1672 x 941: src/assets/drive.webp, well.webp, exploded.webp).

- drive2x.png, well2x.png, exploded2x.png: the pictures at 2x, sharpened a little;
- exploded_bg2x.png: the taken-apart pump with the rotor painted out (the background put back), so the rotor can
  be screwed into the stator;
- xrotor.png: the rotor alone (RGBA, 2x) with the flat and the pin on its head painted plain, and xpin.png: that
  flat with the pin (RGBA, 2x), to be turned round the head as the rotor turns;
- xintake.png: the intake and its reflection (2x), to slide up against the stator;
- wellrods.png: where the rods and their couplings are inside the casing (2x mask), so the tubing drawn round
  them and the oil in it go behind them;
- src/geo2.js: the measurements, with the pump's outline in the well picture row by row.
Run from the project folder: python3 tools/prep_scenes.py"""
import json
import numpy as np
from PIL import Image, ImageFilter

K = 2


def load(n):
    return np.asarray(Image.open('src/assets/' + n + '.webp').convert('RGB'), np.float32)


def up(a):
    im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).resize((a.shape[1] * K, a.shape[0] * K), Image.LANCZOS)
    return np.asarray(im.filter(ImageFilter.UnsharpMask(2, 60, 2)), np.float32)


def save(path, a, mode=None):
    Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), mode).save(path)


def grid(box):
    x0, y0, x1, y1 = box
    return np.meshgrid(x0 + (np.arange(int((x1 - x0) * K)) + .5) / K, y0 + (np.arange(int((y1 - y0) * K)) + .5) / K)


D1, W1_, X1 = load('drive'), load('well'), load('exploded')
D2, WL2, X2 = up(D1), up(W1_), up(X1)
save('src/assets/drive2x.png', D2); save('src/assets/well2x.png', WL2); save('src/assets/exploded2x.png', X2)

# ---------------------------------------------------------------- the rotor, out of the taken-apart picture
RB = [1046, 448, 1656, 534]                       # its box (picture px); the floor's edge is at 537
L1 = X1.mean(2)
bl = np.median(L1[:, 1034:1046], 1); br = np.median(L1[:, 1656:1668], 1)


def bg_at(X, Y):
    """the background behind the rotor: per row, from the clear columns either side of it"""
    k = np.clip((X - 1040) / (1662 - 1040), 0, 1); yi = np.clip(Y.astype(int), 0, len(bl) - 1)
    return bl[yi] * (1 - k) + br[yi] * k


x0, y0, x1, y1 = RB
Xs, Ys = np.meshgrid(np.arange(x0, x1) + .5, np.arange(y0, y1) + .5)
d = np.abs(L1[y0:y1, x0:x1] - bg_at(Xs, Ys))
m = Image.fromarray(((d > 9) * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.MinFilter(3))
m = np.asarray(m) > 127; mf = np.zeros_like(m)
tops = np.full(m.shape[1], -1); bots = np.full(m.shape[1], -1)
for j in range(m.shape[1]):
    ys = np.where(m[:, j])[0]
    if len(ys): tops[j], bots[j] = ys[0], ys[-1]
# reflections and shadow streaks below the rotor make spikes in its lower edge: hold it to its neighbours
ok = tops >= 0
med = lambda v, n: np.array([np.median(v[max(0, j - n):j + n + 1][ok[max(0, j - n):j + n + 1]]) if ok[j] else -1 for j in range(len(v))])
bm, tm = med(bots, 7), med(tops, 7)
for j in range(m.shape[1]):
    if ok[j]: t_ = int(max(tops[j], tm[j] - 1)); mf[t_:int(min(bots[j], bm[j] + 1, t_ + (58 if x0 + j >= 1540 else 48))) + 1, j] = True
# the mask at 2x, its edge softened to a pixel
mi = Image.fromarray((mf * 255).astype(np.uint8)).resize((m.shape[1] * K, m.shape[0] * K), Image.BILINEAR)
mk = np.asarray(mi.filter(ImageFilter.GaussianBlur(.6)), np.float32) / 255
mk = np.clip((mk - .5) * 2.2 + .5, 0, 1)
rot = X2[y0 * K:y1 * K, x0 * K:x1 * K].copy()
# the head (x 1545..1626, round about y 485.8, r 28.3): the flat with the pin painted plain, with the head's own
# shading across it, taken from the plain part of the head at x 1550..1561
HEAD = dict(x0=1545.0, x1=1626.0, c=485.8, r=28.3)
PIN = [1566, 470, 1630, 509]                       # the flat round the pin's end (picture px)
prof = X2[:, 1550 * K:1561 * K].mean(1)            # one column, all rows (2x)
px0, py0, px1, py1 = [v * K for v in PIN]
pin = X2[py0:py1, px0:px1].copy()
Xp, Yp = grid(PIN)
# the flat is a rounded rectangle 1570..1626 x 474..505, corners r 6
qx = np.maximum(np.abs(Xp - 1598) - (28 - 6), 0); qy = np.maximum(np.abs(Yp - 489.5) - (15.5 - 6), 0)
pa = np.clip((6 - np.hypot(qx, qy)) * K * .8 + .5, 0, 1)
for yy in range(py0, py1):
    rot[yy - y0 * K, px0 - x0 * K:px1 - x0 * K] = rot[yy - y0 * K, px0 - x0 * K:px1 - x0 * K] * (1 - pa[yy - py0, :, None]) + prof[yy] * pa[yy - py0, :, None]
save('src/assets/xrotor.png', np.dstack([rot, mk * 255]), 'RGBA')
save('src/assets/xpin.png', np.dstack([pin, pa * 255]), 'RGBA')
# the picture without the rotor
bgp = X2.copy()
Xb, Yb = grid(RB)
# per column: the colour just above the rotor, plus how the background darkens downwards (from a clear column)
above = X2[(y0 - 8) * K:(y0 - 2) * K, x0 * K:x1 * K].mean(0)                     # (cols, 3)
colp = X2[y0 * K:y1 * K, 1036 * K:1046 * K].mean(1)                              # (rows, 3)
ref = X2[(y0 - 8) * K:(y0 - 2) * K, 1036 * K:1046 * K].mean((0, 1))
fill = above[None, :, :] + (colp - ref)[:, None, :]
grow = np.asarray(Image.fromarray((mk * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(7)).filter(ImageFilter.GaussianBlur(1)), np.float32) / 255
bgp[y0 * K:y1 * K, x0 * K:x1 * K] = X2[y0 * K:y1 * K, x0 * K:x1 * K] * (1 - grow[..., None]) + fill * grow[..., None]
save('src/assets/exploded_bg2x.png', bgp)

# the intake (and its reflection in the floor): x 0..318, y 420..640; the stator begins at 340
IB = [0, 420, 318, 640]
save('src/assets/xintake.png', X2[IB[1] * K:IB[3] * K, IB[0] * K:IB[2] * K])

# ---------------------------------------------------------------- the well: rods inside the casing, the pump's outline
WB = [456, 340, 523, 1160]                         # the casing's bore, wellhead to the pump's top
Lw = W1_.mean(2)
sub = Lw[WB[1]:WB[3], WB[0]:WB[2]]
rm = Image.fromarray(((sub > 88) * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.MaxFilter(5))
rm = rm.resize(((WB[2] - WB[0]) * K, (WB[3] - WB[1]) * K), Image.BILINEAR).filter(ImageFilter.GaussianBlur(.6))
save('src/assets/wellrods.png', np.asarray(rm, np.float32))
# the pump in the casing, row by row: its left and right edges (first bright from the casing's wall inwards)
PY0, PY1 = 1070, 1646
pl, pr = [], []
for y in range(PY0, PY1):
    r = Lw[y, 457:521]; c = 489 - 457
    br_ = np.where(r > 70)[0]
    lft = [i for i in br_ if i <= c]; rgt = [i for i in br_ if i >= c]
    pl.append(float(457 + (lft[0] if lft else c)) - .5); pr.append(float(457 + (rgt[-1] if rgt else c)) + 1.5)
geo2 = dict(
    DRIVE=dict(W=1672, H=941, TEE=[910, 682], ROD=dict(x=917.5, r=7.0, segs=[[15, 100], [160, 235], [440, 530]]),
               MOTOR=[540, 190], GEAR=[760, 300], FLOW=[1300, 696]),
    WELL=dict(W=941, H=1672, TEE=[495, 250], AXIS=489.0, CASING=[456, 522], CWALL=[446, 455, 523, 529],
              CEMENT=[428, 444, 535, 553], HEAD_Y=365, PUMP_TOP=1100, WIN=[474.5, 1157, 503.5, 1393],
              OIL_TOP=1432, BOTTOM=1640, FLOW_Y=255, FLOW_X=[540, 880], PY0=PY0, PL=pl, PR=pr, RODS=WB),
    EXPL=dict(W=1672, H=941, RB=RB, HEAD=HEAD, PIN=PIN, IB=IB, GAP=22, ST=[340, 1031], WINDOW=[735, 1000],
              AXIS=485.5, PITCH=114.0, HELIX=[1151, 1541]),   # the rotor's pitch (crest to crest) and a clean run of its helix up to the head
)
with open('src/geo2.js', 'w') as f:
    f.write('// measured by tools/prep_scenes.py from the pictures (picture px)\nconst GEO2 = ' + json.dumps(geo2) + ';\n')
print('ok', len(pl), 'pump rows; pump width at 1200:', pl[1200 - PY0], pr[1200 - PY0], 'at 1530:', pl[1530 - PY0], pr[1530 - PY0])
