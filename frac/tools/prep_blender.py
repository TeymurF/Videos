"""Blender in cutaway (scene 3).
- The agitator's blades are painted out of the tub (the slurry filled in behind them): they are drawn again,
  turning, by the film. The hubs and the shaft stay.
- Masks: the two sand streams falling from the augers (sand-coloured pixels only), the tub's slurry.
- Geometry of the two auger tubes (measured in a frame rotated so the augers lie flat): the film moves their
  insides along the axis, one flight pitch per turn, so the flights and the sand on them travel up the screw."""
import math
import numpy as np
from common import load, up, save, blur, lum, write_geo, debug, grow, K
from layers import poly_mask, pushpull, save_rgba, synth_texture

img = up(load('blender'))
# ---- the agitator blades and their arms (two impellers on the shaft at x 914)
blades = [   # outline, clone offset (the slurry right below is copied up into the hole)
    ([(781, 442), (890, 442), (899, 451), (899, 475), (888, 487), (785, 487)], 46),          # upper, left
    ([(929, 442), (1059, 445), (1061, 471), (1049, 489), (931, 487)], 46),                    # upper, right
    ([(781, 547), (890, 547), (899, 556), (899, 583), (888, 597), (785, 597)], 52),          # lower, left
    ([(929, 545), (1061, 529), (1065, 557), (1051, 591), (931, 593)], 54),                    # lower, right
]
hubs = [(897, 445, 933, 478), (897, 549, 933, 589)]
shaft = (901, 300, 929, 648)
keep = poly_mask(img.shape, rects=hubs + [shaft]) > .5
for poly, dy in blades:
    m = (poly_mask(img.shape, polys=[poly]) > .5) & ~keep
    src = np.roll(img, -int(dy * K), axis=0)
    a_ = blur(grow(m, 3).astype(np.float32), 1.5)[..., None] * (~keep)[..., None]
    img = img * (1 - a_) + src * a_
save('src/assets/blender2x.png', img)
debug('bl_noblades', img, (), box=(760, 420, 1080, 620), scale=1)

# ---- the falling sand: tan pixels inside the two streams' outlines
R, G, B = img[..., 0], img[..., 1], img[..., 2]
streams = poly_mask(img.shape, polys=[[(722, 238), (752, 232), (764, 300), (765, 392), (712, 392), (714, 300)],
                                       [(764, 206), (796, 196), (806, 300), (806, 392), (764, 392), (766, 300)]])
sandy = np.clip((R - B - 25) / 30, 0, 1) * np.clip((lum(img) - 60) / 40, 0, 1)
sm = blur(streams * sandy, .8)
g_stream = save_rgba('src/assets/bl_stream.png', img, sm, box=(705, 190, 812, 396))
# the sand in the hopper (it creeps down to the augers' inlets)
hop = poly_mask(img.shape, polys=[[(70, 232), (150, 212), (260, 206), (330, 214), (418, 232), (418, 262), (330, 498), (290, 498), (90, 268)]])
hm = blur(hop * np.clip((R - B - 20) / 30, 0, 1), .8)
g_hop = save_rgba('src/assets/bl_hop.png', img, hm, box=(68, 200, 420, 500))

# ---- auger tubes: rectangles in the rotated frame (rotated = C + M (p - C), M = rotation by +42.75 deg)
TH = math.radians(42.75); C = (530.0, 330.0); c, s = math.cos(TH), math.sin(TH)
def back(xr, yr):   # rotated frame -> picture
    dx, dy = xr - C[0], yr - C[1]
    return [round(C[0] + c * dx + s * dy, 2), round(C[1] - s * dx + c * dy, 2)]
rect = lambda x0, y0, x1, y1: [back(x0, y0), back(x1, y0), back(x1, y1), back(x0, y1)]
geo = {
    'stream': g_stream, 'hop': g_hop,
    'aug': {'th': 42.75, 'c': C, 'tubes': [{'x0': 250, 'x1': 722, 'y0': 270, 'y1': 322, 'P': 45.0}, {'x0': 285, 'x1': 846, 'y0': 342, 'y1': 393, 'P': 42.3}],
            'polys': [rect(250, 270, 722, 322), rect(285, 342, 846, 393)],
            'ribs': [rect(361, 270, 370, 322), rect(501, 342, 511, 393), rect(598, 342, 608, 393), rect(685, 342, 695, 393)]},
    'tub': [[677, 372], [1111, 372], [1111, 655], [950, 723], [885, 723], [677, 648]],
    'shaft': shaft, 'hubs': hubs, 'imp': [[915, 463], [915, 571]],
}
write_geo('blender', geo)
print('blender ok')
