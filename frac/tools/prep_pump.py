"""Frac (plunger) pump in cutaway (scene 4).

The picture's crank throw (~155 px) is far too long for its crosshead guide, so the drive is rebuilt to fit the
parts as painted:
- throw 46 px (stroke 92 px), rod 406 px between centres, crankshaft centre (232.5, 514.2), the crosshead pin on
  y = 505.2. The crosshead then travels between 9 px off the guide's back end and 6 px off its front wall.
- the pony rod (crosshead to clamp) is made 42 px longer so that the clamp never reaches the guide's front wall and
  the plunger's shoulder never reaches the gland;
- the plunger has one diameter (101 px, as painted in the chamber) from the clamp to its end.
Moving parts are cut out and what they covered is painted in behind them (pump2x.png):
- the crank disc: its shading is lit from a fixed light and turned surfaces look the same at any angle, so the disc
  is cleaned once (the painted rod, big end and web removed, the texture smoothed round the circle) and stays in the
  background; only its bolts and holes (separate sprites) travel round with the shaft;
- the rod: big end (the painted one turned a quarter turn, so its cap joint is square to the rod), shank (the
  painting resampled along the rod into an even width), small end;
- crosshead, collar, pony rod and clamp (one sprite), the plunger, the crosshead pin's face;
- both valves' balls and springs (the springs are squeezed as the balls lift)."""
import math
import numpy as np
from PIL import Image
from common import load, up, save, blur, write_geo, debug, grow, K, bil, fill_lines
from layers import poly_mask, save_rgba, synth_texture, pushpull

img = up(load('pump'))
orig = img.copy()
Hh, Ww = img.shape[:2]
YY, XX = np.mgrid[0:Hh, 0:Ww].astype(np.float32)
XX = (XX + .5) / K; YY = (YY + .5) / K          # pixel centres in picture px
geo = {}


# ---------------- geometry ----------------
C = (232.5, 514.2)                     # crankshaft centre
THROW, ROD, PINY, XPIN0 = 46.0, 406.1, 505.2, 674.5
EXT = 42.0                             # extra pony rod length
DR = 168.0                             # crank disc radius
B0 = np.array([253.9, 360.1]); S0 = np.array([674.5, 505.2])   # painted rod: big end and small end centres
u = (S0 - B0) / np.linalg.norm(S0 - B0); nrm = np.array([-u[1], u[0]])
def rodpt(s, h): return tuple(B0 + u * s + nrm * h)
paint_rod = [rodpt(40, -12), rodpt(180, -6), rodpt(300, -10), rodpt(420, -27), rodpt(420, 70), rodpt(40, 70)]
paint_bigend = dict(circles=[(254.5, 362.0, 58.5)], rects=[(176, 333, 203, 394), (312, 333, 339, 394)])
web = [(172, 376), (338, 376), (340, 505), (326, 552), (296, 552), (290, 505), (172, 505)]
bolts = [(83.3, 508.5), (384.3, 512.3), (162.5, 644.7), (307.8, 644.7)]
holes = [(110.3, 423.2, 10), (109.0, 591.0, 8), (358.0, 596.0, 8)]
rr = np.hypot(XX - C[0], YY - C[1])

bg = orig.copy()

# ---------------- the crank disc (static shading, cleaned) ----------------
cover = poly_mask(img.shape, polys=[paint_rod, web], **paint_bigend) > .5
cover |= poly_mask(img.shape, circles=[(x, y, 19.0) for x, y in bolts] + [(x, y, r + 2) for x, y, r in holes]) > .5
cover &= rr > 49.5
known = grow(cover, 5) == 0
R0, R1 = 47.0, 170.0
NT = 4096
rs = R0 + (np.arange(int((R1 - R0) * 4)) + .5) / 4
ths = (np.arange(NT) + .5) / NT * 2 * math.pi - math.pi
PX = C[0] + rs[:, None] * np.cos(ths)[None, :]; PY = C[1] + rs[:, None] * np.sin(ths)[None, :]
P = bil(orig, PX, PY)
Kn = (bil(known.astype(np.float32), PX, PY) > .999).astype(np.float32)
F = np.fft.rfft
def circ_smooth(v, sig_deg):
    n = NT; k = np.arange(n); d = np.minimum(k, n - k) * 360 / n
    g = np.exp(-.5 * (d / sig_deg) ** 2); g /= g.sum()
    G = np.fft.rfft(g)
    if v.ndim == 3: return np.fft.irfft(np.fft.rfft(v, axis=1) * G[None, :, None], n, axis=1)
    return np.fft.irfft(np.fft.rfft(v, axis=1) * G[None, :], n, axis=1)
