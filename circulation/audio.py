"""Sound for the mud circulation film -> out/audio.wav (numpy only, no narration, no music).
Per scene ambience: pump knocks in time with the strokes, pressure hiss in the standpipe, top drive whine,
grinding bit and jets, shaker vibration with rattling cuttings, centrifuge and agitators; whooshes on cuts."""
import json, wave
import numpy as np
SR = 44100
meta = json.load(open('out/meta.json'))
TOTAL, P = meta['total'], meta['period']
N = int(TOTAL * SR) + SR
t = np.arange(N) / SR
R = np.random.RandomState(5)


def band(lo, hi, seed, n=N):
    r = np.random.RandomState(seed); spec = np.fft.rfft(r.standard_normal(n)); f = np.fft.rfftfreq(n, 1 / SR)
    m = 1 / (1 + (lo / np.maximum(f, 1e-6)) ** 4) / (1 + (f / hi) ** 4); x = np.fft.irfft(spec * m, n)
    return x / (np.sqrt(np.mean(x ** 2)) + 1e-12)


def add(buf, sig, at, g=1.0):
    i = int(at * SR)
    if 0 <= i < N: n = min(len(sig), N - i); buf[i:i + n] += sig[:n] * g


def mask(amb, fade=.7):
    m = np.zeros(N)
    for s in meta['scenes']:
        if s['amb'] == amb:
            a, b = s['start'], s['start'] + s['dur']
            m = np.maximum(m, np.clip((t - a + .35) / fade, 0, 1) * np.clip((b + .35 - t) / fade, 0, 1))
    return m


mix = band(60, 600, 1) * 0.03 + band(20, 90, 2) * 0.02                     # wind + rumble everywhere
# rig: engines, generator
gen = sum(a * np.sin(2 * np.pi * f * t + p) for f, a, p in [(50, .5, 0), (100, .3, 1), (150, .15, 2)])
mix += (gen * .05 + band(80, 500, 3) * .05) * mask('rig')
# pump: a knock and a valve clack per stroke (3 cylinders), motor hum
pm = mask('pump'); pump = np.zeros(N)
n = int(.25 * SR); x = np.arange(n) / SR
knock = np.sin(2 * np.pi * (60 + 80 * np.exp(-x / .02)) * x) * np.exp(-x / .07) + .5 * band(300, 3000, 9, n) * np.exp(-x / .015)
clack = (np.sin(2 * np.pi * 1900 * x) * np.exp(-x / .01) + .5 * band(2000, 7000, 10, n) * np.exp(-x / .006))
for s in meta['scenes']:
    if s['amb'] != 'pump': continue
    k = 0
    while k * P / 3 < s['dur'] + .5:
        tt = s['start'] + k * P / 3; add(pump, knock, tt, .8 if k % 3 == 0 else .55); add(pump, clack, tt + P / 6, .25); k += 1
mix += pump * pm * .5 + (gen * .06 + band(100, 900, 11) * .04) * pm
# standpipe: pressure hiss and pulsation
fm = mask('flow'); puls = 1 + .3 * np.sin(2 * np.pi * 3 / P * t)
mix += (band(600, 6000, 12) * .05 * puls + band(40, 160, 13) * .06 * puls + pump * .15) * fm
# drill string: top drive whine and rotation
dm = mask('drill'); ph = 2 * np.pi * np.cumsum(np.full(N, 210.0)) / SR
mix += (np.sin(ph) * .02 + np.sin(2 * ph) * .01 + band(100, 900, 14) * .05 + band(30, 120, 15) * .05) * dm
# bit: grinding rock and jets
bm = mask('bit'); grind = band(150, 2500, 16) * (0.7 + 0.3 * np.abs(np.sin(2 * np.pi * 2.2 * t)))
mix += (grind * .07 + band(1500, 9000, 17) * .04 + band(30, 100, 18) * .07) * bm
crk = np.zeros(N); tt = 0
while tt < TOTAL:
    nn = int(.03 * SR); xx = np.arange(nn) / SR; add(crk, band(1000, 6000, int(R.rand() * 1e6), nn) * np.exp(-xx / .006), tt, .5 + .5 * R.rand()); tt += R.exponential(1 / 20)
mix += crk * bm * .05
# shaker: 25 Hz vibration buzz, motors, rattling cuttings, dripping
sm = mask('shaker'); vib = np.sin(2 * np.pi * 25 * t) * (1 + .5 * np.sin(2 * np.pi * 50 * t))
mix += (vib * .06 + band(200, 1500, 19) * (.5 + .5 * np.abs(np.sin(2 * np.pi * 25 * t))) * .05 + crk * .05 + band(2000, 7000, 20) * .02) * sm
# solids control: pumps, centrifuge whine, agitators
pl = mask('plant'); cph = 2 * np.pi * np.cumsum(np.full(N, 470.0)) / SR
mix += (np.sin(cph) * .012 + band(120, 1200, 21) * .05 + gen * .04 + vib * .02) * pl
for e in meta['events']:
    nn = int(1.2 * SR); xx = np.arange(nn) / SR; add(mix, band(250, 3500, 31, nn) * np.sin(np.pi * xx / 1.2) ** 2.5, e['t'] - .3, .06)
mix = mix[:int(TOTAL * SR)]; tm = np.arange(len(mix)) / SR
mix *= np.clip(tm / .8, 0, 1) * np.clip((TOTAL - tm) / 1.2, 0, 1)
mix = np.tanh(mix * 2.2); mix *= 0.9 / np.max(np.abs(mix))
pcm = (mix * 32767).astype('<i2')
with wave.open('out/audio.wav', 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(np.repeat(pcm[:, None], 2, axis=1).tobytes())
print('out/audio.wav', round(TOTAL, 1), 's')
