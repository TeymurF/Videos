"""The rock block (scene 7): block_frac.webp with its six fractures taken out (block2x.png) and each fracture as its own
layers cut from the painting: the water in it (blk_w1..6) and the sand settled in its lower part (blk_s1..6).

The fractures are taken out by filling each with the same place in block.webp (the block before it was fractured,
painted alike but not quite: its texture differs, its outline and beds and well lie within a pixel or two), moved to
the best fit round the fracture, its colour matched to the surroundings and blended in over a few px.

geo.block: each fracture's outline (its left and right edges, per row), where the well crosses it (its centre), the
top of its sand; the well's centre line and radius."""
import numpy as np
from PIL import Image, ImageFilter
from common import K, load, up, save, save_rgba, blur, write_geo, debug

bf = load('block_frac'); bb = load('block')
H, W = bf.shape[:2]
R_, G_, B_ = bf[..., 0], bf[..., 1], bf[..., 2]
# the well: centre line and radius along x (measured on the painting; it recedes to the right)
wy = lambda x: 582 - .0992 * (np.asarray(x, float) - 230)
wr = lambda x: 37 - .0115 * (np.asarray(x, float) - 230)
# the fractures, measured on the painting: top and bottom tips, and the right and left edges at some rows
LENS = [
    ((383, 410), (400, 728), {450: 412, 500: 425, 550: 432, 600: 432, 650: 423, 700: 410},
     {450: 362, 500: 353, 550: 350, 600: 352, 650: 363, 700: 383}),
    ((569, 369), (583, 738), {400: 600, 450: 618, 500: 627, 550: 632, 600: 631, 650: 623, 700: 607},
     {400: 548, 450: 533, 500: 523, 550: 522, 600: 525, 650: 540, 700: 560}),
    ((750, 345), (760, 740), {400: 800, 450: 812, 500: 818, 550: 822, 600: 820, 650: 810, 700: 790},
     {400: 727, 450: 710, 500: 698, 550: 698, 600: 703, 650: 720, 700: 740}),
    ((948, 320), (960, 730), {350: 975, 400: 1003, 450: 1020, 500: 1027, 550: 1025, 600: 1017, 650: 1003, 700: 983},
     {350: 927, 400: 907, 450: 893, 500: 890, 550: 890, 600: 900, 650: 920, 700: 940}),
    ((1140, 330), (1150, 677), {350: 1170, 400: 1192, 450: 1207, 500: 1213, 550: 1210, 600: 1198, 650: 1177},
     {400: 1103, 450: 1092, 500: 1090, 550: 1095, 600: 1110, 650: 1130}),
    ((1305, 353), (1312, 610), {400: 1345, 450: 1362, 500: 1366, 550: 1355, 600: 1328},
     {400: 1285, 450: 1267, 500: 1265, 550: 1278, 600: 1303}),
]


def pchip(xk, yk, x):
    """monotone cubic through the knots (xk increasing)"""
    xk = np.asarray(xk, float); yk = np.asarray(yk, float); h = np.diff(xk); d = np.diff(yk) / h
    m = np.zeros_like(yk)
    for i in range(1, len(yk) - 1):
        if d[i - 1] * d[i] > 0:
            w1 = 2 * h[i] + h[i - 1]; w2 = h[i] + 2 * h[i - 1]; m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i])
    m[0] = d[0]; m[-1] = d[-1]
    i = np.clip(np.searchsorted(xk, x) - 1, 0, len(h) - 1); t = (x - xk[i]) / h[i]
    h00 = 2 * t ** 3 - 3 * t ** 2 + 1; h10 = t ** 3 - 2 * t ** 2 + t; h01 = -2 * t ** 3 + 3 * t ** 2; h11 = t ** 3 - t ** 2
    return h00 * yk[i] + h10 * h[i] * m[i] + h01 * yk[i + 1] + h11 * h[i] * m[i + 1]


