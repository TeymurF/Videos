"""Mud pump layers.
Kinematics (all on one shaft axis C): the bull gear sits on the crankshaft and turns with it; the
connecting rod's big end orbits C on the crank radius, its small end rides the crosshead pin, and the
crosshead + pony rod + piston slide on a straight line (slider-crank).
Outputs (src/assets): pump_base2x.png (moving parts removed), pump_fg.png (static parts in front of the
gear), gear_face.png (face-on bull gear), gear_shade.png (the photo's lighting on the gear),
rod_u.png / rod_l.png (connecting rods), xhead.png (crosshead, pony rod, piston), plate.png,
pump_labels.png; and src/pump.js with the geometry."""
import json, math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from layers import K, load2x, poly_mask, pushpull, label_mask, save_rgba

img = load2x('pump'); H, W = img.shape[:2]
C = (300, 432); RX, RY = 172, 242                     # bull gear (tooth tips), seen at an angle
B0 = (352, 418); S0 = (643, 457)                       # upper rod: big end, small end (crosshead pin)
G0 = (442, 553); E0 = (535, 474)                       # lower rod (another throw): big end, far end

ROD_U = dict(circles=[(352, 418, 50)], polys=[[(392, 384), (470, 405), (575, 424), (612, 428), (612, 478), (575, 474), (470, 462), (400, 474)]])
ROD_L = dict(circles=[(442, 553, 36)], polys=[[(386, 534), (416, 530), (420, 574), (386, 574)], [(450, 514), (522, 453), (552, 461), (554, 502), (482, 562)]])
XH = dict(rects=[(572, 398, 700, 510), (700, 420, 950, 494), (950, 398, 1170, 530)])
PLATE = (697, 375, 753, 567)
PILLOW = (165, 374, 336, 526)
LABELS = [(198, 314, 338, 362), (272, 358, 304, 436),              # crankshaft
          (293, 690, 508, 745), (376, 528, 476, 700),              # connecting rod
          (543, 650, 698, 704), (606, 480, 676, 660),              # crosshead
          (726, 646, 892, 726), (732, 540, 780, 655),              # crosshead guide
          (748, 200, 884, 280), (812, 268, 884, 452),              # plunger
          (972, 192, 1184, 244), (1116, 230, 1248, 340),           # discharge valve
          (1356, 425, 1596, 480), (1296, 468, 1384, 540),          # cylinder (liner)
          (1002, 684, 1200, 726), (1176, 620, 1264, 700),          # suction valve
          (1446, 590, 1670, 664), (1496, 650, 1566, 770),          # suction manifold
          (1422, 66, 1670, 144), (1404, 132, 1474, 192)]           # discharge manifold

gearE = poly_mask(img.shape, ellipses=[(C[0], C[1], RX + 3, RY + 3)]) > .5
rodU = poly_mask(img.shape, **ROD_U) > .5
rodL = poly_mask(img.shape, **ROD_L) > .5
xh = poly_mask(img.shape, **XH) > .5
pillow = poly_mask(img.shape, rects=[PILLOW]) > .5
R_, G_, B_ = img[..., 0], img[..., 1], img[..., 2]
lum = .3 * R_ + .59 * G_ + .11 * B_
red = (R_ > 1.35 * G_) & (R_ > 1.35 * B_) & (R_ > 70)

# --- static foreground in front of the gear: pillow block (rods painted out of it), brackets, linkage
grow = lambda m, n: np.asarray(Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(n))) > 0
rods = grow(rodU | rodL, 5)
fg_sel = gearE & ((~red & (lum > 55)) | pillow) & ~rods
fg_src = pushpull(img, fg_sel | ~gearE)                   # rods painted out with surrounding foreground colours
fg_sel = fg_sel | (pillow & rods)
fg_a = np.asarray(Image.fromarray((fg_sel * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.2)), dtype=np.float32) / 255
fg_a *= gearE
geo = {'fg': save_rgba('src/assets/pump_fg.png', fg_src, fg_a, (C[0] - RX - 6, C[1] - RY - 6, C[0] + RX + 6, C[1] + RY + 6))}

# --- base: gear area -> dark interior; rods and the sliding group -> painted out
base = img.copy()
yy, xx = np.mgrid[0:H, 0:W] / K
dark = np.stack([22 + 10 * (1 - (yy - C[1] + RY) / (2 * RY)), 14 + 6 * (1 - (yy - C[1] + RY) / (2 * RY)), 12 + 4 * np.ones_like(yy)], -1)
base[gearE] = dark[gearE]
VALVES = {'vd': (1226, 297, 1304, 379), 'vds': (1246, 262, 1292, 299), 'vs': (1216, 527, 1307, 558), 'vss': (1243, 557, 1289, 583)}
valv = poly_mask(img.shape, rects=list(VALVES.values())) > .5
known = ~(((rodU | rodL | xh) & ~gearE) | valv)
base = pushpull(base, known)
noise = np.random.RandomState(2).standard_normal(base.shape[:2])[..., None] * 3
base[~known] += noise[~known]
Image.fromarray(np.clip(base, 0, 255).astype(np.uint8)).save('src/assets/pump_base2x.png')

