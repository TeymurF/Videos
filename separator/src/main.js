// Three-phase separator: closed photo -> closed cutaway image -> the shell turns transparent ->
// camera tour of the live interior. Deterministic: renderFrame(T) draws any moment.
const W = 1920, H = 1080, IW = 1672, IH = 941, TOTAL = 28;
const S1 = Math.max(W / IW, H / IH), S2 = Math.max(W / 1774, H / 887);
const TAU = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lerp = (a, b, k) => a + (b - a) * k;
const ease = x => { x = clamp(x); return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const smooth = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const lin = (t, a, d) => clamp((t - a) / d);
function rng(seed) { let s = seed >>> 0; return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const font = (s, w = 600) => `${w} ${s}px "Golos Text", "DejaVu Sans", sans-serif`;

// ---------- geometry of the cutaway image (original pixels) ----------
const WIN = { x0: 334, y0: 220, x1: 1235, y1: 645, r: 48 };
const LV = { gas: 390, oilBot: 478, water: 552, weirX0: 984, weirX1: 1031, weirTop: 427 };
const DEMI = { x0: 962, x1: 1143, y0: 226, y1: 295 };
// keep-out rectangles for the wave warp (labels baked into the image)
const NOWARP = [[712, 425, 822, 478], [700, 565, 830, 620], [395, 265, 580, 330]];

// ---------- timeline ----------
const T_DISSOLVE = 3.6, T_DIS_D = 1.2, T_REVEAL = 6.3, T_REV_D = 2.9;
const CAM = [ // [time, cx, cy, zoom] in cutaway-image pixels, eased between keys
  [T_DISSOLVE, 800, 450, 1.18], [T_DISSOLVE + T_DIS_D, 836, 470, 1.0], [9.4, 836, 470, 1.035],
  [10.6, 520, 445, 1.62], [13.1, 545, 448, 1.62], [14.2, 735, 455, 1.42], [16.7, 760, 458, 1.42],
  [17.8, 1045, 335, 1.68], [20.0, 1060, 335, 1.68], [21.1, 1185, 470, 1.42], [23.4, 1200, 470, 1.42],
  [24.6, 836, 470, 1.0], [TOTAL, 836, 470, 1.025],
];
const STEPS = [
  [10.6, 13.4, '1', 'Inlet diverter: breaks the momentum and spreads the flow'],
  [14.2, 17.0, '2', 'Gravity: gas rises, water settles, oil floats in between'],
  [17.8, 20.3, '3', 'Demister: strips the liquid mist out of the gas'],
  [21.1, 23.7, '4', 'Gas, oil and water leave through separate outlets'],
];
function camAt(T) {
  if (T <= CAM[0][0]) return { cx: CAM[0][1], cy: CAM[0][2], z: CAM[0][3] };
  for (let i = 1; i < CAM.length; i++) if (T <= CAM[i][0]) {
    const a = CAM[i - 1], b = CAM[i], k = ease((T - a[0]) / (b[0] - a[0]));
    return { cx: lerp(a[1], b[1], k), cy: lerp(a[2], b[2], k), z: Math.exp(lerp(Math.log(a[3]), Math.log(b[3]), k)) };
  }
  const L = CAM[CAM.length - 1]; return { cx: L[1], cy: L[2], z: L[3] };
}
function applyCam(ctx, c, S, iw, ih) {
  const s = S * c.z, hw = W / 2 / s, hh = H / 2 / s;
  const cx = clamp(c.cx, hw, iw - hw), cy = clamp(c.cy, hh, ih - hh);
  ctx.setTransform(s, 0, 0, s, W / 2 - cx * s, H / 2 - cy * s);
}

// ---------- assets ----------
const A = {};
const load = (k, src) => new Promise(r => { const i = new Image(); i.onload = () => { A[k] = i; r(); }; i.src = src; });
let ctx, off, offx, scr, scrx, grain = [];

// ---------- interior animation (cutaway-image coordinates) ----------
function winPath(c) { c.beginPath(); c.roundRect(WIN.x0, WIN.y0, WIN.x1 - WIN.x0, WIN.y1 - WIN.y0, WIN.r); }
function waves(c, T) {
  const bands = [[372, 404, 1.7, .045, 2.2], [462, 496, 1.3, .038, 1.7], [532, 566, 1.4, .05, 1.9]];
  for (const [y0, y1, A0, k, w] of bands) for (let x = 338; x < LV.weirX0 - 4; x += 6) {
    if (NOWARP.some(r => x + 6 > r[0] && x < r[2] && y1 > r[1] && y0 < r[3])) continue;
    for (let y = y0; y < y1; y += 3) {
      const env = Math.sin(Math.PI * (y - y0 + 1.5) / (y1 - y0));
      const dy = A0 * env * (Math.sin(x * k - T * w) * .7 + Math.sin(x * k * 2.3 + T * w * 1.4 + 1) * .3);
      c.drawImage(A.open, x * 2, y * 2, 12, 6, x, y + dy, 6.05, 3.05);
    }
  }
}
function spawns(T, rate, life, seed, f) {
  for (let j = Math.max(0, Math.floor((T - life) * rate)); j <= Math.floor(T * rate); j++) {
    const R = rng(seed * 7919 + j), ts = (j + R()) / rate, age = T - ts; if (age < 0 || age > life) continue;
    f(R, age, j);
  }
}
function droplet(c, x, y, r, col, a) {
  c.globalAlpha = a; c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
  c.globalAlpha = a * .9; c.fillStyle = 'rgba(255,255,255,.85)'; c.beginPath(); c.arc(x - r * .35, y - r * .35, r * .35, 0, TAU); c.fill();
}
function ripple(c, x, y, k, a = .7) { c.globalAlpha = a * (1 - k); c.strokeStyle = '#fff3dc'; c.lineWidth = .8; c.beginPath(); c.ellipse(x, y, 2 + 9 * k, .8 + 2.2 * k, 0, 0, TAU); c.stroke(); }
function interior(c, T) {
  c.save(); winPath(c); c.clip();
  // inlet spray off the diverter
  spawns(T, 140, 1.1, 11, (R, age) => {
    const y0 = 340 + R() * 165, vx = 70 + R() * 230, vy = -60 + R() * 80, g = 300, r = .8 + R() * 1.8, oil = R() < .55;
    let x = 393 + vx * age * (1 - .28 * age), y = y0 + vy * age + .5 * g * age * age;
    const surf = y0 < LV.gas ? LV.gas : 1e9;
    if (y > surf) { // landed: ripple at the impact point
      let ta = 0; for (let s = 0; s < 30; s++) { const tt = age * s / 30, yy = y0 + vy * tt + .5 * g * tt * tt; if (yy > surf) { ta = tt; break; } }
      const k = (age - ta) / .35; if (k < 1) ripple(c, 393 + vx * ta * (1 - .28 * ta), surf, k); return;
    }
    if (y0 >= LV.gas) { if (age > .45) return; droplet(c, x, y, r * .8, 'rgba(255,255,255,.35)', .6 * (1 - age / .45)); return; }
    droplet(c, x, y, r, oil ? 'rgba(196,128,40,.85)' : 'rgba(225,240,255,.6)', clamp(1 - age / 1.1) * .95);
  });
  // gas bubbles rising out of the liquid
  spawns(T, 85, 9, 12, (R, age) => {
    const x0 = 410 + 565 * Math.pow(R(), 1.5), y0 = 405 + R() * 230, v = 22 + R() * 40, r = .9 + R() * 2.1, ph = R() * TAU;
    const y = y0 - v * age, x = x0 + 2.2 * Math.sin(age * 5 + ph);
    if (y < LV.gas + 2) { const tp = (y0 - LV.gas - 2) / v, k = (age - tp) / .3; if (k < 1) ripple(c, x0, LV.gas, k, .55); return; }
    c.globalAlpha = .75; c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = .6; c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke();
    c.fillStyle = 'rgba(255,255,255,.12)'; c.fill();
    c.fillStyle = 'rgba(255,255,255,.9)'; c.beginPath(); c.arc(x - r * .4, y - r * .4, r * .3, 0, TAU); c.fill();
  });
  // water droplets settling out of the oil, oil droplets lifting out of the water
  spawns(T, 26, 9, 13, (R, age) => {
    const x0 = 440 + R() * 530, y0 = 396 + R() * 74, v = 9 + R() * 10, y = y0 + v * age;
    if (y > LV.water) return; droplet(c, x0 + Math.sin(age + x0) * 1.5, y, 1.1 + R() * 1.1, 'rgba(110,190,240,.75)', .8);
  });
  spawns(T, 14, 10, 14, (R, age) => {
    const x0 = 450 + R() * 520, y0 = 600 - R() * 40, v = 6 + R() * 6, y = y0 - v * age;
    if (y < LV.oilBot + 4) return; droplet(c, x0, y, 1 + R() * 1.1, 'rgba(160,96,28,.8)', .75);
  });
  // liquid mist carried by the gas toward the demister
  spawns(T, 90, 8, 15, (R, age) => {
    const y0 = 238 + R() * 140, vx = 60 + R() * 70, x = 415 + vx * age;
    if (x > DEMI.x0 + 6) return;
    const k = clamp((x - 415) / (DEMI.x0 - 415)), ty = DEMI.y0 + 12 + R() * (DEMI.y1 - DEMI.y0 - 24);
    const y = lerp(y0, ty, k * k) + Math.sin(age * 3 + y0) * 2;
    c.globalAlpha = .55 * Math.min(1, age * 3) * (1 - Math.pow(k, 6)); c.fillStyle = 'rgba(255,236,200,1)';
    c.beginPath(); c.arc(x, y, .7 + R() * .9, 0, TAU); c.fill();
  });
  // coalesced drops draining from the demister pad
  spawns(T, 7, 1.4, 16, (R, age) => {
    const x = DEMI.x0 + 10 + R() * (DEMI.x1 - DEMI.x0 - 20), y = DEMI.y1 + .5 * 320 * age * age, r = 1.5 + R() * 1.3;
    const surf = x > LV.weirX0 - 3 && x < LV.weirX1 + 3 ? LV.weirTop : LV.gas;
    if (y > surf) { const ta = Math.sqrt(2 * (surf - DEMI.y1) / 320), k = (age - ta) / .3; if (k < 1) ripple(c, x, surf, k); return; }
    const grow = clamp(age * 6); droplet(c, x, y, r * grow, 'rgba(206,140,52,.92)', 1);
  });
  // oil passing over the weir crest into the oil chamber
  c.globalAlpha = 1;
  for (let i = 0; i < 4; i++) {
    const dy = i * 9;
    c.strokeStyle = `rgba(255,214,150,${.42 - i * .07})`; c.lineWidth = 1.3; c.setLineDash([7, 13]); c.lineDashOffset = -T * 42 - i * 5;
    c.beginPath(); c.moveTo(930, LV.weirTop + 18 - dy * .3); c.quadraticCurveTo(LV.weirX0 - 6, LV.weirTop - 6 - dy, (LV.weirX0 + LV.weirX1) / 2, LV.weirTop - 8 - dy);
    c.quadraticCurveTo(LV.weirX1 + 18, LV.weirTop - 6 - dy * .8, 1085, LV.weirTop + 26 + dy * .2); c.stroke();
  }
  c.setLineDash([]);
  c.restore(); c.globalAlpha = 1;
}
// flow glints travelling along the outside pipes
const PIPES = [[[0, 330], [228, 330]], [[1052, 100], [1052, 62], [1090, 44], [1440, 44]], [[1355, 508], [1480, 508]], [[1345, 628], [1480, 628]]];
function pipeFlow(c, T, a) {
  if (a <= .01) return;
  for (const p of PIPES) {
    let L = 0; const seg = []; for (let i = 1; i < p.length; i++) { const l = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); seg.push(l); L += l; }
    for (let d = (T * 70) % 46; d < L; d += 46) {
      let dd = d, i = 0; while (i < seg.length - 1 && dd > seg[i]) { dd -= seg[i]; i++; }
      const k = dd / seg[i], x = lerp(p[i][0], p[i + 1][0], k), y = lerp(p[i][1], p[i + 1][1], k);
      const g = c.createRadialGradient(x, y, 0, x, y, 7); g.addColorStop(0, `rgba(255,255,255,${.55 * a * Math.min(1, d / 30, (L - d) / 30)})`); g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g; c.fillRect(x - 7, y - 7, 14, 14);
    }
  }
}

// ---------- shell (closed state) and the reveal sweep ----------
function shell(c, T) {
  const k = (T - T_REVEAL) / T_REV_D;
  if (k <= 0) { c.drawImage(A.shell, 0, 0, IW, IH); return; }
  if (k >= 1) return;
  const fx = lerp(WIN.x0 - 160, WIN.x1 + 170, ease(k));
  offx.setTransform(1, 0, 0, 1, 0, 0); offx.globalCompositeOperation = 'source-over';
  offx.clearRect(0, 0, off.width, off.height); offx.drawImage(A.shell, 0, 0);
  offx.globalCompositeOperation = 'destination-out';
  const g = offx.createLinearGradient((fx - 150) * 2, 0, (fx + 10) * 2, 0); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  offx.fillStyle = g; offx.fillRect(0, 0, (fx + 10) * 2, off.height);
  c.drawImage(off, 0, 0, IW, IH);
  // a soft light sweep riding the front
  c.save(); winPath(c); c.clip();
  const gl = c.createLinearGradient(fx - 90, 0, fx + 20, 0); gl.addColorStop(0, 'rgba(255,240,215,0)'); gl.addColorStop(.6, 'rgba(255,240,215,.28)'); gl.addColorStop(1, 'rgba(255,240,215,0)');
  c.fillStyle = gl; c.fillRect(fx - 90, WIN.y0, 110, WIN.y1 - WIN.y0); c.restore();
}

// ---------- screen-space overlays ----------
function stepChip(c, T) {
  for (const [a, b, n, s] of STEPS) {
    const al = Math.min(lin(T, a + .25, .4), 1 - lin(T, b - .35, .35)); if (al <= 0) continue;
    c.save(); c.globalAlpha = al; c.font = font(34, 600);
    const tw = c.measureText(s).width, bw = tw + 130, x = W / 2 - bw / 2, y = 948 + (1 - al) * 14;
    c.fillStyle = 'rgba(14,30,58,.9)'; c.beginPath(); c.roundRect(x, y, bw, 82, 14); c.fill();
    c.strokeStyle = 'rgba(205,220,240,.85)'; c.lineWidth = 2; c.stroke();
    c.fillStyle = '#1d3a6b'; c.beginPath(); c.arc(x + 50, y + 41, 25, 0, TAU); c.fill(); c.strokeStyle = '#ffffff'; c.lineWidth = 2.5; c.stroke();
    c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = font(30, 700); c.fillText(n, x + 50, y + 42);
    c.textAlign = 'left'; c.font = font(34, 600); c.fillText(s, x + 96, y + 43);
    c.restore();
  }
}
function principleGlow(c, T) {
  const rows = [708, 762, 815, 870];
  rows.forEach((ry, i) => {
    const t0 = 25.0 + i * .55, a = Math.min(lin(T, t0, .3), 1 - lin(T, t0 + .9, .5)) * (T < TOTAL - .8 ? 1 : 0); if (a <= 0) return;
    c.save(); c.globalAlpha = a; c.strokeStyle = '#ffd166'; c.lineWidth = 2.5; c.shadowColor = '#ffd166'; c.shadowBlur = 12;
    c.beginPath(); c.roundRect(36, ry - 25, 310, 50, 8); c.stroke(); c.restore();
  });
}
function postFX(c, T) {
  c.setTransform(1, 0, 0, 1, 0, 0);
  const v = c.createRadialGradient(W / 2, H / 2, H * .45, W / 2, H / 2, H * 1.05); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.38)');
  c.fillStyle = v; c.fillRect(0, 0, W, H);
  c.globalAlpha = .045; c.globalCompositeOperation = 'overlay'; c.drawImage(grain[Math.floor(T * 24) % grain.length], 0, 0, W, H); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
  const f = Math.max(1 - lin(T, 0, .6), lin(T, TOTAL - .7, .7));
  if (f > 0) { c.fillStyle = `rgba(0,0,0,${f})`; c.fillRect(0, 0, W, H); }
}

