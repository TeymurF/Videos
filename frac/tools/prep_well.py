"""The well in cross-section (scene 5): well2x.png and geo.well.

Changes to the picture, so that it shows a well being fractured and its proportions hold:
- the drilling rig is gone (a frac job runs on a finished well); the sky and the ground behind it are filled in,
  and the scene draws a frac tree on the wellhead instead;
- the lateral is shortened to the same length as the vertical depth (both ~3 km in the narration; the picture's
  depth scale is ~257 px per km, which puts the fresh-water layer at ~250-420 m): the toe (float collar and shoe) is
  moved back along the pipe and the rock is filled in behind it;
- the lateral gets the same cement sheath as the rest of the well (the painting has only a hairline there), closed
  round the shoe at the toe;
- the picture is carried on a little past the painting's left, right and bottom edges (room for the wide shot and the
  push-in at 16:9)."""
import numpy as np
from common import load, up, save, blur, write_geo, debug, grow, K, bil, fill_lines, quilt_on, carry_on
from layers import poly_mask, synth_texture

img = up(load('well'))
orig = img.copy()
Hh, Ww = img.shape[:2]
YY, XX = np.mgrid[0:Hh, 0:Ww].astype(np.float32)
XX = (XX + .5) / K; YY = (YY + .5) / K
rs = np.random.RandomState(7)

# ---------------- the rig ----------------
derrick = [(163, 1), (205, 1), (207, 60), (209, 92), (159, 92), (161, 60)]
base = [(137, 85), (224, 85), (224, 120.2), (137, 120.2)]
guy = [(198, 84), (206, 82), (240, 102), (240, 107), (232, 107)]      # the line from the derrick to the ground (right)
rig = poly_mask((Hh, Ww), [derrick, base, guy]) > .5
sky = rig & (YY < 99.5)
ground = rig & (YY >= 99.5)
# the sky: row by row between the clean sky either side (a smooth gradient), with a trace of grain
fill_lines(img, sky, (120, 0, 260, 100), axis=1, off=2, tex=0)
img[sky] += rs.normal(0, 1.2, (sky.sum(), 1))
# the ground behind the rig: the same rows of open ground further along (horizon hills, scrub, the cut's edge)
SH = 246
src = np.roll(orig, -int(SH * K), axis=1)
w = blur(ground.astype(np.float32), 1.5)
w = np.clip(w * 1.6, 0, 1) * (YY >= 98.5)
img = img * (1 - w[..., None]) + src * w[..., None]
debug('well_rig', img, (), box=(100, 0, 280, 130), scale=3)

# ---------------- the well's path ----------------
YC = 892.6                      # the lateral's centre line
TOE_OLD = 1393.0                # the shoe's nose as painted
# the bend: an arc of radius R tangent to the vertical (x = XV) and to the lateral (y = YC)
XV, R = 180.8, 134.0
BC = (XV + R, YC - R)
SURF = 120.6                    # the ground at the wellhead
TOE = round(BC[0] + (YC - SURF), 1)   # lateral (heel to toe) = vertical depth
DX = TOE_OLD - TOE
# The lateral's pipe is not quite level: its centre line c(x) (relative to YC) rises ~2 px toward the toe. It is
# measured from the hairline painted under the pipe (a clean, continuous line 8 px below the centre), fitted with a
# quadratic after dropping outliers; the pipe itself spans c-6.5..c+6.5 (dark rims included).
Lo = orig.mean(2)
xs = np.arange(420.25, 1380, .5)
dd = np.arange(5, 11.01, .25)
P = bil(Lo, xs[:, None] + 0 * dd[None, :], YC + dd[None, :])
bl = dd[P.argmax(1)]; ok = P.max(1) > 95
for _ in range(4):
    cf = np.polyfit(xs[ok], bl[ok], 2); ok &= np.abs(bl - np.polyval(cf, xs)) < 1.0
c_old = lambda x: np.polyval(cf, x) - 8.0
# the joint at x 381: from there on the pipe is drawn fatter and a little lower (c ~ +1.1); before it, on the heel
# and the bend, it spans -5..+5 about the path


