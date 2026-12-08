"""Sound for the hydraulic fracturing film -> out/audio.wav (numpy only, no music), and out/captions.srt from the
narration's segments.
1 the shale: deep, still rock.  2 the pad: sixteen frac pumps' diesels, the wind.  3 the blender: the tub churned by its
paddles, sand in the augers, water.  4 the plunger pump: the crank's thump each stroke, the valves landing on their seats
(the discharge valve hard, against line pressure), the slurry surging out.  5 the well: under the ground.  6 inside the
casing: water carrying the tool string down on its cable, the plug set and the tool shearing off it, four shots, the tools
pulled out, the ball pumped down onto the seat.  7 the block: the pumps open up, the rock splits and the cracks run, sand,
the flush, the pumps stop.  8 the rock closing onto the grains, then oil seeping through them.  9 stage after stage, ever
faster, then the mill through the plugs, the coiled tubing out, the well flowing: water first, then oil and gas.
10 the fleet driving off, the empty pad, the flare lit, quiet.
The narration (out/narration.json from narrate.mjs) is mixed on top, with the background ducked under it."""
import json, os, re, wave
import numpy as np
SR = 44100
meta = json.load(open('out/meta.json')); TOTAL = meta['total']; tl = meta['tl']; B = {k: (a, b) for k, a, b in meta['bounds']}
N = int(TOTAL * SR) + SR; t = np.arange(N) / SR; R = np.random.RandomState(5)


def band(lo, hi, seed, n=N):
    """band-limited noise, unit RMS"""
    r = np.random.RandomState(seed); spec = np.fft.rfft(r.standard_normal(n)); f = np.fft.rfftfreq(n, 1 / SR)
    m = 1 / (1 + (lo / np.maximum(f, 1e-6)) ** 4) / (1 + (f / hi) ** 4); x = np.fft.irfft(spec * m, n); return x / (np.sqrt(np.mean(x ** 2)) + 1e-12)


def lowpass(x, hi):
    f = np.fft.rfftfreq(len(x), 1 / SR); return np.fft.irfft(np.fft.rfft(x) / (1 + (f / hi) ** 4), len(x))


def slow(seed, hz):
    """a slow random wander, unit RMS"""
    x = lowpass(np.random.RandomState(seed).standard_normal(N), hz); return x / (np.sqrt(np.mean(x ** 2)) + 1e-12)


def add(buf, sig, at, g=1.0):
    m = min(len(sig), int(.02 * SR)); sig = sig.copy(); sig[len(sig) - m:] *= np.linspace(1, 0, m)   # no click where it is cut off
    i = int(round(at * SR))
    if i < 0: sig = sig[-i:]; i = 0
    if i < N: n = min(len(sig), N - i); buf[i:i + n] += sig[:n] * g


win = lambda a, b, f=.6: np.clip((t - a + f) / f, 0, 1) * np.clip((b + f - t) / f, 0, 1)
ramp = lambda a, d: np.clip((t - a) / d, 0, 1)
fall = lambda a, d: np.clip((a + d - t) / d, 0, 1)
scene = lambda k: np.clip((t - B[k][0] + .4) / .8, 0, 1) * np.clip((B[k][1] + .4 - t) / .8, 0, 1)   # a shot's sound, over its cross-fades
mix = np.zeros(N); fx = np.zeros(N)            # fx: the big hits, ducked less under the voice
env = lambda n, a, d: np.clip(np.arange(n) / SR / a, 0, 1) * np.exp(-np.arange(n) / SR / d)


def thud(buf, at, g=1.0, f=48, d=.5, grit=.25):          # a soft low hit
    n = int(max(1.6, 5 * d) * SR); x = np.arange(n) / SR
    s = np.sin(2 * np.pi * np.cumsum(f + 30 * np.exp(-x / .05)) / SR) * np.exp(-x / d) + grit * band(80, 900, int(at * 131) % 100000, n) * np.exp(-x / .04)
    add(buf, s * np.clip(x / .003, 0, 1), at, .2 * g)


def clank(buf, at, g=1.0, f=180, d=.12, seed=0):         # steel on steel: a short knock with a ring
    n = int(.6 * SR); x = np.arange(n) / SR
    ring = sum(a * np.sin(2 * np.pi * f * m * x + p) for m, a, p in [(1, 1, 0), (2.76, .5, 1), (5.4, .25, 2)]) * np.exp(-x / d)
    s = ring + .8 * band(400, 5000, 9000 + seed, n) * np.exp(-x / .008)
    add(buf, s * np.clip(x / .001, 0, 1), at, .1 * g)


