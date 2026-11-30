// Three-phase separator, filling version: closed photo -> closed cutaway -> the shell turns transparent on an
// EMPTY vessel -> the wellstream bursts in, the vessel fills with a churning mixture -> the phases separate ->
// oil spills over the weir -> steady operation. Deterministic: renderFrame(T) draws any moment.
const W = 1920, H = 1080, IW = 1672, IH = 941, TOTAL = 34;
const S1 = Math.max(W / IW, H / IH), S2 = Math.max(W / 1774, H / 887);
const TAU = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lerp = (a, b, k) => a + (b - a) * k;
const ease = x => { x = clamp(x); return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const smooth = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const lin = (t, a, d) => clamp((t - a) / d);
function rng(seed) { let s = seed >>> 0; return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const font = (s, w = 600) => `${w} ${s}px "Golos Text", "DejaVu Sans", sans-serif`;

// ---------- geometry (cutaway-image pixels) ----------
const WIN = { x0: 334, y0: 220, x1: 1235, y1: 645, r: 48 };
const BOT = 645, FULL = 390, WEIR = { x0: 984, x1: 1031, top: 427 }, R_FINAL = 470, INLET_X = 393;
const DEMI = { x0: 962, x1: 1143, y0: 226, y1: 295 };

// ---------- timeline ----------
const T_DIS = 3.0, T_DIS_D = 1.2, T_REV = 5.4, T_REV_D = 2.4, T_GUSH = 8.6, T_FULL = 18.8, T_SEP0 = 17.8, T_SEP1 = 24.2;
const CAM = [
  [T_DIS, 800, 450, 1.18], [T_DIS + T_DIS_D, 836, 470, 1.0], [T_REV, 836, 470, 1.03], [7.7, 790, 470, 1.12],
  [8.35, 470, 432, 1.72], [10.2, 505, 442, 1.66], [11.1, 760, 470, 1.1], [15.5, 745, 482, 1.2],
  [16.4, 1085, 470, 1.6], [18.6, 1100, 472, 1.6], [19.5, 700, 485, 1.42], [23.4, 725, 488, 1.42],
  [24.4, 1045, 330, 1.7], [26.4, 1060, 335, 1.7], [27.4, 1185, 470, 1.42], [29.4, 1200, 470, 1.42],
  [30.4, 836, 470, 1.0], [TOTAL, 836, 470, 1.03],
];
const CHIPS = [
  [8.7, 10.6, '1', 'Inlet diverter: kills the momentum, spreads the wellstream'],
  [11.3, 15.4, '', 'The vessel fills: gas, oil and water still mixed'],
  [16.5, 18.7, '', 'The level tops the weir: oil spills into the oil chamber'],
  [19.6, 23.5, '2', 'Gravity: water settles, oil floats up, gas breaks out'],
  [24.4, 26.7, '3', 'Demister: strips the liquid mist out of the gas'],
  [27.4, 29.7, '4', 'Gas, oil and water leave through separate outlets'],
];
// physics-ish state, all functions of time
const J = T => T < T_GUSH ? 0 : (1 + .3 * Math.exp(-(T - T_GUSH) / .5)) * lerp(1, .45, smooth((T - 17) / 4));           // inflow
const DEPTH = T => { const k = clamp((T - T_GUSH - .2) / (T_FULL - T_GUSH - .2)); return (BOT - FULL) * (1 - Math.pow(1 - k, 1.7)); };
const FRONT = T => 410 + (WEIR.x0 - 410) * ease((T - T_GUSH - .5) / 2.6);
const SEP = T => smooth((T - T_SEP0) / (T_SEP1 - T_SEP0));
const CALM = T => smooth((T - 15) / 7);
let T_OV = 0; // when the level reaches the weir crest (solved in init)
const QOV = T => clamp((WEIR.top - (BOT - DEPTH(T))) / 37);
const DR = T => T < T_OV ? 0 : (BOT - R_FINAL) * ease((T - T_OV) / 4.6);

function camAt(T) {
  if (T <= CAM[0][0]) return { cx: CAM[0][1], cy: CAM[0][2], z: CAM[0][3] };
  for (let i = 1; i < CAM.length; i++) if (T <= CAM[i][0]) {
    const a = CAM[i - 1], b = CAM[i], k = ease((T - a[0]) / (b[0] - a[0]));
    return { cx: lerp(a[1], b[1], k), cy: lerp(a[2], b[2], k), z: Math.exp(lerp(Math.log(a[3]), Math.log(b[3]), k)) };
  }
  const L = CAM[CAM.length - 1]; return { cx: L[1], cy: L[2], z: L[3] };
}
function applyCam(c, cam, S, iw, ih, shake = 0) {
  const s = S * cam.z, hw = W / 2 / s, hh = H / 2 / s;
  const cx = clamp(cam.cx, hw, iw - hw), cy = clamp(cam.cy, hh, ih - hh);
  c.setTransform(s, 0, 0, s, W / 2 - cx * s + shake * Math.sin(GT * 57), H / 2 - cy * s + shake * Math.cos(GT * 43));
}

// ---------- assets / buffers ----------
const A = {};
const load = (k, src) => new Promise(r => { const i = new Image(); i.onload = () => { A[k] = i; r(); }; i.src = src; });
let ctx, off, offx, scr, scrx, grain = [], MIX, mixPat, GT = 0;

// ---------- liquid surfaces ----------
function leftSurf(x, T) {
  const D = DEPTH(T); if (D <= 0) return BOT + 5;
  const f = FRONT(T), prof = x < f ? 1 : Math.max(0, 1 - (x - f) / 90);
  const early = 1 - smooth((T - T_GUSH) / 4.5), mound = 22 * J(T) * early * Math.max(0, 1 - (x - 400) / 160);
  const A0 = lerp(8.5, 1.7, CALM(T)) * (1 + 1.3 * Math.exp(-(x - 400) / 150) * J(T));
  const w = A0 * (.55 * Math.sin(x * .034 - T * 2.4) + .3 * Math.sin(x * .081 + T * 3.1 + 1) + .15 * Math.sin(x * .17 - T * 5.3))
    + lerp(7, 1.2, CALM(T)) * Math.sin((x - 334) / 650 * Math.PI) * Math.sin(T * 1.25);
  const d = D * prof + mound;
  return d < .5 ? BOT + 5 : Math.min(BOT, BOT - d + w * Math.min(1, d / 12));
}
function rightSurf(x, T) {
  const d = DR(T); if (d <= 0) return BOT + 5;
  const q = QOV(T), w = lerp(4, 1.1, CALM(T)) * (.6 * Math.sin(x * .05 - T * 2.7) + .4 * Math.sin(x * .11 + T * 3.6)) + 5 * q * Math.exp(-(x - WEIR.x1) / 40) * Math.sin(T * 9 + x * .3);
  return Math.min(BOT, BOT - d + w * Math.min(1, d / 10));
}
function surfPath(c, x0, x1, f, T) {
  c.beginPath(); c.moveTo(x0, BOT + 20);
  for (let x = x0; x <= x1; x += 5) c.lineTo(x, f(Math.min(x, x1), T));
  c.lineTo(x1, f(x1, T)); c.lineTo(x1, BOT + 20); c.closePath();
}
function winPath(c) { c.beginPath(); c.roundRect(WIN.x0, WIN.y0, WIN.x1 - WIN.x0, WIN.y1 - WIN.y0, WIN.r); }

// turbid mixture: a moving pattern drawn row by row with a separation-dependent alpha
function mixture(c, x0, x1, top, T, alphaAt) {
  // two layers drifting at different speeds read as churning liquid
  for (const [sp, vy, k, ph] of [[46, 7, .62, 0], [-23, -4, .48, 300]]) {
    mixPat.setTransform(new DOMMatrix().translate(ph - T * sp, T * vy + Math.sin(T * 1.7 + ph) * 6).scale(.5));
    c.fillStyle = mixPat;
    for (let y = Math.floor(top) - 2; y < BOT + 2; y += 4) { const a = alphaAt(y) * k; if (a <= .01) continue; c.globalAlpha = a; c.fillRect(x0, y, x1 - x0, 4.2); }
  }
  // depth darkening while mixed
  const g = c.createLinearGradient(0, top, 0, BOT); g.addColorStop(0, 'rgba(30,16,4,0)'); g.addColorStop(1, 'rgba(30,16,4,.4)');
  c.globalAlpha = alphaAt((top + BOT) / 2); c.fillStyle = g; c.fillRect(x0, top, x1 - x0, BOT - top);
  c.globalAlpha = 1;
}
function foamLine(c, x0, x1, f, T, amt) {
  if (amt <= .01) return;
  c.save();
  c.lineJoin = 'round';
  c.strokeStyle = `rgba(236,222,190,${.5 * amt})`; c.lineWidth = 2 + 7 * amt;
  c.beginPath(); for (let x = x0; x <= x1; x += 5) { const y = f(x, T); if (y > BOT) { c.stroke(); c.beginPath(); continue; } c.lineTo(x, y + 2 * amt); } c.stroke();
  c.strokeStyle = 'rgba(255,244,220,.85)'; c.lineWidth = 1.1;
  c.beginPath(); for (let x = x0; x <= x1; x += 5) { const y = f(x, T); if (y > BOT) { c.stroke(); c.beginPath(); continue; } c.lineTo(x, y); } c.stroke();
  // foam clumps riding the surface
  const R = rng(77), n = Math.floor(60 * amt);
  for (let i = 0; i < n; i++) {
    const x = x0 + ((R() * (x1 - x0) + T * (20 + R() * 40)) % (x1 - x0)), y = f(x, T); if (y > BOT - 1) continue;
    c.globalAlpha = (.35 + .4 * R()) * amt; c.fillStyle = '#f3e7cf'; c.beginPath(); c.ellipse(x, y + 1, 3 + R() * 7, 1.4 + R() * 2.2, 0, 0, TAU); c.fill();
  }
  c.restore();
}

// ---------- particles ----------
function spawns(T, rate, life, seed, f, t0 = 0) {
  if (rate <= 0) return;
  for (let j = Math.max(0, Math.floor((T - life) * rate)); j <= Math.floor(T * rate); j++) {
    const R = rng(seed * 7919 + j), ts = (j + R()) / rate; if (ts < t0) continue; const age = T - ts; if (age < 0 || age > life) continue;
    f(R, age, ts);
  }
}
function droplet(c, x, y, r, col, a) {
  c.globalAlpha = a; c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
  c.globalAlpha = a * .85; c.fillStyle = 'rgba(255,250,235,.9)'; c.beginPath(); c.arc(x - r * .35, y - r * .35, r * .32, 0, TAU); c.fill();
}
function ripple(c, x, y, k, a = .7) { c.globalAlpha = a * (1 - k); c.strokeStyle = '#fff3dc'; c.lineWidth = .9; c.beginPath(); c.ellipse(x, y, 2 + 11 * k, .8 + 2.6 * k, 0, 0, TAU); c.stroke(); }
const surfAt = (x, T) => x < WEIR.x0 ? leftSurf(x, T) : x > WEIR.x1 ? rightSurf(x, T) : WEIR.top;

function inlet(c, T) {
  const j = J(T); if (j <= 0) return;
  // the gushing fan: thousands of soft, motion-blurred parcels of liquid that merge into a turbid flow
  const jj = Math.min(1, j);
  c.lineCap = 'round';
  spawns(T, 1500, 1.1, 31, (R, age, ts) => {
    const jt = J(ts); if (R() > Math.min(1, jt)) return;
    const y0 = 336 + R() * 178, vx = 110 + R() * 260 * (.7 + .3 * jt), vy = -70 + R() * 100, g = 520;
    const x = INLET_X + 2 + vx * age, y = y0 + vy * age + .5 * g * age * age;
    if (x > WIN.x1 - 4) return; const s = surfAt(x, T); if (y > s + 3) return;
    const ux = vx, uy = vy + g * age, core = R() < .25, L = core ? .04 : .028, w = core ? 9 + R() * 9 : 2.5 + R() * 5, cream = R() < .3;
    c.globalAlpha = (core ? .16 : cream ? .32 : .4) * clamp(1.2 - age / 1.1);
    c.strokeStyle = cream ? '#efe0c2' : (R() < .5 ? '#9c6428' : '#b87c38'); c.lineWidth = w;
    c.beginPath(); c.moveTo(x - ux * L, y - uy * L); c.lineTo(x, y); c.stroke();
  }, T_GUSH);
  c.globalAlpha = 1;
  // falling sheet off the diverter face
  const sy = surfAt(INLET_X + 10, T);
  if (sy > 512) {
    const g = c.createLinearGradient(INLET_X, 0, INLET_X + 22, 0); g.addColorStop(0, `rgba(110,70,26,${.75 * jj})`); g.addColorStop(.5, `rgba(190,134,62,${.8 * jj})`); g.addColorStop(1, `rgba(110,70,26,${.3 * jj})`);
    c.fillStyle = g; c.beginPath(); c.moveTo(INLET_X - 2, 512);
    for (let y = 512; y <= sy; y += 6) c.lineTo(INLET_X + 2 + (y - 512) * .06 + 2 * Math.sin(y * .2 - T * 18), y);
    for (let y = sy; y >= 512; y -= 6) c.lineTo(INLET_X + 16 + (y - 512) * .12 + 3 * Math.sin(y * .17 + T * 15), y);
    c.closePath(); c.fill();
    c.strokeStyle = `rgba(255,236,205,${.45 * jj})`; c.lineWidth = 1.2; c.setLineDash([22, 16]); c.lineDashOffset = -T * 360;
    for (let k = 0; k < 3; k++) { c.beginPath(); c.moveTo(INLET_X + 4 + k * 4, 514); c.lineTo(INLET_X + 6 + k * 5 + (sy - 512) * .09, sy); c.stroke(); }
    c.setLineDash([]);
    for (let k = 0; k < 3; k++) { const q = ((T * 2.2 + k / 3) % 1); ripple(c, INLET_X + 14, sy, q, .8 * jj); }
  }
  // turbulence haze at the inlet
  for (let k = 0; k < 6; k++) {
    const px = INLET_X + 30 + ((T * 90 + k * 47) % 260), py = 360 + 120 * ((k * .37) % 1) + 10 * Math.sin(T * 3 + k), r = 30 + 30 * ((k * .61) % 1);
    const g = c.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, `rgba(255,240,215,${.10 * Math.min(1, j)})`); g.addColorStop(1, 'rgba(255,240,215,0)');
    c.globalAlpha = 1; c.fillStyle = g; c.fillRect(px - r, py - r, r * 2, r * 2);
  }
  // spray droplets
  const rate = 330 * j;
  spawns(T, 330, 1.3, 21, (R, age, ts) => {
    if (R() > J(ts) / 1.3) return;
    const y0 = 336 + R() * 180, vx = 60 + R() * 330, vy = -170 + R() * 190, g = 430, r = .8 + R() * 2.6, kind = R();
    const x = INLET_X + vx * age * (1 - .25 * age), y = y0 + vy * age + .5 * g * age * age;
    if (x > WIN.x1 - 4) return;
    const s = surfAt(x, T);
    if (y > s) { if (s < BOT) { const k = (y - s) / 60; if (k < 1) ripple(c, x, s, k); } return; }
    const col = kind < .5 ? 'rgba(150,98,42,.92)' : kind < .82 ? 'rgba(240,226,196,.85)' : 'rgba(210,232,250,.6)';
    droplet(c, x, y, r, col, clamp(1 - age / 1.3) * .95);
  }, T_GUSH);
  // the first burst
  const b = T - T_GUSH;
  if (b > 0 && b < 1.4) {
    const R = rng(5);
    for (let i = 0; i < 260; i++) {
      const ang = -1.2 + R() * 1.9, v = 180 + R() * 420, x = INLET_X + Math.cos(ang) * v * b, y = 420 + Math.sin(ang) * v * b + .5 * 520 * b * b, r = 1 + R() * 3;
      if (y > surfAt(x, T) || x > WIN.x1) continue;
      droplet(c, x, y, r, R() < .5 ? 'rgba(150,98,42,.95)' : 'rgba(245,232,205,.9)', clamp(1 - b / 1.4));
    }
  }
}
function bubbles(c, T) {
  const agit = clamp(J(T)) * (1 - SEP(T)) * (1 - .4 * CALM(T)) + .12;
  spawns(T, 260, 6, 22, (R, age, ts) => {
    if (R() > agit) return;
    const x = 345 + R() * 630, s0 = leftSurf(x, ts); const y0 = lerp(s0, BOT - 4, R()); if (s0 >= BOT - 2) return;
    const v = 45 + R() * 70 * (1 + agit), r = .9 + R() * 2.4, y = y0 - v * age, xx = x + 2.5 * Math.sin(age * 6 + x);
    const s = leftSurf(x, T);
    if (y < s + 1) { const tp = (y0 - s) / v, k = (age - tp) / .3; if (k < 1 && k > 0) ripple(c, x, s, k, .6); return; }
    c.globalAlpha = .6; c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = .7; c.beginPath(); c.arc(xx, y, r, 0, TAU); c.stroke();
    c.fillStyle = 'rgba(255,255,255,.14)'; c.fill(); c.fillStyle = 'rgba(255,255,255,.9)'; c.beginPath(); c.arc(xx - r * .4, y - r * .4, r * .3, 0, TAU); c.fill();
  }, T_GUSH + .3);
}
function settling(c, T) {
  const sp = SEP(T), act = clamp(Math.sin(Math.PI * clamp((T - T_SEP0) / (T_SEP1 - T_SEP0 + 1.5))) * 1.3);
  if (act <= 0) return;
  spawns(T, 90, 5, 23, (R, age) => { if (R() > act) return; const x = 420 + R() * 550, y = 400 + R() * 90 + (22 + R() * 22) * age; if (y > lerp(BOT, 552, sp)) return; droplet(c, x + Math.sin(age * 2 + x) * 1.5, y, 1.2 + R() * 1.3, 'rgba(110,190,240,.8)', .85); }, T_SEP0);
  spawns(T, 45, 5, 24, (R, age) => { if (R() > act) return; const x = 430 + R() * 540, y = 630 - R() * 50 - (16 + R() * 14) * age; if (y < 480) return; droplet(c, x, y, 1.1 + R() * 1.2, 'rgba(170,104,34,.85)', .8); }, T_SEP0);
}
function mist(c, T) {
  const k = lin(T, 20.5, 2); if (k <= 0) return;
  spawns(T, 95, 8, 25, (R, age) => {
    if (R() > k) return;
    const y0 = 238 + R() * 138, vx = 60 + R() * 75, x = 420 + vx * age; if (x > DEMI.x0 + 6) return;
    const kk = clamp((x - 420) / (DEMI.x0 - 420)), ty = DEMI.y0 + 12 + R() * 46, y = lerp(y0, ty, kk * kk) + Math.sin(age * 3 + y0) * 2;
    c.globalAlpha = .55 * Math.min(1, age * 3) * (1 - Math.pow(kk, 6)); c.fillStyle = '#ffecc8'; c.beginPath(); c.arc(x, y, .7 + R() * .9, 0, TAU); c.fill();
  });
  spawns(T, 8, 1.4, 26, (R, age) => {
    if (R() > k) return;
    const x = DEMI.x0 + 10 + R() * (DEMI.x1 - DEMI.x0 - 20), y = DEMI.y1 + 160 * age * age, s = surfAt(x, T);
    if (y > s) { const ta = Math.sqrt((s - DEMI.y1) / 160), q = (age - ta) / .3; if (q < 1) ripple(c, x, s, q); return; }
    droplet(c, x, y, (1.5 + R() * 1.3) * clamp(age * 6), 'rgba(206,140,52,.92)', 1);
  });
}
function weirSpill(c, T) {
  const q = QOV(T); if (q <= 0) return;
  const yl = Math.min(leftSurf(WEIR.x0 - 2, T), WEIR.top), yr = Math.min(BOT, rightSurf(WEIR.x1 + 20, T)), th = 4 + 14 * q;
  const xo = y => WEIR.x1 + 3 + th * (.55 + .65 * clamp((y - yl) / 40)) + 1.8 * Math.sin(y * .14 - T * 13) + .9 * Math.sin(y * .37 + T * 21);
  c.save();
  const g = c.createLinearGradient(WEIR.x1, 0, WEIR.x1 + th * 1.3 + 4, 0);
  g.addColorStop(0, 'rgba(92,52,14,.9)'); g.addColorStop(.45, 'rgba(206,142,58,.88)'); g.addColorStop(.75, 'rgba(236,184,104,.8)'); g.addColorStop(1, 'rgba(140,86,26,.55)');
  c.fillStyle = g;
  c.beginPath(); c.moveTo(WEIR.x0 - 6, yl); c.quadraticCurveTo(WEIR.x0 + 22, yl - 2, WEIR.x1 + 2, yl + 1);
  for (let y = yl + 2; y <= yr; y += 4) c.lineTo(xo(y), y);
  c.lineTo(WEIR.x1 + .5, yr); c.lineTo(WEIR.x1 + .5, WEIR.top); c.lineTo(WEIR.x0, WEIR.top); c.closePath(); c.fill();
  // moving gloss streaks
  c.lineCap = 'round';
  for (let k = 0; k < 4; k++) {
    const fr = .25 + k * .18;
    c.strokeStyle = `rgba(255,232,190,${.22 + .1 * (k % 2)})`; c.lineWidth = 1 + (k % 2); c.setLineDash([30 + k * 6, 22]); c.lineDashOffset = -T * (230 + k * 25);
    c.beginPath(); c.moveTo(WEIR.x0 + 6, yl + 1); c.quadraticCurveTo(WEIR.x1 - 4, yl + .5, WEIR.x1 + 1 + th * fr * .6, yl + 5);
    for (let y = yl + 8; y <= yr; y += 6) c.lineTo(lerp(WEIR.x1 + 1, xo(y), fr), y); c.stroke();
  }
  c.setLineDash([]);
  // foam where it hits the oil
  for (let k = 0; k < 8; k++) { const ph = (T * 3 + k * .37) % 1; c.globalAlpha = .55 * (1 - ph) * q; c.fillStyle = '#f2e4c8'; c.beginPath(); c.ellipse(WEIR.x1 + 8 + th * .6 + (k - 4) * 4 + ph * 10 * (k % 2 ? 1 : -1), yr - 1, 3 + ph * 6, 1.4 + ph, 0, 0, TAU); c.fill(); }
  c.globalAlpha = 1;
  c.restore();
  // splash where it lands
  spawns(T, 70, .7, 27, (R, age) => {
    const x0 = WEIR.x1 + 6 + R() * th, vx = -40 + R() * 160, vy = -90 - R() * 80, x = x0 + vx * age, y = yr + vy * age + .5 * 500 * age * age;
    if (y > yr + 2) return; droplet(c, x, y, 1 + R() * 1.6, R() < .5 ? 'rgba(196,128,44,.9)' : 'rgba(245,230,200,.8)', clamp(1 - age / .7) * q);
  }, T_OV);
}
// flow glints along the outside pipes
const PIPES = [[[0, 330], [228, 330]], [[1052, 100], [1052, 62], [1090, 44], [1440, 44]], [[1355, 508], [1480, 508]], [[1345, 628], [1480, 628]]];
function pipeFlow(c, T) {
  PIPES.forEach((p, pi) => {
    const a = pi === 0 ? lin(T, T_GUSH - .2, .4) : lin(T, pi === 1 ? 14 : 21.5, 1.2); if (a <= .01) return;
    let L = 0; const seg = []; for (let i = 1; i < p.length; i++) { const l = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); seg.push(l); L += l; }
    const sp = pi === 0 ? 200 * Math.max(.5, J(T)) : 80;
    for (let d = (T * sp) % 40; d < L; d += 40) {
      let dd = d, i = 0; while (i < seg.length - 1 && dd > seg[i]) { dd -= seg[i]; i++; }
      const k = dd / seg[i], x = lerp(p[i][0], p[i + 1][0], k), y = lerp(p[i][1], p[i + 1][1], k);
      const g = c.createRadialGradient(x, y, 0, x, y, 8); g.addColorStop(0, `rgba(255,255,255,${.6 * a * Math.min(1, d / 30, (L - d) / 30)})`); g.addColorStop(1, 'rgba(255,255,255,0)');
      c.globalAlpha = 1; c.fillStyle = g; c.fillRect(x - 8, y - 8, 16, 16);
    }
  });
}

