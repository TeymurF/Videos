"""The pumpjack picture taken apart for animation (src/assets/pumpjack.webp, 1672 x 941).

Moving parts become sprites (2x):
  beam     the walking beam with the horsehead, the equalizer bar and the brackets under it; turns about the
           saddle bearing S. The horsehead's face in the picture is not quite an arc about S, so it is bent
           (radially, about S) into one: with the face an arc about S the rod hangs plumb at every beam angle.
  pit      the near pitman, as a strip along its axis (top pin -> crank pin), top bearing block and clamp included
  pitf     the far pitman, the same way; the part hidden by the gearbox is continued with the bar's own profile
  crank    the near crank: two counterweights on the crank plate, hub; turns about the gearbox's output shaft O
  crankf   the far crank: the near one darkened, drawn shifted (it sits behind the gearbox)
  rod      the carrier bar, clamp and the polished rod's top; the rod below it is drawn (it slides in the stuffing box)
Static layers:
  plate    the picture with all of that removed: the sky model where they stood against the sky, the brake drum
           filled from its own visible pixels, the gearbox inpainted where the picture's red arm stood
  gbx      the gearbox, drum and base cut from the plate: drawn over the far crank and far pitman
  fence    the rails, posts and mesh in front of the crank's sweep

The picture's red arm (hub to a pin on the gearbox, nothing attached) is left out: a crank has its pin on the
counterweight side, where the pitman is.

Writes src/assets/pj_*.png and src/geo_pj.js (picture px).
"""
import json
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
import cv2

SRC = 'src/assets/pumpjack.webp'
DBG = None
import sys
if len(sys.argv) > 1:
    DBG = sys.argv[1]
im1 = Image.open(SRC).convert('RGB')
W, H = im1.size
A = np.asarray(im1).astype(np.float32)
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
LUM = A.mean(2)
warm = (A[..., 0] > A[..., 2] + 45)                     # red / yellow paint

# ---- the sky: a rough per-row model, then the picture's own sky spread into the gaps (normalized convolution) ----
Lc = np.median(A[:, 10:140], axis=1); Rc = np.median(A[:, 1000:1100], axis=1)
k = np.clip((np.arange(W) - 75) / (1050 - 75), -.2, 1.3)
SKY0 = Lc[:, None, :] * (1 - k[None, :, None]) + Rc[:, None, :] * k[None, :, None]
D0 = np.sqrt(((A - SKY0) ** 2).sum(2))
msk = ((D0 < 24) & (yy < 626)).astype(np.float32)
msk = cv2.erode(msk, np.ones((9, 9), np.uint8))


def nconv(img, m, sig):
    num = cv2.GaussianBlur(img * m[..., None], (0, 0), sig); den = cv2.GaussianBlur(m, (0, 0), sig)
    return num / np.maximum(den, 1e-6)[..., None], den


def nconv2(img, m, sx, sy):   # wide across, narrow up and down: the sky changes mostly with height
    num = cv2.GaussianBlur(img * m[..., None], (0, 0), sigmaX=sx, sigmaY=sy)
    den = cv2.GaussianBlur(m, (0, 0), sigmaX=sx, sigmaY=sy)
    return num / np.maximum(den, 1e-6)[..., None], den


s1, d1 = nconv2(A, msk, 30, 5); s2, d2 = nconv2(A, msk, 80, 12); s3, d3 = nconv2(A, msk, 220, 30)
SKY = np.where((d1 > .12)[..., None], s1, np.where((d2 > .06)[..., None], s2, s3))
D = np.sqrt(((A - SKY) ** 2).sum(2))
LSKY = SKY.mean(2)
# not sky: differs from the sky model and is not lighter than it (the picture has a light halo round dark things)
OBJ = np.clip((D - 5) / 10, 0, 1) * np.clip((LSKY - LUM + 4) / 6, 0, 1)
HOR = 628                                               # the horizon behind the crank