function renderFrame(T) {
  T = clamp(T, 0, TOTAL - 1e-3);
  const c = ctx; c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.fillStyle = '#000'; c.fillRect(0, 0, W, H);
  // 1) the real-looking photo, slow push-in
  const k1 = lin(T, T_DISSOLVE, T_DIS_D);
  if (k1 < 1) {
    const z = 1 + .14 * smooth(T / T_DISSOLVE) + .16 * ease(k1);
    applyCam(c, { cx: lerp(887, 850, smooth(T / 5)), cy: lerp(443, 432, smooth(T / 5)), z }, S2, 1774, 887);
    c.drawImage(A.closed, 0, 0, 1774, 887);
    // sun bloom breathing
    c.setTransform(1, 0, 0, 1, 0, 0);
  }
  // 2) the cutaway scene, dissolving in, then the reveal and the tour
  if (k1 > 0) {
    // draw the whole cutaway scene opaque (into a buffer while it dissolves in), then blend
    const d = k1 < 1 ? scrx : c;
    if (k1 < 1) { d.setTransform(1, 0, 0, 1, 0, 0); d.clearRect(0, 0, W, H); }
    d.globalAlpha = 1;
    applyCam(d, camAt(T), S1, IW, IH);
    d.drawImage(A.open, 0, 0, IW, IH);
    if (T > T_REVEAL - .2) { waves(d, T); interior(d, T); }
    pipeFlow(d, T, lin(T, T_REVEAL + 1, 1));
    d.globalAlpha = 1;
    shell(d, T);
    principleGlow(d, T);
    d.globalAlpha = 1;
    if (k1 < 1) { c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = smooth(k1); c.drawImage(scr, 0, 0); c.globalAlpha = 1; }
  }
  c.setTransform(1, 0, 0, 1, 0, 0);
  stepChip(c, T);
  postFX(c, T);
}