// ---------- the liquid body ----------
function liquid(c, T) {
  const D = DEPTH(T), sp = SEP(T);
  c.save(); winPath(c); c.clip();
  if (D > 0) {
    c.save(); surfPath(c, WIN.x0 - 2, WEIR.x0, leftSurf, T); c.clip();
    const shift = (BOT - FULL) - D;
    c.drawImage(A.clean, WIN.x0 * 2, 360 * 2, (WEIR.x0 - WIN.x0) * 2, (BOT + 4 - 360) * 2, WIN.x0, 360 + shift, WEIR.x0 - WIN.x0, BOT + 4 - 360);
    let top = BOT; for (let x = WIN.x0; x <= WEIR.x0; x += 20) top = Math.min(top, leftSurf(x, T));
    const yb = lerp(BOT + 30, 556, sp), yo = lerp(top - 10, 474, sp), fade = 1 - Math.pow(sp, 3);
    mixture(c, WIN.x0, WEIR.x0, top, T, y => .93 * fade * smooth((y - yo) / 26) * smooth((yb - y) / 26));
    c.restore();
    foamLine(c, WIN.x0, WEIR.x0 - 1, leftSurf, T, clamp(J(T) * (1 - CALM(T) * .8)) * (1 - sp * .85) + .1);
  }
  const dr = DR(T);
  if (dr > 0) {
    c.save(); surfPath(c, WEIR.x1, WIN.x1 + 2, rightSurf, T); c.clip();
    const yr = BOT - dr;
    c.drawImage(A.clean, 795 * 2, 398 * 2, 185 * 2, 160 * 2, WEIR.x1, yr - 6, WIN.x1 - WEIR.x1 + 4, BOT - yr + 10);
    const g = c.createLinearGradient(0, yr, 0, BOT); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(20,10,2,.45)'); c.fillStyle = g; c.fillRect(WEIR.x1, yr, WIN.x1 - WEIR.x1 + 4, BOT - yr + 4);
    const mR = .85 * (1 - smooth((T - 18.3) / 5));
    mixture(c, WEIR.x1, WIN.x1 + 2, yr - 8, T, () => mR);
    c.restore();
    foamLine(c, WEIR.x1 + 1, WIN.x1, rightSurf, T, .15 + .6 * QOV(T) * (1 - CALM(T) * .5));
  }
  bubbles(c, T); settling(c, T); mist(c, T); inlet(c, T); weirSpill(c, T);
  c.restore(); c.globalAlpha = 1;
}

