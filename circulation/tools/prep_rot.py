"""Rotation sprites: a part seen from the side is re-mapped around its vertical axis, frame by frame.
For every row the part's half-width Rw(y) is known; an output column at u=(x-cx)/Rw samples the source
column at sin(asin(u)+phi). The baked-in side lighting is divided out first and re-applied after,
so the light stays put while the cutters and blades travel round. Output: a 6x6 grid sheet per part
(36 frames = one revolution) at 2x, plus JSON with the placement."""
import json
import numpy as np
from PIL import Image

NF, K = 36, 2
PARTS = {  # name: image, cx, y0, y1, [(y, Rw), ...]  (Rw measured to the visible edge)
    'bitA': ('bit', 501, 845, 1046, [(845, 83), (915, 83), (925, 86), (940, 100), (955, 114), (970, 126), (990, 138), (1010, 148), (1030, 156), (1046, 158)]),
    'stabA': ('bit', 500, 706, 860, [(706, 95), (860, 95)]),
    'bitB': ('string', 857, 744, 882, [(744, 70), (752, 78), (770, 86), (790, 90), (882, 90)]),
    'stabB': ('string', 856, 614, 702, [(614, 58), (625, 66), (640, 69), (702, 69)]),
    'motorB': ('string', 859, 452, 600, [(452, 46), (600, 46)]),
}
SAFE = .94
meta = {}
for name, (img, cx, y0, y1, tab) in PARTS.items():
    src = np.asarray(Image.open(f'src/assets/{img}2x.png').convert('RGB'), dtype=np.float32)
    ys = np.arange(y0 * K, y1 * K)
    rw = np.interp(ys / K, [p[0] for p in tab], [p[1] for p in tab]) * K * SAFE
    RW = int(np.ceil(rw.max())) + 2
    xs = np.arange(int(cx * K) - RW, int(cx * K) + RW)
    reg = src[ys[0]:ys[-1] + 1, xs[0]:xs[-1] + 1]                       # (h, w, 3)
    u = (xs[None, :] - cx * K) / rw[:, None]                             # (h, w)
    inside = np.abs(u) < .995
    # lighting as a function of u (averaged over rows), smoothed
    lum = reg.mean(axis=2)
    bins = np.linspace(-1, 1, 41); idx = np.clip(np.digitize(u, bins) - 1, 0, 39)
    prof = np.array([lum[inside & (idx == b)].mean() if np.any(inside & (idx == b)) else np.nan for b in range(40)])
    prof = np.where(np.isnan(prof), np.nanmean(prof), prof)
    prof = np.convolve(np.pad(prof, 3, mode='edge'), np.ones(7) / 7, mode='valid')
    shade = np.interp(u, (bins[:-1] + bins[1:]) / 2, prof)
    flat = reg / np.maximum(shade, 8)[..., None]
    h, w = u.shape
    sheet = np.zeros((h * 6, w * 6, 4), np.uint8)
    for f in range(NF):
        phi = 2 * np.pi * f / NF
        us = np.sin(np.arcsin(np.clip(u, -1, 1)) + phi)
        sx = np.clip(np.round(cx * K + us * rw[:, None]).astype(int) - xs[0], 0, w - 1)
        out = flat[np.arange(h)[:, None], sx] * shade[..., None]
        # the far side is darker where it comes round
        alpha = np.where(inside, 255, 0)
        edge = np.clip((1 - np.abs(u)) / .03, 0, 1); vf = np.clip(np.minimum(np.arange(h), h - 1 - np.arange(h)) / 6, 0, 1)[:, None]; alpha = (alpha * edge * vf).astype(np.uint8)
        fr = np.dstack([np.clip(out, 0, 255).astype(np.uint8), alpha])
        gy, gx = divmod(f, 6); sheet[gy * h:(gy + 1) * h, gx * w:(gx + 1) * w] = fr
    Image.fromarray(sheet, 'RGBA').save(f'src/assets/rot_{name}.png')
    meta[name] = {'img': img, 'x': xs[0] / K, 'y': ys[0] / K, 'w': w / K, 'h': h / K, 'fw': w, 'fh': h, 'nf': NF}
    print(name, w, h)
json.dump(meta, open('src/assets/rot.json', 'w'))
open('src/rot.js', 'w').write('const ROT = ' + json.dumps(meta) + ';\n')
