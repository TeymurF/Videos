// Scene 3: a lab distillation (src/assets/lab.webp, made ready by tools/prep_lab.py).
//
// The burner heats the flask; the thermometer at the side arm reads the vapour's temperature. Each fraction boils
// off over its own range: its vapour rises up the still head, goes along the side arm into the condenser, turns
// back to liquid on the cold inner tube and runs down to the tip, where it drips into the receiver. When the
// temperature reaches the next cut, the receiver is taken away (it joins a row) and an empty one is put under the
// tip. The lightest part (gas) does not condense at all: it comes out of the tip as vapour. What will not boil by
// ~350 C stays in the flask: the heavy residue.
const LB = LAB, LB_W = LAB.W + LAB.EXT, LB_H = LAB.H;
const FR = {   // the fractions (colours used all through the film); boiling ranges at normal pressure
  gas: { name: 'Gas', c: 'C1–C4', t: 'below 30 °C', col: [143, 211, 255] },
  gasoline: { name: 'Naphtha', c: 'C5–C10', t: '30–180 °C', col: [246, 238, 196] },
  kerosene: { name: 'Kerosene', c: 'C10–C14', t: '180–260 °C', col: [244, 218, 128] },
  diesel: { name: 'Gas oil', c: 'C14–C20', t: '260–350 °C', col: [234, 172, 66] },
  lube: { name: 'Lubricating oil', c: 'C20–C35', t: '350–500 °C', col: [214, 124, 48] },
  fuel: { name: 'Fuel oil', c: 'C35–C50', t: '500–580 °C', col: [140, 72, 40] },
  residue: { name: 'Residue', c: 'C50+', t: 'above 580 °C', col: [70, 52, 46] },
  atres: { name: 'Residue', c: 'C20+', t: 'above 350 °C', col: [96, 62, 44] },   // what the first column leaves
};
const rgba = (c, a) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;

// ---------- the run (film time) ----------
// Everything is scheduled by what reaches the tip ("arrival" time); the vapour seen further up the way left the flask
// earlier by LAG s (its colour and amount at length s are those that will reach the tip (L - s) / L * LAG later).
const LT = { on: 16.0, off: 32.6, swap: .9, LAG: 1.6 };
// stages at the tip: [fraction, start, end, temperature at start, at end]
const LSTAGE = [['gas', 18.4, 20.0, 24, 30], ['gasoline', 20.2, 24.4, 30, 180], ['kerosene', 25.3, 28.9, 180, 260], ['diesel', 29.8, 33.4, 260, 350]];
const CUT = [24.4, 28.9, 33.4];                   // the receiver is taken away here
function labTemp(T) {   // the vapour temperature at the thermometer, C (what is arriving now)
  const st = LSTAGE;
  if (T < st[0][1]) return lerp(20, st[0][3], smooth((T - LT.on - .4) / (st[0][1] - LT.on - .4)));
  for (let k = 0; k < st.length; k++) {
    const [, t0, t1, a, b] = st[k];
    if (T < t0) return lerp(st[k - 1][4], a, smooth((T - st[k - 1][2]) / (t0 - st[k - 1][2])));
    if (T <= t1) return lerp(a, b, (T - t0) / (t1 - t0));
  }
  return 350 - 45 * smooth((T - st[3][2]) / 5);   // the burner is off: it cools
}
// the fraction (and its colour) of what boils at t C; blended over +-8 C at each cut
const CUTS_C = [[30, 'gas', 'gasoline'], [180, 'gasoline', 'kerosene'], [260, 'kerosene', 'diesel']];
function colAtTemp(t) {
  let c = FR.gas.col;
  for (const [tc, f0, f1] of CUTS_C) { if (t > tc - 8) { const k = smooth((t - tc + 8) / 16); c = FR[f0].col.map((v, i) => lerp(v, FR[f1].col[i], k)); } }
  return c;
}
// how much is coming to the tip at arrival time t (0..1): it slows between the cuts while the receiver is changed
function rateArr(t) {
  let r = 0;
  for (const [, t0, t1] of LSTAGE) r = Math.max(r, smooth((t - t0 + .35) / .5) * (1 - smooth((t - t1 + .05) / .45)));
  return Math.max(r * .9 + .1 * (t > LSTAGE[0][1] - .4 && t < LSTAGE[3][2]), 0) * (t < LSTAGE[3][2] + .3);
}
// how far each liquid stage has got (0..1)
const stageK = (k, T) => clamp((T - LSTAGE[k][1]) / (LSTAGE[k][2] - LSTAGE[k][1]));
const FILLS = [.56, .40, .48];                    // each receiver's final fill (of its body): gasoline, kerosene, diesel
function labLevel(T) {   // the flask's level follows what has left it (LAG earlier than the drips)
  let v = 0; for (let k = 1; k < 4; k++) v += FILLS[k - 1] * stageK(k, T + LT.LAG * .8);
  return lerp(LB.LEVEL0, 566, v / (FILLS[0] + FILLS[1] + FILLS[2]) * .94 + .06 * smooth((T + LT.LAG - LSTAGE[0][1]) / (LSTAGE[0][2] - LSTAGE[0][1])));
}
function burner(T) { return smooth((T - LT.on) / .5) * (1 - smooth((T - LT.off) / .4)); }

