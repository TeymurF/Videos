"""Sound for the progressing cavity pump film -> out/audio.wav (numpy only). No words, no music.

A quiet room. The cut opens: a soft metallic sweep. Well oil seeps into the intake. The drive starts: a low hum
and whir that rise with the rotor's speed, and the rotor's rub against the rubber, twice per turn (the rotor
rolls from one end of the stator's slot to the other and back once per turn, sealing on each side). Oil reaches
the cavities: thick, slow gurgles. Each cavity that opens at the top of the stator lets its oil out with a soft
gulp, twice per turn. The tubing fills: a steady flow. Camera moves: soft whooshes.
"""
import json, wave
import numpy as np

SR = 44100
meta = json.load(open('out/meta.json'))
TOTAL = meta['total']; TM = meta['timing']; CAM = meta['cam']
N = int(TOTAL * SR) + SR
t = np.arange(N) / SR
R = np.random.RandomState(11)

T_WIPE, D_WIPE, T_ROT, D_ROT, REV = TM['T_WIPE'], TM['D_WIPE'], TM['T_ROT'], TM['D_ROT'], TM['REV']
T_IN, T_ENTER, T_TOP, T_FULL, T_TUB = TM['T_IN'], TM['T_ENTER'], TM['T_TOP'], TM['T_FULL'], TM['T_TUB']
OMEGA = 2 * np.pi * REV


def theta(T):   # the rotor's angle, as in main.js (an S5 ramp up to speed, integrated)
    T = np.asarray(T, float); x = np.clip((T - T_ROT) / D_ROT, 0, 1)
    ramp = OMEGA * D_ROT * x ** 4 * (x * (x - 3) + 2.5)
    run = OMEGA * (D_ROT * .5 + T - T_ROT - D_ROT)
    return np.where(T <= T_ROT, 0.0, np.where(T < T_ROT + D_ROT, ramp, run))


th = theta(t)
speed = np.gradient(th) * SR / OMEGA          # 0 .. 1


def band(lo, hi, seed, n=N):
    r = np.random.RandomState(seed)
    spec = np.fft.rfft(r.standard_normal(n)); f = np.fft.rfftfreq(n, 1 / SR)
    m = 1 / (1 + (lo / np.maximum(f, 1e-6)) ** 4) / (1 + (f / hi) ** 4)
    x = np.fft.irfft(spec * m, n); return x / (np.sqrt(np.mean(x ** 2)) + 1e-12)


def add(buf, sig, at, g=1.0):
    i = int(at * SR)
    if 0 <= i < N:
        n = min(len(sig), N - i); buf[i:i + n] += sig[:n] * g


sm = lambda x: np.clip(x, 0, 1) ** 2 * (3 - 2 * np.clip(x, 0, 1))

# a quiet room
mix = band(25, 140, 1) * .018 + band(1500, 7000, 2) * .0035

# the cut opens: a soft metallic sweep along the pump
n = int((D_WIPE + 1.0) * SR); x = np.arange(n) / SR
sweep = band(900, 8000, 3, n) * np.sin(np.pi * x / x[-1]) ** 2
ring = sum(a * np.sin(2 * np.pi * f * x + p) for f, a, p in [(1210, 1, 0), (1873, .6, 1), (2631, .35, 2)]) * np.exp(-x / .9)
add(mix, sweep * .028 + ring * .004 * np.clip(x / .3, 0, 1), T_WIPE - .3)

# well oil seeping in through the intake's slots
seep = band(300, 2600, 4) * (.6 + .4 * np.abs(band(3, 12, 5)))
mix += seep * .016 * sm((t - T_IN) / .8) * (1 - .6 * sm((t - T_ENTER - 2) / 3))

# the drive: hum and whir rising with the speed
f0 = 24 + 26 * speed
ph = 2 * np.pi * np.cumsum(f0) / SR
hum = (np.sin(ph) + .55 * np.sin(2 * ph + .7) + .3 * np.sin(3 * ph + 1.9) + .12 * np.sin(5 * ph + .3))
mix += hum * .028 * sm(speed * 1.4)
mix += band(160, 1100, 6) * .012 * speed ** 1.5

# the rotor's rub against the rubber, twice per turn; brighter while the pump is dry, duller once oil is in
pulse = ((1 + np.cos(2 * th)) / 2) ** 3
dry = 1 - sm((t - T_ENTER) / 2.5)
mix += band(350, 2600, 7) * pulse * speed * (.018 * dry + .007)
mix += band(80, 420, 8) * pulse * speed * .02 * (1 - dry)

# oil in the cavities: slow, thick gurgles
gur = np.zeros(N); tt = T_ENTER - .2
while tt < TOTAL:
    k = np.interp(tt, t, speed) * sm((tt - T_ENTER + .2) / 1.5)
    if k > .02:
        nn = int((.04 + R.rand() * .07) * SR); xx = np.arange(nn) / SR; fb = 120 + R.rand() * 320
        add(gur, np.sin(2 * np.pi * np.cumsum(fb * (1 + 1.2 * xx / xx[-1])) / SR) * np.exp(-xx / (xx[-1] * .4)), tt, (.3 + .7 * R.rand()) * k)
    tt += R.exponential(1 / 11)
mix += gur * .03

# each cavity opening at the top of the stator: a soft gulp, twice per turn (a seal line crosses the stator's end
# every half turn; the first one with oil behind it is at T_TOP)
ths = float(theta(T_TOP)) + np.pi * np.arange(200); tg = np.interp(ths, th, t, right=np.inf); tg = tg[tg < TOTAL - .3]
for i, tk in enumerate(tg):
    nn = int(.5 * SR); xx = np.arange(nn) / SR
    thump = np.sin(2 * np.pi * (38 + 30 * np.exp(-xx / .04)) * xx) * np.exp(-xx / .14)
    gulp = np.sin(2 * np.pi * np.cumsum(170 + 230 * np.clip(xx / .12, 0, 1)) / SR) * np.exp(-xx / .07) * (xx < .2)
    add(mix, thump * .09 + gulp * .025, tk - .02, .8 + .2 * R.rand())

# the tubing fills, then a steady flow up it
flow = band(140, 1400, 9) * (.75 + .25 * np.abs(band(1, 5, 10)))
mix += flow * (.02 * sm((t - T_FULL) / 2) + .015 * sm((t - T_TUB) / 1.5))

# camera moves: whooshes on the long moves
for i in (3, 8, 10, 12):          # in to the pump, in to the close-up, out to the head, back out to the whole pump
    a, b = CAM[i], CAM[i + 1]
    d = b - a; nn = int(d * SR); xx = np.arange(nn) / SR
    add(mix, band(220, 2600, 31 + int(a), nn) * np.sin(np.pi * xx / d) ** 3, a, .045)

mix = mix[:int(TOTAL * SR)]
tm = np.arange(len(mix)) / SR
mix *= np.clip(tm / .8, 0, 1) * np.clip((TOTAL - tm) / 1.2, 0, 1)
mix = np.tanh(mix * 2.0); mix *= 0.9 / np.max(np.abs(mix))
pcm = (mix * 32767).astype('<i2')
with wave.open('out/audio.wav', 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(np.repeat(pcm[:, None], 2, axis=1).tobytes())
print('out/audio.wav', TOTAL, 's,', len(tg), 'gulps from', round(float(tg[0]), 2) if len(tg) else None)
