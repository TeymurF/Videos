"""The frac tree on the wellhead (scene 5), rendered as a sprite by a small ray tracer, so that it is lit like the
painting around it: sun from the upper left, sky and ground light, cast shadows, a little ambient occlusion, metal
reflecting the sky and the ground.

Units are picture px; the origin is the wellhead's centre on the ground (x right, y up, z toward the camera). The
camera is orthographic and looks 6 deg down. Parts, bottom to top: casing head (with an annulus outlet and valve),
spool, lower master valve (manual), upper master valve (hydraulic), flow cross with a wing valve each side, swab
valve, frac head with four inlets (two capped, two carrying the frac iron to the zipper manifold beside the tree).
The diameters match the casing below, which the painting draws about six times too wide, so the tree is drawn on
the same enlarged scale."""
import numpy as np

SS = 6                                     # samples per picture px (box-filtered down to 2 per px)
XA, XB, YA, YB = -38, 52, -4, 94           # sprite extent (units)
EL = np.radians(6)
DIR = np.array([0, -np.sin(EL), -np.cos(EL)])          # into the scene
UP = np.array([0, np.cos(EL), -np.sin(EL)])
LUX = np.array([-.55, .66, .52]); LUX /= np.linalg.norm(LUX)
SUN = np.array([1.0, .96, .88]) * 1.05
SKY_Z, SKY_H = np.array([.33, .52, .80]), np.array([.80, .86, .92])
GND_H, GND_D = np.array([.66, .55, .42]), np.array([.30, .25, .19])

# materials: albedo, specular strength, exponent, metallic reflection, fresnel base
MAT = {
    'red':   (np.array([.44, .085, .065]), .34, 30, .0, .045),
    'grey':  (np.array([.205, .21, .218]), .3, 28, .06, .045),
    'steel': (np.array([.22, .23, .24]), .7, 70, .5, .5),
    'dark':  (np.array([.075, .078, .085]), .35, 28, .05, .045),
    'black': (np.array([.035, .035, .038]), .3, 24, .0, .04),
    'nut':   (np.array([.16, .16, .17]), .5, 40, .25, .3),
    'frame': (np.array([.13, .135, .14]), .25, 20, .1, .05),
}
MIDS = {k: i for i, k in enumerate(MAT)}


class Cyl:
    """capped cylinder from point a along unit axis d, length h, radius r"""
    def __init__(s, a, d, h, r, m, shadow=True, ao=True):
        s.a = np.array(a, float); s.d = np.array(d, float) / np.linalg.norm(d); s.h = h; s.r = r; s.m = MIDS[m]
        s.shadow, s.ao = shadow, ao
        e = s.a + s.d * h
        # bounding box in 3D
        pad = np.array([r, r, r]) * np.sqrt(np.clip(1 - s.d ** 2, 0, 1)) + 1e-6
        s.lo = np.minimum(s.a, e) - pad; s.hi = np.maximum(s.a, e) + pad

    def hit(s, O, D):
        dP = O - s.a
        dd = D @ s.d; pd = dP @ s.d
        dperp = D - dd[:, None] * s.d; pperp = dP - pd[:, None] * s.d
        A = (dperp * dperp).sum(1); B = 2 * (dperp * pperp).sum(1); C = (pperp * pperp).sum(1) - s.r * s.r
        disc = B * B - 4 * A * C
        t = np.full(len(O), np.inf); n = np.zeros_like(O)
        ok = (disc >= 0) & (A > 1e-12)
        sq = np.sqrt(np.where(ok, disc, 0))
        for tc in ((-B - sq) / (2 * np.where(A > 1e-12, A, 1)), (-B + sq) / (2 * np.where(A > 1e-12, A, 1))):
            ax = pd + tc * dd
            g = ok & (tc > 1e-4) & (ax >= 0) & (ax <= s.h) & (tc < t)
            P = O + tc[:, None] * D
            nn = P - s.a - (ax[:, None] * s.d)
            t = np.where(g, tc, t); n = np.where(g[:, None], nn / s.r, n)
        for sa, sgn in ((0.0, -1), (s.h, 1)):
            tc = (sa - pd) / np.where(np.abs(dd) > 1e-12, dd, 1e-12)
            P = O + tc[:, None] * D
            rr = P - s.a - sa * s.d
            g = (np.abs(dd) > 1e-12) & (tc > 1e-4) & ((rr * rr).sum(1) <= s.r * s.r) & (tc < t)
            t = np.where(g, tc, t); n = np.where(g[:, None], s.d * sgn, n)
        return t, n