// ---------- receivers: each sits under the tip while its fraction comes, then moves to its place in the row ----------
// The row builds to the right: diesel, kerosene, gasoline (heavy to light, as from the flask outwards).
const SLOT = 160;
function bottles(T) {
  const out = [];
  for (let k = 0; k < 3; k++) {
    const tin = k === 0 ? -1 : CUT[k - 1] + LT.swap * .45, tout = CUT[k];
    if (k > 0 && T < tin) continue;
    let x = LB.BOT.cx, a = 1;
    if (k > 0) { const e = S5((T - tin) / (LT.swap * .55)); x -= 80 * (1 - e); a = smooth((T - tin) / (LT.swap * .4)); }
    x += (3 - k) * SLOT * S5((T - tout) / LT.swap);
    out.push({ k, x, fill: FILLS[k] * stageK(k + 1, T), f: LSTAGE[k + 1][0], a });
  }
  return out;
}

// ---------- the vapour's way (picture px), by length ----------
let LPATH = null, LTOT = 0;
function pathAt(s) {   // point and direction at length s along LB.PATH
  const P = LB.PATH, L = LPATH;
  let i = 1; while (i < P.length - 1 && L[i] < s) i++;
  const k = clamp((s - L[i - 1]) / (L[i] - L[i - 1])), dx = P[i][0] - P[i - 1][0], dy = P[i][1] - P[i - 1][1], n = Math.hypot(dx, dy);
  return [P[i - 1][0] + dx * k, P[i - 1][1] + dy * k, dx / n, dy / n];
}
const S_NECK = 70, S_COND = 440;   // the flask's neck starts here; from here on (in the condenser) the vapour turns to liquid
const arrT = (T, s) => T + (LTOT - s) / LTOT * LT.LAG;   // when what is at s now reaches the tip
const fracAt = t => { for (const st of LSTAGE) if (t >= st[1] - .4 && t <= st[2] + .4) return st[0]; return null; };

// ---------- drawing ----------
function drawLab(g, T, cam) {
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.filter = 'none';
  setCam(g, cam);
  drawExt(g, A.lab_plate, LB_W, LB_H);
  const bn = burner(T);
  hoses(g);
  flaskLiquid(g, T, bn);
  flame(g, T, bn);
  thermometer(g, labTemp(T));
  vapour(g, T);
  gasPuffs(g, T);
  bottles(T).forEach(b => drawBottle(g, b));
  drips(g, T);
  g.setTransform(1, 0, 0, 1, 0, 0);
}

// the condenser's cooling water: in at the lower nipple, out at the upper one (rubber hoses)
function hoses(g) {
  const tube = (pts) => {
    g.lineCap = 'round'; g.lineJoin = 'round';
    for (const [w, col] of [[11, '#141313'], [8.5, '#2b2827'], [2.2, 'rgba(255,255,255,.16)']]) {
      g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
      g.bezierCurveTo(pts[1][0], pts[1][1], pts[2][0], pts[2][1], pts[3][0], pts[3][1]); g.stroke();
    }
  };
  tube([[735, 240], [730, 170], [700, 120], [640, -60]]);
  tube([[1166, 528], [1170, 610], [1150, 700], [1100, 870]]);
}

