"""Sound for the progressing cavity pump film -> out/audio.wav (numpy only). No voice, no music.

It follows the picture (out/meta.json gives the timings):
  the drive      the motor starts and runs up to speed: hum, gearbox whine and belt hiss rising with the speed;
  down the well  whoosh into the ground; the motor fades with depth; the rods' low rumble once per turn; deep
                 ground ambience; oil trickling in through the perforations;
  the pump apart a quiet bench; the rotor slides in and screws into the stator's rubber: a rub at every half
                 turn; the intake joins with a clunk;
  inside         the rotor rolls in the rubber (a dull rub twice per turn), thick gurgles, a gulp each time a
                 cavity opens at the top of the stator (twice per turn, on the picture's own seal lines);
  the tubing     the oil rises: a flow whose ring climbs in pitch as the empty pipe above it shortens;
  the surface    the motor again, close, and a steady flow into the flowline.
Whooshes on the cuts between scenes and on the long camera moves.
"""
import json, wave
import numpy as np

SR = 44100
meta = json.load(open('out/meta.json'))
TOTAL = meta['total']; TM = meta['timing']; CUTS = meta['cuts']; MOVES = meta['moves']
N = int(TOTAL * SR) + SR
t = np.arange(N) / SR
R = np.random.RandomState(11)

T_ROT, D_ROT, REV = TM['T_ROT'], TM['D_ROT'], TM['REV']
T_SC0, T_SC1, T_IJ1, PITCH, SCREW, TH_GULP = TM['T_SC0'], TM['T_SC1'], TM['T_IJ1'], TM['PITCH'], TM['SCREW'], TM['TH_GULP']
OMEGA = 2 * np.pi * REV


def theta(T):   # the rotor's (and the rods') angle, as in main.js: an S5 ramp up to speed, integrated
    T = np.asarray(T, float); x = np.clip((T - T_ROT) / D_ROT, 0, 1)
    ramp = OMEGA * D_ROT * x ** 4 * (x * (x - 3) + 2.5)
    run = OMEGA * (D_ROT * .5 + T - T_ROT - D_ROT)
    return np.where(T <= T_ROT, 0.0, np.where(T < T_ROT + D_ROT, ramp, run))


th = theta(t)
speed = np.gradient(th) * SR / OMEGA          # 0 .. 1
sm = lambda x: np.clip(x, 0, 1) ** 2 * (3 - 2 * np.clip(x, 0, 1))
S5 = lambda x: np.clip(x, 0, 1) ** 3 * (np.clip(x, 0, 1) * (np.clip(x, 0, 1) * 6 - 15) + 10)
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


def blip(f0, f1, d, tau):   # a short gliding tone: a gurgle, a gulp, a drop
    nn = int(d * SR); xx = np.arange(nn) / SR
    return np.sin(2 * np.pi * np.cumsum(f0 + (f1 - f0) * np.clip(xx / d, 0, 1)) / SR) * np.exp(-xx / tau)


mix = band(25, 140, 1) * .016 + band(1500, 7000, 2) * .003          # a quiet room

# ---- the drive: how close it is in each part of the film ----
near = env((0, 1), (6.6, 1), (8.6, .35), (12, .12), (18, .08), (20, 0), (30, 0), (31, .1), (45, .1), (47, .15),
           (52, .3), (54.5, 1), (58.6, .8), (60, .8))
f0 = 24 + 26 * speed
ph = 2 * np.pi * np.cumsum(f0) / SR
hum = np.sin(ph) + .55 * np.sin(2 * ph + .7) + .3 * np.sin(3 * ph + 1.9) + .12 * np.sin(5 * ph + .3)
mains = np.sin(2 * np.pi * 100 * t) + .3 * np.sin(2 * np.pi * 200 * t + 1)     # the motor's electric hum
gear = np.sin(2 * np.pi * np.cumsum(205 * speed) / SR) + .4 * np.sin(2 * np.pi * np.cumsum(410 * speed) / SR + 2)
mix += near * (hum * .03 * sm(speed * 1.4) + mains * .006 * sm((t - T_ROT) / .3) + gear * .006 * speed ** 2
               + band(1800, 6000, 3) * .006 * speed ** 1.5 + band(160, 1100, 6) * .012 * speed ** 1.5)
