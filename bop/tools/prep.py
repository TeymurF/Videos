"""BOP film layers (all at 2x).
ext2x / geo2x: upscaled exterior and geology images
cut_base2x: cutaway with the moving parts painted out (upper pipe rams, blind shear rams, valve gate)
sprites: ram blocks and rods, cut out of the cutaway
side fills: blurred, darkened edge extensions so wide shots never show a hard image edge
bit sprite sheet for rotation; src/geo.js with all geometry"""
import json, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
sys.path.insert(0, '../circulation/tools')
from layers import K, poly_mask, pushpull, save_rgba

def load(n): return np.asarray(Image.open(f'src/assets/{n}.webp').convert('RGB'), dtype=np.float32)
def up(a): return np.asarray(Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).resize((a.shape[1] * K, a.shape[0] * K), Image.LANCZOS).filter(ImageFilter.UnsharpMask(2, 50, 2)), dtype=np.float32)

ext, cut, geo = up(load('ext')), up(load('cut')), up(load('geo'))
grow = lambda m, n: np.asarray(Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(n))) > 0
ROVS = {'ext': (880, 596, 1004, 706), 'cut': (866, 376, 1014, 504)}
geo_out_rov = {}
def rov_cut(a, name, box):
    m = poly_mask(a.shape, rects=[box], feather=2.5)
    geo_out_rov[name] = save_rgba(f'src/assets/rov_{name}.png', a, m, (box[0] - 4, box[1] - 4, box[2] + 4, box[3] + 4))
    hole = poly_mask(a.shape, rects=[box]) > .05
    return pushpull(a, ~hole)
