"""Shared helpers for the Deepwater Horizon layer prep (all images worked at 2x)."""
import json, os, sys
import numpy as np
from PIL import Image, ImageFilter
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '../../circulation/tools'))
from layers import K, poly_mask, pushpull, save_rgba  # noqa: E402,F401

DBG = os.environ.get('DBG')   # folder for debug overlays (optional)


def load(n):
    return np.asarray(Image.open(f'src/assets/{n}.webp').convert('RGB'), dtype=np.float32)


def up(a):
    im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).resize((a.shape[1] * K, a.shape[0] * K), Image.LANCZOS)
    return np.asarray(im.filter(ImageFilter.UnsharpMask(2, 50, 2)), dtype=np.float32)


def save(path, a):
    Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).save(path)


def blur(a, r):
    """gaussian blur of a float image (HxW or HxWx3), any range"""
    if a.ndim == 2:
        lo, hi = a.min(), a.max(); s = 255 / max(hi - lo, 1e-6)
        b = np.asarray(Image.fromarray(np.clip((a - lo) * s, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r)), dtype=np.float32)
        return b / s + lo
    return np.dstack([blur(a[..., i], r) for i in range(a.shape[2])])


def grow(m, n):
    return np.asarray(Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(n))) > 0


def shrink(m, n):
    return np.asarray(Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(n))) > 0


def lum(a):
    return a[..., 0] * .3 + a[..., 1] * .59 + a[..., 2] * .11


def write_geo(name, d):
    os.makedirs('src/geo', exist_ok=True)
    json.dump(d, open(f'src/geo/{name}.json', 'w'))
    g = {}
    for f in sorted(os.listdir('src/geo')):
        if f.endswith('.json'): g[f[:-5]] = json.load(open('src/geo/' + f))
    open('src/geo.js', 'w').write('const G = ' + json.dumps(g) + ';\n')


def debug(name, img, masks=(), cols=((255, 0, 0), (0, 255, 0), (0, 128, 255), (255, 255, 0)), box=None, scale=.5):
    """save an overlay of masks on the image (2x) to $DBG/name.png, cropped to box (original px)"""
    if not DBG: return
    o = img.copy()
    for m, c in zip(masks, cols):
        m = m.astype(np.float32)[..., None] if m.dtype != np.float32 else m[..., None]
        o = o * (1 - .45 * m) + np.array(c, np.float32) * .45 * m
    if box: o = o[int(box[1] * K):int(box[3] * K), int(box[0] * K):int(box[2] * K)]
    im = Image.fromarray(np.clip(o, 0, 255).astype(np.uint8))
    im.resize((int(im.width * scale), int(im.height * scale)), Image.LANCZOS).save(os.path.join(DBG, name + '.png'))
