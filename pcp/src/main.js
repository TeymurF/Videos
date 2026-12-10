// The pump's cutaway (src/assets/open.webp), drawn at any moment by drawPump(c, T, cam): the rotor turning, the oil
// carried up cavity by cavity into the tubing. The film around it (the drive, the well, the pump taken apart, the
// captions) is in scenes.js.
//
// The window into the pump is drawn here, not taken from the picture, from the pump's real geometry (a 1:2 lobe
// Moineau pump). x runs along the pump (picture px), y is up/down, d is depth (away from the camera); the near
// half of the stator is cut away at d = 0. At axial position x, with u = (x - XP) / LAM:
//   the stator's bore is a slot (a capsule: the segment +-2E along the direction a = pi u, widened by R), so it
//   turns half a turn per rotor pitch LAM (a whole turn per stator pitch, 2 LAM);
//   the rotor's own axis orbits the stator's at radius E, at angle +th; its section centre is E off its axis, at
//   angle 2 pi u - th; the two add up to a point that runs to and fro along the slot: c = 2E cos(pi u - th) (cos a,
//   sin a). So the rotor always touches the slot's sides, and the cavities between them run up the pump, one
//   stator pitch per turn of the rotor; seen from the side the rotor's wave moves one rotor pitch per turn while
//   the whole rotor sways by +-E.
const W = 1920, H = 1080, IW = GEO.W1, IH = GEO.H1;
let VW = W, VH = H;                     // the canvas the pump is drawn on (bigger when it is to be turned)
const S1 = W / IW, TAU = Math.PI * 2, PI = Math.PI;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lerp = (a, b, k) => a + (b - a) * k;
const ease = x => { x = clamp(x); return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const smooth = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const S5 = x => { x = clamp(x); return x * x * x * (x * (x * 6 - 15) + 10); };
function rng(seed) { let s = seed >>> 0; return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// ---------- geometry (picture px) ----------
const YA = GEO.YA, RIN = GEO.R_IN, XW0 = GEO.X_W0, XW1 = GEO.X_W1, RCOR = GEO.R_CORNER;
const LAM = GEO.LAM;                    // rotor pitch
const E = 10;                           // eccentricity
const R = GEO.R_ROT;                    // rotor radius
const XP = GEO.CREST - .75 * LAM;       // where the slot stands edge-on to the camera (a = 0): x = XP + k LAM
const XS1 = 1240;                       // top end of the stator's rubber; above it the bare tube
const XR0 = 485;                        // the rotor's lower end
const XH1 = 1256, XN1 = 1277;           // the helix ends; the neck to the head
const HD = GEO.HEAD, XHD1 = HD.x1, RHD = HD.r, RSH = GEO.SHAFT.r, RNK = 12.5;
const BOLT = GEO.BOLT;

// ---------- the drive: one angle for the whole film (the motor, the rods and the rotor turn together) ----------
const T_ROT = 1.2, D_ROT = 1.6, REV = .42;   // the motor starts; turns per second once running
const OMEGA = TAU * REV;
const theta = T => { if (T <= T_ROT) return 0; const x = (T - T_ROT) / D_ROT; if (x < 1) return OMEGA * D_ROT * x * x * x * x * (x * (x - 3) + 2.5); return OMEGA * (D_ROT * .5 + T - T_ROT - D_ROT); };
// the pump has been running a while when we look inside: every cavity full (the oil's leading edge far up)
const KF = -1000, T_IN = -100;
// the oil's leading edge: always on a line where the rotor seals against the stator (they run at x = XP + LAM th / pi)
const front = T => XP + LAM * (theta(T) / PI - KF);
// above the stator the oil runs into wider spaces, so its level rises slower there: the volume the cavities have
// delivered past the stator's end (flow area of a 1:2 pump, 4 E D, per px of cavity travel) fills the head's
// chamber (the bore less the head), then the coupling round the shaft, then the tubing's two gaps beside the rod
const QA = 4 * E * 2 * R, X_TB = 1531;
const AREAS = [[XS1, PI * RIN * RIN - PI * 20 * 20], [XW1, PI * 30 * 30 - PI * 12 * 12], [X_TB, PI * 29 * 29 - PI * 8.75 * 8.75]];
const KC = QA / AREAS[0][1];                 // speed in the head's chamber, relative to the cavities
function upFront(T) {
  let v = Math.max(0, front(T) - XS1) * QA;
  for (let k = 0; k < AREAS.length; k++) {
    const [x0, ar] = AREAS[k], x1 = k + 1 < AREAS.length ? AREAS[k + 1][0] : 1e9, cap = (x1 - x0) * ar;
    if (v <= cap) return x0 + v / ar; v -= cap;
  }
  return 1e9;
}

const A = {};
let scr, scrx;
let TILE, HEADP, SHAFTP, NOISE, MSL, MTU;

// ---------- pixel data ----------
function pixels(img, w = img.width, h = img.height) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.drawImage(img, 0, 0, w, h);
  return { d: g.getImageData(0, 0, w, h).data, w, h };
}
let PR = 0, PG = 0, PB = 0;
function sampWrap(S, fx, fy) {   // bilinear; x wraps, y clamps (texel units)
  const w = S.w, h = S.h; fx -= .5; fy = clamp(fy - .5, 0, h - 1.001);
  fx -= Math.floor(fx / w) * w; const ix = fx | 0, iy = fy | 0, ax = fx - ix, ay = fy - iy, ix1 = (ix + 1) % w;
  const d = S.d, i00 = (iy * w + ix) * 4, i10 = (iy * w + ix1) * 4, i01 = i00 + w * 4, i11 = i10 + w * 4;
  const a = (1 - ax) * (1 - ay), b = ax * (1 - ay), c = (1 - ax) * ay, e = ax * ay;
  PR = d[i00] * a + d[i10] * b + d[i01] * c + d[i11] * e; PG = d[i00 + 1] * a + d[i10 + 1] * b + d[i01 + 1] * c + d[i11 + 1] * e;
  PB = d[i00 + 2] * a + d[i10 + 2] * b + d[i01 + 2] * c + d[i11 + 2] * e;
}
function nz(x, y) { sampWrap(NOISE, x, y - Math.floor(y / 256) * 256 + .5); return PR / 255; }   // tileable 0..1
function prof(P, v) { sampWrap(P, .5, (v / 1.2 + 1) * .5 * P.h); }

// ---------- the rotor at x: section centre (RCX depth, RCY up/down from the axis), radius RR, kind RK ----------
let RCX = 0, RCY = 0, RR = 0, RK = 0;
function rotorAt(x, th) {
  RK = 0; if (x < XR0) return;
  const ox = E * Math.cos(th), oy = E * Math.sin(th), ph = TAU * (x - XP) / LAM - th;
  const hx = E * Math.cos(ph), hy = E * Math.sin(ph);
  if (x < XH1) { RK = 1; RCX = ox + hx; RCY = oy + hy; RR = x < XR0 + R ? Math.sqrt(Math.max(0, R * R - (XR0 + R - x) ** 2)) : R; return; }
  if (x < XN1) { const k = smooth((x - XH1) / (XN1 - XH1)); RK = 2; RCX = ox + hx * (1 - k); RCY = oy + hy * (1 - k); RR = lerp(R, RNK, smooth((x - XH1) / 8)); return; }
  RCX = ox; RCY = oy;
  if (x < XHD1) { RK = 3; RR = lerp(RNK, RHD, smooth((x - XN1) / 2.6)) - (RHD - RSH) * smooth((x - XHD1 + 2.6) / 2.6); return; }
  RK = 4; RR = RSH;
}
// a mark along the rotor, fixed to it (straight lines at fixed angles round its section). A turning helix looks
// exactly like the same helix sliding along its axis, so without something fixed to the rotor its turning can't be
// seen; the mark stays at its height and goes round, out of sight behind and back. t: where the visible (near)
// surface is, across the section, -1..1; rot: how far the rotor has turned (its body turns by -rot). 0..1
const MARK = .6, MARKC = [214, 46, 38], MARKW = .2;   // where round the section, its colour (paint), half-width (rad)
function markAt(t, rot) {
  t = Math.max(-1, Math.min(1, t));
  // two lines, opposite each other, so one is always in sight
  const ph = Math.atan2(t, -Math.sqrt(1 - t * t)) + rot - MARK, d = ((ph % PI) + 2.5 * PI) % PI - PI / 2;
  return clamp((MARKW - Math.abs(d)) / .05);
}
function markPaint(r, g, b, m) {   // the paint on steel, lit as the steel there is
  const L = .25 + .85 * (r + g + b) / 3 / 190;
  OR_ = lerp(r, MARKC[0] * L, m * .92); OG_ = lerp(g, MARKC[1] * L, m * .92); OB_ = lerp(b, MARKC[2] * L, m * .92);
}
// the stator's opening in the cut plane: half-height at slot angle (ca, sa)
function opening(ca, sa) {
  const c = Math.abs(ca), s = Math.abs(sa);
  let h = Math.min(c > 1e-6 ? R / c : 1e9, s > 1e-6 ? 2 * E / s : 1e9);
  if (2 * E * c <= R) h = Math.max(h, 2 * E * s + Math.sqrt(R * R - 4 * E * E * c * c));
  return h;
}
// the far wall of the stator's bore at height yy: depth FD, outward normal (FNX depth, FNY)
let FD = 0, FNX = 0, FNY = 0;
function farWall(yy, ca, sa) {
  FD = -1e9;
  let nx = -sa, ny = ca; if (nx < 0) { nx = -nx; ny = -ny; }
  if (Math.abs(sa) > 1e-4) { const s = (yy - R * ny) / (2 * E * sa); if (s >= -1 && s <= 1) { FD = 2 * E * s * ca + R * nx; FNX = nx; FNY = ny; } }
  for (const sg of [1, -1]) {
    const px = sg * 2 * E * ca, py = sg * 2 * E * sa, dy = yy - py;
    if (Math.abs(dy) <= R) { const dx = Math.sqrt(R * R - dy * dy), d = px + dx; if (d > FD) { FD = d; FNX = dx / R; FNY = dy / R; } }
  }
  if (FD < -1e8) { FD = 0; FNX = 0; FNY = Math.sign(yy) || 1; }
}

// ---------- the window: one pixel of the screen per pixel of the region ----------
const OILK = [.011, .03, .08], OILS = [128, 62, 12];
// a surface seen through d px of oil (a = how much oil is there): the light from behind is filtered (red passes,
// blue is taken), the oil's own colour comes in as the light gets through less
let OR_ = 0, OG_ = 0, OB_ = 0;
function oilMix(r, g, b, d, n, a) {
  if (a <= 0 || d <= 0) { OR_ = r; OG_ = g; OB_ = b; return; }
  const tr = Math.exp(-OILK[0] * d), tg = Math.exp(-OILK[1] * d), tb = Math.exp(-OILK[2] * d), sc = (1 - (tr + tg + tb) / 3) * n;
  OR_ = lerp(r, r * tr + OILS[0] * sc, a); OG_ = lerp(g, g * tg + OILS[1] * sc, a); OB_ = lerp(b, b * tb + OILS[2] * sc, a);
}
const RUB = [37, 36, 35], STEEL = [36, 37, 39];
// to follow the cavities, each can be tinted its own colour (CAVK: how much). The two chains of cavities either side
// of the rotor close on alternate seal lines: those on the a > aC side between even ones, the others between odd ones
let CAVK = 0;
const CAVC = [[236, 128, 24], [40, 150, 235], [110, 200, 50], [225, 60, 150]];
function cavId(su, pSide) { return pSide ? 2 * Math.floor(su / 2) : 2 * Math.floor((su - 1) / 2) + 1; }
function cavTint(r, g, b, su, pSide, k = 1) {
  const c = CAVC[((cavId(su, pSide) % 4) + 4) % 4], L = .35 + .9 * (r + g + b) / 3 / 110, a = CAVK * .85 * k;
  OR_ = lerp(r, c[0] * L, a); OG_ = lerp(g, c[1] * L, a); OB_ = lerp(b, c[2] * L, a);
}
let IMD = null;
function interior(c, cam, T) {
  const th = theta(T), xf = front(T), s = cam.s, xw = wipeX(T), xu = upFront(T);
  if (xw < XW0 - 80) return;
  const xfP = KF % 2 === 0 ? xf : xf - LAM, xfM = KF % 2 === 0 ? xf - LAM : xf;
  const X0 = Math.max(0, Math.floor((XW0 - 1 - cam.cx) * s + VW / 2)), X1 = Math.min(VW, Math.ceil((XW1 + 1 - cam.cx) * s + VW / 2));
  const Y0 = Math.max(0, Math.floor((YA - RIN - 1 - cam.cy) * s + VH / 2)), Y1 = Math.min(VH, Math.ceil((YA + RIN + 1 - cam.cy) * s + VH / 2));
  const w = X1 - X0, h = Y1 - Y0; if (w <= 0 || h <= 0) return;
  if (!IMD || IMD.width !== w || IMD.height !== h) IMD = scrx.createImageData(w, h);
  const D = IMD.data;
  // shutter: things that move fast on screen are averaged over half a frame
  const dq = REV * Math.min(1, (T - T_ROT) / D_ROT) / 60;   // tile phase moved in half a frame
  const blurQ = LAM * dq * s > 1.5 ? 3 : 1;
  const flow = LAM * th / PI;                             // how far the oil has moved up the pump
  // per column
  const cols = [];
  for (let px = 0; px < w; px++) {
    const x = (X0 + px + .5 - VW / 2) / s + cam.cx;
    const o = { x };
    const u = (x - XP) / LAM, al = PI * u; o.ca = Math.cos(al); o.sa = Math.sin(al);
    o.st = x >= XW0 - 2 && x <= XS1;
    o.h0 = o.st ? opening(o.ca, o.sa) : RIN + 5;
    if (o.st) { const d = .5; const a2 = PI * (x + d - XP) / LAM; o.ch = 1 / Math.sqrt(1 + ((opening(Math.cos(a2), Math.sin(a2)) - o.h0) / d) ** 2); } else o.ch = 1;
    rotorAt(x, th); o.k = RK; o.cx = RCX; o.cy = RCY; o.rr = RR;
    if (RK) { rotorAt(x + .5, th); const sl = (RCY - o.cy) / .5; o.cs = 1 / Math.sqrt(1 + sl * sl); o.hv = o.rr / o.cs; } else { o.cs = 1; o.hv = 0; }
    o.q = (x - XP) / LAM - .75 - th / TAU;
    o.su = (x - XP) / LAM - th / PI;                      // which cavity: seal lines are at whole numbers
    // the slot holds two cavities, one each side of the rotor (along the slot: a > aC and a < aC); each closes
    // where the rotor reaches its end of the slot, and is filled up to one of those closing lines
    o.aC = 2 * E * Math.cos(PI * (x - XP) / LAM - th);
    o.fP = clamp((xfP - x) * s + .5); o.fM = clamp((xfM - x) * s + .5);
    o.fill = 0; o.xu = xu;
    o.wipe = smooth((xw - x) / 70);
    // the window's rounded ends: half-height of the opening in the steel at this x
    let hw = RIN; if (x < XW0 + RCOR) { const d = XW0 + RCOR - x; hw = RIN - RCOR + Math.sqrt(Math.max(0, RCOR * RCOR - d * d)); }
    if (x > XW1 - RCOR) { const d = x - (XW1 - RCOR); hw = RIN - RCOR + Math.sqrt(Math.max(0, RCOR * RCOR - d * d)); }
    o.hw = x < XW0 || x > XW1 ? -1 : hw;
    o.end = x > XS1 && x < XS1 + 3 ? 1 - (x - XS1) / 3 : 0;
    cols.push(o);
  }
  let i = 0;
  for (let py = 0; py < h; py++) {
    const y = (Y0 + py + .5 - VH / 2) / s + cam.cy, yy = y - YA, ay = Math.abs(yy);
    for (let px = 0; px < w; px++, i += 4) {
      const o = cols[px];
      const aW = clamp((o.hw - ay) * s + .5) * clamp((o.x - XW0 + .3) * s) * clamp((XW1 + .3 - o.x) * s);
      if (aW <= 0 || o.wipe <= 0) { D[i + 3] = 0; continue; }
      // the far side: the bore's far wall (or the bare tube above the stator), seen through oil if there is some
      let fr, fg, fb, fd;
      if (o.st) {
        farWall(Math.max(-o.h0 + .01, Math.min(o.h0 - .01, yy)), o.ca, o.sa); fd = Math.max(0, FD);
        const lam = Math.max(0, .42 * FNX + .9 * FNY);
        let ao = 1; if (o.k) { const dd = Math.hypot(FD - o.cx, yy - o.cy) - o.rr; ao = 1 - .6 * Math.exp(-Math.max(0, dd) / 3.5); }
        const n = .9 + .2 * nz(o.x * 1.7, y * 1.7);
        const L = (.28 + .9 * lam) * ao * n; fr = RUB[0] * L; fg = RUB[1] * L; fb = RUB[2] * L;
      } else {
        const yc = Math.max(-RIN + .01, Math.min(RIN - .01, yy)); fd = Math.sqrt(RIN * RIN - yc * yc);
        const nx = fd / RIN, ny = yc / RIN, lam = Math.max(0, .42 * nx + .9 * ny);
        let ao = 1; if (o.k) { const dd = Math.hypot(fd - o.cx, yy - o.cy) - o.rr; ao = 1 - .55 * Math.exp(-Math.max(0, dd) / 4); }
        const L = (.3 + .8 * lam + .5 * Math.pow(lam, 12)) * ao; fr = STEEL[0] * L; fg = STEEL[1] * L; fb = STEEL[2] * L;
      }
      // the oil: streaky, carried up with its cavity; lit from above, so brighter high in the bore
      const fl = o.st ? flow : flow * KC;
      let oilN = (.7 + .32 * nz((o.x - fl) * .22, y * 1.1 + 40) + .16 * nz((o.x - fl) * .6, y * 2.8 + 9)) * (.92 - .2 * yy / RIN);
      // above the stator the oil leaves the cavities in a swirl round the rotor's head: eddies, darker wisps; its
      // level there is a ragged front, not a ruled line
      if (!o.st) {
        const sw = nz((o.x - fl) * .8 + 9 * Math.sin(y * .16 + th), y * 1.1 + 3 * Math.sin(o.x * .09 - th));
        const wisp = nz((o.x - fl) * .3 + 40, y * 1.8 + 5 * Math.sin(o.x * .06 + th * .5) + 90);
        oilN *= (.68 + .5 * sw) * (1 - .3 * smooth((wisp - .55) / .25));
        o.fill = clamp((o.xu + 12 * (nz(y * .45 + 30, th * 2.5) - .5) + 4 * (nz(y * 1.6 + 7, th * 6 + 50) - .5) - o.x) * s * .5 + .5);
      }
      const fillAt = dd => o.st ? (dd * o.ca + yy * o.sa > o.aC ? o.fP : o.fM) : o.fill;
      oilMix(fr, fg, fb, fd, oilN, fillAt(fd)); fr = OR_; fg = OG_; fb = OB_;
      if (CAVK > 0 && o.st) { cavTint(fr, fg, fb, o.su, fd * o.ca + yy * o.sa > o.aC); fr = OR_; fg = OG_; fb = OB_; }
      // the rubber's cut face
      let aF = 0, rr_ = 0, rg_ = 0, rb_ = 0;
      if (o.st) {
        aF = clamp((ay - o.h0) * o.ch * s + .5);
        if (aF > 0) {
          const n = .86 + .22 * nz(o.x * 1.3 + 90, y * 1.3) + .06 * (nz(o.x * 6, y * 6) - .5);
          const ed = ay - o.h0, edge = yy > 0 ? 22 * Math.exp(-ed / .9) : 5 * Math.exp(-ed / .9);
          rr_ = RUB[0] * n + edge; rg_ = RUB[1] * n + edge; rb_ = RUB[2] * n + edge;
        }
      }
      if (o.end > 0) { fr += 30 * o.end; fg += 30 * o.end; fb += 30 * o.end; }
      // the rotor
      let aR = 0, pr = 0, pg = 0, pb = 0, front_ = true;
      if (o.k) {
        const tq = (yy - o.cy) / o.hv;
        aR = clamp((o.hv - Math.abs(yy - o.cy)) * o.cs * s + .5);
        if (aR > 0) {
          const tc = clamp(tq, -1, 1), dep = o.cx - o.rr * Math.sqrt(1 - tc * tc);
          front_ = dep < 0 || ay < o.h0;
          if (o.k === 1) {
            const v = tc * .995 + .025, fy = (v / GEO.VMAX + 1) * .5 * TILE.h;
            let r = 0, g = 0, b = 0;
            for (let k = 0; k < blurQ; k++) { const qq = o.q - dq * (k - (blurQ - 1) / 2) / Math.max(1, blurQ - 1); sampWrap(TILE, qq * TILE.w, fy); r += PR; g += PG; b += PB; }
            pr = r / blurQ; pg = g / blurQ; pb = b / blurQ;
            if (o.rr < R) { const k = o.rr / R; pr *= .55 + .45 * k; pg *= .55 + .45 * k; pb *= .55 + .45 * k; }
          } else { prof(o.k === 3 ? HEADP : SHAFTP, tc); pr = PR; pg = PG; pb = PB; }
          const mk = markAt(tc, th); if (mk > 0) { markPaint(pr, pg, pb, mk); pr = OR_; pg = OG_; pb = OB_; }
          const dk = 1 - .004 * o.cx; pr *= dk; pg *= dk; pb *= dk;
          if (dep > 0) {
            oilMix(pr, pg, pb, dep, oilN, fillAt(dep / 2)); pr = OR_; pg = OG_; pb = OB_;
            if (CAVK > 0 && o.st) { const dd = dep / 2; cavTint(pr, pg, pb, o.su, dd * o.ca + yy * o.sa > o.aC, 1 - Math.exp(-.05 * dep)); pr = OR_; pg = OG_; pb = OB_; }
          }
        }
      }
      let r = fr, g = fg, b = fb;
      if (front_) { r = lerp(r, rr_, aF); g = lerp(g, rg_, aF); b = lerp(b, rb_, aF); r = lerp(r, pr, aR); g = lerp(g, pg, aR); b = lerp(b, pb, aR); }
      else { r = lerp(r, pr, aR); g = lerp(g, pg, aR); b = lerp(b, pb, aR); r = lerp(r, rr_, aF); g = lerp(g, rg_, aF); b = lerp(b, rb_, aF); }
      D[i] = r; D[i + 1] = g; D[i + 2] = b; D[i + 3] = 255 * aW * o.wipe;
    }
  }
  scrx.clearRect(0, 0, w, h); scrx.putImageData(IMD, 0, 0);
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(scr, 0, 0, w, h, X0, Y0, w, h); c.restore();
}

// ---------- the cross pin through the rotor head: turns with the rotor ----------
function bolt(c, T) {
  // the rotor turns about its own axis the opposite way to its axis' orbit (its section offset is at 2 pi u - th):
  // the pin's ends point at -th and pi - th. Each end is a disc lying on the head's round surface, so it is drawn
  // row by row, each row where its own angle round the head puts it
  const th = theta(T), wp = smooth((wipeX(T) - BOLT.x) / 70); if (wp <= 0) return;
  const ox = E * Math.cos(th), oy = E * Math.sin(th), oil = upFront(T) > BOLT.x + BOLT.r;
  const n = A.bolt.height, sr = (2 * BOLT.r + 2) / n;     // texture rows, px of the picture per row
  if (!BOLT.cv) { BOLT.cv = document.createElement('canvas'); BOLT.cv.width = n; BOLT.cv.height = 4 * n; BOLT.g = BOLT.cv.getContext('2d'); }
  const g = BOLT.g, SC = 4;                                 // the strip canvas: SC canvas px per picture px
  for (const ph0 of [0, PI]) {
    const phc = ph0 - th; if (Math.cos(phc) < -.7) continue;
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, n, 4 * n);
    let ymin = 1e9, ymax = -1e9; const rows = [];
    for (let j = 0; j < n; j++) {
      const v0 = -BOLT.r - 1 + j * sr, v1 = v0 + sr, p0 = phc + v0 / RHD, p1 = phc + v1 / RHD;
      const c0 = Math.cos(p0), c1 = Math.cos(p1); if (c0 <= 0 && c1 <= 0) continue;
      const y0 = RHD * Math.sin(p0), y1 = RHD * Math.sin(p1); if (y1 - y0 < 1e-3) continue;
      rows.push([j, y0, y1, (c0 + c1) / 2, (p0 + p1) / 2]); ymin = Math.min(ymin, y0); ymax = Math.max(ymax, y1);
    }
    if (!rows.length) continue;
    for (const [j, y0, y1, cf, pm] of rows) {
      const a = (y0 - ymin) * SC, b = (y1 - ymin) * SC + .6;
      g.globalCompositeOperation = 'source-over'; g.drawImage(A.bolt, 0, j, n, 1, 0, a, n, b - a);
      // light from above, darker as the surface turns away; behind the cut plane it is seen through the oil
      const lit = (.78 + .32 * clamp(-Math.sin(pm), -1, 1)) * (.5 + .5 * Math.max(0, cf)), dep = ox - RHD * cf;
      g.globalCompositeOperation = 'source-atop';
      if (lit < 1) { g.fillStyle = `rgba(0,0,0,${(1 - lit).toFixed(3)})`; g.fillRect(0, a, n, b - a); }
      else { g.fillStyle = `rgba(255,255,255,${((lit - 1) * .5).toFixed(3)})`; g.fillRect(0, a, n, b - a); }
      if (oil && dep > 0) { g.fillStyle = `rgba(110,52,10,${(1 - Math.exp(-.06 * dep)).toFixed(3)})`; g.fillRect(0, a, n, b - a); }
    }
    c.save(); c.globalAlpha = wp;
    c.drawImage(BOLT.cv, 0, 0, n, (ymax - ymin) * SC + 1, BOLT.x - BOLT.r - 1, YA + oy + ymin, 2 * BOLT.r + 2, ymax - ymin + 1 / SC);
    c.restore();
  }
}

