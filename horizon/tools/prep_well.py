"""Well bottom (well.webp): float-valve flappers cut out (they flutter in the flow), casing fluids as tileable
column textures (the fluid column is drawn live: mud, the seawater front, the well flowing), mirrored rock either
side for wide shots."""
import numpy as np
from PIL import Image
from common import K, load, up, save, blur, grow, lum, poly_mask, pushpull, save_rgba, write_geo, debug

img = up(load('well')); H, W = img.shape[:2]
geo = {}
yy, xx = np.mgrid[0:H, 0:W] / K
def ell(cx, cy, a, b, ang):
    c, s = np.cos(ang), np.sin(ang); u = (xx - cx) * c + (yy - cy) * s; v = -(xx - cx) * s + (yy - cy) * c
    return (u / a) ** 2 + (v / b) ** 2
FLAP = [{'hinge': (472.5, 1067.5), 'tip': (537, 1103), 'cav': (465, 1057, 548, 1112)},
        {'hinge': (472.5, 1137.5), 'tip': (538, 1173), 'cav': (465, 1122, 548, 1185)}]
base = img.copy()
for i, f in enumerate(FLAP):
    (hx, hy), (tx, ty) = f['hinge'], f['tip']
    cx, cy = (hx + tx) / 2 + 1, (hy + ty) / 2; ang = np.arctan2(ty - hy, tx - hx); a = np.hypot(tx - hx, ty - hy) / 2 + 7
    e = ell(cx, cy, a, 14, ang)
    hinge = (xx - hx) ** 2 + (yy - hy) ** 2 < 9 ** 2
    m = np.clip((1.12 - e) / .12, 0, 1); m = np.maximum(m, hinge * 1.0)
    m = np.asarray(Image.fromarray((m * 255).astype(np.uint8)).filter(__import__('PIL.ImageFilter', fromlist=['x']).GaussianBlur(1.2)), np.float32) / 255
    x0, y0, x1, y1 = f['cav']
    f['sprite'] = save_rgba(f'src/assets/flap{i}.png', img, m, (x0 - 6, y0 - 6, x1 + 4, y1 + 6))
    f['ang'] = float(ang)
    hole = grow(m > .05, 5) & (poly_mask(img.shape, rects=[(x0, y0, x1, y1)]) > .5)
    # behind the flapper: the dark cavity (filled from its own dark pixels only)
    L = lum(img); cav = poly_mask(img.shape, rects=[(x0, y0, x1, y1)]) > .5
    known = ~hole & (~cav | (L < 105))
    base = pushpull(base, known)
    fill = base[hole]; base[hole] = fill * .92 + np.random.RandomState(i).standard_normal(fill.shape[:1])[:, None] * 2
save('src/assets/well2x.png', base)
debug('well_flaps', base, box=(440, 1030, 580, 1215), scale=1)
# ---- fluid column textures (tileable along y)
def tileable_y(a):
    n = a.shape[0] // 2; w = np.linspace(0, 1, n)[:, None, None]
    return a[n:2 * n] * (1 - w) + a[:n] * w
CX0, CX1 = 459, 554
sw = img[12 * K:500 * K, CX0 * K:CX1 * K]
mud = img[540 * K:1030 * K, CX0 * K:CX1 * K]
save('src/assets/sw_tex.png', tileable_y(sw)); save('src/assets/mud_tex.png', tileable_y(mud))
# the mud in the open annulus channel on the left (it streams down when the well starts flowing)
ann = img[560 * K:820 * K, 411 * K:440 * K]
save('src/assets/ann_tex.png', tileable_y(ann))
# ---- rock either side, mirrored
for side, sl in (('l', slice(0, 300 * K)), ('r', slice(W - 300 * K, W))):
    a = img[:, sl][:, ::-1] * .86
    Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).resize((300, H // 2), Image.LANCZOS).save(f'src/assets/well_{side}.png')
geo.update({'flaps': FLAP, 'col': [CX0, CX1], 'iface': 517, 'fc': [1037, 1202], 'shoe': [1300, 1342]})
write_geo('well', geo)
print('well ok')