# ---- the linkage (picture px) ----
S = np.array([645.0, 240.0])                            # saddle bearing: the beam turns about it
Q0 = np.array([356.3, 236.0])                           # near pitman's top pin (the bolt in its top bearing block)
QF0 = np.array([396.1, 270.0])                          # far pitman's top pin
O = np.array([314.4, 528.0])                            # gearbox output shaft (the hub's nut)
CWB = np.array([226.0, 510.0])                          # the counterweights' bolt on the crank plate
RC = 50.0                                               # crank radius: the wrist pin on the plate, towards the weights
u0 = (CWB - O) / np.linalg.norm(CWB - O); P0 = O + RC * u0
PIMG = np.array([286.0, 526.0])                         # the near pitman's bottom bearing (boss) in the picture
D_BOT = np.array([42.0, 1.0])                           # far crank = near crank shifted by this (behind the gearbox)
XROD = 940.0                                            # the polished rod's line
R0 = XROD - S[0] + 1                                    # the horsehead's face radius about S after the bend
RH = XROD - S[0]                                        # the rod moves RH * (beam angle)
Y_SB = 585.0                                            # top of the stuffing box: the rod goes in here
CAB = [934.0, 944.5]                                    # the two bridle cables' lines (near one hides behind the face)
Y_CLAMP = 424.0                                         # the cables end in the clamp on the carrier bar
DRUM = ((324.5, 532.5), (38.16, 45.52), 29.39)          # brake drum ellipse (fitted to its rim)


def poly_mask(pts, w=W, h=H):
    m = Image.new('L', (w * 4, h * 4), 0); ImageDraw.Draw(m).polygon([(p[0] * 4 + 2, p[1] * 4 + 2) for p in pts], fill=255)
    return np.asarray(m.resize((w, h), Image.BOX)).astype(np.float32) / 255


def rect(x0, y0, x1, y1):
    return poly_mask([(x0, y0), (x1, y0), (x1, y1), (x0, y1)])


def disc(c, r):
    return np.clip(r + .5 - np.sqrt((xx - c[0]) ** 2 + (yy - c[1]) ** 2), 0, 1)


def ell_alpha(e):
    (cx, cy), (a, b), ang = e
    t = np.radians(ang); dx, dy = xx - cx, yy - cy
    u = dx * np.cos(t) + dy * np.sin(t); v = -dx * np.sin(t) + dy * np.cos(t)
    rho = np.sqrt((u / a) ** 2 + (v / b) ** 2)
    return np.clip(.5 - (rho - 1) * (a + b) / 2, 0, 1)


def band_dist(x0, y0, slope):    # horizontal distance from the line x = x0 + slope * (y - y0)
    return np.abs(xx - (x0 + slope * (yy - y0)))


# ======================================================================= beam
HH = [(800, 36), (958, 36), (958, 300), (950, 300), (950, 412), (800, 412)]      # horsehead
EQ = [(361, 246), (378, 244), (388, 256), (388, 288), (366, 300), (361, 292)]    # equalizer bar (between the pitmans)
TB = rect(345, 222, 374, 246)                          # near pitman's top block: in front of the beam
FB = rect(385, 253, 417, 293)                          # far pitman's top block
BEAMREG = np.maximum.reduce([rect(284, 150, 835, 250), rect(420, 250, 835, 268), rect(298, 240, 343, 268),
                             poly_mask(EQ), poly_mask(HH)])
BEAMREG *= (1 - TB) * (1 - FB)
BEAMREG *= 1 - rect(604, 251, 690, 270) * ((xx - S[0]) ** 2 + (yy - S[1]) ** 2 > 17 ** 2)   # the post's apex stays
cable = (xx > 926) & (yy > 236) & ~warm
BEAMREG *= ~cable
aBEAM = OBJ * BEAMREG
# behind the near pitman's top block the beam goes on: rows interpolated across the block
BEAMRGB = A.copy()
for y in range(221, 247):
    l, r = A[y, 343], A[y, 376]
    for x in range(344, 376):
        f = (x - 343) / (376 - 343); BEAMRGB[y, x] = l * (1 - f) + r * f
hole = rect(345, 222, 374, 245)
aBEAM = np.maximum(aBEAM, hole)