# the start: a contactor's clack, then the motor winds up
add(mix, band(1500, 7000, 4, int(.06 * SR)) * np.exp(-np.arange(int(.06 * SR)) / SR / .012), T_ROT - .05, .12)
add(mix, blip(60, 40, .25, .06), T_ROT - .05, .1)

# ---- down the well ----
deep = env((0, 0), (7, 0), (9, 1), (18, 1), (19.5, 0), (46, 0), (47.5, 1), (52, .8), (54, 0), (60, 0))
mix += deep * band(18, 90, 7) * .03                                              # the ground, deep and close
rods = ((1 + np.cos(th)) / 2) ** 2                                               # the rods' string, once per turn
mix += deep * band(40, 240, 8) * (.35 + .65 * rods) * .016 * speed
# oil trickling in through the perforations (on screen roughly 13.4 .. 18.5)
trk = env((0, 0), (13.2, 0), (14.2, 1), (17.6, 1), (19, 0), (60, 0))
mix += trk * band(500, 3200, 9) * (.5 + .5 * np.abs(band(4, 16, 10))) * .009
drops = np.zeros(N); tt = 13.2
while tt < 18.8:
    add(drops, blip(700 + 900 * R.rand(), 1300 + 900 * R.rand(), .05, .012), tt, np.interp(tt, t, trk) * (.5 + .5 * R.rand()))
    tt += R.exponential(1 / 9)
mix += drops * .02
# the pump seen through its window (about 15.6 .. 18): its rub, faint
win = env((0, 0), (15.2, 0), (16.6, 1), (18, 1), (19.5, 0), (60, 0))
pulse = ((1 + np.cos(2 * th)) / 2) ** 3
mix += win * band(80, 420, 11) * pulse * .012

# ---- the pump apart: the rotor slides in and screws into the stator ----
xs = np.clip((t - T_SC0) / (T_SC1 - T_SC0), 0, 1)
psi = 2 * np.pi * SCREW * S5(xs) / PITCH                                          # how far the rotor has turned
ps = np.gradient(psi) * SR / (2 * np.pi)                                          # turns per second
inside = sm((t - T_SC0 - .55) / .4)                                               # once its head end is in the rubber
rub = ((1 + np.cos(2 * psi)) / 2) ** 4
mix += band(300, 2400, 12) * rub * np.clip(ps / 2, 0, 1) * inside * .03          # rubber against steel, every half turn
mix += band(90, 500, 13) * np.clip(ps / 2, 0, 1) * .014                          # the rotor's weight sliding
sel = (t > T_SC0) & (t < T_SC1 + .5)
for k in range(1, int(SCREW / PITCH * 2) + 1):                                    # a soft tick each half turn
    tk = np.interp(k * np.pi, psi[sel], t[sel])
    if tk > T_SC0 + .6: add(mix, blip(1800, 1500, .04, .008), tk, .006)
add(mix, blip(58, 36, .6, .12), T_SC1 - .02, .06)                                 # home: the rotor seats
# the intake joins: a clunk and a short ring
nn = int(.9 * SR); xx = np.arange(nn) / SR
clunk = np.sin(2 * np.pi * (70 + 60 * np.exp(-xx / .02)) * xx) * np.exp(-xx / .08)
ring = sum(a * np.sin(2 * np.pi * f * xx + p) for f, a, p in [(1340, 1, 0), (2210, .5, 1), (3170, .3, 2)]) * np.exp(-xx / .25)
add(mix, clunk * .12 + ring * .012 + band(2000, 8000, 14, nn) * np.exp(-xx / .01) * .05, T_IJ1 - .01)