# valve pockets behind the discs: dark, as the inside of the fluid end
base[valv] = base[valv] * .45
Image.fromarray(np.clip(base, 0, 255).astype(np.uint8)).save('src/assets/pump_base2x.png')
# --- sprites
f = lambda m: np.asarray(Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1)), dtype=np.float32) / 255
geo['rod_u'] = save_rgba('src/assets/rod_u.png', img, f(rodU), (300, 366, 616, 490))
geo['rod_l'] = save_rgba('src/assets/rod_l.png', img, f(rodL), (382, 450, 558, 592))
xa = poly_mask(img.shape, **XH, feather=1.5)
geo['xhead'] = save_rgba('src/assets/xhead.png', img, xa, (570, 396, 1172, 532))
for k, r in VALVES.items():
    geo[k] = save_rgba(f'src/assets/{k}.png', img, poly_mask(img.shape, rects=[r], feather=.8), r)
geo['plate'] = save_rgba('src/assets/plate.png', img, poly_mask(img.shape, rects=[PLATE], feather=1), (PLATE[0] - 2, PLATE[1] - 2, PLATE[2] + 2, PLATE[3] + 2))
geo['labels'] = save_rgba('src/assets/pump_labels.png', img, label_mask(img, LABELS))

# --- bull gear: face-on texture + the photo's lighting
reds = img[red & gearE]
lit = np.percentile(reds, 88, axis=0)
Rf = RY * K                                                  # face radius in texture px
S = 2 * Rf + 8
face = Image.new('RGBA', (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(face)
c0 = S / 2
col = (204, 54, 40)
dk = (118, 26, 18)
N = 150
pts = []
for i in range(N):
    a0 = 2 * math.pi * i / N
    for da, r in ((-.42, .935), (-.24, 1.0), (.24, 1.0), (.42, .935)):
        a = a0 + da * 2 * math.pi / N; pts.append((c0 + math.cos(a) * Rf * r, c0 + math.sin(a) * Rf * r))
d.polygon(pts, fill=col)
d.ellipse((c0 - Rf * .94, c0 - Rf * .94, c0 + Rf * .94, c0 + Rf * .94), fill=col)
for r, w, cc in ((.80, 6, dk), (.93, 3, dk), (.36, 6, dk), (.22, 5, dk)):
    d.ellipse((c0 - Rf * r, c0 - Rf * r, c0 + Rf * r, c0 + Rf * r), outline=cc, width=w)
for i in range(6):                                           # lightening windows in the web
    a = 2 * math.pi * i / 6; poly = []
    for k in range(25):
        t = a - .36 + .72 * k / 24; poly.append((c0 + math.cos(t) * Rf * .74, c0 + math.sin(t) * Rf * .74))
    for k in range(25):
        t = a + .30 - .60 * k / 24; poly.append((c0 + math.cos(t) * Rf * .44, c0 + math.sin(t) * Rf * .44))
    d.polygon(poly, fill=(18, 10, 8, 255))
    d.line(poly + [poly[0]], fill=tuple(int(v * 1.15) if j < 3 else 255 for j, v in enumerate(col + (255,))), width=4)
for i in range(10):                                          # hub bolts
    a = 2 * math.pi * i / 10; x, y = c0 + math.cos(a) * Rf * .29, c0 + math.sin(a) * Rf * .29
    d.ellipse((x - 11, y - 11, x + 11, y + 11), fill=(70, 66, 64, 255), outline=(30, 28, 26, 255), width=3)
d.ellipse((c0 - Rf * .2, c0 - Rf * .2, c0 + Rf * .2, c0 + Rf * .2), fill=(40, 36, 34, 255))
arr = np.asarray(face, dtype=np.float32)
rs = np.random.RandomState(9)
arr[..., :3] *= (1 + rs.standard_normal(arr.shape[:2])[..., None] * .03)
Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), 'RGBA').save('src/assets/gear_face.png')
# lighting: photo luminance on red pixels, relative to the lit colour, smoothed and spread
sh = np.zeros_like(img); m = red & gearE
sh[m] = (lum[m] / (.3 * lit[0] + .59 * lit[1] + .11 * lit[2]))[:, None]
sh = pushpull(sh * 255, m)[..., 0] / 255
sh = np.asarray(Image.fromarray(np.clip(sh * 255, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(14)), dtype=np.float32) / 255
sh = np.clip(sh, .32, 1)
geo['shade'] = save_rgba('src/assets/gear_shade.png', np.zeros_like(img), 1 - sh, (C[0] - RX - 4, C[1] - RY - 4, C[0] + RX + 4, C[1] + RY + 4))
geo.update({'C': C, 'RX': RX, 'RY': RY, 'B0': B0, 'S0': S0, 'G0': G0, 'E0': E0, 'faceR': Rf, 'faceS': S})
open('src/pump.js', 'w').write('const PG = ' + json.dumps(geo) + ';\n')
print(json.dumps(geo)[:300])
