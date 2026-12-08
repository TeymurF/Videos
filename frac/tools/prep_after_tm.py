"""Scene 10: the frac fleet leaves the pad, as a time-lapse. Writes the time at which each bit of the pad picture
turns into the empty pad (pad_e), as a map of 1536 x 1024 (half of pad2x.png): src/assets/pad_tm.png, red = time in
hundredths of a second of the scene, green = how long it takes, in hundredths.

The fleet goes away in groups of things that belong together (and are joined: the pumps with their hoses, the
missile with its iron), each all at once, so that no truck is ever cut in two. Only one photograph of the pad
exists: what one thing hides behind it is not in it. So a thing may only go when everything it stands in front of
has gone (else the empty pad would show through the thing behind): the groups go from the back of the pad to the
front where they overlap (the van before the lubricator in front of it, the silos before the blender and the tank,
the pumps before the missile and its iron), and a group drawn later below wins where outlines touch, so the
outlines need only be exact where a group touches one that stays longer. The bare ground between the groups changes
at a time spread smoothly from theirs."""
import numpy as np
from PIL import Image, ImageDraw
from common import fblur, write_geo, DBG

S = 1                                 # picture px per cell of the map
WM, HM = 1536 // S, 1024 // S
T_GROUND = .3                         # how long the bare ground takes to change

