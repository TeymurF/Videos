// ---------- 6. inside the casing: the tool string pumped down on its cable, the plug set, the clusters perforated ----------
// The casing in cross-section (casing2x.png: one tile two joints long, repeated along x), with the tool string, the frac
// plug and its ball cage rendered from their geometry (tools/prep_toolstring.py). World x is the tile's x carried on
// over whole tiles (the plug's nose, once set, is at C6.XN); world y is the tile's. The far side of the casing faces us;
// the string lies on the low side (the bottom of the bore), in the cut plane.
// Tool coordinates (along the string): 0 at the end of the setting tool's rod; the cable head is at -2056 and the plug's
// nose at +691.4. Plug coordinates: 0 at the top of its ball cage once set.
const C6 = {};
INIT_HOOKS.push(() => {
  if (!G.ts || !G.casing) return;
  const g = G.casing, ts = G.ts, J = g.joints[1] - g.joints[0];
  C6.J = J;
  C6.XN = g.joints[0] + 523.2 + 7 * J;                    // a pipe joint falls between the plug's cage and its collar
  C6.axis = (g.idTop + g.idBot) / 2; C6.R = (g.idBot - g.idTop) / 2;
  // the string's parts along it: [sprite, left end, length]
  const parts = [], hl = ts.head.l, gl = ts.gun.l, sl = ts.sub.l, stl = ts.set.l;
  let x = -stl; parts.push(['set', x, stl]);
  const guns = [];
  for (let k = 4; k >= 1; k--) { x -= gl; guns[k] = x; parts.push(['gun' + k, x, gl]); if (k > 1) { x -= sl; parts.push(['sub', x, sl]); } }
  x -= hl; parts.push(['head', x, hl]);
  C6.parts = parts; C6.gunX = guns; C6.headX = x;
  C6.slvRun = ts.sleeve.x - stl;                           // the sleeve's left end, as run (tool coords)
  C6.plug0 = C6.slvRun + ts.sleeve.l - ts.plug.top[0];     // the plug's origin (tool coords)
  C6.nose = C6.plug0 + ts.plug.l;
  C6.xSet = C6.XN - C6.nose;                               // the string's position while the plug is set
  // the clusters this stage shoots, one gun each from the bottom one up, each in the middle of a joint (clear of the
  // couplings: the collar locator in the cable head puts them there); and the last stage's, below the plug
  const P = 240, shotMid = (ts.gun.shots[0][0] + ts.gun.shots[7][0]) / 2;
  C6.clusters = [1, 2, 3, 4].map(k => C6.xSet - P + guns[5 - k] + shotMid - (k - 1) * (J - ts.gun.l - ts.sub.l));
  C6.fireX = [1, 2, 3, 4].map(k => C6.xSet - P - (k - 1) * (J - ts.gun.l - ts.sub.l));   // the string's position at each shot
  C6.old = [C6.XN + 360, C6.XN + 360 + J, C6.XN + 360 + 2 * J];   // clear of the coupling past the plug's nose
  C6.pw = C6.XN + 2600; C6.ph = g.th;
  // the sleeve's front end passes the cage's top as the string is pulled up after the stud shears
  const sFront = x => x + C6.slvRun + ts.plug.stroke[ts.plug.n - 1] + ts.sleeve.l, cageTop = C6.XN - ts.plug.l + ts.plug.cage[ts.plug.n - 1];
  C6.tClear = T6.pullB;
  for (let t = T6.rel; t < T6.pullB; t += .002) if (sFront(stringX6(t)) < cageTop - 2) { C6.tClear = t; break; }
  // perforation tunnels and holes: random lengths and wobble, fixed
  const R = rng(616);
  C6.perf = [...C6.clusters.map(x => ({ x, old: false })), ...C6.old.map(x => ({ x, old: true }))].map(cl => {
    cl.shots = ts.gun.shots.map(([dx, th]) => ({ x: cl.x - shotMid + dx, th, len: 300 + 90 * R(), w0: 16.5 + 2 * R(), bend: (R() - .5) * 18, seed: Math.floor(R() * 1e6) }));
    cl.frac = [0, 1].map(() => { const pts = []; let xx = 0; for (let i = 0; i <= 14; i++) { xx += (R() - .5) * 9; pts.push(xx); } return pts; });
    return cl;
  });
  // the flow in the bore, tabulated: its speed past the camera's part of the casing, and how far it has gone
  const dt = 1 / 240, n = Math.ceil(16.5 / dt);
  C6.fv = new Float32Array(n); C6.fx = new Float32Array(n + 1);
  for (let i = 0; i < n; i++) { const t = -0.6 + i * dt; C6.fv[i] = flowSpeed6(t); C6.fx[i + 1] = C6.fx[i] + C6.fv[i] * dt; }
  C6.dt = dt;
  // the flow's specks: fines and tiny bubbles carried by the water
  const RP = rng(77); C6.specks = [];
  for (let i = 0; i < 230; i++) {
    const y = g.idTop + 5 + (g.idBot - g.idTop - 10) * RP(), q = (y - C6.axis) / C6.R;
    C6.specks.push({ x: RP() * 1600, y, f: 1 - .6 * q * q, r: .7 + 1.5 * RP() * RP(), a: .14 + .3 * RP(), ph: RP() * TAU, w: 3 + 5 * RP() });
  }
  TL.casing = { set: SC.casing[0] + T6.pA, release: SC.casing[0] + T6.rel, shots: T6.shots.map(s => SC.casing[0] + s), seat: SC.casing[0] + T6.seatA };
});

