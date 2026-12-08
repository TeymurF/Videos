// ---------- 9. stage after stage, toe to heel; the plugs drilled out; the well flows back ----------
// The well picture again, with the production casing cut open along its length (its front half taken away) from just
// below the last casing shoe, round the bend and along the lateral to the float collar, so that what is inside shows.
// Fifty stages of four clusters, the first at the toe; the two at the toe are done as the shot opens (the one just
// shown was the second). Each next one: a plug is pumped down and set against the last stage, the clusters are shot,
// the ball comes down onto the plug's seat, and the stage is pumped: four fractures grow up and down from the well
// (seen edge on, as thin vertical lines: they run across the well, far into and out of the picture), fill with sand
// from the bottom up, and close onto it above. Faster and faster, toe to heel. Then coiled tubing with a motor and a
// mill runs in and mills the plugs out, heel to toe, the returns carrying the bits back; it comes out, and the well
// flows: the frac water first, then oil and gas, from the rock along the fractures into the casing, along it to the
// heel and up. In the lateral the flow is slow at the toe and fast at the heel (every cluster adds to it).
// prep_stages.py measured the path and the painted pipe's edges along it.
const C9 = {};
const T9 = { s3: .95, sweep: 3.6, ctA: 4.78, ctB: 6.72, outA: 6.95, outB: 8.35, flow: 7.55, oil: 9.25 };
const NST9 = 50, XT9 = 1060, XH9 = 362, LS9 = (XT9 - XH9) / NST9;
const CL9 = [5.0, 7.3, 9.6, 11.9];          // the clusters, heel-ward of the stage's toe end (picture px; ~9 m apart)
const PLH9 = 1.3, BALL9 = 1.8;               // the plug's half-length; the ball's radius (diameters are not to scale)
const VF9 = 300;                             // the flow back at the heel and above it (picture px/s)

// ---------- the path: arc length s (1 px steps) from the cut's upper end; + side = outer (left in the vertical, down along the lateral)
let PX9 = 0, PY9 = 0, PNX9 = 0, PNY9 = 0, PEM9 = 0, PEP9 = 0, PEMS9 = 0, PEPS9 = 0;
function at9(s) {
  const P = C9.P, j = clamp(s, 0, C9.N - 1.0001), i = Math.floor(j), w = j - i, a = P[i], b = P[i + 1];
  PX9 = a[0] + (b[0] - a[0]) * w; PY9 = a[1] + (b[1] - a[1]) * w; PNX9 = a[2] + (b[2] - a[2]) * w; PNY9 = a[3] + (b[3] - a[3]) * w;
  PEM9 = a[4] + (b[4] - a[4]) * w; PEP9 = a[5] + (b[5] - a[5]) * w;
  const S = C9.Ps; if (S) { PEMS9 = S[i][0] + (S[i + 1][0] - S[i][0]) * w; PEPS9 = S[i][1] + (S[i + 1][1] - S[i][1]) * w; }
}
const wall9 = (em, ep) => .075 * (ep - em);                      // the steel's thickness in the cut
const sOfX9 = x => C9.sHeel + (x - C9.heelX);                    // along the lateral
// a point across the bore at s: u = 0 at the inner (upper) wall, 1 at the outer (lower)
function bore9(s, u) { at9(s); const w = wall9(PEM9, PEP9), d = PEM9 + w + u * (PEP9 - PEM9 - 2 * w); return [PX9 + PNX9 * d, PY9 + PNY9 * d]; }
// the painted pipe's top and bottom edges, and the bore's, along the lateral
function edges9(x) { at9(sOfX9(x)); const w = wall9(PEM9, PEP9); return { yt: PY9 + PEM9, yb: PY9 + PEP9, it: PY9 + PEM9 + w, ib: PY9 + PEP9 - w }; }

