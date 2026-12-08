"""The pad after the frac (scene 10), made to sit exactly on the pad during it (scene 2's picture, pad2x.png).

pad_after.webp shows the same pad from the same place after the fleet has gone, with the production facility (tank
battery, separator, flare) built where the far row of pumps stood. It was redrawn as a whole, so nothing in it lines up
to the pixel with pad2x: it is 1-2 px off (an affine fit to the desert and the things on the ground that stay), its
ground is new gravel in another tone, its scrub and desert are other bushes, and it has three wellheads where the pad
has four, in other places. So the picture of the pad after is put together here:
- pad_after is warped onto the pad and its colours brought to the pad's (the ground to the ground, the desert to the
  desert);
- the desert and sky above the pad's edges, and the foreground (the office trailer, the pickups, the light tower, the
  cones), stay the pad's own pixels: only what really goes away changes; where the tall equipment (silos, conveyor,
  crane, lubricator) stood against the desert, the pad's own desert is copied in from beside it;
- the wells stay where they are: pad_after's three trees, their skids and flowlines are taken out, and four production
  trees on skids (cut from pad_after's) are set where the pad's four frac trees stand, scaled for their distance;
- the tank battery is taken out too, for the empty pad (pad_e2x.png: the fleet gone, the wells shut in), and kept as a
  layer of its own with new flowlines from the four trees to it (pad_f.png), which is laid on when it is built.
Also: the flame of the flare (its own layer, animated), and the time map of the fleet's departure."""
import json
import numpy as np
from PIL import Image
from common import load, up, save, blur, fblur, grow, shrink, lum, write_geo, debug, bil, K, DBG
from layers import poly_mask, pushpull, save_rgba

P0 = np.asarray(Image.open('src/assets/pad2x.png').convert('RGB'), np.float32)   # the pad during the frac (prepped)
H2, W2 = P0.shape[:2]
B0 = up(load('pad_after'))

# ---------------------------------------------------------------- 1. pad_after warped onto the pad
# x_after = x + dx, y_after = y + dy (picture px), fitted to ~170 patches of desert and of the things that stay
CX = (-0.430, -0.001072, 0.000316)
CY = (-0.267, 0.000157, 0.000103)
yy, xx = np.mgrid[0:H2, 0:W2].astype(np.float32)
xx = (xx + .5) / K; yy = (yy + .5) / K
B = bil(B0, xx + CX[0] + CX[1] * xx + CX[2] * yy, yy + CY[0] + CY[1] * xx + CY[2] * yy)
B = np.asarray(B, np.float32)
print('warped', B.shape)

if DBG:
    save(DBG + '/pa_warped.png', B[::2, ::2])

# ---------------------------------------------------------------- 2. where the pad's own pixels stay
# The seam between the desert (kept) and the pad (pad_after's): a few px above pad_after's fence posts along the left,
# far and right edges, raised over the tank battery and the flare so that what stands up there is in pad_after's part
SEAM = np.array([(0, 384), (265, 295), (305, 285), (600, 286), (975, 289), (984, 266), (1200, 265), (1206, 292),
                 (1300, 296), (1347, 299), (1536, 302)], np.float32)


def above_seam(shape):
    """1 above the seam polyline (the desert and sky), 0 below (the pad), at 2x"""
    poly = [tuple(p) for p in SEAM] + [(1536, 0), (0, 0)]
    return poly_mask(shape, polys=[poly])


