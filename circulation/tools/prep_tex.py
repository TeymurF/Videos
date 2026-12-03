"""Tileable textures for liquids (all periodic, so they scroll without seams).
caustic.png  white highlight network with alpha (reflections on a moving liquid surface)
turb.png     soft grey turbulence (body of a liquid, smoke-like)
fall.png     falling mud: vertical streaks with cylindrical shading baked out (tinted later)"""
import numpy as np
from PIL import Image, ImageFilter


def pnoise(n, m, power, seed):
    """periodic fractal noise in 0..1 via FFT filtering"""
    r = np.random.RandomState(seed)
    f = np.fft.fft2(r.standard_normal((n, m)))
    ky = np.fft.fftfreq(n)[:, None]; kx = np.fft.fftfreq(m)[None, :]
    k = np.sqrt(kx ** 2 + ky ** 2); k[0, 0] = 1
    x = np.real(np.fft.ifft2(f / k ** power))
    return (x - x.min()) / (x.max() - x.min())


N = 512
a = pnoise(N, N, 2.6, 1); b = pnoise(N, N, 2.6, 2)
ridge = lambda n, w: np.clip(1 - np.abs(n - .5) / w, 0, 1) ** 2
c = np.maximum(ridge(a, .06), ridge(b, .07) * .85) + .25 * ridge(pnoise(N, N, 2.2, 3), .05)
c = np.asarray(Image.fromarray((np.clip(c, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.2)), dtype=np.float32) / 255
c = np.clip(c * 1.25, 0, 1)
Image.fromarray(np.dstack([np.full((N, N, 3), 255, np.uint8), (c * 255).astype(np.uint8)]), 'RGBA').save('src/assets/caustic.png')

t = pnoise(256, 256, 1.9, 5)
Image.fromarray((t * 255).astype(np.uint8)).save('src/assets/turb.png')

# falling mud: anisotropic noise, long in the fall direction (y), periodic in both directions
def aniso(n, m, sx, sy, seed):
    r = np.random.RandomState(seed); f = np.fft.fft2(r.standard_normal((n, m)))
    ky = np.fft.fftfreq(n)[:, None] * sy; kx = np.fft.fftfreq(m)[None, :] * sx
    k = np.sqrt(kx ** 2 + ky ** 2); k[0, 0] = 1
    x = np.real(np.fft.ifft2(f / k ** 1.4)); return (x - x.mean()) / x.std()
h, w = 512, 128
s = aniso(h, w, 1, 10, 7) * .8 + aniso(h, w, 1, 3, 8) * .35
lum = np.clip(.55 + .17 * s, 0, 1)
Image.fromarray((lum * 255).astype(np.uint8)).save('src/assets/fall.png')
print('ok')