function flaskLiquid(g, T, bn) {
  const yL = labLevel(T), [lx, ly, lw, lh] = LB.LIQ, C = LB.FL_C, R = LB.FL_R - 2;
  g.save(); g.beginPath(); g.rect(lx, yL, lw, lh + 40); g.clip();
  g.drawImage(A.lab_liquid, lx, ly, lw, lh);
  // it darkens and thickens as the light part goes
  const dk = .55 * smooth((T - 20) / 14);
  if (dk > 0) { g.globalAlpha = dk; g.fillStyle = '#050403'; g.beginPath(); g.arc(C[0], C[1], R - 1, 0, TAU); g.fill(); g.globalAlpha = 1; }
  g.restore();
  // the surface, lit from behind: a thin bright ellipse across the sphere
  const hw = Math.sqrt(Math.max(0, R * R - (yL - C[1]) ** 2)) - 1;
  g.save(); g.globalCompositeOperation = 'lighter';
  const sg = g.createLinearGradient(C[0] - hw, 0, C[0] + hw, 0);
  sg.addColorStop(0, 'rgba(160,80,10,.0)'); sg.addColorStop(.15, 'rgba(200,110,20,.55)'); sg.addColorStop(.5, 'rgba(230,140,40,.75)'); sg.addColorStop(.85, 'rgba(200,110,20,.55)'); sg.addColorStop(1, 'rgba(160,80,10,0)');
  g.strokeStyle = sg; g.lineWidth = 1.6; g.beginPath(); g.ellipse(C[0], yL, hw, 3.2, 0, 0, PI); g.stroke();
  g.restore();
  // boiling: bubbles reach the surface and burst (more as it heats; bigger and slower as it thickens)
  const life = clamp((T - LT.on - .8) / 1.5) * bn;
  if (life > .02) {
    const R1 = rng(7), heavy = smooth((T - 27) / 6);
    g.save();
    for (let i = 0; i < 46; i++) {
      const per = lerp(.7, 1.4, heavy) * (.6 + R1()), ph = R1(), u = ((T / per + ph) % 1), xo = (R1() * 2 - 1) * hw * .85, on = R1();
      if (on > life) continue;
      const r = lerp(1.2, 3.2, R1() * .6 + heavy * .4) * Math.sin(PI * u);
      if (r < .3) continue;
      g.strokeStyle = `rgba(255,190,110,${.55 * Math.sin(PI * u)})`; g.lineWidth = .7;
      g.beginPath(); g.ellipse(C[0] + xo, yL - r * .3, r, r * .45, 0, 0, TAU); g.stroke();
    }
    g.restore();
  }
}

