"""The propped fracture, magnified (scene 8): proppant.webp taken apart so that the rock can close onto the grains and
the oil can come in after.

prop_wall    the upper wall and the grains bearing on it, which move with it (the lower wall is the frame of reference),
             their pores full of water; prop_wall_oil the same pores full of oil, as painted
prop2x       the lower wall and the grains on it (they stay), and what lies behind the loose grains: the pores, full of
             water (the painting's oil made water); prop_oil the same pores full of oil
prop_grains  the loose grains between, each cut out, in a row (an atlas)
geo.prop     the loose grains: where each is in the atlas and in the picture, its centre and how far it rides with the
             upper wall; the upper wall layer's lower edge; the pack's bottom

The grains are found from their centres and sizes, measured on the painting: each light pixel of the pack goes to the
grain it lies most inside of (distance over the grain's half-axes), the dark seams between them part them anyway."""
import numpy as np
from PIL import Image, ImageFilter, ImageDraw
from common import K, load, save, save_rgba, write_geo, debug, lum, fblur

# the grains: centre and half-axes (picture px)
GR = [(70, 402, 48, 45), (188, 396, 70, 50), (344, 405, 76, 50), (20, 432, 38, 47), (94, 498, 54, 52), (250, 492, 100, 60),
      (470, 478, 73, 80), (25, 538, 40, 50), (125, 613, 80, 62), (190, 652, 70, 40), (262, 591, 40, 44), (354, 601, 64, 61),
      (362, 527, 57, 25), (505, 617, 95, 57), (15, 632, 35, 42), (595, 393, 53, 37), (672, 436, 67, 58), (791, 398, 68, 52),
      (933, 445, 86, 77), (585, 517, 60, 47), (685, 560, 77, 70), (818, 516, 67, 54), (777, 618, 72, 56), (933, 606, 88, 69),
      (607, 600, 22, 22), (1088, 430, 62, 60), (1280, 425, 95, 65), (1430, 400, 70, 55), (1525, 420, 30, 70),
      (1035, 525, 62, 48), (1165, 526, 68, 76), (1413, 532, 87, 75), (1525, 515, 30, 50), (1097, 630, 92, 48),
      (1280, 607, 90, 70), (1412, 642, 50, 33), (1490, 600, 50, 38)]
Y_LOW = 712          # nothing of the pack below this
# the upper wall's edge (the bottom of the rock above the pack), measured on the painting at 4x
LIP = [(0, 361), (32, 360), (64, 360), (96, 359), (112, 362), (120, 366), (136, 362), (150, 356), (160, 350), (192, 349),
       (224, 350), (256, 357), (288, 358), (320, 357), (352, 357), (384, 357), (416, 362), (432, 367), (464, 368), (496, 366),
       (505, 361), (512, 356), (528, 347), (544, 346), (576, 350), (608, 350), (640, 355), (656, 360), (672, 362), (688, 356),
       (720, 354), (752, 352), (768, 351), (800, 357), (832, 362), (864, 366), (900, 368), (940, 373), (960, 369), (990, 368),
       (1024, 368), (1056, 372), (1088, 373), (1120, 372), (1184, 369), (1216, 362), (1248, 360), (1280, 358), (1312, 361),
       (1344, 352), (1376, 350), (1408, 349), (1440, 347), (1472, 347), (1504, 349), (1536, 350)]
# grains outlined by hand where the painting's shadow defeats the rule (picture px)
POLY = {0: [(25, 390), (33, 372), (50, 362), (77, 360), (100, 367), (112, 380), (113, 407), (110, 427), (100, 443), (83, 452),
            (60, 450), (40, 440), (27, 423), (23, 407)],
        1: [(112, 377), (123, 360), (147, 350), (187, 348), (217, 353), (243, 367), (258, 387), (260, 410), (253, 430),
            (233, 443), (207, 447), (173, 443), (147, 437), (127, 423), (115, 403)]}