# ======================================================================= pitmans (picture-space alpha)
nd = band_dist(339.5, 310, -0.2273)                    # near bar's centreline (measured)
fd = band_dist(379.5, 340, -0.237)                     # far bar's centreline
EQm = poly_mask(EQ)
aPIT = np.maximum.reduce([
    TB,
    OBJ * (nd <= 22) * (yy >= 246) * (yy < 432) * (1 - EQm),
    np.clip(9.25 - nd, 0, 1) * (yy >= 432) * (yy <= 518),
    disc(PIMG, 10.0) * ~(((A[..., 0] > A[..., 1] * 1.4) & (A[..., 0] > 90)) & ((xx - O[0]) ** 2 + (yy - O[1]) ** 2 < 26 ** 2)),
])
nearreg = (nd <= 22) & (yy < 432)
aPITF = np.maximum(FB * OBJ, OBJ * (fd <= 20) * (yy >= 250) * (yy < 495) * (1 - EQm) * ~nearreg)

# ======================================================================= crank
CRP = [(196, 419), (226, 420), (250, 424), (268, 433), (281, 441.5), (289.5, 451.5), (293, 465), (294, 480),
       (295, 488), (301, 488), (305, 498), (302, 507), (305, 515), (305, 540), (296, 543), (298, 552), (299, 558),
       (293, 562), (284, 562), (282, 566), (283, 575), (281, 586), (277, 596), (272, 604), (264, 613), (257, 621),
       (252, 627), (240, 632), (225, 632), (212, 628), (203, 622), (190, 612), (178, 594), (172, 572), (166, 550),
       (164, 535), (165, 525), (166, 500), (172, 470), (182, 447), (194, 430)]
crp = poly_mask(CRP)
HUBD = disc(O, 23.5)
RAIL0 = 621                                            # the fence's top rail hides the weights from here down
comp = crp * (yy >= RAIL0)                             # bottom of the lower weight, behind the rail: completed
CRK = np.maximum(crp, HUBD)
hid = np.clip(aPIT * 1.5, 0, 1) * CRK                  # the near pitman in front of the crank
hidb = (hid > .05) | (comp > 0)
# colours where hidden: from the crank's own visible pixels only (no sky, no far weights bleeding in)
vis = ((CRK > .5) & ~hidb & (OBJ > .9)).astype(np.float32)
f1, e1 = nconv(A, vis, 2.5); f2, e2 = nconv(A, vis, 6); f3, e3 = nconv(A, vis, 14)
fill = np.where((e1 > .15)[..., None], f1, np.where((e2 > .1)[..., None], f2, f3))
CRKRGB = np.where(hidb[..., None], fill, A)
# below the rail: each column's colour from just above the rail
for x in range(200, 262):
    col = np.where(comp[RAIL0:640, x] > 0)[0]
    if len(col):
        CRKRGB[RAIL0:RAIL0 + col.max() + 1, x] = A[RAIL0 - 2, x]
# the hub is a disc: where the pitman's boss hid it, the same radius a little round (below) stands in
hubhid = (HUBD > 0) & hidb
ys_, xs_ = np.where(hubhid)
for y, x in zip(ys_, xs_):
    dx, dy = x - O[0], y - O[1]; a = np.radians(-55)
    sx, sy = O[0] + dx * np.cos(a) - dy * np.sin(a), O[1] + dx * np.sin(a) + dy * np.cos(a)
    CRKRGB[y, x] = A[int(round(sy)), int(round(sx))]
aCRK = np.where(hidb, CRK, np.maximum(OBJ * crp, HUBD))
aCRK = np.clip(np.maximum(aCRK, comp), 0, 1)
gr = np.random.RandomState(5).randn(H, W).astype(np.float32)
CRKRGB = np.where(hidb[..., None], CRKRGB + cv2.GaussianBlur(gr, (0, 0), .7)[..., None] * 2.5, CRKRGB)

# ======================================================================= rod
ROD = rect(921, 386, 958, 482) * np.where(yy < 421, (np.abs(xx - 939.2) <= 3.2), 1)
aROD = OBJ * ROD
rodcols = np.arange(934, 947)
prof = np.median(A[505:580, 934:947], axis=0)          # the polished rod across: colour per column
profa = np.median(OBJ[505:580, 934:947], axis=0)

# ======================================================================= the plate
Eal = ell_alpha(DRUM)
E = Eal > 0
GBXPOLY = [(356, 497), (372, 489), (392, 485), (412, 483), (432, 485), (452, 492), (468, 501), (479, 513),
           (486, 528), (492, 560), (492, 612), (345, 612), (345, 556), (352, 552), (358, 540), (362, 520), (358, 505)]
