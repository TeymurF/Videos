"""The casing in cross-section (scene 6): casing2x.png, one period of an endless horizontal casing, and geo.casing.

The painting shows the casing cut in half along its axis (the inside of the far half lit, the near half removed), in
its cement sheath, in shale, with two couplings. The tool string is several joints long, so the picture is made
into a tile that repeats seamlessly every two joints: the tile's first columns are joined, along the seam of least
difference, to the painting's columns two joints further on. Shale is quilted on above and below, so that the camera
can pull back far enough to show most of the tool string."""
import os
import numpy as np
from common import load, up, save, debug, K, quilt_on, _seam, blur, write_geo

img = up(load('casing'))
H0, W0 = img.shape[0] // K, img.shape[1] // K           # 1024 x 1536
Lo = img.mean(2)

# ---------------- measurements ----------------
# the joints: the pipe ends meet in the middle of each coupling, a dark line down the inside of the far wall
band = Lo[int(440 * K):int(610 * K)].mean(0)
hp = band - np.convolve(band, np.ones(9 * K) / (9 * K), mode='same')
joints = []
for c in (451, 1080):
    i = int(c * K) - 15 * K + int(hp[int(c * K) - 15 * K:int(c * K) + 15 * K].argmin())
    y0, y1, y2 = hp[i - 1], hp[i], hp[i + 1]
    joints.append((i + .5 * (y0 - y2) / (y0 - 2 * y1 + y2) + .5) / K)
JOINT = joints[1] - joints[0]
TW = round(2 * JOINT * K) / K                            # the tile: two joints
# the walls, from the columns of plain pipe (between the couplings): where the light steel meets the dark inside
cols = np.r_[150:350, 600:950, 1200:1500] * K
prof = Lo[:, cols].mean(1)


def cross(y0, y1, lvl):
    """first crossing of lvl between rows y0..y1 (picture px), subpixel"""
    a, b = int(y0 * K), int(y1 * K)
    p = prof[a:b]; s = np.sign(p - lvl); i = np.nonzero(np.diff(s))[0][0]
    return (a + i + (lvl - p[i]) / (p[i + 1] - p[i]) + .5) / K


ID_TOP = cross(400, 420, (prof[int(402 * K)] + prof[int(425 * K)]) / 2)
ID_BOT = cross(625, 640, (prof[int(622 * K)] + prof[int(636 * K)]) / 2)
print('joints at %.2f, %.2f (one joint %.2f px), tile %.2f px; bore %.1f..%.1f (ID %.1f, axis %.2f)'
      % (joints[0], joints[1], JOINT, TW, ID_TOP, ID_BOT, ID_BOT - ID_TOP, (ID_TOP + ID_BOT) / 2))

# ---------------- shale above and below ----------------
EXT = 260
CACHE = os.environ.get('CASING_CACHE')                    # optional: keep the quilted picture between runs (slow)
if CACHE and os.path.exists(CACHE):
    img = np.load(CACHE)
else:
    tr = img.transpose(1, 0, 2)                          # rows = x; the picture's bottom is the right edge
    for _ in range(2):
        tr = quilt_on(tr, EXT // 2, (728, H0), O=16, BH=40, OV=10, dy=60)
    rot = tr[:, ::-1]                                    # the picture's top is the right edge
    top0 = rot.shape[1] // K - H0                        # columns 0.. are the picture's rows, bottom first
    for _ in range(2):
        rot = quilt_on(rot, EXT // 2, (top0 + H0 - 322, top0 + H0), O=16, BH=40, OV=10, dy=60)
    img = rot[:, ::-1].transpose(1, 0, 2)
    if CACHE: np.save(CACHE, img)
debug('casing_ext', img, (), box=(0, 0, W0, H0 + 2 * EXT), scale=.25)

# ---------------- one period, joined end to start ----------------
tw = int(round(TW * K)); O = img.shape[1] - tw
E = blur(((img[:, tw:tw + O] - img[:, :O]) ** 2).sum(2), 1.5)
E[:, :12 * K] = 1e9; E[:, O - 12 * K:] = 1e9
s = _seam(E)
m = np.clip((np.arange(O)[None, :] - s[:, None]) / 3 + .5, 0, 1)
# the far wall inside the bore is smooth, lit a little differently along the pipe: there a seam would show as an edge,
# so the two are cross-faded across the whole overlap instead
yy = (np.arange(img.shape[0]) + .5) / K
inb = np.clip(np.minimum(yy - (EXT + ID_TOP + 1.5), (EXT + ID_BOT - 1.5) - yy) / 2 + .5, 0, 1)[:, None]
xf = np.arange(O)[None, :] / (O - 1); xf = xf * xf * (3 - 2 * xf)
m = (m * (1 - inb) + xf * inb)[..., None]
tile = img[:, :tw].copy()
tile[:, :O] = img[:, tw:tw + O] * (1 - m) + img[:, :O] * m
save('src/assets/casing2x.png', tile)
debug('casing_wrap', np.concatenate([tile[:, -300 * K:], tile[:, :300 * K]], axis=1), (), box=(0, EXT, 600, EXT + H0), scale=.5)

write_geo('casing', {
    'tw': TW, 'th': H0 + 2 * EXT, 'ext': EXT,
    'joints': [EXT * 0 + j for j in joints],                # the pipe ends (x, in the tile)
    'axis': EXT + (ID_TOP + ID_BOT) / 2, 'idTop': EXT + ID_TOP, 'idBot': EXT + ID_BOT,
    'odTop': EXT + 393.0, 'odBot': EXT + 650.0,              # the steel's outer faces
    'cemTop': EXT + 349.0, 'cemBot': EXT + 681.0,            # the cement sheath's outer edge (on average)
})
print('casing ok: tile %.1f x %d' % (TW, H0 + 2 * EXT))