class Sph:
    def __init__(s, c, r, m, shadow=True, ao=True):
        s.c = np.array(c, float); s.r = r; s.m = MIDS[m]; s.shadow, s.ao = shadow, ao
        s.lo = s.c - r; s.hi = s.c + r

    def hit(s, O, D):
        dP = O - s.c; B = (dP * D).sum(1); C = (dP * dP).sum(1) - s.r * s.r; disc = B * B - C
        t = np.full(len(O), np.inf); ok = disc >= 0; sq = np.sqrt(np.where(ok, disc, 0))
        for tc in (-B - sq, -B + sq):
            g = ok & (tc > 1e-4) & (tc < t); t = np.where(g, tc, t)
        P = O + np.where(np.isfinite(t), t, 0)[:, None] * D
        return t, (P - s.c) / s.r


class Box:
    def __init__(s, lo, hi, m, shadow=True, ao=True):
        s.lo = np.array(lo, float); s.hi = np.array(hi, float); s.m = MIDS[m]; s.shadow, s.ao = shadow, ao

    def hit(s, O, D):
        inv = 1 / np.where(np.abs(D) > 1e-12, D, 1e-12)
        t0 = (s.lo - O) * inv; t1 = (s.hi - O) * inv
        tn = np.minimum(t0, t1); tf = np.maximum(t0, t1)
        tnear = tn.max(1); tfar = tf.min(1)
        ok = (tnear <= tfar) & (tfar > 1e-4)
        t = np.where(ok, np.where(tnear > 1e-4, tnear, tfar), np.inf)
        ax = tn.argmax(1)
        n = np.zeros_like(O); n[np.arange(len(O)), ax] = -np.sign(D[np.arange(len(O)), ax])
        return t, n


class Torus:
    """ring of radius R (tube r) round centre c, in the plane normal to unit axis k; found by sphere tracing"""
    def __init__(s, c, k, R, r, m, shadow=False, ao=False):
        s.c = np.array(c, float); s.k = np.array(k, float) / np.linalg.norm(k); s.R = R; s.r = r; s.m = MIDS[m]
        s.shadow, s.ao = shadow, ao
        s.lo = s.c - R - r; s.hi = s.c + R + r

    def sdf(s, P):
        q = P - s.c; z = q @ s.k; rad = np.sqrt(np.maximum((q * q).sum(1) - z * z, 0))
        return np.sqrt((rad - s.R) ** 2 + z * z) - s.r

    def hit(s, O, D):
        # start at the bounding sphere
        oc = O - s.c; B = (oc * D).sum(1); C = (oc * oc).sum(1) - (s.R + s.r + .1) ** 2; disc = B * B - C
        t = np.where(disc > 0, -B - np.sqrt(np.maximum(disc, 0)), np.inf)
        tend = np.where(disc > 0, -B + np.sqrt(np.maximum(disc, 0)), -np.inf)
        alive = np.isfinite(t); t = np.where(alive, np.maximum(t, 0), t); res = np.full(len(O), np.inf)
        for _ in range(90):
            idx = np.flatnonzero(alive)
            if not len(idx): break
            P = O[idx] + t[idx, None] * D[idx]
            d = s.sdf(P)
            done = d < 1e-3
            res[idx[done]] = t[idx[done]]
            t[idx] += np.maximum(d, 1e-3)
            alive[idx[done]] = False
            alive &= t < tend
        P = O + np.where(np.isfinite(res), res, 0)[:, None] * D
        e = 1e-3; n = np.zeros_like(O)
        for i in range(3):
            dv = np.zeros(3); dv[i] = e
            n[:, i] = s.sdf(P + dv) - s.sdf(P - dv)
        n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
        return res, n


def vcyl(y0, y1, r, m, x=0.0, z=0.0, **k):
    return Cyl((x, y0, z), (0, 1, 0), y1 - y0, r, m, **k)


def hcylx(x0, x1, y, r, m, z=0.0, **k):
    return Cyl((x0, y, z), (1, 0, 0), x1 - x0, r, m, **k)


