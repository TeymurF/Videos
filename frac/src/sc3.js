// ---------- 4. the frac pump (plunger pump) in cutaway ----------
// The crankshaft turns clockwise (its top toward the fluid end), so the rod pushes the crosshead down onto its lower
// guide on the pumping stroke. Crank-rod-crosshead is an exact slider-crank; the plunger, pony rod, clamp and
// crosshead move as one. Valves: the discharge valve opens a little after the stroke starts (the slurry in the
// chamber has to be squeezed up to line pressure first), lifts with the flow (~ plunger speed) and drops back a
// little after the stroke ends; the suction valve the same on the return stroke.
const PUMP_HZ = 1.55, PUMP_TH0 = 2.1;            // 93 rpm
const CAM_4 = [[0, 768, 512, 1.25], [3.4, 786, 510, 1.29], [8.4, 942, 515, 1.62]];
const PK = { n: 1440 };
function pumpAt(t) {
  const g = G.pump, th = PUMP_TH0 + TAU * PUMP_HZ * t;
  const px = g.C[0] + g.throw * Math.cos(th), py = g.C[1] + g.throw * Math.sin(th);
  const dy = g.pinY - py, xc = px + Math.sqrt(g.rod * g.rod - dy * dy);
  return { th, px, py, xc, phi: Math.atan2(dy, xc - px), d: xc - g.xpin0 };
}
// one revolution tabulated: crosshead position, speed, valve lifts and the flow through each valve so far
function pumpInit() {
  const g = G.pump, n = PK.n, X = new Float64Array(n), V = new Float64Array(n);
  for (let i = 0; i < n; i++) { const th = i / n * TAU, px = g.C[0] + g.throw * Math.cos(th), py = g.C[1] + g.throw * Math.sin(th), dy = g.pinY - py; X[i] = px + Math.sqrt(g.rod * g.rod - dy * dy); }
  let vmax = 0; for (let i = 0; i < n; i++) { V[i] = (X[(i + 1) % n] - X[(i - 1 + n) % n]) / 2; vmax = Math.max(vmax, Math.abs(V[i])); }
  let iMin = 0; for (let i = 0; i < n; i++) if (X[i] < X[iMin]) iMin = i;
  const D = new Float64Array(n), S = new Float64Array(n), FD = new Float64Array(n + 1), FS = new Float64Array(n + 1);
  const LAG = 7, OPEN = 15, RAMP = 7;            // crank degrees
  for (let i = 0; i < n; i++) {
    const a = (((i - iMin) / n * 360) % 360 + 360) % 360;                  // 0 = start of the pumping stroke
    const lagI = (i - Math.round(LAG / 360 * n) + n) % n, v = V[lagI] / vmax;   // the valve follows the flow a little late
    const sm = (x, e0, e1) => { const k = clamp((x - e0) / (e1 - e0)); return k * k * (3 - 2 * k); };
    // pumping stroke: discharge open from OPEN deg (squeezed to line pressure) until the flow (lagged) stops
    let d = 0, s = 0;
    if (v > 0) d = Math.pow(v, .6) * (a < 180 ? sm(a, OPEN, OPEN + RAMP) : 1);
    if (v < 0) s = Math.pow(-v, .6) * (a >= 180 ? sm(a, 180 + OPEN - 3, 180 + OPEN - 3 + RAMP) : 1);
    // a small bounce as each ball lands on its seat
    const bd = a - (180 + LAG), bs = a - LAG;
    if (bd > 0 && bd < 26) d += .07 * Math.sin(Math.PI * bd / 13) * (bd < 13 ? 1 : 0);
    if ((bs + 360) % 360 < 26) { const b = (bs + 360) % 360; s += .07 * Math.sin(Math.PI * b / 13) * (b < 13 ? 1 : 0); }
    D[i] = Math.max(0, d); S[i] = Math.max(0, s);
  }
  for (let i = 0; i < n; i++) { FD[i + 1] = FD[i] + D[i] / n; FS[i + 1] = FS[i] + S[i] / n; }
  Object.assign(PK, { X, V, vmax, iMin, D, S, FD, FS });
  // when the balls land (for the knocks in the sound)
  const ev = [], t0 = SC.pump[0], t1 = SC.pump[1];
  for (let k = 0; ; k++) {
    for (const [arr, kind] of [[D, 'd'], [S, 's']]) {
      for (let i = 0; i < n; i++) if (arr[i] > .2 && arr[(i + 1) % n] <= .2) {
        const th = i / n * TAU; let t = ((th - PUMP_TH0) / TAU + k) / PUMP_HZ;
        if (t >= 0 && t < t1 - t0) ev.push([+(t0 + t).toFixed(3), kind]);
      }
    }
    if (k / PUMP_HZ > t1 - t0 + 1) break;
  }
  TL.pump = { hz: PUMP_HZ, land: ev.sort((a, b) => a[0] - b[0]), start: t0, end: t1 };
}
INIT_HOOKS.push(pumpInit);
function pumpIdx(t) { const th = PUMP_TH0 + TAU * PUMP_HZ * t, f = ((th / TAU) % 1 + 1) % 1; return { f, i: Math.floor(f * PK.n) % PK.n, rev: Math.floor(th / TAU) }; }
function valveLift(t) { const { i } = pumpIdx(t); return [PK.D[i], PK.S[i]]; }
function valveFlow(t) {   // integral of the lift so far: moves the grains through each valve
  const th = PUMP_TH0 + TAU * PUMP_HZ * t, rev = Math.floor(th / TAU), f = th / TAU - rev, j = f * PK.n, i = Math.floor(j), w = j - i;
  const fd = PK.FD[i] + (PK.FD[i + 1] - PK.FD[i]) * w, fs = PK.FS[i] + (PK.FS[i + 1] - PK.FS[i]) * w;
  return [rev * PK.FD[PK.n] + fd, rev * PK.FS[PK.n] + fs];
}