// ---------- shell (closed state) and the reveal sweep ----------
function shell(c, T) {
  const k = (T - T_REV) / T_REV_D;
  if (k <= 0) { c.drawImage(A.shell, 0, 0, IW, IH); return; }
  if (k >= 1) return;
  const fx = lerp(WIN.x0 - 160, WIN.x1 + 170, ease(k));
  offx.setTransform(1, 0, 0, 1, 0, 0); offx.globalCompositeOperation = 'source-over';
  offx.clearRect(0, 0, off.width, off.height); offx.drawImage(A.shell, 0, 0);
  offx.globalCompositeOperation = 'destination-out';
  const g = offx.createLinearGradient((fx - 150) * 2, 0, (fx + 10) * 2, 0); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  offx.fillStyle = g; offx.fillRect(0, 0, (fx + 10) * 2, off.height);
  c.drawImage(off, 0, 0, IW, IH);
  c.save(); winPath(c); c.clip();
  const gl = c.createLinearGradient(fx - 90, 0, fx + 20, 0); gl.addColorStop(0, 'rgba(255,240,215,0)'); gl.addColorStop(.6, 'rgba(255,240,215,.3)'); gl.addColorStop(1, 'rgba(255,240,215,0)');
  c.fillStyle = gl; c.fillRect(fx - 90, WIN.y0, 110, WIN.y1 - WIN.y0); c.restore();
}