# the pad's own equipment that stands up against the desert: there the desert behind comes from pad_after
EQUIP = [
    [(264, 300), (264, 212), (274, 195), (300, 189), (342, 186), (378, 179), (412, 174), (448, 175), (456, 188), (459, 300)],  # silos
    [(474, 302), (500, 262), (517, 232), (536, 223), (563, 226), (570, 242), (564, 268), (551, 302)],                         # conveyor head
    [(1286, 300), (1288, 188), (1298, 166), (1312, 160), (1316, 58), (1314, 44), (1353, 40), (1366, 76), (1442, 300)],         # crane, hook, lubricator
]
# the scrub below the pad's near edge (other bushes in pad_after): the pad's own, from a little above where it starts
SCRUB = [(0, 878), (120, 898), (300, 923), (500, 948), (700, 983), (860, 1024), (0, 1024)]
# small things on the ground that are in both pictures: the two cones by the road
CONES = [[(74, 386), (76, 362), (84, 360), (90, 386)], [(104, 371), (107, 349), (115, 348), (120, 371)]]
# the things that stay in the foreground (also in pad_after, in the same places): the office trailer, the pickups, the
# light tower, the cones; the pad's own pixels with a few px of ground round them, so that they do not change at all
STAY = [
    [(63, 677), (68, 662), (80, 645), (96, 635), (132, 630), (162, 632), (188, 640), (197, 651), (197, 659), (234, 660),
     (254, 668), (255, 690), (248, 706), (234, 717), (214, 725), (182, 730), (118, 731), (93, 726), (89, 712), (94, 693),
     (76, 691), (63, 686)],                                                                                            # pickups
    [(252, 772), (262, 760), (276, 744), (279, 714), (298, 700), (308, 684), (352, 666), (357, 637), (372, 627), (384, 634),
     (392, 648), (404, 645), (412, 637), (472, 637), (500, 628), (514, 629), (522, 640), (536, 630), (552, 630), (558, 646),
     (560, 668), (690, 700), (702, 713), (720, 738), (721, 774), (716, 803), (706, 830), (640, 834), (615, 870), (556, 873),
     (508, 871), (500, 846), (402, 843), (318, 822), (280, 803), (254, 795)],                                          # trailer
    [(830, 742), (836, 712), (848, 703), (944, 703), (948, 716), (946, 812), (962, 840), (962, 870), (950, 880), (842, 880),
     (826, 862), (836, 820)],                                                                                          # light tower
    [(626, 880), (636, 856), (664, 834), (702, 826), (756, 826), (790, 842), (824, 850), (828, 885), (822, 914), (800, 926),
     (650, 926), (628, 910)],                                                                                          # pickup in front
    [(164, 820), (168, 793), (180, 791), (186, 820)], [(205, 799), (209, 772), (220, 771), (226, 799)],
    [(250, 835), (254, 812), (264, 811), (270, 835)], [(713, 790), (716, 766), (726, 765), (730, 790)],                # cones
]

# ---------------------------------------------------------------- 3. colours: pad_after's brought to the pad's
def mean_in(img, rects):
    m = poly_mask(img.shape, rects=rects) > .5
    return img[m].mean(0)
GROUND = [(960, 740, 1530, 1000), (20, 735, 160, 880), (700, 640, 860, 700)]
DESERT = [(0, 112, 270, 280), (470, 112, 1230, 270), (1492, 112, 1536, 280)]
gG = mean_in(P0, GROUND) / mean_in(B, GROUND)
gD = mean_in(P0, DESERT) / mean_in(B, DESERT)
print('gain ground', gG.round(3), 'desert', gD.round(3))
UP = above_seam(P0.shape)
wD = fblur(UP, 6 * K).astype(np.float32)[..., None]
B = B * (gD * wD + gG * (1 - wD))

# ---------------------------------------------------------------- 4. pad_after's own things taken off its pad
# loose outlines, shadows included (the shadows fall to the left and a little towards us)
FAC = [(628, 443), (636, 425), (652, 414), (683, 409), (686, 350), (808, 349), (822, 360), (849, 330), (851, 292), (975, 291),
       (984, 266), (1200, 265), (1211, 300), (1216, 400), (1222, 470), (1214, 507), (1100, 511), (733, 511), (690, 456)]
FLARE = [(1176, 386), (1178, 361), (1234, 355), (1236, 333), (1257, 333), (1258, 186), (1284, 186), (1286, 333),
         (1308, 335), (1313, 381), (1300, 388)]