// ---------- the stages ----------
const bT9 = k => XT9 - (k - 1) * LS9;        // stage k's toe end (k = 1 at the toe); its plug sits on it
// the time from one stage's pumping start to the next's: 0.75 s for the first shown, shrinking geometrically to a floor
const dTau9 = k => k >= NST9 ? .3 : .045 + .705 * Math.pow(.525, k - 3);
const TAU9 = [];
function tau9(k) { return k <= 2 ? -99 : TAU9[k]; }   // stage k's pumping starts
// a stage's steps before its pumping (P: the time they have): the plug comes down on the cable with the guns and is
// set, the clusters are shot, the guns come out, the ball comes down onto the plug's seat. The first one shown has
// longer (it starts as the shot opens). Then the fractures grow, fill with sand from the bottom up, and close.
function stage9(k) {
  const t = tau9(k), dn = dTau9(k);
  const G = clamp(.42 * dn, .1, .3), S = Math.max(.18, .6 * dn), Cl = clamp(.5 * dn, .15, .4);
  if (k === 3) return { t, G, S, Cl, P: 1.1, plugA: -.15, plugB: .3, perf: .42, outA: .5, outB: .76, ballA: .64, ballB: .9, ts: 1 };
  const P = .45 * dTau9(k - 1);
  return { t, G, S, Cl, P, plugA: t - P, plugB: t - .62 * P, perf: t - .52 * P, outA: t - .47 * P, outB: t - .3 * P, ballA: t - .3 * P, ballB: t - .04 * P, ts: clamp((P - .12) / .13) };
}
// where stage k's plug, its tools and its ball are (picture x of the plug's centre / the ball's), against time: the plug
// and the tools come down together on the cable (fast, slowing to a stop), the tools go back out (from rest,
// accelerating), the ball is pumped down and lands on the seat
const runIn9 = k => k === 3 ? 360 : Math.min(360, 1600 * (C9.st[k].plugB - C9.st[k].plugA));
function plugX9(k, t) { const st = C9.st[k], u = clamp((t - st.plugA) / (st.plugB - st.plugA)); return bT9(k) - runIn9(k) * Math.pow(1 - u, 2.4); }
function toolX9(k, t) { const st = C9.st[k]; return t < st.outA ? plugX9(k, t) : bT9(k) - 420 * Math.pow(clamp((t - st.outA) / (st.outB - st.outA)), 2.2); }
function ballX9(k, t) {
  const st = C9.st[k], u = clamp((t - st.ballA) / (st.ballB - st.ballA)), D = k === 3 ? 330 : Math.min(330, 1500 * (st.ballB - st.ballA));
  return bT9(k) - PLH9 - BALL9 + .8 - D * Math.pow(1 - u, 1.35);
}
// how fast the fastest thing inside moves (picture px/s), for the motion blur
function objV9(t) {
  const h = 1 / 240, d = f => Math.abs(f(t + h) - f(t - h)) / (2 * h);
  let v = d(ctS9);
  for (let k = 3; k <= NST9; k++) {
    const st = C9.st[k]; if (t < st.plugA - .02 || t > st.ballB + .02) continue;
    v = Math.max(v, d(u => plugX9(k, u)), st.ts > 0 ? d(u => toolX9(k, u)) : 0, d(u => ballX9(k, u)));
  }
  return v;
}
// the coiled tubing's mill: where its face is (arc length), run in to the last plug, back out and up
function ctS9(t) {
  const sA = -60, sB = sOfX9(bT9(2) + PLH9 + .6), sOut = -140;
  if (t <= T9.ctA) return sA;
  if (t <= T9.ctB) {    // in at a steady pace, easing to a stop at the toe
    const u = (t - T9.ctA) / (T9.ctB - T9.ctA), e = u < .78 ? u / .78 * .86 : .86 + .14 * (1 - Math.pow(1 - (u - .78) / .22, 2));
    return lerp(sA, sB, e);
  }
  if (t <= T9.outA) return sB;
  return lerp(sB, sOut, S5((t - T9.outA) / (T9.outB - T9.outA)));
}
// how far the mill has gone (the plugs behind it are gone)
const millMax9 = t => ctS9(Math.min(t, T9.ctB));
// the oil coming from the rock (0..1); the flow's speed, ramped up as the well is opened
const oil9 = t => smooth((t - T9.oil) / 1.15);
const ramp9 = t => smooth((t - T9.flow) / .7);
// the flow's clock: integral of the ramp (so the particles start moving smoothly)
function fclock9(t) { if (t <= T9.flow) return 0; const a = Math.min(t - T9.flow, .7), u = a / .7; return .7 * (u * u * u - u * u * u * u / 2) + Math.max(0, t - T9.flow - .7); }
// travel time (at full flow) from arc length s up to the cut's upper end: the speed is VF9 above the heel and falls
// along the lateral in proportion to the clusters still ahead of it (to nothing at the float collar)
function theta9(s) {
  if (s <= C9.sHeel) return s / VF9;
  const D = C9.xEndF - C9.heelX, x = Math.min(C9.heelX + (s - C9.sHeel), C9.xEndF - .5);
  return C9.sHeel / VF9 + D / VF9 * Math.log(D / (C9.xEndF - x));
}
function thetaInv9(th) {
  if (th <= C9.sHeel / VF9) return th * VF9;
  const D = C9.xEndF - C9.heelX; return C9.sHeel + D * (1 - Math.exp(-(th - C9.sHeel / VF9) * VF9 / D));
}

