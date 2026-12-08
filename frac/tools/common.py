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


def fblur(a, s):
    """gaussian blur in float (three box blurs each way), edges held"""
    w = int(round(np.sqrt(4 * s * s + 1))); w += 1 - w % 2; r = w // 2
    a = np.asarray(a, np.float64)
    for ax in (0, 1):
        for _ in range(3):
            pad = [(0, 0)] * a.ndim; pad[ax] = (r + 1, r)
            c = np.cumsum(np.pad(a, pad, mode='edge'), axis=ax)
            n = a.shape[ax]
            a = (np.take(c, np.arange(w, w + n), axis=ax) - np.take(c, np.arange(0, n), axis=ax)) / w
    return a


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


def _g1(v, s):
    """1D gaussian smoothing, edges held"""
    r = int(3 * s) + 1; k = np.exp(-np.arange(-r, r + 1) ** 2 / (2. * s * s)); k /= k.sum()
    return np.convolve(np.pad(v, r, mode='edge'), k, mode='valid')


def _seam(E):
    """the least-cost path from top to bottom through E (rows x cols), moving at most one column per row; the
    column on each row"""
    H_, w = E.shape
    acc = E.copy(); back = np.zeros((H_, w), int)
    for y in range(1, H_):
        p = acc[y - 1]
        cand = np.stack([np.r_[np.inf, p[:-1]], p, np.r_[p[1:], np.inf]])
        back[y] = cand.argmin(0) - 1; acc[y] += cand.min(0)
    s = np.zeros(H_, int); s[-1] = acc[-1].argmin()
    for y in range(H_ - 1, 0, -1): s[y - 1] = s[y] + back[y, s[y]]
    return s


def carry_on(a, n, D, O=8, keep=None, align=True):
    """the picture (2x, HxWx3) carried on n px past its right edge with a copy of itself from further in. The offset
    is the one in the range D = (lo, hi) (picture px) whose copy best matches the last O px; with align, the copy is
    also moved up or down row by row (smoothly) so that its beds meet the ones at the edge. Picture and copy are
    joined along the seam of least difference through those O px. keep (per row, 0..1): rows that are mirrored at
    the edge instead (sky). Returns the new picture and the offset used."""
    e, o = int(n * K), int(O * K)
    H_, W_ = a.shape[:2]
    L = blur(a, 1.0 * K).mean(2)
    best = None
    for d in range(int(D[0] * K), int(D[1] * K) + 1, 2):
        df = (L[:, W_ - o:W_] - L[:, W_ - o - d:W_ - d]) ** 2
        if keep is not None: df = df * (1 - keep[:, None])
        if best is None or df.mean() < best[0]: best = (df.mean(), d)
    d = best[1]
    dy = np.zeros(H_, np.float32)
    if align:
        pe = L[:, W_ - o:W_].mean(1); ps = L[:, W_ - o - d:W_ - d].mean(1)
        sh = np.arange(-12, 13)
        cost = np.stack([_g1((pe - np.roll(ps, s)) ** 2, 20) for s in sh])
        dy = _g1(sh[cost.argmin(0)].astype(np.float32), 24)
    cols = (np.arange(W_ - o, W_ + e) - d)[None, :]
    ys = np.clip(np.arange(H_)[:, None] - dy[:, None], 0, H_ - 1.001)
    y0 = np.floor(ys).astype(int); fy = (ys - y0)[..., None]
    C = a[y0, cols] * (1 - fy) + a[y0 + 1, cols] * fy
    # the seam: top to bottom through the overlap, kept 3 px clear of either side of it
    E = blur(((a[:, W_ - o:W_] - C[:, :o]) ** 2).sum(2), 1.0)
    E[:, :3] = 1e9; E[:, o - 3:] = 1e9
    s = _seam(E)
    m = np.clip((np.arange(o)[None, :] - s[:, None]) / 3 + .5, 0, 1)[..., None]
    ov = a[:, W_ - o:W_] * (1 - m) + C[:, :o] * m
    ext = C[:, o:]
    if keep is not None:
        k = keep[:, None, None]
        ext = ext * (1 - k) + a[:, W_ - np.arange(1, e + 1)] * k
        ov = ov * (1 - k) + a[:, W_ - o:W_] * k
    b = a.copy(); b[:, W_ - o:W_] = ov
    return np.concatenate([b, ext], axis=1), d / K


def quilt_on(a, n, src, O=16, BH=40, OV=10, dy=24, keep=None):
    """the picture (2x, HxWx3) carried on n px past its right edge, quilted from blocks of itself (picture px): each
    block (BH tall, O + n wide) comes from the columns src = (x0, x1), within dy rows of where it goes, whichever
    matches best both the picture's last O columns and the block laid above it (OV rows); each is joined to them
    along the seams of least difference. keep (per row, 0..1): rows that are mirrored at the edge instead (sky)."""
    from numpy.lib.stride_tricks import sliding_window_view as swv
    e, o, bh, ov, dr = int(n * K), int(O * K), int(BH * K), int(OV * K), int(dy * K)
    H_, W_ = a.shape[:2]; bw = o + e
    sx0, sx1 = int(src[0] * K), int(src[1] * K) - bw
    out = np.concatenate([a, np.zeros((H_, e, 3), np.float32)], axis=1)
    y = 0
    while y < H_:
        h = min(bh, H_ - y)
        TL = out[y:y + h, W_ - o:W_].transpose(0, 2, 1)[:, None]
        TT = out[y:y + ov, W_ - o:W_ + e].transpose(0, 2, 1)[:, None] if y > 0 else None
        best = (np.inf, 0, 0)
        for sy in range(max(0, y - dr), min(H_ - h, y + dr) + 1, 2):
            band = a[sy:sy + h, sx0:sx1 + bw]
            err = ((swv(band[:, :sx1 - sx0 + o], o, axis=1)[:, ::2] - TL) ** 2).sum((0, 2, 3))
            if TT is not None: err = err + ((swv(band[:ov], bw, axis=1)[:, ::2] - TT) ** 2).sum((0, 2, 3))
            i = err.argmin()
            if err[i] < best[0]: best = (err[i], sy, sx0 + 2 * i)
        _, sy, sx = best
        B = a[sy:sy + h, sx:sx + bw]
        cur = out[y:y + h, W_ - o:W_ + e]
        Ev = blur(((cur[:, :o] - B[:, :o]) ** 2).sum(2), 1.0); Ev[:, :2] = 1e9; Ev[:, o - 2:] = 1e9
        sv = _seam(Ev)
        m = np.ones((h, bw), np.float32)
        m[:, :o] = np.clip((np.arange(o)[None, :] - sv[:, None]) / 2 + .5, 0, 1)
        if y > 0:
            Eh = blur(((cur[:ov] - B[:ov]) ** 2).sum(2), 1.0); Eh[:2] = 1e9; Eh[ov - 2:] = 1e9
            sh_ = _seam(Eh.T)
            m[:ov] *= np.clip((np.arange(ov)[:, None] - sh_[None, :]) / 2 + .5, 0, 1)
        out[y:y + h, W_ - o:W_ + e] = cur * (1 - m[..., None]) + B * m[..., None]
        if y + h >= H_: break
        y += bh - ov
    if keep is not None:
        k = keep[:, None, None]
        out[:, W_:] = out[:, W_:] * (1 - k) + a[:, W_ - np.arange(1, e + 1)] * k
        out[:, W_ - o:W_] = out[:, W_ - o:W_] * (1 - k) + a[:, W_ - o:W_] * k
    return out