// ---------- labels (drawn on the image, in the style of the source) ----------
function phaseLabel(c, x, y, s, border, fill, a) {
  c.save(); c.globalAlpha = a; c.font = font(30, 700); const w = c.measureText(s).width + 34;
  c.fillStyle = fill; c.beginPath(); c.roundRect(x - w / 2, y - 22, w, 44, 9); c.fill(); c.strokeStyle = border; c.lineWidth = 3; c.stroke();
  c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s, x, y + 1); c.restore();
}
function callout(c, x0, y0, t1, t2, ax, ay, lx, ly, a) {
  c.save(); c.globalAlpha = a;
  c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.moveTo(lx, ly); c.lineTo(ax, ay); c.stroke();
  c.fillStyle = '#fff'; c.beginPath(); c.arc(ax, ay, 5, 0, TAU); c.fill();
  c.font = font(22, 700); const w = Math.max(c.measureText(t1).width, (c.font = font(17, 500), c.measureText(t2).width)) + 26;
  c.fillStyle = 'rgba(238,238,236,.94)'; c.beginPath(); c.roundRect(x0, y0, w, 58, 7); c.fill(); c.strokeStyle = 'rgba(60,60,60,.8)'; c.lineWidth = 1.2; c.stroke();
  c.fillStyle = '#16181b'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = font(22, 700); c.fillText(t1, x0 + w / 2, y0 + 19); c.font = font(17, 500); c.fillText(t2, x0 + w / 2, y0 + 41);
  c.restore();
}
function labels(c, T) {
  const a = lin(T, 30.2, .7); if (a <= 0) return;
  phaseLabel(c, 766, 300, 'Gas', '#e9b824', 'rgba(44,32,12,.8)', a);
  phaseLabel(c, 767, 452, 'Oil', '#e0761e', 'rgba(44,24,8,.84)', a);
  phaseLabel(c, 766, 598, 'Water', '#2aa3e0', 'rgba(6,30,48,.84)', a);
  callout(c, 404, 268, 'Inlet Diverter', '(Flow Distribution)', 396, 386, 432, 326, a);
  callout(c, 1046, 354, 'Weir', '(oil spills into the oil chamber)', 1031, 436, 1070, 412, a);
}
function principleGlow(c, T) {
  [708, 762, 815, 870].forEach((ry, i) => {
    const t0 = 30.9 + i * .55, a = Math.min(lin(T, t0, .3), 1 - lin(T, t0 + .9, .5)); if (a <= 0) return;
    c.save(); c.globalAlpha = a; c.strokeStyle = '#ffd166'; c.lineWidth = 2.5; c.shadowColor = '#ffd166'; c.shadowBlur = 12;
    c.beginPath(); c.roundRect(36, ry - 25, 310, 50, 8); c.stroke(); c.restore();
  });
}

