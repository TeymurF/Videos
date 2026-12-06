"""Burning rig (fire.webp): base with lifeboats and the fire-monitor jets taken out (both animated),
the derrick/crane lattice as an overlay (so the flames can move behind it), regions for the fire, smoke and sea shaders."""
import numpy as np
from common import K, load, up, save, blur, grow, lum, poly_mask, pushpull, save_rgba, write_geo, debug

img = up(load('fire')); H, W = img.shape[:2]
geo = {}
L = lum(img)
# ---- lifeboats: body + a stretch of their own wake (the wake moves with the boat)
BOATS = [  # body polygon, sprite box, wake side (-1: wake to the left), velocity px/s
    {'body': [(55, 397), (101, 397), (102, 413), (55, 413)], 'box': (48, 390, 142, 418), 'wake': 1, 'v': -2.6, 'light': (73, 396)},
    {'body': [(218, 423), (278, 423), (279, 452), (218, 452)], 'box': (176, 418, 284, 455), 'wake': -1, 'v': 2.4, 'light': (239, 426)},
    {'body': [(115, 448), (208, 448), (209, 493), (115, 493)], 'box': (74, 444, 215, 496), 'wake': -1, 'v': 2.0, 'light': (147, 451)},
]
holes = np.zeros((H, W), bool)
xx = np.arange(W)[None, :] / K
for i, b in enumerate(BOATS):
    body = poly_mask(img.shape, polys=[b['body']], feather=1.5)
    x0, y0, x1, y1 = b['box']; bx0, bx1 = b['body'][0][0], b['body'][1][0]
    ramp = np.clip((xx - x0) / max(1, bx0 - x0), 0, 1) if b['wake'] < 0 else np.clip((x1 - xx) / max(1, x1 - bx1), 0, 1)
    wake = poly_mask(img.shape, rects=[(x0, y0 + 3, x1, y1 - 2)], feather=2.5) * ramp ** 1.5
    bright = np.clip((L - blur(L, 6) - 6) / 30, 0, 1)                      # only the white foam of the wake
    a = np.maximum(body, wake * bright)
    b['sprite'] = save_rgba(f'src/assets/lifeboat{i}.png', img, a, b['box'])
    holes |= grow(body > .05, 5)
# ---- fire-monitor jets: two thin bright arcs from the supply vessel's monitors to the rig
ARCS = [[(866, 362), (852, 336), (838, 319), (818, 304), (796, 296), (776, 294), (756, 298), (736, 306), (722, 315), (710, 326)],
        [(861, 386), (842, 367), (824, 351), (806, 336), (790, 323), (772, 313), (754, 307), (738, 304), (724, 307), (714, 312)]]
arcband = np.zeros((H, W), np.float32)
from PIL import Image, ImageDraw
mb = Image.new('L', (W, H), 0); d = ImageDraw.Draw(mb)
for a in ARCS: d.line([(x * K, y * K) for x, y in a], fill=255, width=int(9 * K), joint='curve')
arcband = np.asarray(mb, np.float32) / 255
jet = (arcband > .5) & (L - blur(L, 7) > 4)
jet = grow(jet, 5)
holes |= jet
base = pushpull(img, ~holes)
save('src/assets/fire2x.png', base)
debug('fire_holes', img, [holes, arcband > .5], box=(0, 250, 1024, 520))
# ---- the lattice in front of the flames: dark members against the fire (kept still over the moving fire)
STRUCT = [[(488, 78), (534, 78), (566, 300), (458, 300)],                       # derrick
          [(372, 108), (400, 108), (478, 262), (446, 270)],                     # left crane boom
          [(652, 168), (676, 168), (622, 320), (596, 312)],                     # right crane boom
          [(450, 186), (575, 186), (575, 212), (450, 212)]]                     # drill floor / substructure
sm = poly_mask(img.shape, polys=STRUCT, feather=1.5)
Lb = blur(L, 5)
dark = np.clip((Lb - L - 4) / 26, 0, 1)                                         # darker than the fire around it
dark = np.maximum(dark, np.clip((150 - L) / 70, 0, 1) * .9)                     # or just dark
dark = np.asarray(Image.fromarray((dark * 255).astype(np.uint8)).filter(__import__('PIL.ImageFilter', fromlist=['x']).GaussianBlur(.8)), np.float32) / 255
geo['struct'] = save_rgba('src/assets/fire_struct.png', img, sm * dark, (360, 70, 690, 325))
debug('fire_struct', img, [sm * dark > .5], box=(360, 0, 760, 330), scale=1)
# ---- shader regions (original px)
geo['flame'] = [[(540, 6), (600, 0), (648, 24), (676, 60), (704, 110), (694, 150), (650, 168), (610, 196), (604, 250), (586, 262), (548, 258), (540, 180), (526, 150), (536, 92)],
                [(470, 96), (536, 96), (562, 250), (562, 300), (440, 300), (440, 252)],                       # inside the derrick, down to the drill floor fires
                [(326, 236), (392, 236), (396, 304), (326, 304)]]                                              # deck fire, left
geo['plume'] = [[(452, 0), (572, 0), (572, 40), (540, 96), (488, 96), (452, 40)]]
geo['smoke'] = [[(600, 0), (1024, 0), (1024, 200), (930, 214), (820, 176), (740, 150), (700, 140), (690, 96), (640, 40)],
                [(312, 200), (360, 200), (392, 236), (326, 250), (300, 236)]]
geo['mist'] = [[(700, 296), (800, 290), (806, 420), (700, 424)]]
geo['sea'] = {'hy': 372, 'by': 520, 'box': [0, 372, 1024, 524],
              'rig': [(266, 360), (752, 360), (752, 380), (730, 436), (300, 436), (266, 404)],
              'ves': [(802, 328), (970, 328), (970, 454), (802, 454)]}
geo['boats'] = [{k: b[k] for k in ('sprite', 'v', 'light', 'box')} for b in BOATS]
geo['arcs'] = ARCS
write_geo('fire', geo)
print('fire ok')
