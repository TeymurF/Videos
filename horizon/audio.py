"""Sound for the Deepwater Horizon film -> out/audio.wav (numpy only, no music).
A: wind, waves, the rig's engines and thrusters, then under the surface and down to the seabed.
B: the rock around the well; the pressure-test gauge and its stamp; seawater pumped in; the kick (hiss, bubbles).
C: the blowout reaching the BOP; hydraulic surges and clunks for the annular and the pipe rams; gas racing up the
   riser; the drill pipe groaning as it buckles.
D: night on the rig: the engines overspeed on the gas, the general alarm, the explosion, the fire and the fireboats.
E: the blind shear rams fire and stall on the pipe; the well keeps flowing.
F: the air over the slick. G: under water: the oil plume, the ROV, the cap landing, the valves closing.
H: a low drone and a soft hit for each failed barrier.
The narration (out/narration.json from narrate.mjs) is mixed on top, with the background ducked under it."""
import json, os, wave
import numpy as np
SR = 44100
meta = json.load(open('out/meta.json')); TOTAL = meta['total']; tl = meta['tl']; B = {k: (a, b) for k, a, b in meta['bounds']}
N = int(TOTAL * SR) + SR; t = np.arange(N) / SR; R = np.random.RandomState(3)


def band(lo, hi, seed, n=N):
    """band-limited noise, unit RMS"""
    r = np.random.RandomState(seed); spec = np.fft.rfft(r.standard_normal(n)); f = np.fft.rfftfreq(n, 1 / SR)
    m = 1 / (1 + (lo / np.maximum(f, 1e-6)) ** 4) / (1 + (f / hi) ** 4); x = np.fft.irfft(spec * m, n); return x / (np.sqrt(np.mean(x ** 2)) + 1e-12)


def add(buf, sig, at, g=1.0):
    i = int(at * SR)
    if 0 <= i < N: n = min(len(sig), N - i); buf[i:i + n] += sig[:n] * g


win = lambda a, b, f=.6: np.clip((t - a + f) / f, 0, 1) * np.clip((b + f - t) / f, 0, 1)
ramp = lambda a, d: np.clip((t - a) / d, 0, 1)
scene = lambda k, f=.5: win(B[k][0], B[k][1], f)
mix = np.zeros(N); fx = np.zeros(N)            # fx: the big hits, ducked less under the voice


def clunk(at, g=1.0, f=55):            # a heavy steel part coming to a stop
    n = int(1.2 * SR); x = np.arange(n) / SR
    s = np.sin(2 * np.pi * (f + 60 * np.exp(-x / .04)) * x) * np.exp(-x / .3) + .6 * band(200, 2500, int(at * 100), n) * np.exp(-x / .05) + .3 * np.sin(2 * np.pi * 420 * x) * np.exp(-x / .25)
    add(mix, s, at, .22 * g)


def surge(at, d, g=1.0):               # hydraulic fluid rushing into a ram's operating cylinder
    n = int(d * SR); x = np.arange(n) / SR; add(mix, band(100, 900, int(at * 7), n) * np.sin(np.pi * x / d) ** 2, at, .06 * g)


def thud(at, g=1.0, f=48, d=.5):        # a soft low hit
    n = int(1.6 * SR); x = np.arange(n) / SR
    add(mix, np.sin(2 * np.pi * (f + 30 * np.exp(-x / .05)) * x) * np.exp(-x / d) + .25 * band(80, 900, int(at * 13), n) * np.exp(-x / .04), at, .2 * g)


