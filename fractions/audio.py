"""Sound for the crude oil fractions film -> out/audio.wav (numpy only). No voice, no music.

It follows the picture (out/meta.json gives the timings):
  the pumpjack   desert wind, the motor's hum, the counterweights' swish, a creak at each end of the stroke
                 (on the beam's own reversals), the refinery's far drone towards the pipeline;
  the flask      a quiet room; the dive into the oil (a muffled whoosh); among the molecules a soft airy hush
                 with small glassy glints; back out;
  the lab        the burner lights (a soft whump) and hisses; the oil starts to simmer, then boils harder as it
                 heats; every drop that lands in the receiver plinks, higher as the bottle fills; a receiver
                 slides away and the next is set down; the burner goes out;
  the refinery   a wide industrial drone;
  the furnace    the burners' roar, flickering with the flames; the oil rushing in the tubes;
  the column     a deep hum, the vapour's hiss, liquid running down; on the tray: bubbling through the liquid,
                 the froth's fizz, the overflow over the weir;
  the stack      a soft tick as each fraction is named;
  the vacuum     its furnace's roar; then inside the column: a hollow low hum, the sprays' hiss, drips, and the
                 steam ejectors' steady rushing hiss at the top; ticks for its three products;
  the products   a glass ting as each one is lit (a metal tink for the gas cylinder);
  the overview   the whole plant at once, quieter: the pumpjack's creaks, the furnace, the flows; ticks for
                 the tanks' tags; the end.
Whooshes on the cuts between scenes and on the long camera moves.
"""
import json, wave
import numpy as np

SR = 44100
meta = json.load(open('out/meta.json'))
TOTAL = meta['total']; TM = meta['timing']; CUTS = meta['cuts']; MOVES = meta['moves']
N = int(TOTAL * SR) + SR
t = np.arange(N) / SR
R = np.random.RandomState(5)
sm = lambda x: np.clip(x, 0, 1) ** 2 * (3 - 2 * np.clip(x, 0, 1))
env = lambda *pts: np.interp(t, [p[0] for p in pts], [p[1] for p in pts])   # a level over time, by points


def band(lo, hi, seed, n=N):
    r = np.random.RandomState(seed)
    spec = np.fft.rfft(r.standard_normal(n)); f = np.fft.rfftfreq(n, 1 / SR)
    m = 1 / (1 + (lo / np.maximum(f, 1e-6)) ** 4) / (1 + (f / hi) ** 4)
    x = np.fft.irfft(spec * m, n); return x / (np.sqrt(np.mean(x ** 2)) + 1e-12)


def add(buf, sig, at, g=1.0):
    i = int(at * SR)
    if i < 0: sig = sig[-i:]; i = 0
    if i < N:
        n = min(len(sig), N - i); buf[i:i + n] += sig[:n] * g


def blip(f0, f1, d, tau):   # a short gliding tone: a bubble, a gulp, a drop
    nn = int(d * SR); xx = np.arange(nn) / SR
    return np.sin(2 * np.pi * np.cumsum(f0 + (f1 - f0) * np.clip(xx / d, 0, 1)) / SR) * np.exp(-xx / tau)


def ting(fs, tau, d=1.6):   # a struck glass (or steel): a few inharmonic partials, the high ones dying first
    nn = int(d * SR); xx = np.arange(nn) / SR
    return sum(a * np.sin(2 * np.pi * f * xx + k) * np.exp(-xx / (tau / (1 + k * .6))) for k, (f, a) in enumerate(fs)) * (1 - np.exp(-xx / .002))


def creak(f0, f1, dur, seed):
    nn = int(dur * SR); x = np.arange(nn) / SR; r = np.random.RandomState(seed)
    f = np.linspace(f0, f1, nn) * (1 + .012 * np.sin(2 * np.pi * 23 * x))
    ph = 2 * np.pi * np.cumsum(f) / SR
    return (np.sin(ph) + .45 * np.sin(2 * ph) + .25 * np.sin(3 * ph)) * np.sin(np.pi * x / dur) ** 2 * (.7 + .3 * r.rand())


mix = band(25, 140, 1) * .008 + band(1500, 7000, 2) * .002          # a quiet room under everything

# ---- the pumpjack (0 .. 7.8) and again, far, in the overview (94 .. end) ----
pjA = env((0, 1), (6.4, 1), (7.8, 0), (94.0, 0), (95.0, .35), (109, .35))
mot = sum(a * np.sin(2 * np.pi * f * t + p) for f, a, p in [(50, .5, 0), (100, .32, 1), (150, .16, 2), (200, .08, .5)])
mix += pjA * (mot * .012 + band(700, 2600, 3) * .004)
wind = env((0, 1), (7.0, .8), (7.8, 0), (90, 0)) * band(60, 420, 4) * (.6 + .4 * np.sin(2 * np.pi * .09 * t + 1)) * .03
mix += wind
mix += env((0, .2), (3.4, .3), (7.4, .7), (7.8, 0), (90, 0)) * band(30, 160, 5) * .02   # the refinery, far off
sw = np.zeros(N)
for (tt, kind) in TM['pj'] + TM['ov']:
    g = 1 if tt < 10 else .45
    add(sw, creak(380, 560, .7, int(tt * 10)) if kind == 'bottom' else creak(620, 430, .6, int(tt * 10) + 7), tt - .25, .05 * g)
    add(sw, band(120, 520, int(tt * 10) + 3, int(1.4 * SR)) * np.sin(np.pi * np.arange(int(1.4 * SR)) / (1.4 * SR)) ** 2, tt + .4, .03 * g)   # counterweights' swish