// ---------- the timeline (scene time) ----------
const T6 = { v0: 300, decA: 3.0, stop: 4.4, pA: 4.65, pB: 6.05, rel: 6.15, pullA: 6.3, pullB: 7.15, shots: [7.45, 8.35, 9.25, 10.15], move: [.3, .75],
  outA: 10.75, flowA: 12.45, flowB: 12.85, seatA: 13.05, seatB: 13.5 };
const S5i = u => { u = clamp(u); return u - (u * u * u * u * (u * u - 3 * u + 2.5)); };   // integral of 1 - S5
function stringX6(t) {
  const T = T6, v = T.v0, dd = T.stop - T.decA;
  if (t < T.decA) return C6.xSet - v * dd / 2 - v * (T.decA - t);
  if (t < T.stop) return C6.xSet - v * dd / 2 + v * dd * S5i((t - T.decA) / dd);
  let x = C6.xSet;
  if (t > T.rel) x -= 5 * Math.sin(Math.PI * clamp((t - T.rel) / .12)) * (t < T.rel + .12 ? 1 : 0);   // the jolt as the stud shears
  if (t < T.pullA) return x;
  if (t < T.shots[0]) return lerp(C6.xSet, C6.fireX[0], S5((t - T.pullA) / (T.pullB - T.pullA)));
  for (let k = 0; k < 3; k++) {
    const a = T.shots[k] + T.move[0], b = T.shots[k] + T.move[1];
    if (t < T.shots[k + 1]) return lerp(C6.fireX[k], C6.fireX[k + 1], S5((t - a) / (b - a)));
  }
  const u = Math.max(0, t - T.outA);
  return C6.fireX[3] - 900 * u * u - 60 * u * u * u * u;       // pulled out of the hole, faster and faster
}
function stringV6(t) { return (stringX6(t + .002) - stringX6(t - .002)) / .004; }
// the water: carried along with the string as it is pumped down (faster than the string, past it); still while the
// plug is set and the guns fire; then the frac starts and the water runs at the plug until the ball shuts it
function flowSpeed6(t) {
  const T = T6;
  if (t < T.stop + .3) return 1.7 * Math.max(0, stringV6(Math.min(t, T.stop)));
  const on = smooth((t - T.flowA) / (T.flowB - T.flowA)), off = 1 - smooth((t - T.seatA - .05) / (T.seatB + .15 - T.seatA - .05));
  return 560 * on * off;
}
function flowX6(t) { const j = (t + .6) / C6.dt, i = clamp(Math.floor(j), 0, C6.fv.length - 1), w = clamp(j - i, 0, 1); return C6.fx[i] + (C6.fx[i + 1] - C6.fx[i]) * w; }
// the plug's setting stage, and how far the string sits off the bottom
const plugP6 = t => smooth(clamp((t - T6.pA) / (T6.pB - T6.pA)));
function stringPose6(t) {
  // as run: resting on the plug's big ring and, far up, on the top gun; while the plug sets it centres itself and
  // lifts the string with it; once the stud has sheared the string is pulled up, its sleeve sliding off the plug's
  // cage, and as soon as it is clear the string drops onto the low side (resting on its sleeve and its top gun)
  const g = G.casing, ts = G.ts, p = plugP6(t);
  const xc = C6.plug0 + ts.plug.l / 2, xl = -1706, xr = C6.plug0 + 194;
  const a0 = (108.5 - 74) / (xr - xl), y0 = g.idBot - 108.5 - a0 * (xc - xr);
  const k = smooth(p / .9), aS = a0 * (1 - k), yS = lerp(y0, C6.axis, k);
  if (t < C6.tClear) return { y: yS, a: aS, xc };
  const xs = C6.slvRun + ts.plug.stroke[ts.plug.n - 1] + ts.sleeve.l / 2, a1 = 16 / (xs - xl), y1 = g.idBot - 90 - a1 * (xc - xs);
  const u = clamp((t - C6.tClear) / .2), fall = u * u, bounce = t > C6.tClear + .2 ? -3 * Math.sin(Math.PI * clamp((t - C6.tClear - .2) / .15)) : 0;
  return { y: lerp(yS, y1, fall) + bounce, a: lerp(aS, a1, fall), xc };
}