INIT_HOOKS.push(() => {
  if (!G.stages || !A.well) return;
  const gs = G.stages, gw = G.well;
  C9.P = gs.path; C9.N = gs.path.length; C9.sHeel = gs.sHeel; C9.sBend = gs.sBend; C9.heelX = gw.bc[0]; C9.xEndF = gs.xEnd + 2;
  C9.sEnd = C9.N - 1;
  // the edges smoothed along the path (over 40 px), for the tubing: it does not follow the steps in the painted pipe
  C9.Ps = C9.P.map((_, i) => { let a = 0, b = 0, n = 0; for (let j = Math.max(0, i - 20); j <= Math.min(C9.N - 1, i + 20); j++) { a += C9.P[j][4]; b += C9.P[j][5]; n++; } return [a / n, b / n]; });
  TAU9[3] = T9.s3; for (let k = 4; k <= NST9; k++) TAU9[k] = TAU9[k - 1] + dTau9(k - 1);
  // the fractures
  const R = rng(909); C9.fr = [];
  for (let k = 1; k <= NST9; k++) {
    const fk = .85 + .3 * R(), st = stage9(k);
    for (let i = 0; i < 4; i++) {
      const x = bT9(k) - CL9[i], e = edges9(x), sh = i === 1 || i === 2 ? .74 : 1;      // the inner ones grow less (stress shadow)
      const hu = (13 + 15 * R()) * fk * sh * (.9 + .2 * R()), hd = (14 + 16 * R()) * fk * sh * (.9 + .2 * R());
      const yTop = e.yt - hu, yBot = e.yb + hd, bank = e.yt - (-1.5 + 9 * R());       // the sand's top: about the pipe's top
      const lean = (R() - .5) * .024, ph = R() * 100, wob = [];   // nearly straight: a slight lean, a gentle waver
      for (let y = Math.floor(yTop) - 1; y <= yBot + 1; y += 1.5) wob.push(lean * (y - e.yt) + .16 * Math.sin(y * .15 + ph) + .07 * Math.sin(y * .53 + ph * 1.7));
      C9.fr.push({ k, i, x, yTop, yBot, yT: e.yt, yB: e.yb, bank, wob, wy0: Math.floor(yTop) - 1, st, R: R(), ph: R() * TAU });
    }
  }
  C9.st = []; for (let k = 1; k <= NST9; k++) C9.st[k] = stage9(k);
  // the bits milled off each plug
  C9.deb = [];
  for (let k = 2; k <= NST9; k++) for (let j = 0; j < 9; j++) C9.deb.push({ k, u: .08 + .55 * R(), v: .75 + .5 * R(), d: R() * 2.5, col: R() < .4 ? '#2a2a2c' : R() < .7 ? '#6f7478' : '#a7a196', w: .5 + .6 * R() });
  // the flow while the stages are pumped (down the casing to the stage being pumped)
  C9.pump = []; for (let i = 0; i < 90; i++) C9.pump.push({ ph: R(), u: .12 + .76 * R(), v: .8 + .4 * R(), w: R() });
  // the flow back: tracers in the casing, each released at a cluster, as many from each as the time it takes to come up
  C9.fl = []; const cl = C9.fr.filter(f => true);
  const per = cl.map(f => theta9(sOfX9(f.x)) + .25), tot = per.reduce((a, b) => a + b, 0);
  for (let i = 0; i < 460; i++) {
    let r = R() * tot, j = 0; while (r > per[j] && j < per.length - 1) r -= per[j++];
    C9.fl.push({ f: cl[j], th0: theta9(sOfX9(cl[j].x)), P: per[j], ph: R(), u: .1 + .8 * R(), r: R(), r2: R(), r3: R(), w: R() });
  }
  // gas: bubbles that come with the oil, faster than the liquid, along the top of the lateral; growing as they rise
  C9.gas = []; for (let i = 0; i < 170; i++) { let r = R() * tot, j = 0; while (r > per[j] && j < per.length - 1) r -= per[j++]; C9.gas.push({ f: cl[j], th0: theta9(sOfX9(cl[j].x)), P: per[j] / 1.35, ph: R(), u: .06 + .22 * R(), r: R(), sz: .6 + .5 * R() }); }
  // in the fractures: water, then oil, coming in along them to the well
  C9.ff = []; for (const f of C9.fr) for (let j = 0; j < 3; j++) C9.ff.push({ f, up: j === 2 && R() < .5, ph: R(), P: .9 + .7 * R(), r: R(), off: (R() - .5) * .3 });
  buildCut9();
  C9.ok = true;
  TL.stages = { perf: C9.st.filter((s, k) => k >= 3).map(s => SC.stages[0] + s.perf), frac: C9.st.filter((s, k) => k >= 3).map(s => SC.stages[0] + s.t),
    mill: [SC.stages[0] + T9.ctA, SC.stages[0] + T9.ctB], out: SC.stages[0] + T9.outA, flow: SC.stages[0] + T9.flow, oil: SC.stages[0] + T9.oil };
});