FLAME = [(1250, 232), (1250, 176), (1316, 176), (1316, 232)]
WELLS = [(1166, 452), (1186, 447), (1286, 445), (1318, 415), (1348, 415), (1360, 440), (1374, 446), (1378, 474),
         (1392, 472), (1412, 497), (1424, 505), (1428, 543), (1446, 545), (1462, 568), (1488, 579), (1496, 638),
         (1494, 650), (1382, 652), (1342, 646), (1262, 642), (1236, 640), (1214, 635), (1212, 618), (1204, 604), (1186, 562),
         (1168, 520),
         (1156, 470)]


def chain_fill(img, mask, dx, dy, known=None):
    """fill the masked pixels column by column, each from the pixel dx to the side and dy above (picture px; dx > 0
    copies from the left, dx < 0 from the right); a masked source was itself filled before, so the copies chain; then
    the fill's low frequencies are bent to meet the surroundings (the difference along a ring outside the mask, where
    `known`, spread inside)"""
    out = img.copy(); m = mask > .5
    sx, sy = int(round(dx * K)), int(round(dy * K))
    cols = np.where(m.any(0))[0]
    if sx < 0: cols = cols[::-1]
    for x in cols:
        ys = np.where(m[:, x])[0]
        out[ys, x] = out[np.clip(ys - sy, 0, H2 - 1), np.clip(x - sx, 0, W2 - 1)]
    # the same copy where the mask is not: compared with the picture there, round the mask
    ring = grow(m, 2 * 6 + 1) & ~m
    if known is not None: ring &= known
    cp = np.zeros_like(img)
    yy_, xx_ = np.where(ring)
    cp[yy_, xx_] = out[np.clip(yy_ - sy, 0, H2 - 1), np.clip(xx_ - sx, 0, W2 - 1)]
    d = np.zeros_like(img); d[ring] = img[ring] - cp[ring]
    corr = pushpull(np.clip(d + 128, 0, 255), ring) - 128
    corr = np.dstack([fblur(corr[..., i], 3 * K) for i in range(3)]).astype(np.float32)
    out[m] += corr[m]
    a = fblur(m.astype(np.float32), 1.2 * K)[..., None]
    return img * (1 - a) + out * a


# the pad's back edge in pad_after (the light band along its fence): its y along x, measured where it shows (left of the
# battery, and right of it to the corner); under the battery it is taken as running on smoothly
YB = np.array([(0, 307.0), (330, 307.5), (500, 310.0), (850, 310.5), (1030, 315.0), (1215, 319.5), (1300, 321.0),
               (1350, 328.0), (1400, 332.0), (1536, 334.0)], np.float32)
yb = lambda x: np.interp(x, YB[:, 0], YB[:, 1]).astype(np.float32)


def shift_fill(img, mask, dx, band=5.0, blend=3.0):
    """fill the masked pixels from dx (picture px) to the left, each column moved up or down so that the pad's back edge
    runs on across the gap; where that source is itself masked, from 2 dx (3 dx, ...): each source weighed by how far
    outside the mask it lies (over `blend` px), so that where one gives way to the next there is no seam. The fill is
    also laid over `band` px of the picture round the mask, fading out, and its low frequencies are bent to meet the
    picture there."""
    m = mask > .5
    Ms = fblur(m.astype(np.float32), blend * K).astype(np.float32)
    reg = grow(m, 2 * int(round(band * K)) + 1)
    ys, xs = np.where(reg)
    x_ = ((xs + .5) / K).astype(np.float32); y_ = ((ys + .5) / K).astype(np.float32)
    acc = np.zeros((len(xs), 3), np.float32); left = np.ones(len(xs), np.float32)
    for k in (1, 2, 3, 4, 5):
        sx = x_ - k * dx; sy = y_ - (yb(x_) - yb(sx))
        v = np.clip(1 - 2.2 * bil(Ms, sx, sy), 0, 1) * (sx > 2)
        w = left * v if k < 5 else left
        acc += bil(img, sx, sy) * w[:, None]; left = left - w
    fill = img.copy(); fill[ys, xs] = acc
    # its low frequencies: the difference from the picture over the band round the mask, spread inside
    ring = reg & ~grow(m, 3)
    d = np.zeros_like(img); d[ring] = img[ring] - fill[ring]
    corr = pushpull(np.clip(d + 128, 0, 255), ring) - 128
    corr = np.dstack([fblur(corr[..., i], 3 * K) for i in range(3)]).astype(np.float32)
    fill[reg] += corr[reg]
    a = np.clip(2 * fblur(m.astype(np.float32), .5 * band * K), 0, 1)[..., None]
    return img * (1 - a) + fill * a


