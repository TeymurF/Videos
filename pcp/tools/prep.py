"""Progressing cavity pump clip: assets from the two pictures (src/assets/closed.webp, open.webp; 1672 x 941).

- closed2x.png, open2x.png: the pictures at 2x, sharpened a little (the camera goes in close);
- rotor_tile.png: one turn of the rotor as the picture shows it from the side, by phase (x) and by height across
  the rotor (y, in rotor half-heights), so the renderer can turn it: a turning helix looks like the same helix
  shifted along its axis. Taken from one pitch of the picture's rotor, blended at the seam into the pitch before;
- head_prof.png, shaft_prof.png: the shading across the rotor head and the shaft above it (both round);
- bolt.png: the cross pin's head, round, to be turned with the rotor head;
- slots.png, tubing.png: where the intake's slots and the cut tubing beside the rod are open (oil shows there);
- noise.png: tileable value noise for the rubber and the oil;
- src/geo.js: the measurements the renderer works from.
Run from the project folder: python3 tools/prep.py"""
import json
import numpy as np
from PIL import Image, ImageFilter

K = 2
O1 = np.asarray(Image.open('src/assets/open.webp').convert('RGB'), np.float32)
C1 = np.asarray(Image.open('src/assets/closed.webp').convert('RGB'), np.float32)
H1, W1 = O1.shape[:2]


def up(a):
    im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).resize((a.shape[1] * K, a.shape[0] * K), Image.LANCZOS)
    return np.asarray(im.filter(ImageFilter.UnsharpMask(2, 60, 2)), np.float32)


def save(path, a, mode=None):
    Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), mode).save(path)


def bil(a, X, Y):
    """bilinear sample of a 2x image at picture coordinates"""
    fx = np.clip(X * K - .5, 0, a.shape[1] - 1.001); fy = np.clip(Y * K - .5, 0, a.shape[0] - 1.001)
    ix = fx.astype(int); iy = fy.astype(int); ax = (fx - ix)[..., None]; ay = (fy - iy)[..., None]
    return (a[iy, ix] * (1 - ax) * (1 - ay) + a[iy, ix + 1] * ax * (1 - ay) + a[iy + 1, ix] * (1 - ax) * ay
            + a[iy + 1, ix + 1] * ax * ay)


O2, C2 = up(O1), up(C1)
save('src/assets/open2x.png', O2); save('src/assets/closed2x.png', C2)
L1 = O1.mean(2)

# ---------------------------------------------------------------- the tube and the window cut into it
Y_TOP, Y_BOT = 443.5, 524.5               # inner edges of the cut steel wall (straight along the whole window)
YA = (Y_TOP + Y_BOT) / 2; R_IN = (Y_BOT - Y_TOP) / 2
X_W0, X_W1, R_CORNER = 481.5, 1372.5, 23  # inner ends of the window, and the radius of its corners

# ---------------------------------------------------------------- the rotor's centre line in the picture
# the top edge of the bright band along the rotor sits 5 px under its top edge, everywhere along it; the rotor is
# 30.5 px thick; so the centre line is 10.25 px under that edge
R_ROT = 15.25
xs = np.arange(492, 1252)
top = np.zeros(len(xs))
for i, x in enumerate(xs):
    col = L1[448:522, x - 1:x + 2].mean(1); j = int(np.argmax(col > 170))
    top[i] = 448 + j - 1 + (170 - col[j - 1]) / (col[j] - col[j - 1])
yc = np.convolve(np.pad(top, 4, mode='edge'), np.ones(9) / 9, 'valid') + 10.25
# where the bright band splits (a reflection crosses it) that edge jumps: the line is fitted instead, per pitch a
# smooth periodic curve (three harmonics of the phase, the phase running evenly from crest to crest), the samples
# that stray more than 1.2 px left out
def fit_line(yc, cr):
    ph = np.interp(xs, cr, np.arange(len(cr)) * 2 * np.pi, left=np.nan, right=np.nan)
    ok = ~np.isnan(ph)
    for it in range(4):
        M = np.stack([np.ones_like(ph)] + [f(k * ph) for k in (1, 2, 3) for f in (np.cos, np.sin)], 1)
        cf, *_ = np.linalg.lstsq(M[ok], yc[ok], rcond=None)
        res = yc - M @ cf; ok = ~np.isnan(ph) & (np.abs(np.nan_to_num(res, nan=99)) < 1.2)
    return M @ cf, ok
