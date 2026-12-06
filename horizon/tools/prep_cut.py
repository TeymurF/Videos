"""BOP cutaway (cut.webp, the same picture as the BOP film): rams and the drill pipe through the shear-ram zone
are cut out (the pipe buckles and the blind shear rams close on it), the gaps painted, the ROV cut out."""
import numpy as np
from PIL import Image, ImageFilter
from common import K, load, up, save, blur, grow, lum, poly_mask, pushpull, save_rgba, write_geo, debug

cut = up(load('cut')); H, W = cut.shape[:2]
geo = {'rams': {}}
# each ram: the block, and the operating rod between the bonnet's gland and the block (measured on the picture,
# with its thin section and the thicker coupling at the block). The rod slides through the gland: it is drawn
# clipped at the gland face, so it goes into the gland as the ram opens and comes out of it as the ram closes.
# The shear rams are painted open and close toward the pipe, so their rod sprite runs EXT px on into the gland.
# The pipe rams are painted closed and are drawn pulled back when open. The red cylinders, the glands and the
# bonnets do not move.
RAMS = {
    'pL': {'block': [(440, 853), (506, 853), (506, 909), (440, 909)], 'gland': 389, 'side': 1,
           'thin': (389, 871, 416, 886.5), 'thick': (416, 870, 441, 888.5), 'ext': 0},
    'pR': {'block': [(521, 853), (591, 853), (591, 911), (521, 911)], 'gland': 643, 'side': -1,
           'thin': (614, 871, 643, 886.5), 'thick': (589, 870, 614, 888), 'ext': 0},
    'sL': {'block': [(428, 676), (459, 676), (459, 678), (495.5, 682), (495.5, 685.5), (452, 722), (428, 722)], 'gland': 387, 'side': 1,
           'thin': (387, 694, 409.5, 710.5), 'thick': (409.5, 693, 429, 713), 'ext': 24},
    'sR': {'block': [(573, 676), (601, 676), (601, 722), (580, 722), (535.5, 685.5), (535.5, 682), (573, 678)], 'gland': 643.5, 'side': -1,
           'thin': (621, 694, 643.5, 710.5), 'thick': (601, 693, 621, 712), 'ext': 24},
}
moving = np.zeros((H, W), bool)
for k, r in RAMS.items():
    bm = poly_mask(cut.shape, polys=[r['block']], feather=.8)
    xs = [p[0] for p in r['block']]; ys = [p[1] for p in r['block']]
    g = {'block': save_rgba(f'src/assets/{k}_block.png', cut, np.clip(bm, 0, 1), (min(xs) - 1, min(ys) - 1, max(xs) + 1, max(ys) + 1)), 'gland': r['gland']}
    # the rod: its silhouette from the picture, plus EXT px of the thin section continued into the gland
    rm = poly_mask(cut.shape, rects=[r['thin'], r['thick']], feather=.7)
    x0 = min(r['thin'][0], r['thick'][0]); x1 = max(r['thin'][2], r['thick'][2])
    y0 = int(np.floor(min(r['thin'][1], r['thick'][1]))) - 1; y1 = int(np.ceil(max(r['thin'][3], r['thick'][3]))) + 1
    if r['side'] > 0: bx0, bx1 = int(np.floor(x0)) - r['ext'], int(np.ceil(x1)) + 1
    else: bx0, bx1 = int(np.floor(x0)) - 1, int(np.ceil(x1)) + r['ext']
    rgb = cut[y0 * K:y1 * K, bx0 * K:bx1 * K].copy(); al = rm[y0 * K:y1 * K, bx0 * K:bx1 * K].copy()
    gx = int(round(r['gland'] * K)) - bx0 * K
    if r['side'] > 0: src = gx + 2; rgb[:, :src] = rgb[:, src:src + 1]; al[:, :src] = al[:, src:src + 1]
    else: src = gx - 3; rgb[:, src + 1:] = rgb[:, src:src + 1]; al[:, src + 1:] = al[:, src:src + 1]
    Image.fromarray(np.dstack([np.clip(rgb, 0, 255), np.clip(al * 255, 0, 255)]).astype(np.uint8), 'RGBA').save(f'src/assets/{k}_rod.png')
    g['rod'] = {'x': bx0, 'y': y0, 'w': bx1 - bx0, 'h': y1 - y0}
    geo['rams'][k] = g
    moving |= bm > .3
