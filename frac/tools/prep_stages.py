"""Scene 9 (stage after stage, the drill-out, the flowback) on the well picture: geo.stages.

The scene shows the production casing cut open along its length (its front half taken away), from just below the
last casing shoe in the vertical, round the bend and along the lateral to the float collar, so that what is inside
shows: the plugs, the coiled tubing and its mill, the flow. The cut must cover the painted pipe exactly, so this
measures where the painted pipe's edges are along that path: at every half pixel of the path, the brightness across
it (averaged a little along it, which smooths the cement's speckle but keeps the pipe's dark rim) is followed in from
the cement on either side until it drops into the rim. The pipe is not drawn the same width all the way (8 px in the
vertical, 11 on the bend, 13 along the lateral past the joint at x 413), and not quite on the nominal path.
Writes the path (x, y, normal, the two edges as offsets along the normal) every 1 px of its length."""
import json
import numpy as np
from PIL import Image, ImageDraw
from common import K, bil, write_geo, DBG

img = np.asarray(Image.open('src/assets/well2x.png').convert('RGB'), np.float32)
Lm = img.mean(2)[..., None]
g = json.load(open('src/geo/well.json'))
XV, YC, R = g['xv'], g['yc'], g['R']
BCX, BCY = g['bc']
Y0 = 620.0          # the cut's upper end: in the vertical, a little below the last casing shoe (y ~606)
XEND = 1062.0       # its lower end: the float collar (the shoe track runs on from there to the toe)


def nominal(s):
    """point, tangent at arc length s along the nominal path (down the vertical, round the bend, along the lateral)"""
    lv, la = BCY - Y0, R * np.pi / 2
    if s <= lv: return (XV, Y0 + s), (0.0, 1.0)
    if s <= lv + la:
        th = np.pi - (s - lv) / R
        return (BCX + R * np.cos(th), BCY + R * np.sin(th)), (np.sin(th), -np.cos(th))
    return (BCX + (s - lv - la), YC), (1.0, 0.0)


LV, LA = BCY - Y0, R * np.pi / 2
LTOT = LV + LA + (XEND - BCX)
ss = np.arange(0, LTOT + 1e-6, .5)
D = np.arange(-9.5, 9.501, .1)
U = np.arange(-2, 2.001, .5)
em, ep, pts, nrm = [], [], [], []
THR = 85.0
for s in ss:
    (x, y), (tx, ty) = nominal(s)
    nx, ny = -ty, tx                                    # + = outer side of the bend: left in the vertical, down on the lateral
    prof = np.zeros(len(D))
    for u in U:
        (x2, y2), (tx2, ty2) = nominal(np.clip(s + u, 0, LTOT))
        prof += bil(Lm, x2 + D * -ty2, y2 + D * tx2)[:, 0]
    prof /= len(U)
    # from either side, in from the first bright (cement) sample to the first dark one (the rim)
    h = len(D) // 2
    a0 = np.argmax(prof[:h] >= THR); i0 = a0 + np.argmax(prof[a0:h] < THR)
    rv = prof[::-1]; a1 = np.argmax(rv[:h] >= THR); i1 = len(D) - 1 - (a1 + np.argmax(rv[a1:h] < THR))

    # sub-sample crossing on each side
    def cross(i, j):
        a, b = prof[i], prof[j]
        return D[i] + (D[j] - D[i]) * (a - THR) / (a - b) if a != b else D[j]
    em.append(cross(i0 - 1, i0) if i0 > 0 else D[0])
    ep.append(cross(i1 + 1, i1) if i1 < len(D) - 1 else D[-1])
    pts.append((x, y)); nrm.append((nx, ny))
em, ep = np.array(em), np.array(ep)


def med(a, w):
    p = np.pad(a, w // 2, mode='edge')
    return np.array([np.median(p[i:i + w]) for i in range(len(a))])


def gsm(a, s):
    r = int(3 * s); k = np.exp(-np.arange(-r, r + 1) ** 2 / (2 * s * s)); k /= k.sum()
    return np.convolve(np.pad(a, r, mode='edge'), k, mode='valid')


# a dark fleck in the cement can stop the search early: points far off the run of their neighbours are put back on it
def clean(e):
    m = med(e, 41); e = np.where(np.abs(e - m) > 1.0, m, e)
    return gsm(med(e, 9), 1.2)
ems, eps = clean(em), clean(ep)
print('edges (outer side +):')
for s in [0, 60, 120, LV, LV + LA * .5, LV + LA, LV + LA + 40, LV + LA + 70, LV + LA + 200, LV + LA + 400, LV + LA + 600, LTOT - 5]:
    i = int(round(s / .5)); print('  s %6.1f at (%6.1f,%6.1f): %5.2f .. %5.2f  (width %.2f, centre %+.2f)' % (s, *pts[i], ems[i], eps[i], eps[i] - ems[i], (eps[i] + ems[i]) / 2))

# every 1 px of the path
sel = np.arange(0, len(ss), 2)
path = [[round(pts[i][0], 2), round(pts[i][1], 2), round(nrm[i][0], 4), round(nrm[i][1], 4), round(ems[i], 2), round(eps[i], 2)] for i in sel]
write_geo('stages', {'path': path, 'y0': Y0, 'xEnd': XEND, 'sHeel': LV + LA, 'sBend': LV})

if DBG:
    import os
    def show(box, sc, name):
        x0, y0, x1, y1 = box
        im = Image.fromarray(img[int(y0 * K):int(y1 * K), int(x0 * K):int(x1 * K)].astype(np.uint8)).resize((int((x1 - x0) * sc), int((y1 - y0) * sc)), Image.LANCZOS)
        d = ImageDraw.Draw(im)
        for e, col in ((ems, (255, 60, 60)), (eps, (60, 255, 60))):
            q = [((pts[i][0] + nrm[i][0] * e[i] - x0) * sc, (pts[i][1] + nrm[i][1] * e[i] - y0) * sc) for i in range(len(ss)) if x0 - 5 < pts[i][0] < x1 + 5 and y0 - 5 < pts[i][1] < y1 + 5]
            if len(q) > 1: d.line(q, fill=col, width=1)
        im.save(os.path.join(DBG, name + '.png'))
    show((195, 600, 240, 680), 10, 'st_vert')
    show((200, 740, 300, 860), 6, 'st_bend')
    show((290, 860, 440, 925), 6, 'st_heel')
    show((640, 870, 760, 915), 8, 'st_mid')
    show((1000, 870, 1080, 915), 8, 'st_toe')