# the cable on the ground from the battery's tank to the flare's skid (it goes with them)
CABLE = [(1178, 397.5), (1200, 397.5), (1218, 393.5), (1236, 388.5), (1250, 385), (1262, 380), (1272, 375.5), (1300, 376.5),
         (1300, 385.5), (1272, 383), (1262, 388), (1250, 393), (1236, 396.5), (1218, 401.5), (1200, 405.5), (1178, 406)]
Mfac = poly_mask(B.shape, polys=[FAC])
Mflare = np.maximum(poly_mask(B.shape, polys=[FLARE]), poly_mask(B.shape, polys=[CABLE]))
Mflame = poly_mask(B.shape, polys=[FLAME])
Mwell = poly_mask(B.shape, polys=[WELLS])
Bc = shift_fill(B, np.maximum(Mfac, Mflare), 200)    # from the part of the back edge with no fence posts
Bc = chain_fill(Bc, Mwell, 560, 7)
# the flame, against the desert: rows filled from either side
from common import fill_lines
fill_lines(Bc, Mflame > .5, (1240, 170, 1326, 240), axis=1, off=3)
if DBG:
    save(DBG + '/pa_clean.png', Bc[::2, ::2])

# ---------------------------------------------------------------- 5. the pad's own desert, without its tall equipment
UPb = UP > .5
Pbg = P0.copy()
Pbg = chain_fill(Pbg, poly_mask(P0.shape, polys=[EQUIP[0]]), 205, 0, known=UPb)     # silos: from the left
Pbg = chain_fill(Pbg, poly_mask(P0.shape, polys=[EQUIP[1]]), -125, 0, known=UPb)    # conveyor head: from the right
Pbg = chain_fill(Pbg, poly_mask(P0.shape, polys=[EQUIP[2]]), 175, 0, known=UPb)     # crane and lubricator: from the left

# ---------------------------------------------------------------- 6. four production trees where the four frac trees stand
HZ = 100.0                    # the horizon (picture px): sizes on the ground go as the height below it
# pad_after's trees: the point where each stands on its skid (on its axis), the end of its left wing (the flowline's),
# and an outline of tree, skid and shadow
T_SRC = {
    1: dict(base=(1333.3, 479.2), wing=(1310.0, 464.5), band=(1268, 459, 1308.5, 469),
            poly=[(1272, 492), (1274, 471), (1290, 446), (1320, 445), (1320, 438), (1326, 436), (1327, 419), (1340, 419),
                  (1341, 436), (1355, 438), (1356, 445), (1371, 446), (1376, 489), (1370, 492)]),
    2: dict(base=(1378.6, 543.2), wing=(1359.5, 527.0), band=(1306, 520, 1358, 531),
            poly=[(1310, 558), (1312, 536), (1331, 506), (1364, 505), (1364, 497), (1371, 495), (1372, 475), (1386, 475),
                  (1387, 495), (1405, 497), (1406, 505), (1421, 506), (1427, 552), (1420, 556)]),
    3: dict(base=(1431.0, 626.0), wing=(1400.0, 605.5), band=(1340, 598, 1398.5, 612),
            poly=[(1343, 645), (1346, 613), (1374, 582), (1413, 581), (1413, 571), (1420, 569), (1422, 545), (1440, 545),
                  (1442, 569), (1461, 571), (1462, 581), (1486, 582), (1493, 640), (1480, 646)]),
}
# the pad's four wells: the axis of each frac tree, and where a tree on the ground there stands (a little below where
# the frac tree comes through its platform's deck); which of pad_after's trees goes there
WELLS_AT = [((1303.3, 477.5), 1), ((1346.0, 523.0), 2), ((1394.3, 572.0), 2), ((1457.0, 642.0), 3)]

