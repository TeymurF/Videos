"""Calm rig at sunset (calm.webp): base with the moving things taken out, sprites, sea regions, night version.
calm2x.png       fish school painted out (drawn live), ROV and supply vessel cut out and painted behind
rov_calm.png     ROV sprite (bobs, lights drawn live);  vessel.png: supply vessel sprite (rides the swell)
calm_night2x.png the same scene graded to night (sky replaced, lights kept) for the gas-release shot"""
import numpy as np
from common import K, load, up, save, blur, grow, lum, poly_mask, pushpull, save_rgba, write_geo, debug

img = up(load('calm')); H, W = img.shape[:2]
geo = {}
# ---- fish: dark small shapes in the sunlit water -> painted out
reg = poly_mask(img.shape, rects=[(14, 426, 226, 552)]) > .5
L = lum(img); fish = reg & (np.abs(L - blur(L, 10)) > 9)
fish = grow(fish, 7)
base = pushpull(img, ~fish)
# ---- ROV (with the end of its tether, so a bob bends the tether instead of breaking it)
rb = (660, 1150, 790, 1246)
m = poly_mask(img.shape, rects=[(664, 1186, 746, 1244)], feather=2.5)
yy, xx = np.mgrid[0:H, 0:W] / K
teth = poly_mask(img.shape, polys=[[(738, 1150), (790, 1150), (760, 1192), (738, 1192)]], feather=2) * np.clip((yy - 1150) / 30, 0, 1)
m = np.maximum(m, teth)
geo['rov'] = save_rgba('src/assets/rov_calm.png', img, m, rb)
base = pushpull(base, ~(poly_mask(img.shape, rects=[(664, 1186, 746, 1244)]) > .05))
# ---- supply vessel
VES = [(649, 370), (650, 389), (659, 396), (702, 402), (763, 388), (807, 366), (850, 341), (862, 316), (859, 304), (834, 302), (832, 291), (826, 291),
       (826, 280), (822, 280), (822, 291), (807, 291), (806, 267), (800, 267), (800, 291), (798, 291), (797, 273), (794, 273), (794, 291), (783, 291),
       (780, 300), (762, 326), (651, 367)]
vm = poly_mask(img.shape, polys=[VES], feather=1.2)
geo['vessel'] = save_rgba('src/assets/vessel.png', img, vm, (640, 262, 870, 408))
base = pushpull(base, ~grow(vm > .02, 5))
save('src/assets/calm2x.png', base)
# ---- sea: open water that ripples (the rig, the boat alongside and the vessel hull are left out; the vessel is redrawn on top)
geo['sea'] = {'hy': 177, 'by': 405, 'box': [0, 176, 1024, 420],
              'rig': [(298, 170), (733, 170), (733, 352), (724, 399), (706, 404), (312, 404), (298, 384)],
              'boat': [(284, 200), (362, 200), (362, 252), (284, 252)]}
debug('calm_masks', base, [fish, vm > .5, poly_mask(img.shape, polys=[geo['sea']['rig'], geo['sea']['boat']]) > .5], box=(0, 150, 1024, 560))

# ---- night version: day-for-night grade, new sky, lights kept glowing
Lb = lum(base)
skyrow = np.clip((185 * K - np.arange(H)) / (8 * K), 0, 1)[:, None]               # 1 above the horizon
struct = poly_mask(img.shape, polys=[[(456, 8), (556, 8), (566, 205), (450, 205)],      # derrick
                                     [(370, 10), (402, 10), (478, 205), (440, 215)],     # left crane
                                     [(600, 110), (668, 110), (672, 270), (590, 270)],   # right crane
                                     [(380, 160), (730, 160), (730, 205), (380, 205)]],  # deck top, helideck
                     feather=2)
Li = lum(img); skylike = np.clip((Li - 95) / 30, 0, 1) * np.clip(1 - np.abs(Li - blur(Li, 4)) / 22, 0, 1)
skylike = np.minimum(skylike, 1 - grow(np.clip((Li - blur(Li, 6) - 18) / 30, 0, 1) > .3, 5))     # lights are not sky
struct = struct * (1 - skylike)
sky = skyrow * (1 - struct)
gy = np.arange(H)[:, None] / (177 * K)
nsky = np.dstack([5 + 12 * gy, 9 + 15 * gy, 22 + 22 * gy]) * np.ones((1, W, 1))
rs = np.random.RandomState(7)
for _ in range(260):                                                               # a few stars
    x, y = rs.randint(2, W - 2), rs.randint(2, int(150 * K)); b = rs.uniform(40, 150) * (1 - y / (150 * K)) ** .5
    nsky[y - 1:y + 2, x - 1:x + 2] += b * (np.array([[.3], [1], [.3]]) * np.array([[.3, 1, .3]]))[..., None] * np.array([.9, .95, 1])
src = pushpull(img, ~fish)                                                          # vessel and ROV stay in
Lb = lum(src)
rigm = poly_mask(img.shape, polys=[geo['sea']['rig'], geo['sea']['boat'], VES], feather=3)
rows = np.arange(H)[:, None] / K
for y0, y1, cap in ((178, 406, 80), (406, 3072, 45)):                              # no sun glitter or sun rays at night
    zone = ((rows >= y0) & (rows < y1)) * (1 - rigm)
    Lz = lum(src); k = np.where(Lz > cap, (cap + (Lz - cap) * .15) / np.maximum(Lz, 1), 1)
    src = src * (1 - zone[..., None]) + src * k[..., None] * zone[..., None]
grade = src * np.array([.15, .19, .30]) + Lb[..., None] * np.array([.02, .025, .04])
# lights: small bright spots on the rig and the vessel (not the sunlit sea or sky)
rigz = poly_mask(img.shape, polys=[[(286, 0), (870, 0), (870, 404), (286, 404)]], feather=3) * (1 - sky)
spot = np.clip((Lb - blur(Lb, 5) - 14) / 40, 0, 1) * np.clip((Lb - 150) / 60, 0, 1) * rigz
spot = np.maximum(spot, blur(spot, 3) * 1.5).clip(0, 1)
warm = src * np.array([1.0, .82, .55])
night = grade * (1 - spot[..., None]) + warm * spot[..., None]
night = night * (1 - sky[..., None]) + nsky * sky[..., None]
glowl = blur(spot, 9)[..., None] * np.array([255, 170, 80]) * .35
night = night + glowl
# the sea: no sun glitter, only a faint reflection of the rig lights under the rig
under = np.clip((np.arange(H)[:, None] - 410 * K) / (10 * K), 0, 1)
night = night * (1 - under[..., None]) + (src * np.array([.10, .13, .22])) * under[..., None]
save('src/assets/calm_night2x.png', night)
debug('calm_night', night, box=(0, 0, 1024, 600))
geo['ves_poly'] = VES
write_geo('calm', geo)
print('calm ok')
