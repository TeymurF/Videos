"""Shared helpers for cutting the source images into animatable layers (all work at 2x)."""
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

K = 2


def load2x(name):
    return np.asarray(Image.open(f'src/assets/{name}2x.png').convert('RGB'), dtype=np.float32)


def poly_mask(shape, polys=(), rects=(), circles=(), ellipses=(), feather=0):
    """union of shapes given in ORIGINAL pixel coordinates -> float mask (0..1) at 2x"""
    h, w = shape[:2]
    m = Image.new('L', (w, h), 0); d = ImageDraw.Draw(m)
    for p in polys: d.polygon([(x * K, y * K) for x, y in p], fill=255)
    for x0, y0, x1, y1 in rects: d.rectangle((x0 * K, y0 * K, x1 * K, y1 * K), fill=255)
    for cx, cy, r in circles: d.ellipse(((cx - r) * K, (cy - r) * K, (cx + r) * K, (cy + r) * K), fill=255)
    for cx, cy, rx, ry in ellipses: d.ellipse(((cx - rx) * K, (cy - ry) * K, (cx + rx) * K, (cy + ry) * K), fill=255)
    if feather: m = m.filter(ImageFilter.GaussianBlur(feather))
    return np.asarray(m, dtype=np.float32) / 255


def pushpull(img, known):
    """fill pixels where known==False with a smooth multi-scale interpolation of the known ones"""
    img = img.copy(); w = known.astype(np.float32)
    pyr = []
    cur, cw = img * w[..., None], w
    while min(cur.shape[:2]) > 2:
        pyr.append((cur, cw))
        h2, w2 = cur.shape[0] // 2, cur.shape[1] // 2
        cur = cur[:h2 * 2, :w2 * 2].reshape(h2, 2, w2, 2, 3).sum(axis=(1, 3))
        cw = cw[:h2 * 2, :w2 * 2].reshape(h2, 2, w2, 2).sum(axis=(1, 3))
    fill = cur / np.maximum(cw, 1e-6)[..., None]
    for cur, cw in reversed(pyr):
        up = np.repeat(np.repeat(fill, 2, axis=0), 2, axis=1)
        up = np.pad(up, ((0, cur.shape[0] - up.shape[0]), (0, cur.shape[1] - up.shape[1]), (0, 0)), mode='edge')
        a = np.clip(cw, 0, 1)[..., None]
        fill = np.where(cw[..., None] > 0, cur / np.maximum(cw, 1e-6)[..., None], up) * a + up * (1 - a)
        fill = np.asarray(Image.fromarray(np.clip(fill, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1)), dtype=np.float32)
    out = img.copy(); out[~known] = fill[~known]
    return out


def label_mask(img, rects):
    """navy label boxes / arrows with their white borders and text, inside the given rects (original px)"""
    R, G, B = img[..., 0], img[..., 1], img[..., 2]
    navy = (B > R + 35) & (G < 80) & (R < 70) & (B > 60)
    area = poly_mask(img.shape, rects=rects) > .5
    navy &= area
    nv = Image.fromarray((navy * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(15))
    near = np.asarray(nv) > 0
    white = (np.minimum(np.minimum(R, G), B) > 170) & (np.max(img, axis=2) - np.min(img, axis=2) < 40)
    m = (navy | (white & near)) & area
    m = Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(.7))
    return np.asarray(m, dtype=np.float32) / 255


def save_rgba(path, rgb, alpha, box=None):
    """save rgb*alpha as RGBA; box = (x0,y0,x1,y1) in ORIGINAL px to crop to; returns placement dict"""
    a = np.clip(alpha * 255, 0, 255).astype(np.uint8)
    rgba = np.dstack([np.clip(rgb, 0, 255).astype(np.uint8), a])
    rgba[a == 0, :3] = 0
    if box:
        x0, y0, x1, y1 = [int(round(v * K)) for v in box]
        rgba = rgba[y0:y1, x0:x1]
    else:
        x0 = y0 = 0
    Image.fromarray(rgba, 'RGBA').save(path)
    return {'x': x0 / K, 'y': y0 / K, 'w': rgba.shape[1] / K, 'h': rgba.shape[0] / K}


def synth_texture(src, size, n, rad, seed=1, reject=None):
    """non-repeating tileable texture: random soft round patches of `src` scattered with wrap-around
    (src at 2x, float HxWx3; size=(h, w) of the output; rad=(min, max) patch radius in px)"""
    rs = np.random.RandomState(seed)
    h, w = size
    out = np.ones((h, w, 3), np.float32) * src.reshape(-1, 3).mean(axis=0)
    sh, sw = src.shape[:2]
    for _ in range(n):
        r = int(rs.uniform(*rad)); d = 2 * r
        sy, sx = rs.randint(0, sh - d), rs.randint(0, sw - d)
        patch = src[sy:sy + d, sx:sx + d]
        if reject is not None and reject(patch):
            continue
        yy, xx = np.mgrid[0:d, 0:d] - r + .5
        a = np.clip((r - np.hypot(xx, yy)) / (r * .45), 0, 1)[..., None]
        ty, tx = rs.randint(0, h), rs.randint(0, w)
        iy = (np.arange(d) + ty) % h; ix = (np.arange(d) + tx) % w
        reg = out[np.ix_(iy, ix)]
        out[np.ix_(iy, ix)] = reg * (1 - a) + patch * a
    return out