def whoosh(buf, at, d, lo, hi, g=1.0, seed=0, shape=2.0):    # a swell of moving air / water
    n = int(d * SR); x = np.arange(n) / SR; e = np.sin(np.pi * np.clip(x / d, 0, 1)) ** shape
    add(buf, band(lo, hi, 7000 + seed, n) * e, at, g)


def boom(buf, at, g=1.0, f=36, d=.7, seed=0, crack=.6):   # a charge going off in the rock: a crack, a heavy low blow, a rumble
    n = int(3 * SR); x = np.arange(n) / SR
    s = np.sin(2 * np.pi * np.cumsum(f + 55 * np.exp(-x / .06)) / SR) * np.exp(-x / d) * 1.3 \
        + crack * band(300, 4500, 8000 + seed, n) * np.exp(-x / .025) + .6 * band(20, 200, 8100 + seed, n) * np.exp(-x / (1.8 * d))
    add(buf, s * np.clip(x / .002, 0, 1), at, g)


def diesel(f0, seed, depth=.35):
    """a big diesel at speed: the firing pulses (fundamental f0, its harmonics shaped round 2-4 f0) with the rpm drifting a
    little, under the noise of its exhaust and turbo"""
    r = np.random.RandomState(seed); drift = 1 + .006 * slow(seed + 50, .5)
    ph = 2 * np.pi * np.cumsum(f0 * drift) / SR
    s = sum(a * np.sin(k * ph + r.rand() * 6.28) for k, a in [(1, .6), (2, 1), (3, .8), (4, .55), (5, .35), (6, .25), (8, .12)])
    return s / 2.2 * depth


# ---------------------------------------------------------------- 1. the shale, 3 km down
sh = scene('shale')
mix += (band(16, 80, 11) * .07 + band(80, 320, 12) * .012) * sh
for at, g in [(1.7, .5), (3.9, .35), (5.6, .45)]:                                   # the rock settling, far off
    n = int(.9 * SR); x = np.arange(n) / SR; add(mix, band(150, 1400, int(at * 10), n) * np.exp(-x / .05) * np.clip(x / .004, 0, 1) * (.5 + .5 * np.sin(2 * np.pi * 23 * x)), at, .012 * g)

# ---------------------------------------------------------------- 2. the pad: sixteen frac pumps, from above
roar = sum(diesel(f, 100 + i) for i, f in enumerate([29.1, 29.6, 30.2, 30.8, 31.3, 29.9, 30.5, 31.0]))
roar = roar / 8 * 2.2 + band(40, 160, 21) * .35 + band(150, 1100, 22) * (.8 + .2 * slow(26, 3)) * .3 + band(900, 3200, 23) * .05
roar = roar / np.sqrt(np.mean(roar ** 2))
wind = band(200, 2600, 24) * (.6 + .4 * np.clip(slow(27, .25), -1, 1)) + band(60, 300, 25) * .5
mix += roar * .07 * scene('pad') + wind * .018 * scene('pad')

# ---------------------------------------------------------------- 3. the blender in cutaway
bl = scene('blender')
paddles = .55 + .45 * np.sin(2 * np.pi * 4.4 * t) ** 2                               # four paddles at 1.1 rev/s
mix += band(120, 900, 31) * paddles * .045 * bl                                         # the tub churning
mix += band(250, 2500, 32) * .03 * bl                                                   # the water streams falling in
grit = np.zeros(N); tt = B['blender'][0] - .4                                           # the sand in the augers
while tt < B['blender'][1] + .4:
    n = int(.006 * SR); add(grit, band(2500, 9000, int(tt * 4001) % 100000, n) * np.exp(-np.arange(n) / SR / .0015), tt, .4 + .6 * R.rand()); tt += R.exponential(1 / 260)
mix += lowpass(grit, 7000) * .06 * bl + band(60, 220, 33) * .03 * bl + roar * .018 * bl  # the screws' motors, the pumps outside