# ---------------- the toe moved back ----------------
# the rock where the pipe ran past the new toe: the shale's beds are flat, so the band is filled with the rock just
# above it (upper half) and just below it (lower half), blended in the middle and feathered into what is there
gone = (XX > TOE - 8) & (XX < TOE_OLD + 6) & (np.abs(YY - YC - c_old(XX)) < 12.5)
dY = YY - YC - c_old(XX)
up_ = bil(orig, XX, YY - 27.0); dn_ = bil(orig, XX, YY + 29.0)
kb = np.clip((dY + 3) / 6, 0, 1)[..., None]
fill = up_ * (1 - kb) + dn_ * kb
wg = blur(gone.astype(np.float32), 1.6)
wg = np.clip(wg * 2 - .5, 0, 1) * np.clip((TOE_OLD + 9 - XX) / 4, 0, 1)
img = img * (1 - wg[..., None]) + fill * wg[..., None]
# the last 103 px of pipe (float collar, shoe) pasted back at the new place, moved down the little that the pipe
# rose over the part cut out, so that it lines up; its rock surround is feathered off
P0 = 1290.0
SY = c_old(P0 - DX) - c_old(P0)
piece = (XX > P0) & (XX < TOE_OLD + 1.5) & (np.abs(YY - YC - c_old(XX)) < 8.6)
pw = blur(piece.astype(np.float32), .8)
pw2 = bil(pw[..., None], XX + DX, YY - SY)[..., 0]
sh = bil(orig, XX + DX, YY - SY)
img = img * (1 - pw2[..., None]) + sh * pw2[..., None]
print('toe piece moved %.1f px back, %.2f px down' % (DX, SY))


def c_new(x):
    """the pipe's centre line in the finished picture (relative to YC)"""
    return np.where(x <= P0 - DX, c_old(x), c_old(x + DX) + SY)


# ---------------- cement round the lateral ----------------
# The painting has the cement only down to the middle of the bend; along the lateral there is just a hairline
# either side of the pipe. The sheath is carried on at the bend's thickness and closed round the shoe.
TH = 6.6                                   # cement thickness
GAP = .5                                   # the pipe's dark rim left showing between pipe and cement
TS = .72 * np.pi                           # the new cement starts on the bend at 130 deg (fades in over 30 px)
ang = np.arctan2(YY - BC[1], XX - BC[0])
in_arc = (XX < BC[0]) & (ang > np.pi / 2 - .01) & (ang < TS + .05)
dn = np.where(in_arc, np.hypot(XX - BC[0], YY - BC[1]) - R, YY - YC)
along = np.where(in_arc, -(ang - np.pi / 2) * R, XX - BC[0])
xq = np.where(in_arc, 0, XX)
lat = xq >= 381.0
cc = np.where(lat, c_new(np.maximum(xq, 381.0)), 0.0)
# inner limits: the pipe's edges (bend/heel: -5.1..+5.9 about the path; lateral: c-6.5..c+6.5) plus the rim
ti = np.where(lat, cc - 6.5 - GAP, -5.1 - GAP)
bi = np.where(lat, cc + 6.5 + GAP, 5.9 + GAP)
# the borehole wall: thickness TH outside them, eased across the joint over 50 px so the wall stays smooth
k = np.clip((xq - 381) / 50, 0, 1); k = k * k * (3 - 2 * k)
cj = c_new(np.array(431.0))
to = (-5.1 - GAP - TH) * (1 - k) + (cc - 6.5 - GAP - TH) * k
bo = (5.9 + GAP + TH) * (1 - k) + (cc + 6.5 + GAP + TH) * k
# the toe: the borehole ends in a half-round past the shoe's flat nose (TOE)
HW = 6.5 + GAP + TH
ce = c_new(np.array(TOE))
xe = TOE - 6.0
in_cap = XX > xe
d_end = HW - np.hypot(XX - xe, dn - ce)
metal = (np.abs(dn - cc) < 6.5 + GAP) & (XX <= TOE + .6) & lat
hole = np.where(in_cap, d_end > 0, (dn > to) & (dn < bo))
cem = hole & ~metal & ~((dn > ti) & (dn < bi) & ~in_cap)
start = -(TS - np.pi / 2) * R
cem &= (along > start)
# soft weights: 0.8 px feather at the wall, 0.5 px at the pipe; fade in on the bend over 30 px of path
d_wall = np.where(in_cap, d_end, np.minimum(dn - to, bo - dn))
d_in = np.where(metal | ~lat, 9, 0) * 0 + np.where(in_cap & (XX > TOE + .6), 9, np.minimum(np.abs(dn - ti), np.abs(dn - bi)))
fin = np.clip((along - start) / 30, 0, 1)
wc = cem * np.clip(d_wall / .8 + .5, 0, 1) * np.clip(d_in / .5 + .5, 0, 1) * fin
# texture: grains from the sheath painted on the vertical part, laid along the path
cem_src = np.concatenate([orig[int(615 * K):int(700 * K), int(166 * K):int(175 * K)],
                          orig[int(615 * K):int(700 * K), int(189 * K):int(196 * K)]], axis=1)