CUT = 2.0            # the wall is cut this far above its edge; the band below it is made gap (it is, in shadow)


def filt(m, flt):
    return np.asarray(Image.fromarray((m * 255).astype(np.uint8)).filter(flt)) > 127


def components(m):
    """labels of the 4-connected parts of a mask (by spreading the largest index; fine for small masks)"""
    H, W = m.shape
    lab = np.where(m, np.arange(H * W).reshape(H, W) + 1, 0).astype(np.int64)
    while True:
        n = lab.copy()
        for sh in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            n = np.maximum(n, np.where(m, np.roll(lab, sh, axis=(0, 1)), 0))
        n = np.where(m, n, 0)
        if (n == lab).all(): return lab
        lab = n


def up2(a):
    """2x, smooth (for masks and fills)"""
    if a.ndim == 2: return np.asarray(Image.fromarray(a.astype(np.float32)).resize((a.shape[1] * K, a.shape[0] * K), Image.BILINEAR), np.float32)
    return np.dstack([up2(a[..., i]) for i in range(a.shape[2])])


def lab_poly(shape, pts):
    m = Image.new('L', (shape[1], shape[0]), 0); ImageDraw.Draw(m).polygon([tuple(p) for p in pts], fill=255)
    return np.asarray(m) > 127


def fill_holes(m):
    """the mask with its enclosed holes filled (what the outside cannot reach)"""
    H, W = m.shape
    out = np.zeros((H + 2, W + 2), bool); out[0, :] = out[-1, :] = True; out[:, 0] = out[:, -1] = True
    free = np.pad(~m, 1, constant_values=True)
    while True:
        n = out.copy()
        for sh in ((1, 0), (-1, 0), (0, 1), (0, -1)): n |= np.roll(out, sh, axis=(0, 1))
        n &= free
        if (n == out).all(): break
        out = n
    return ~out[1:-1, 1:-1]