def bolts(y0, y1, R, n, rn=1.05, hn=1.0):
    """studs with nuts on both faces of a flange joint (radius R of the bolt circle)"""
    out = []
    for i in range(n):
        a = (i + .5) / n * 2 * np.pi
        x, z = R * np.cos(a), R * np.sin(a)
        if z < -R * .35: continue                       # the back ones are hidden
        out += [vcyl(y1, y1 + hn, rn, 'nut', x, z, shadow=False, ao=False), vcyl(y0 - hn, y0, rn, 'nut', x, z, shadow=False, ao=False),
                vcyl(y1 + hn, y1 + hn + .5, .55, 'steel', x, z, shadow=False, ao=False), vcyl(y0 - hn - .5, y0 - hn, .55, 'steel', x, z, shadow=False, ao=False)]
    return out


def flange(y0, y1, r, nb=12):
    return [vcyl(y0, y1, r, 'grey')] + bolts(y0, y1, r - 1.7, nb)


def handwheel(c, k, R, m='black'):
    """a handwheel: rim, hub and four spokes, its axis along k"""
    k = np.array(k, float) / np.linalg.norm(k)
    u = np.cross(k, [0, 1, 0]) if abs(k[1]) < .9 else np.cross(k, [1, 0, 0]); u /= np.linalg.norm(u); v = np.cross(k, u)
    parts = [Torus(c, k, R, .5, m), Cyl(np.array(c) - k * .5, k, 1.0, .9, 'steel', shadow=False, ao=False)]
    for a in (0, np.pi / 2, np.pi, 1.5 * np.pi):
        dvec = u * np.cos(a) + v * np.sin(a)
        parts.append(Cyl(np.array(c) + dvec * .6, dvec, R - .9, .28, m, shadow=False, ao=False))
    return parts


def gate_valve(y0, y1, hw, side_dir, ym=None):
    """manual gate valve: body plus bonnet, stem and handwheel along side_dir (horizontal unit vector)"""
    ym = (y0 + y1) / 2 if ym is None else ym
    sd = np.array([side_dir[0], 0, side_dir[1]], float); sd /= np.linalg.norm(sd)
    parts = [vcyl(y0, y1, hw, 'red')]
    parts.append(Cyl(np.array([0, ym, 0]) + sd * (hw - .5), sd, 5.1, 2.9, 'red'))
    parts.append(Cyl(np.array([0, ym, 0]) + sd * (hw + 4.6), sd, 4.4, .55, 'steel', ao=False))
    parts += handwheel(np.array([0, ym, 0]) + sd * (hw + 9.4), sd, 5.0)
    return parts


def path_tube(pts, r, m, step=1.2):
    """a tube along a Catmull-Rom curve through pts: short cylinders with spheres at the joints"""
    P = np.array(pts, float)
    Pe = np.vstack([P[0] * 2 - P[1], P, P[-1] * 2 - P[-2]])
    out_pts = []
    for i in range(1, len(Pe) - 2):
        p0, p1, p2, p3 = Pe[i - 1], Pe[i], Pe[i + 1], Pe[i + 2]
        L = np.linalg.norm(p2 - p1); n = max(2, int(L / step))
        for j in range(n):
            u = j / n
            out_pts.append(.5 * ((2 * p1) + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (-p0 + 3 * p1 - 3 * p2 + p3) * u ** 3))
    out_pts.append(P[-1])
    Q = np.array(out_pts)
    parts = []
    for a, b in zip(Q[:-1], Q[1:]):
        d = b - a; L = np.linalg.norm(d)
        if L < 1e-6: continue
        parts.append(Cyl(a, d, L, r, m))
    for q in Q[1:-1]:
        parts.append(Sph(q, r, m, shadow=False, ao=False))
    return parts, Q