// ---------- gas bubbles in the oil: carried with their cavity, a helix up the pump ----------
let BUB = [];
function bubbles(c, T) {
  const th = theta(T);
  c.save();
  c.beginPath(); c.roundRect(XW0, YA - RIN, XW1 - XW0, 2 * RIN, RCOR); c.clip();
  c.lineCap = 'round';
  const pos = (b, th) => {
    const u = U_LO + (((b.u + th / PI - U_LO) % 8) + 8) % 8, x = XP + u * LAM;
    let xx = x, al;
    if (x <= XS1) al = PI * u; else { al = PI * (XS1 - XP) / LAM; xx = XS1 + (x - XS1) * KC; }
    const ca = Math.cos(al), sa = Math.sin(al);
    return [xx, b.a * ca - b.b * sa, b.a * sa + b.b * ca];
  };
  const dth = (theta(T + 1 / 120) - theta(T - 1 / 120));
  for (const b of BUB) {
    const [x, d, y] = pos(b, th);
    if (x < XW0 + 2 || x > XW1 - 3) continue;
    if (d < 0) continue;                                          // in the half cut away
    if (x <= XS1) { const al = PI * (x - XP) / LAM; if (Math.abs(y) > opening(Math.cos(al), Math.sin(al)) - b.r * .5) continue; }
    else if (Math.abs(y) > RIN - 1) continue;
    rotorAt(x, th); if (RK && Math.abs(y - RCY) < RR) { const dep = RCX - Math.sqrt(RR * RR - (y - RCY) ** 2); if (dep < d) continue; }
    const [x0, , y0] = pos(b, th - dth / 2), [x1, , y1] = pos(b, th + dth / 2); if (Math.abs(x1 - x0) > LAM) continue;
    const tv = Math.exp(-.035 * d), fade = clamp((XW1 - 3 - x) / 12) * clamp((x - XW0 - 2) / 6);
    const a = .8 * tv * fade; if (a < .02) continue;
    // a gas bubble: a dark refracting rim, a clearer (lighter) body that lets the light through, a glint
    c.globalAlpha = a * .55; c.strokeStyle = 'rgb(34,14,3)'; c.lineWidth = 2 * b.r + .5;
    c.beginPath(); c.moveTo(x0, YA + y0); c.lineTo(x1 + .01, YA + y1); c.stroke();
    c.globalAlpha = a * .42; c.strokeStyle = `rgb(${200 + 40 * tv | 0},${120 + 70 * tv | 0},${40 + 40 * tv | 0})`; c.lineWidth = Math.max(.2, 2 * b.r - .6);
    c.beginPath(); c.moveTo(x0, YA + y0); c.lineTo(x1 + .01, YA + y1); c.stroke();
    c.globalAlpha = a * .9; c.fillStyle = 'rgb(255,246,225)';
    c.beginPath(); c.arc(x1 - b.r * .35, YA + y1 - b.r * .4, b.r * .28, 0, TAU); c.fill();
  }
  c.restore();
}

