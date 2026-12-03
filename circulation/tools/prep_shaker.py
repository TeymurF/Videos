"""Shale shaker layers: every painted mud surface is removed so the animation can replace it completely.
Outputs (src/assets): shaker_base2x.png (no painted mud: deck shows bare screen, pour/drips/pan painted out),
cut_tex.png (cuttings close-up from the image's own inset photo, tileable), mud_tex.png (the painted mud on the
deck, tileable), shaker_labels.png; src/shaker.js with the regions."""
import json
import numpy as np
from PIL import Image, ImageFilter
from layers import K, load2x, poly_mask, pushpull, label_mask, save_rgba

img = load2x('shaker'); H, W = img.shape[:2]
REG = {
    'pour': [(474, 246), (558, 246), (564, 306), (468, 306)],
    'tray': [(418, 284), (664, 284), (664, 314), (418, 314)],
    'spill': [(470, 360), (694, 360), (704, 450), (474, 446)],
    'deck': [(466, 400), (690, 410), (800, 420), (1100, 474), (1356, 534), (1352, 556), (1150, 632), (1000, 598), (465, 482)],
    'drips': [(462, 488), (1004, 604), (1010, 690), (402, 590)],
    'pan': [(400, 578), (470, 568), (1012, 652), (1014, 716), (996, 726), (398, 618)],
    'fall': [(1146, 634), (1352, 554), (1380, 590), (1418, 680), (1400, 704), (1300, 703), (1222, 706), (1186, 696), (1156, 662)],
    'pile': [(1206, 706), (1300, 700), (1404, 690), (1470, 712), (1560, 748), (1590, 768), (1250, 772), (1196, 720)],
}
LABELS = [(186, 120, 392, 205), (276, 196, 310, 240),            # inlet
          (158, 258, 412, 378), (400, 318, 488, 352),            # feed box
          (1074, 336, 1312, 430), (1016, 418, 1100, 486),        # screen deck
          (1374, 438, 1660, 564), (1332, 548, 1404, 630),        # cuttings discharge
          (438, 728, 692, 808), (680, 672, 712, 740),            # underflow pan
          (1150, 790, 1452, 912), (1090, 836, 1160, 860)]        # cleaned mud outlet
m = lambda k: poly_mask(img.shape, polys=[REG[k]]) > .5
yellow = (img[..., 0] > 150) & (img[..., 1] > 100) & (img[..., 2] < 110) & (img[..., 0] > img[..., 2] + 70)
base = img.copy()
# deck: bare screen tiled from the clean mesh near the far edge, following the deck slope
pat = img[436 * K:466 * K, 846 * K:1010 * K]; ph, pw = pat.shape[:2]
yy, xx = np.mgrid[0:H, 0:W]
slope = .19
u = (xx - 846 * K) % pw; v = ((yy - 436 * K) - slope * (xx - 846 * K)).astype(int) % ph
mesh = pat[v, u]
shade = np.asarray(Image.fromarray(np.clip(img.mean(axis=2), 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(30)), dtype=np.float32)
mesh = mesh * np.clip((shade / max(1, shade[m('deck')].mean()))[..., None], .6, 1.2) * .85
dk = m('deck'); base[dk] = mesh[dk]
# pour, tray, spill, drips, pan, fall: painted out from their surroundings (non-mud pixels)
hole = m('pour') | m('spill') | m('drips') | m('pan') | m('fall') | m('tray')
known = ~hole & ~(yellow & (poly_mask(img.shape, rects=[(400, 240, 1420, 760)]) > .5))
known |= dk
base = pushpull(base, known)
base[~known] += np.random.RandomState(3).standard_normal((H, W))[..., None][~known] * 3
fl = m('fall')
base[fl] = base[fl] * .55
dr = m('drips') & ~dk
t_ = np.clip((yy - 490 * K) / (220 * K), 0, 1)[..., None]
base[dr] = (np.array([46, 42, 38]) * (1 - t_) + np.array([70, 62, 50]) * t_)[dr] + np.random.RandomState(4).standard_normal((H, W, 1))[dr] * 4
Image.fromarray(np.clip(base, 0, 255).astype(np.uint8)).save('src/assets/shaker_base2x.png')


def tileable(a, axis=1):
    """mirror-free seamless tile: cross-fade the two halves"""
    n = a.shape[axis] // 2
    a1 = np.take(a, range(0, n), axis=axis); a2 = np.take(a, range(n, 2 * n), axis=axis)
    w = np.linspace(0, 1, n); w = w.reshape((1, n, 1) if axis == 1 else (n, 1, 1))
    return a2 * (1 - w) + a1 * w


from layers import synth_texture
cut = synth_texture(img[226 * K:410 * K, 1366 * K:1640 * K], (512, 768), 3000, (12, 26), seed=3)
Image.fromarray(np.clip(cut, 0, 255).astype(np.uint8)).save('src/assets/cut_tex.png')
pile = synth_texture(img[706 * K:760 * K, 1330 * K:1540 * K], (256, 512), 1400, (8, 18), seed=4)
Image.fromarray(np.clip(pile, 0, 255).astype(np.uint8)).save('src/assets/pile_tex.png')
mud = img[438 * K:498 * K, 520 * K:780 * K]
mud = tileable(mud, 1)
Image.fromarray(np.clip(mud, 0, 255).astype(np.uint8)).save('src/assets/mud_tex.png')
geo = {'labels': save_rgba('src/assets/shaker_labels.png', img, label_mask(img, LABELS)), 'reg': REG, 'slope': slope}
open('src/shaker.js', 'w').write('const SG = ' + json.dumps(geo) + ';\n')
print('ok', cut.shape, mud.shape)
