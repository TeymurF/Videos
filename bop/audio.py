"""Sound for the BOP film -> out/audio.wav (numpy only, no music, no voice).
Deep-water ambience, the drill string grinding, gas hiss and bubbles after the kick, the pit alarm,
hydraulic surges and heavy metal clunks for each closing element, the choke flow, the shear crunch."""
import json, wave
import numpy as np
SR = 44100
meta = json.load(open('out/meta.json')); TOTAL = meta['total']; tl = meta['tl']
N = int(TOTAL * SR) + SR; t = np.arange(N) / SR; R = np.random.RandomState(3)

def band(lo, hi, seed, n=N):
    r = np.random.RandomState(seed); spec = np.fft.rfft(r.standard_normal(n)); f = np.fft.rfftfreq(n, 1 / SR)
    m = 1 / (1 + (lo / np.maximum(f, 1e-6)) ** 4) / (1 + (f / hi) ** 4); x = np.fft.irfft(spec * m, n); return x / (np.sqrt(np.mean(x ** 2)) + 1e-12)
def add(buf, sig, at, g=1.0):
    i = int(at * SR)
    if 0 <= i < N: n = min(len(sig), N - i); buf[i:i + n] += sig[:n] * g
win = lambda a, b, f=.6: np.clip((t - a + f) / f, 0, 1) * np.clip((b + f - t) / f, 0, 1)
mix = band(20, 160, 1) * .05 + band(150, 700, 2) * .012                                # deep water
geo = win(13.2, 28.2)                                                                    # in the well
mix += (band(80, 1400, 4) * (.7 + .3 * np.abs(np.sin(2 * np.pi * 2.2 * t))) * .05 + band(30, 120, 5) * .05) * geo * np.clip((tl['pumpsOff'] - t) / 1.0, 0, 1)
# gas: hiss + bubbles after the kick
kick = np.clip((t - tl['kick']) / 2, 0, 1) * np.clip((tl['ram'] + 3 - t) / 3, .25, 1)
mix += band(1500, 7000, 6) * .02 * kick
bub = np.zeros(N); tt = tl['kick']
while tt < tl['shear']:
    n = int(.03 * SR); x = np.arange(n) / SR; f0 = 300 + R.rand() * 900
    add(bub, np.sin(2 * np.pi * np.cumsum(f0 * (1 + 2 * x / x[-1])) / SR) * np.exp(-x / .01), tt, .5 + .5 * R.rand()); tt += R.exponential(1 / 18)
mix += bub * .05
# pit alarm
for k in range(10):
    at = tl['kick'] + 5.5 + k * .55
    if at > tl['cmd']: break
    n = int(.22 * SR); x = np.arange(n) / SR; add(mix, (np.sin(2 * np.pi * 880 * x) + .5 * np.sin(2 * np.pi * 1760 * x)) * np.clip(x / .01, 0, 1) * np.clip((.22 - x) / .03, 0, 1), at, .05)
def clunk(at, g=1.0, f=55):
    n = int(1.2 * SR); x = np.arange(n) / SR
    s = np.sin(2 * np.pi * (f + 60 * np.exp(-x / .04)) * x) * np.exp(-x / .3) + .6 * band(200, 2500, int(at * 100), n) * np.exp(-x / .05) + .3 * np.sin(2 * np.pi * 420 * x) * np.exp(-x / .25)
    add(mix, s, at, .22 * g)
def surge(at, d, g=1.0):
    n = int(d * SR); x = np.arange(n) / SR; add(mix, band(100, 900, int(at * 7), n) * np.sin(np.pi * x / d) ** 2, at, .06 * g)
surge(tl['cmd'], 2.5); clunk(tl['cmd'] + .2, .4, 90)
surge(tl['ann'], 1.4); clunk(tl['ann'] + 1.2, .8, 48)
surge(tl['ram'], 1.1); clunk(tl['ram'] + 1.0, 1.2, 42); clunk(tl['ram'] + 1.45, .4, 120)
mix += band(900, 6000, 8) * .03 * win(tl['choke'] + .3, 47.2) + band(60, 300, 9) * .04 * win(tl['kill'] + .3, 47.2)
surge(tl['shear'], 1.0, 1.4)
n = int(.6 * SR); x = np.arange(n) / SR; add(mix, band(800, 9000, 11, n) * np.exp(-x / .08), tl['shear'] + .45, .25)   # cutting crunch
clunk(tl['shear'] + 1.0, 1.4, 38)
for e in [3.6, 12.5, 27.6, 31.2, 34.2, 37.2, 40.8, 47.2, 52.6]:
    n = int(1.1 * SR); x = np.arange(n) / SR; add(mix, band(200, 2500, int(e * 31), n) * np.sin(np.pi * x / 1.1) ** 3, e, .05)
mix = mix[:int(TOTAL * SR)]; tm = np.arange(len(mix)) / SR
mix *= np.clip(tm / .8, 0, 1) * np.clip((TOTAL - tm) / 1.2, 0, 1)
mix = np.tanh(mix * 2.2); mix *= .9 / np.max(np.abs(mix))
pcm = (mix * 32767).astype('<i2')
with wave.open('out/audio.wav', 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(np.repeat(pcm[:, None], 2, axis=1).tobytes())
print('out/audio.wav', TOTAL)