gbxp = poly_mask(GBXPOLY)
BASEPOLY = [(330, 600), (495, 600), (505, 640), (520, 790), (250, 790), (262, 700), (285, 640), (300, 612)]
basep = poly_mask(BASEPOLY)
FARREG = np.maximum(poly_mask([(281, 434), (336, 434), (340, 470), (334, 489), (296, 489)]),
                    poly_mask([(240, 556), (300, 553), (352, 568), (352, 606), (330, 628), (240, 628)]))
red = (A[..., 0] > A[..., 1] * 1.55) & (A[..., 0] > 100)
RA = (red & (xx > 300) & (xx < 428) & (yy > 498) & (yy < 580)).astype(np.uint8)
RA = np.maximum(cv2.dilate(RA, np.ones((7, 7), np.uint8)).astype(np.float32), disc((402.5, 554.0), 14)) * (HUBD < .5)
CABLE = rect(924, 236, 958, 424) * cable
RODL = rect(934, 470, 947, Y_SB)                       # the rod below the carrier bar (drawn)
moving = np.maximum.reduce([aBEAM * (1 - hole), aPIT, aPITF, aCRK, aROD, CABLE * OBJ, RODL * OBJ,
                            OBJ * FARREG * (1 - Eal) * (1 - gbxp), RA])