def build():
    S = []
    # casing head (on the casing top), annulus outlet and valve on the left
    S += flange(0, 2.2, 21.5, 16)
    S.append(vcyl(2.2, 8.2, 18, 'grey'))
    S += flange(8.2, 10.0, 20.5, 16)
    S.append(hcylx(-30.5, -17.5, 4.9, 1.35, 'steel'))
    S.append(vcyl(1.8, 8.0, 2.7, 'red', x=-25.2))
    S += handwheel((-25.2, 10.2, 0), (0, 1, 0), 2.6)
    S.append(vcyl(8.0, 10.2, .4, 'steel', x=-25.2, ao=False))
    S.append(Cyl((-31.4, 4.9, 0), (1, 0, 0), 1.0, 2.1, 'steel'))
    # spool
    S.append(vcyl(10.0, 16.0, 13.5, 'grey'))
    S += flange(16.0, 17.8, 15.5, 12)
    # lower master valve (manual; its handwheel to the front left)
    S += gate_valve(17.8, 28.2, 9.0, (-.62, .78))
    S += flange(28.2, 30.0, 13.0, 12)
    # upper master valve (hydraulic actuator on the right)
    S.append(vcyl(30.0, 40.4, 9.0, 'red'))
    S.append(hcylx(8.5, 21.5, 35.2, 3.7, 'dark'))
    S.append(Sph((21.5, 35.2, 0), 3.7, 'dark'))
    S.append(vcyl(38.6, 41.0, .6, 'steel', x=14.0, z=1.5, ao=False)); S.append(vcyl(38.6, 41.0, .6, 'steel', x=18.0, z=1.5, ao=False))
    S += flange(40.4, 42.2, 13.0, 12)
    # flow cross and wing valves (stems up, blind flanges outboard)
    S.append(vcyl(42.2, 53.0, 8.5, 'grey'))
    for sg in (-1, 1):
        S.append(hcylx(*sorted((sg * 8.0, sg * 12.0)), 47.6, 2.6, 'grey'))
        S.append(hcylx(*sorted((sg * 12.0, sg * 13.4)), 47.6, 3.8, 'grey'))
        S.append(hcylx(*sorted((sg * 13.4, sg * 20.4)), 47.6, 4.3, 'red'))
        S.append(hcylx(*sorted((sg * 20.4, sg * 21.8)), 47.6, 3.8, 'grey'))
        S.append(hcylx(*sorted((sg * 21.8, sg * 22.9)), 47.6, 3.1, 'grey'))
        S.append(vcyl(51.0, 55.8, .5, 'steel', x=sg * 16.9, ao=False))
        S += handwheel((sg * 16.9, 56.0, 0), (0, 1, 0), 4.2)
    S += flange(53.0, 54.8, 12.5, 12)
    # swab valve
    S += gate_valve(54.8, 65.0, 8.5, (-.62, .78))
    S += flange(65.0, 66.8, 12.5, 12)
    # frac head: four inlets angled up at 45 deg (the left pair capped)
    S.append(vcyl(66.8, 79.0, 11.0, 'dark'))
    tips = {}
    for sg in (-1, 1):
        for y in (70.2, 75.9):
            d = np.array([sg * .7071, .7071, 0])
            a = np.array([sg * 9.5, y, 0])
            S.append(Cyl(a, d, 8.2, 2.35, 'grey'))
            S.append(Cyl(a + d * 7.0, d, 1.4, 3.0, 'grey'))
            tip = a + d * 8.4
            if sg < 0: S.append(Sph(tip, 2.4, 'red'))
            else: tips[y] = tip
    S += flange(79.0, 80.8, 9.0, 8)
    S.append(vcyl(80.8, 84.2, 5.0, 'grey'))
    S.append(vcyl(84.2, 87.4, 1.6, 'dark'))
    # the zipper manifold skid beside the tree, a little behind it
    S.append(Box((24.0, 0, -12.0), (48.5, 2.6, 1.5), 'frame'))
    S.append(hcylx(25.0, 47.0, 6.6, 2.5, 'grey', z=-5.0))
    S.append(Cyl((47.0, 6.6, -5.0), (1, 0, 0), 1.3, 3.4, 'grey'))
    for vx in (30.0, 41.0):
        S.append(vcyl(6.6, 9.0, 1.7, 'steel', x=vx, z=-5.0))
        S.append(vcyl(9.0, 13.4, 3.1, 'red', x=vx, z=-5.0))
        S.append(vcyl(13.4, 14.8, 3.9, 'grey', x=vx, z=-5.0))
        S.append(Cyl((vx, 11.2, -5.0 + 2.9), (0, 0, 1), 2.4, .5, 'steel', ao=False))
        S += handwheel((vx, 11.2, -5.0 + 5.4), (0, 0, 1), 2.6)
    # the frac iron: from the two right-hand inlets over and down to the manifold's valves (hammer unions in red)
    up, lo = tips[75.9], tips[70.2]
    lines = [
        [up, up + np.array([4.2, 4.2, -.4]), (29.0, 89.6, -1.6), (37.6, 87.4, -3.0), (41.0, 80.0, -4.3), (41.0, 55.0, -5.0), (41.0, 14.8, -5.0)],
        [lo, lo + np.array([3.8, 3.8, 0]), (25.0, 80.4, -1.0), (29.2, 76.6, -2.8), (30.0, 69.0, -4.2), (30.0, 45.0, -5.0), (30.0, 14.8, -5.0)],
    ]
    for pts in lines:
        tube, Q = path_tube(pts, 1.45, 'steel')
        S += tube
        L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=1))]
        for frac in (.08, .55, .82):
            i = np.searchsorted(L, frac * L[-1]); i = min(max(i, 1), len(Q) - 1)
            d = Q[i] - Q[i - 1]; d /= np.linalg.norm(d)
            S.append(Cyl(Q[i] - d * 1.3, d, 2.6, 2.15, 'red'))
    return S