// ---------- the camera ----------
// From the cable head along the string as it is pumped down, to the plug as it stops; the plug set; out and along the
// clusters as they fire; out wide as the string leaves; then in on the plug's ball, ending matched to the close-up.
let CAM6 = null;
const CLOSE6 = { s: 2.5, px: 767.5, py: 512 };        // the close-up: the painting's middle at the screen's, 2.5 x our px
function cam6(t) {
  if (!CAM6) {
    const xs = C6.xSet, ax = C6.axis, ps = G.ts.rCas / 209;
    const base = [xs - 2990, ax + 8, .92];
    const moves = [
      [-0.8, 3.0, 1520, 4, .80 / .92], [1.7, 4.7, 1870, 0, 1.25 / .80],          // along the string, closing in on the plug as it stops
      [4.5, 6.3, 100, 0, 1.5 / 1.25],                                            // a slow push while it sets: tool, plug, last stage
      [6.1, 8.0, -1180, 0, .86 / 1.5],  [7.6, 10.6, -1300, 0, .93],              // along the clusters as they fire
      [10.3, 12.0, 1150, 0, .72 / .80],                                         // out wide as the tools go
      [11.4, 13.9, 0, 0, 1],                                                    // in on the plug, to the close-up (solved)
      [13.8, 17.0, -30, 1.5, 1.05]];                                            // on into the close-up
    // where the painting's middle lies in our world (its plug turned level and laid on ours; see scene_plug)
    const x0 = C6.XN - G.ts.plug.l, a = .0077, dx = (CLOSE6.px - 760) * ps, dy = (CLOSE6.py - 508) * ps;
    const wx = x0 + (760 - 140) * ps + dx * Math.cos(a) - dy * Math.sin(a), wy = ax + dx * Math.sin(a) + dy * Math.cos(a);
    const before = camMoves(base, moves.slice(0, 6), 13.9, 1e9, 1e9);
    moves[6][2] = wx - before.cx; moves[6][3] = wy - before.cy; moves[6][4] = CLOSE6.s / before.s;
    CAM6 = { base, moves };
  }
  const cm = camMoves(CAM6.base, CAM6.moves, t, C6.pw, C6.ph);
  // the shots shake the camera a little
  let sx = 0, sy = 0;
  for (const s of T6.shots) { const u = t - s; if (u > 0 && u < .5) { const e = Math.exp(-u / .09); sx += 7 * e * Math.sin(u * 97); sy += 5 * e * Math.cos(u * 83); } }
  if (sx || sy) { cm.cx += sx / cm.s; cm.cy += sy / cm.s; }
  return cm;
}