def msfill(V, M, sigmas):
    """fill V where M == 0 by normalised smoothing round the circle, the finest scale that has enough samples"""
    out = np.zeros_like(V); done = np.zeros(M.shape, bool)
    for sg in sigmas:
        num = circ_smooth(V * M[..., None], sg); den = circ_smooth(M, sg)
        ok = (den > .45) & ~done
        out[ok] = (num / np.maximum(den, 1e-6)[..., None])[ok]; done |= ok
    out[~done] = (num / np.maximum(den, 1e-6)[..., None])[~done]
    return out
# a turned face under a distant light is lit the same at theta and theta + 180 deg: what the rod hid is taken from
# the opposite side, with the (small, smooth) difference between the two sides added back in
Pr = np.roll(P, NT // 2, axis=1); Kr = np.roll(Kn, NT // 2, axis=1)
D = msfill(circ_smooth(P - Pr, .5), Kn * Kr, (6, 12, 24, 48, 96, 192))
Pq = np.roll(P, NT // 4, axis=1); Kq = np.roll(Kn, NT // 4, axis=1)
LFi = msfill(P, Kn, (2.5, 5, 10, 20, 40, 80, 160))
HFq = Pq - msfill(Pq, Kq, (2.5, 5, 10, 20, 40, 80, 160))
gapfill = np.where(Kr[..., None] > 0, Pr + D, LFi + np.where(Kq[..., None] > 0, HFq, 0))
rim = (rs >= 162.5)[:, None, None]          # the rim's bevel highlight: carried smoothly across the gap instead
gapfill = np.where(rim, LFi, gapfill)
near = np.clip(circ_smooth(1 - Kn, 2.5) * 2.2, 0, 1)[..., None]
Pf = np.where(Kn[..., None] > 0, P * (1 - near) + gapfill * near, gapfill)
Pf = circ_smooth(Pf, .9)                             # fine specks drawn out a little round the circle
# back to the picture
sel = (rr >= R0 + .5) & (rr <= R1 - .5)
ri = (rr[sel] - R0) * 4 - .5; ti = (np.arctan2(YY[sel] - C[1], XX[sel] - C[0]) + math.pi) / (2 * math.pi) * NT - .5
r0 = np.clip(np.floor(ri).astype(int), 0, len(rs) - 2); fr = np.clip(ri - r0, 0, 1)[:, None]
t0 = np.floor(ti).astype(int) % NT; t1 = (t0 + 1) % NT; ft = (ti - np.floor(ti))[:, None]
val = (Pf[r0, t0] * (1 - fr) * (1 - ft) + Pf[r0, t1] * (1 - fr) * ft + Pf[r0 + 1, t0] * fr * (1 - ft) + Pf[r0 + 1, t1] * fr * ft)
w = np.clip((rr[sel] - 48.0) / 2.0, 0, 1)[:, None]          # the boss (shaft end) stays as painted
bg[sel] = bg[sel] * (1 - w) + val * w
# outside the rim the painting is kept where the rod did not cover it
outside = (rr > DR + 1.5) & (poly_mask(img.shape, polys=[paint_rod], **paint_bigend) < .5)
bg[outside] = orig[outside]
debug('pump_disc_clean', bg, (), box=(50, 330, 420, 700), scale=1)

# bolt and hole sprites (the disc's bolt circle: 6 bolts every 60 deg, 3 holes every 120 deg)
bx, by = bolts[2]
geo['bolt'] = save_rgba('src/assets/pump_bolt.png', orig, poly_mask(img.shape, circles=[(bx, by, 14.6)], feather=1.0), box=(bx - 17, by - 17, bx + 17, by + 17))
geo['bolt'].update(cx=bx, cy=by)
hx, hy, _ = holes[1]
geo['hole'] = save_rgba('src/assets/pump_hole.png', orig, poly_mask(img.shape, circles=[(hx, hy, 8.6)], feather=.9), box=(hx - 11, hy - 11, hx + 11, hy + 11))
geo['hole'].update(cx=hx, cy=hy)
bth = [math.degrees(math.atan2(y - C[1], x - C[0])) for x, y in bolts]
brad = [math.hypot(x - C[0], y - C[1]) for x, y in bolts]
geo['boltCircle'] = {'r': float(np.mean(brad)), 'th0': float(bth[3]), 'n': 6}
geo['holeCircle'] = {'r': 150.0, 'th0': 30.0, 'n': 3}

# ---------------- crankcase behind the painted rod (outside the disc) ----------------
strip = (poly_mask(img.shape, polys=[paint_rod], circles=[(254.5, 362.0, 64.5)], rects=[(176, 333, 204, 394), (311, 333, 339, 394), (231, 286, 279, 312)]) > .5) & (rr > DR - 1) & (XX < 497)
strip = grow(strip, 5)
top = strip & (XX < 336)
fill_lines(bg, strip & ~top, (330, 288, 500, 600), axis=0)
# over the top of the disc: the crankcase's dark cast inside, smooth shading from round about plus its speckle
bx0, by0, bx1, by1 = [int(v * K) for v in (150, 262, 360, 420)]
Ab = bg[by0:by1, bx0:bx1]; Mb = top[by0:by1, bx0:bx1]
kn = ~Mb & (Ab.mean(axis=2) < 118) & (Ab[..., 0] - Ab[..., 2] < 45) & (rr[by0:by1, bx0:bx1] > DR + 2)
lfb = pushpull(blur(Ab, 1.2), kn)
tsrc = orig[int(288 * K):int(328 * K), int(300 * K):int(345 * K)]
tx = synth_texture(tsrc, Ab.shape[:2], 1600, (6, 13), seed=11)
tx = tx - blur(tx, 3.0)
Ab[Mb] = (lfb + tx)[Mb]

# ---------------- the crosshead guide's interior ----------------
rod_shadow = [rodpt(40, -12), rodpt(180, -6), rodpt(300, -10), rodpt(420, -27), rodpt(420, 88), rodpt(40, 88)]
gl = (poly_mask(img.shape, polys=[rod_shadow]) > .5) & (XX >= 495) & (XX < 590) & (YY > 409) & (YY < 597)
fill_lines(bg, grow(gl, 5), (494, 404, 592, 600), axis=0, tex=0)
nzg = blur(np.random.RandomState(9).standard_normal(bg.shape[:2]).astype(np.float32), 1.0) * 3
gm = grow(gl, 5); bg[gm] += nzg[gm][:, None]
# behind the crosshead: the guide's dark back, its shading down the height taken from the dark bays at x 515..550
ya, yb = int(409 * K), int(597 * K)
prof = np.median(bg[ya:yb, int(515 * K):int(550 * K)], axis=1)
gx0, gx1 = int(588 * K), int(784 * K)
rs0 = np.random.RandomState(3)
nz = blur(rs0.standard_normal((yb - ya, gx1 - gx0)).astype(np.float32), 1.2) * 5
fillg = prof[:, None, :] + nz[..., None]
ramp = np.clip((np.arange(gx1 - gx0) + .5) / 10, 0, 1)[None, :, None]       # into the painted bays over 5 px
bg[ya:yb, gx0:gx1] = bg[ya:yb, gx0:gx1] * (1 - ramp) + fillg * ramp

# ---------------- the distance piece (guide front wall .. gland) ----------------
dz = poly_mask(img.shape, rects=[(782, 486, 1004, 526), (863, 449, 941, 553)]) > .5
wall = dz & (XX < 818); dog = dz & (XX >= 818)
fill_lines(bg, wall, (778, 430, 822, 580), axis=0, tex=.8)
dband = dog & (YY >= 486.0) & (YY <= 526.0)
fill_lines(bg, dog & ~dband, (814, 430, 1008, 580), axis=1, tex=0)
fill_lines(bg, dband, (814, 430, 1008, 580), axis=0, tex=0)
# the distance piece's back wall texture (scratches, specks), from clean patches of it beside the clamp
wsrc = np.concatenate([orig[int(432 * K):int(480 * K), int(822 * K):int(858 * K)], orig[int(530 * K):int(578 * K), int(822 * K):int(858 * K)]], axis=1)
wt = synth_texture(wsrc, (int(110 * K), int(190 * K)), 260, (9, 18), seed=5)
wt = (wt - blur(wt, 3.0)) * .6
oy, ox = int(445 * K), int(814 * K)
reg = bg[oy:oy + wt.shape[0], ox:ox + wt.shape[1]]
dm = dog[oy:oy + wt.shape[0], ox:ox + wt.shape[1]]
reg[dm] += wt[dm]

# ---------------- the chamber behind where the plunger's end used to be ----------------
cx0, cx1, cy0, cy1 = 1302, 1350, 450, 557
cz = poly_mask(img.shape, rects=[(cx0, cy0, cx1, cy1)]) > .5
# mirror the visible chamber wall beyond the plunger's end (x 1350..1398) back over it
X2 = np.where(cz, 2 * 1350.5 - XX, XX)
mir = bil(orig, X2[cz], YY[cz])
bg[cz] = mir
# match the rows just above and below (the chamber's top and bottom) with a vertical ramp of the difference
fill_lines(bg, poly_mask(img.shape, rects=[(1296, cy0, 1306, cy1)]) > .5, (1290, 440, 1312, 567), axis=1, tex=.6)

# ---------------- valves ----------------
DB = (1346.4, 349.5, 30.0); SB = (1350.4, 731.0, 30.2)
geo['ball'] = save_rgba('src/assets/pump_ball.png', orig, poly_mask(img.shape, circles=[(DB[0], DB[1], DB[2] + .6)], feather=1.0), box=(DB[0] - 34, DB[1] - 34, DB[0] + 34, DB[1] + 34))
geo['ball'].update(cx=DB[0], cy=DB[1], r=DB[2])
DSP = (1300, 261, 1394, 321); SSP = (1320, 638, 1393, 698)
geo['dspring'] = save_rgba('src/assets/pump_dspring.png', orig, poly_mask(img.shape, rects=[DSP]), box=DSP)
geo['sspring'] = save_rgba('src/assets/pump_sspring.png', orig, poly_mask(img.shape, rects=[SSP]), box=SSP)
# behind the springs: the dark valve pockets

# behind the balls: across each row from the pocket walls (dark) or the seat (bronze), the seat's bore dark
for (bx_, by_, br_), seat in ((DB, (360, 390)), (SB, (738, 764))):
    m = poly_mask(img.shape, circles=[(bx_, by_, br_ + 2.5)]) > .5
    fill_lines(bg, m, (bx_ - 46, by_ - 40, bx_ + 46, by_ + 40), axis=1, tex=.5)
    bore = (np.abs(XX - bx_) < 22) & (YY > by_ + 8) & (YY < seat[1]) & m
    k = np.clip(1 - np.abs(XX - bx_) / 22, 0, 1) ** .7 * np.clip((YY - by_ - 8) / 10, 0, 1)
    bg[bore] *= (1 - .78 * k[bore])[:, None]
# behind the springs (seen only below a squeezed spring): the pocket just under the box, mirrored up into it
for (x0_, y0_, x1_, y1_) in (DSP, SSP):
    X0, X1, Y0, Y1 = int(x0_ * K), int(x1_ * K), int(y0_ * K), int(y1_ * K)
    rows = np.arange(Y0, Y1); src_rows = Y1 + (Y1 - 1 - rows) % int(14 * K)
    bg[Y0:Y1, X0:X1] = bg[src_rows, X0:X1]
# the suction seat's front band, drawn again over the ball
band = (1298, 738.5, 1407, 762)
bm = poly_mask(img.shape, rects=[band], feather=.6)
geo['sband'] = save_rgba('src/assets/pump_sband.png', bg, bm, box=band)

# ---------------- reciprocating sprite: crosshead + collar + pony rod (lengthened) + clamp ----------------
rx0, rx1, ry0, ry1 = 585.0, 985.0, 450.0 - 42, 598.0
rec = np.zeros((int((ry1 - ry0) * K), int((rx1 - rx0) * K), 3), np.float32)
ra = np.zeros(rec.shape[:2], np.float32)
def paste(src_box, dst_x, mask):
    """copy picture region src_box (x0,y0,x1,y1) to x = dst_x (same y) in the sprite with alpha mask (2x array)"""
    sx0, sy0, sx1, sy1 = [int(round(v * K)) for v in src_box]
    dx0 = int(round((dst_x - rx0) * K)); dy0 = int(round((src_box[1] - ry0) * K))
    h, w = sy1 - sy0, sx1 - sx0
    a = mask[sy0:sy1, sx0:sx1][..., None]
    rec[dy0:dy0 + h, dx0:dx0 + w] = rec[dy0:dy0 + h, dx0:dx0 + w] * (1 - a) + xh_img[sy0:sy1, sx0:sx1] * a
    ra[dy0:dy0 + h, dx0:dx0 + w] = ra[dy0:dy0 + h, dx0:dx0 + w] * (1 - a[..., 0]) + a[..., 0]
xh_img = orig.copy()
# inside the crosshead: the painted small end and rod painted out with the crosshead's plate
blk = poly_mask(img.shape, polys=[paint_rod], rects=[(630, 466, 717, 545)]) > .5
blk &= (XX > 586) & (XX < 760) & (YY > 410) & (YY < 593)
fill_lines(xh_img, grow(blk, 5) & (XX >= 617), (586, 400, 760, 600), axis=0, off=4, tex=.7)
fill_lines(xh_img, grow(blk, 5) & (XX < 617), (586, 400, 760, 600), axis=0, off=4, tex=0)
xhm = poly_mask(img.shape, rects=[(587, 410.5, 757.5, 592.5)], feather=.6)
xhm = np.maximum(xhm, poly_mask(img.shape, rects=[(726, 465, 768.5, 541)], feather=.6))
paste((585, 408, 770, 598), 585, xhm)
# pony rod: the painted 768..867 stretched to 768..909 (a plain polished bar)
pr0, pr1, py0, py1 = 768.0, 867.0, 488.0, 524.0
X = np.linspace(pr0, pr1, int((pr1 - pr0 + EXT) * K), endpoint=False) + .5 / K * (pr1 - pr0) / (pr1 - pr0 + EXT)
Y = py0 + (np.arange(int((py1 - py0) * K)) + .5) / K
GX, GY = np.meshgrid(X, Y)
pony = bil(orig, GX, GY)
pa = np.clip(np.minimum(GY - 489.6, 521.8 - GY) * K / 1.2 + .5, 0, 1)
dx0 = int(round((pr0 - rx0) * K)); dy0 = int(round((py0 - ry0) * K))
sl = (slice(dy0, dy0 + pony.shape[0]), slice(dx0, dx0 + pony.shape[1]))
rec[sl] = rec[sl] * (1 - pa[..., None]) + pony * pa[..., None]; ra[sl] = np.maximum(ra[sl], pa)
# clamp, shifted by EXT
clm = poly_mask(img.shape, rects=[(866.5, 466.5, 912.0, 530.5), (911.0, 479.5, 937.0, 522.5), (881.0, 455.0, 898.0, 467.0), (881.5, 530.0, 897.5, 543.0)], feather=.6)
paste((864, 452, 940, 548), 864 + EXT, clm)
Image.fromarray(np.dstack([np.clip(rec, 0, 255).astype(np.uint8), (np.clip(ra, 0, 1) * 255).astype(np.uint8)]), 'RGBA').save('src/assets/pump_recip.png')
geo['recip'] = {'x': rx0, 'y': ry0, 'w': rec.shape[1] / K, 'h': rec.shape[0] / K}

# ---------------- plunger (one diameter, 101 px) ----------------
PLY, PLR = 502.5, 50.5
pl0 = 937.0 + EXT                       # clamp face
tip_x = 1346.5 + EXT                    # its end (as painted, moved with the pony rod)
Lpl = tip_x - pl0
sec = orig[int(449 * K):int(557 * K), int(1182 * K):int(1296 * K)]
prof = sec.mean(axis=1)                 # shading across the diameter
n_w = int(Lpl * K)
rs_ = np.random.RandomState(7)
streak = blur(rs_.standard_normal((sec.shape[0], n_w)).astype(np.float32), .8) * 2.2      # faint lengthwise polish marks
streak = np.repeat(blur(rs_.standard_normal((sec.shape[0], 1)).astype(np.float32), .6) * 3, n_w, axis=1) + streak * .4
body = prof[:, None, :] + streak[..., None]
yv = 449 + (np.arange(sec.shape[0]) + .5) / K
xv = (np.arange(n_w) + .5) / K                     # from the clamp face
# neck (r 21) 0..8, shoulder 8..14 (r 21 -> 50.5), body after
rad = np.where(xv < 8, 21.0, np.where(xv < 14, 21 + (xv - 8) / 6 * (PLR - 21), PLR))
# the neck and shoulder: the body's profile squeezed into the smaller radius, a little darker on the shoulder
YN = PLY + (yv[:, None] - PLY) * (PLR / rad[None, :])
jj = np.clip(((YN - 449) * K - .5).round().astype(int), 0, sec.shape[0] - 1)
neck = prof[jj] * np.where((xv >= 8) & (xv < 14), .72, .9)[None, :, None]
body = np.where((xv < 14)[None, :, None], neck, body)
alpha = np.clip((rad[None, :] - np.abs(yv[:, None] - PLY)) * K / 1.3 + .5, 0, 1)
# its end, as painted
tip = orig[int(449 * K):int(557 * K), int(1300 * K):int(1348 * K)]
tm = poly_mask(img.shape, polys=[[(1300, 451.6), (1334, 451.6), (1341, 458), (1345, 470), (1346.6, 502.5), (1345, 535), (1341, 547), (1334, 553.4), (1300, 553.4)]], feather=.9)[int(449 * K):int(557 * K), int(1300 * K):int(1348 * K)]
t0 = n_w - tip.shape[1]
# blend the body into the painted end over 8 px
wb = np.clip((np.arange(tip.shape[1]) - 0) / 16, 0, 1)[None, :, None]
body[:, t0:] = body[:, t0:] * (1 - wb) + tip * wb
alpha[:, t0:] = np.minimum(alpha[:, t0:], np.maximum(tm, (1 - wb[..., 0]) * alpha[:, t0:]))
Image.fromarray(np.dstack([np.clip(body, 0, 255).astype(np.uint8), (alpha * 255).astype(np.uint8)]), 'RGBA').save('src/assets/pump_plunger.png')
geo['plunger'] = {'x': pl0, 'y': 449.0, 'w': n_w / K, 'h': sec.shape[0] / K}

# ---------------- connecting rod ----------------
# big end: the painted one turned a quarter turn (transposed: the light from the upper left stays there), so the cap
# joint and its two bolts sit square to the rod
BC = (254.5, 362.0)
nb = int(170 * K)
d = (np.arange(nb) + .5) / K - 85
DX, DY = np.meshgrid(d, d)                    # sprite offsets from the pin centre
SX, SY = B0[0] + DY, B0[1] + DX               # transposed lookup
be = bil(orig, SX, SY)
bem = bil(poly_mask(img.shape, circles=[(BC[0], BC[1], 54.2)], rects=[(179.5, 336.5, 203.0, 391), (312.0, 336.5, 335.5, 391)], feather=1.0), SX, SY)
Image.fromarray(np.dstack([np.clip(be, 0, 255).astype(np.uint8), (np.clip(bem, 0, 1) * 255).astype(np.uint8)]), 'RGBA').save('src/assets/pump_bigend.png')
geo['bigend'] = {'half': 85}
# shank: the painting between s = 135 and 392 resampled to an even width (its edges as measured), 50..ROD-38
ms = [120, 130, 140, 150, 160, 170, 180, 190, 200, 210, 220, 230, 240, 250, 260, 270, 280, 290, 300, 310, 320, 330, 340, 350, 360, 370, 380, 390, 400]
mt = [-3.5, -1, 1, 2.5, 3, 3, 3, 2.5, 2, 1, .5, 0, -1, -1.5, -2, -3, -3.5, -4, -5, -6, -7, -8, -9, -10.5, -12, -13.5, -15, -17.5, -18.5]
mb = [63, 61, 59.5, 58.5, 57.5, 57, 56.5, 56.2, 56, 55.8, 55.6, 55.4, 55.2, 55, 55, 55, 55, 55, 55, 55, 55, 55, 55, 55, 55, 55, 55, 55, 55]
HW = 28.0
SHA, SHB = 135.0, 392.0
XA, XB = 46.0, ROD - 36.0
nx, ny = int((XB - XA) * K), int((2 * HW + 4) * K)
xo = XA + (np.arange(nx) + .5) / K; ho = -HW - 2 + (np.arange(ny) + .5) / K
s_src = SHA + (xo - XA) * (SHB - SHA) / (XB - XA)
top = np.interp(s_src, ms, mt) - .8; bot = np.interp(s_src, ms, mb) + .8
Hs = top[None, :] + (ho[:, None] + HW) / (2 * HW) * (bot - top)[None, :]
Sg = np.repeat(s_src[None, :], ny, axis=0)
SXg = B0[0] + u[0] * Sg + nrm[0] * Hs; SYg = B0[1] + u[1] * Sg + nrm[1] * Hs
sh = bil(orig, SXg, SYg)
sa = np.clip((HW - np.abs(ho))[:, None] * K / 1.1 + .5, 0, 1) * np.ones((1, nx))
Image.fromarray(np.dstack([np.clip(sh, 0, 255).astype(np.uint8), (sa * 255).astype(np.uint8)]), 'RGBA').save('src/assets/pump_shank.png')
geo['shank'] = {'x0': XA, 'x1': XB, 'hw': HW + 2}
# small end: the painted block round the crosshead pin (it is square to the picture), drawn turned with the rod
sem = poly_mask(img.shape, polys=[[(645, 470), (701, 470), (713.5, 482), (713.5, 530), (701, 542.5), (645, 542.5), (633, 530), (633, 482)]], feather=.8)
geo['small'] = save_rgba('src/assets/pump_small.png', orig, sem, box=(628, 465, 718, 548))
geo['small'].update(cx=S0[0], cy=S0[1])
geo['xpin'] = save_rgba('src/assets/pump_xpin.png', orig, poly_mask(img.shape, circles=[(674.5, 505.2, 24.0)], feather=.8), box=(648, 479, 701, 532))
geo['xpin'].update(cx=674.5, cy=505.2)

save('src/assets/pump2x.png', bg)
debug('pump_bg', bg, (), scale=.5)

geo.update(C=list(C), throw=THROW, rod=ROD, pinY=PINY, xpin0=XPIN0, ext=EXT,
           dvalve={'ball': [DB[0], DB[1]], 'spring': list(DSP), 'lift': 12},
           svalve={'ball': [SB[0], SB[1]], 'spring': list(SSP), 'lift': 12})
# check the stroke against the guide and the walls
th = np.linspace(0, 2 * math.pi, 3600)
xp = C[0] + THROW * np.cos(th) + np.sqrt(ROD ** 2 - (PINY - C[1] - THROW * np.sin(th)) ** 2)
dlo, dhi = xp.min() - XPIN0, xp.max() - XPIN0
print('crosshead offset range %.1f .. %.1f' % (dlo, dhi))
print('shoes', 588 + dlo, '(guide back 497)  collar', 768 + dhi, '(front wall 784)  clamp', 866.5 + EXT + dlo, '(wall 818)  shoulder', pl0 + 14 + dhi, '(gland 1008)  tip', tip_x + dlo, tip_x + dhi)
write_geo('pump', geo)
print('pump ok')