# crests (the rotor highest), to a fraction of a pixel by a parabola through the three lowest samples
cr = []
for i in range(6, len(xs) - 6):
    if yc[i] == yc[i - 6:i + 7].min() and yc[i] < YA - 4:
        a, b, c = yc[i - 3], yc[i], yc[i + 3]; d = .5 * (a - c) / (a - 2 * b + c); cr.append(xs[i] + 3 * d)
cr = sorted(set(round(v, 2) for v in cr))
ycs, okf = fit_line(yc, cr)
print('centre line fit: %d of %d samples kept, rms %.2f px' % (okf.sum(), (~np.isnan(ycs)).sum(), np.sqrt(np.mean((yc - ycs)[okf] ** 2))))
yc = np.where(np.isnan(ycs), yc, ycs)
P = np.diff(cr)
print('crests', cr, 'pitches', P.round(1))
LAM = float(np.mean(P))
mid = (xs > 520) & (xs < 1240); E_IMG = float((yc[mid].max() - yc[mid].min()) / 2)
ycf = lambda x: np.interp(x, xs, yc)
slope = np.gradient(yc)
slf = lambda x: np.interp(x, xs, slope)
print('rotor: pitch %.1f, amplitude in the picture %.1f, mean centre %.1f (window axis %.2f)' % (LAM, E_IMG, yc.mean(), YA))

# the tile: q in [0,1) from crest to crest, v = height across the rotor in half-heights (vertical)
NQ, NV, VMAX = 512, 128, 1.35
a = 1                                      # the pitch the tile is taken from: crests cr[a] .. cr[a+1]
q = (np.arange(NQ) + .5) / NQ; v = ((np.arange(NV) + .5) / NV * 2 - 1) * VMAX
Q, V = np.meshgrid(q, v)
def take(c0, c1):
    X = c0 + Q * (c1 - c0); hv = R_ROT * np.sqrt(1 + slf(X) ** 2)
    return bil(O2, X, ycf(X) + V * hv)
A_ = take(cr[a], cr[a + 1]); B_ = take(cr[a - 1], cr[a])
w = np.clip((Q - .78) / .2, 0, 1)[..., None]; w = w * w * (3 - 2 * w)
tile = A_ * (1 - w) + B_ * w
tile = np.asarray(Image.fromarray(np.clip(tile, 0, 255).astype(np.uint8)).filter(ImageFilter.UnsharpMask(2, 70, 1)), np.float32)
save('src/assets/rotor_tile.png', tile)

# ---------------------------------------------------------------- the head, the shaft, the pin
def prof(x0, x1, c, r, n=128, vmax=1.2):
    vv = ((np.arange(n) + .5) / n * 2 - 1) * vmax
    cols = [bil(O2, np.full(n, x, np.float32), c + vv * r) for x in np.arange(x0, x1, .5)]
    return np.mean(cols, 0)[:, None]          # one column, top to bottom
HEAD = dict(x0=1279.0, x1=1352.0, c=484.75, r=23.25)
SHAFT = dict(c=485.5, r=12.0)
save('src/assets/head_prof.png', prof(1283, 1295, HEAD['c'], HEAD['r']))
save('src/assets/shaft_prof.png', prof(1358, 1367, SHAFT['c'], SHAFT['r']))
BOLT = dict(x=1326.0, y=485.0, r=14.5)
n = int(2 * (BOLT['r'] + 1) * K * 2)        # at 4x
g = (np.arange(n) + .5) / n * 2 - 1
GX, GY = np.meshgrid(g, g); R_ = BOLT['r'] + 1
bolt = bil(O2, BOLT['x'] + GX * R_, BOLT['y'] + GY * R_)
alpha = np.clip((BOLT['r'] - np.hypot(GX, GY) * R_) * 2 + .5, 0, 1) * 255
save('src/assets/bolt.png', np.dstack([bolt, alpha]), 'RGBA')