def render(S, seed=5):
    nx, ny = int((XB - XA) * SS), int((YB - YA) * SS)
    u = XA + (np.arange(nx) + .5) / SS; v = YB - (np.arange(ny) + .5) / SS
    U, V = np.meshgrid(u, v)
    O = (U.reshape(-1, 1) * np.array([1, 0, 0]) + V.reshape(-1, 1) * UP) - DIR * 300
    D = np.broadcast_to(DIR, O.shape).copy()
    N = len(O)
    T = np.full(N, np.inf); NN = np.zeros((N, 3)); M = np.full(N, -1); ID = np.full(N, -1)
    # project each part's 3D box to the screen to test only the rays that can reach it
    for pi, p in enumerate(S):
        corners = np.array([[x, y, z] for x in (p.lo[0], p.hi[0]) for y in (p.lo[1], p.hi[1]) for z in (p.lo[2], p.hi[2])])
        cu = corners[:, 0]; cv = corners @ UP
        sel = (O[:, 0] >= cu.min() - .2) & (O[:, 0] <= cu.max() + .2)
        ov = O @ UP
        sel &= (ov >= cv.min() - .2) & (ov <= cv.max() + .2)
        idx = np.flatnonzero(sel)
        if not len(idx): continue
        t, n = p.hit(O[idx], D[idx])
        g = t < T[idx]
        T[idx[g]] = t[g]; NN[idx[g]] = n[g]; M[idx[g]] = p.m; ID[idx[g]] = pi
    hit = np.isfinite(T)
    P = O + np.where(hit, T, 0)[:, None] * D
    # normals face the camera
    flip = (NN * D).sum(1) > 0
    NN[flip] *= -1
    # the ground behind the cut plane (y = 0, z <= 0): only its shadow is kept
    tg = -O[:, 1] / D[:, 1]
    Pg = O + tg[:, None] * D
    gnd = ~hit & (Pg[:, 2] <= 0)
    occ = [p for p in S if p.shadow]

    def shadowed(Pq, step=.06):
        Oq = Pq + LUX * step
        Dq = np.broadcast_to(LUX, Oq.shape).copy()
        sh = np.zeros(len(Pq), bool)
        for p in occ:
            # quick reject: the ray toward the sun has to pass the part's box
            inv = 1 / np.where(np.abs(LUX) > 1e-9, LUX, 1e-9)
            t0 = (p.lo - Oq) * inv; t1 = (p.hi - Oq) * inv
            tn = np.minimum(t0, t1).max(1); tf = np.maximum(t0, t1).min(1)
            cand = np.flatnonzero((tn <= tf) & (tf > 0) & ~sh)
            if not len(cand): continue
            t, _ = p.hit(Oq[cand], Dq[cand])
            sh[cand[np.isfinite(t)]] = True
        return sh

    hi_ = np.flatnonzero(hit)
    sh_obj = shadowed(P[hi_] + NN[hi_] * .02)
    gi = np.flatnonzero(gnd)
    sh_g = shadowed(Pg[gi])
    # ambient occlusion: a few short rays over the normal's hemisphere
    rs = np.random.RandomState(seed)
    aop = [p for p in S if p.ao]
    Pn = P[hi_]; Nn = NN[hi_]
    occl = np.zeros(len(hi_))
    dirs = rs.normal(size=(10, 3)); dirs /= np.linalg.norm(dirs, axis=1, keepdims=True)
    for dv in dirs:
        dd = np.where(((Nn @ dv) < 0)[:, None], -dv, dv)
        dd = dd + Nn * .6; dd /= np.linalg.norm(dd, axis=1, keepdims=True)
        Oq = Pn + Nn * .05
        best = np.full(len(Oq), np.inf)
        for p in aop:
            inv = 1 / np.where(np.abs(dd) > 1e-9, dd, 1e-9)
            t0 = (p.lo - Oq) * inv; t1 = (p.hi - Oq) * inv
            tn = np.minimum(t0, t1).max(1); tf = np.maximum(t0, t1).min(1)
            cand = np.flatnonzero((tn <= tf) & (tf > 0) & (tn < 7))
            if not len(cand): continue
            t, _ = p.hit(Oq[cand], dd[cand])
            best[cand] = np.minimum(best[cand], t)
        occl += np.where(best < 7, 1 - best / 7, 0)
    ao = 1 - .55 * occl / len(dirs)
    # shading
    alb = np.array([MAT[k][0] for k in MAT]); ks = np.array([MAT[k][1] for k in MAT]); ex = np.array([MAT[k][2] for k in MAT])
    met = np.array([MAT[k][3] for k in MAT]); f0 = np.array([MAT[k][4] for k in MAT])
    m = M[hi_]
    # grime: a soft mottle on the paint and the steel (fixed to the screen; the tree never moves)
    gy, gx = np.divmod(hi_, nx)
    field = np.zeros((ny, nx))
    for cell, amp in ((48, 1.0), (18, .6), (6, .35)):
        g = rs.normal(size=(ny // cell + 2, nx // cell + 2))
        fy = np.arange(ny) / cell; fx = np.arange(nx) / cell
        iy = fy.astype(int); ix = fx.astype(int); wy = (fy - iy)[:, None]; wx = (fx - ix)[None, :]
        wy = wy * wy * (3 - 2 * wy); wx = wx * wx * (3 - 2 * wx)
        field += amp * (g[iy][:, ix] * (1 - wy) * (1 - wx) + g[iy + 1][:, ix] * wy * (1 - wx) + g[iy][:, ix + 1] * (1 - wy) * wx + g[iy + 1][:, ix + 1] * wy * wx)
    mott = field.reshape(-1)[hi_] * .05 + rs.normal(size=len(hi_)) * .012
    A = alb[m] * (1 + mott)[:, None]
    V = -DIR
    ndl = np.clip(Nn @ LUX, 0, 1) * ~sh_obj
    sky_amb = SKY_Z * .55 + SKY_H * .45
    amb = (sky_amb[None] * (.5 + .5 * Nn[:, 1:2]) + GND_H[None] * .55 * (.5 - .5 * Nn[:, 1:2])) * ao[:, None]
    diff = A * (SUN[None] * ndl[:, None] + amb * .95)
    H = LUX + V; H /= np.linalg.norm(H)
    spec = ks[m] * np.clip(Nn @ H, 0, 1) ** ex[m] * ~sh_obj
    R = 2 * (Nn @ V)[:, None] * Nn - V
    ry = R[:, 1]
    env = np.where((ry > 0)[:, None], SKY_H + (SKY_Z - SKY_H) * (np.clip(ry, 0, 1) ** .55)[:, None],
                   GND_H + (GND_D - GND_H) * (np.clip(-ry, 0, 1) ** .45)[:, None])
    env = env * np.where((np.abs(ry) < .035)[:, None], .82, 1.0)          # the horizon line in the reflection
    fres = f0[m] + (1 - f0[m]) * (1 - np.clip(Nn @ V, 0, 1)) ** 5
    refl = np.where((met[m] > 0)[:, None], met[m][:, None] * env * (.65 + .35 * fres[:, None]), fres[:, None] * env)
    col = diff + refl * ao[:, None] ** .5 + spec[:, None] * SUN[None]
    img = np.zeros((N, 4))
    img[hi_, :3] = col; img[hi_, 3] = 1
    # the cast shadow on the ground
    img[gi[sh_g], :3] = np.array([.1, .085, .07]); img[gi[sh_g], 3] = .42
    img = img.reshape(ny, nx, 4)
    return img


def to_sprite(img, k_out=2):
    """box-filter the supersampled render down to k_out px per unit; colours to sRGB-ish 0..255 (premultiplied average)"""
    f = SS // k_out
    ny, nx = img.shape[0] // f * f, img.shape[1] // f * f
    a = img[:ny, :nx]
    pre = a[..., :3] * a[..., 3:4]
    pre = pre.reshape(ny // f, f, nx // f, f, 3).mean((1, 3)); al = a[..., 3].reshape(ny // f, f, nx // f, f).mean((1, 3))
    rgb = pre / np.maximum(al[..., None], 1e-6)
    rgb = np.clip(rgb, 0, None) ** (1 / 1.15) * 255           # a gentle tone curve toward the painting's contrast
    return np.dstack([np.clip(rgb, 0, 255), np.clip(al * 255, 0, 255)])