Tsrc = B.copy()
for k, d in T_SRC.items():   # the old flowlines' ends, over the skids, taken off the sprites
    x0, y0, x1, y1 = d['band']
    fill_lines(Tsrc, poly_mask(B.shape, rects=[d['band']]) > .5, (x0 - 2, y0 - 12, x1 + 2, y1 + 12), axis=0, off=2)


def paste(dst, src, poly, a_src, a_dst, s, feather=.5):
    """the part of src inside poly, scaled by s about the point a_src and put with that point at a_dst"""
    P = (np.array(poly, np.float32) - a_src) * s + a_dst
    X0, Y0 = [int(np.floor(v * K)) - 4 for v in P.min(0)]
    X1, Y1 = [int(np.ceil(v * K)) + 4 for v in P.max(0)]
    ys, xs = np.mgrid[Y0:Y1, X0:X1].astype(np.float32)
    sxp = ((xs + .5) / K - a_dst[0]) / s + a_src[0]; syp = ((ys + .5) / K - a_dst[1]) / s + a_src[1]
    m = poly_mask(src.shape, polys=[poly], feather=feather * K)
    al = bil(m, sxp, syp)[..., None]
    dst[Y0:Y1, X0:X1] = dst[Y0:Y1, X0:X1] * (1 - al) + bil(src, sxp, syp) * al


Ew = Bc.copy()
WING = []
for (ax, ay), k in WELLS_AT:
    d = T_SRC[k]; s = (ay - HZ) / (d['base'][1] - HZ)
    paste(Ew, Tsrc, d['poly'], np.array(d['base']), np.array((ax, ay)), s)
    WING.append((ax + (d['wing'][0] - d['base'][0]) * s, ay + (d['wing'][1] - d['base'][1]) * s, s))
print('wings', [tuple(round(v, 1) for v in w) for w in WING])

# ---------------------------------------------------------------- 7. the empty pad: pad_after's pad, the pad's desert and the things that stay
keep = np.maximum(fblur(UP, 1.5 * K), poly_mask(P0.shape, polys=CONES + STAY, feather=1.2 * K))
keep = np.maximum(keep, poly_mask(P0.shape, polys=[SCRUB], feather=3 * K))
keep = np.clip(keep, 0, 1)[..., None]
E = Ew * (1 - keep) + Pbg * keep
# the ends of the cables that ran from the tank to the trailer, left in the pad's own pixels round the pickups and the
# trailer (the cables went with the tank): the ground from 14 px above them
STUBS = [[(152, 628), (170, 630), (194, 638), (194, 643), (178, 644), (164, 638), (152, 634)],
         [(203, 659), (216, 659), (216, 673.5), (204, 673.5)],
         [(316, 676), (340, 671), (343, 678), (331, 688), (318, 689)]]
ms = fblur(poly_mask(P0.shape, polys=STUBS), .5 * K)[..., None]
E = E * (1 - ms) + np.roll(E, int(14 * K), axis=0) * ms
save('src/assets/pad_e2x.png', E)
if DBG:
    save(DBG + '/pa_E.png', E[::2, ::2])

# ---------------------------------------------------------------- 8. the tank battery, the flare and the new flowlines (laid on when built)
# The flowlines are drawn the way pad_after draws its own: a pipe ~4 px thick (at y 463) on posts ~18 px high, lit from
# the upper right (bright top, dark warm underside), its shadow on the ground (-0.78 h, +h) from it, the posts' shadows
# running left from their feet. The header follows pad_after's header (it comes out of the battery at J); branches
# 2-4 leave it at the height of the trees' wings; branch 1 is pad_after's own as far as the battery's edge.
FBOX = (600, 170, 1520, 680)
X0, Y0, X1, Y1 = [int(v * K) for v in FBOX]
fh, fw = Y1 - Y0, X1 - X0
fy, fx = np.mgrid[0:fh, 0:fw].astype(np.float32)
fx = (fx + .5) / K + FBOX[0]; fy = (fy + .5) / K + FBOX[1]