tex = synth_texture(cem_src, (int(60 * K), int(1100 * K)), 12000, (3, 6), seed=3)
ct = bil(tex, np.clip(along + 140, 0, 1099), np.clip(dn + 30, 0, 59))
# a round shell: a little darker toward the wall
rr = np.clip(1 - d_wall / TH, 0, 1)
ct = ct * (1 - .14 * rr ** 2)[..., None]
img = img * (1 - wc[..., None]) + ct * wc[..., None]
# the borehole wall: a thin dark line where the cement meets the rock, as on the vertical part
wl = np.clip(1 - np.abs(d_wall) / .9, 0, 1) * (hole | grow(hole, 5)) * fin * (along > start)
img = img * (1 - .5 * wl[..., None])
debug('well_lat', img, (), box=(150, 700, 520, 930), scale=2)
debug('well_toe', img, (), box=(950, 850, 1180, 935), scale=3)


# ---------------- the picture carried on past its edges ----------------
# At 16:9 the painting's 3:2 is too short for the wide shot (the frac tree to the toe in one frame needs a little
# more width than height allows), and the push-in that ends on the lateral needs rock below it (the lateral lies only
# 130 px above the painting's bottom edge). So the painting goes on 32 px to the left, 96 to the right and 48 below.
# Sides: quilted from blocks of the rock beside the edge (each matched to the beds at the edge and to the block above
# it, and joined along the seams of least difference); the sky is mirrored, and so is the ground on the left (the
# frac site's trailers stand just inside the edge there). Below: the shale under the lateral, copied down.
EXL, EXR, EXB = 32, 96, 48
rows = (np.arange(img.shape[0]) + .5) / K
img = quilt_on(img, EXR, (TOE + 15, 1536), keep=np.clip((101 - rows) / 3, 0, 1))
Wr = 1536 + EXR      # the left side, done on the picture flipped: blocks from the rock left of the well (x < 110)
img = quilt_on(img[:, ::-1], EXL, (Wr - 110, Wr), O=12, keep=np.clip((126 - rows) / 3, 0, 1))[:, ::-1]
img, db = carry_on(img.transpose(1, 0, 2), EXB, (60, 100), O=8, align=False)
img = img.transpose(1, 0, 2)
PW, PH = img.shape[1] // K, img.shape[0] // K
debug('well_ext', img, (), box=(0, 0, PW, PH), scale=.25)
print('picture carried on to', PW, 'x', PH, '(shale below copied from %.0f px up)' % db)

save('src/assets/well2x.png', img)

# ---------------- the frac tree ----------------
import tree3d
spr = tree3d.to_sprite(tree3d.render(tree3d.build()), K)
from PIL import Image
Image.fromarray(spr.astype(np.uint8), 'RGBA').save('src/assets/well_tree.png')
TREE = {'x': EXL + XV + tree3d.XA, 'y': SURF - tree3d.YB, 'w': tree3d.XB - tree3d.XA, 'h': tree3d.YB - tree3d.YA}

# ---------------- geometry for the scene (in the widened picture: x + EXL) ----------------
write_geo('well', {
    'pw': PW, 'ph': PH, 'ex': EXL,                            # the picture's size; how far the painting moved right
    'xv': EXL + XV, 'yc': YC, 'R': R, 'bc': (EXL + BC[0], BC[1]), 'toe': EXL + TOE, 'surf': SURF,
    'heel': EXL + BC[0],
    'tree': TREE,                                           # the frac tree sprite (picture px)
    'aq': [0, 176, PW, 240],                                  # the fresh-water layer's box
    'aqHole': [EXL + 118, 176, EXL + 228, 240],               # the cemented casing through it (not water)
    'kmPx': (YC - SURF) / 3.0,
})
print('well ok: toe', TOE, 'depth px', YC - SURF, 'lateral px', TOE - BC[0])