// ---------- the cut: the bore's far wall (behind what is inside) and the steel's cut faces (in front), drawn once ----------
const CUTBOX9 = [190, 612, 1070, 912], CUTK9 = 4;
function sd9(x, y) {   // a picture point's arc length and offset from the path
  const g = G.well, BCX = g.bc[0], BCY = g.bc[1];
  if (x >= BCX) return [C9.sHeel + (x - BCX), y - g.yc];
  if (y <= BCY) return [y - G.stages.y0, g.xv - x];
  const dx = x - BCX, dy = y - BCY;
  return [C9.sBend + (Math.PI - Math.atan2(dy, dx)) * g.R, Math.hypot(dx, dy) - g.R];
}
function buildCut9() {
  const [x0, y0, x1, y1] = CUTBOX9, k = CUTK9, w = (x1 - x0) * k, h = (y1 - y0) * k;
  const mk = () => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; return cv; };
  const bg = mk(), fg = mk(), bx = bg.getContext('2d'), fx = fg.getContext('2d'), bi = bx.createImageData(w, h), fi = fx.createImageData(w, h);
  const B = bi.data, F = fi.data;
  // the far wall, top to bottom (water-filled, as in the block's cut): in the shadow of the upper cut edge, lit a
  // little below the middle
  const stops = [[0, [5, 11, 15]], [.16, [8, 20, 26]], [.5, [22, 48, 59]], [.64, [29, 59, 71]], [.86, [16, 35, 44]], [1, [9, 21, 27]]];
  const grad = u => { u = clamp(u); let i = 1; while (i < stops.length - 1 && u > stops[i][0]) i++; const [ua, ca] = stops[i - 1], [ub, cb] = stops[i], q = (u - ua) / (ub - ua); return [lerp(ca[0], cb[0], q), lerp(ca[1], cb[1], q), lerp(ca[2], cb[2], q)]; };
  for (let py = 0; py < h; py++) for (let px = 0; px < w; px++) {
    const x = x0 + (px + .5) / k, y = y0 + (py + .5) / k, [s, d] = sd9(x, y);
    if (s < -1 || s > C9.sEnd + 1) continue;
    at9(s); const em = PEM9, ep = PEP9, wt = wall9(em, ep), M = .3;
    if (d < em - M - .6 || d > ep + M + .6) continue;
    // coverage (anti-aliased) of the cut region across and along
    const cov = clamp((d - (em - M)) * k + .5) * clamp((ep + M - d) * k + .5) * clamp(s * k + .5) * clamp((C9.sEnd - s) * k + .5);
    if (cov <= 0) continue;
    const i = (py * w + px) * 4;
    // the far wall: its gradient, a faint grain along the pipe
    ns(s * .35 + 7, d * 3.1); const gr = 1 + (SH - .5) * .16;
    const [r, g, b] = grad((d - em - wt) / (ep - em - 2 * wt));
    B[i] = r * gr; B[i + 1] = g * gr; B[i + 2] = b * gr; B[i + 3] = 255 * cov;
    // the cut faces of the steel: flat, facing us, lit evenly; a dark line either side of each
    const inTop = d < em + wt, inBot = d > ep - wt;
    if (inTop || inBot) {
      const e0 = inTop ? em - M : ep - wt, e1 = inTop ? em + wt : ep + M, q = (d - e0) / (e1 - e0);
      ns(s * 1.7 + 3, d * 9 + 11); const v = 156 + (SH - .5) * 26 - 40 * Math.max(0, 1 - Math.min(q, 1 - q) * (e1 - e0) * 2.6);
      const a = cov * clamp(Math.min(d - e0, e1 - d) * k + .5);
      F[i] = v * .96; F[i + 1] = v; F[i + 2] = v * 1.03; F[i + 3] = 255 * Math.max(a, 0);
    } else if (d < em + wt + 1.4) {   // the upper edge's shadow on what is inside
      const q = (d - em - wt) / 1.4; F[i] = 0; F[i + 1] = 0; F[i + 2] = 0; F[i + 3] = 255 * .42 * (1 - q) * (1 - q) * cov;
    }
  }
  bx.putImageData(bi, 0, 0); fx.putImageData(fi, 0, 0);
  // the cut's two ends, across the pipe: a lit edge and a dark line beyond it
  fx.setTransform(k, 0, 0, k, -x0 * k, -y0 * k); fx.lineCap = 'butt';
  for (const [s, dir] of [[0, -1], [C9.sEnd, 1]]) {
    at9(s); const tgx = s === 0 ? 0 : 1, tgy = s === 0 ? 1 : 0;   // the path's direction: down the vertical at the top end, along the lateral at the toe
    for (const [off, col, lw] of [[dir * .55, 'rgba(0,0,0,.6)', .8], [0, 'rgba(214,220,224,.75)', .42]]) {
      fx.strokeStyle = col; fx.lineWidth = lw; fx.beginPath();
      fx.moveTo(PX9 + PNX9 * (PEM9 - .3) + tgx * off, PY9 + PNY9 * (PEM9 - .3) + tgy * off); fx.lineTo(PX9 + PNX9 * (PEP9 + .3) + tgx * off, PY9 + PNY9 * (PEP9 + .3) + tgy * off); fx.stroke();
    }
  }
  C9.bg = bg; C9.fg = fg;
  // the bore (between the steel's inner faces), for clipping what is inside
  const p = new Path2D(), n = C9.N, pt = (s, top) => { at9(s); const wt = wall9(PEM9, PEP9), d = top ? PEM9 + wt : PEP9 - wt; return [PX9 + PNX9 * d, PY9 + PNY9 * d]; };
  for (let s = 0; s <= n - 1; s += 1) { const [x, y] = pt(s, true); s ? p.lineTo(x, y) : p.moveTo(x, y); }
  for (let s = n - 1; s >= 0; s -= 1) { const [x, y] = pt(s, false); p.lineTo(x, y); }
  p.closePath(); C9.boreP = p;
}

// ---------- the fractures ----------
function fracState9(f, t) {
  const st = f.st;
  if (f.k <= 2) return { g: 1, sand: 1, cl: 1, glow: 0 };
  const a = t - st.t; if (a <= 0) return null;
  const g = Math.pow(clamp(a / st.G), .5);
  return { g, sand: smooth((a - .35 * st.G) / (st.S - .35 * st.G)), cl: smooth((a - st.S) / st.Cl), glow: 1 - smooth((a - st.G * .6) / (st.G * .9 + .1)) };
}
// the crack's half-width along it (the aperture, drawn far wider than it is), and its outline as a polygon between ya and yb
function fracPoly9(c, f, ya, yb, hw) {
  const ym = (f.yTop + f.yBot) / 2, hh = (f.yBot - f.yTop) / 2, step = 1.5;
  const xo = y => { const j = (y - f.wy0) / step, i = clamp(Math.floor(j), 0, f.wob.length - 2), q = j - i; return f.x + f.wob[i] + (f.wob[i + 1] - f.wob[i]) * q; };
  const half = y => hw * Math.sqrt(Math.max(0, 1 - Math.pow((y - ym) / hh, 2))) + .06;
  c.beginPath();
  const n = Math.max(2, Math.ceil((yb - ya) / step));
  for (let j = 0; j <= n; j++) { const y = ya + (yb - ya) * j / n; c.lineTo(xo(y) - half(y), y); }
  for (let j = n; j >= 0; j--) { const y = ya + (yb - ya) * j / n; c.lineTo(xo(y) + half(y), y); }
  c.closePath();
}
function drawFracs9(c, t) {
  const sTop = 'rgb(214,170,98)';
  for (const f of C9.fr) {
    const S = fracState9(f, t); if (!S) continue;
    const top = lerp(f.yT, f.yTop, S.g), bot = lerp(f.yB, f.yBot, S.g);
    const sandTop = Math.max(top, lerp(f.yBot, f.bank, S.sand));           // the sand, from the bottom up
    // the glow of the water rushing in while it grows
    if (S.glow > 0) { c.globalAlpha = .15 * S.glow; c.fillStyle = '#cfeaff'; fracPoly9(c, f, top, bot, 1.05); c.fill(); }
    // above the sand: open with water, then closed to a hairline
    if (sandTop > top + .2) {
      const wOpen = .5, w = lerp(wOpen, .16, S.cl);
      c.globalAlpha = lerp(.85, .55, S.cl); c.fillStyle = `rgb(${lerp(188, 18, S.cl) | 0},${lerp(226, 14, S.cl) | 0},${lerp(244, 10, S.cl) | 0})`;
      fracPoly9(c, f, top, Math.min(sandTop + .5, bot), w); c.fill();
    }
    // the sand: a dark rim, the grains' colour inside
    if (bot > sandTop) {
      c.globalAlpha = .55; c.fillStyle = '#120d08'; fracPoly9(c, f, sandTop, bot, .62); c.fill();
      c.globalAlpha = .95; c.fillStyle = sTop; fracPoly9(c, f, sandTop, bot, .42); c.fill();
    }
  }
  c.globalAlpha = 1;
}
// the flow in the fractures, to the well: water first, then oil
function drawFracFlow9(c, t) {
  const fc = fclock9(t); if (fc <= 0) return;
  const ra = ramp9(t);
  for (const p of C9.ff) {
    const f = p.f, age = ((fc / p.P + p.ph) % 1);
    const yEdge = p.up ? f.yT : f.yB, yFar = p.up ? Math.max(f.yTop + 2, f.bank - 4) : f.yBot - 1.5;
    if (Math.abs(yFar - yEdge) < 2) continue;
    const y = lerp(yFar, yEdge, Math.pow(age, 1.7)), x = f.x + p.off;
    const tEm = t - (1 - age) * p.P * .6, oil = p.r < oil9(tEm);
    c.globalAlpha = ra * clamp(age * 6) * clamp((1 - age) * 10) * (oil ? .95 : .8);
    c.fillStyle = oil ? (p.r < .5 ? '#e0a040' : '#b8741e') : '#cdeeff';
    c.beginPath(); c.arc(x, y, oil ? .55 : .45, 0, TAU); c.fill();
  }
  c.globalAlpha = 1;
}