# ---- A. the rig in the Gulf, then down through the water
WET = 4.9                                                               # the camera goes under the surface
surf = win(0, WET, .7)
mix += (band(250, 3500, 21) * (.55 + .45 * np.sin(2 * np.pi * .17 * t) ** 2) * .045 + band(60, 450, 22) * .05) * surf
mix += sum(a * np.sin(2 * np.pi * f * t + p) for f, a, p in [(38, .5, 0), (76, .3, 1), (114, .15, 2)]) * .03 * win(0, WET + .5)
mix += band(150, 1400, 23) * .025 * win(0, WET)                                                        # thrusters, in air
n = int(1.4 * SR); x = np.arange(n) / SR; add(mix, band(250, 4500, 24, n) * np.exp(-x / .35) * np.clip(x / .05, 0, 1), WET - .2, .09)
mix += (band(40, 500, 27) * (.6 + .4 * np.sin(2 * np.pi * 3.1 * t) ** 2) * .035) * win(WET, 7.2, .5)     # thrusters churning, under water
mix += (band(18, 120, 25) * .07 + band(350, 1500, 26) * .007) * win(WET, B['A'][1], .6)                # deep water, the descent
# ---- B. the well, five and a half kilometres down
mix += (band(16, 90, 31) * .06 + band(90, 400, 32) * .01) * scene('B', .6)
for k in range(9):                                                                                      # the gauge needle climbing
    n = int(.05 * SR); x = np.arange(n) / SR; add(mix, np.sin(2 * np.pi * 2400 * x) * np.exp(-x / .006), 19.95 + k * .16, .025)
thud(22.4, .9, 70, .25)                                                                                 # the "accepted" stamp
mix += band(200, 1300, 33) * (.6 + .4 * np.sin(2 * np.pi * 1.3 * t)) * .03 * win(23.5, 26.2, .5)       # seawater pumped in
kick = ramp(tl['kick'], 3.0) * np.clip((B['C'][0] + 1.0 - t) / 1.0, 0, 1)
mix += band(1500, 7000, 34) * .018 * kick
bub = np.zeros(N); tt = tl['kick']
while tt < B['C'][0] + .4:
    n = int(.03 * SR); x = np.arange(n) / SR; f0 = 300 + R.rand() * 900; d = (tt - tl['kick']) / (B['C'][0] - tl['kick'])
    add(bub, np.sin(2 * np.pi * np.cumsum(f0 * (1 + 2 * x / x[-1])) / SR) * np.exp(-x / .01), tt, .5 + .5 * R.rand()); tt += R.exponential(1 / (6 + 26 * d))
mix += bub * .045
for k in range(22):                                                                                     # the evening ticking by, unnoticed
    n = int(.03 * SR); x = np.arange(n) / SR; add(mix, band(2000, 6000, 700 + k, n) * np.exp(-x / .004), 30.95 + k * .12, .03)
# ---- C. the blowout reaches the BOP
flow = ramp(B['C'][0] - .3, 1.2) * np.clip((B['D'][0] + .5 - t) / .8, 0, 1)
mix += (band(120, 1600, 41) * (.75 + .25 * np.sin(2 * np.pi * 2.7 * t)) * .05 + band(30, 140, 42) * .05) * flow
n = int(1.5 * SR); x = np.arange(n) / SR; add(mix, band(60, 2500, 43, n) * np.exp(-x / .5) * np.clip(x / .04, 0, 1), B['C'][0], .12)   # mud erupts
surge(tl['ann'], 1.4); clunk(tl['ann'] + 1.2, .8, 48)
surge(tl['ram'], 1.1); clunk(tl['ram'] + 1.0, 1.2, 42); clunk(tl['ram'] + 1.45, .4, 120)
n = int(2.0 * SR); x = np.arange(n) / SR                                                                # gas racing up the riser
sw = np.sin(2 * np.pi * np.cumsum(180 + 900 * (x / x[-1]) ** 2) / SR) * .15 + band(300, 3000, 44, n)
add(mix, sw * np.sin(np.pi * x / x[-1]) ** 2, 40.3, .07)
n = int(2.2 * SR); x = np.arange(n) / SR                                                                # the drill pipe buckles
gro = sum(np.sin(2 * np.pi * np.cumsum(f * (1 - .25 * x / x[-1]) * (1 + .03 * np.sin(2 * np.pi * 7 * x))) / SR) * a for f, a in [(62, 1), (131, .5), (207, .3)])
add(mix, gro * np.clip(x / .15, 0, 1) * np.exp(-x / .9) + .3 * band(400, 3000, 45, n) * np.exp(-x / .2), tl['buckle'], .1)
# ---- D. 21:49 on the rig
night = scene('D', .4)
mix += (band(250, 3500, 51) * .03 + band(60, 450, 52) * .035) * night
over = np.clip((t - tl['gas']) / (tl['boom'] - tl['gas']), 0, 1)                                       # the engines overspeed on the gas
ph = np.cumsum(38 * (1 + 1.6 * over ** 2)) / SR
mix += sum(a * np.sin(2 * np.pi * k * ph) for k, a in [(1, .5), (2, .35), (3, .2), (5, .1)]) * .05 * win(B['D'][0], tl['boom'], .3)
mix += band(800, 6000, 53) * .03 * ramp(tl['gas'], .6) * np.clip((tl['boom'] - t) / .2, 0, 1)        # gas and mud blasting out of the derrick
al = np.zeros(N); a0 = tl['gas'] + .9                                                                   # the general alarm
for k in range(int((B['D'][1] - a0) * 2)):
    n = int(.5 * SR); x = np.arange(n) / SR; f = 620 if k % 2 == 0 else 830
    add(al, np.sign(np.sin(2 * np.pi * f * x)) * .4 + np.sin(2 * np.pi * f * x), a0 + k * .5, 1.0)