# ---------------------------------------------------------------- where oil can be seen outside the window
def open_mask(box, thr, grow=0.6):
    x0, y0, x1, y1 = box
    sub = O2[int(y0 * K):int(y1 * K), int(x0 * K):int(x1 * K)].mean(2)
    m = (sub < thr).astype(np.float32)
    im = Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.MaxFilter(3))
    im = im.filter(ImageFilter.GaussianBlur(grow * K))
    return np.asarray(im, np.float32)
SLOTS = [193, 429, 332, 516]
TUB = [1527, 449, 1672, 510]
# the intake's slots: five rows of three stadiums each (rounded ends), measured off the open picture
# (row: centre, half-height, [x0, x1] of each slot)
SLOT_ROWS = [(436.6, 1.9, [(200.5, 241.0), (247.5, 281.0), (288.5, 323.0)]),
             (449.7, 5.1, [(196.8, 237.8), (243.6, 278.8), (284.6, 321.8)]),
             (468.5, 5.9, [(194.6, 236.8), (241.6, 278.2), (282.6, 321.0)]),
             (490.2, 5.6, [(195.2, 237.6), (242.2, 278.6), (283.2, 321.4)]),
             (507.6, 4.0, [(197.2, 238.2), (244.0, 279.2), (284.6, 321.8)])]
def slot_mask():
    x0, y0, x1, y1 = SLOTS; X, Y = np.meshgrid(x0 + (np.arange((x1 - x0) * K) + .5) / K, y0 + (np.arange((y1 - y0) * K) + .5) / K)
    m = np.zeros_like(X)
    for yc, h, segs in SLOT_ROWS:
        for a, b in segs:
            cx, hw = (a + b) / 2, (b - a) / 2
            qx = np.maximum(np.abs(X - cx) - (hw - h), 0); qy = np.abs(Y - yc)
            d = np.where(qx > 0, np.hypot(qx, qy), qy) - h + .35          # stay just inside the bright rim
            m = np.maximum(m, np.clip(-d * K + .5, 0, 1))
    return m * 255
ms = slot_mask()
# the cut tubing: the two gaps beside the rod, by their edges (top wall 449.5, rod 471.5..489, bottom wall
# 508.5), from the cut's end at 1531 on
def tub_mask():
    x0, y0, x1, y1 = TUB; X, Y = np.meshgrid(x0 + (np.arange((x1 - x0) * K) + .5) / K, y0 + (np.arange((y1 - y0) * K) + .5) / K)
    cov = lambda d: np.clip(d * K + .5, 0, 1)
    m = (np.minimum(cov(Y - 449.5), cov(471.5 - Y)) + np.minimum(cov(Y - 489.0), cov(508.5 - Y)))
    xin = cov(X - 1531)
    return np.clip(m * xin, 0, 1) * 255
mt = tub_mask()
# the tubing: only the two gaps beside the rod (rows of the rod and the walls are bright anyway)
save('src/assets/slots.png', ms); save('src/assets/tubing.png', mt)

# ---------------------------------------------------------------- tileable value noise
rng = np.random.RandomState(7); N = 256; acc = np.zeros((N, N))
for o, amp in ((8, 1), (16, .5), (32, .25), (64, .125)):
    g0 = rng.rand(o, o); xi = np.arange(N) * o / N; i0 = xi.astype(int); f = xi - i0; f = f * f * (3 - 2 * f); i1 = (i0 + 1) % o
    rows = g0[:, i0] * (1 - f) + g0[:, i1] * f
    acc += amp * (rows[i0] * (1 - f)[:, None] + rows[i1] * f[:, None])
acc = (acc - acc.min()) / (acc.max() - acc.min())
save('src/assets/noise.png', np.dstack([acc * 255] * 3))

geo = dict(W1=W1, H1=H1, YA=YA, R_IN=R_IN, X_W0=X_W0, X_W1=X_W1, R_CORNER=R_CORNER, R_ROT=R_ROT, LAM=LAM,
           CREST=cr[a + 1], E_IMG=E_IMG, HEAD=HEAD, SHAFT=SHAFT, BOLT=BOLT, SLOTS=SLOTS, TUB=TUB, VMAX=VMAX)
with open('src/geo.js', 'w') as f:
    f.write('// measured by tools/prep.py from the pictures (picture px)\nconst GEO = ' + json.dumps(geo) + ';\n')
print(json.dumps(geo))