// ---------- screen overlays ----------
function chips(c, T) {
  for (const [a, b, n, s] of CHIPS) {
    const al = Math.min(lin(T, a + .2, .35), 1 - lin(T, b - .3, .3)); if (al <= 0) return void 0 || null;
    c.save(); c.globalAlpha = al; c.font = font(34, 600);
    const tw = c.measureText(s).width, pad = n ? 96 : 40, bw = tw + pad + 34, x = W / 2 - bw / 2, y = 950 + (1 - al) * 14;
    c.fillStyle = 'rgba(14,30,58,.9)'; c.beginPath(); c.roundRect(x, y, bw, 80, 14); c.fill();
    c.strokeStyle = 'rgba(205,220,240,.85)'; c.lineWidth = 2; c.stroke();
    if (n) { c.fillStyle = '#1d3a6b'; c.beginPath(); c.arc(x + 50, y + 40, 25, 0, TAU); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 2.5; c.stroke(); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = font(30, 700); c.fillText(n, x + 50, y + 41); }
    c.fillStyle = '#fff'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.font = font(34, 600); c.fillText(s, x + pad, y + 42);
    c.restore();
  }
}
function postFX(c, T) {
  c.setTransform(1, 0, 0, 1, 0, 0);
  const v = c.createRadialGradient(W / 2, H / 2, H * .45, W / 2, H / 2, H * 1.05); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.36)');
  c.fillStyle = v; c.fillRect(0, 0, W, H);
  c.globalAlpha = .045; c.globalCompositeOperation = 'overlay'; c.drawImage(grain[Math.floor(T * 24) % grain.length], 0, 0, W, H); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
  const f = Math.max(1 - lin(T, 0, .6), lin(T, TOTAL - .8, .8));
  if (f > 0) { c.fillStyle = `rgba(0,0,0,${f})`; c.fillRect(0, 0, W, H); }
}