mix += al * .022 * np.where(t < tl['boom'], 1.0, .35) * win(a0, B['D'][1] - .3, .2)
boom = tl['boom']                                                                                       # the explosion
n = int(6 * SR); x = np.arange(n) / SR
bs = np.sin(2 * np.pi * np.cumsum(25 + 45 * np.exp(-x / .12)) / SR) * np.exp(-x / .9) * 1.4 + band(30, 5000, 54, n) * np.exp(-x / .22) * 1.1 + band(18, 220, 55, n) * np.exp(-x / 2.2) * .9
add(fx, bs * np.clip(x / .004, 0, 1), boom, .55)
fire = ramp(boom, .3) * win(boom, B['E'][0] + .3, .5)
mix += (band(50, 900, 56) * (.7 + .3 * np.abs(np.sin(2 * np.pi * .9 * t + np.sin(2 * np.pi * .37 * t)))) * .09) * fire
cr = np.zeros(N); tt = boom + .3                                                                        # the fire crackling
while tt < B['E'][0] + .3:
    n = int(.012 * SR); add(cr, band(1500, 9000, int(tt * 997), n) * np.exp(-np.arange(n) / SR / .003), tt, .4 + R.rand()); tt += R.exponential(1 / 30)
mix += cr * .05 * fire
mix += band(1800, 8000, 57) * .02 * win(boom + 1.2, B['E'][0], .6)                                     # the fireboats' water jets
# ---- E. the blind shear rams
mix += (band(18, 120, 61) * .06 + band(120, 1500, 62) * .045 * (.8 + .2 * np.sin(2 * np.pi * 2.1 * t))) * scene('E', .5)
sh = tl['shear']
surge(sh, 1.0, 1.4)
n = int(.7 * SR); x = np.arange(n) / SR; add(fx, band(700, 9000, 63, n) * np.exp(-x / .09) * np.clip(x / .01, 0, 1), sh + .45, .22)
clunk(sh + .95, 1.3, 38)
n = int(2.5 * SR); x = np.arange(n) / SR; add(mix, band(200, 2500, 64, n) * np.clip(x / .3, 0, 1) * np.exp(-x / 1.6), sh + 1.0, .05)   # the flow through the gap
# ---- F. over the slick
mix += (band(300, 4000, 71) * (.6 + .4 * np.sin(2 * np.pi * .21 * t + 1) ** 2) * .035 + band(70, 500, 72) * .03) * scene('F', .6)
mix += sum(a * np.sin(2 * np.pi * f * t) for f, a in [(51, .5), (102, .25)]) * .012 * scene('F', .6)
# ---- G. the capping stack
mix += (band(18, 120, 81) * .065 + band(350, 1500, 82) * .006) * scene('G', .6)
plume = win(B['G'][0], tl['land'] + .2, .5)
mix += (band(80, 1200, 83) * (.75 + .25 * np.sin(2 * np.pi * 1.7 * t)) * .045) * plume
mix += band(300, 2200, 84) * (.6 + .4 * np.sin(2 * np.pi * 9 * t)) * .02 * win(69.8, 72.6, .5)       # the ROV's thrusters
thud(tl['land'], 1.3, 40, .6); clunk(tl['land'] + .05, .6, 70)
vent = ramp(tl['land'], .3) * np.clip(1 - (t - tl['valve'] - .2) / 2.0, 0, 1) * (t < tl['end'])
mix += band(400, 3500, 85) * .035 * vent
for k in range(16):                                                                                     # the valves being wound shut
    n = int(.05 * SR); x = np.arange(n) / SR; add(mix, band(1000, 5000, 800 + k, n) * np.exp(-x / .008), tl['valve'] + .05 + k * .14, .06)