moving = grow(moving, 3)
# ---- the drill pipe from below the lower annular to the top of the pipe rams: cut out (it buckles)
P0, P1, PX0, PX1 = 548, 853, 499, 534
strip = poly_mask(cut.shape, rects=[(PX0, P0, PX1, P1)]) > .5
# the pipe body x 503-528.5, the tool joint box x 499-534 below its shoulder at y 792-804 (measured on the picture:
# the bore either side is red, the pipe is steel that reflects some of the red, so the edges are set by geometry)
yy = (np.arange(H) + .5) / K; xxs = (np.arange(W) + .5) / K
sh = np.clip((yy - 792) / 12, 0, 1)
xl = 503 - 4 * sh; xr = 528.5 + 5.5 * sh
pipe = np.clip(np.minimum(xxs[None, :] - (xl[:, None] - .6), (xr[:, None] + .6) - xxs[None, :]) / .9, 0, 1)
pipe *= ((yy >= P0) & (yy < P1))[:, None]
geo['pipe'] = save_rgba('src/assets/pipe_strip.png', cut, pipe, (PX0, P0, PX1, P1))
geo['pipe'].update({'y0': P0, 'y1': P1})
# ---- base: ram blocks painted out, then what each block uncovers as it moves (the rods stay: they are redrawn on top)
base = pushpull(cut, ~moving)
# behind the shear-ram blocks (uncovered as they close): the far wall of the ram cavity, continued from the strip
# of it seen between the bonnet and the block; across the rod's rows it is blended from the rows above and below
for (x0, x1), (s0, s1), (r0, r1) in ((((426.5, 461), (419, 425.5), (692, 714))), (((568, 604.5), (604.5, 611), (692, 713)))):
    wall = base[:, int(s0 * K):int(s1 * K)].mean(axis=1)
    a, b = int(r0 * K), int(r1 * K)
    for y in range(a + 1, b): t = (y - a) / (b - a); wall[y] = wall[a] * (1 - t) + wall[b] * t
    for y in range(676 * K, 722 * K + 1): base[y, int(x0 * K):int(x1 * K)] = wall[y]
# where the rods' thicker couplings slide away from the thin sections: the dark gap above and below the rod
for (x0, x1), (ya, yb), (yc, yd) in (((409.5, 429), (693, 694), (710.5, 713)), ((601, 621), (693, 694), (710.5, 712))):
    xa, xb = int(x0 * K), int(x1 * K)
    for y in range(int(ya * K), int(yb * K) + 1): base[y, xa:xb] = base[int(ya * K) - 2, xa:xb]
    for y in range(int(yc * K), int(yd * K) + 1): base[y, xa:xb] = base[int(yd * K) + 2, xa:xb]
for x0, x1 in ((474, 499), (528, 553)):
    for y in range(853 * K, 910 * K):
        k = (y / K - 853) / 57
        shade = 30 + 46 * np.exp(-((k - .06) / .05) ** 2) + 30 * np.exp(-((k - .95) / .04) ** 2) + 6 * np.sin(k * 9)
        base[y, x0 * K:x1 * K] = np.array([shade * 1.15, shade * .82, shade * .8])
for x0, x1 in ((499, 505), (522, 528)):
    top = base[851 * K, x0 * K:x1 * K].copy(); bot = base[911 * K, x0 * K:x1 * K].copy()
    for y in range(853 * K, 910 * K):
        k = (y / K - 853) / 57; base[y, x0 * K:x1 * K] = top * (1 - k) + bot * k
# behind the pipe: the far wall of the bore, row by row between the bore colours either side
hole = grow(pipe > .02, 3) & strip
for y in range(int(P0 * K), int(P1 * K)):
    row = hole[y]
    if not row.any(): continue
    xs = np.nonzero(row)[0]; a, b = xs.min() - 2, xs.max() + 2
    ca, cb = base[y, a - 2:a + 1].mean(axis=0), base[y, b:b + 3].mean(axis=0)
    t = np.linspace(0, 1, b - a + 1)[1:-1, None]
    shade = 1 - .25 * np.sin(np.pi * t)                    # the concave far wall is darker in the middle
    base[y, a + 1:b] = (ca * (1 - t) + cb * t) * shade
# ROV
rb = (866, 376, 1014, 504)
m = poly_mask(cut.shape, rects=[rb], feather=2.5)
geo['rov'] = save_rgba('src/assets/rov_cut.png', cut, m, (rb[0] - 4, rb[1] - 4, rb[2] + 4, rb[3] + 4))
base = pushpull(base, ~(poly_mask(cut.shape, rects=[rb]) > .05))
save('src/assets/cut2x.png', base)
debug('cut_pipe', base, [pipe > .5], box=(420, 540, 620, 930), scale=1.5)
# side fills: per-row median of a wide edge strip, so the thin ROV tether crossing the edge does not smear into a band
for side, col in (('l', np.median(base[:, :48], axis=1, keepdims=True)), ('r', np.median(base[:, -48:], axis=1, keepdims=True))):
    Image.fromarray(np.clip(np.repeat(col, 64, axis=1) * .95, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(6)).resize((64, H // 4)).save(f'src/assets/cut_{side}.png')
write_geo('cut', geo)
print('cut ok')
