import sys
from PIL import Image, ImageDraw
f, x0, y0, x1, y1, sc, out = sys.argv[1], *map(int, sys.argv[2:6]), float(sys.argv[6]), sys.argv[7]
step = int(sys.argv[8]) if len(sys.argv) > 8 else 10
im = Image.open(f'src/assets/{f}.webp').convert('RGB').crop((x0, y0, x1, y1)); im = im.resize((int(im.width * sc), int(im.height * sc)), Image.LANCZOS); d = ImageDraw.Draw(im)
for x in range(x0 // step * step, x1, step):
    X = (x - x0) * sc; d.line([(X, 0), (X, im.height)], fill=(255, 0, 0) if x % 50 == 0 else (255, 205, 205), width=1)
    if x % 50 == 0: d.text((X + 2, 2), str(x), fill=(0, 255, 0))
for y in range(y0 // step * step, y1, step):
    Y = (y - y0) * sc; d.line([(0, Y), (im.width, Y)], fill=(0, 0, 255) if y % 50 == 0 else (205, 205, 255), width=1)
    if y % 50 == 0: d.text((2, Y + 2), str(y), fill=(0, 255, 0))
im.save(out)
