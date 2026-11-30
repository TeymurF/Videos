"""Images for the filling version:
  clean2x.png - the cutaway with the labels and arrows removed from inside the window
                (used as the texture of the settled oil and water)
  empty2x.png - the same vessel with an empty interior: back wall lit like the gas space,
                with the inlet diverter, the weir and the demister kept
"""
import numpy as np
from PIL import Image, ImageFilter, ImageDraw

K = 2
op = Image.open('src/assets/open.webp').convert('RGB')
a = np.asarray(op, dtype=np.float32).copy()


def patch(x0, y0, x1, y1, side=-1, gap=6, feather=5):
    """replace a rectangle with the same rows copied from beside it (layers are horizontal)"""
    w = x1 - x0
    sx0 = x0 - w - gap if side < 0 else x1 + gap
    src = a[y0:y1, sx0:sx0 + w].copy()
    m = np.ones((y1 - y0, w), np.float32)
    for i in range(feather):
        k = (i + 1) / (feather + 1); m[i, :] *= k; m[-1 - i, :] *= k; m[:, i] *= k; m[:, -1 - i] *= k
    a[y0:y1, x0:x1] = a[y0:y1, x0:x1] * (1 - m[..., None]) + src * m[..., None]


# labels and arrows inside the window
patch(712, 270, 820, 330)             # Gas
patch(706, 420, 828, 482)             # Oil
patch(696, 558, 836, 624)             # Water
patch(396, 262, 588, 334, side=1)     # Inlet Diverter box
patch(394, 330, 456, 392, side=1)     # its leader line
patch(612, 316, 654, 374)             # arrows
patch(850, 284, 890, 354)
patch(902, 298, 942, 358)
clean = Image.fromarray(a.clip(0, 255).astype(np.uint8))
clean.resize((op.width * K, op.height * K), Image.LANCZOS).filter(ImageFilter.UnsharpMask(2, 55, 2)).save('src/assets/clean2x.png')

# empty interior: the gas space continued down, darker toward the bottom of the vessel
X0, Y0, X1, Y1 = 330, 218, 1240, 648
e = a.copy()
patch(1044, 350, 1242, 416)            # Weir box (right of the weir, rows of plain gas space)
patch(1030, 408, 1064, 470, side=1)    # its leader line
e[:] = a
# smooth back wall: vertical colour profile and horizontal lighting taken from the plain gas space
rows_top = a[226:300, 440:940].mean(axis=1)                       # (74,3)
col_light = a[228:300, X0:X1].mean(axis=(0, 2))
col_light = np.convolve(np.pad(col_light, 80, mode='edge'), np.ones(161) / 161, mode='valid')
col_light = col_light / col_light[110:600].mean()
H = Y1 - 226
prof = np.zeros((H, 3), np.float32)
for i in range(H):
    y = 226 + i
    if y < 300: prof[i] = rows_top[i]
    else:
        k = (y - 300) / (Y1 - 300)
        prof[i] = rows_top[-1] * (1 - .62 * k ** .9) + np.array([30, 22, 14], np.float32) * (.62 * k ** .9)
wall = prof[:, None, :] * np.clip(col_light, .7, 1.25)[None, :, None]
rs = np.random.RandomState(4)
big = np.asarray(Image.fromarray((rs.rand(H // 8 + 2, (X1 - X0) // 8 + 2) * 255).astype(np.uint8)).resize(((X1 - X0) // 8 * 8 + 16, H // 8 * 8 + 16), Image.BICUBIC), dtype=np.float32)[:H, :X1 - X0] / 255 - .5
wall *= (1 + .07 * big)[..., None]
wall += rs.standard_normal((H, X1 - X0, 1)) * 1.6
keep = e[226:Y1, X0:X1].copy()
e[226:Y1, X0:X1] = wall
for i, k in enumerate(np.linspace(0, 1, 40)):
    y = Y1 - 40 + i; e[y, X0:X1] *= (1 - .35 * k)
# demister back from the original, feathered
dm = np.zeros((Y1 - 226, X1 - X0), np.float32); dm[0:76, 958 - X0:1150 - X0] = 1
dm = np.asarray(Image.fromarray((dm * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(3)), dtype=np.float32) / 255
e[226:Y1, X0:X1] = e[226:Y1, X0:X1] * (1 - dm[..., None]) + keep * dm[..., None]
# internals: diverter plate as in the original, weir plate repainted (the original shows liquid through it)
dv = Image.new('L', op.size, 0); ImageDraw.Draw(dv).rounded_rectangle((325, 330, 394, 521), 14, fill=255)
dv = np.asarray(dv.filter(ImageFilter.GaussianBlur(1.5)), dtype=np.float32)[..., None] / 255
e = e * (1 - dv) + a * dv
g = np.linspace(1, .72, 648 - 424)[:, None, None]
e[424:648, 984:1012] = np.array([64, 66, 70], np.float32) * g
xs = np.linspace(0, 1, 1031 - 1012)[None, :, None]
e[424:648, 1012:1031] = (np.array([206, 208, 212], np.float32) * (1 - .25 * xs)) * g
e[424:648, 1012:1014] *= .7
e[424:430, 984:1031] = np.array([170, 170, 172], np.float32)
emp = Image.fromarray(e.clip(0, 255).astype(np.uint8))
# window edge: blend the new interior into the original rim
m = Image.new('L', op.size, 0); ImageDraw.Draw(m).rounded_rectangle((334, 224, 1236, 646), 46, fill=255)
m = m.filter(ImageFilter.GaussianBlur(2.5))
final = op.copy(); final.paste(emp, (0, 0), m)
final.resize((op.width * K, op.height * K), Image.LANCZOS).filter(ImageFilter.UnsharpMask(2, 55, 2)).save('src/assets/empty2x.png')
S = '/tmp/claude-0/-home-user-Videos/a4381eb3-b15e-55f9-9bbc-dec279ce7c8f/scratchpad/sep/'
final.save(S + 'empty_preview.png'); clean.save(S + 'clean_preview.png')
print('ok')