ext_b = rov_cut(ext, 'ext', ROVS['ext'])
Image.fromarray(np.clip(ext_b, 0, 255).astype(np.uint8)).save('src/assets/ext2x.png')
# ship: fish painted out (animated instead), ROV cut out
ship = up(load('ship'))
reg = poly_mask(ship.shape, rects=[(4, 318, 250, 446)]) > .5
lum = ship.mean(axis=2); bl = np.asarray(Image.fromarray(np.clip(lum, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(10)), dtype=np.float32)
fish = reg & (np.abs(lum - bl) > 9)
fish = grow(fish, 7)
ship = pushpull(ship, ~fish)
ship = rov_cut(ship, 'ship', (660, 1168, 762, 1234))
Image.fromarray(np.clip(ship, 0, 255).astype(np.uint8)).save('src/assets/ship2x.png')
Image.fromarray(geo.astype(np.uint8)).save('src/assets/geo2x.png')

# ---------- moving parts of the cutaway (original px) ----------
RAMS = {
    # upper pipe rams: closed in the picture; block (with packer) and rod
    'pL': {'block': [(440, 853), (506, 853), (506, 909), (440, 909)], 'rod': (384, 869, 442, 882)},
    'pR': {'block': [(521, 853), (591, 853), (591, 911), (521, 911)], 'rod': (589, 870, 647, 886)},
    # blind shear rams: open; block with a V blade
    'sL': {'block': [(427, 676), (456, 676), (456, 681), (497, 684), (456, 713), (456, 718), (427, 718)], 'rod': (338, 692, 429, 705)},
    'sR': {'block': [(570, 676), (600, 676), (600, 718), (570, 718), (570, 713), (529, 684), (570, 681)], 'rod': (598, 692, 692, 705)},
}
geo_out = {'rams': {}}
moving = np.zeros(cut.shape[:2], bool)
for k, r in RAMS.items():
    bm = poly_mask(cut.shape, polys=[r['block']])
    rm = poly_mask(cut.shape, rects=[r['rod']])
    xs = [p[0] for p in r['block']]; ys = [p[1] for p in r['block']]
    geo_out['rams'][k] = {'block': save_rgba(f'src/assets/{k}_block.png', cut, np.clip(bm, 0, 1), (min(xs) - 1, min(ys) - 1, max(xs) + 1, max(ys) + 1)),
                          'rod': save_rgba(f'src/assets/{k}_rod.png', cut, rm, r['rod']), 'rodbox': r['rod']}
    moving |= (bm > .3) | (rm > .3)
moving = grow(moving, 3)
base = pushpull(cut, ~moving)
base = rov_cut(base, 'cut', ROVS['cut'])
geo_out['rov'] = geo_out_rov
# shear ram cavities behind the blocks: dark slot, rows limited to the block so the housing edges stay
for x0, x1 in ((425, 459), (567, 602)):
    for y in range(677 * K, 718 * K):
        k = (y / K - 677) / 41
        shade = 24 + 22 * np.exp(-((k - .05) / .06) ** 2) + 16 * np.exp(-((k - .96) / .05) ** 2)
        base[y, x0 * K:x1 * K] = np.array([shade * 1.3, shade * .85, shade * .8])
for x0, x1 in ((474, 499), (528, 553)):
    for y in range(853 * K, 910 * K):
        k = (y / K - 853) / 57
        shade = 30 + 46 * np.exp(-((k - .06) / .05) ** 2) + 30 * np.exp(-((k - .95) / .04) ** 2) + 6 * np.sin(k * 9)
        base[y, x0 * K:x1 * K] = np.array([shade * 1.15, shade * .82, shade * .8])
# the red bore wall between the slot and the pipe, continued from the bore above and below
for x0, x1 in ((499, 505), (522, 528)):
    top = base[851 * K, x0 * K:x1 * K]; bot = base[911 * K, x0 * K:x1 * K]
    for y in range(853 * K, 910 * K):
        k = (y / K - 853) / 57; base[y, x0 * K:x1 * K] = top * (1 - k) + bot * k
Image.fromarray(np.clip(base, 0, 255).astype(np.uint8)).save('src/assets/cut2x.png')

# ---------- side fills: each image stretched sideways from its edge columns, blurred and darkened ----------
for n, a in (('ext', ext), ('cut', cut), ('geo', geo)):
    h = a.shape[0]
    for side, col in (('l', a[:, :24].mean(axis=1, keepdims=True)), ('r', a[:, -24:].mean(axis=1, keepdims=True))):
        strip = np.repeat(col, 64, axis=1)
        im = Image.fromarray(np.clip(strip * .8, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(6))
        im.resize((64, h // 4)).save(f'src/assets/{n}_{side}.png')

# ---------- bit rotation sprite sheet (geology image) ----------
NF = 24
src = geo
cx, y0, y1 = 516, 1300, 1396
prof = [(1300, 28), (1320, 38), (1340, 40), (1365, 38), (1385, 30), (1396, 22)]
ys = np.arange(y0 * K, y1 * K)
rw = np.interp(ys / K, [p[0] for p in prof], [p[1] for p in prof]) * K * .97
RW = int(rw.max()) + 2
xs = np.arange(int(cx * K) - RW, int(cx * K) + RW)
reg = src[ys[0]:ys[-1] + 1, xs[0]:xs[-1] + 1]
u = (xs[None, :] - cx * K) / rw[:, None]
inside = np.abs(u) < .995
lum = reg.mean(axis=2)
bins = np.linspace(-1, 1, 31); idx = np.clip(np.digitize(u, bins) - 1, 0, 29)
pr = np.array([lum[inside & (idx == b)].mean() if np.any(inside & (idx == b)) else np.nan for b in range(30)])
pr = np.where(np.isnan(pr), np.nanmean(pr), pr); pr = np.convolve(np.pad(pr, 3, mode='edge'), np.ones(7) / 7, mode='valid')
shade = np.interp(u, (bins[:-1] + bins[1:]) / 2, pr)
flat = reg / np.maximum(shade, 8)[..., None]
h, w = u.shape
sheet = np.zeros((h * 4, w * 6, 4), np.uint8)
for f in range(NF):
    phi = 2 * np.pi * f / NF
    us = np.sin(np.arcsin(np.clip(u, -1, 1)) + phi)
    sx = np.clip(np.round(cx * K + us * rw[:, None]).astype(int) - xs[0], 0, w - 1)
    out = flat[np.arange(h)[:, None], sx] * shade[..., None]
    a = np.where(inside, 255, 0) * np.clip((1 - np.abs(u)) / .04, 0, 1)
    gy, gx = divmod(f, 6); sheet[gy * h:(gy + 1) * h, gx * w:(gx + 1) * w] = np.dstack([np.clip(out, 0, 255).astype(np.uint8), a.astype(np.uint8)])
Image.fromarray(sheet, 'RGBA').save('src/assets/bit_rot.png')
geo_out['bit'] = {'x': xs[0] / K, 'y': ys[0] / K, 'w': w / K, 'h': h / K, 'fw': w, 'fh': h, 'nf': NF}
open('src/geo.js', 'w').write('const G = ' + json.dumps(geo_out) + ';\n')
print('ok')