function renderFrame(T) {
  T = clamp(T, 0, TOTAL - 1e-3); GT = T;
  const c = ctx; c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.fillStyle = '#000'; c.fillRect(0, 0, W, H);
  const k1 = lin(T, T_DIS, T_DIS_D);
  if (k1 < 1) {
    const z = 1 + .14 * smooth(T / T_DIS) + .16 * ease(k1);
    applyCam(c, { cx: lerp(887, 850, smooth(T / 4)), cy: lerp(443, 432, smooth(T / 4)), z }, S2, 1774, 887);
    c.drawImage(A.closed, 0, 0, 1774, 887);
  }
  if (k1 > 0) {
    const d = k1 < 1 ? scrx : c;
    if (k1 < 1) { d.setTransform(1, 0, 0, 1, 0, 0); d.clearRect(0, 0, W, H); }
    const shake = T > T_GUSH ? 7 * Math.exp(-(T - T_GUSH) / .7) + 1.2 * clamp(J(T) - .5) : 0;
    applyCam(d, camAt(T), S1, IW, IH, shake);
    d.globalAlpha = 1;
    d.drawImage(A.empty, 0, 0, IW, IH);
    if (T > T_GUSH - .1) liquid(d, T);
    pipeFlow(d, T);
    d.globalAlpha = 1;
    shell(d, T);
    labels(d, T);
    principleGlow(d, T);
    d.globalAlpha = 1;
    if (k1 < 1) { c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = smooth(k1); c.drawImage(scr, 0, 0); c.globalAlpha = 1; }
  }
  c.setTransform(1, 0, 0, 1, 0, 0);
  chips(c, T);
  postFX(c, T);
}