# ---------------------------------------------------------------- 4. the plunger pump
pm = scene('pump'); P = tl['pump']
ph = 2 * np.pi * P['hz'] * (t - P['start'])
mix += (diesel(31.5, 41, 1.0) * .05 + band(30, 140, 42) * .03) * pm                      # the engine and the transmission
mix += np.sin(2 * np.pi * 46.5 * t) * .012 * pm                                           # the gears meshing (30 teeth on the bull gear)
stroke = np.clip(np.sin(ph - .3), 0, 1) ** 2                                              # the pumping stroke: the slurry surging out
mix += band(150, 1400, 43) * stroke * .035 * pm
for at, kind in P['land']:                                                                 # no two blows quite alike
    v = 1 + .05 * (R.rand() - .5); g = .85 + .3 * R.rand()
    if kind == 'd': clank(mix, at, g, 150 * v, .09, int(at * 10)); thud(mix, at, .35 * g, 60 * v, .12)   # the discharge valve, against line pressure
    else: clank(mix, at, .45 * g, 230 * v, .06, int(at * 10))                                          # the suction valve
for k in range(int((P['end'] - P['start']) * P['hz']) + 1):                               # the crosshead reversing
    add(mix, band(60, 400, 4400 + k, int(.15 * SR)) * env(int(.15 * SR), .01, .04), P['start'] + (k + .5) / P['hz'], .015)

# ---------------------------------------------------------------- 5. the well in cross-section
we = scene('well')
mix += (band(16, 90, 51) * .065 + band(90, 400, 52) * .01) * we + roar * .012 * win(B['well'][0], B['well'][0] + 3.0, 1.0)
mix += band(300, 2200, 53) * (.6 + .4 * np.sin(2 * np.pi * .7 * t)) * .008 * win(B['well'][0] + .3, B['well'][0] + 3.6, .8)   # the fresh water seeping
whoosh(mix, B['well'][0] + 3.3, 3.4, 40, 400, .03, 1)                                   # out to the whole well

# ---------------------------------------------------------------- 6. inside the casing
C = tl['casing']; ca = scene('casing'); c0 = B['casing'][0]
mix += band(16, 90, 61) * .06 * ca
pumpdown = np.clip((t - c0 + .4) / .6, 0, 1) * np.clip((c0 + 4.4 - t) / 1.4, 0, 1) + win(C['seat'] - .6, C['seat'] + .3, .2) * .7
mix += (band(120, 1300, 62) * .045 + band(40, 160, 63) * .03) * pumpdown              # water pumped down the casing
cable = np.clip((t - c0 + .4) / .6, 0, 1) * np.clip((c0 + 4.4 - t) / 1.4, 0, 1) + win(c0 + 6.3, c0 + 7.15, .15) * .6 + win(C['release'] + 4.6, C['release'] + 6.2, .3) * .7
for i, s in enumerate(C['shots'][:-1]): cable = cable + win(s + .3, s + .75, .1) * .5
mix += band(1500, 5000, 64) * (.7 + .3 * np.sin(2 * np.pi * 13 * t)) * .008 * np.clip(cable, 0, 1)   # the cable running
mix += band(200, 1200, 65) * .012 * np.clip((t - c0) / .5, 0, 1) * np.clip((c0 + 4.4 - t) / 1.4, 0, 1)      # the string sliding on the low side
n = int(1.4 * SR); x = np.arange(n) / SR                                                 # the plug set: the setting tool's charge burns,
add(mix, band(60, 700, 66, n) * np.clip(x / .05, 0, 1) * np.exp(-x / .5), C['set'], .05)   # the slips and the rubber squeezed out
thud(mix, C['set'], .7, 44, .35)
for k in range(5): clank(mix, C['set'] + .9 + k * .09, .25, 320 + 40 * k, .03, 600 + k)    # the slips biting into the casing
clank(fx, C['release'], 1.1, 260, .1, 700); thud(fx, C['release'], .5, 70, .15)          # the shear stud parting
for i, s in enumerate(C['shots']): boom(fx, s, .5, 34 + 3 * i, .55, 810 + i)             # the charges
whoosh(mix, C['seat'] - .9, 1.0, 150, 1200, .035, 2)                                     # the ball pumped down
clank(fx, C['seat'], .9, 210, .14, 720); thud(fx, C['seat'], .6, 55, .25)                # onto the seat

# ---------------------------------------------------------------- 6b. the plug, close: still, the pressure coming up behind the ball
pl = scene('plug')
mix += band(16, 90, 67) * .06 * pl + band(40, 220, 68) * .03 * pl * np.clip((t - B['plug'][0] - .8) / 2.4, 0, 1)

# ---------------------------------------------------------------- 7. the block: the stage pumped
K = tl['block']; bk = scene('block')
q = np.zeros(N)                                                                           # the pump rate, as in the picture
for a, v in [(0, .2), (.6, .5), (1.2, .8), (1.8, 1)]:
    s = np.clip((t - K['pumps'] - a) / .35, 0, 1); s = s * s * (3 - 2 * s); q = q + (v - q) * s
