"""Prepares the frames' source images:
  open2x.png   - the cutaway image, 2x Lanczos + light sharpening (for crisp camera moves)
  closed2x.png - the second photo, 2x likewise
  shell2x.png  - an RGBA steel shell that closes the cutaway window of open2x.png, textured
                 from the vessel body in the second photo, with matching welds and stencil text
"""
import numpy as np
from PIL import Image, ImageFilter, ImageDraw, ImageFont

K = 2
op = Image.open('src/assets/open.webp').convert('RGB')
cl = Image.open('src/assets/closed.webp').convert('RGB')
up = lambda im: im.resize((im.width * K, im.height * K), Image.LANCZOS).filter(ImageFilter.UnsharpMask(radius=2, percent=55, threshold=2))
op2, cl2 = up(op), up(cl)
op2.save('src/assets/open2x.png'); cl2.save('src/assets/closed2x.png')

# vertical brightness profile of the cylinder body in the photo (clean strip right of the stencil)
c = np.asarray(cl, dtype=np.float32)
y0p, y1p = 262, 598
prof = c[y0p:y1p, 905:962].mean(axis=1)                 # (h, 3)
# cylinder extent and window in the cutaway image (original pixels)
Y0, Y1 = 200, 680                                       # shell top/bottom at mid span
WX0, WY0, WX1, WY1, R = 323, 215, 1241, 650, 60          # window (slightly enlarged to cover the rim)
o = np.asarray(op, dtype=np.float32)
H, Wd = o.shape[:2]
ys = np.arange(H)
v = np.clip((ys - Y0) / (Y1 - Y0), 0, 1)
rows = prof[np.clip((v * (len(prof) - 1)).astype(int), 0, len(prof) - 1)]   # (H,3)
shell = np.repeat(rows[:, None, :], Wd, axis=1)
# match the horizontal lighting of the cutaway image using its own shell bands above and below the window
top = o[204:214].mean(axis=0).mean(axis=1); bot = o[652:668].mean(axis=0).mean(axis=1)
ref_t = rows[209].mean(); ref_b = rows[660].mean()
gain = (top / ref_t + bot / ref_b) / 2
gain = np.clip(gain, .6, 1.15)
gain = np.convolve(np.pad(gain, 150, mode='edge'), np.ones(301) / 301, mode='valid')
shell *= gain[None, :, None]
# brushed-steel streaks and fine noise
rng = np.random.RandomState(3)
streak = np.repeat(rng.standard_normal((H, 1)), Wd, axis=1)
streak = np.asarray(Image.fromarray(((streak * 18 + 128).clip(0, 255)).astype(np.uint8)).filter(ImageFilter.GaussianBlur((40, 0.6))), dtype=np.float32) - 128
shell += streak[..., None] * .12 + rng.standard_normal((H, Wd, 1)) * 1.6
shell = 255 * (shell / 255) ** 1.12
# circumferential welds
for wx in (560, 1015):
    for dx, a in ((-2, -26), (-1, -34), (0, -30), (1, 18), (2, 10)):
        shell[:, wx + dx] += a
img = Image.fromarray(shell.clip(0, 255).astype(np.uint8))
f = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 34)
tl = Image.new('L', (560, 50), 0); ImageDraw.Draw(tl).text((4, 4), 'THREE-PHASE SEPARATOR', font=f, fill=215)
tl = tl.crop(tl.getbbox()); tl = tl.resize((int(tl.width * .84), tl.height), Image.LANCZOS)
img.paste(Image.new('RGB', tl.size, (30, 32, 36)), (482, 320), tl)
img = img.filter(ImageFilter.GaussianBlur(.5))
# window mask, feathered
m = Image.new('L', (Wd, H), 0)
ImageDraw.Draw(m).rounded_rectangle((WX0, WY0, WX1, WY1), R, fill=255)
m = m.filter(ImageFilter.GaussianBlur(3))
rgba = img.convert('RGBA'); rgba.putalpha(m)
rgba = rgba.resize((Wd * K, H * K), Image.LANCZOS)
rgba.save('src/assets/shell2x.png')
# preview of the closed state
prev = op.copy(); prev.paste(img, (0, 0), m)
prev.save('/tmp/claude-0/-home-user-Videos/a4381eb3-b15e-55f9-9bbc-dec279ce7c8f/scratchpad/sep/closed_preview.png')
print('ok', op2.size, cl2.size)