// motion blur: the moving parts are drawn a few times across the shutter and averaged
function pumpMoving(c, t) {
  const g = G.pump, s = pumpAt(t), rot = s.th;
  // the disc's bolts and holes go round with the shaft (they are drawn upright: the light on them stays put)
  const bc = g.boltCircle, hc = g.holeCircle;
  for (let k = 0; k < bc.n; k++) {
    const a = (bc.th0 + k * 360 / bc.n) * Math.PI / 180 + rot, x = g.C[0] + bc.r * Math.cos(a), y = g.C[1] + bc.r * Math.sin(a);
    c.drawImage(A.pump_bolt, x - (g.bolt.cx - g.bolt.x), y - (g.bolt.cy - g.bolt.y), g.bolt.w, g.bolt.h);
  }
  for (let k = 0; k < hc.n; k++) {
    const a = (hc.th0 + k * 360 / hc.n) * Math.PI / 180 + rot, x = g.C[0] + hc.r * Math.cos(a), y = g.C[1] + hc.r * Math.sin(a);
    c.drawImage(A.pump_hole, x - (g.hole.cx - g.hole.x), y - (g.hole.cy - g.hole.y), g.hole.w, g.hole.h);
  }
  // plunger, then crosshead + pony rod + clamp (the clamp holds the plunger's neck)
  const p = g.plunger, r = g.recip;
  c.drawImage(A.pump_plunger, p.x + s.d, p.y, p.w, p.h);
  c.drawImage(A.pump_recip, r.x + s.d, r.y, r.w, r.h);
  // the rod: shank, small end round the crosshead pin, the pin's face, then the big end on the crank pin
  c.save(); c.translate(s.px, s.py); c.rotate(s.phi);
  const sh = g.shank; c.drawImage(A.pump_shank, sh.x0, -sh.hw, sh.x1 - sh.x0, 2 * sh.hw);
  c.restore();
  c.save(); c.translate(s.xc, g.pinY); c.rotate(s.phi);
  const sm = g.small; c.drawImage(A.pump_small, sm.x - sm.cx, sm.y - sm.cy, sm.w, sm.h);
  c.restore();
  const xp = g.xpin; c.drawImage(A.pump_xpin, xp.x + s.d, xp.y, xp.w, xp.h);
  c.save(); c.translate(s.px, s.py); c.rotate(s.phi);
  const h = g.bigend.half; c.drawImage(A.pump_bigend, -h, -h, 2 * h, 2 * h);
  c.restore();
}

