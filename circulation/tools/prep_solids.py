"""Solids-control image layers.
- tank_base.png: the three tank surfaces with the painted swirl rings smoothed out (colour + lighting kept),
  used as the base colour of the vortex shader
- solids_base2x.png: the image with the painted hydrocyclone underflow sprays and the arrow on the
  "From Well" pipe painted out (they are animated instead)
- ss_cut_tex.png: tileable cuttings texture taken from the small shaker's own chute
- src/solids.js: geometry"""
import json
import numpy as np
from PIL import Image, ImageFilter
from layers import K, load2x, poly_mask, pushpull, save_rgba, label_mask

img = load2x('solids'); H, W = img.shape[:2]
TANKS = [  # surface ellipse centre (shaft axis), x semi-axis, foreshortening, visible surface polygon, shaft and hub
    {'c': (631, 686), 'rx': 170, 'sq': .17, 'om': 1.2, 'rc': 70, 'shaft': (621, 641, 624, 676), 'hub': (630, 681, 31, 9),
     'poly': [(484, 664), (798, 661), (800, 713), (484, 716)], 'front': [(460, 712), (804, 708), (804, 838), (460, 838)]},
    {'c': (976, 666), 'rx': 125, 'sq': .17, 'om': 1.0, 'rc': 55, 'shaft': (971, 988, 615, 662), 'hub': (973, 663, 27, 6),
     'poly': [(858, 655), (1097, 653), (1098, 693), (858, 697)], 'front': [(858, 690), (1100, 688), (1100, 836), (858, 836)]},
    {'c': (1266, 654), 'rx': 118, 'sq': .17, 'om': 1.1, 'rc': 50, 'shaft': (1260, 1277, 605, 652), 'hub': (1264, 650, 23, 7),
     'poly': [(1168, 644), (1398, 642), (1400, 675), (1168, 677)], 'front': [(1168, 672), (1404, 670), (1404, 830), (1168, 830)]},
]
LABELS = [(552, 738, 782, 822), (928, 714, 1110, 798), (1218, 695, 1400, 778), (108, 562, 246, 638)]
ARROWS = [(500, 392, 612, 442), (775, 398, 876, 444), (1024, 400, 1112, 447), (1452, 678, 1532, 724)]
CONES = [(632, 446), (675, 446), (715, 446), (890, 448), (922, 448), (955, 448), (987, 448)]


def masked_blur(a, m, r):
    mb = np.asarray(Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r)), dtype=np.float32) / 255
    out = np.zeros_like(a)
    for ch in range(3):
        v = np.asarray(Image.fromarray(np.clip(a[..., ch] * m, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r)), dtype=np.float32)
        out[..., ch] = v / np.maximum(mb, 1e-3)
    return out


# tank surfaces: smooth colour (rings removed), plus a little of the original low-frequency light
tb = np.zeros_like(img); ta = np.zeros(img.shape[:2], np.float32)
for T in TANKS:
    m = poly_mask(img.shape, polys=[T['poly']])
    sm = masked_blur(img, m, 14)
    lum = sm.mean(axis=2, keepdims=True)
    sm = sm * .82 + lum * .18                                   # slightly desaturated: the shader adds the highlights back
    tb = np.where(m[..., None] > .5, sm, tb); ta = np.maximum(ta, m)
geo = {'tank_base': save_rgba('src/assets/tank_base.png', tb, ta, (440, 620, 1420, 730))}

# painted underflow sprays below the cones and the pipe arrow -> painted out
base = img.copy()
spr = poly_mask(img.shape, polys=[[(x - 9, y), (x + 9, y), (x + 19, y + 26), (x - 19, y + 26)] for x, y in CONES]) > .5
R_, G_, B_ = img[..., 0], img[..., 1], img[..., 2]
yellow = (R_ > 170) & (G_ > 140) & (B_ < 90)
arrow = yellow & (poly_mask(img.shape, rects=[(50, 280, 150, 326)]) > .5)
arrow = np.asarray(Image.fromarray((arrow * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(5))) > 0
base = pushpull(base, ~(spr | arrow))
Image.fromarray(np.clip(base, 0, 255).astype(np.uint8)).save('src/assets/solids_base2x.png')

# cuttings texture from the small shaker's chute pile: synthesized, tileable, non-repeating
from layers import synth_texture
src = img[486 * K:550 * K, 158 * K:276 * K]
blue = lambda p: ((p[..., 2] > p[..., 0] + 12).mean() > .01)
tex = synth_texture(src, (384, 512), 5200, (9, 20), seed=5, reject=blue)
Image.fromarray(np.clip(tex, 0, 255).astype(np.uint8)).save('src/assets/ss_cut_tex.png')

geo['labels'] = save_rgba('src/assets/sol_labels.png', img, label_mask(img, LABELS))
R_, G_, B_ = img[..., 0], img[..., 1], img[..., 2]
yel = ((R_ > 190) & (G_ > 150) & (B_ < 110)).astype(np.float32)
yel = np.asarray(Image.fromarray((yel * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(.8)), dtype=np.float32) / 255
geo['arrows'] = [save_rgba(f'src/assets/sarr{i}.png', img, yel * (poly_mask(img.shape, rects=[r]) > .5), r) for i, r in enumerate(ARROWS)]
geo.update({'tanks': TANKS, 'cones': CONES,
            'deckA': [(244, 396), (404, 396), (395, 426), (228, 426)], 'deckB': [(214, 429), (390, 429), (378, 459), (200, 459)],
            'chute': [(150, 474), (205, 468), (262, 470), (296, 476), (288, 494), (292, 512), (276, 530), (280, 552), (146, 554)], 'lipB': [(200, 459), (378, 459)],
            'pipe': [(0, 303), (60, 303), (150, 303), (176, 312), (192, 330), (196, 360)]})
open('src/solids.js', 'w').write('const SOL = ' + json.dumps(geo) + ';\n')
print('ok')
