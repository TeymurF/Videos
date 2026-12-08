"""Frac pad from the air (scenes 2 and 10).
- The long blue hose from the water tank straight to the first pump trailer is wrong (water goes to the blender
  first; the blender feeds the pumps): it is painted out and the ground filled in behind it.
- Mask of the water surface in the tank (railings excluded) for the ripple shader.
- Geometry for the moving sand on the conveyor, the 16 engine exhausts, the wireline."""
import numpy as np
from common import load, up, save, blur, lum, write_geo, debug, grow, K
from layers import poly_mask, pushpull, save_rgba, synth_texture

img = up(load('pad'))
H2, W2 = img.shape[:2]
# ---- the wrong hose
hose = [(296, 581), (300, 583), (330, 587), (360, 588), (392, 583), (412, 577),
        (424, 570), (438, 568), (438, 593), (432, 594), (416, 599), (395, 603), (360, 605), (320, 603), (296, 600)]
m = poly_mask(img.shape, polys=[hose]) > .5
R, G, B = img[..., 0], img[..., 1], img[..., 2]
near = poly_mask(img.shape, rects=[(296, 560, 440, 610)]) > .5
bluish = (B > R + 12) & near
m = m | grow(bluish & grow(m, 9), 5)
# ground colour under it: smooth fill from the ground-coloured pixels around (tan or in shadow, not the tank's blue/grey)
ring = grow(m, 25) & ~m
groundish = ((R > B + 18) | (lum(img) < 70)) & ~(B > R + 5)
fill = pushpull(img, ring & groundish)
# ground grain from a patch of clean ground nearby, high-passed and laid over the smooth fill
src = img[int(606 * K):int(640 * K), int(300 * K):int(430 * K)]
tex = synth_texture(src, (int(70 * K), int(210 * K)), 260, (9, 20), seed=3)
hp = tex - blur(tex, 3)
y0, x0 = int(542 * K), int(240 * K)
fill[y0:y0 + hp.shape[0], x0:x0 + hp.shape[1]] += hp * .95
a = blur(m.astype(np.float32), 1.0)[..., None]
img = img * (1 - a) + fill * a
# its first bend, from the tank's valve down to the ground: the tank wall behind it is copied from one panel to the
# left (the seams repeat every 76 px), the ground below from the fill; the valve itself stays on the tank
R, G, B = img[..., 0], img[..., 1], img[..., 2]
box = poly_mask(img.shape, rects=[(246, 549, 300, 603)]) > .5
bend = poly_mask(img.shape, polys=[[(249, 555), (258, 551), (265, 555), (271, 565), (281, 574), (298, 578), (300, 600), (280, 599), (265, 594), (255, 586), (249, 573), (246, 562)]]) > .5
hb = (grow(box & (B > 105) & (B > R + 55), 5) & box) | bend
sh = int(76 * K)
wall = np.roll(img, sh, axis=1)
yy = np.arange(img.shape[0])[:, None, None] / K
xx = np.arange(img.shape[1])[None, :, None] / K
wsel = np.clip((585 - yy) / 2.5, 0, 1) * np.clip((285 - xx) / 2.5, 0, 1)   # tank wall above its base line and left of its edge; ground elsewhere
gfill = pushpull(img, grow(hb, 21) & ~hb & ((R > B + 18)))
gfill[y0:y0 + hp.shape[0], x0:x0 + hp.shape[1]] += hp * .95
rep = wall * wsel + gfill * (1 - wsel)
a = blur(hb.astype(np.float32), .9)[..., None]
img = img * (1 - a) + rep * a
save('src/assets/pad2x.png', img)
debug('pad_hose', img, (), box=(200, 520, 480, 620), scale=1)

# ---- water in the tank: inside the rim's ellipse, blue-green pixels only (the railings and posts stay out)
R, G, B = img[..., 0], img[..., 1], img[..., 2]
ell = poly_mask(img.shape, ellipses=[(166, 445.5, 124, 22.5)])
blue = np.clip((B - R - 8) / 25, 0, 1) * np.clip((G - R) / 20, 0, 1)
wm = ell * blue
wm = blur(wm, .8)
g_water = save_rgba('src/assets/pad_water.png', img, wm, box=(38, 420, 294, 472))

geo = {
    'water': g_water,
    # the belt: tail (low, by the silos) to head (high, over the bin), and the belt's half-width
    'belt': [[426, 393], [539, 252]], 'beltW': 4.2,
    'fall': [[540, 254], [548, 291]],          # sand dropping from the head pulley into the bin
    # engine exhausts: top of each pump unit's cooler, near side row (left) and far side row (right)
    'exh': [[520, 497], [547, 462], [571, 428], [596, 401], [617, 373], [640, 345], [660, 326], [676, 302],
            [1117, 517], [1095, 477], [1083, 442], [1068, 411], [1053, 382], [1043, 357], [1030, 332], [1020, 302]],
    'wire': [[1302, 372], [1297, 431], [1305, 214]],   # drum at the back of the truck, bottom sheave, top sheave
    'trees': [[1300, 452], [1345, 500], [1395, 556], [1458, 628]],
}
write_geo('pad', geo)
print('pad ok', g_water)