// ---------- oil outside the window: in the intake's slots and in the cut tubing beside the rod ----------
const SMB = {};
function smallShader(key, box, M, fn) {
  if (!SMB[key]) { const w = M.w, h = M.h, cv = document.createElement('canvas'); cv.width = w; cv.height = h; SMB[key] = { cv, g: cv.getContext('2d'), im: null, w, h }; SMB[key].im = SMB[key].g.createImageData(w, h); }
  const B = SMB[key], d = B.im.data, sx = (box[2] - box[0]) / B.w, sy = (box[3] - box[1]) / B.h;
  for (let py = 0, i = 0; py < B.h; py++) for (let px = 0; px < B.w; px++, i += 4) {
    const m = M.d[i] / 255; if (m < .01) { d[i + 3] = 0; continue; }
    const a = fn(box[0] + (px + .5) * sx, box[1] + (py + .5) * sy); d[i] = PR; d[i + 1] = PG; d[i + 2] = PB; d[i + 3] = 255 * m * a;
  }
  B.g.putImageData(B.im, 0, 0); return B;
}
function outsideOil(c, T) {
  const ain = smooth((T - T_IN) / .8);
  if (ain > 0) {
    const dr = 4 * (T - T_IN) + .3 * LAM * theta(T) / PI;   // drawn in once the rotor turns
    const B = smallShader('slots', GEO.SLOTS, MSL, (x, y) => {
      // seen through a slot: the oil inside the intake, drifting up the pump; the tube is round, so the rows near
      // its top and bottom are seen at a slant (less oil in view, darker)
      const n = nz((x - dr) * .9, y * 1.4) * .7 + .3 * nz((x - 1.3 * dr) * 2.2, y * 2.4 + 70);
      const a = ain * clamp((ain * 1.25 - .25) * 2 + (nz(x * .7, y * .7) - .5));   // seeps in unevenly
      const cy = clamp((y - 474) / 46, -1, 1), face = Math.sqrt(1 - cy * cy);
      oilMix(8, 8, 9, 14 + 22 * face, (.38 + .3 * n) * (.55 + .45 * face) * (1.05 - .25 * cy), 1); PR = OR_; PG = OG_; PB = OB_;
      return a * .94;
    });
    c.drawImage(B.cv, GEO.SLOTS[0], GEO.SLOTS[1], GEO.SLOTS[2] - GEO.SLOTS[0], GEO.SLOTS[3] - GEO.SLOTS[1]);
  }
  const xu = upFront(T), ft = LAM * theta(T) / PI * QA / AREAS[2][1];
  if (xu > X_TB - 30) {
    const B = smallShader('tub', GEO.TUB, MTU, (x, y) => {
      const f = clamp((xu + 10 * (nz(y * .7 + 50, T * 2.5) - .5) - x) * .5 + .5);
      // the tubing's bore beside the rod: the oil is as thick as the bore is deep there
      const yy = y - 479.5, dep = Math.sqrt(Math.max(0, 29 * 29 - yy * yy));
      const n = nz((x - ft) * .8, y * 1.6 + 20) * .65 + .35 * nz((x - ft) * 1.9, y * 3 + 5);
      const lam = clamp(.4 + .9 * yy / 29 * .6);
      oilMix(30 * (.4 + lam), 31 * (.4 + lam), 33 * (.4 + lam), dep, .75 + .45 * n, 1); PR = OR_; PG = OG_; PB = OB_;
      return f;
    });
    c.drawImage(B.cv, GEO.TUB[0], GEO.TUB[1], GEO.TUB[2] - GEO.TUB[0], GEO.TUB[3] - GEO.TUB[1]);
  }
}