// ---------- drawing ----------
const sprH = k => A[k].height / 2;
function sprite6(c, key, x, len) { const h = sprH(key); c.drawImage(A[key], x, -h / 2, len, h); }
function shadow6(c, key, x, len, pad, a) {
  const im = A[key], h = im.height / 2;
  c.globalAlpha = a; c.drawImage(im, x - pad + 24, -h / 2 + 26, len + 2 * pad, h); c.globalAlpha = 1;
}
function plugState6(c, i, x, y) {
  // one state of the plug from the sheet, drawn with its own axis at y (plug coords from x)
  const pl = G.ts.plug, col = i % pl.cols, row = Math.floor(i / pl.cols);
  c.drawImage(A.ts_plug, col * pl.fw * 2, row * pl.fh * 2, pl.fw * 2, pl.fh * 2, x + pl.x0, y - pl.fh / 2, pl.fw, pl.fh);
}
// the plug with its cage and ball, in plug coordinates (axis at y = 0); the sleeve covers the cage until it leaves
function drawPlug6(c, t, i, withCage) {
  const ts = G.ts, cg = ts.cage, cx = ts.plug.cage[i];
  if (withCage) {
    const hc = sprH('ts_cage_in');
    c.drawImage(A.ts_cage_in, cx, -hc / 2, cg.l, hc);
    const k = S5((t - T6.seatA) / (T6.seatB - T6.seatA)), bx = lerp(cg.loose[0], cg.seat[0], k), by = lerp(cg.loose[1], cg.seat[1], k), bh = ts.ball.h;
    c.drawImage(A.ts_ball, cx + bx - bh, by - bh, 2 * bh, 2 * bh);
    c.drawImage(A.ts_cage, cx, -sprH('ts_cage') / 2, cg.l, sprH('ts_cage'));
  }
  plugState6(c, i, 0, 0);
}
// the cable: off the cable head and down onto the low side of the casing, its armour moving with it
function cableY6(x, xh, yh) { const u = clamp((xh - x) / 280); return yh + (G.casing.idBot - G.ts.cableR - yh) * u * u * (3 - 2 * u); }
function drawCable6(c, xh, yh, xl) {
  const im = A.ts_cable, TL_ = G.ts.cable.l, hh = im.height / 2, yb = G.casing.idBot - G.ts.cableR, L = 280;
  const yOf = x => cableY6(x, xh, yh);
  const step = 5;
  for (let x = xh; x > Math.max(xl, xh - L - step); x -= step) {
    const y0 = yOf(x), y1 = yOf(x - step), ang = Math.atan2(y0 - y1, step), u = ((xh - x) % TL_ + TL_) % TL_;
    c.save(); c.translate(x, y0); c.rotate(ang);
    const sw = Math.min(step + 1.2, TL_ - u);
    c.drawImage(im, (TL_ - u - sw) * 2, 0, sw * 2, im.height, -sw, -hh / 2, sw, hh);
    c.restore();
  }
  // the straight part, whole tiles
  for (let x = xh - L; x > xl - TL_; x -= TL_) c.drawImage(im, x - TL_, yb - hh / 2, TL_, hh);
}
// a perforation tunnel through the steel, the cement and into the rock (up or down): a clean hole in the steel, a
// ragged one through the cement (it shatters), then a tunnel in the rock tapering to its end like a carrot, with the
// rock round it crushed and cracked and the charge's debris at the end; an old one is packed with sand. The cut plane
// halves it, so we look into its far half: shadowed on the side away from the light, lit on the other.
function tunnel6(c, sh, dir, k, old) {
  const g = G.casing, y0 = dir < 0 ? g.idTop + 1 : g.idBot - 1, L = sh.len * k, w0 = sh.w0;
  if (L < 2) return;
  const dSt = Math.abs((dir < 0 ? g.odTop : g.odBot) - y0), dCe = Math.abs((dir < 0 ? g.cemTop : g.cemBot) - y0);
  if (!sh.jit) {   // its ragged outline, fixed: smoothed random offsets along each side
    const R = rng(sh.seed), raw = () => { const a = []; for (let i = 0; i <= 48; i++) a.push(R() - .5); return a.map((v, i) => (v + (a[i - 1] ?? v) + (a[i + 1] ?? v)) / 2); };
    sh.jit = [raw(), raw()];
    sh.cracks = []; for (let i = 0; i < 7; i++) sh.cracks.push({ u: .08 + .7 * R(), s: R() < .5 ? -1 : 1, len: 8 + 22 * R(), ang: .5 + .7 * R(), bend: (R() - .5) * .6 });
    sh.bits = []; for (let i = 0; i < 16; i++) sh.bits.push({ u: .7 + .27 * R(), o: R() - .5, r: .7 + 1.3 * R(), l: R() });
  }
  const N = 48, pt = u => [sh.x + sh.bend * u * u, y0 + dir * L * u];
  const hw = (u, side) => {   // half-width at u along it (0 at the bore, 1 at its end), on one side
    const d = L * u, j = sh.jit[side][Math.round(u * N)], q = clamp((d - dCe) / Math.max(1, sh.len - dCe));
    let w;
    if (d < dSt) w = w0 / 2;
    else if (d < dCe) w = w0 / 2 * (1.16 + .55 * j);
    else w = w0 / 2 * (1.1 - .78 * Math.pow(q, 1.25)) * (1 + .3 * j);
    return u > .93 ? w * Math.sqrt((1 - u) / .07) : w;
  };
  const path = (sc, u0 = 0, grow = 0) => {
    c.beginPath();
    for (let i = 0; i <= N; i++) { const u = i / N; if (u < u0) continue; const [x, y] = pt(u); c.lineTo(x - hw(u, 0) * sc - grow, y); }
    for (let i = N; i >= 0; i--) { const u = i / N; if (u < u0) continue; const [x, y] = pt(u); c.lineTo(x + hw(u, 1) * sc + grow, y); }
    c.closePath();
  };
  const uSt = dSt / L;
  // the crushed rock round it: a soft, pale sleeve (none in the steel)
  c.save(); c.fillStyle = old ? '#b8a88a' : '#cfc6b6';
  for (const [sc, a] of [[2.7, .035], [2.1, .05], [1.6, .07]]) { c.globalAlpha = a; path(sc, uSt); c.fill(); }
  // hairline cracks out of its wall
  c.lineCap = 'round';
  for (const cr of sh.cracks) {
    const u = cr.u; if (L * u < dCe + 4) continue;
    const [x, y] = pt(u), w = hw(u, cr.s > 0 ? 1 : 0), x1 = x + cr.s * (w + cr.len * Math.cos(cr.ang * .6)), y1 = y + dir * cr.len * Math.sin(cr.ang) * .8;
    c.globalAlpha = .45; c.strokeStyle = '#0d0a08'; c.lineWidth = 1.1;
    c.beginPath(); c.moveTo(x + cr.s * w * .8, y); c.quadraticCurveTo((x + x1) / 2 + cr.bend * 8, (y + y1) / 2, x1, y1); c.stroke();
  }
  c.restore();
  // the tunnel: dark inside
  c.fillStyle = old ? '#3a2d1d' : '#0b0807'; path(1); c.fill();
  // its far half's lit side (the light comes from above and to the left) and its shadowed side
  c.save(); path(1); c.clip();
  c.lineWidth = 2.2; c.strokeStyle = old ? 'rgba(150,128,96,.45)' : 'rgba(120,108,96,.5)';
  c.beginPath(); for (let i = 0; i <= N; i++) { const u = i / N, [x, y] = pt(u); c.lineTo(x + hw(u, 1) - 1.6, y); } c.stroke();
  c.lineWidth = 3; c.strokeStyle = 'rgba(0,0,0,.55)';
  c.beginPath(); for (let i = 0; i <= N; i++) { const u = i / N, [x, y] = pt(u); c.lineTo(x - hw(u, 0) + 1.2, y); } c.stroke();
  c.restore();
  if (old) {   // packed with sand: grains of three shades, filling it
    const R = rng(sh.seed), cols = ['#8a7350', '#b79b6c', '#d2bb8c'];
    c.save(); path(1); c.clip();
    for (let i = 0; i < Math.round(L * .55); i++) { const u = .02 + .95 * R(), [x, y] = pt(u), w = (hw(u, 0) + hw(u, 1)) / 2; c.fillStyle = cols[i % 3]; c.globalAlpha = .6 + .35 * R(); c.beginPath(); c.arc(x + (R() - .5) * w * 1.9, y + (R() - .5) * 2, 1.1 + 1.3 * R(), 0, TAU); c.fill(); }
    c.restore(); c.globalAlpha = 1;
  } else {     // the liner's debris, packed in its end
    for (const b of sh.bits) { const [x, y] = pt(b.u), w = (hw(b.u, 0) + hw(b.u, 1)) / 2; c.fillStyle = b.l < .5 ? '#3c3833' : '#6e5a44'; c.globalAlpha = .8; c.beginPath(); c.arc(x + b.o * w * 1.1, y, b.r, 0, TAU); c.fill(); }
    c.globalAlpha = 1;
  }
  // the cut edges of the steel, bright, burred a little into the bore
  const ys = dir < 0 ? [g.idTop, g.odTop] : [g.idBot, g.odBot];
  c.strokeStyle = 'rgba(225,228,230,.55)'; c.lineWidth = 1.3;
  for (const s of [-1, 1]) { c.beginPath(); c.moveTo(sh.x + s * (w0 / 2 + 1.5), ys[0] - dir * 1.2); c.lineTo(sh.x + s * w0 / 2, ys[0]); c.lineTo(sh.x + s * w0 * .48, ys[1]); c.stroke(); }
}
// where a shot aimed off the cut plane meets the far wall of the casing (from the gun's axis at height yg)
function farHole6(th, yg) {
  const a = th * Math.PI / 180, dv = -Math.cos(a), dz = Math.sin(a), d0 = yg - C6.axis;
  const A_ = dv * dv + dz * dz, B = 2 * d0 * dv, Cc = d0 * d0 - C6.R * C6.R, tt = (-B + Math.sqrt(B * B - 4 * A_ * Cc)) / (2 * A_);
  return { y: yg + dv * tt, z: dz * tt };
}
function hole6(c, x, y, z, w, old) {
  const f = Math.max(.25, Math.abs(z) / C6.R);   // the far wall is seen at a slant away from its middle
  c.save(); c.translate(x, y); c.scale(1, f);
  const gr = c.createRadialGradient(0, 0, w * .3, 0, 0, w * 1.4); gr.addColorStop(0, 'rgba(10,8,6,.55)'); gr.addColorStop(1, 'rgba(10,8,6,0)');
  c.fillStyle = gr; c.beginPath(); c.arc(0, 0, w * 1.4, 0, TAU); c.fill();
  c.fillStyle = old ? '#3a2c1c' : '#0d0a08'; c.beginPath(); c.arc(0, 0, w / 2, 0, TAU); c.fill();
  c.strokeStyle = 'rgba(205,210,214,.5)'; c.lineWidth = 1.4 / f; c.beginPath(); c.arc(0, 0, w / 2 + 1.2, Math.PI * .9, Math.PI * 1.9); c.stroke();
  c.restore();
}
// a fracture from an earlier stage: across the well (edge on to us), propped with sand, above and below the casing
function fracture6(c, cl) {
  const g = G.casing;
  for (const [s, ya, yb] of [[0, g.cemTop + 6, -40], [1, g.cemBot - 6, g.th + 40]]) {
    const pts = cl.frac[s], n = pts.length - 1;
    // a quarter inch wide at the well, narrowing away from it; propped open with sand
    const hwF = i => 1.2 + 3.4 * Math.pow(1 - i / n, 1.4);
    c.beginPath();
    for (let i = 0; i <= n; i++) c.lineTo(cl.x + pts[i] - hwF(i), ya + (yb - ya) * i / n);
    for (let i = n; i >= 0; i--) c.lineTo(cl.x + pts[i] + hwF(i), ya + (yb - ya) * i / n);
    c.closePath(); c.fillStyle = '#2c2216'; c.fill();
    c.save(); c.clip();
    const R = rng(cl.frac[s].length * 31 + s + Math.round(cl.x)), cols = ['#8a7350', '#b79b6c', '#d2bb8c'];
    for (let i = 0; i < 260; i++) { const u = R(), j = Math.min(n - 1, Math.floor(u * n)), w = u * n - j, x = cl.x + pts[j] + (pts[j + 1] - pts[j]) * w; c.fillStyle = cols[i % 3]; c.globalAlpha = .55 + .4 * R(); c.beginPath(); c.arc(x + (R() - .5) * 2 * hwF(u * n), ya + (yb - ya) * u, .9 + 1.1 * R(), 0, TAU); c.fill(); }
    c.restore(); c.globalAlpha = 1;
  }
}
function drawPerfs6(c, t) {
  const yg = G.casing.idBot - 90;
  for (const cl of C6.perf) {
    const k = cl.old ? 0 : T6.shots[C6.clusters.indexOf(cl.x)];
    if (!cl.old && t < k) continue;
    const grow = cl.old ? 1 : clamp((t - k) / .03);
    if (cl.old) fracture6(c, cl);
    for (const sh of cl.shots) {
      if (sh.th === 0) tunnel6(c, sh, -1, grow, cl.old);
      else if (sh.th === 180) tunnel6(c, sh, 1, grow, cl.old);
      else if (sh.th > 180) { const h = farHole6(sh.th, yg); hole6(c, sh.x, h.y, h.z, sh.w0, cl.old); }
    }
  }
}
// the water's specks; and after each shot, gas bubbles and bits of rock and steel
function drawSpecks6(c, t, x0, x1) {
  const g = G.casing, v = Math.abs(flowSpeed6(t)), X = flowX6(t), PER = 1600;
  c.fillStyle = '#d9eef4'; c.strokeStyle = '#d9eef4'; c.lineCap = 'round';
  for (const s of C6.specks) {
    const y = s.y + 2.5 * Math.sin(t * 1.3 + s.ph), xb = s.x + s.f * X + s.w * Math.sin(t * .9 + s.ph * 2);
    const L = s.f * v / 60;
    for (let x = x0 + ((xb - x0) % PER + PER) % PER; x < x1; x += PER) {
      c.globalAlpha = s.a;
      if (L > 1.2) { c.lineWidth = 2 * s.r; c.beginPath(); c.moveTo(x - L, y); c.lineTo(x, y); c.stroke(); }
      else { c.beginPath(); c.arc(x, y, s.r, 0, TAU); c.fill(); }
    }
  }
  c.globalAlpha = 1;
}
function drawShotDebris6(c, t) {
  const g = G.casing, yg = g.idBot - 90;
  T6.shots.forEach((ts, k) => {
    const u = t - ts; if (u < 0 || u > 2.2) return;
    const cl = C6.perf[k], R = rng(900 + k);
    for (const sh of cl.shots) {
      // gas from each charge: bubbles that rise to the top of the bore and spread
      const th = sh.th * Math.PI / 180, ox = sh.x, oy = yg - 73 * Math.cos(th);
      for (let i = 0; i < 9; i++) {
        const d = R(), sp = 50 + 120 * R(), rr = 2.5 + 6 * R() * R(), tt = u - .03 * i;
        if (tt <= 0) continue;
        const y = Math.max(g.idTop + rr + 2, oy - sp * tt - 30 * tt * tt), x = ox + (R() - .5) * 60 * Math.sqrt(tt) + 40 * tt * (d - .5);
        const a = .5 * clamp(tt / .05) * (1 - clamp((tt - 1.2) / .9));
        if (a <= 0) continue;
        c.globalAlpha = a; c.strokeStyle = 'rgba(230,240,245,.9)'; c.lineWidth = 1.1; c.fillStyle = 'rgba(200,215,222,.25)';
        c.beginPath(); c.arc(x, y, rr * (1 + .3 * tt), 0, TAU); c.fill(); c.stroke();
      }
      // bits blown back out of the tunnels, sinking to the low side
      if (sh.th === 0 || sh.th === 180) {
        const y0 = sh.th === 0 ? g.idTop + 2 : g.idBot - 2;
        for (let i = 0; i < 10; i++) {
          const vx = (R() - .5) * 260, vy = (sh.th === 0 ? 1 : -1) * (80 + 200 * R()), tt = u;
          const y = Math.min(g.idBot - 2, y0 + vy * tt * Math.exp(-tt * 2.5) / 1 + 160 * tt * tt), x = sh.x + vx * (1 - Math.exp(-tt * 3)) / 3;
          c.globalAlpha = .8 * (1 - clamp((tt - 1.4) / .8)); c.fillStyle = i % 3 ? '#2b2620' : '#6b655c';
          c.beginPath(); c.arc(x, y, .8 + 1.6 * R(), 0, TAU); c.fill();
        }
      }
    }
  });
  c.globalAlpha = 1;
}
// the flash of the charges: the jets along the tunnels, the ones fired toward us, the bore lit up
function drawShotFlash6(c, t) {
  const g = G.casing, yg = g.idBot - 90;
  T6.shots.forEach((ts, k) => {
    const u = t - ts; if (u < -.01 || u > .8) return;
    const cl = C6.perf[k];
    c.save(); c.globalCompositeOperation = 'lighter';
    const fl = Math.exp(-Math.max(0, u) / .05);
    // the bore lit up
    c.globalAlpha = .55 * fl; const gx = cl.x;
    const lg = c.createRadialGradient(gx, yg - 20, 10, gx, yg - 20, 700); lg.addColorStop(0, 'rgba(255,214,150,1)'); lg.addColorStop(1, 'rgba(255,170,80,0)');
    c.fillStyle = lg; c.fillRect(gx - 700, g.idTop - 40, 1400, g.idBot - g.idTop + 80);
    for (const sh of cl.shots) {
      const th = sh.th * Math.PI / 180, ox = sh.x, oy = yg - 73 * Math.cos(th);
      if (sh.th === 0 || sh.th === 180) {
        // the jet along the tunnel, then the heat in it
        const dir = sh.th === 0 ? -1 : 1, y0 = oy, y1 = (dir < 0 ? g.idTop : g.idBot) + dir * sh.len;
        const jet = Math.exp(-Math.max(0, u) / .04), heat = Math.exp(-Math.max(0, u) / .07);
        c.globalAlpha = 1; c.lineCap = 'round';
        c.strokeStyle = `rgba(255,${200 + 55 * jet | 0},${120 + 120 * jet | 0},${.9 * jet})`; c.lineWidth = 5 + 4 * jet;
        c.beginPath(); c.moveTo(ox, y0); c.lineTo(ox + sh.bend, y1); c.stroke();
        c.strokeStyle = `rgba(255,130,50,${.5 * heat})`; c.lineWidth = sh.w0 * .4;
        c.beginPath(); c.moveTo(ox, dir < 0 ? g.idTop : g.idBot); c.lineTo(ox + sh.bend * .9, y1 - dir * 20); c.stroke();
      } else if (sh.th < 180) {
        // fired toward us: a burst at the charge
        glow(c, ox, oy, 90 + 140 * u, 'rgba(255,226,170,1)', .9 * fl);
        glow(c, ox, oy, 34, 'rgba(255,255,240,1)', fl);
      } else {
        // fired away from us, into the far wall
        const h = farHole6(sh.th, yg);
        glow(c, ox, h.y, 50, 'rgba(255,200,130,1)', .8 * fl);
      }
    }
    c.restore();
  });
}
function drawWorld6(c, t) {
  const g = G.casing, ts = G.ts, cm = CAM;
  const x0 = cm.cx - W / 2 / cm.s - 60, x1 = cm.cx + W / 2 / cm.s + 60;
  // the casing, tile after tile
  for (let k = Math.floor(x0 / g.tw); k * g.tw < x1; k++) c.drawImage(A.casing, k * g.tw, 0, g.tw, g.th);
  drawPerfs6(c, t);
  // the water's specks and the shots' bubbles and bits, behind the tools
  c.save(); c.beginPath(); c.rect(x0, g.idTop, x1 - x0, g.idBot - g.idTop); c.clip();
  drawSpecks6(c, t, x0, x1);
  drawShotDebris6(c, t);
  c.restore();
  // the string
  const xt = stringX6(t), pose = stringPose6(t), p = plugP6(t), pi = Math.round(p * (ts.plug.n - 1)), stroke = ts.plug.stroke[pi];
  const released = t >= T6.rel;
  const fired = k => t >= T6.shots[4 - k];
  let jy = 0;
  for (const s of T6.shots) { const u = t - s; if (u > 0 && u < .4) jy -= 5 * Math.exp(-u / .05) * Math.cos(u * 70); }
  const yAt = x => pose.y - pose.a * (x - pose.xc) + jy;
  if (released) { c.save(); c.translate(C6.XN - ts.plug.l, C6.axis); drawPlug6(c, t, ts.plug.n - 1, true); c.restore(); }
  if (xt + C6.headX < x1 + 400 && xt + C6.nose > x0 - 400) {
    c.save(); c.translate(xt, yAt(0)); c.rotate(-Math.atan(pose.a));
    // shadows on the far wall (most of them hidden behind the tools themselves)
    c.save(); c.beginPath(); c.rect(C6.headX - 400, g.idTop - yAt(0), C6.nose - C6.headX + 800, g.idBot - g.idTop); c.clip();
    for (const [key, x, len] of C6.parts) { const kk = key.startsWith('gun') ? 'gun' : key; shadow6(c, 'ts_' + kk + '_sh', x, len, ts[kk].sh, .38); }
    shadow6(c, 'ts_sleeve_sh', C6.slvRun + stroke, ts.sleeve.l, ts.sleeve.sh, .38);
    c.restore();
    // the cable, in world coordinates
    c.restore();
    const hx = xt + C6.headX;
    drawCable6(c, hx, yAt(C6.headX), x0 - 200);
    c.save(); c.translate(xt, yAt(0)); c.rotate(-Math.atan(pose.a));
    for (const [key, x, len] of C6.parts) {
      const kk = key.startsWith('gun') ? (fired(+key[3]) ? 'gun_fired' : 'gun') : key;
      sprite6(c, 'ts_' + kk, x, len);
    }
    // the plug, while it is still on the string: its cage under the sleeve
    if (!released) { c.save(); c.translate(C6.plug0, 0); drawPlug6(c, t, pi, true); c.restore(); }
    const sl = ts.sleeve, slx = C6.slvRun + stroke;
    sprite6(c, 'ts_sleeve', slx, sl.l);
    c.restore();
  }
  drawShotFlash6(c, t);
}
function scene_casing(c, t) {
  clear(c, '#0b0a09');
  if (!C6.XN) return;
  camBlurDraw(c, cam6, t, x => drawWorld6(x, t));
}
function labels_casing(c, t, T) {
  if (!C6.XN) return;
  const t0 = SC.casing[0], g = G.casing, xt = stringX6(t), pose = stringPose6(t);
  const L = [];
  const hx = xt + C6.headX, yh = pose.y - pose.a * (C6.headX - pose.xc);
  L.push([t0 + .55, t0 + 2.5, hx - 170, cableY6(hx - 170, hx, yh) - 8, -60, -150, 'Wireline']);
  const gx = xt + C6.gunX[2] + 150;
  L.push([t0 + 2.45, t0 + 4.45, gx, pose.y - 60, 40, -150, 'Perforating guns']);
  L.push([t0 + 4.75, t0 + 6.7, C6.XN - 150, C6.axis - 80, 60, -170, 'Frac plug']);
  L.push([t0 + 5.0, t0 + 6.7, xt - 100, pose.y - pose.a * (-100 - pose.xc) - 40, 40, -170, 'Setting tool']);
  // on the last stage's fracture, just above the cement (its line as fracture6 draws it)
  const fr = C6.perf[4].frac[0], yF = g.cemTop - 60, fi = (g.cemTop + 6 - yF) / (g.cemTop + 46) * (fr.length - 1), fj = Math.floor(fi);
  L.push([t0 + 5.3, t0 + 6.7, C6.old[0] + lerp(fr[fj], fr[fj + 1], fi - fj) + .3, yF, -60, -60, 'Previous stage']);
  // on the top tunnel of the first cluster, where it is in the rock
  const s0 = C6.perf[0].shots[0], yP = g.idTop - 220, uP = (g.idTop + 1 - yP) / s0.len;
  L.push([t0 + 7.75, t0 + 9.7, s0.x + s0.bend * uP * uP, yP, 70, -60, 'Perforations']);
  labels(c, T, L);
}