# (name, time, fade, polygons in picture px), drawn in this order
GROUPS = [
    ('iron', 1.15, .18, [   # the treating iron from the missile to the wells: the main line, the header, the branches
        [(845, 586), (1100, 592), (1110, 445), (1180, 438), (1292, 442), (1305, 470), (1335, 495), (1352, 520),
         (1382, 548), (1402, 575), (1440, 610), (1452, 652), (1300, 657), (1250, 652), (850, 648)]]),
    ('pumpsR', .85, .18, [  # the right row of eight pumps, with their hoses to the missile and their shadows;
        [(868, 322), (884, 312), (900, 302), (950, 297), (1000, 292), (1036, 296), (1046, 316), (1062, 330), (1076, 353),
         (1094, 378), (1108, 405), (1119, 435), (1118, 452), (1117, 466), (1131, 469), (1133, 494), (1150, 506),
         (1166, 523), (1181, 545), (1184, 570), (1183, 602), (1060, 604), (950, 599), (858, 596), (862, 480),
         (869, 460), (871, 345)],
        # the two lines that come out from behind the row to the manifold (behind the trucks, so they cannot stay when
        # the trucks go): taken off at their unions, with their shadows
        [(1112, 450), (1159, 450), (1159, 466), (1147, 466), (1147, 477), (1112, 477)],
        [(1126, 479), (1167, 479), (1167, 494), (1155, 494), (1155, 505), (1126, 505)]]),
    ('pumpsL', 1.00, .18, [  # the left row
        [(812, 318), (790, 306), (760, 296), (720, 286), (690, 283), (672, 287), (656, 302), (640, 317), (628, 331),
         (612, 348), (598, 362), (584, 377), (570, 392), (557, 406), (543, 419), (527, 433), (512, 449), (500, 461),
         (487, 470), (478, 488), (470, 504), (455, 520), (438, 545), (428, 565), (424, 590), (430, 609), (520, 611),
         (640, 611), (758, 610), (762, 572), (772, 560), (774, 500), (778, 480), (786, 470), (788, 398), (806, 395),
         (808, 340)]]),
    ('missile', 1.15, .18, [  # the missile, its walkway and fittings (the hoses' unions on it go with it)
        [(806, 395), (808, 340), (812, 318), (845, 314), (872, 325), (875, 345), (871, 460), (866, 480), (862, 584),
         (858, 596), (870, 600), (876, 642), (758, 646), (752, 610), (758, 610), (762, 572), (772, 560), (774, 500),
         (778, 480), (786, 470), (788, 398)]]),
    ('van', .40, .18, [     # the wireline truck (its wire goes with it), and the small loader
        [(1130, 410), (1134, 385), (1144, 362), (1176, 342), (1182, 312), (1207, 308), (1213, 329), (1300, 329),
         (1319, 334), (1319, 382), (1316, 386), (1297, 386), (1297, 404), (1240, 409), (1130, 412)],
        [(1082, 362), (1085, 334), (1104, 332), (1113, 345), (1114, 362)]]),
    ('crane', .55, .18, [   # the lubricator on well 1, exactly (the truck's end shows either side of its tube), with the
        # hook and the load lines; the crane, its crew and the ground round it
        # (where the truck's box is right behind the tube, y 345..386, to the tube's own edges: pixels 1303..1311)
        [(1297, 397), (1297, 387), (1303, 387), (1303, 345), (1301, 340), (1301, 326), (1298, 300), (1301, 220),
         (1304, 190), (1306, 165), (1313, 150), (1314, 70), (1316, 44), (1330, 44), (1326, 150), (1318, 165),
         (1316, 200), (1315, 300), (1314, 326), (1314, 340), (1311, 345), (1311, 387), (1317, 387), (1317, 397)],
        [(1330, 44), (1356, 40), (1364, 66), (1380, 130), (1405, 230), (1425, 290), (1445, 345), (1452, 362),
         (1488, 372), (1494, 420), (1490, 450), (1470, 452), (1410, 448), (1370, 446), (1338, 440), (1328, 420),
         (1325, 398), (1318, 397), (1318, 384), (1321, 380), (1321, 300), (1326, 150)]]),
    ('sand', .70, .18, [    # the silos, the sand pile, the conveyor, the sand bin and the units by it
        [(140, 402), (138, 360), (165, 335), (215, 318), (262, 300), (266, 210), (275, 190), (300, 182), (342, 180),
         (378, 172), (412, 168), (450, 170), (462, 192), (463, 232), (498, 228), (520, 215), (545, 212), (562, 226),
         (568, 248), (560, 276), (600, 282), (612, 300), (630, 322), (628, 342), (608, 350), (606, 376), (562, 395),
         (528, 400), (420, 405), (412, 428), (345, 428), (330, 410), (300, 412), (200, 412)]]),
    ('blender', 1.30, .18, [  # the tank, the blender, the hydration unit and the transfer pump, their hoses, the boxes
        [(0, 412), (45, 392), (85, 392), (120, 396), (300, 396), (318, 396), (330, 404), (345, 404), (358, 382),
         (370, 372), (392, 372), (402, 382), (408, 400), (418, 398), (420, 392), (482, 386), (528, 388), (533, 420), (528, 446), (500, 452), (470, 458), (462, 470),
         (460, 497), (430, 502), (420, 520), (370, 550), (352, 572), (318, 576), (300, 600), (160, 604), (30, 604),
         (0, 612)]]),
    ('wells', 1.45, .18, [  # the frac trees become the production trees; the barriers round them go
        [(1297, 397), (1326, 397), (1328, 430), (1346, 432), (1348, 488), (1340, 494), (1252, 494), (1246, 470),
         (1250, 428), (1280, 425), (1281, 404), (1297, 404)],
        [(1336, 420), (1360, 420), (1362, 445), (1378, 446), (1380, 475), (1392, 480), (1394, 538), (1384, 542),
         (1282, 542), (1276, 520), (1278, 470), (1298, 455), (1334, 448)],
        [(1382, 460), (1404, 460), (1406, 492), (1432, 492), (1434, 525), (1454, 530), (1456, 598), (1440, 604),
         (1326, 604), (1320, 580), (1324, 545), (1345, 525), (1378, 495)],
        [(1446, 515), (1470, 515), (1474, 545), (1500, 548), (1502, 580), (1530, 595), (1534, 685), (1400, 690),
         (1370, 680), (1362, 640), (1370, 600), (1398, 590), (1440, 560)],
        [(1478, 428), (1520, 425), (1536, 440), (1536, 470), (1480, 468)],
        [(1512, 585), (1536, 582), (1536, 632), (1514, 632)],
        [(1262, 648), (1300, 652), (1536, 680), (1536, 712), (1300, 712), (1262, 700)]]),
]

idx = Image.new('L', (WM, HM), 0)
d = ImageDraw.Draw(idx)
for i, (name, t, f, polys) in enumerate(GROUPS):
    for p in polys:
        d.polygon([(x / S, y / S) for x, y in p], fill=i + 1)
idx = np.asarray(idx).copy()
names = [g[0] for g in GROUPS]

# Below the right row the iron line runs in front of the trucks' wheels and the shadow under them: down each column,
# from a little above the pipe, the pixels go with the pumps until the pipe begins (its pink highlight, then its red:
# red well above green for three rows running; the row before is the highlight's soft edge) and with the iron from
# there. Where no such run is found (a silver union on the pipe) the neighbours' edge is used.
Pp = np.asarray(Image.open('src/assets/pad2x.png').convert('RGB').resize((1536, 1024), Image.BOX), np.float32)
red = (Pp[..., 0] - Pp[..., 1]) > 58
X0P, X1P = 853, 1186
top = np.full(X1P - X0P, np.nan)
for x in range(X0P, X1P):
    yt = 597 + .0386 * (x - 850)
    for y in range(int(yt) - 6, int(yt) + 7):
        if red[y, x] and red[y + 1, x] and red[y + 2, x]:
            top[x - X0P] = y - 1; break
