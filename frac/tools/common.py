"""Shared helpers for the hydraulic fracturing layer prep (all images worked at 2x)."""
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

def bil(a, X, Y):
    """bilinear sample of a 2x image at picture coordinates"""
    X = X * K - .5; Y = Y * K - .5
    x0 = np.clip(np.floor(X).astype(int), 0, a.shape[1] - 2); y0 = np.clip(np.floor(Y).astype(int), 0, a.shape[0] - 2)
    fx = np.clip(X - x0, 0, 1); fy = np.clip(Y - y0, 0, 1)
    if a.ndim == 3: fx = fx[..., None]; fy = fy[..., None]
    return a[y0, x0] * (1 - fx) * (1 - fy) + a[y0, x0 + 1] * fx * (1 - fy) + a[y0 + 1, x0] * (1 - fx) * fy + a[y0 + 1, x0 + 1] * fx * fy


def fill_lines(a, mask, box, axis=0, off=3, tex=1.0):
    """fill masked pixels by straight interpolation between the nearest clean pixels along columns (axis 0) or rows
    (axis 1), plus the fine texture mirrored from beside the gap; works inside box (picture px)"""
    x0, y0, x1, y1 = [int(round(v * K)) for v in box]
    A = a[y0:y1, x0:x1]; M = mask[y0:y1, x0:x1]
    if axis == 1: A = A.transpose(1, 0, 2); M = M.T
    H, W = M.shape
    idx = np.arange(H)[:, None].repeat(W, 1)
    above = np.maximum.accumulate(np.where(~M, idx, -1), axis=0)
    below = np.minimum.accumulate(np.where(~M, idx, H)[::-1], axis=0)[::-1]
    lf = blur(A, 1.5); hp = A - blur(A, 2.0)
    cols = np.arange(W)[None, :].repeat(H, 0)
    ya = np.clip(above - off, 0, H - 1); yb = np.clip(below + off, 0, H - 1)
    Va = lf[ya, cols]; Vb = lf[yb, cols]
    t = ((idx - above) / np.maximum(below - above, 1))[..., None]
    ha = (above >= 0)[..., None]; hb = (below < H)[..., None]
    L = np.where(ha & hb, Va * (1 - t) + Vb * t, np.where(ha, Va, Vb))
    da = idx - above; db = below - idx
    sa_ = np.clip(above - da - off, 0, H - 1); sb_ = np.clip(below + db + off, 0, H - 1)
    oka = (~M[sa_, cols] & (above >= 0))[..., None]; okb = (~M[sb_, cols] & (below < H))[..., None]
    wa = np.where(oka, 1 - t, 0); wb_ = np.where(okb, t, 0)
    T = (hp[sa_, cols] * wa + hp[sb_, cols] * wb_) / np.maximum(wa + wb_, 1e-6) * np.minimum(wa + wb_, 1) ** .5
    out = A.copy(); out[M] = (L + T * tex)[M]
    if axis == 1: out = out.transpose(1, 0, 2)
    a[y0:y1, x0:x1] = out
