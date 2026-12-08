"""Shale macro (scene 1): the picture at 2x plus a layer of its specular highlights (the glints on the oil
droplets and the wet edges), so a slowly moving light can make them flare without anything else moving."""
import numpy as np
from common import load, up, save, blur, lum, write_geo
from layers import save_rgba

img = up(load('shale'))
save('src/assets/shale2x.png', img)
L = lum(img)
# specular = bright, low-saturation spots well above their surroundings
loc = L - blur(L, 6)
sat = img.max(axis=2) - img.min(axis=2)
spec = np.clip((L - 150) / 70, 0, 1) * np.clip((loc - 18) / 40, 0, 1) * np.clip(1.2 - sat / 120, 0, 1)
spec = blur(spec, 1.0)
rgb = np.dstack([np.full(L.shape, 255.0), np.full(L.shape, 236.0), np.full(L.shape, 200.0)])
# amber oil: warm saturated pixels (the droplets' bodies), for a faint inner glow as the light passes
oil = np.clip((img[..., 0] - img[..., 2] - 60) / 60, 0, 1) * np.clip((L - 60) / 60, 0, 1)
near = np.clip(blur(oil, 14) * 6, 0, 1)            # within a droplet or right at its rim
g = save_rgba('src/assets/shale_spec.png', rgb, np.clip(spec * near * 1.6, 0, 1))
save_rgba('src/assets/shale_glit.png', rgb, np.clip(spec * (1 - near) * 1.2, 0, 1))
save_rgba('src/assets/shale_oil.png', np.dstack([np.full(L.shape, 255.0), np.full(L.shape, 170.0), np.full(L.shape, 60.0)]), blur(oil, 1.5))
write_geo('shale', {'spec': g})
print('shale ok', float(spec.mean()))