ok = ~np.isnan(top)
top = np.interp(np.arange(len(top)), np.nonzero(ok)[0], top[ok])
top = np.array([np.median(top[max(0, i - 2):i + 3]) for i in range(len(top))])
iR, iI = names.index('pumpsR') + 1, names.index('iron') + 1
for x in range(X0P, X1P):
    yt = 597 + .0386 * (x - 850); ys = int(round(top[x - X0P]))
    idx[int(yt) - 12:ys, x] = iR; idx[ys:int(yt) + 9, x] = iI
print('pipe under the right row: top edge %.1f..%.1f, %d of %d columns found' % (top.min(), top.max(), ok.sum(), len(ok)))
Tg = np.array([0] + [g[1] for g in GROUPS], np.float32)
Fg = np.array([T_GROUND] + [g[2] for g in GROUPS], np.float32)
known = idx > 0
T = Tg[idx]


def spread(v, known):
    """fill the unknown cells with a smooth multi-scale interpolation of the known ones"""
    pyr, cur, cw = [], v * known, known.astype(np.float32)
    while min(cur.shape) > 2:
        pyr.append((cur, cw))
        h2, w2 = cur.shape[0] // 2, cur.shape[1] // 2
        cur = cur[:h2 * 2, :w2 * 2].reshape(h2, 2, w2, 2).sum(axis=(1, 3))
        cw = cw[:h2 * 2, :w2 * 2].reshape(h2, 2, w2, 2).sum(axis=(1, 3))
    fill = cur / np.maximum(cw, 1e-6)
    for cur, cw in reversed(pyr):
        up = np.repeat(np.repeat(fill, 2, axis=0), 2, axis=1)
        up = np.pad(up, ((0, cur.shape[0] - up.shape[0]), (0, cur.shape[1] - up.shape[1])), mode='edge')
        a = np.clip(cw, 0, 1)
        fill = np.where(cw > 0, cur / np.maximum(cw, 1e-6), up) * a + up * (1 - a)
        fill = fblur(fill, 1.0)
    return np.where(known, v, fill)


T = spread(T, known)
F = Fg[idx]
out = np.dstack([np.round(T * 100), np.round(F * 100), np.zeros_like(T), np.full_like(T, 255)]).clip(0, 255).astype(np.uint8)
Image.fromarray(out, 'RGBA').save('src/assets/pad_tm.png')
write_geo('after_tm', {'groups': [[g[0], g[1], g[2]] for g in GROUPS], 'ground': T_GROUND, 'scale': S})
print('time map: groups', ', '.join('%s %.2f' % (g[0], g[1]) for g in GROUPS), '| ground %.2f..%.2f' % (T[~known].min(), T[~known].max()))

if DBG:
    pad = Image.open('src/assets/pad2x.png').convert('RGB').resize((1536, 1024), Image.LANCZOS)
    cols = [(0, 0, 0), (255, 60, 60), (60, 160, 255), (60, 255, 120), (255, 160, 0), (255, 255, 60), (200, 80, 255),
            (255, 120, 200), (80, 255, 255), (255, 255, 255)]
    col = np.array(cols, np.float32)[idx]
    col = np.repeat(np.repeat(col, S, axis=0), S, axis=1)
    m = np.repeat(np.repeat(known, S, axis=0), S, axis=1)[..., None]
    P = np.asarray(pad, np.float32)
    v = np.where(m, P * .55 + col * .45, P * .8)
    # outlines
    e = np.zeros(idx.shape, bool); e[1:, :] |= idx[1:, :] != idx[:-1, :]; e[:, 1:] |= idx[:, 1:] != idx[:, :-1]
    e = np.repeat(np.repeat(e, S, axis=0), S, axis=1)
    v[e] = (255, 255, 255)
    Image.fromarray(v.clip(0, 255).astype(np.uint8)).save(DBG + '/tm_groups.png')
    tv = (T - T.min()) / (T.max() - T.min()) * 255
    Image.fromarray(tv.astype(np.uint8)).save(DBG + '/tm_time.png')