function makeMixture() {
  // the real emulsion band of the image, mirrored into a seamless tile and lifted into a frothy brown
  const tw = 720, th = 136, cv = document.createElement('canvas'); cv.width = tw * 2; cv.height = th * 2; const g = cv.getContext('2d');
  g.filter = 'sepia(.55) saturate(1.35) brightness(1.9) contrast(.85)';
  const src = [420 * 2, 500 * 2, 280 * 2, 44 * 2];
  g.drawImage(A.clean, ...src, 0, 0, tw, th);
  g.save(); g.translate(tw * 2, 0); g.scale(-1, 1); g.drawImage(A.clean, ...src, 0, 0, tw, th); g.restore();
  g.save(); g.translate(0, th * 2); g.scale(1, -1); g.drawImage(A.clean, ...src, 0, 0, tw, th); g.translate(tw * 2, 0); g.scale(-1, 1); g.drawImage(A.clean, ...src, 0, 0, tw, th); g.restore();
  g.filter = 'none'; return cv;
}

async function init() {
  const cv = document.getElementById('cv'); ctx = cv.getContext('2d'); ctx.imageSmoothingQuality = 'high';
  await Promise.all([load('empty', 'assets/empty2x.png'), load('clean', 'assets/clean2x.png'), load('closed', 'assets/closed2x.png'), load('shell', 'assets/shell2x.png'),
    document.fonts.load(font(34, 600), 'Aa'), document.fonts.load(font(30, 700), 'Aa'), document.fonts.load(font(17, 500), 'Aa')]);
  scr = document.createElement('canvas'); scr.width = W; scr.height = H; scrx = scr.getContext('2d'); scrx.imageSmoothingQuality = 'high';
  off = document.createElement('canvas'); off.width = A.shell.width; off.height = A.shell.height; offx = off.getContext('2d');
  MIX = makeMixture(); mixPat = ctx.createPattern(MIX, 'repeat');
  for (let i = 0; i < 4; i++) { const g = document.createElement('canvas'); g.width = 480; g.height = 270; const gx = g.getContext('2d'), im = gx.createImageData(480, 270), R = rng(90 + i); for (let p = 0; p < im.data.length; p += 4) { const v = R() * 255; im.data[p] = im.data[p + 1] = im.data[p + 2] = v; im.data[p + 3] = 255; } gx.putImageData(im, 0, 0); grain.push(g); }
  for (let t = T_GUSH; t < T_FULL; t += .01) if (BOT - DEPTH(t) <= WEIR.top) { T_OV = t; break; }
  window.READY = true;
  const moves = [7.7, 10.2, 15.5, 18.6, 23.4, 26.4, 29.4].map(t => ({ t: t - .1, type: 'move' }));
  return { total: TOTAL, scenes: [], events: [{ t: T_DIS + .1, type: 'whoosh' }, { t: T_REV, type: 'reveal' }, ...moves],
    tl: { gush: T_GUSH, full: T_FULL, overflow: T_OV, sep0: T_SEP0, sep1: T_SEP1 },
    focus: { inlet: [8.4, 10.4], weir: [16.4, 18.6], middle: [19.5, 23.4], demister: [24.4, 26.4], outlets: [27.4, 29.4] } };
}
