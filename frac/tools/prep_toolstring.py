"""The wireline tool string, the frac plug and the ball for the casing scene (scene 6), rendered from their geometry.

Side views of bodies of revolution (orthographic, axis horizontal), lit like the casing painting: from the front, a
little above and to the left, with the inside of the casing reflected in the steel. Diameters are to the casing's
scale (its bore is 225.7 px: 47.2 px to the inch, 5-1/2 in casing with a 4.78 in bore): cable 0.42 in, cable head
2-3/8, collar locator 2-5/8, guns 3-1/8, setting tool 2-7/8 with a 3-9/16 in setting sleeve, plug 3.9 in as run and
4.78 in set, ball 3 in. Lengths are shortened about tenfold, so that the whole string fits in about one screen.

Sprites (2x, RGBA, the axis at mid-height): ts_head (cable head, collar locator, top sub), ts_gun and ts_gun_fired,
ts_sub (switch sub), ts_set (firing head, setting tool, setting sleeve), ts_plug (a sheet of NP states from as run to
set, nose at the right edge), ts_ball, ts_cable (one tile of the cable, its armour wires repeating every CP px);
with soft shadows (_sh). geo.ts: lengths, radii, the charges' positions and directions."""
import numpy as np
from PIL import Image
from common import K, write_geo, blur

SS = 3                                                    # supersamples per output px, each way
L1 = np.array([-.30, -.62, .72]); L1 /= np.linalg.norm(L1)   # key light: front, above, a little left
L2 = np.array([.40, .45, .80]); L2 /= np.linalg.norm(L2)     # fill: light off the far wall, below right
HV = L1 + np.array([0, 0, 1.]); HV /= np.linalg.norm(HV)
MAT = {   # albedo, metalness, specular, shininess
    'steel':  ((.66, .68, .70), .85, .85, 55),
    'gun':    ((.40, .41, .43), .75, .60, 35),
    'dark':   ((.17, .17, .18), .50, .45, 30),
    'comp':   ((.085, .080, .075), .05, .30, 22),
    'rubber': ((.070, .070, .074), .00, .26, 9),
    'slip':   ((.30, .30, .31), .55, .45, 28),
    'button': ((.84, .78, .64), .70, .95, 70),
    'cable':  ((.50, .51, .52), .80, .65, 40),
    'ball':   ((.70, .71, .72), .95, .90, 80),
    'psteel': ((.55, .54, .52), .80, .70, 40),
    'slipm':  ((.45, .45, .44), .78, .75, 46),
}


def vnoise(u, v, seed=0):
    """smooth value noise (0..1) on the integer lattice"""
    iu = np.floor(u).astype(np.int64); iv = np.floor(v).astype(np.int64); fu = u - iu; fv = v - iv

    def h(a, b):
        x = (a * 374761393 + b * 668265263 + seed * 2246822519) & 0xffffffff
        x = ((x ^ (x >> 13)) * 1274126177) & 0xffffffff
        return ((x ^ (x >> 16)) & 0xffff) / 65535.0
    su = fu * fu * (3 - 2 * fu); sv = fv * fv * (3 - 2 * fv)
    return (h(iu, iv) * (1 - su) + h(iu + 1, iv) * su) * (1 - sv) + (h(iu, iv + 1) * (1 - su) + h(iu + 1, iv + 1) * su) * sv


def surface_tex(X, th, R, seed=0):
    """a worn, machined finish: blotches, a fine grain and turning marks (circumferential, so straight across in a side
    view); a factor round 1"""
    V = th * R
    return (1 + .11 * (vnoise(X / 14, V / 14, seed) - .5) + .08 * (vnoise(X / 3.5, V / 3.5, seed + 1) - .5)
            + .07 * (vnoise(X * 1.7, 0 * V, seed + 2) - .5))


def sstep(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t)


def env(R):
    """what the steel reflects: toward the viewer the open side (neutral), behind it the far wall of the casing (blue
    grey, lit in the middle), straight up or down the dark top and bottom of the bore"""
    front = np.array([.52, .53, .55]); far = np.array([.34, .44, .49]); dark = np.array([.10, .13, .15])
    k = sstep(.25, -.55, R[..., 2])[..., None]
    c = front * (1 - k) + far * k
    return c * (1 - .65 * sstep(.55, .97, np.abs(R[..., 1]))[..., None]) + dark * .65 * sstep(.55, .97, np.abs(R[..., 1]))[..., None]