async function init() {
  const cv = document.getElementById('cv'); ctx = cv.getContext('2d'); ctx.imageSmoothingQuality = 'high';
  await Promise.all([load('open', 'assets/open2x.png'), load('closed', 'assets/closed2x.png'), load('shell', 'assets/shell2x.png'),
    document.fonts.load(font(34, 600), 'Aa'), document.fonts.load(font(30, 700), '1')]);
  scr = document.createElement('canvas'); scr.width = W; scr.height = H; scrx = scr.getContext('2d'); scrx.imageSmoothingQuality = 'high';
  off = document.createElement('canvas'); off.width = A.shell.width; off.height = A.shell.height; offx = off.getContext('2d');
  for (let i = 0; i < 4; i++) { const g = document.createElement('canvas'); g.width = 480; g.height = 270; const gx = g.getContext('2d'), im = gx.createImageData(480, 270), R = rng(90 + i); for (let p = 0; p < im.data.length; p += 4) { const v = R() * 255; im.data[p] = im.data[p + 1] = im.data[p + 2] = v; im.data[p + 3] = 255; } gx.putImageData(im, 0, 0); grain.push(g); }
  window.READY = true;
  const ev = [{ t: T_DISSOLVE + .2, type: 'whoosh' }, { t: T_REVEAL, type: 'reveal' }, ...CAM.slice(3, -1).filter((_, i) => i % 2 === 0).map(k => ({ t: k[0] - 1, type: 'move' }))];
  return { total: TOTAL, scenes: [], events: ev, focus: { inlet: [10.6, 13.4], middle: [14.2, 17.0], demister: [17.8, 20.3], weir: [21.1, 23.7], reveal: T_REVEAL } };
}