# ---- inside the pump ----
pump = env((0, 0), (29.6, 0), (30.8, 1), (44.6, 1), (46.4, 0), (60, 0))
mix += pump * band(80, 420, 15) * pulse * speed * .026                            # the rotor rolling in the rubber
mix += pump * band(140, 1400, 16) * (.75 + .25 * np.abs(band(1, 5, 17))) * .014  # oil moving through
gur = np.zeros(N); tt = 30.0
while tt < 46.5:
    add(gur, blip(120 + R.rand() * 300, 260 + R.rand() * 500, .04 + R.rand() * .07, .03), tt, (.3 + .7 * R.rand()) * np.interp(tt, t, pump))
    tt += R.exponential(1 / 10)
mix += gur * .028
# a cavity opening at the top of the stator: a soft thump and gulp, on the picture's seal lines (twice per turn)
ks = np.arange(int(theta(30.0) // np.pi), int(theta(46.5) // np.pi) + 2)
tg = np.interp(TH_GULP + np.pi * ks, th, t, left=-1, right=-1)
tg = tg[(tg > 30.4) & (tg < 46.2)]
nn = int(.5 * SR); xx = np.arange(nn) / SR
thump = np.sin(2 * np.pi * (38 + 30 * np.exp(-xx / .04)) * xx) * np.exp(-xx / .14)
gulp = blip(170, 400, .2, .07)
for tk in tg:
    g = float(np.interp(tk, t, pump)) * (.8 + .2 * R.rand())
    add(mix, thump * .08, tk - .02, g); add(mix, gulp * .022, tk, g)

# ---- the tubing: the oil rises, the empty pipe above it shortens, its ring climbs ----
rise = env((0, 0), (46.6, 0), (47.6, 1), (53, 1), (54.2, .35), (58.4, .35), (60, 0))
lev = np.where(t < 47.5, 1100 - 12 * np.clip(t - 4, 0, 14), 1100 - 168 - (1100 - 168 - 354) * S5((t - 48) / 5.2))
air = np.maximum(lev - 354, 40)                                                   # picture px of empty pipe
fr = np.clip(160 * (600 / air) ** .55, 140, 700)
carrier = np.sin(2 * np.pi * np.cumsum(fr) / SR)
mix += rise * (band(1, 40, 18) * carrier * .016 + band(160, 1600, 19) * .016)
gur = np.zeros(N); tt = 47.0
while tt < 59.0:
    add(gur, blip(150 + R.rand() * 300, 300 + R.rand() * 500, .05 + R.rand() * .06, .035), tt, (.3 + .7 * R.rand()) * np.interp(tt, t, rise))
    tt += R.exponential(1 / 7)
mix += gur * .02
# the flowline: a steady flow
fl = env((0, 0), (53.2, 0), (54.2, 1), (58.4, 1), (60, .6))
mix += fl * band(120, 1200, 20) * (.8 + .2 * np.abs(band(1, 4, 21))) * .02

# ---- whooshes: the cuts between scenes, then the long moves (softer) ----
for k, (a, b) in enumerate(CUTS):
    d = b - a + .4; nn = int(d * SR); xx = np.arange(nn) / SR
    add(mix, band(180, 3000, 31 + k, nn) * np.sin(np.pi * xx / d) ** 3, a - .2, .05)
for k, (a, b) in enumerate(MOVES):
    d = b - a; nn = int(d * SR); xx = np.arange(nn) / SR
    add(mix, band(220, 2600, 41 + k, nn) * np.sin(np.pi * xx / d) ** 3, a, .025)

mix = mix[:int(TOTAL * SR)]
tm = np.arange(len(mix)) / SR
mix *= np.clip(tm / .8, 0, 1) * np.clip((TOTAL - tm) / 1.2, 0, 1)
mix = np.tanh(mix * 2.0); mix *= 0.9 / np.max(np.abs(mix))
pcm = (mix * 32767).astype('<i2')
with wave.open('out/audio.wav', 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(np.repeat(pcm[:, None], 2, axis=1).tobytes())
print('out/audio.wav', TOTAL, 's,', len(tg), 'gulps from', round(float(tg[0]), 2) if len(tg) else None)