def outline(L):
    """the lens's left and right edges on every row from its top tip to its bottom one"""
    (xt, yt), (xb, yb), rr, ll = L
    ys = np.arange(int(np.ceil(yt)), int(np.floor(yb)) + 1, dtype=float)
    hi = pchip([yt] + sorted(rr) + [yb], [xt] + [rr[k] for k in sorted(rr)] + [xb], ys)
    lo = pchip([yt] + sorted(ll) + [yb], [xt] + [ll[k] for k in sorted(ll)] + [xb], ys)
    return ys, lo, hi


def lens_mask(ys, lo, hi, pad=0.0, soft=1.0):
    """the lens as a mask (2x), pushed out by pad (picture px), soft over soft px"""
    Y = (np.arange(H * K) + .5) / K; X = (np.arange(W * K) + .5) / K
    m = np.zeros((H * K, W * K), np.float32)
    for r in range(H * K):
        y = Y[r]
        if y < ys[0] - pad - 2 or y > ys[-1] + pad + 2: continue
        a = np.interp(y, ys, lo); b = np.interp(y, ys, hi)
        d = np.minimum(X - a, b - X) + pad
        dv = min(y - ys[0], ys[-1] - y) + pad
        m[r] = np.clip(np.minimum(d, dv * 1.5) / soft + .5, 0, 1)
    return m


def fblur(a, s):
    """gaussian blur in float (three box blurs each way), edges held"""
    w = int(round(np.sqrt(4 * s * s + 1))); w += 1 - w % 2; r = w // 2
    a = np.asarray(a, np.float64)
    for ax in (0, 1):
        for _ in range(3):
            pad = [(0, 0)] * a.ndim; pad[ax] = (r + 1, r)
            c = np.cumsum(np.pad(a, pad, mode='edge'), axis=ax)
            n = a.shape[ax]
            a = (np.take(c, np.arange(w, w + n), axis=ax) - np.take(c, np.arange(0, n), axis=ax)) / w
    return a


def shifted(a, dx, dy):
    """a moved so that out(x, y) = a(x + dx, y + dy) (2x px)"""
    return np.roll(a, (-dy, -dx), axis=(0, 1))