mix += sw

# ---- the flask; the dive among the molecules ----
mol = env((0, 0), (9.8, 0), (10.8, 1), (13.4, 1), (14.4, 0), (90, 0))
mix += mol * (band(200, 900, 6) * .012 * (.7 + .3 * np.sin(2 * np.pi * .3 * t)) + band(40, 120, 7) * .02)
for k in range(14):
    tt = 10.6 + R.rand() * 3.0
    add(mix, ting([(2400 + 1600 * R.rand(), 1), (5200 + 900 * R.rand(), .4)], .35, .8), tt, .006)

# ---- the lab ----
on, off = TM['burner']
bn = sm((t - on) / .5) * (1 - sm((t - off) / .4))
mix += bn * (band(900, 6000, 8) * .012 + band(120, 600, 9) * .012 * (.85 + .15 * np.abs(band(2, 9, 10))))
nn = int(.7 * SR); xx = np.arange(nn) / SR
add(mix, band(40, 400, 11, nn) * np.exp(-xx / .12) * (1 - np.exp(-xx / .01)), on - .02, .09)     # it lights
heat = np.clip((t - on - 1.5) / (off - on - 1.5), 0, 1) * (1 - sm((t - off) / 1.2))              # the oil's heat
mix += heat * band(200, 1400, 12) * .01
bub = np.zeros(N); tt = on + 1.5
while tt < off + 1.5:
    h = float(np.interp(tt, t, heat))
    if h > .01: add(bub, blip(150 + R.rand() * 300, 280 + R.rand() * 600, .03 + R.rand() * .05, .025), tt, (.3 + .7 * R.rand()) * h)
    tt += R.exponential(1 / (2 + 14 * max(h, .05)))
mix += bub * .03
# the drops: a plink as each one lands, higher as the receiver fills (the air in it shorter)
for name, t0, t1, *_ in TM['stages'][1:]:
    n = 1
    while t0 + n * .42 <= t1:
        tl = t0 + n * .42; fill = (tl - t0) / (t1 - t0)
        f = 950 + 700 * fill + 60 * R.rand()
        add(mix, blip(f * .8, f * 1.25, .09, .03), tl, .03); add(mix, blip(f * 2.1, f * 2.4, .05, .012), tl, .012)
        n += 1
# the receivers: each full one slides away along the bench, the next is set down
for c in TM['cut']:
    d = TM['swap']; nn = int(d * SR); xx = np.arange(nn) / SR
    add(mix, band(900, 3500, int(c * 10), nn) * np.sin(np.pi * xx / d) ** 2, c, .012)
    add(mix, ting([(3100, 1), (4700, .5), (6900, .25)], .12, .5), c + d, .012)
    add(mix, ting([(2700, 1), (4300, .5)], .1, .4), c + .45 * d + .5, .01)
mix += env((0, 0), (14.6, 0), (15.6, .5), (40.6, .5), (41.2, 0), (90, 0)) * band(80, 300, 13) * .006    # the lab's air

# ---- the refinery; the furnace ----
mix += env((0, 0), (40.2, 0), (41.2, 1), (44.6, 1), (45.4, .5), (51, .3), (51.6, 0), (90, 0)) * (band(30, 140, 14) * .03 + band(1200, 5000, 15) * .004)
roar = env((0, 0), (44.4, 0), (45.4, .7), (47.8, 1), (50.6, .8), (51.6, 0), (69.8, 0), (70.6, .75), (75.4, .75), (76.6, .15), (86.2, .15), (86.6, 0),
           (94.0, 0), (95.0, .25), (109, .25))
flick = .7 + .3 * np.abs(band(3, 14, 16))
mix += roar * flick * (band(40, 320, 17) * .035 + band(1500, 6000, 18) * .006)
crk = np.zeros(N); tt = 44.5
while tt < 51.5:
    add(crk, band(2000, 8000, int(tt * 100), int(.012 * SR)) * np.exp(-np.arange(int(.012 * SR)) / SR / .003), tt, R.rand())
    tt += R.exponential(1 / 7)
mix += crk * float(.01) * np.interp(t, [0, 44.4, 45.4, 51.2, 51.6], [0, 0, 1, 1, 0])
mix += env((0, 0), (46.8, 0), (47.8, 1), (51, 1), (51.6, 0), (90, 0)) * band(250, 1500, 19) * .008      # the oil in the tubes

