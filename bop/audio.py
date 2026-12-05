"""Sound for the BOP film -> out/audio.wav (numpy only, no music, no voice).
Pre-roll: wind, waves and the ship's engines and thrusters, then the plunge and a deep descent.
Main part: deep-water ambience, drilling, gas hiss and bubbles, the pit alarm, hydraulic surges and
metal clunks for each closing element, the choke flow, the shear crunch. Main-part times are given in
the main part's own clock and mapped to film time (the film compresses its first minutes)."""
import json, wave
import numpy as np
SR = 44100
meta = json.load(open('out/meta.json')); TOTAL = meta['total']; PRE = meta['pre']; BR = meta['breaks']; tl = meta['oldtl']
def ft(m):                                  # main time -> film time
    for (a0, a1), (b0, b1) in zip(BR[:-1], BR[1:]):
        if m <= b1: return PRE + a0 + (b0 - a0) * (m - a1) / (b1 - a1)
    return TOTAL
N = int(TOTAL * SR) + SR; t = np.arange(N) / SR; R = np.random.RandomState(3)
def band(lo, hi, seed, n=N):
    r = np.random.RandomState(seed); spec = np.fft.rfft(r.standard_normal(n)); f = np.fft.rfftfreq(n, 1 / SR)
    m = 1 / (1 + (lo / np.maximum(f, 1e-6)) ** 4) / (1 + (f / hi) ** 4); x = np.fft.irfft(spec * m, n); return x / (np.sqrt(np.mean(x ** 2)) + 1e-12)
def add(buf, sig, at, g=1.0):
    i = int(at * SR)
    if 0 <= i < N: n = min(len(sig), N - i); buf[i:i + n] += sig[:n] * g
win = lambda a, b, f=.6: np.clip((t - a + f) / f, 0, 1) * np.clip((b + f - t) / f, 0, 1)
mix = np.zeros(N)
# ---- pre-roll: on the surface, then under water
surf = win(0, 3.3, .8)
mix += (band(200, 3000, 21) * (.6 + .4 * np.sin(2 * np.pi * .18 * t) ** 2) * .05 + band(60, 400, 22) * .05) * surf      # wind + waves
mix += sum(a * np.sin(2 * np.pi * f * t + p) for f, a, p in [(42, .5, 0), (84, .3, 1), (126, .15, 2)]) * .03 * win(0, 4.5)   # engines
mix += band(150, 1500, 23) * .03 * win(.5, 4.0)                                                                       # thrusters
n = int(1.2 * SR); x = np.arange(n) / SR; add(mix, band(300, 5000, 24, n) * np.exp(-x / .3), 3.0, .12)                  # the plunge
mix += band(18, 120, 25) * .07 * win(3.2, PRE + 1) + band(400, 1600, 26) * .008 * win(3.2, PRE)                        # deep water, descent
# ---- main part
M = lambda a, b, f=.6: win(ft(a), ft(b), f)
mix += (band(20, 160, 1) * .05 + band(150, 700, 2) * .012) * np.clip((t - PRE + .6) / .8, 0, 1)
mix += (band(80, 1400, 4) * (.7 + .3 * np.abs(np.sin(2 * np.pi * 2.2 * t))) * .05 + band(30, 120, 5) * .05) * M(13.2, 28.2) * np.clip((ft(tl['pumpsOff']) - t) / 1.0, 0, 1)
kick = np.clip((t - ft(tl['kick'])) / 2, 0, 1) * np.clip((ft(tl['ram']) + 3 - t) / 3, .25, 1)
mix += band(1500, 7000, 6) * .02 * kick
bub = np.zeros(N); tt = ft(tl['kick'])
while tt < ft(tl['shear']):
    n = int(.03 * SR); x = np.arange(n) / SR; f0 = 300 + R.rand() * 900
    add(bub, np.sin(2 * np.pi * np.cumsum(f0 * (1 + 2 * x / x[-1])) / SR) * np.exp(-x / .01), tt, .5 + .5 * R.rand()); tt += R.exponential(1 / 18)
