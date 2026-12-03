"""2x Lanczos upscale + light sharpening of every source image (for crisp camera moves)."""
from PIL import Image, ImageFilter
for f in ['pump', 'standpipe', 'string', 'bit', 'shaker', 'solids', 'overview']:
    im = Image.open(f'src/assets/{f}.webp').convert('RGB')
    im.resize((im.width * 2, im.height * 2), Image.LANCZOS).filter(ImageFilter.UnsharpMask(2, 55, 2)).save(f'src/assets/{f}2x.png')
    print(f, im.size)