// ---------- a picture with its edges carried on outwards (soft, from a small copy), so a turned or pulled-back
// camera never shows where the picture ends ----------
const EXTC = new Map();
function drawExt(g, im, w, h, E = 4000) {
  let m = EXTC.get(im);
  if (!m) { m = document.createElement('canvas'); m.width = Math.max(4, im.width >> 4); m.height = Math.max(4, im.height >> 4); const mg = m.getContext('2d'); mg.imageSmoothingQuality = 'high'; mg.drawImage(im, 0, 0, m.width, m.height); EXTC.set(im, m); }
  const mw = m.width, mh = m.height, o = 2;
  g.drawImage(m, 0, 1, 1, mh - 2, -E, 0, E + o, h);  g.drawImage(m, mw - 1, 1, 1, mh - 2, w - o, 0, E + o, h);
  g.drawImage(m, 1, 0, mw - 2, 1, 0, -E, w, E + o);  g.drawImage(m, 1, mh - 1, mw - 2, 1, 0, h - o, w, E + o);
  g.drawImage(m, 0, 0, 1, 1, -E, -E, E + o, E + o); g.drawImage(m, mw - 1, 0, 1, 1, w - o, -E, E + o, E + o);
  g.drawImage(m, 0, mh - 1, 1, 1, -E, h - o, E + o, E + o); g.drawImage(m, mw - 1, mh - 1, 1, 1, w - o, h - o, E + o, E + o);
  g.drawImage(im, 0, 0, w, h);
}