// a Bunsen flame: the short blue inner cone on the barrel, the outer flame spreading over the flask's round bottom
function flame(g, T, bn) {
  if (bn <= 0) return;
  const bx = LB.BURNER[0], by = 679, C = LB.FL_C, R = LB.FL_R;
  const fl = t => .86 + .14 * Math.sin(t * 31) * Math.sin(t * 13.7 + 1) + .05 * Math.sin(t * 57);
  g.save(); g.globalCompositeOperation = 'lighter';
  // the soft blue light it throws around
  let gr = g.createRadialGradient(bx, by - 12, 0, bx, by - 12, 95);
  gr.addColorStop(0, `rgba(70,90,255,${.16 * bn})`); gr.addColorStop(1, 'rgba(40,40,200,0)');
  g.fillStyle = gr; g.fillRect(bx - 95, by - 107, 190, 190);
  // the outer flame, licking round the bottom of the sphere
  for (let i = 0; i < 15; i++) {
    const th = (i / 14 - .5) * .9, w = 1 - Math.abs(th) / .5, f = fl(T * 1.3 + i * .7);
    const px = C[0] + (R + 3) * Math.sin(th), py = C[1] + (R + 3) * Math.cos(th) + 2, rr = (6 + 9 * w) * f * bn;
    gr = g.createRadialGradient(px, py, 0, px, py, rr);
    gr.addColorStop(0, `rgba(110,130,255,${.30 * bn})`); gr.addColorStop(.55, `rgba(80,60,230,${.16 * bn})`); gr.addColorStop(1, 'rgba(50,20,180,0)');
    g.fillStyle = gr; g.fillRect(px - rr, py - rr, rr * 2, rr * 2);
  }
  // the column of flame from the barrel up to the glass
  gr = g.createLinearGradient(0, by, 0, by - 20);
  gr.addColorStop(0, `rgba(90,110,255,${.5 * bn})`); gr.addColorStop(1, `rgba(90,80,255,${.12 * bn})`);
  g.fillStyle = gr; g.beginPath(); g.moveTo(bx - 17, by); g.bezierCurveTo(bx - 17, by - 10, bx - 26, by - 16, bx - 34, by - 20); g.lineTo(bx + 34, by - 20); g.bezierCurveTo(bx + 26, by - 16, bx + 17, by - 10, bx + 17, by); g.closePath(); g.fill();
  // the inner cone
  const h = 13 * fl(T) * bn;
  g.fillStyle = `rgba(90,150,255,${.5 * bn})`; g.beginPath(); g.moveTo(bx - 13, by); g.quadraticCurveTo(bx - 9, by - h, bx, by - h * 1.05); g.quadraticCurveTo(bx + 9, by - h, bx + 13, by); g.closePath(); g.fill();
  g.fillStyle = `rgba(150,210,255,${.28 * bn})`; g.beginPath(); g.moveTo(bx - 6, by); g.quadraticCurveTo(bx, by - h * .75, bx + 6, by); g.closePath(); g.fill();
  // a warm glow where it heats the glass
  gr = g.createRadialGradient(bx, by - 22, 0, bx, by - 22, 60);
  gr.addColorStop(0, `rgba(255,140,60,${.2 * bn})`); gr.addColorStop(1, 'rgba(255,120,40,0)');
  g.fillStyle = gr; g.beginPath(); g.ellipse(bx, by - 22, 70, 30, 0, 0, TAU); g.fill();
  g.restore();
}

function thermometer(g, Tc) {
  const [x, y0, y1] = LB.TH, top = lerp(y1, y0 + 6, clamp((Tc - 20) / (360 - 20)));
  g.save(); g.lineCap = 'butt';
  g.strokeStyle = 'rgba(150,10,14,.95)'; g.lineWidth = 3.2; g.beginPath(); g.moveTo(x, y1 + 2); g.lineTo(x, top); g.stroke();
  g.strokeStyle = 'rgba(235,60,60,.9)'; g.lineWidth = 1.1; g.beginPath(); g.moveTo(x - .4, y1 + 2); g.lineTo(x - .4, top + .8); g.stroke();
  g.restore();
}