moving *= ((xx - S[0]) ** 2 + (yy - S[1]) ** 2) > 18 ** 2          # the saddle bearing stays (round)
REM = cv2.dilate((moving > .02).astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
REM |= (cv2.dilate((Eal > 0).astype(np.uint8), np.ones((11, 11), np.uint8)) > 0) & (Eal == 0) & (gbxp < .5) & (OBJ > .2) & (yy < HOR)
REM &= ~((yy >= 622) & (xx > 120) & (xx < 600))   # the fence stays
plate = A.copy()
skyfill = REM & (yy < HOR)
plate[skyfill] = SKY[skyfill]

# the drum: where hidden, a model fitted to its visible pixels: the face a plane in x, y; the rim (outer band)
# by angle, two harmonics (lit on the sun's side)
(dcx, dcy), (da, db), dang = DRUM
tt = np.radians(dang); ddx, ddy = xx - dcx, yy - dcy
du = ddx * np.cos(tt) + ddy * np.sin(tt); dv = -ddx * np.sin(tt) + ddy * np.cos(tt)
RHO = np.sqrt((du / da) ** 2 + (dv / db) ** 2); PHI = np.arctan2(ddy, ddx)
dvis = (Eal > .99) & ~REM
# filled in polar coordinates (ellipse radius rho, angle psi): from visible drum pixels at about the same radius,
# the nearer in angle the more weight; so the lit rim stays a rim and the face keeps its shading
NPS, NRH = 256, 64
PS, RR = np.meshgrid(np.linspace(-np.pi, np.pi, NPS, endpoint=False), np.linspace(0, 1.06, NRH))
pu, pv = RR * da * np.cos(PS), RR * db * np.sin(PS)
pmx = (dcx + pu * np.cos(tt) - pv * np.sin(tt)).astype(np.float32); pmy = (dcy + pu * np.sin(tt) + pv * np.cos(tt)).astype(np.float32)
polA = cv2.remap(A, pmx, pmy, cv2.INTER_LINEAR)
polV = (cv2.remap(dvis.astype(np.float32), pmx, pmy, cv2.INTER_LINEAR) > .99).astype(np.float32)
def pconv(sp, sr):
    pad = NPS // 2
    a_ = np.concatenate([polA[:, -pad:], polA, polA[:, :pad]], 1); v_ = np.concatenate([polV[:, -pad:], polV, polV[:, :pad]], 1)
    num = cv2.GaussianBlur(a_ * v_[..., None], (0, 0), sigmaX=sp, sigmaY=sr); den = cv2.GaussianBlur(v_, (0, 0), sigmaX=sp, sigmaY=sr)
    return (num / np.maximum(den, 1e-6)[..., None])[:, pad:-pad], den[:, pad:-pad]
q1, w1 = pconv(6, 1.5); q2, w2 = pconv(18, 3); q3, w3 = pconv(60, 6)
polF = np.where((w1 > .15)[..., None], q1, np.where((w2 > .08)[..., None], q2, q3))
PSI = np.arctan2(dv / db, du / da)
bx = ((PSI + np.pi) / (2 * np.pi) * NPS).astype(np.float32); by = (RHO / 1.06 * (NRH - 1)).astype(np.float32)
polF_w = np.concatenate([polF, polF[:, :2]], 1)
dmod = cv2.remap(polF_w, bx, by, cv2.INTER_LINEAR)
dmod += cv2.GaussianBlur(np.random.RandomState(7).randn(H, W).astype(np.float32), (0, 0), .8)[..., None] * 2.2
dh = (E & REM)
# blend the model into the visible drum over a few px so no seam shows
soft = cv2.GaussianBlur(dh.astype(np.float32), (0, 0), 1.2)
dimg = np.where(dh[..., None], dmod, A * (1 - soft[..., None]) + dmod * soft[..., None])
plate = np.where((E & REM)[..., None] | (soft > .01)[..., None] & E[..., None], plate * (1 - Eal[..., None]) + dimg * Eal[..., None], plate)

# the gearbox where the red arm stood: each column from the gearbox just above to just below it (its ribs run
# up and down); then the post's apex and the wellhead inpainted from around
gfill = REM & (gbxp > .5) & ~E
gdone = np.zeros((H, W), bool)
for x in range(330, 440):
    col = np.where(gfill[:, x])[0]
    if not len(col):
        continue
    runs = np.split(col, np.where(np.diff(col) > 1)[0] + 1)
    for r in runs:
        ok = lambda y: 0 <= y < H and not gfill[y, x] and (not REM[y, x] or E[y, x]) and not (red[y, x] and not E[y, x])
        a0 = r[0] - 2
        while a0 > r[0] - 10 and not ok(a0):
            a0 -= 1
        a1 = r[-1] + 2
        while a1 < r[-1] + 10 and not ok(a1):
            a1 += 1
        if not (ok(a0) and ok(a1)):
            continue
        for y in range(r[0], r[-1] + 1):
            f = (y - a0) / (a1 - a0); plate[y, x] = plate[a0, x] * (1 - f) + plate[a1, x] * f; gdone[y, x] = True
left = (gfill & ~gdone).astype(np.uint8)
plate = cv2.inpaint(np.clip(plate, 0, 255).astype(np.uint8), left, 3, cv2.INPAINT_TELEA).astype(np.float32)
plate = cv2.GaussianBlur(plate, (0, 0), .7) * gfill[..., None] + plate * ~gfill[..., None]
STRUCT = rect(600, 222, 700, 280)
inp = REM & (STRUCT > .5) & ~E
pl8 = cv2.inpaint(np.clip(plate, 0, 255).astype(np.uint8), inp.astype(np.uint8), 4, cv2.INPAINT_TELEA)
plate = pl8.astype(np.float32)
below = REM & (yy >= HOR)
pl8 = cv2.inpaint(np.clip(plate, 0, 255).astype(np.uint8), below.astype(np.uint8), 4, cv2.INPAINT_TELEA)
plate = pl8.astype(np.float32)
# the picture's grain over the fills
grn = cv2.GaussianBlur(np.random.RandomState(3).randn(H, W).astype(np.float32), (0, 0), .6) * 1.6
plate[REM] += grn[REM][:, None]

# the gearbox layer (drawn over the far crank and the far pitman)
Dp = np.sqrt(((plate - SKY) ** 2).sum(2))
OBJp = np.clip((Dp - 6) / 10, 0, 1)
aGBX = np.clip(np.maximum.reduce([Eal, gbxp * np.where(yy < HOR, OBJp, 1), basep]), 0, 1)

# ======================================================================= fence (in front of the crank's sweep)
FBOX = (120, 618, 600, 790)
fx0, fy0, fx1, fy1 = FBOX
sub = plate[fy0:fy1, fx0:fx1]
yel = ((sub[..., 0] > 150) & (sub[..., 1] > 105) & (sub[..., 2] < 95)).astype(np.uint8)
rails = cv2.morphologyEx(yel, cv2.MORPH_OPEN, np.ones((1, 25), np.uint8))
posts = cv2.morphologyEx(yel, cv2.MORPH_OPEN, np.ones((25, 1), np.uint8))
ry = cv2.dilate(np.maximum(rails, posts), np.ones((3, 3), np.uint8)).astype(np.float32)
ry = cv2.GaussianBlur(ry, (0, 0), .5)
Ls = sub.mean(2)
th_w = Ls - cv2.morphologyEx(Ls, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))   # thin light lines
th_b = cv2.morphologyEx(Ls, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8)) - Ls  # thin dark lines
mesh = np.clip((np.maximum(th_w, th_b) - 7) / 18, 0, 1) * .9
fa = np.clip(np.maximum(ry, mesh), 0, 1) * (np.arange(fy0, fy1)[:, None] >= 622)
fence = np.dstack([sub, fa * 255]).astype(np.uint8)