// ---------- the pump at moment T, camera cam {cx, cy, s}, on a VW x VH canvas ----------
const wipeX = T => 1e9;                  // the cut is open
function drawPump(c, T, cam) {
  c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.filter = 'none';
  c.fillStyle = '#121213'; c.fillRect(0, 0, VW, VH);
  const tf = [cam.s, 0, 0, cam.s, VW / 2 - cam.cx * cam.s, VH / 2 - cam.cy * cam.s];
  c.setTransform(...tf); drawExt(c, A.open2x, IW, IH);
  outsideOil(c, T);
  interior(c, cam, T);
  c.setTransform(...tf);
  bolt(c, T);
  bubbles(c, T);
  c.setTransform(1, 0, 0, 1, 0, 0);
}

// ---------- set-up ----------
const load = (k, src) => new Promise((res, rej) => { const i = new Image(); i.onload = () => { A[k] = i; res(); }; i.onerror = () => rej(new Error('missing ' + src)); i.src = src; });
const U_LO = (XW0 - 1.5 * LAM - XP) / LAM;   // bubbles ride in a band 8 pitches long that starts below the window
async function initPump() {
  await Promise.all(['open2x', 'rotor_tile', 'head_prof', 'shaft_prof', 'bolt', 'slots', 'tubing', 'noise'].map(k => load(k, 'assets/' + k + '.png')));
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; return [c, x]; };
  [scr, scrx] = mk(2400, 2400);
  TILE = pixels(A.rotor_tile); HEADP = pixels(A.head_prof); SHAFTP = pixels(A.shaft_prof); NOISE = pixels(A.noise);
  MSL = pixels(A.slots); MTU = pixels(A.tubing);
  // bubbles: placed in the cavities (inside the slot, clear of the rotor)
  const Rn = rng(17);
  for (let k = 0; k < 2000 && BUB.length < 300; k++) {
    const u = Rn() * 8, ps = PI * u, ac = 2 * E * Math.cos(ps), br = .6 + Rn() * Rn() * 1.5;
    const a = (Rn() * 2 - 1) * (2 * E + R), b = (Rn() * 2 - 1) * R;
    const dseg = Math.hypot(Math.max(0, Math.abs(a) - 2 * E), b);
    if (dseg > R - 1 - br) continue;
    if (Math.hypot(a - ac, b) < R + 1 + br) continue;
    BUB.push({ u, a, b, r: br, pl: a > ac });
  }
}