def shade(n, mats, ao, cav):
    """colour of each sample from its normal, material name (array of keys) and occlusion"""
    out = np.zeros(n.shape, np.float32)
    nl1 = np.clip(n @ L1, 0, 1); nl2 = np.clip(n @ L2, 0, 1)
    diff = .80 * nl1 + .22 * nl2 + .10
    R = 2 * n[..., 2:3] * n - np.array([0, 0, 1.])
    e = env(R)
    nv = np.clip(n[..., 2], 0, 1); fres = .04 + .96 * (1 - nv) ** 5
    sp = np.clip(n @ HV, 0, 1)
    for key in np.unique(mats):
        if key == '': continue
        m = mats == key
        alb, metal, ks, shin = MAT[key]; alb = np.array(alb)
        d = diff[m][:, None]
        col = alb * d * (1 - metal) + metal * alb * (e[m] * .85 + d * .30) + (1 - metal) * fres[m][:, None] * e[m] * .55
        col = col + (ks * sp[m] ** shin)[:, None]
        out[m] = col
    return out * ao[..., None] * (1 - cav[..., None])


def render(length, rmax, prof, bump=None, pad=4, reach=12, x0=0.0, cut=None, ss=SS, tex=1.0, seed=0):
    """side view of a body of revolution along x (x0..x0+length, picture px): prof(x) -> (r, material per x, extra
    occlusion per x); bump(x, theta, r) -> (height px, cavity 0..1, material override or ''); cut(x, theta, r) -> where
    the body is open (a window: transparent). Returns RGBA float (2x) with the axis at mid-height."""
    n = ss * K                                                # samples per picture px
    W_ = int(np.ceil(length * K)); H_ = int(np.ceil(2 * (rmax + pad) * K))
    xs = x0 + (np.arange(W_ * ss) + .5) / n
    r, mat, occ = prof(xs)
    r = np.asarray(r, np.float64); mat = np.asarray(mat); occ = np.asarray(occ, np.float64)
    dr = np.gradient(r, xs)
    # occlusion from a larger diameter close by (inside corners, grooves)
    w = int(reach * n); rp = np.pad(r, w, mode='edge')
    rnb = np.max(np.stack([rp[w + k:w + k + len(r)] * (1 - abs(k) / (w + 1)) + r * (abs(k) / (w + 1)) for k in range(-w, w + 1, max(1, w // 8))]), 0)
    aox = 1 - .45 * np.clip((rnb - r) / 4, 0, 1) - occ
    img = np.zeros((H_, W_, 4), np.float32)
    rows_per = max(1, 2_000_000 // (W_ * ss) // ss) * ss
    for y0 in range(0, H_ * ss, rows_per):
        ys = (np.arange(y0, min(H_ * ss, y0 + rows_per)) + .5) / n - (rmax + pad)
        Y = ys[:, None]; R_ = r[None, :]
        inside = np.abs(Y) < R_
        q = np.clip(Y / np.maximum(R_, 1e-6), -1, 1)
        th = np.arccos(-q)                                         # 0 at the top, pi/2 facing the viewer
        X = np.broadcast_to(xs[None, :], th.shape); RR = np.broadcast_to(R_, th.shape)
        if cut is not None: inside = inside & ~cut(X, th, RR)
        nx = -np.broadcast_to(dr[None, :], th.shape); ny = q; nz = np.sqrt(np.clip(1 - q * q, 0, 1))
        cav = np.zeros(th.shape); mats = np.broadcast_to(mat[None, :], th.shape).copy()
        if bump is not None:
            e = .05
            h0, cav, mo = bump(X, th, RR)
            hx = (bump(X + e, th, RR)[0] - h0) / e
            ht = (bump(X, th + e, RR)[0] - h0) / e / np.maximum(R_, 1)
            nx = nx - hx; ny = ny - ht * np.sin(th); nz = nz - ht * np.cos(th)
            if mo is not None: mats = np.where(mo != '', mo, mats)
        nn = np.stack([nx, ny, nz], -1); nn /= np.linalg.norm(nn, axis=-1, keepdims=True)
        ao = np.broadcast_to(aox[None, :], th.shape) * (.82 + .18 * np.sqrt(np.clip(1 - q * q, 0, 1)))
        col = shade(nn, np.where(inside, mats, ''), ao, cav)
        if tex: col = col * (1 + tex * (surface_tex(X, th, RR, seed) - 1))[..., None]
        a = inside.astype(np.float32)
        blk = np.concatenate([col * a[..., None], a[..., None]], -1)
        hh = blk.shape[0] // ss
        blk = blk[:hh * ss].reshape(hh, ss, W_, ss, 4).mean((1, 3))
        img[y0 // ss:y0 // ss + hh] = blk
    rgb = np.where(img[..., 3:] > 0, img[..., :3] / np.maximum(img[..., 3:], 1e-6), 0)
    return np.concatenate([rgb, img[..., 3:]], -1)


def to_png(img, path):
    rgb = np.clip(img[..., :3], 0, 1) ** (1 / 1.25) * 255
    a = np.clip(img[..., 3], 0, 1) * 255
    Image.fromarray(np.dstack([rgb, a]).astype(np.uint8), 'RGBA').save(path)


def shadow(img, path, s=18):
    """the sprite's soft shadow: its alpha, blurred, as black (2x)"""
    a = np.pad(img[..., 3], int(2.2 * s * K))
    a = blur(a, s * K)
    Image.fromarray(np.dstack([np.zeros(a.shape + (3,)), np.clip(a, 0, 1) * 255]).astype(np.uint8), 'RGBA').save(path)
    return int(2.2 * s * K) / K


def knots(pts, xs, fil=.7):
    """piecewise-linear profile through (x, r) points, its corners rounded a little"""
    r = np.interp(xs, [p[0] for p in pts], [p[1] for p in pts])
    k = int(fil * SS * K * 2) | 1
    g = np.exp(-np.linspace(-2, 2, k) ** 2); g /= g.sum()
    return np.convolve(np.pad(r, k // 2, mode='edge'), g, mode='valid')


def segs(xs, table):
    m = np.full(xs.shape, table[0][2], dtype=object)
    for a, b, key in table: m[(xs >= a) & (xs < b)] = key
    return m.astype('<U8')


def grooves(xs, at, depth=1.2, w=1.6):
    g = np.zeros_like(xs)
    for c in at: g -= depth * np.exp(-((xs - c) / w) ** 4)
    return g


# ================= the parts =================
R_CAS = 225.7 / 2
CABLE_R = 10.0

# ---- cable head (rope socket, fishing neck), collar locator, top sub: one piece ----
HEAD_L = 350.0


def prof_head(xs):
    r = knots([(0, CABLE_R + .5), (6, 13), (34, 26), (40, 30), (44, 32), (80, 32), (84, 36), (90, 52), (94, 56), (146, 56),
               (150, 54), (154, 56), (156, 62), (316, 62), (320, 58), (324, 62), (332, 66), (338, 71), (350, 71)], xs)
    r = r + grooves(xs, [112, 128, 176, 296, 344])
    m = segs(xs, [(0, 40, 'dark'), (40, 156, 'steel'), (156, 200, 'steel'), (200, 272, 'gun'), (272, 330, 'steel'), (330, 351, 'steel')])
    occ = .05 * ((xs > 200) & (xs < 272))
    return r, m, occ


# ---- a perforating gun: a hollow carrier with its charges behind scallops, eight shots at 60 degrees ----
GUN_L, GUN_R = 300.0, 73.0
SHOTS = [(45 + 30 * i, (60 * i) % 360) for i in range(8)]   # (x along the gun, direction: 0 up, 90 toward the viewer)
SC_R, HOLE_R = 12.5, 7.5


def prof_gun(xs):
    r = knots([(0, 69), (3, 72), (297, 72), (300, 69)], xs) + 1.0 * ((xs > 3) & (xs < 297))
    r = r + grooves(xs, [11, 289], 1.4)
    return r, segs(xs, [(0, 301, 'gun')]), np.zeros_like(xs)


def gun_bump(fired):
    def b(X, th, R):
        h = np.zeros(X.shape); cav = np.zeros(X.shape); mo = np.full(X.shape, '', dtype='<U8')
        for x0, a in SHOTS:
            dth = (th - np.radians(a) + np.pi) % (2 * np.pi) - np.pi
            rho = np.sqrt((X - x0) ** 2 + (R * dth) ** 2)
            dish = np.clip(1 - (rho / SC_R) ** 2, 0, 1)
            h -= 1.8 * dish ** .6 * (rho < SC_R)
            if fired:
                h += .9 * np.exp(-((rho - HOLE_R - 1.2) / 1.0) ** 2)          # the burr round the exit hole
                c = sstep(HOLE_R + .4, HOLE_R - .6, rho)
                cav = np.maximum(cav, .93 * c); mo = np.where(c > .5, 'dark', mo)
        return h, cav, mo
    return b


# ---- switch sub between guns ----
SUB_L = 40.0


def prof_sub(xs):
    r = knots([(0, 69), (4, 72), (36, 72), (40, 69)], xs) + grooves(xs, [12, 28], 1.3)
    return r, segs(xs, [(0, 41, 'steel')]), np.zeros_like(xs)


# ---- firing head and setting tool; its setting sleeve covers the plug's ball cage and pushes the plug's top ring ----
SET_L = 386.0                                # the tool, to the end of its lower rod (inside the sleeve as run)
SLV_R, SLV_L, SLV_X = 90.0, 190.0, 316.0     # the sleeve: radius, length, and its left end along the tool as run


def prof_set(xs):
    r = knots([(0, 69), (4, 72), (30, 72), (34, 68), (38, 68), (SET_L, 68)], xs)
    r = r + grooves(xs, [16, 60, 66, 180, 280], 1.3)
    # the lower rod (under the sleeve as run, bared as the sleeve strokes) is polished: no extra occlusion there
    return r, segs(xs, [(0, SET_L + 1, 'steel')]), .06 * ((xs > 36) & (xs < SLV_X - 2))


def prof_sleeve(xs):
    r = knots([(0, 84), (5, SLV_R), (SLV_L - 3, SLV_R), (SLV_L, 87)], xs) + grooves(xs, [16, SLV_L - 22], 1.0)
    return r, segs(xs, [(0, SLV_L + 1, 'steel')]), np.zeros_like(xs)


# ---- the frac plug, as painted in the close-up (plug.webp), at 0.54 of the painting's size ----
# From its top: a ball cage (a separate sprite, with the ball inside), a steel ring, a black collar with slots, a dark
# ring, a ring with windows, a ring, the slips (eight segments, long and short in turn, the long ones with carbide
# buttons), the cone's ring, a thin ring, the rubber element, two backup rings and a slotted shoe. Positions along it
# are those of the set plug, from the cage's top. Setting: the shoe is held by the setting tool's rod while the sleeve
# pushes the top ring; the element is squeezed first (29.5 px shorter, swelling to the casing), then the slips ride
# 10 px up the cone and bite. Everything above the element moves down (right) 39.5 px: the sleeve's stroke.
PS = R_CAS / 209.0
RING_R = 108.5                               # the gauge rings: 4.6 in, clear of the 4.78 in bore
SQ_EL, RIDE = 29.5, 10.0
CAGE_L, PLUG_L = 159.3, 691.2
PARTS = [('ringE', 159.3, 175.5, 81.0, 'psteel'), ('collar', 175.5, 233.3, 85.9, 'dark'), ('ringG', 233.3, 259.2, RING_R, 'dark'),
         ('ringH', 259.2, 281.9, RING_R, 'psteel'), ('ringI', 281.9, 300.8, RING_R, 'psteel'), ('slips', 300.8, 425.0, 0, 'slipm'),
         ('ringK', 425.0, 448.2, RING_R, 'psteel'), ('ringL', 448.2, 460.0, 106.0, 'psteel'), ('el', 460.0, 580.5, 0, 'rubber'),
         ('ringN', 580.5, 599.4, RING_R, 'psteel'), ('ringN2', 599.4, 613.0, 104.0, 'psteel'), ('shoe', 613.0, PLUG_L, 0, 'psteel')]
PX0 = 159.3 - SQ_EL - RIDE - 2.0             # the state sprites start here (the top ring as run, less a margin)
NP, NPC = 40, 5                              # setting stages; the sheet has NPC columns
SLIP_B = (54.0, 80.0, 108.0, 127.0)          # the slip segments' edges (deg from the top; long, short, long, short, long)
BUTTONS = [(18.0, 35.6, 14.4, 5), (100.0, 47.5, 15.3, 4), (158.0, 39.0, 16.3, 4)]   # (theta, first, step, count) on the slips


def plug_geom(p):
    """the parts' (left, right) at setting stage p, the slips' and element's radii, the stroke"""
    e = sstep(0, .6, p); sl = sstep(.45, .95, p)
    d_el = -SQ_EL * (1 - e); d_up = d_el - RIDE * (1 - sl)
    g = {}
    for name, a, b, r, m in PARTS:
        if name in ('ringN', 'ringN2', 'shoe'): g[name] = (a, b)
        elif name == 'el': g[name] = (a + d_el, b)
        elif name in ('ringK', 'ringL'): g[name] = (a + d_el, b + d_el)
        else: g[name] = (a + d_up, b + d_up)
    g['cage'] = (d_up, CAGE_L + d_up)
    r_el = 88 + (R_CAS - 88) * sstep(0, .75, e)
    r_sl = 92 + (R_CAS - 92) * sl
    return g, r_sl, r_el, e, sl, d_up + SQ_EL + RIDE


def _slot(X, th, R, uc, hl, thc, hw):
    """inside-ness (0..1) of a rounded slot centred at uc along the plug and at thc (deg) round it"""
    dth = (th - np.radians(thc) + np.pi) % (2 * np.pi) - np.pi
    du = np.maximum(np.abs(X - uc) - (hl - hw), 0)
    d = np.sqrt(du * du + (R * dth) ** 2)
    return sstep(hw + .6, hw - .6, d)


def plug_prof(p):
    g, r_sl, r_el, e, sl, stroke = plug_geom(p)

    def prof(xs):
        r = np.zeros_like(xs); m = np.full(xs.shape, '', dtype='<U8')
        for name, a0, b0, rr, mat in PARTS:
            a, b = g[name]; sel = (xs >= a) & (xs < b)
            if name == 'slips':
                # chamfered at the top; the long segments' noses slope down onto the cone
                rv = np.interp(xs, [a, a + 11, b - 16, b], [r_sl - 9, r_sl, r_sl, r_sl - 10])
            elif name == 'el':
                u = np.clip((xs - a) / (b - a), 0, 1)
                rv = 84 + (r_el - 84) * (1 - np.abs(2 * u - 1) ** 12)
            elif name == 'shoe':
                rv = np.interp(xs, [a, a + 5, a + 7, b - 6, b], [70, 70, 62, 62, 55])
            else:
                rv = np.interp(xs, [a, a + 1.5, b - 1.5, b], [rr - 1.5, rr, rr, rr - 1.5])
            r = np.where(sel, rv, r); m = np.where(sel, mat, m)
        # the cone's ramp, bare between the slips and the cone's ring until the slips have ridden up it
        a, b = g['slips'][1], g['ringK'][0]
        sel = (xs >= a) & (xs < b); r = np.where(sel, np.interp(xs, [a - RIDE, b], [94, 104]), r); m = np.where(sel, 'psteel', m)
        # the element is two pieces
        a, b = g['el']; r = r + grooves(xs, [a + .47 * (b - a)], .9, 1.2)
        return r, m, np.zeros_like(xs)

    def bump(X, th, R):
        h = np.zeros(X.shape); cav = np.zeros(X.shape); mo = np.full(X.shape, '', dtype='<U8')
        deg = np.degrees(th)

        def hole(k, depth, c, mat='dark'):
            nonlocal h, cav, mo
            h = h - depth * k; cav = np.maximum(cav, c * k); mo = np.where(k > .5, mat, mo)
        # the collar's slots (nine round it)
        a, b = g['collar']; s_ = (X >= a) & (X < b)
        k = sum(_slot(X, th, R, a + 25.1, 18.1, 24 + 40 * j, 6.7) for j in range(9)) * s_
        hole(k, 3.0, .88)
        # the windows in the ring below it (six)
        a, b = g['ringH']; s_ = (X >= a) & (X < b)
        k = sum(_slot(X, th, R, a + 8.8, 7.4, 60 * j, 7.0) for j in range(6)) * s_
        hole(k, 3.0, .85)
        # the shoe's slots (seven)
        a, b = g['shoe']; s_ = (X >= a + 7) & (X < b)
        k = sum(_slot(X, th, R, a + 21.5, 13.5, 45 + 360 / 7 * j, 5.4) for j in range(7)) * s_
        hole(k, 3.0, .88)
        # the slips
        a, b = g['slips']; s_ = (X >= a) & (X < b); u = X - a
        short = ((deg > SLIP_B[0]) & (deg < SLIP_B[1])) | ((deg > SLIP_B[2]) & (deg < SLIP_B[3]))
        # the short segments end in a chamfer; beyond it the cone's face shows, lower down and in shadow
        rec = sstep(70, 80, u)
        h = h + np.where(short, -10 * rec, 0.0) * s_
        cav = np.maximum(cav, np.where(short & s_, .32 * rec, 0))
        # wickers (teeth) across the segments: the long ones' middles, the short ones' fronts
        tri = 1 - np.abs(2 * ((u - 2.3) / 4.6 % 1) - 1)
        band = np.where(short, sstep(26, 30, u) * sstep(68, 64, u), sstep(52, 56, u) * sstep(104, 100, u))
        h = h + 1.9 * tri * band * s_
        cav = np.maximum(cav, .62 * sstep(.45, .05, tri) * band * s_)
        # the gaps between segments open as the slips expand
        gw = 1.0 + 5.0 * sl
        dmin = np.min(np.stack([R * np.abs(np.radians(deg - bb)) for bb in SLIP_B]), 0)
        h = h - 3.2 * sstep(gw + 5.5, gw, dmin) * s_                      # the segments' edges, bevelled
        gk = sstep(gw + .5, gw - .5, dmin) * s_
        hole(gk, 6.0, .55)
        # carbide buttons on the long segments
        for thc, u0, du, cnt in BUTTONS:
            for j in range(cnt):
                dth = np.radians(deg - thc); d = np.sqrt((u - (u0 + j * du)) ** 2 + (R * dth) ** 2)
                bt = s_ & (d < 5.7)
                h = np.where(bt, h + 3.4 * np.sqrt(np.clip(1 - (d / 5.7) ** 2, 0, 1)), h); mo = np.where(bt, 'button', mo)
        return h, cav, mo
    return prof, bump


# ---- the ball cage on the plug's top, and the ball (steel, 2.06 in) ----
BALL_R = 90 * PS
BALL_SEAT, BALL_LOOSE = (103.1, 0.0), (89.0, 5.5)      # the ball's centre in the cage (x along it, y below the axis)
WIN = (46.0, 153.0, 52.0, 128.0)                       # the cage's front window: x range, theta range (deg)


def prof_cage(xs):
    r = knots([(0, 58), (4, 64.3), (38, 64.3), (40.5, 66), (44, 72), (48, 76.1), (94, 76.1), (99, 70), (102.6, 66), (155, 66),
               (CAGE_L, 64)], xs, fil=.5)
    return r, segs(xs, [(0, CAGE_L + 1, 'psteel')]), np.zeros_like(xs)


def cage_cut(X, th, R):
    deg = np.degrees(th); x0, x1, t0, t1 = WIN
    # a rounded window: its corners rounded with a 9 px radius
    du = np.maximum(np.maximum(x0 + 9 - X, X - (x1 - 9)), 0)
    dv = np.maximum(np.maximum(np.radians(t0) + 9 / R - th, th - (np.radians(t1) - 9 / R)), 0) * R
    return np.sqrt(du * du + dv * dv) < 9


def cage_bump(X, th, R):
    # the window's frame: the cage wall's thickness shows as a bevel round the opening
    deg = np.degrees(th); x0, x1, t0, t1 = WIN
    du = np.maximum(np.maximum(x0 + 9 - X, X - (x1 - 9)), 0)
    dv = np.maximum(np.maximum(np.radians(t0) + 9 / R - th, th - (np.radians(t1) - 9 / R)), 0) * R
    d = np.sqrt(du * du + dv * dv) - 9                  # outside the window: > 0
    h = -5 * sstep(7, 0, d)
    return h, np.zeros(X.shape), np.full(X.shape, '', dtype='<U8')


def render_cage_in():
    """what shows through the window behind the ball: the cage's dark inside (its back half, lit from the front)"""
    n = SS * K; rmax = 76.1; pad = 4
    W_ = int(np.ceil(CAGE_L * K)); H_ = int(np.ceil(2 * (rmax + pad) * K))
    xs = (np.arange(W_ * SS) + .5) / n; ys = (np.arange(H_ * SS) + .5) / n - (rmax + pad)
    r = prof_cage(xs)[0]
    Y, X = np.meshgrid(ys, xs, indexing='ij'); R_ = np.broadcast_to(r[None, :], X.shape)
    inside = np.abs(Y) < R_ - 5
    q = np.clip(Y / np.maximum(R_, 1e-6), -1, 1); th = np.arccos(-q)
    win = cage_cut(X, th, R_) & inside
    v = .07 + .10 * sstep(-1, 1, q) + .05 * sstep(46, 120, X)
    col = np.stack([v * .92, v * .98, v * 1.04], -1)
    a = win.astype(np.float32)
    blk = np.concatenate([col * a[..., None], a[..., None]], -1).reshape(H_, SS, W_, SS, 4).mean((1, 3))
    rgb = np.where(blk[..., 3:] > 0, blk[..., :3] / np.maximum(blk[..., 3:], 1e-6), 0)
    return np.concatenate([rgb, blk[..., 3:]], -1)


# ---- the cable: outer armour wires laid at about 18 degrees; the pattern repeats every CP px along it ----
CP = 10.0
N_WIRES = 18


def prof_cable(xs):
    return np.full_like(xs, CABLE_R), segs(xs, [(0, 1e9, 'cable')]), np.zeros_like(xs)


def cable_bump(X, th, R):
    ph = N_WIRES * (th / (2 * np.pi) + X / (CP * N_WIRES))
    f = ph % 1
    return 1.1 * np.sqrt(np.clip(1 - (2 * f - 1) ** 2, 0, 1)) - .55, np.zeros(X.shape), None


def render_ball():
    n = SS * K; S_ = int(np.ceil((2 * BALL_R + 8) * K))
    c = (np.arange(S_ * SS) + .5) / n - (BALL_R + 4)
    Y, X = np.meshgrid(c, c, indexing='ij')
    d2 = (X * X + Y * Y) / BALL_R ** 2; inside = d2 < 1
    nz = np.sqrt(np.clip(1 - d2, 0, 1)); nn = np.stack([X / BALL_R, Y / BALL_R, nz], -1)
    R = 2 * nn[..., 2:3] * nn - np.array([0, 0, 1.])
    # the room it reflects, sharply: a bright window up and to the left, a lighter ceiling, a dark band round the
    # horizon, a mid-grey floor, the blue-grey casing behind; chrome, so brighter still at grazing angles
    az = np.arctan2(R[..., 0], R[..., 2]); el = np.arcsin(np.clip(-R[..., 1], -1, 1))
    sky = .58 + .22 * np.clip(el, 0, 1.2)
    col = np.where(el > .02, sky, np.where(el > -.20, .17, .40 - .12 * np.clip(-el, 0, 1.2)))
    win = sstep(.03, -.03, np.maximum(np.abs(az + .32) - .26, np.abs(el - .52) - .15))
    col = col + .62 * win
    lamp = sstep(.07, .03, np.hypot(az - .55, el - .30))
    col = col + .55 * lamp
    col = col[..., None] * np.array([1.0, 1.0, 1.0])
    back = sstep(-.45, -.75, R[..., 2])[..., None]
    col = col * (1 - back) + back * np.array([.22, .27, .29])
    fres = .62 + .38 * (1 - nz) ** 5
    col = col * fres[..., None]
    a = inside.astype(np.float32)
    blk = np.concatenate([col * a[..., None], a[..., None]], -1).reshape(S_, SS, S_, SS, 4).mean((1, 3))
    rgb = np.where(blk[..., 3:] > 0, blk[..., :3] / np.maximum(blk[..., 3:], 1e-6), 0)
    return np.concatenate([rgb, blk[..., 3:]], -1)


if __name__ == '__main__':
    import time
    t0 = time.time(); A = 'src/assets/'
    geo = {'cableR': CABLE_R, 'cp': CP, 'rCas': R_CAS}
    head = render(HEAD_L, 71, prof_head); to_png(head, A + 'ts_head.png'); geo['head'] = {'l': HEAD_L, 'r': 71, 'sh': shadow(head, A + 'ts_head_sh.png')}
    for fired in (False, True):
        gun = render(GUN_L, GUN_R + 1, prof_gun, gun_bump(fired))
        to_png(gun, A + ('ts_gun_fired.png' if fired else 'ts_gun.png'))
    geo['gun'] = {'l': GUN_L, 'r': GUN_R + 1, 'shots': SHOTS, 'hole': HOLE_R, 'sh': shadow(gun, A + 'ts_gun_sh.png')}
    sub = render(SUB_L, 73, prof_sub); to_png(sub, A + 'ts_sub.png'); geo['sub'] = {'l': SUB_L, 'r': 73, 'sh': shadow(sub, A + 'ts_sub_sh.png')}
    st = render(SET_L, 72, prof_set); to_png(st, A + 'ts_set.png'); geo['set'] = {'l': SET_L, 'r': 72, 'sh': shadow(st, A + 'ts_set_sh.png')}
    sl = render(SLV_L, SLV_R, prof_sleeve); to_png(sl, A + 'ts_sleeve.png')
    geo['sleeve'] = {'l': SLV_L, 'r': SLV_R, 'x': SLV_X, 'sh': shadow(sl, A + 'ts_sleeve_sh.png')}
    cg = render(CAGE_L, 77, prof_cage, cage_bump, cut=cage_cut); to_png(cg, A + 'ts_cage.png')
    to_png(render_cage_in(), A + 'ts_cage_in.png')
    geo['cage'] = {'l': CAGE_L, 'r': 80.1, 'seat': BALL_SEAT, 'loose': BALL_LOOSE, 'sh': shadow(cg, A + 'ts_cage_sh.png')}
    ball = render_ball(); to_png(ball, A + 'ts_ball.png'); geo['ball'] = {'r': BALL_R, 'h': BALL_R + 4}
    cab = render(8 * CP, CABLE_R + 1, prof_cable, cable_bump, pad=2); to_png(cab, A + 'ts_cable.png')
    geo['cable'] = {'l': 8 * CP, 'r': CABLE_R + 1}
    print('string parts %.0f s' % (time.time() - t0), flush=True)
    frames = []
    for i in range(NP):
        p = i / (NP - 1); prof, bump = plug_prof(p)
        frames.append(render(PLUG_L - PX0, R_CAS + 1, prof, bump, x0=PX0, ss=2))
        print('  state %d %.0f s' % (i, time.time() - t0), flush=True)
    fh, fw = frames[0].shape[:2]; rows = (NP + NPC - 1) // NPC
    sheet = np.zeros((rows * fh, NPC * fw, 4), np.float32)
    for i, f in enumerate(frames): sheet[(i // NPC) * fh:(i // NPC + 1) * fh, (i % NPC) * fw:(i % NPC + 1) * fw] = f
    to_png(sheet, A + 'ts_plug.png')
    g = [plug_geom(i / (NP - 1)) for i in range(NP)]
    geo['plug'] = {'l': PLUG_L, 'x0': PX0, 'r': R_CAS + 1, 'n': NP, 'cols': NPC, 'fw': fw / K, 'fh': fh / K,
                   'stroke': [round(float(gg[5]), 3) for gg in g],                    # the sleeve's travel
                   'cage': [round(float(gg[0]['cage'][0]), 3) for gg in g],           # the cage's top, along the plug
                   'rmax': [round(float(max(gg[1], gg[2], RING_R)), 3) for gg in g],
                   'top': [round(float(gg[0]['ringE'][0]), 3) for gg in g],
                   'sh': shadow(frames[0], A + 'ts_plug_sh.png'), 'shSet': shadow(frames[-1], A + 'ts_plug_set_sh.png')}
    write_geo('ts', geo)
    print('tool string ok, %.0f s' % (time.time() - t0), flush=True)