// ---------- inside the casing ----------
// a plug, set across the bore (seen whole, inside the cut casing), with its ball on the seat on its heel side; drawn
// short (the bore is drawn ~100 times too wide). Cut away on the heel side of `mx` as the mill goes through it.
function drawPlug9(c, x, ballX, mx, alpha = 1) {
  const e = edges9(x), top = e.it + .05, bot = e.ib - .05, hh = bot - top;
  c.save(); c.globalAlpha = alpha;
  if (mx > -1e8) { c.beginPath(); c.rect(mx, top - 5, 60, hh + 10); c.clip(); }
  // the body: a cylinder (lit from above), the slips at either end, the rubber element in the middle
  const gr = c.createLinearGradient(0, top, 0, bot);
  gr.addColorStop(0, '#454b50'); gr.addColorStop(.2, '#aab2b7'); gr.addColorStop(.36, '#dfe5e8'); gr.addColorStop(.7, '#7a838a'); gr.addColorStop(1, '#353a3e');
  c.fillStyle = gr; c.fillRect(x - PLH9, top, 2 * PLH9, hh);
  const ge = c.createLinearGradient(0, top, 0, bot);
  ge.addColorStop(0, '#111113'); ge.addColorStop(.3, '#4a4b4f'); ge.addColorStop(.45, '#2d2e31'); ge.addColorStop(1, '#0e0e0f');
  c.fillStyle = ge; c.fillRect(x - .4, top - .05, .85, hh + .1);
  c.fillStyle = 'rgba(30,33,36,.55)';    // the slips' teeth
  for (const sx of [x - PLH9 + .3, x - PLH9 + .65, x + PLH9 - .65, x + PLH9 - .3]) c.fillRect(sx - .05, top + .3, .1, hh - .6);
  c.strokeStyle = 'rgba(0,0,0,.5)'; c.lineWidth = .14; c.strokeRect(x - PLH9, top, 2 * PLH9, hh);
  // the ball
  if (ballX != null) {
    const yb = (top + bot) / 2, r = BALL9, g2 = c.createRadialGradient(ballX - r * .35, yb - r * .4, r * .1, ballX, yb, r);
    g2.addColorStop(0, '#c4c8cb'); g2.addColorStop(.35, '#7b8085'); g2.addColorStop(.85, '#3a3d40'); g2.addColorStop(1, '#1e2022');
    c.fillStyle = g2; c.beginPath(); c.arc(ballX, yb, r, 0, TAU); c.fill();
  }
  c.restore();
}
// a tube along the path between arc lengths sa and sb (sa < sb), its centre offset across the bore by off(s) (0..1)
// and its radius rad(s) (picture px): shaded as a lit cylinder by stripes
function tubeAlong9(c, sa, sb, off, rad, stripes) {
  if (sb <= sa) return;
  const step = 1.5, pts = [];
  for (let s = sa; ; s += step) { const ss = Math.min(s, sb); at9(ss); const wt = wall9(PEMS9, PEPS9), d = PEMS9 + wt + off(ss) * (PEPS9 - PEMS9 - 2 * wt); pts.push([PX9 + PNX9 * d, PY9 + PNY9 * d, PNX9, PNY9, rad(ss)]); if (ss >= sb) break; }
  c.lineCap = 'butt'; c.lineJoin = 'round';
  for (const [o, wf, col] of stripes) {
    c.strokeStyle = col; c.beginPath();
    let lw = 0;
    for (const [x, y, nx, ny, r] of pts) { c.lineTo(x + nx * o * r, y + ny * o * r); lw += r; }
    c.lineWidth = 2 * wf * lw / pts.length; c.stroke();
  }
}
const CTSTRIPES9 = [[0, 1, '#3c4246'], [-.12, .78, '#6e767c'], [-.3, .42, '#a3abb0'], [-.4, .16, '#dfe4e7'], [.55, .3, '#2a2e31']];
function drawCT9(c, t) {
  const sh = ctS9(t); if (sh <= 0) return;
  const bw = s => { at9(s); return PEPS9 - PEMS9 - 2 * wall9(PEMS9, PEPS9); };
  // the tubing lies on the low side along the lateral and the bend's outer wall; centred in the vertical
  const offCT = s => { const q = smooth((s - C9.sBend + 10) / 60); return lerp(.5, .73, q); };
  const rCT = s => .25 * bw(s);
  const sMot = sh - 12.4, sMill = sh - 2.4;
  tubeAlong9(c, -10, sMot - 1, offCT, rCT, CTSTRIPES9);
  // the crossover from the tubing to the motor: a short taper (drawn as a slim tube)
  tubeAlong9(c, sMot - 1.2, sMot + .1, s => lerp(offCT(s), .5, (s - sMot + 1.2) / 1.3), s => lerp(rCT(s), .3 * bw(s), (s - sMot + 1.2) / 1.3), CTSTRIPES9);
  // the motor (a positive-displacement motor turns the mill with the fluid pumped down the tubing)
  tubeAlong9(c, sMot, sMill, () => .5, s => .33 * bw(s), [[0, 1, '#2f3438'], [-.15, .74, '#575f65'], [-.33, .36, '#8f989e'], [-.42, .12, '#c9d0d4'], [.6, .26, '#1c1f22']]);
  // the mill: nearly the bore's size, its face dressed with carbide
  tubeAlong9(c, sMill, sh, () => .5, s => .47 * bw(s), [[0, 1, '#4b4f52'], [-.2, .6, '#8a8f93'], [-.38, .22, '#c3c8cb']]);
  at9(sh); const wt = wall9(PEM9, PEP9), d0 = PEM9 + wt + .03 * (PEP9 - PEM9 - 2 * wt), d1 = PEP9 - wt - .03 * (PEP9 - PEM9 - 2 * wt), tx = PNY9, ty = -PNX9;
  // the face (its tangent is along the path)
  c.strokeStyle = '#141516'; c.lineWidth = .55; c.beginPath(); c.moveTo(PX9 + PNX9 * d0 - tx * .25, PY9 + PNY9 * d0 - ty * .25); c.lineTo(PX9 + PNX9 * d1 - tx * .25, PY9 + PNY9 * d1 - ty * .25); c.stroke();
  // it turns: the carbide's glints move round it
  c.fillStyle = 'rgba(235,238,240,.8)';
  for (let j = 0; j < 4; j++) { const ph = (t * 9 + j / 4) % 1, d = lerp(d0, d1, .5 + .45 * Math.sin(ph * TAU)); if (Math.cos(ph * TAU) < 0) continue; c.fillRect(PX9 + PNX9 * d - tx * .9 - .18, PY9 + PNY9 * d - ty * .9 - .18, .36, .36); }
}
// the bits milled off the plugs, carried back to the heel by the returns (pumped down the tubing, back up round it)
function drawDebris9(c, t) {
  if (t < T9.ctA || t > T9.outB + 1) return;
  for (const p of C9.deb) {
    const xp = bT9(p.k), sp = sOfX9(xp - PLH9 - 2 * BALL9), tm = tMill9(sp); if (tm == null || t < tm) continue;
    const age = t - tm, s = sp - 700 * p.v * age - p.d; if (s < C9.sHeel - 80 || age > 1.6) continue;
    const [x, y] = bore9(s, p.u), len = 700 * p.v / 60;
    c.globalAlpha = clamp((1.6 - age) * 3) * .95; c.strokeStyle = p.col; c.lineWidth = p.w; c.lineCap = 'round';
    c.beginPath(); c.moveTo(x, y); c.lineTo(x + len, y); c.stroke();
  }
  c.globalAlpha = 1;
}
// when the mill reached arc length s (null: never)
function tMill9(s) {
  if (s > millMax9(1e9)) return null;
  let a = T9.ctA, b = T9.ctB; for (let i = 0; i < 30; i++) { const m = (a + b) / 2; if (ctS9(m) < s) a = m; else b = m; } return b;
}