# ======================================================================= output
def up2(arr):   # 2x, sharpened
    imx = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8)).resize((arr.shape[1] * 2, arr.shape[0] * 2), Image.LANCZOS)
    return imx.filter(ImageFilter.UnsharpMask(1.2, 60, 2))


def bbox(a, pad=3):
    ys, xs_ = np.where(a > .02)
    return xs_.min() - pad, xs_.max() + pad + 1, ys.min() - pad, ys.max() + pad + 1


def sprite(a, name, src=A, warp=None, box=None):
    x0, x1, y0, y1 = box or bbox(a)
    rgb = np.asarray(up2(src[y0:y1, x0:x1])).astype(np.float32)
    al = np.asarray(Image.fromarray((np.clip(a[y0:y1, x0:x1], 0, 1) * 255).astype(np.uint8)).resize((rgb.shape[1], rgb.shape[0]), Image.BILINEAR)).astype(np.float32)
    if warp is not None:
        mx, my = warp(x0, y0, rgb.shape[1], rgb.shape[0])
        rgb = cv2.remap(rgb, mx, my, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
        al = cv2.remap(al, mx, my, cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=0)
    out = np.dstack([np.clip(rgb, 0, 255), np.clip(al, 0, 255)]).astype(np.uint8)
    Image.fromarray(out, 'RGBA').save(f'src/assets/pj_{name}.png')
    return [int(x0), int(y0), int(x1 - x0), int(y1 - y0)]


# the horsehead bent into an arc about S: the face's radius by angle (from its edge in the picture)
redm = (A[..., 0] > A[..., 1] * 1.6) & (A[..., 0] > 90)
fpts = []
for y in range(45, 396, 5):
    xs_ = np.where(redm[y, 800:1000])[0]
    if len(xs_):
        fpts.append((np.arctan2(y - S[1], 800 + xs_.max() + .5 - S[0]), np.hypot(800 + xs_.max() + .5 - S[0], y - S[1])))
fpts = np.array(fpts)
cf = np.polyfit(fpts[:, 0], fpts[:, 1], 3)
TH0, TH1 = fpts[:, 0].min(), fpts[:, 0].max()


def rface(th):
    return np.polyval(cf, np.clip(th, TH0, TH1))


def head_warp(x0, y0, w, h):   # output pixel -> source pixel (2x sprite space)
    X, Y = np.meshgrid(np.arange(w, dtype=np.float32), np.arange(h, dtype=np.float32))
    px, py = x0 + (X + .5) / 2, y0 + (Y + .5) / 2       # picture px
    dx, dy = px - S[0], py - S[1]
    r = np.hypot(dx, dy); th = np.arctan2(dy, dx)
    wgt = np.clip((r - 200) / (R0 - 200), 0, 1); wgt = wgt * wgt * (3 - 2 * wgt)
    wgt = np.where(r > R0, 1, wgt) * (px > 790)
    rs = r - (R0 - rface(th)) * wgt                    # where this output radius comes from
    sx, sy = S[0] + rs * np.cos(th), S[1] + rs * np.sin(th)
    return ((sx - x0) * 2 - .5).astype(np.float32), ((sy - y0) * 2 - .5).astype(np.float32)


def strip(alpha, top, bot, s0, s1, hw, name, ext=None, src=A):
    """The part along the axis top -> bot as an upright strip (2x): row = along the axis, column = across."""
    top, bot = np.array(top, float), np.array(bot, float); L = np.linalg.norm(bot - top)
    t = (bot - top) / L; n = np.array([-t[1], t[0]])
    ss = np.arange(s0, s1, .5) + .25; ww = np.arange(-hw, hw, .5) + .25
    WW, SS = np.meshgrid(ww, ss)
    mx = (top[0] + SS * t[0] + WW * n[0] - .5).astype(np.float32); my = (top[1] + SS * t[1] + WW * n[1] - .5).astype(np.float32)
    rgb = cv2.remap(src, mx, my, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
    al = cv2.remap(alpha.astype(np.float32), mx, my, cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=0)
    if ext is not None:     # rows from ext on: the bar's mean cross-section (it runs on, hidden, to the crank)
        e0, e1 = int((ext[0] - s0) * 2), int((ext[1] - s0) * 2); cut = int((ext[2] - s0) * 2)
        prof_rgb = np.median(rgb[e0:e1], axis=0); prof_a = np.median(al[e0:e1], axis=0)
        rgb[cut:] = prof_rgb; al[cut:] = prof_a
    im = Image.fromarray(np.dstack([np.clip(rgb, 0, 255), np.clip(al * 255, 0, 255)]).astype(np.uint8), 'RGBA')
    im = im.filter(ImageFilter.UnsharpMask(1.0, 50, 2))
    im.save(f'src/assets/pj_{name}.png')
    return dict(top=top.tolist(), bot=bot.tolist(), L=float(L), s0=s0, hw=hw, w=int(len(ww)), h=int(len(ss)))


up2(plate).save('src/assets/pj_plate2x.png')
PF0 = P0 + D_BOT
G = dict(W=W, H=H, S=S.tolist(), Q0=Q0.tolist(), QF0=QF0.tolist(), O=O.tolist(), RC=RC, P0=P0.tolist(),
         D_BOT=D_BOT.tolist(), XROD=XROD, RH=RH, R0=R0, Y_SB=Y_SB, CAB=CAB, Y_CLAMP=Y_CLAMP, HOR=HOR,
         FENCE=list(FBOX), ROD_PROF=[[round(float(v), 1) for v in c] + [round(float(a), 2)] for c, a in zip(prof, profa)],
         ROD_X0=int(rodcols[0]),
         BEAM=sprite(aBEAM, 'beam', src=BEAMRGB, warp=head_warp, box=(282, 968, 30, 425)),
         CRK=sprite(aCRK, 'crank', src=CRKRGB),
         ROD=sprite(aROD, 'rod'),
         GBX=sprite(aGBX, 'gbx', src=plate),
         PIT=strip(aPIT, Q0, PIMG, -16, float(np.linalg.norm(PIMG - Q0)) + 13, 24, 'pit'),
         PITF=strip(aPITF, QF0, QF0 + np.array([-0.237, 1]) / np.hypot(.237, 1) * 100, -18, 300, 21, 'pitf', ext=(150, 205, 212)))
# the far crank: the near one, darker (the far side of the gearbox, in its shadow)
cimg = Image.open('src/assets/pj_crank.png'); ca = np.asarray(cimg).astype(np.float32)
ca[..., :3] *= np.array([.74, .70, .68]); Image.fromarray(np.clip(ca, 0, 255).astype(np.uint8), 'RGBA').save('src/assets/pj_crankf.png')
f2 = Image.fromarray(fence, 'RGBA').resize(((fx1 - fx0) * 2, (fy1 - fy0) * 2), Image.LANCZOS); f2.save('src/assets/pj_fence.png')
open('src/geo_pj.js', 'w').write('// measured by tools/prep_pumpjack.py (picture px)\nconst PJ = ' + json.dumps(G) + ';\n')
if DBG:
    Image.fromarray(np.clip(plate, 0, 255).astype(np.uint8)).save(DBG + '/pj_plate.png')
    Image.fromarray((aGBX * 255).astype(np.uint8)).save(DBG + '/pj_gbx_a.png')
print('ok', {k: G[k] for k in ['BEAM', 'CRK', 'ROD', 'GBX']}, 'P0', P0.round(1), 'L', round(float(np.linalg.norm(Q0 - P0)), 1),
      'LF', round(float(np.linalg.norm(QF0 - PF0)), 1), 'face', TH0, TH1)