def crop(a): return a[Y0:Y1, X0:X1]


cut = poly_mask(B.shape, polys=[[(1181, 452), (1240, 452), (1240, 530), (1181, 530)]])
STACK = [(1264.6, 224), (1276.4, 224), (1276.8, 300), (1264.2, 300)]
FLARE_LOW = [(1176, 386), (1178, 361), (1234, 355), (1236, 333), (1257, 333), (1260, 298), (1282, 298), (1286, 333),
             (1308, 335), (1313, 381), (1300, 388)]
aF = np.maximum(crop(poly_mask(B.shape, polys=[FAC], feather=.6 * K)), crop(poly_mask(B.shape, polys=[STACK], feather=.35 * K)))
aF = np.maximum(aF, crop(poly_mask(B.shape, polys=[FLARE_LOW], feather=.6 * K)))
colF = crop(B).copy()
# the cable: only its dark, keyed off the ground round it (what the fill left there), and unmixed from that ground
Gb = fblur(Bc, 3 * K)
ac = np.clip((lum(Gb) - lum(B) - 10) / 35, 0, 1) * poly_mask(B.shape, polys=[CABLE], feather=.5 * K)
ac = crop(ac).astype(np.float32)
cc = (colF - (1 - ac[..., None]) * crop(Gb)) / np.maximum(ac, .05)[..., None]
colF = np.where((ac > aF)[..., None], np.clip(cc, 0, 255), colF)
aF = np.maximum(aF, ac)
Mfac_c = crop(poly_mask(B.shape, polys=[FAC, FLARE_LOW]))

HP = lambda y: 18.0 * (y - HZ) / 370.0      # pipe centre above the ground (screen px)
DP = lambda y: 4.1 * (y - HZ) / 363.0       # pipe diameter
SHX = -.78                                  # shadow offset per px of height
KEYS = np.array([[-1.0, 196, 195, 197], [-.5, 236, 235, 237], [.05, 228, 227, 229], [.45, 146, 142, 141], [1.0, 80, 70, 64]], np.float32)


def seg_dist(x0, y0, x1, y1):
    tx, ty = x1 - x0, y1 - y0; L = np.hypot(tx, ty); tx /= L; ty /= L
    nx, ny = (ty, -tx) if -tx < 0 or (tx == 0) else (-ty, tx)        # the normal towards the light (up / right)
    if ny > 0 or (ny == 0 and nx < 0): nx, ny = -nx, -ny
    vx, vy = fx - x0, fy - y0
    return vx * tx + vy * ty, vx * nx + vy * ny, L


shadow = np.zeros((fh, fw), np.float32)
pipe_a = np.zeros((fh, fw), np.float32); pipe_c = np.zeros((fh, fw, 3), np.float32)


def put_pipe(x0, y0, x1, y1, cap0=True, cap1=True):
    al, ac, L = seg_dist(x0, y0, x1, y1)
    ym = fy                                                   # depth from the screen row (pipes are thin)
    r = DP(ym) / 2
    cov = np.clip(.5 + (r - np.abs(ac)) * K, 0, 1)
    e0 = np.clip(.5 + al * K, 0, 1) if cap0 else (al > -r * 1.2).astype(np.float32)
    e1 = np.clip(.5 + (L - al) * K, 0, 1) if cap1 else (al < L + r * 1.2).astype(np.float32)
    a = cov * e0 * e1
    u = np.clip(-ac / np.maximum(r, .5), -1, 1)
    col = np.dstack([np.interp(u, KEYS[:, 0], KEYS[:, i]) for i in (1, 2, 3)])
    sel = a > pipe_a
    pipe_c[sel] = col[sel]; np.maximum(pipe_a, a, out=pipe_a)
    # its shadow on the ground
    h0, h1 = HP(y0), HP(y1)
    sx0, sy0, sx1, sy1 = x0 + SHX * h0, y0 + h0, x1 + SHX * h1, y1 + h1
    al, ac, L2 = seg_dist(sx0, sy0, sx1, sy1)
    rs = DP((sy0 + sy1) / 2 - (h0 + h1) / 2) * .48
    s = np.clip(.5 + (rs - np.abs(ac)) * K * .7, 0, 1) * np.clip(.5 + al * K, 0, 1) * np.clip(.5 + (L2 - al) * K, 0, 1)
    np.maximum(shadow, s * .5, out=shadow)