// the tools on the cable, as in the casing but drawn short: the setting tool against the plug, the guns across the
// clusters (the charges in their scallops), the cable head, and the cable back along the low side toward the heel
function drawTools9(c, xp, alpha, fired) {
  const e = edges9(xp - 8), yc = (e.it + e.ib) / 2, bw = e.ib - e.it, x0 = xp - PLH9;
  c.save(); c.globalAlpha = alpha;
  const rod = (xa, xb, r) => {
    const g = c.createLinearGradient(0, yc - r, 0, yc + r);
    g.addColorStop(0, '#363b3f'); g.addColorStop(.22, '#959ea4'); g.addColorStop(.38, '#d3dade'); g.addColorStop(.74, '#626b71'); g.addColorStop(1, '#2a2e31');
    c.fillStyle = g; c.fillRect(xa, yc - r, xb - xa, 2 * r);
    c.strokeStyle = 'rgba(0,0,0,.55)'; c.lineWidth = .15; c.beginPath(); c.moveTo(xa, yc - r); c.lineTo(xa, yc + r); c.stroke();
  };
  const yl = e.ib - .07 * bw;
  c.strokeStyle = '#17191b'; c.lineWidth = .13 * bw; c.lineCap = 'round';
  c.beginPath(); c.moveTo(x0 - 13.6, yc); c.bezierCurveTo(x0 - 18.4, yc, x0 - 19.4, yl, x0 - 26.4, yl); c.lineTo(x0 - 900, yl); c.stroke();
  rod(x0 - 13.8, x0 - 11.7, .2 * bw);           // the cable head and the collar locator
  rod(x0 - 11.7, x0 - 2.3, .24 * bw);           // the guns
  rod(x0 - 2.3, x0, .28 * bw);                  // the setting tool
  c.fillStyle = fired ? 'rgba(6,6,7,.9)' : 'rgba(25,27,29,.75)';
  for (const d of CL9) { const x = xp - d; for (const q of [-1, 1]) c.fillRect(x - .32, yc + q * .14 * bw - .12 * bw, .64, .24 * bw); }
  c.restore();
}
function drawInside9(c, t) {
  c.save(); c.clip(C9.boreP);
  // the oil in the casing: its colour over the water's (along the lateral all at once, as every cluster feeds it;
  // up the bend and the vertical as the flow carries it)
  const ol = oil9(t);
  if (ol > 0) {
    c.fillStyle = `rgba(78,44,12,${.82 * ol})`;
    c.fillRect(C9.heelX, 850, 760, 80);
    for (let s = 0; s < C9.sHeel; s += 4) {
      const o = oil9(t - (C9.sHeel - s) / VF9); if (o <= .003) continue;
      const [xa, ya] = bore9(s, -.2), [xb, yb] = bore9(s, 1.2), [xc, yc] = bore9(s + 4.6, 1.2), [xd, yd] = bore9(s + 4.6, -.2);
      c.fillStyle = `rgba(78,44,12,${.82 * o})`; c.beginPath(); c.moveTo(xa, ya); c.lineTo(xb, yb); c.lineTo(xc, yc); c.lineTo(xd, yd); c.closePath(); c.fill();
    }
  }
  // the perforations through the far wall
  c.fillStyle = 'rgba(2,4,5,.9)';
  for (const f of C9.fr) {
    if (f.k > 2 && t < f.st.perf) continue;
    const e = edges9(f.x), h = e.ib - e.it;
    for (const q of [.24, .76]) c.fillRect(f.x - .38, e.it + q * h - .38, .76, .76);
  }
  // pumping: the water going down to the stage being pumped (and pumping the tools down), out through its clusters
  if (t > -.3 && t < T9.ctA) {
    let ka = 3; for (let k = 4; k <= NST9; k++) if (t >= C9.st[k].plugA) ka = k;
    const sa = sOfX9(bT9(ka) - CL9[0]), s0 = C9.sHeel - 90, span = sa - s0, al = smooth((t + .3) / .4) * (1 - smooth((t - 4.75) / .25));
    c.lineCap = 'round';
    for (const p of C9.pump) {
      const s = s0 + ((p.ph + t * 1.6 * p.v) % 1) * (span + 30); if (s > sa) continue;
      const [x, y] = bore9(s, p.u), [x2, y2] = bore9(s - 9 * p.v, p.u);
      c.globalAlpha = .3 * al * clamp((sa - s) / 6); c.strokeStyle = '#d4f0ff'; c.lineWidth = .35 + .3 * p.w;
      c.beginPath(); c.moveTo(x2, y2); c.lineTo(x, y); c.stroke();
    }
    c.globalAlpha = 1;
  }
  // the plugs (each with its ball), until the mill goes through them; the tools that bring them
  const mm = millMax9(t);
  for (let k = 2; k <= NST9; k++) {
    const st = C9.st[k], xp = bT9(k);
    if (k > 2 && t < st.plugA) continue;
    if (mm >= sOfX9(xp + PLH9) + .5) continue;                                   // milled out
    const x = k > 2 ? plugX9(k, t) : xp;
    const bx = k === 2 || t >= st.ballA ? (k > 2 ? ballX9(k, t) : xp - PLH9 - BALL9 + .8) : null;
    const mx = mm > sOfX9(xp - PLH9 - 2 * BALL9) ? C9.heelX + (mm - C9.sHeel) : -1e9;
    drawPlug9(c, x, bx, mx);
    if (k > 2 && st.ts > 0 && t < st.outB) drawTools9(c, toolX9(k, t), st.ts, t >= st.perf);
  }
  drawDebris9(c, t);
  drawCT9(c, t);
  drawFlow9(c, t);
  c.restore();
}
// the flow back: tracers in the casing (water, then oil), gas bubbles
function drawFlow9(c, t) {
  const fc = fclock9(t); if (fc <= 0) return;
  const ra = ramp9(t), al = smooth((t - T9.flow) / .5);
  c.lineCap = 'round';
  for (const p of C9.fl) {
    const age = ((fc + p.ph * p.P) % p.P), th = p.th0 - age; if (th < 0) continue;
    const s = thetaInv9(th), [x, y] = bore9(s, p.u);
    // the speed here, for the streak
    const v = (s <= C9.sHeel ? VF9 : VF9 * (C9.xEndF - (C9.heelX + s - C9.sHeel)) / (C9.xEndF - C9.heelX)) * ra, l = Math.min(7, v / 60) + .2;
    const [x2, y2] = bore9(s + l, p.u);
    const tEm = t - age, oil = p.r < oil9(tEm), deb = !oil && p.r3 < .07 && tEm < T9.flow + 1.2;
    c.globalAlpha = al * clamp(age * 4) * (oil ? .9 : deb ? .9 : .72);
    c.strokeStyle = oil ? (p.r2 < .5 ? '#e3a64a' : '#a86a1c') : deb ? '#5c6064' : '#d4f0ff';
    c.lineWidth = oil ? .55 + .35 * p.w : deb ? .6 : .42 + .35 * p.w;
    c.beginPath(); c.moveTo(x2, y2); c.lineTo(x, y); c.stroke();
  }
  // gas: out of the oil as the pressure drops; it rides along the top of the lateral and rises faster than the liquid
  // in the vertical, growing as it goes up
  for (const p of C9.gas) {
    const age = ((fc * 1.35 + p.ph * p.P) % p.P), th = p.th0 - age; if (th < 0) continue;
    const tEm = t - age / 1.35; if (p.r > oil9(tEm) * .9) continue;
    const s = thetaInv9(th), inLat = s > C9.sHeel, q = smooth((C9.sHeel - s) / 120);
    const u = inLat ? p.u : lerp(p.u, .5 + (p.u - .17) * 1.4, q), [x, y] = bore9(s, u);
    at9(s); const bwid = PEP9 - PEM9, grow = 1 + 1.1 * clamp((C9.sHeel - s) / C9.sHeel), r = p.sz * .11 * bwid * grow;
    c.globalAlpha = al * clamp(age * 3) * .85;
    c.fillStyle = 'rgba(232,242,250,.75)'; c.beginPath();
    if (inLat) c.ellipse(x, y, r * 1.8, r * .8, 0, 0, TAU); else c.arc(x, y, r, 0, TAU);
    c.fill(); c.fillStyle = 'rgba(255,255,255,.9)'; c.beginPath(); c.arc(x - r * .3, y - r * .3, r * .3, 0, TAU); c.fill();
  }
  c.globalAlpha = 1;
}
// in front: the steel's cut faces, the holes shot through them, the charges' flashes
function drawFront9(c, t) {
  const [x0, y0, x1, y1] = CUTBOX9; c.drawImage(C9.fg, x0, y0, x1 - x0, y1 - y0);
  c.fillStyle = '#0a0b0c';
  for (const f of C9.fr) {
    if (f.k > 2 && t < f.st.perf) continue;
    const e = edges9(f.x); c.fillRect(f.x - .3, e.yt - .3, .6, e.it - e.yt + .35); c.fillRect(f.x - .3, e.ib - .05, .6, e.yb - e.ib + .35);
  }
  c.globalCompositeOperation = 'lighter';
  for (let k = 3; k <= NST9; k++) {
    const st = C9.st[k], a = t - st.perf, d = Math.max(.07, .2 * st.P); if (a < 0 || a > d) continue;
    const q = 1 - a / d;
    for (let i = 0; i < 4; i++) { const x = bT9(k) - CL9[i], e = edges9(x); glow(c, x, (e.it + e.ib) / 2, 6.5, 'rgba(255,214,150,1)', .9 * q * q); glow(c, x, (e.it + e.ib) / 2, 2.2, 'rgba(255,250,235,1)', q); }
  }
  c.globalCompositeOperation = 'source-over';
}

