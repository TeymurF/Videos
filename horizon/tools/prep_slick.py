"""Aerial view of the slick (slick.webp): three moving boats cut out with their wakes (the hole is filled by
cloning nearby water), regions for the smoke-column and flame shaders."""
import numpy as np
from common import K, load, up, save, blur, grow, lum, poly_mask, pushpull, save_rgba, write_geo, debug

img = up(load('slick')); H, W = img.shape[:2]
geo = {}
BOATS = [
    {'poly': [(154, 236), (161, 223), (177, 223), (200, 231), (250, 220), (300, 209), (327, 204), (330, 214), (300, 220), (250, 234), (205, 247), (196, 253), (156, 254)],
     'dir': (-.977, .214), 'v': 3.4, 'clone': (0, 46)},
    {'poly': [(1012, 424), (1030, 408), (1042, 408), (1060, 424), (1088, 429), (1130, 433), (1176, 435), (1180, 450), (1178, 474), (1120, 474), (1070, 463), (1058, 452), (1020, 448), (1011, 437)],
     'dir': (-.998, -.05), 'v': 3.0, 'clone': (0, -58)},
    {'poly': [(899, 505), (909, 492), (924, 488), (936, 491), (960, 504), (1000, 529), (1040, 542), (1110, 552), (1170, 566), (1204, 576), (1204, 594), (1160, 590), (1100, 579), (1050, 574), (1000, 564), (985, 558), (930, 543), (912, 550), (896, 544), (896, 523)],
     'dir': (-.989, -.15), 'v': 3.0, 'clone': (30, 104)},
]
base = img.copy()
for i, b in enumerate(BOATS):
    m = poly_mask(img.shape, polys=[b['poly']], feather=1.6)
    xs = [p[0] for p in b['poly']]; ys = [p[1] for p in b['poly']]
    box = (min(xs) - 4, min(ys) - 4, max(xs) + 4, max(ys) + 4)
    b['sprite'] = save_rgba(f'src/assets/sboat{i}.png', img, m, box)
    # fill: the same shape of water copied from nearby, blended in with a soft edge
    hole = poly_mask(img.shape, polys=[b['poly']], feather=0)
    soft = np.clip(poly_mask(img.shape, polys=[b['poly']], feather=5) * 1.6, 0, 1)
    ox, oy = int(b['clone'][0] * K), int(b['clone'][1] * K)
    src = np.roll(np.roll(img, -oy, axis=0), -ox, axis=1)
    # texture from the clone, low-frequency colour from the surroundings (pushed into the hole)
    smooth = pushpull(img, ~grow(soft > .02, 3))
    src = blur(smooth, 10) + (src - blur(src, 10))
    base = base * (1 - soft[..., None]) + src * soft[..., None]
save('src/assets/slick2x.png', base)
debug('slick_boats', base, box=(120, 190, 1200, 600), scale=.6)
geo['boats'] = [{k: b[k] for k in ('sprite', 'dir', 'v')} for b in BOATS]
geo['smoke'] = [[(1326, 266), (1398, 266), (1424, 205), (1500, 140), (1604, 60), (1660, 0), (1376, 0), (1354, 60), (1332, 150), (1320, 222)]]
geo['burn'] = [[(1290, 222), (1412, 222), (1412, 270), (1290, 270)]]
geo['flares'] = [[(760, 244), (792, 244), (792, 298), (760, 298)], [(980, 238), (1008, 238), (1008, 292), (980, 292)]]
write_geo('slick', geo)
print('slick ok')