q *= np.clip(1 - (t - K['stop']) / .6, 0, 1) * (t > K['pumps'])
mix += band(16, 90, 71) * .055 * bk
mix += (roar * .035 + band(30, 120, 72) * .05) * q * bk                                   # the pumps, heard through the ground
mix += band(200, 1800, 73) * .03 * q * bk                                                 # the flow through the perforations
boom(fx, K['crack'], .55, 30, .9, 900, .9)                                                # the rock splits
cr = np.zeros(N); tt = K['crack'] + .08                                                   # the cracks running
while tt < K['crack'] + 5.5:
    d = (tt - K['crack']) / 5.5; n = int(.02 * SR)
    add(cr, band(400, 5000, int(tt * 7919) % 100000, n) * np.exp(-np.arange(n) / SR / .004), tt, (.3 + .7 * R.rand()) * (1 - d) ** 1.5); tt += R.exponential(1 / (40 * (1 - d) + 4))
mix += cr * .05 * bk
sand = np.clip((t - K['sand']) / .5, 0, 1) * np.clip((K['flush'] - t) / .5, 0, 1)
gr = np.zeros(N); tt = K['sand']
while tt < K['flush'] + .2:
    n = int(.004 * SR); add(gr, band(3000, 9000, int(tt * 6007) % 100000, n) * np.exp(-np.arange(n) / SR / .001), tt, .3 + .7 * R.rand()); tt += R.exponential(1 / 500)
mix += (lowpass(gr, 6500) * .07 + band(500, 3000, 74) * .02) * sand * bk                # the slurry's grit
whoosh(mix, K['stop'] - .1, 1.6, 40, 300, .05, 3, 1.0)                                    # the pumps winding down

# ---------------------------------------------------------------- 8. the propped fracture
Pp = tl['prop']; pr = scene('prop')
mix += band(16, 80, 81) * .05 * pr
close = win(Pp['close'], Pp['seat'], .3)
mix += band(40, 300, 82) * close * .05 * pr                                              # the walls coming down
cn = np.zeros(N); tt = Pp['close']
while tt < Pp['seat'] + .3:
    d = (tt - Pp['close']) / (Pp['seat'] - Pp['close']); n = int(.03 * SR)
    add(cn, band(300, 3500, int(tt * 3331) % 100000, n) * np.exp(-np.arange(n) / SR / .006), tt, .2 + .8 * R.rand()); tt += R.exponential(1 / (6 + 40 * d))
mix += cn * .045 * pr                                                                     # the grains pressed together
thud(mix, Pp['seat'], .6, 40, .5, .4)
oil = np.clip((t - Pp['oil']) / 1.2, 0, 1) * pr
bub = np.zeros(N); tt = Pp['oil']
while tt < B['prop'][1] + .4:
    n = int(.08 * SR); x = np.arange(n) / SR; f0 = 160 + R.rand() * 260
    add(bub, np.sin(2 * np.pi * np.cumsum(f0 * (1 + .8 * x / x[-1])) / SR) * np.exp(-x / .025) * np.clip(x / .004, 0, 1), tt, .4 + .6 * R.rand()); tt += R.exponential(1 / 7)
mix += (bub * .03 + band(80, 600, 83) * .02) * oil                                        # the oil seeping through, slow and thick

# ---------------------------------------------------------------- 9. stage after stage; the drill-out; the flow back
S = tl['stages']; st = scene('stages')
mix += band(16, 90, 91) * .055 * st
pumping = win(S['frac'][0] - .1, S['frac'][-1] + .35, .3)
mix += (roar * .02 + band(30, 120, 92) * .035) * pumping * st
for i, (pa, fa) in enumerate(zip(S['perf'], S['frac'])):
    gap = (S['perf'][i + 1] - pa) if i + 1 < len(S['perf']) else .045
    g = min(1.0, (gap / .6) ** .6)                                                        # the closer they come, the softer each
    boom(mix, pa, .22 * g, 46, .25, 1000 + i, .4)
    whoosh(mix, fa, .45, 100, 900, .05 * g ** .5, 1100 + i)