def put_post(x, yp):
    """a pipe stand under the pipe at (x, yp): post down to the ground, its foot, its shadow to the left"""
    h, r = HP(yp), DP(yp) / 2
    yf = yp + h
    w = .55 * (yp - HZ) / 363 + .25
    inx = np.abs(fx - x)
    a = np.clip(.5 + (w - inx) * K, 0, 1) * np.clip(.5 + (fy - (yp + r * .6)) * K, 0, 1) * np.clip(.5 + (yf - fy) * K, 0, 1)
    lit = np.clip((fx - x) / w * .5 + .5, 0, 1)[..., None]
    col = np.array([92, 92, 98], np.float32) * (1 - lit) + np.array([168, 168, 174], np.float32) * lit
    foot = np.clip(.5 + (w * 2.2 - inx) * K, 0, 1) * np.clip(.5 + (.9 - np.abs(fy - yf + .4)) * K, 0, 1)
    a2 = np.maximum(a, foot)
    col = np.where((foot > a)[..., None], np.array([70, 70, 74], np.float32), col)
    sel = a2 > pipe_a
    pipe_c[sel] = col[sel]; np.maximum(pipe_a, a2, out=pipe_a)
    s = np.clip(.5 + (w * .9 - np.abs(fy - yf)) * K, 0, 1) * np.clip(.5 + (x - fx) * K, 0, 1) * np.clip(.5 + (fx - (x + SHX * h)) * K, 0, 1)
    np.maximum(shadow, s * .5, out=shadow)


J = (1178.0, 464.0); TH = (.472, .881)
xh = lambda y: J[0] + TH[0] / TH[1] * (y - J[1])
yb = WING[3][1]
put_pipe(xh(494), 494, xh(yb), yb, cap0=False)                           # the header (pad_after's own above y 494)
for k in (1, 2, 3):
    wx, wy, sc = WING[k]
    put_pipe(xh(wy), wy, wx + .6, wy)                                     # branches 2-4, into the wing valves
put_pipe(1214, WING[0][1], WING[0][0] + .6, WING[0][1], cap0=False)     # branch 1, from the battery's edge
# fittings: tees and the elbow at the bottom, a little fatter than the pipe
for k in (1, 2, 3):
    y = WING[k][1]; x = xh(y); r = DP(y) * .68
    d2 = (fx - x) ** 2 + (fy - y) ** 2
    a = np.clip(.5 + (r - np.sqrt(d2)) * K, 0, 1)
    u = np.clip((fy - y) / r - (fx - x) / r * .3, -1, 1)
    col = np.dstack([np.interp(u, KEYS[:, 0], KEYS[:, i]) for i in (1, 2, 3)])
    sel = a > pipe_a * .999
    pipe_c[sel] = col[sel]; np.maximum(pipe_a, a, out=pipe_a)
# pipe stands: near the header on each branch and then every ~38 px (scaled), on the header between the branches
for k in range(4):
    wx, wy, sc = WING[k]
    x = (1214 if k == 0 else xh(wy)) + 16 * (wy - HZ) / 370
    while x < wx - 16 * (wy - HZ) / 370:
        put_post(x, wy); x += 38 * (wy - HZ) / 370
for y in (528, 584):
    put_post(xh(y), y)
put_post(xh(yb) + 5, yb)