mix += bub * .05
for k in range(10):
    at = ft(tl['kick'] + 5.5 + k * .55)
    if at > ft(tl['cmd']): break
    n = int(.22 * SR); x = np.arange(n) / SR; add(mix, (np.sin(2 * np.pi * 880 * x) + .5 * np.sin(2 * np.pi * 1760 * x)) * np.clip(x / .01, 0, 1) * np.clip((.22 - x) / .03, 0, 1), at, .05)
def clunk(at, g=1.0, f=55):
    n = int(1.2 * SR); x = np.arange(n) / SR
    s = np.sin(2 * np.pi * (f + 60 * np.exp(-x / .04)) * x) * np.exp(-x / .3) + .6 * band(200, 2500, int(at * 100), n) * np.exp(-x / .05) + .3 * np.sin(2 * np.pi * 420 * x) * np.exp(-x / .25)
    add(mix, s, at, .22 * g)
def surge(at, d, g=1.0):
    n = int(d * SR); x = np.arange(n) / SR; add(mix, band(100, 900, int(at * 7), n) * np.sin(np.pi * x / d) ** 2, at, .06 * g)
surge(ft(tl['cmd']), 2.5); clunk(ft(tl['cmd'] + .2), .4, 90)
surge(ft(tl['ann']), 1.4); clunk(ft(tl['ann'] + 1.2), .8, 48)
surge(ft(tl['ram']), 1.1); clunk(ft(tl['ram'] + 1.0), 1.2, 42); clunk(ft(tl['ram'] + 1.45), .4, 120)
for k, d in (('choke', .4), ('kill', .4)): clunk(ft(tl[k] + .3), .35, 160)            # valve gates
mix += band(900, 6000, 8) * .03 * M(tl['choke'] + .3, 47.2) + band(60, 300, 9) * .04 * M(tl['kill'] + .3, 47.2)
surge(ft(tl['shear']), 1.0, 1.4)
n = int(.6 * SR); x = np.arange(n) / SR; add(mix, band(800, 9000, 11, n) * np.exp(-x / .08), ft(tl['shear'] + .45), .25)
clunk(ft(tl['shear'] + 1.0), 1.4, 38)
for e in [12.5, 27.6, 31.2, 34.2, 37.2, 40.8, 47.2, 52.6]:
    n = int(1.1 * SR); x = np.arange(n) / SR; add(mix, band(200, 2500, int(e * 31), n) * np.sin(np.pi * x / 1.1) ** 3, ft(e), .05)
# ---- narration (out/narration.json from narrate.mjs), with the background ducked under the voice
import os
voice = np.zeros(N); speech = np.zeros(N)
if os.path.exists('out/narration.json'):
    for ln in json.load(open('out/narration.json')):
        with wave.open(ln['file']) as w:
            sr = w.getframerate(); a = np.frombuffer(w.readframes(w.getnframes()), '<i2').astype(np.float64) / 32767
        n = int(round(len(a) * SR / sr)); spec = np.fft.rfft(a); o = np.zeros(n // 2 + 1, complex); k = min(len(spec), len(o)); o[:k] = spec[:k]
        clip = np.fft.irfft(o, n) * (n / len(a)); add(voice, clip, ln['at'])
        s0, s1 = ln['at'], ln['at'] + len(clip) / SR
        speech = np.maximum(speech, np.clip((t - s0 + .3) / .3, 0, 1) * np.clip((s1 + .45 - t) / .45, 0, 1))
mix = mix[:int(TOTAL * SR)]; tm = np.arange(len(mix)) / SR
mix *= np.clip(tm / .8, 0, 1) * np.clip((TOTAL - tm) / 1.2, 0, 1)
mix = np.tanh(mix * 2.2); mix *= .5 / np.max(np.abs(mix))
if np.any(voice):
    voice = voice[:len(mix)]; speech = speech[:len(mix)]
    voice *= .21 / np.sqrt(np.mean(voice[np.abs(voice) > .01] ** 2))
    mix = mix * (1 - .55 * speech) + np.tanh(voice * 1.2) / 1.2
mix *= .92 / np.max(np.abs(mix))
pcm = (mix * 32767).astype('<i2')
with wave.open('out/audio.wav', 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(np.repeat(pcm[:, None], 2, axis=1).tobytes())
print('out/audio.wav', TOTAL)