if __name__ == '__main__':
    a = load('proppant'); H, W = a.shape[:2]
    L = lum(a); br = a[..., 2] / np.maximum(a[..., 0], 1)
    brb = fblur(br, 1.0)
    # 1. the upper wall's edge, measured
    yU = np.interp(np.arange(W), [p[0] for p in LIP], [p[1] for p in LIP])
    Y, X = np.mgrid[0:H, 0:W]
    below = Y >= yU[None, :] - CUT
    under = Y >= yU[None, :] + 1
    # 2. the grains: a grain is what is neither the dark of a pore nor its oil (dark amber); a grain's own edge, amber
    # with the oil seen through it, is brighter than that, and stays with the grain
    Lf = fblur(L, 1.5)
    D = np.stack([((X - cx) / rx) ** 2 + ((Y - cy) / ry) ** 2 for cx, cy, rx, ry in GR])
    near = np.argmin(D, 0); dmin = np.min(D, 0)
    light = (Lf > 35) & ~((brb < .3) & (Lf < 72))
    cand = filt(filt(light & under & (Y < Y_LOW), ImageFilter.MaxFilter(5)), ImageFilter.MinFilter(5)) | ((dmin < .55 ** 2) & under)
    lab = np.where(cand & (dmin < 1.45 ** 2), near + 1, 0)
    for i, pts in POLY.items():                       # those measured by hand
        m = lab_poly((H, W), pts); lab[lab == i + 1] = 0; lab[m] = i + 1
    # each grain: the one piece of it round its centre, its holes filled
    for i, (cx, cy, rx, ry) in enumerate(GR):
        m = lab == i + 1
        if not m.any(): continue
        y0, y1 = max(0, cy - ry * 2), min(H, cy + ry * 2); x0, x1 = max(0, cx - rx * 2), min(W, cx + rx * 2)
        sub = m[y0:y1, x0:x1]; cl = components(sub)
        ids, cnt = np.unique(cl[sub], return_counts=True)
        keep = cl == ids[np.argmax(cnt)]
        keep = fill_holes(keep) & ((lab[y0:y1, x0:x1] == 0) | (lab[y0:y1, x0:x1] == i + 1))
        lab[y0:y1, x0:x1][sub & ~keep] = 0
        lab[y0:y1, x0:x1][keep] = i + 1
    grains = lab > 0
    # which bear on the upper wall (ride with it), which on the lower (stay); the rest are loose
    gap = np.full(len(GR), 999.0)
    for i in range(len(GR)):
        m = lab == i + 1
        if m.any(): gap[i] = (Y - yU[None, :])[m].min()
    onU = [bool(g < 20) for g in gap]
    onL = [bool(((lab == i + 1) & (Y > 655)).sum() > 25) and not onU[i] for i in range(len(GR))]
    loose = [not (u or l) for u, l in zip(onU, onL)]
    print('on the upper wall:', [i for i, v in enumerate(onU) if v], 'on the lower:', [i for i, v in enumerate(onL) if v])
    # the dark of a grain's own edge, where it touched another, lies just outside its outline: it goes with the grain
    # (those that move), else it would stay behind as a dark ring
    movers = np.array([0] + [1 if (onU[i] or loose[i]) else 0 for i in range(len(GR))], bool)
    lab8 = lab.astype(np.uint8)
    for _ in range(4):
        mx = np.asarray(Image.fromarray(lab8).filter(ImageFilter.MaxFilter(3)))
        add = (lab8 == 0) & (mx > 0) & movers[mx] & under & (Lf < 90)
        lab8 = np.where(add, mx, lab8)
    lab = lab8.astype(np.int64); grains = lab > 0
    upm = np.isin(lab, [i + 1 for i in range(len(GR)) if onU[i]])
    otherm = grains & ~upm
    # 3. what rides with the upper wall: all above the lowest of its grains in each column (the rock, its grains, the
    # pores between them), but none of the others
    lowup = np.where(upm, Y, 0).max(0).astype(float)
    lowup = np.where(lowup > 0, lowup + 1, yU - CUT)
    lowup = np.array([lowup[max(0, x - 3):x + 4].max() for x in range(W)])
    mv = ((Y < lowup[None, :]) & ~otherm) | upm
    mv = filt(filt(mv, ImageFilter.MaxFilter(3)), ImageFilter.MinFilter(3)) & ~otherm | upm
    # 4. the pores: oil as painted, and made water (its amber taken out, a little darker and bluer; the bright
    # menisci kept); down to the grains' lowest, not into the lower wall's face beside and under them
    gy = np.where(grains, Y, 0).max(0)
    env = np.minimum(np.array([gy[max(0, x - 30):x + 31].max() for x in range(W)]) + 3, Y_LOW)
    pack = below & (Y < env[None, :])
    pore = pack & ~grains
    amb = np.clip((.78 - br) / .5, 0, 1)[..., None]
    water = a * (1 - amb) + (L[..., None] * np.array([.84, .93, 1.0])) * .86 * amb
    wgt = pore.astype(np.float32)
    def fill(img):
        num = fblur(img * wgt[..., None], 9); den = fblur(wgt, 9)[..., None]
        f = num / np.maximum(den, 1e-4)
        num2 = fblur(img * wgt[..., None], 30); den2 = fblur(wgt, 30)[..., None]
        f2 = num2 / np.maximum(den2, 1e-4)
        k = np.clip(den / .25, 0, 1)
        return f * k + f2 * (1 - k)
    # (behind a grain, seen when it moves off: water, as in the pores round it, a little lighter than their darkest)
    wfill = fill(water) * .4 + np.array([40, 46, 52], np.float32) * .6; ofill = fill(a) * .8
    painted_w = np.where(pore[..., None], water, a)           # the painting, its pores water
    # the base: under what rides with the wall, and under the loose grains, the pores' fill; above the wall's edge
    # (seen only while it is up) the gap, dark, going back
    loosem = np.isin(lab, [i + 1 for i in range(len(GR)) if loose[i]])
    hole = mv | loosem
    gapc = np.array([14, 15, 16], np.float32)
    tpos = np.clip((yU[None, :] - CUT - Y) / 40, 0, 1)[..., None]
    base = np.where(hole[..., None], wfill * (1 - tpos) + gapc * tpos, painted_w)
    oil_b = np.where(loosem[..., None], ofill, a)
    # 5. out, at 2x
    A2 = np.asarray(Image.open('src/assets/proppant.webp').convert('RGB').resize((W * K, H * K), Image.LANCZOS), np.float32)
    s2 = lambda img: np.asarray(Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)).resize((W * K, H * K), Image.LANCZOS), np.float32)
    m2 = lambda m: up2(m.astype(np.float32))
    poreW = s2(painted_w)
    pore2 = m2(pore)[..., None]
    mv2 = np.clip((m2(mv) - .5) * 1.6 + .5, 0, 1)
    rows = int(np.ceil(lowup.max() + 4)) * K
    wall_w = A2 * (1 - pore2) + poreW * pore2
    save_rgba('src/assets/prop_wall.png', wall_w[:rows], mv2[:rows])
    save_rgba('src/assets/prop_wall_oil.png', A2[:rows], (mv2 * m2(pore))[:rows])
    chg = m2(pore | hole | ~below)[..., None]
    save('src/assets/prop2x.png', A2 * (1 - chg) + s2(base) * chg)
    lo2 = m2(loosem)[..., None]
    save_rgba('src/assets/prop_oil.png', A2 * (1 - lo2) + s2(oil_b) * lo2, m2(pack & ~mv))
    # the loose grains, in a row; each rides with the upper wall by w (0 at the lower wall, 1 at the upper)
    geo = {'mv': [round(float(v), 1) for v in lowup[::4]], 'env': [int(v) for v in env[::4]], 'grains': []}
    tiles = []; ax = 0
    for i, (cx, cy, rx, ry) in enumerate(GR):
        if not loose[i]: continue
        m = lab == i + 1
        ys, xs = np.nonzero(m)
        if len(ys) == 0: continue
        x0, x1, y0, y1 = max(0, xs.min() - 2), min(W, xs.max() + 3), max(0, ys.min() - 2), min(H, ys.max() + 3)
        al = m2(m)[y0 * K:y1 * K, x0 * K:x1 * K]
        al = np.clip((al - .5) * 1.25 + .5, 0, 1)
        tiles.append((A2[y0 * K:y1 * K, x0 * K:x1 * K], al))
        mcx, mcy = float(xs.mean()), float(ys.mean())
        w = float(np.clip((622 - mcy) / (622 - 405), 0, 1)); w = .45 + .5 * (w - .45)   # (neighbours close to together)
        geo['grains'].append({'id': i, 'box': [int(x0), int(y0), int(x1), int(y1)], 'ax': int(ax), 'c': [round(mcx, 1), round(mcy, 1)], 'w': round(w, 3)})
        ax += int(x1 - x0) * K + 4
    hh = max(t[0].shape[0] for t in tiles)
    atlas = np.zeros((hh, ax, 3), np.float32); aal = np.zeros((hh, ax), np.float32); p = 0
    for img, al in tiles:
        atlas[:img.shape[0], p:p + img.shape[1]] = img; aal[:img.shape[0], p:p + img.shape[1]] = al; p += img.shape[1] + 4
    save_rgba('src/assets/prop_grains.png', atlas, aal)
    debug('prop_seg', A2, [m2(mv) > .5, m2(loosem) > .5, m2(otherm & ~loosem) > .5])
    write_geo('prop', geo)
    print('prop ok', len(geo['grains']), 'loose grains, atlas', atlas.shape)