mix += band(300, 2500, 93) * .012 * win(S['perf'][6], S['frac'][-1], .4)                  # the blur of stages
mill = win(S['mill'][0], S['mill'][1], .15)
mm = 2 * np.pi * np.cumsum(260 + 25 * np.sin(2 * np.pi * 3 * t)) / SR
mix += (np.sin(mm) * .3 + np.sin(2 * mm) * .15) * .02 * mill                             # the motor
mix += band(800, 5000, 94) * (.55 + .45 * np.clip(np.sin(2 * np.pi * 24 * t), 0, 1)) * .03 * mill   # the mill through the plugs
ct = win(S['out'], S['out'] + 1.4, .3)
mix += band(600, 3000, 95) * .012 * ct * np.clip(1 - (t - S['out']) / 1.6, 0, 1)        # the coiled tubing coming out
flow = np.clip((t - S['flow']) / 1.2, 0, 1) * np.clip((B['stages'][1] + .5 - t) / 1.0, 0, 1)
mix += (band(150, 1800, 96) * .04 + band(40, 160, 97) * .03) * flow                       # the water flowing back
gas = np.clip((t - S['oil']) / 1.0, 0, 1) * np.clip((B['stages'][1] + .5 - t) / 1.0, 0, 1)
gb = np.zeros(N); tt = S['oil']
while tt < B['stages'][1] + .5:
    n = int(.05 * SR); x = np.arange(n) / SR; f0 = 220 + R.rand() * 500
    add(gb, np.sin(2 * np.pi * np.cumsum(f0 * (1 + 1.5 * x / x[-1])) / SR) * np.exp(-x / .015) * np.clip(x / .003, 0, 1), tt, .5 + .5 * R.rand()); tt += R.exponential(1 / 22)
mix += (gb * .035 + band(100, 900, 98) * .015) * gas                                      # then oil, and gas coming out of it

# ---------------------------------------------------------------- 10. the fleet leaves; the well produces
A = tl['after']; af = scene('after'); a0 = B['after'][0]
left = {k: at for k, at in A['leave']}
share = {'van': .04, 'crane': .06, 'sand': .1, 'pumpsR': .3, 'pumpsL': .3, 'blender': .12, 'iron': .04, 'missile': .04, 'wells': 0}
fleet = np.ones(N)
for k, at in left.items(): fleet -= share.get(k, 0) * np.clip((t - at) / .3, 0, 1)
mix += (roar * .03 * fleet + wind * .03) * af                                            # the engines at idle as they rig down
for k in ('van', 'crane', 'sand', 'pumpsR', 'pumpsL', 'blender'):                       # each truck pulling away
    at = left[k]; n = int(1.1 * SR); x = np.arange(n) / SR
    fr = 2 * np.pi * np.cumsum(32 * (1.25 - .35 * x / x[-1])) / SR
    rev = sum(a * np.sin(m * fr) for m, a in [(1, .5), (2, .9), (3, .6), (4, .35)]) / 2 + .5 * band(120, 1000, 1200 + len(k), n)
    add(mix, rev * np.clip(x / .12, 0, 1) * np.exp(-x / .35), at - .05, .035 * (1.6 if k.startswith('pumps') else 1))
for at in (A['battery'], A['lines']): whoosh(mix, at - .05, .45, 300, 2500, .012, int(at))   # built, in a blink
n = int(1.5 * SR); x = np.arange(n) / SR                                                    # the flare lit
add(mix, band(60, 900, 1300, n) * np.clip(x / .03, 0, 1) * np.exp(-x / .35), A['flare'], .09)
thud(mix, A['flare'], .5, 50, .3, .3)
flare = np.clip((t - A['flare'] - .1) / .6, 0, 1)
mix += band(50, 700, 1301) * (.8 + .2 * np.clip(slow(28, 4), -1, 1)) * .05 * flare * af

# ---------------------------------------------------------------- the narration, with the background ducked under it
def wrap(s, w=44):
    if len(s) <= w: return s
    words = s.split(' '); best = None
    for i in range(1, len(words)):
        a, b = ' '.join(words[:i]), ' '.join(words[i:])
        if best is None or max(len(a), len(b)) < max(len(best[0]), len(best[1])): best = (a, b)
    return best[0] + '\n' + best[1]