function pumpValves(c, t) {
  const g = G.pump, [ld, ls] = valveLift(t);
  for (const [v, lift, key] of [[g.dvalve, ld, 'dspring'], [g.svalve, ls, 'sspring']]) {
    const L = lift * v.lift, sp = v.spring, h = sp[3] - sp[1];
    c.drawImage(A['pump_' + key], sp[0], sp[1], sp[2] - sp[0], h - L);              // squeezed from below by the ball
    const b = g.ball; c.drawImage(A.pump_ball, v.ball[0] - (b.cx - b.x), v.ball[1] - L - (b.cy - b.y), b.w, b.h);
  }
  place(c, 'pump_sband', g.sband);                                                   // the suction seat's front face
}

// sand grains carried through the open valves: through the seat's bore, out round the ball and up beside it (they
// move with the flow that has passed, so they stop when the valve shuts)
function pumpGrains(c, t) {
  const g = G.pump, [fd, fs] = valveFlow(t), [ld, ls] = valveLift(t), rb = g.ball.r;
  for (const [v, F, lift, seed, y0, y1] of [[g.dvalve, fd, ld, 1, 396, 304], [g.svalve, fs, ls, 2, 786, 690]]) {
    if (lift < .04) continue;
    const bx = v.ball[0], by = v.ball[1] - lift * v.lift;
    for (let i = 0; i < 26; i++) {
      const R = rng(seed * 1000 + i), side = R() < .5 ? -1 : 1, sp = .8 + .5 * R(), ph = R(), q = ((F * 2.6 * sp + ph) % 1 + 1) % 1;
      const y = lerp(y0, y1, q), dyb = (y - by) / rb;
      let x;
      if (dyb > 1.02) x = bx + side * (3 + 9 * R());                                        // in the seat's bore
      else if (dyb > 0) x = bx + side * ((rb + 2.5 + 2 * R()) * Math.sqrt(Math.max(0, 1 - dyb * dyb)) + 3);   // the gap under the ball
      else x = bx + side * (rb + 3 + 4 * R());                                              // up beside it
      const a = Math.min(1, q * 5, (1 - q) * 4) * clamp(lift * 4) * .9; if (a < .03) continue;
      c.globalAlpha = a; c.fillStyle = R() < .6 ? '#e3cc98' : '#c2a679';
      c.beginPath(); c.arc(x, y, .85 + .55 * R(), 0, TAU); c.fill();
    }
  }
  c.globalAlpha = 1;
}

function scene_pump(c, t) {
  clear(c, '#1b1d21'); applyCam(c, camAt(CAM_4, t));
  pic(c, 'pump');
  motionBlur(c, 6, 1 / 60, (cx, dt) => pumpMoving(cx, t + dt));
  pumpValves(c, t);
}
function labels_pump(c, t, T) {
  const d = pumpAt(t).d, t0 = SC.pump[0];
  labels(c, T, [[t0 + .7, t0 + 3.9, 232, 514, 60, -250, 'Crankshaft'], [t0 + 1.2, t0 + 4.3, 430, 505, 30, 170, 'Connecting rod'],
    [t0 + 1.7, t0 + 4.6, 660 + d, 428, 40, -170, 'Crosshead'], [t0 + 2.3, t0 + 6.4, 1150 + d, 470, -40, -170, 'Plunger'],
    [t0 + 4.5, t0 + 8.1, 1347, 318, -70, -80, 'Discharge valve'], [t0 + 4.9, t0 + 8.1, 1351, 760, -70, 90, 'Suction valve']]);
}