// the vapour: rises off the liquid, up the neck, past the thermometer's bulb, along the side arm into the condenser,
// where it turns to liquid (the gas does not: it goes on to the tip). Then the liquid runs down the inner tube.
function vapour(g, T) {
  if (T < LT.on) return;
  const yL = labLevel(T), C = LB.FL_C, R = LB.FL_R - 4, hw = Math.sqrt(Math.max(0, R * R - (yL - C[1]) ** 2)), R1 = rng(11);
  const SM = LTOT + 10;
  g.save(); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
  // the tubes fill with it: a soft band along the way, in the colour of what is passing
  for (let s = S_NECK - 10; s < LTOT; s += 5) {
    const ta = arrT(T, s), f = fracAt(ta); if (!f) continue;
    const gas = f === 'gas'; if (!gas && s > S_COND + 120) break;
    const fade = rateArr(ta) * smooth((s - S_NECK + 10) / 30) * (gas ? .7 * (1 - smooth((s - LTOT + 60) / 60)) : 1 - smooth((s - S_COND) / 120));
    if (fade < .01) continue;
    const [x0, y0] = pathAt(s), [x1, y1] = pathAt(s + 5), col = colAtTemp(labTemp(ta)).map(v => lerp(v, 255, .2));
    const wd = s < 196 ? 26 : s < S_COND ? 15 : 12, nk = s < 120 ? .55 : 1;
    for (const [w, a] of [[wd, .07 * nk], [wd * .55, .08 * nk]]) { g.strokeStyle = rgba(col, a * fade); g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); }
  }
  // ... and moving puffs show which way it goes
  for (let i = 0; i < 190; i++) {
    const sp = 150 + R1() * 90, ph = R1(), jit = R1() * 2 - 1, sz = 3.5 + R1() * 3.5, xo = R1() * 2 - 1, th = R1();
    const s = (T * sp + ph * SM) % SM, ta = arrT(T, s), f = fracAt(ta);
    if (!f || th > rateArr(ta)) continue;
    const gas = f === 'gas';
    if (!gas && s > S_COND + 120) continue;
    let px, py;
    if (s < S_NECK) {   // from anywhere on the surface into the neck
      const k = s / S_NECK, e = k * k * (3 - 2 * k);
      px = lerp(C[0] + xo * hw * .8, C[0] + xo * 12, e); py = lerp(yL - 3, 410, k);
    } else {
      const [x, y, dx, dy] = pathAt(s), wid = s < 196 ? 12 : s < S_COND ? 6.5 : 5;
      px = x - dy * jit * wid; py = y + dx * jit * wid;
    }
    const fade = smooth(s / 30) * (gas ? 1 - smooth((s - LTOT + 40) / 40) : 1 - smooth((s - S_COND) / 120));
    const col = colAtTemp(labTemp(ta)).map(v => lerp(v, 255, .25)), r = sz * 2.3, al = .2 * fade * (gas ? .8 : 1);
    if (al < .004) continue;
    const gr = g.createRadialGradient(px, py, 0, px, py, r);
    gr.addColorStop(0, rgba(col, al)); gr.addColorStop(1, rgba(col, 0));
    g.fillStyle = gr; g.fillRect(px - r, py - r, r * 2, r * 2);
  }
  g.restore();
  // the condensed liquid: drops run along the floor of the inner tube, down to the tip
  g.save();
  const LS = LTOT - S_COND - 8;
  for (let i = 0; i < 46; i++) {
    const sp = 120 + R1() * 70, ph = R1(), th = R1(), s = S_COND + (T * sp + ph * LS) % LS, ta = arrT(T, s), f = fracAt(ta);
    if (!f || f === 'gas' || th > rateArr(ta)) continue;
    const [px, py, dx, dy] = pathAt(s), nx = -dy, ny = dx, al = .62 * smooth((s - S_COND) / 90);
    const col = colAtTemp(labTemp(ta)), ang = Math.atan2(dy, dx), qx = px + nx * 2.6, qy = py + ny * 2.6;
    g.fillStyle = rgba(col, al); g.beginPath(); g.ellipse(qx, qy, 2.6, 1.3, ang, 0, TAU); g.fill();
    g.fillStyle = `rgba(255,255,255,${al * .5})`; g.beginPath(); g.arc(qx - nx * .5 + dx * .8, qy - ny * .5 + dy * .8, .5, 0, TAU); g.fill();
  }
  g.restore();
}

// the gas does not condense: it comes out of the tip as a faint haze and spreads
function gasPuffs(g, T) {
  const [tx] = LB.TIP, ty = 538, col = FR.gas.col, R1 = rng(21);
  g.save(); g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 36; i++) {
    const per = 1.3 + R1() * .9, ph = R1(), ddx = (R1() - .5) * 70, ddy = (R1() - .35) * 46, sz0 = 3 + R1() * 3;
    const u = (T / per + ph) % 1, tb = T - u * per;
    if (fracAt(tb) !== 'gas') continue;
    const a = rateArr(tb) * Math.sin(PI * Math.sqrt(u)), sz = sz0 + 22 * u;
    const px = tx + ddx * u + Math.sin(T * 1.7 + i) * 5 * u, py = ty + 4 + ddy * u;
    const gr = g.createRadialGradient(px, py, 0, px, py, sz);
    gr.addColorStop(0, rgba(col, .15 * a)); gr.addColorStop(1, rgba(col, 0));
    g.fillStyle = gr; g.fillRect(px - sz, py - sz, sz * 2, sz * 2);
  }
  g.restore();
}