def split_cue(a, sr, at, a_, d_, s_):
    """a clause too long for two caption lines is cut in two at the pause the voice makes after a dash or comma (the
    one nearest the middle), found in the line's own audio"""
    if max(len(x) for x in wrap(s_).split('\n')) <= 44: return [(at + a_, at + a_ + d_, s_)]
    h = int(.02 * sr); e = np.sqrt(np.convolve(a * a, np.ones(h) / h, 'same')); best = None
    for m in re.finditer(r'[—,:;] ', s_):
        est = a_ + d_ * m.end() / len(s_); lo, hi = max(int((est - .9) * sr), 0), min(int((est + .9) * sr), len(a))
        q = np.diff(np.concatenate([[0], (e[lo:hi] < .005).astype(np.int8), [0]])); st, en = np.where(q == 1)[0], np.where(q == -1)[0]
        if not len(st): continue
        j = np.argmax(en - st)
        if (en[j] - st[j]) / sr < .15: continue
        if best is None or abs(m.end() - len(s_) / 2) < abs(best[0] - len(s_) / 2): best = (m.end(), (lo + st[j]) / sr, (lo + en[j]) / sr)
    if best is None: return [(at + a_, at + a_ + d_, s_)]
    i, p0, p1 = best
    return [(at + a_, at + p0, s_[:i].rstrip()), (at + p1 - .1, at + a_ + d_, s_[i:])]


voice = np.zeros(N); speech = np.zeros(N); cues = []
if os.path.exists('out/narration.json'):
    for ln in json.load(open('out/narration.json')):
        with wave.open(ln['file']) as w:
            sr = w.getframerate(); a = np.frombuffer(w.readframes(w.getnframes()), '<i2').astype(np.float64) / 32767
        n = int(round(len(a) * SR / sr)); spec = np.fft.rfft(a); o = np.zeros(n // 2 + 1, complex); k = min(len(spec), len(o)); o[:k] = spec[:k]
        clip = np.fft.irfft(o, n) * (n / len(a)); add(voice, clip, ln['at'])
        s0, s1 = ln['at'], ln['at'] + len(clip) / SR
        speech = np.maximum(speech, np.clip((t - s0 + .3) / .3, 0, 1) * np.clip((s1 + .45 - t) / .45, 0, 1))
        cues += [c for a_, d_, s_ in ln['segs'] for c in split_cue(a, sr, ln['at'], a_, d_, s_)]
L = int(TOTAL * SR); tm = np.arange(L) / SR; envl = np.clip(tm / .8, 0, 1) * np.clip((TOTAL - tm) / 1.2, 0, 1)
bg = np.tanh(mix[:L] * envl * 2.2); hit = np.tanh(fx[:L] * envl * 2.2)
k = .5 / np.max(np.abs(bg + hit)); bg *= k; hit *= k
voice = voice[:L]; speech = speech[:L]
if np.any(voice): voice *= .21 / np.sqrt(np.mean(voice[np.abs(voice) > .01] ** 2))
out = bg * (1 - .55 * speech) + hit * (1 - .2 * speech) + np.tanh(voice * 1.2) / 1.2
out *= .92 / np.max(np.abs(out))
if os.environ.get('STATS'):
    rms = lambda x, a, b: 20 * np.log10(np.sqrt(np.mean(x[int(a * SR):int(b * SR)] ** 2)) + 1e-9)
    g = .92 / np.max(np.abs(bg * (1 - .55 * speech) + hit * (1 - .2 * speech) + np.tanh(voice * 1.2) / 1.2))
    b2 = (bg * (1 - .55 * speech) + hit * (1 - .2 * speech)) * g
    print('voice RMS dB', round(rms(np.tanh(voice * 1.2) / 1.2 * g, 0, TOTAL), 1))
    for k_, (a, b) in B.items(): print(f'{k_:8s} background {rms(b2, a, b):6.1f} dB   all {rms(out, a, b):6.1f} dB   peak {20 * np.log10(np.max(np.abs(out[int(a * SR):int(b * SR)])) + 1e-9):6.1f}')
pcm = (out * 32767).astype('<i2')
with wave.open('out/audio.wav', 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(np.repeat(pcm[:, None], 2, axis=1).tobytes())


# captions: the narration's sentences and clauses as spoken, two lines at most
def srt_t(s):
    ms = int(round(s * 1000)); return '%02d:%02d:%02d,%03d' % (ms // 3600000, ms // 60000 % 60, ms // 1000 % 60, ms % 1000)


with open('out/captions.srt', 'w') as f:
    for i, (a, b, s) in enumerate(cues):
        f.write('%d\n%s --> %s\n%s\n\n' % (i + 1, srt_t(a), srt_t(min(b + .25, cues[i + 1][0] - .05) if i + 1 < len(cues) else b + .4), wrap(s)))
print('out/audio.wav', TOTAL, '| out/captions.srt', len(cues), 'cues')