if __name__ == '__main__':
    big = up(bf); bigb = up(bb)
    geo = {'well': {'x0': 230, 'y0': 582, 'slope': -.0992, 'r0': 37, 'dr': -.0115}, 'lens': []}
    sand = ((R_ - B_) > 34) & (R_ > 100) & (G_ > 80)
    sandK = up(np.dstack([sand.astype(np.float32) * 255] * 3))[..., 0] > 128
    base = big.copy(); allm = np.zeros((H * K, W * K), np.float32)
    Yk = (np.arange(H * K) + .5) / K
    for i, L in enumerate(LENS):
        ys, lo, hi = outline(L)
        mk = lens_mask(ys, lo, hi, pad=2.0, soft=1.2)                 # the layer: the lens and its rim
        hole = lens_mask(ys, lo, hi, pad=6.0, soft=5.0)               # what is filled: a little more, feathered
        allm = np.maximum(allm, mk)
        # where the well crosses it: the middle of its widest rows, on the well's line
        k = np.argmax(hi - lo); xc = (lo[k] + hi[k]) / 2
        for _ in range(3): yw = float(wy(xc)); xc = float(np.interp(yw, ys, (lo + hi) / 2))
        # its sand: the top of the bank is the highest row (below the well) that is mostly sand
        frac = np.array([sand[int(y), int(a) + 2:int(b) - 2].mean() if (b - a > 6 and y > wy((a + b) / 2) + wr((a + b) / 2) + 4) else 0
                         for y, a, b in zip(ys, lo, hi)])
        kt = next((j for j in range(len(ys)) if frac[j] > .35 and (frac[j:j + 8] > .25).all()), len(ys) - 1)
        top = float(ys[kt])
        sm_ = (sandK & (mk > .5) & (Yk[:, None] > top - 5)).astype(np.float32)
        sm_ = np.asarray(Image.fromarray((sm_ * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.MinFilter(7))
                         .filter(ImageFilter.GaussianBlur(1.0)), np.float32) / 255
        # below the bank's top the lens is sand to its edges (the rim aside)
        inner = lens_mask(ys, lo, hi, pad=-2.5, soft=1.5) * (Yk[:, None] > top + 10)
        sm_ = np.minimum(np.maximum(sm_, inner), mk)
        r = np.where(mk > 0); x0, x1 = r[1].min() // K - 2, r[1].max() // K + 3; y0_, y1_ = r[0].min() // K - 2, r[0].max() // K + 3
        crop = lambda a: a[y0_ * K:y1_ * K, x0 * K:x1 * K]
        # the water layer is the whole lens: where the sand lies, the water above it mirrored down across the bank's
        # top (the fracture before the sand reaches it)
        wat = big.copy(); yt2 = int(round((top - 34) * K)); yb2 = int((ys[-1] + 3) * K)
        # the rows below the bank's top are taken from the water above the well (clear of it), going up from it like a
        # mirror, squeezed if there is less room above the well than below
        src0 = (yw - wr(xc) - 6) * K; src1 = (ys[0] + 10) * K
        f = min(1.0, (src0 - src1) / max(1, yb2 - yt2))
        Xk = (np.arange(W * K) + .5) / K
        for r in range(yt2, min(H * K, yb2)):
            rs = int(src0 - (r - yt2) * f)
            y, ysrc = (r + .5) / K, (rs + .5) / K
            a_, b_ = np.interp(y, ys, lo), np.interp(y, ys, hi); a2, b2 = np.interp(ysrc, ys, lo), np.interp(ysrc, ys, hi)
            if b_ - a_ < 1: continue
            xsrc = a2 + (Xk - a_) / (b_ - a_) * (b2 - a2)
            xi = np.clip((xsrc * K - .5).astype(int), 0, W * K - 1)
            wat[r] = big[rs, xi]
        # (from a little above the bank, where the painting has the sand's haze in the water)
        mix = np.clip((Yk - (top - 34)) / 6, 0, 1)[:, None, None] * np.ones((1, W * K, 1), np.float32)
        wat = big * (1 - mix) + wat * mix
        save_rgba(f'src/assets/blk_w{i + 1}.png', crop(wat), crop(mk))
        save_rgba(f'src/assets/blk_s{i + 1}.png', crop(big), crop(sm_))
        geo['lens'].append({'box': [int(x0), int(y0_), int(x1), int(y1_)], 'y0': float(ys[0]), 'lo': [round(float(v), 1) for v in lo[::2]],
                            'hi': [round(float(v), 1) for v in hi[::2]], 'xw': round(xc, 1), 'yw': round(yw, 1), 'sand': round(top, 1),
                            'top': float(L[0][1]), 'bot': float(L[1][1])})
        # the fill: block.webp at its best fit round this lens, its colour matched, blended in
        ring = (lens_mask(ys, lo, hi, pad=26.0, soft=1.0) > .5) & (hole < .02)
        bx0, bx1 = int(lo.min() - 40) * K, int(hi.max() + 40) * K; by0, by1 = int(ys[0] - 40) * K, int(ys[-1] + 40) * K
        P = big[by0:by1, bx0:bx1].mean(2); RM = ring[by0:by1, bx0:bx1]
        best = None
        for dy in range(-4, 5):
            for dx in range(-6, 5):
                Q = bigb[by0 + dy:by1 + dy, bx0 + dx:bx1 + dx].mean(2)
                v = (((P - P[RM].mean()) - (Q - Q[RM].mean()))[RM] ** 2).mean()
                if best is None or v < best[0]: best = (v, dx, dy)
        _, dx, dy = best
        fillsrc = shifted(bigb, dx, dy)
        wgt = ring.astype(np.float32)
        D = big - fillsrc
        num = fblur(D * wgt[..., None], 14 * K); den = fblur(wgt, 14 * K)[..., None]
        off = num / np.maximum(den, 1e-4)
        f = fillsrc + off
        base = base * (1 - hole[..., None]) + f * hole[..., None]
        print('lens', i + 1, 'well', round(xc, 1), round(yw, 1), 'sand top', top, 'fill shift', dx, dy)
    save('src/assets/block2x.png', base)
    debug('block_masks', big, [allm > .5])
    write_geo('block', geo)
    print('block ok')