# the battery's own shadows are in its pixels; the pipes' shadows only on the ground round it. Two layers, as they
# come in turn: the battery (with the flare and the cable), then the flowlines from the wells with their stands and
# shadows (the shadow is black at its strength)
shadow *= 1 - Mfac_c
rgba = np.dstack([np.clip(colF, 0, 255) * (aF > 0)[..., None], np.clip(aF * 255, 0, 255)]).astype(np.uint8)
Image.fromarray(rgba, 'RGBA').save('src/assets/pad_f.png')
gF = {'x': FBOX[0], 'y': FBOX[1], 'w': (X1 - X0) / K, 'h': (Y1 - Y0) / K}
aL = pipe_a + shadow * (1 - pipe_a)
cL = pipe_c * (pipe_a / np.maximum(aL, 1e-4))[..., None]
ys, xs = np.nonzero(aL > 1 / 255)
bx0, by0 = (xs.min() // K - 1) * K, (ys.min() // K - 1) * K
bx1, by1 = (xs.max() // K + 2) * K, (ys.max() // K + 2) * K
rgba = np.dstack([np.clip(cL, 0, 255), np.clip(aL * 255, 0, 255)]).astype(np.uint8)[by0:by1, bx0:bx1]
Image.fromarray(rgba, 'RGBA').save('src/assets/pad_fl.png')
gL = {'x': FBOX[0] + bx0 / K, 'y': FBOX[1] + by0 / K, 'w': (bx1 - bx0) / K, 'h': (by1 - by0) / K}
print('flowlines box', gL)
if DBG:
    Fv = crop(E) * (1 - aF[..., None]) + colF * aF[..., None]
    Fv = Fv * (1 - aL[..., None]) + cL * aL[..., None]
    save(DBG + '/pa_F.png', Fv)

# ---------------------------------------------------------------- 9. the flare's flame, on its own (it is animated)
# keyed from the picture by its colour (bright, red well above blue; or the white-hot core), and unmixed from the
# desert behind it (the row-filled desert of the clean picture) so that its edges carry no desert
FLB = (1250, 176, 1316, 234)
x0, y0, x1, y1 = [int(v * K) for v in FLB]
C = B[y0:y1, x0:x1]; BG = Bc[y0:y1, x0:x1]
R_, G_, B_ = C[..., 0], C[..., 1], C[..., 2]
a1 = np.clip((R_ - 205) / 30, 0, 1) * np.clip((R_ - B_ - 40) / 50, 0, 1)
a2 = np.clip((G_ - 185) / 35, 0, 1) * np.clip((R_ - 232) / 18, 0, 1)
fa = np.maximum(a1, a2)
fa = np.clip(np.maximum(fa, blur(fa, .9) * 1.15), 0, 1)
fa[(np.mgrid[0:y1 - y0, 0:x1 - x0][0] / K + FLB[1]) > 227.5] = 0      # not the stack's own top
fc = np.where(fa[..., None] > .04, (C - (1 - fa[..., None]) * BG) / np.maximum(fa[..., None], .04), C)
fc = np.clip(fc, 0, 255)
rgba = np.dstack([fc, fa * 255]).astype(np.uint8)
Image.fromarray(rgba, 'RGBA').save('src/assets/pad_flame.png')
gFl = {'x': FLB[0], 'y': FLB[1], 'w': (x1 - x0) / K, 'h': (y1 - y0) / K}
print('flame alpha sum', round(float(fa.sum()) / K / K, 1), 'px')

write_geo('after', {
    'f': gF, 'fl': gL, 'flame': gFl,
    'tip': [1270.6, 226.0],                       # the top of the flare stack, where the flame stands
    'stackBase': 372.0,
    'wells': [[round(a[0], 1), round(a[1], 1)] for a, _ in WELLS_AT],
    'wing': [[round(w[0], 1), round(w[1], 1)] for w in WING],
    # where the air shimmers over the hot vessels: the separator, the heater-treater
    'hot': [[868, 416, 1052, 470], [1104, 380, 1136, 462]],
})
if DBG:
    o = Bc[y0:y1, x0:x1] * (1 - fa[..., None]) + fc * fa[..., None]
    save(DBG + '/pa_flame.png', np.repeat(np.repeat(o, 4, 0), 4, 1))
print('after ok')