clunk(tl['valve'] + 2.3, .5, 90)
# ---- H. every barrier failed
mix += sum(a * np.sin(2 * np.pi * f * t + p) for f, a, p in [(55, .5, 0), (82.4, .25, 1), (110, .2, 2)]) * .025 * win(B['H'][0], TOTAL, 1.0)
for at in (77.75, 78.4, 79.3, 80.45): thud(at, .7, 52, .45)
thud(81.9, .5, 44, .9)
# ---- narration, with the background ducked under the voice
voice = np.zeros(N); speech = np.zeros(N)
if os.path.exists('out/narration.json'):
    for ln in json.load(open('out/narration.json')):
        with wave.open(ln['file']) as w:
            sr = w.getframerate(); a = np.frombuffer(w.readframes(w.getnframes()), '<i2').astype(np.float64) / 32767
        n = int(round(len(a) * SR / sr)); spec = np.fft.rfft(a); o = np.zeros(n // 2 + 1, complex); k = min(len(spec), len(o)); o[:k] = spec[:k]
        clip = np.fft.irfft(o, n) * (n / len(a)); add(voice, clip, ln['at'])
        s0, s1 = ln['at'], ln['at'] + len(clip) / SR
        speech = np.maximum(speech, np.clip((t - s0 + .3) / .3, 0, 1) * np.clip((s1 + .45 - t) / .45, 0, 1))
L = int(TOTAL * SR); tm = np.arange(L) / SR; env = np.clip(tm / .8, 0, 1) * np.clip((TOTAL - tm) / 1.2, 0, 1)
bg = np.tanh(mix[:L] * env * 2.2); hit = np.tanh(fx[:L] * env * 2.2)
k = .5 / np.max(np.abs(bg + hit)); bg *= k; hit *= k
voice = voice[:L]; speech = speech[:L]
if np.any(voice): voice *= .21 / np.sqrt(np.mean(voice[np.abs(voice) > .01] ** 2))
mix = bg * (1 - .55 * speech) + hit * (1 - .2 * speech) + np.tanh(voice * 1.2) / 1.2
mix *= .92 / np.max(np.abs(mix))
if os.environ.get('STATS'):
    g = .92 / np.max(np.abs(bg * (1 - .55 * speech) + hit * (1 - .2 * speech) + np.tanh(voice * 1.2) / 1.2))
    rms = lambda x, a, b: 20 * np.log10(np.sqrt(np.mean(x[int(a * SR):int(b * SR)] ** 2)) + 1e-9)
    print('voice RMS dB', round(rms(np.tanh(voice * 1.2) / 1.2 * g, 0, TOTAL), 1))
    for a, b, what in [(1, 4, 'A surface'), (6, 9, 'A deep'), (12, 18, 'B well'), (27, 33, 'B kick'), (34.5, 39, 'C flow'), (47, 49.7, 'D night'), (49.8, 51, 'D boom'),
                       (51.5, 54, 'D fire'), (56.3, 57.5, 'E shear'), (62.5, 68, 'F slick'), (70, 72, 'G plume'), (72.2, 73, 'G land'), (77, 81, 'H')]:
        b2 = bg * (1 - .55 * speech) + hit * (1 - .2 * speech)
        print(f'{what:10s} background {rms(b2 * g, a, b):6.1f} dB   all {rms(mix, a, b):6.1f} dB')
pcm = (mix * 32767).astype('<i2')
with wave.open('out/audio.wav', 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(np.repeat(pcm[:, None], 2, axis=1).tobytes())
print('out/audio.wav', TOTAL)