# ---- the column; the tray ----
col = env((0, 0), (50.6, 0), (51.6, 1), (56.6, 1), (57.6, .3), (61.2, .3), (62.2, .8), (70.0, .8), (70.8, 0), (94.0, 0), (95.0, .35), (109, .35))
mix += col * (band(35, 110, 20) * .03 + band(1000, 5000, 21) * .006 * (.8 + .2 * np.sin(2 * np.pi * .4 * t)) + band(300, 1600, 22) * .005)
tray = env((0, 0), (56.6, 0), (57.6, 1), (61.4, 1), (62.2, 0), (90, 0))
mix += tray * (band(2500, 9000, 23) * .006 * (.7 + .3 * np.abs(band(5, 20, 24))) + band(250, 2500, 25) * .012)  # fizz; the overflow
bub = np.zeros(N); tt = 56.6
while tt < 62.2:
    add(bub, blip(180 + R.rand() * 500, 320 + R.rand() * 900, .025 + R.rand() * .04, .02), tt, .3 + .7 * R.rand())
    tt += R.exponential(1 / 45)
mix += bub * tray * .03

# ---- the vacuum column: a hollow hum, the sprays, drips, the ejectors' rushing steam ----
vac = env((0, 0), (69.8, 0), (70.6, .45), (75.6, .45), (76.6, 1), (85.8, 1), (86.6, 0), (94.0, 0), (95.0, .3), (109, .3))
mix += vac * (band(28, 90, 41) * .03 + band(3000, 11000, 42) * .005 * (.85 + .15 * np.sin(2 * np.pi * .23 * t)) + band(500, 2200, 43) * .006)
spray = env((0, 0), (76.0, 0), (77.0, 1), (85.8, 1), (86.6, 0), (109, 0))
mix += spray * band(4000, 12000, 44) * .004
drp = np.zeros(N); tt = 76.4
while tt < 86.4:
    f = 700 + R.rand() * 900; add(drp, blip(f, f * 1.3, .05, .015), tt, .3 + .7 * R.rand()); tt += R.exponential(1 / 9)
mix += drp * spray * .012

# ---- the names: ticks; the products: tings ----
def tick(at, g=1.0):
    add(mix, ting([(1800, 1), (3600, .3)], .03, .2), at, .02 * g)
t0, dt = TM['stack']
for i in range(5): tick(t0 + i * dt)
t0, dt = TM['vstack']
for i in range(3): tick(t0 + i * dt)
t0, dt = TM['tags']
for i in range(4): tick(t0 + i * dt, .7)
tick(99.2, .6)
t0, dt = TM['vtags']
for i in range(3): tick(t0 + i * dt, .7)
t0, dt = TM['prod']
for i in range(7):
    if i == 0: add(mix, ting([(880, 1), (2420, .6), (4100, .3)], .5, 2.0), t0, .03)         # the steel cylinder
    elif i == 6: add(mix, ting([(1500, 1), (2600, .4)], .25, 1.2), t0 + i * dt, .026)        # the jar, full of bitumen: duller
    else: add(mix, ting([(1900 + 90 * i, 1), (3020 + 140 * i, .55), (5150 + 170 * i, .25)], .55, 2.0), t0 + i * dt, .028)
mix += env((0, 0), (86.0, 0), (87.0, 1), (94.0, 1), (94.8, 0), (109, 0)) * band(60, 300, 26) * .004

# ---- whooshes: the cuts between scenes, then the long moves (softer) ----
for k, (a, b) in enumerate(CUTS):
    d = b - a + .4; nn = int(d * SR); xx = np.arange(nn) / SR
    add(mix, band(180, 3000, 31 + k, nn) * np.sin(np.pi * xx / d) ** 3, a - .2, .035)
for k, (a, b) in enumerate(MOVES):
    d = b - a; nn = int(d * SR); xx = np.arange(nn) / SR
    add(mix, band(220, 2600, 51 + k, nn) * np.sin(np.pi * xx / d) ** 3, a, .02)
# the dive into the oil: a muffled plunge
nn = int(1.2 * SR); xx = np.arange(nn) / SR
add(mix, band(60, 500, 61, nn) * np.sin(np.pi * xx / 1.2) ** 2, 9.7, .05)

mix = mix[:int(TOTAL * SR)]
tm = np.arange(len(mix)) / SR
mix *= np.clip(tm / .8, 0, 1) * np.clip((TOTAL - tm) / 1.6, 0, 1)
mix = np.tanh(mix * 2.0); mix *= 0.9 / np.max(np.abs(mix))
pcm = (mix * 32767).astype('<i2')
with wave.open('out/audio.wav', 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(np.repeat(pcm[:, None], 2, axis=1).tobytes())
print('out/audio.wav', TOTAL, 's')
