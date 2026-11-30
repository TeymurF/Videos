"""Location sound for the separator film, synthesized with numpy -> out/audio.wav.

Outside: wind, a distant compressor hum. Inside (after the reveal): turbulent inlet rush,
bubbling, drips off the demister and the trickle over the weir; each layer is louder while
the camera looks at that part. Transitions: a whoosh, a shimmer for the reveal, soft camera moves.
"""
import json, wave
import numpy as np

SR = 44100
meta = json.load(open('out/meta.json'))
TOTAL = meta['total']; F = meta['focus']
N = int(TOTAL * SR) + SR
t = np.arange(N) / SR
R = np.random.RandomState(7)


def band(lo, hi, seed, n=N):
    r = np.random.RandomState(seed)
    spec = np.fft.rfft(r.standard_normal(n)); f = np.fft.rfftfreq(n, 1 / SR)
    m = 1 / (1 + (lo / np.maximum(f, 1e-6)) ** 4) / (1 + (f / hi) ** 4)
    x = np.fft.irfft(spec * m, n); return x / (np.sqrt(np.mean(x ** 2)) + 1e-12)


def win(a, b, fade=.8):
    return np.clip((t - a + fade) / fade, 0, 1) * np.clip((b + fade - t) / fade, 0, 1)


def add(buf, sig, at, g=1.0):
    i = int(at * SR)
    if 0 <= i < N:
        n = min(len(sig), N - i); buf[i:i + n] += sig[:n] * g


rv = F['reveal']
inside = np.clip((t - rv) / 2.0, 0, 1)
# outside
wind = band(70, 700, 1) * (0.55 + 0.45 * np.sin(2 * np.pi * 0.07 * t + 1) ** 2) * 0.05
hum = sum(a * np.sin(2 * np.pi * f * t + p) for f, a, p in [(55, .5, 0), (110, .3, 1), (165, .15, 2), (220, .07, .5)]) * 0.025
mix = wind * (1 - .55 * inside) + hum * (1 - .3 * inside) + band(20, 90, 2) * 0.02

# inside: turbulent inlet rush
rush = band(180, 2600, 3) * (0.8 + 0.2 * np.sin(2 * np.pi * 3.1 * t) * np.sin(2 * np.pi * .7 * t))
mix += rush * inside * (0.035 + 0.06 * win(*F['inlet']))


# bubbles: short rising chirps
def bubble(f0, d):
    n = int(d * SR); x = np.arange(n) / SR
    f = f0 * (1 + 1.8 * x / d); return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-x / (d * .35))


bub = np.zeros(N); tt = rv + .5
while tt < TOTAL:
    add(bub, bubble(350 + R.rand() * 900, .02 + R.rand() * .03), tt, .3 + .7 * R.rand()); tt += R.exponential(1 / 22)
mix += bub * inside * (0.025 + 0.05 * win(*F['middle']) + 0.02 * win(*F['inlet']))

# drips off the demister
drp = np.zeros(N); tt = rv + 1
while tt < TOTAL:
    n = int(.25 * SR); x = np.arange(n) / SR; f = 1300 + R.rand() * 900
    add(drp, (np.sin(2 * np.pi * f * x * (1 + .4 * x)) * np.exp(-x / .05) + .4 * np.sin(2 * np.pi * 2.1 * f * x) * np.exp(-x / .02)), tt, .5 + .5 * R.rand())
    tt += .18 + R.exponential(.35)
mix += drp * inside * (0.008 + 0.05 * win(*F['demister']))

# trickle over the weir
trk = band(1400, 5200, 5) * (0.6 + 0.4 * np.abs(band(2, 9, 6)))
mix += trk * inside * (0.006 + 0.04 * win(*F['weir']))

# transitions
for e in meta['events']:
    if e['type'] == 'whoosh':
        n = int(1.4 * SR); x = np.arange(n) / SR; add(mix, band(250, 3000, 31, n) * np.sin(np.pi * x / 1.4) ** 2.5, e['t'] - .3, .07)
    elif e['type'] == 'reveal':
        n = int(3.2 * SR); x = np.arange(n) / SR
        sweep = band(800, 9000, 32, n) * np.sin(np.pi * x / 3.2) ** 2
        chord = sum(np.sin(2 * np.pi * f * x) for f in (523.25, 659.25, 783.99, 1046.5)) * np.clip(x / 1.2, 0, 1) * np.exp(-np.maximum(x - 1.2, 0) / 1.1)
        add(mix, sweep * .035 + chord * .012, e['t'] - .2)
    elif e['type'] == 'move':
        n = int(1.2 * SR); x = np.arange(n) / SR; add(mix, band(120, 900, 33, n) * np.sin(np.pi * x / 1.2) ** 3, e['t'], .03)

mix = mix[:int(TOTAL * SR)]
tm = np.arange(len(mix)) / SR
mix *= np.clip(tm / .8, 0, 1) * np.clip((TOTAL - tm) / 1.2, 0, 1)
mix = np.tanh(mix * 2.2); mix *= 0.9 / np.max(np.abs(mix))
pcm = (mix * 32767).astype('<i2')
with wave.open('out/audio.wav', 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(np.repeat(pcm[:, None], 2, axis=1).tobytes())
print('out/audio.wav', TOTAL, 's')