// ---------- 6b. the plug close-up: the painting, placed over the plug it continues ----------
// Drawn in the casing scene's coordinates with the casing scene's camera carried on: the painting (plug.webp) at 0.54 of
// its size, turned 0.44 deg so that its plug lies level, its cage's top on the rendered plug's.
function scene_plug(c, t, T) {
  clear(c, '#0b0a09');
  if (!C6.XN) return;
  const tc = T - SC.casing[0];
  camBlurDraw(c, cam6, tc, x => {
    const g = G.casing, ps = G.ts.rCas / 209, x0 = C6.XN - G.ts.plug.l;
    for (let k = Math.floor((CAM.cx - 1200) / g.tw); k * g.tw < CAM.cx + 1200; k++) x.drawImage(A.casing, k * g.tw, 0, g.tw, g.th);
    x.save(); x.translate(x0 + (760 - 140) * ps, C6.axis); x.rotate(.0077); x.scale(ps, ps); x.translate(-760, -508);   // its plug's middle, on ours
    x.drawImage(A.plug, 0, 0, A.plug.width / 2, A.plug.height / 2);
    x.restore();
  });
}
function labels_plug(c, t, T) {
  if (!C6.XN) return;
  const x0 = C6.XN - G.ts.plug.l, cg = G.ts.cage;
  labels(c, T, [[SC.plug[0] + .25, SC.plug[1] - .1, x0 + cg.seat[0] + 2, C6.axis - 30, -60, -150, 'Ball seated'],
    [SC.plug[0] + .6, SC.plug[1] - .1, x0 + 380, C6.axis - 100, 60, -150, 'Slips grip the steel'],
    [SC.plug[0] + .95, SC.plug[1] - .1, x0 + 520, C6.axis + 100, 70, 150, 'Rubber seals']]);
}