// ---------- the camera: at the toe, out to the whole lateral as the stages run to the heel; held, drifting, for the
// drill-out; then back and up to the bend and the vertical as the well flows ----------
const CAM9 = { base: [1010, 875, 4.0], moves: [
  [0.9, 3.0, -267, -43, 2.25 / 4.0],
  [2.8, 7.4, 12, 0, 1.025],
  [7.2, 9.8, -93, -72, 1.9 / (2.25 * 1.025)],
  [9.6, 12.2, -6, -8, 1.03]] };
const cam9 = t => camMoves(CAM9.base, CAM9.moves, t, G.well.pw, G.well.ph);

function drawWorld9(c, t) {
  pic(c, 'well');
  if (CAM.cy - H / 2 / CAM.s < G.well.tree.y + G.well.tree.h) place(c, 'well_tree', G.well.tree);
  drawFracs9(c, t);
  drawFracFlow9(c, t);
  const [x0, y0, x1, y1] = CUTBOX9; c.drawImage(C9.bg, x0, y0, x1 - x0, y1 - y0);
  drawInside9(c, t);
  drawFront9(c, t);
}
function scene_stages(c, t) {
  clear(c, '#0d0c0b');
  if (!C9.ok) return;
  // the coiled tubing's head moves fast: blur it over the shutter
  const sh = 1 / 60, v = objV9(t) * sh * cam9(t).s;
  camBlurDraw(c, cam9, t, (x, ts) => drawWorld9(x, ts), sh, v);
}
function labels_stages(c, t, T) {
  if (!C9.ok) return;
  const t0 = SC.stages[0], toe = G.well.toe, yc = G.well.yc;
  // the head's position, for its label
  const sh = ctS9(t); let hx = 0, hy = 0; if (sh > 0) { const [x, y] = bore9(Math.max(sh - 7, 0), .5); hx = x; hy = y; }
  const e2 = edges9(bT9(3));
  labels(c, T, [
    [t0 + .8, t0 + 2.5, toe - 2, yc - 4, 60, -150, 'Toe'],
    [t0 + 2.7, t0 + 4.4, G.well.heel + 4, yc - 8, 60, -170, 'Heel'],
    [t0 + 1.05, t0 + 2.4, bT9(3), e2.it + 1, -50, -190, 'Plug'],
    ...(sh > C9.sHeel - 10 && t < T9.ctB + .4 ? [[t0 + 5.05, t0 + T9.ctB + .25, hx, hy - 3, 50, -170, 'Coiled tubing + mill']] : []),
    [t0 + 8.1, t0 + 9.75, 520, edges9(520).it + 3, 40, -170, 'Water'],
    [t0 + 9.85, t0 + 11.1, 640, edges9(640).it + 4, 40, -175, 'Oil'],
    [t0 + 10.1, t0 + 11.1, G.well.xv + 1, 690, 90, -60, 'Gas']]);
  // the stage being pumped
  let n = 2; for (let k = 3; k <= NST9; k++) if (t >= C9.st[k].perf) n = k;
  tag(c, T, t0 + .35, t0 + 5.0, 'STAGE', `${n} / ${NST9}`);
  const a = win(t, .3, 10.9, .5); if (a <= 0) return;
  c.save(); c.globalAlpha = a * .85; c.font = font(24, 600); c.textAlign = 'right'; c.textBaseline = 'alphabetic';
  c.fillStyle = 'rgba(0,0,0,.55)'; c.fillText('Diameters not to scale', W - 58, H - 46); c.fillStyle = '#fff'; c.fillText('Diameters not to scale', W - 60, H - 48);
  c.restore();
}
