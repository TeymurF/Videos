"""Capping stack (cap.webp): the cap (everything above its connector, y < 774) cut out so it can be lowered onto
the open flange; the left ROV with its tether and arm cut out (it flies in), the right ROV cut out (bobs); the
handwheel spokes painted out (drawn turning); the water behind everything filled."""
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from common import K, load, up, save, blur, grow, shrink, lum, poly_mask, pushpull, save_rgba, write_geo, debug

img = up(load('cap')); H, W = img.shape[:2]
geo = {}
L = lum(img); R_, G_, B_ = img[..., 0], img[..., 1], img[..., 2]
bg = np.clip((52 - L) / 14, 0, 1) * np.clip((B_ - R_ + 4) / 10, 0, 1)            # dark blue water
CAP = [(500, 60), (545, 60), (548, 103), (621, 103), (623, 316), (640, 312), (697, 312), (699, 377), (713, 377), (725, 383), (733, 395), (736, 404), (736, 438), (702, 438), (700, 409),
       (683, 409), (681, 437), (684, 446), (684, 672), (600, 672), (597, 704), (590, 730), (595, 775), (443, 775), (450, 730), (472, 706), (468, 672),
       (354, 672), (354, 440), (360, 431), (358, 409), (352, 409), (355, 438), (325, 441), (322, 402), (325, 388), (334, 377), (346, 370), (366, 367), (366, 312), (428, 312), (430, 103), (497, 103)]
cpoly = poly_mask(img.shape, polys=[CAP], feather=.8)
solid = 1 - bg
solid = np.asarray(Image.fromarray((solid * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.MinFilter(3)), np.float32) / 255
capa = cpoly * solid
# handwheels: the spokes inside the rim are painted out (they are drawn turning)
cap_img = img.copy()
yy, xx = np.mgrid[0:H, 0:W] / K
WHEELS = [(397, 319.5, 27, 5), (667, 324, 27, 5)]
for cx, cy, a, b in WHEELS:
    e = ((xx - cx) / (a - 3.2)) ** 2 + ((yy - cy) / (b - 1.6)) ** 2
    inner = (e < 1) & ~((np.abs(xx - cx) < 4.5) & (yy > cy - 1))                 # keep the hub and stem
    known = ~inner
    cap_img = pushpull(cap_img, known)
    fill = (e < 1) & ~((np.abs(xx - cx) < 4.5) & (yy > cy - 1))
    capa = np.where(fill, np.minimum(capa, .0), capa)                              # see-through between the spokes
geo['cap'] = save_rgba('src/assets/cap_stack.png', cap_img, capa, (318, 56, 740, 778))
geo['wheels'] = WHEELS
# ---- left ROV: body, arm and the whole tether (it flies in from the left)
TETHER = [(90, -2), (89.5, 24), (87.5, 48), (85.5, 72), (82.5, 96), (78, 120), (73.5, 144), (67.5, 168), (60.5, 192), (55.5, 216), (51.5, 240), (51.5, 252), (55.5, 276), (63.5, 300), (70, 312), (80, 322)]
tm = Image.new('L', (W, H), 0); d = ImageDraw.Draw(tm); d.line([(x * K, y * K) for x, y in TETHER], fill=255, width=int(5 * K), joint='curve')
tm = np.asarray(tm, np.float32) / 255 * (1 - bg)
body = poly_mask(img.shape, polys=[[(64, 296), (132, 296), (200, 310), (264, 328), (270, 380), (264, 452), (64, 452)],
                                   [(228, 398), (329, 396), (329, 440), (228, 456)],
                                   [(176, 432), (224, 432), (224, 462), (176, 462)]], feather=1)   # + the hose loop under it
solid2 = np.asarray(Image.fromarray(((1 - bg) * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.MinFilter(9)).filter(ImageFilter.GaussianBlur(1)), np.float32) / 255
rova = np.maximum(tm, body * solid2) * (1 - cpoly)                              # the gooseneck the arm holds is the cap's
geo['rovL'] = save_rgba('src/assets/rov_capL.png', img, rova, (28, 0, 344, 464))
# its light beam: the whole lit cone of water (taken out of the base, then added back as light wherever the ROV is)
BEAM = [(214, 296), (312, 286), (374, 356), (414, 470), (420, 626), (196, 626), (166, 470)]
beamm = poly_mask(img.shape, polys=[BEAM], feather=14)
# ---- right ROV (bobs in place)
rb = (772, 132, 948, 248)
geo['rovR'] = save_rgba('src/assets/rov_capR.png', img, poly_mask(img.shape, rects=[rb], feather=2.5), (rb[0] - 4, rb[1] - 4, rb[2] + 4, rb[3] + 4))
# ---- base: water where the cap and the ROVs were
tband = Image.new('L', (W, H), 0); ImageDraw.Draw(tband).line([(x * K, y * K) for x, y in TETHER], fill=255, width=int(11 * K), joint='curve')
hole = grow(cpoly > .03, 9) | (poly_mask(img.shape, polys=[[(318, 372), (372, 372), (372, 446), (318, 446)], [(694, 372), (740, 372), (740, 442), (694, 442)]]) > .5)
hole |= grow(body > .03, 7) | (np.asarray(tband) > 0) | (beamm > .02) | (poly_mask(img.shape, rects=[rb]) > .05)
hole &= ~(poly_mask(img.shape, rects=[(0, 776, 1024, 1536)]) > .5)            # the old stack below stays
base = pushpull(img, ~hole)
hf = blur(hole.astype(np.float32), 3)[..., None]
base = base * (1 - hf) + blur(base, 5) * hf                                        # no blocks in the filled water
rs = np.random.RandomState(5); spk = (rs.rand(H, W) > .9985) & hole
base[spk] += rs.uniform(30, 90, spk.sum())[:, None]                            # marine snow in the filled water
save('src/assets/cap2x.png', base)
# the light the beam adds to the water; under the ROV and the cap it is carried on smoothly from around them
lit = np.clip(img - base, 0, 255)
lit = pushpull(lit, ~(grow(rova > .03, 7) | grow(cpoly > .03, 9)))
light = blur(lit, 3) * beamm[..., None]
LB = (150, 270, 436, 640)
save('src/assets/rov_capL_beam.png', light[LB[1] * K:LB[3] * K, LB[0] * K:LB[2] * K])
geo['rovLbeam'] = {'x': LB[0], 'y': LB[1], 'w': LB[2] - LB[0], 'h': LB[3] - LB[1]}
debug('cap_cut', img, [capa > .5, rova > .5], box=(0, 0, 1024, 900), scale=.4)
debug('cap_base', base, box=(0, 0, 1024, 900), scale=.4)
# the open flange of the old stack: where the oil comes out before the cap lands
geo.update({'flange': (519, 776), 'bore': 38, 'outlets': [(337, 438), (716, 433)], 'eye': (521, 64)})
for side, col in (('l', base[:, :16].mean(axis=1, keepdims=True)), ('r', base[:, -16:].mean(axis=1, keepdims=True))):
    Image.fromarray(np.clip(np.repeat(col, 64, axis=1), 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(6)).resize((64, H // 4)).save(f'src/assets/cap_{side}.png')
write_geo('cap', geo)
print('cap ok')
