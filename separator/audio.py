"""Location sound for the filling separator film -> out/audio.wav (numpy only).

Outside: wind and a distant compressor hum. Reveal: a light shimmer. At the gush: a valve thump,
then the roar of the inflow with splashes, a hollow resonance that rises as the vessel fills,
heavy bubbling; later the weir spill, calmer bubbling, demister drips. Camera moves: soft whooshes.
"""
import json, wave
import numpy as np

SR = 44100
meta = json.load(open('out/meta.json'))
TOTAL = meta['total']; TL = meta['tl']; F = meta['focus']
N = int(TOTAL * SR) + SR
t = np.arange(N) / SR
R = np.random.RandomState(7)


def band(lo, hi, seed, n=N):
    r = np.random.RandomState(seed)
    spec = np.fft.rfft(r.standard_normal(n)); f = np.fft.rfftfreq(n, 1 / SR)
    m = 1 / (1 + (lo / np.maximum(f, 1e-6)) ** 4) / (1 + (f / hi) ** 4)
    x = np.fft.irfft(spec * m, n); return x / (np.sqrt(np.mean(x ** 2)) + 1e-12)


def win(a, b, fade=.7):
    return np.clip((t - a + fade) / fade, 0, 1) * np.clip((b + fade - t) / fade, 0, 1)


def add(buf, sig, at, g=1.0):
    i = int(at * SR)
    if 0 <= i < N:
        n = min(len(sig), N - i); buf[i:i + n] += sig[:n] * g


sm = lambda x: np.clip(x, 0, 1) ** 2 * (3 - 2 * np.clip(x, 0, 1))
G0, FULL, OV, S0, S1 = TL['gush'], TL['full'], TL['overflow'], TL['sep0'], TL['sep1']
inflow = np.where(t < G0, 0, (1 + .3 * np.exp(-(t - G0) / .5)) * (1 - .55 * sm((t - 17) / 4)))
calm = sm((t - 15) / 7); sep = sm((t - S0) / (S1 - S0))
level = np.clip((t - G0 - .2) / (FULL - G0 - .2), 0, 1); level = 1 - (1 - level) ** 1.7

wind = band(70, 700, 1) * (0.55 + 0.45 * np.sin(2 * np.pi * 0.07 * t + 1) ** 2) * 0.05
hum = sum(a * np.sin(2 * np.pi * f * t + p) for f, a, p in [(55, .5, 0), (110, .3, 1), (165, .15, 2), (220, .07, .5)]) * 0.025
inside = np.clip((t - 5.4) / 2.0, 0, 1)
mix = wind * (1 - .6 * inside) + hum * (1 - .3 * inside) + band(20, 90, 2) * 0.02

# valve thump at the gush
n = int(.8 * SR); x = np.arange(n) / SR
add(mix, np.sin(2 * np.pi * (45 + 60 * np.exp(-x / .05)) * x) * np.exp(-x / .18) + .4 * band(200, 2500, 40, n) * np.exp(-x / .04), G0 - .05, .5)
# roar of the inflow
roar = band(120, 3200, 3) * (0.85 + 0.15 * np.sin(2 * np.pi * 2.3 * t) * np.sin(2 * np.pi * .6 * t))
mix += roar * inflow * (0.09 + 0.05 * win(*F['inlet']))
# splashes
spl = np.zeros(N); tt = G0
while tt < TOTAL:
    k = np.interp(tt, t, inflow)
    if k > .02:
        nn = int((.05 + R.rand() * .12) * SR); xx = np.arange(nn) / SR
        add(spl, band(700, 7000, int(R.rand() * 1e6), nn) * np.exp(-xx / .04), tt, k * (.4 + .6 * R.rand()))
    tt += R.exponential(1 / 14)
mix += spl * .045
# hollow resonance rising with the level (a big vessel filling)
f0 = 70 + 75 * level
ph = 2 * np.pi * np.cumsum(f0) / SR
mix += (np.sin(ph) + .4 * np.sin(2 * ph + 1)) * band(1, 6, 9) * .5 * 0.02 * np.clip(inflow, 0, 1) * (1 - calm)
# bubbling
bub = np.zeros(N); tt = G0 + .3
while tt < TOTAL:
    agit = np.interp(tt, t, np.clip(inflow, 0, 1) * (1 - sep) * (1 - .4 * calm)) + .12
    nn = int((.02 + R.rand() * .03) * SR); xx = np.arange(nn) / SR; fb = 300 + R.rand() * 900
    add(bub, np.sin(2 * np.pi * np.cumsum(fb * (1 + 1.8 * xx / xx[-1])) / SR) * np.exp(-xx / (xx[-1] * .35)), tt, (.3 + .7 * R.rand()) * agit)
    tt += R.exponential(1 / (20 + 40 * agit))
mix += bub * (0.05 + 0.03 * win(*F['middle']))
# the weir spill
trk = band(500, 4500, 5) * (0.6 + 0.4 * np.abs(band(2, 9, 6)))
mix += trk * np.clip((t - OV) / 1.0, 0, 1) * (0.02 + 0.045 * win(*F['weir']) + .01 * win(*F['outlets']))
# drips off the demister
drp = np.zeros(N); tt = 20.5
while tt < TOTAL:
    nn = int(.25 * SR); xx = np.arange(nn) / SR; fd = 1300 + R.rand() * 900
    add(drp, np.sin(2 * np.pi * fd * xx * (1 + .4 * xx)) * np.exp(-xx / .05) + .4 * np.sin(2 * np.pi * 2.1 * fd * xx) * np.exp(-xx / .02), tt, .5 + .5 * R.rand())
    tt += .18 + R.exponential(.35)
mix += drp * (0.006 + 0.04 * win(*F['demister']))

for e in meta['events']:
    if e['type'] == 'whoosh':
        nn = int(1.4 * SR); xx = np.arange(nn) / SR; add(mix, band(250, 3000, 31, nn) * np.sin(np.pi * xx / 1.4) ** 2.5, e['t'] - .3, .07)
    elif e['type'] == 'reveal':
        nn = int(3.0 * SR); xx = np.arange(nn) / SR
        sweep = band(800, 9000, 32, nn) * np.sin(np.pi * xx / 3.0) ** 2
        chord = sum(np.sin(2 * np.pi * f * xx) for f in (523.25, 659.25, 783.99, 1046.5)) * np.clip(xx / 1.1, 0, 1) * np.exp(-np.maximum(xx - 1.1, 0) / 1.0)
        add(mix, sweep * .035 + chord * .012, e['t'] - .2)
    elif e['type'] == 'move':
        nn = int(1.0 * SR); xx = np.arange(nn) / SR; add(mix, band(120, 900, 33, nn) * np.sin(np.pi * xx / 1.0) ** 3, e['t'], .035)

mix = mix[:int(TOTAL * SR)]
tm = np.arange(len(mix)) / SR
mix *= np.clip(tm / .8, 0, 1) * np.clip((TOTAL - tm) / 1.2, 0, 1)
mix = np.tanh(mix * 2.0); mix *= 0.9 / np.max(np.abs(mix))
pcm = (mix * 32767).astype('<i2')
with wave.open('out/audio.wav', 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(np.repeat(pcm[:, None], 2, axis=1).tobytes())
print('out/audio.wav', TOTAL, 's')