// a receiver at x (its centre), fill 0..1 of its body; liquid first (and its reflection in the bench), then the
// glass's light added over it
const BENCH = 870;
function drawBottle(g, b) {
  const B = LB.BOT, dx = b.x - B.cx, [ix0, ix1] = B.inner, top = lerp(B.floor, B.shoulder + 8, b.fill), col = FR[b.f].col;
  g.save(); g.globalAlpha = b.a;
  if (b.fill > .002) {
    const x0 = ix0 + dx, w = ix1 - ix0;
    const body = (y0, y1) => {
      const gr = g.createLinearGradient(x0, 0, x0 + w, 0);
      gr.addColorStop(0, rgba(col.map(v => v * .55), .78)); gr.addColorStop(.3, rgba(col, .72)); gr.addColorStop(.62, rgba(col.map(v => v * .9), .7)); gr.addColorStop(1, rgba(col.map(v => v * .5), .8));
      g.fillStyle = gr; g.beginPath(); g.roundRect(x0, y0, w, y1 - y0, [0, 0, 12, 12]); g.fill();
    };
    // the reflection: the liquid seen mirrored in the polished bench, fading with the distance
    for (let j = 0; j < 8; j++) {
      g.save(); g.beginPath(); g.rect(x0 - 4, BENCH + 6 + j * 8, w + 8, 8); g.clip();
      g.translate(0, 2 * BENCH + 8); g.scale(1, -1); g.globalAlpha = b.a * .2 * (1 - j / 8); body(top, B.floor);
      g.restore();
    }
    body(top, B.floor);
    // the surface
    g.fillStyle = rgba(col.map(v => Math.min(255, v * 1.08)), .9); g.beginPath(); g.ellipse(x0 + w / 2, top, w / 2, 4.5, 0, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = .8; g.beginPath(); g.ellipse(x0 + w / 2, top, w / 2 - 1, 4, 0, PI * .05, PI * .95); g.stroke();
  }
  g.globalCompositeOperation = 'lighter';
  const [bx, by, bw, bh] = LB.BOTBOX; g.drawImage(A.lab_bottle, bx + dx, by, bw, bh);
  g.restore();
}

// drops: one forms at the tip, lets go and falls through the neck into the receiver; a ring where it lands
function drips(g, T) {
  let k = -1; for (let j = 1; j < 4; j++) if (T >= LSTAGE[j][1] && T <= LSTAGE[j][2]) k = j;
  if (k < 0) return;
  const t0 = LSTAGE[k][1], per = .42, u = ((T - t0) / per) % 1, col = FR[LSTAGE[k][0]].col, tx = LB.TIP[0], ty = 537;
  const b = bottles(T).find(q => q.k === k - 1), surf = lerp(LB.BOT.floor, LB.BOT.shoulder + 8, b ? b.fill : 0);
  g.save();
  const drop = (x, y, r, st) => {
    g.fillStyle = rgba(col, .93); g.beginPath(); g.ellipse(x, y, r, r * st, 0, 0, TAU); g.fill();
    g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(x + r * .25, y + r * .3, r * .7, r * st * .6, 0, 0, TAU); g.fill();
    g.fillStyle = 'rgba(255,255,255,.75)'; g.beginPath(); g.arc(x - r * .38, y - r * .38, r * .28, 0, TAU); g.fill();
  };
  if (u < .62) { const r = 1.2 + 3.1 * (u / .62); drop(tx, ty + r * .95, r, 1.08); }
  else { const v = (u - .62) / .38, y = ty + 5 + (surf - ty - 5) * v * v; if (y < surf - 3) drop(tx, y, 3.4, 1.3); }
  const since = (T - t0) % per, rr = since / .32;
  if (rr < 1 && T - t0 > per) {
    g.strokeStyle = `rgba(255,255,255,${.55 * (1 - rr)})`; g.lineWidth = .9;
    g.beginPath(); g.ellipse(tx, surf, 4 + 26 * rr, 1.5 + 3 * rr, 0, 0, TAU); g.stroke();
  }
  g.restore();
}

async function initLab() {
  await Promise.all(['plate', 'liquid', 'bottle'].map(k => load('lab_' + k, 'assets/lab_' + k + (k === 'plate' ? '2x' : '') + '.png')));
  LPATH = [0]; for (let i = 1; i < LB.PATH.length; i++) LPATH.push(LPATH[i - 1] + Math.hypot(LB.PATH[i][0] - LB.PATH[i - 1][0], LB.PATH[i][1] - LB.PATH[i - 1][1]));
  LTOT = LPATH[LPATH.length - 1];
}
