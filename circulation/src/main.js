// Drilling mud circulation: the full loop, built from seven still images that come alive.
// Scenes: title -> mud pump -> standpipe -> top drive & string -> bit & annulus -> shale shaker
// -> solids control & tanks -> the whole loop. Deterministic: renderFrame(T) draws any moment.
const W = 1920, H = 1080, TAU = Math.PI * 2, XF = .7;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lerp = (a, b, k) => a + (b - a) * k;
const ease = x => { x = clamp(x); return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const smooth = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const lin = (t, a, d) => clamp((t - a) / d);
function rng(seed) { let s = seed >>> 0; return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const font = (s, w = 600) => `${w} ${s}px "Golos Text", "DejaVu Sans", sans-serif`;
const A = {};
let ctx, scr, scrx, grain = [], CROP = {}, LINER = '#a3201c';

// ---------- polyline helpers ----------
function plen(p) { const L = [0]; for (let i = 1; i < p.length; i++) L.push(L[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); return L; }
function pat(p, L, d) {
  d = clamp(d, 0, L[L.length - 1]);
  for (let i = 1; i < p.length; i++) if (d <= L[i]) { const k = (d - L[i - 1]) / (L[i] - L[i - 1] || 1); return [lerp(p[i - 1][0], p[i][0], k), lerp(p[i - 1][1], p[i][1], k), Math.atan2(p[i][1] - p[i - 1][1], p[i][0] - p[i - 1][0])]; }
  return [...p[p.length - 1], 0];
}
const PL = new Map(); const lenOf = p => { if (!PL.has(p)) PL.set(p, plen(p)); return PL.get(p); };
// particles riding a path; off = distance travelled by the flow so far
function flow(c, p, off, o = {}) {
  const L = lenOf(p), tot = L[L.length - 1], gap = o.gap ?? 26, n = Math.floor(tot / gap) + 1, R = rng(o.seed ?? 1);
  for (let i = 0; i < n; i++) {
    const j = R() - .5, j2 = R(), sz = (o.r ?? 3) * (.6 + .8 * R());
    let d = ((i * gap + off + j2 * gap * .8) % tot + tot) % tot;
    const q = pat(p, L, d), w = (o.w ?? 0) * j, nx = -Math.sin(q[2]), ny = Math.cos(q[2]);
    const x = q[0] + nx * w + (o.wob ?? 0) * Math.sin(off * .05 + i), y = q[1] + ny * w;
    const fade = Math.min(1, d / 40, (tot - d) / 40) * (o.a ?? 1);
    if (fade <= .01) continue;
    c.globalAlpha = fade;
    if (o.streak) { const sl = o.streak; c.strokeStyle = o.col ?? '#fff'; c.lineWidth = sz; c.lineCap = 'round'; c.beginPath(); c.moveTo(x - Math.cos(q[2]) * sl, y - Math.sin(q[2]) * sl); c.lineTo(x, y); c.stroke(); }
    else if (o.chip) { c.fillStyle = (o.cols ?? ['#c99a5a'])[i % (o.cols ?? [1]).length]; c.save(); c.translate(x, y); c.rotate(i + off * .02); c.beginPath(); c.moveTo(-sz, -sz * .6); c.lineTo(sz * .9, -sz * .8); c.lineTo(sz * .7, sz * .7); c.lineTo(-sz * .8, sz * .5); c.closePath(); c.fill(); c.restore(); }
    else { c.fillStyle = o.col ?? '#fff'; c.beginPath(); c.arc(x, y, sz, 0, TAU); c.fill(); if (o.hi) { c.fillStyle = 'rgba(255,255,255,.8)'; c.beginPath(); c.arc(x - sz * .35, y - sz * .35, sz * .3, 0, TAU); c.fill(); } }
  }
  c.globalAlpha = 1;
}
// light bands sweeping across a cylinder (reads as rotation)
function spin(c, x0, y0, x1, y1, T, rate, a = .32, n = 3) {
  c.save(); c.beginPath(); c.rect(x0, y0, x1 - x0, y1 - y0); c.clip();
  const w = x1 - x0;
  for (let k = 0; k < n; k++) {
    const p = ((T * rate + k / n) % 1 + 1) % 1, x = x0 + w * (.5 - .5 * Math.cos(Math.PI * p)), bw = w * .16 * Math.sin(Math.PI * p) + 1;
    const g = c.createLinearGradient(x - bw, 0, x + bw, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.5, `rgba(255,255,255,${a * Math.sin(Math.PI * p)})`); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(x - bw, y0, bw * 2, y1 - y0);
    c.fillStyle = `rgba(0,0,0,${.12 * Math.sin(Math.PI * p)})`; c.fillRect(x + bw, y0, 2, y1 - y0);
  }
  c.restore();
}
function glow(c, x, y, r, col, a = 1) { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); c.globalAlpha = a; c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); c.globalAlpha = 1; }

// ---------- camera ----------
function camAt(k, t) {
  if (t <= k[0][0]) return k[0].slice(1);
  for (let i = 1; i < k.length; i++) if (t <= k[i][0]) { const a = k[i - 1], b = k[i], e = ease((t - a[0]) / (b[0] - a[0])); return [lerp(a[1], b[1], e), lerp(a[2], b[2], e), Math.exp(lerp(Math.log(a[3]), Math.log(b[3]), e))]; }
  return k[k.length - 1].slice(1);
}
function applyCam(c, sc, t, shake = 0) {
  const [cx0, cy0, z] = camAt(sc.cam, t), S = Math.max(W / sc.iw, H / sc.ih) * z, hw = W / 2 / S, hh = H / 2 / S;
  const cx = clamp(cx0, hw, sc.iw - hw), cy = clamp(cy0, hh, sc.ih - hh);
  c.setTransform(S, 0, 0, S, W / 2 - cx * S + shake * Math.sin(t * 157), H / 2 - cy * S + shake * Math.cos(t * 131));
}

// ---------- 1. mud pump ----------
const PUMP = { P: 1.25, A: 17, crop: [560, 336, 1168, 550], dv: [1222, 296, 1312, 388], sv: [1208, 578, 1322, 668] };
const SUC = [[1672, 772], [1500, 772], [1350, 752], [1280, 712], [1262, 640], [1258, 560], [1246, 500], [1215, 462]];
const DIS = [[1225, 455], [1255, 420], [1266, 360], [1268, 290], [1290, 232], [1352, 196], [1372, 150], [1380, 80], [1420, 34], [1500, 26], [1672, 26]];
const halfInt = (ph, pos) => { // integral of max(0, ±sin) from 0 to ph
  const n = Math.floor(ph / TAU), u = ph - n * TAU;
  return 2 * n + (pos ? (u < Math.PI ? 1 - Math.cos(u) : 2) : (u < Math.PI ? 0 : 1 + Math.cos(u)));
};
function pumpScene(c, t) {
  const ph = TAU * t / PUMP.P, x = -PUMP.A * Math.cos(ph), v = Math.sin(ph);
  // gear teeth sweeping on the visible rim of the bull gear
  c.save(); c.beginPath(); c.arc(300, 430, 228, -1.2, 1.25); c.arc(300, 430, 196, 1.25, -1.2, true); c.closePath(); c.clip();
  for (let k = 0; k < 26; k++) { const a = -1.3 + ((k / 26 * 2.7 + t * .55) % 2.7); c.strokeStyle = 'rgba(255,230,210,.25)'; c.lineWidth = 3; c.beginPath(); c.moveTo(300 + Math.cos(a) * 198, 430 + Math.sin(a) * 198); c.lineTo(300 + Math.cos(a) * 226, 430 + Math.sin(a) * 226); c.stroke(); }
  c.restore();
  // crank pin circling
  glow(c, 285 + 30 * Math.cos(ph), 420 + 30 * Math.sin(ph), 18, 'rgba(255,220,150,.9)', .8);
  // piston group sliding in the liner
  c.fillStyle = LINER; c.fillRect(1108, 396, 64, 126);
  const [x0, y0, x1, y1] = PUMP.crop; c.drawImage(CROP.piston, x0 + x, y0, x1 - x0, y1 - y0);
  // mud in the chamber
  c.save(); c.beginPath(); c.rect(1168 + Math.max(0, x), 398, 168 - Math.max(0, x), 130); c.clip();
  c.fillStyle = 'rgba(120,72,30,.45)'; c.fillRect(1160, 390, 180, 145);
  flow(c, [[1180, 500], [1300, 420], [1200, 430], [1310, 505]], t * 70, { col: 'rgba(214,170,110,.9)', r: 2.4, gap: 14, w: 50, hi: true });
  c.restore();
  // valves: lift with the flow
  const ld = 7 * Math.sqrt(Math.max(0, v)), ls = 7 * Math.sqrt(Math.max(0, -v));
  for (const [r, l, key] of [[PUMP.dv, ld, 'dv'], [PUMP.sv, ls, 'sv']]) c.drawImage(CROP[key], r[0], r[1] - l, r[2] - r[0], r[3] - r[1]);
  // suction and discharge streams, moving only on their strokes
  const sOff = halfInt(ph, false) * 70, dOff = halfInt(ph, true) * 85;
  for (const [p, a] of [[SUC, Math.max(0, -v)], [DIS, Math.max(0, v)]]) { c.save(); c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = `rgba(150,96,40,${.18 + .3 * a})`; c.lineWidth = 26; c.beginPath(); p.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); c.stroke(); c.restore(); }
  flow(c, SUC, sOff, { col: 'rgba(214,160,92,.98)', r: 5.5, gap: 15, w: 16, hi: true, seed: 3 });
  flow(c, DIS, dOff, { col: 'rgba(226,170,100,.98)', r: 5.5, gap: 15, w: 14, hi: true, seed: 4 });
  if (v > .2) glow(c, 1268, 330, 40, 'rgba(255,190,120,.8)', .35 * v);
  if (v < -.2) glow(c, 1262, 610, 40, 'rgba(255,190,120,.8)', -.35 * v);
}
function pumpInset(c, t, a) {
  if (a <= .01) return;
  const x = 70, y = 150, w = 520, h = 250;
  c.save(); c.globalAlpha = a;
  c.fillStyle = 'rgba(10,24,48,.92)'; c.beginPath(); c.roundRect(x, y, w, h, 16); c.fill(); c.strokeStyle = 'rgba(205,220,240,.8)'; c.lineWidth = 2; c.stroke();
  c.fillStyle = '#fff'; c.font = font(24, 700); c.fillText('Triplex: 3 pistons, 120° apart', x + 22, y + 38);
  const gx = x + 24, gy = y + 205, gw = w - 48, gh = 120, cols = ['#ff7a59', '#2ec4b6', '#a98bff'];
  c.strokeStyle = 'rgba(255,255,255,.25)'; c.lineWidth = 1; c.beginPath(); c.moveTo(gx, gy); c.lineTo(gx + gw, gy); c.stroke();
  for (let k = 0; k < 3; k++) { c.strokeStyle = cols[k]; c.lineWidth = 2.5; c.beginPath(); for (let i = 0; i <= 200; i++) { const u = i / 200 * 2 * TAU; c.lineTo(gx + i / 200 * gw, gy - gh * .55 * Math.max(0, Math.sin(u - k * TAU / 3))); } c.stroke(); }
  c.strokeStyle = '#ffd166'; c.lineWidth = 3.5; c.beginPath();
  for (let i = 0; i <= 200; i++) { const u = i / 200 * 2 * TAU; let s = 0; for (let k = 0; k < 3; k++) s += Math.max(0, Math.sin(u - k * TAU / 3)); c.lineTo(gx + i / 200 * gw, gy - gh * .55 * s); } c.stroke();
  c.fillStyle = '#ffd166'; c.font = font(19, 600); c.fillText('total flow: almost steady', gx + gw - 250, gy - gh * .55 * 2.15 - 4);
  const cx = gx + ((t / PUMP.P) % 2) / 2 * gw; c.strokeStyle = 'rgba(255,255,255,.6)'; c.setLineDash([4, 4]); c.beginPath(); c.moveTo(cx, gy - gh); c.lineTo(cx, gy + 4); c.stroke(); c.setLineDash([]);
  c.restore();
}

// ---------- 2. standpipe ----------
const SPF = [[300, 1376], [345, 1350], [376, 1300], [385, 1240], [385, 330], [390, 270], [412, 215], [452, 186], [505, 178], [566, 188]];
function standpipeScene(c, t) {
  c.save(); c.beginPath(); c.rect(250, 150, 330, 1260); c.clip();
  flow(c, SPF, t * 330, { col: 'rgba(210,235,255,.9)', r: 3, gap: 16, w: 30, streak: 16, seed: 7 });
  flow(c, SPF, t * 300 + 7, { col: 'rgba(120,180,240,.7)', r: 5, gap: 34, w: 26, hi: true, seed: 8 });
  c.restore();
}
function gauge(c, x, y, r, val, max, label, a) {
  if (a <= .01) return;
  c.save(); c.globalAlpha = a;
  c.fillStyle = 'rgba(10,24,48,.92)'; c.beginPath(); c.roundRect(x - r - 24, y - r - 24, 2 * r + 48, 2 * r + 96, 18); c.fill(); c.strokeStyle = 'rgba(205,220,240,.8)'; c.lineWidth = 2; c.stroke();
  c.fillStyle = '#f4f6f8'; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.strokeStyle = '#59616b'; c.lineWidth = 5; c.stroke();
  const a0 = Math.PI * .75, a1 = Math.PI * 2.25;
  for (let i = 0; i <= 10; i++) { const an = lerp(a0, a1, i / 10); c.strokeStyle = '#222'; c.lineWidth = i % 2 ? 1.5 : 3; c.beginPath(); c.moveTo(x + Math.cos(an) * r * .78, y + Math.sin(an) * r * .78); c.lineTo(x + Math.cos(an) * r * .92, y + Math.sin(an) * r * .92); c.stroke(); if (!(i % 2)) { c.fillStyle = '#222'; c.font = font(14, 600); c.textAlign = 'center'; c.fillText(String(max * i / 10 / 1000) + 'k', x + Math.cos(an) * r * .62, y + Math.sin(an) * r * .62 + 5); } }
  c.strokeStyle = '#d0302a'; c.lineWidth = 7; c.beginPath(); c.arc(x, y, r * .86, lerp(a0, a1, .8), a1); c.stroke();
  const an = lerp(a0, a1, val / max); c.strokeStyle = '#c81e1e'; c.lineWidth = 4; c.beginPath(); c.moveTo(x - Math.cos(an) * 14, y - Math.sin(an) * 14); c.lineTo(x + Math.cos(an) * r * .8, y + Math.sin(an) * r * .8); c.stroke();
  c.fillStyle = '#333'; c.beginPath(); c.arc(x, y, 9, 0, TAU); c.fill();
  c.textAlign = 'center'; c.fillStyle = '#fff'; c.font = font(26, 700); c.fillText(Math.round(val).toLocaleString('en-US') + ' psi', x, y + r + 40);
  c.font = font(17, 500); c.fillStyle = '#cfd8e6'; c.fillText(label, x, y + r + 64);
  c.restore();
}

// ---------- 3. top drive & drill string ----------
const ANN_L = [[775, 900], [772, 600], [778, 300], [775, 0]], ANN_R = [[940, 900], [943, 600], [938, 300], [940, 0]];
function stringScene(c, t) {
  spin(c, 299, 300, 327, 640, t, .9, .35);
  spin(c, 832, 0, 885, 222, t, .9); spin(c, 812, 222, 906, 342, t, .9); spin(c, 806, 342, 912, 452, t, .9); spin(c, 792, 600, 925, 722, t, 1.6);
  // mud down inside the pipe (seen as a glow travelling down the axis)
  c.save(); c.beginPath(); c.rect(846, 0, 24, 720); c.clip(); flow(c, [[858, 0], [858, 720]], t * 260, { col: 'rgba(255,214,90,.55)', r: 3, gap: 30, streak: 26, seed: 9 }); c.restore();
  flow(c, ANN_L, t * 95, { col: 'rgba(150,215,255,.85)', r: 3, gap: 20, w: 30, seed: 10, hi: true });
  flow(c, ANN_R, t * 95, { col: 'rgba(150,215,255,.85)', r: 3, gap: 20, w: 30, seed: 11, hi: true });
  flow(c, ANN_L, t * 80 + 9, { chip: true, cols: ['#c99a5a', '#a87b45', '#d9b47a'], r: 3.4, gap: 34, w: 30, seed: 12 });
  flow(c, ANN_R, t * 80 + 21, { chip: true, cols: ['#c99a5a', '#a87b45', '#d9b47a'], r: 3.4, gap: 34, w: 30, seed: 13 });
  // MWD mud-pulse telemetry: pressure rings travelling up
  for (let k = 0; k < 4; k++) { const age = ((t + k * .55) % 2.2), y = 395 - age * 190; if (y < -20) continue; c.globalAlpha = .75 * (1 - age / 2.2); c.strokeStyle = '#ffd166'; c.lineWidth = 3; c.beginPath(); c.ellipse(858, y, 62 + age * 6, 11, 0, 0, TAU); c.stroke(); }
  c.globalAlpha = 1;
  // downhole motor rotor turning
  c.save(); c.beginPath(); c.rect(813, 455, 92, 145); c.clip();
  for (let k = -4; k < 8; k++) { const y = 455 + ((k * 30 + t * 120) % 360); c.strokeStyle = 'rgba(190,225,255,.35)'; c.lineWidth = 7; c.beginPath(); c.moveTo(805, y); c.lineTo(915, y - 55); c.stroke(); }
  c.restore();
}

// ---------- 4. bit & annulus ----------
const NOZ = [[432, 1088, -.42], [500, 1070, 0], [570, 1088, .42]];
function bitScene(c, t) {
  spin(c, 442, 0, 558, 445, t, 1.1, .28); spin(c, 400, 700, 600, 860, t, 1.1, .25);
  // mud down inside (visible windows)
  for (const [ya, yb] of [[140, 445], [565, 705]]) { c.save(); c.beginPath(); c.rect(466, ya, 68, yb - ya); c.clip(); flow(c, [[500, ya - 40], [500, yb + 40]], t * 300, { col: 'rgba(225,245,255,.9)', r: 2.6, gap: 12, w: 50, streak: 14, seed: 20 }); c.restore(); }
  // nozzle jets
  for (const [nx, ny, dx] of NOZ) {
    const p = [[nx, ny], [nx + dx * 60, ny + 70], [nx + dx * 120, ny + 160]];
    flow(c, p, t * 420, { col: 'rgba(200,235,255,.9)', r: 2.2, gap: 7, w: 26, streak: 18, seed: Math.round(nx) });
    glow(c, nx, ny + 6, 26, 'rgba(180,230,255,.9)', .5 + .2 * Math.sin(t * 30 + nx));
  }
  // cuttings: lifted off the bottom, turned and carried up the annulus (slower than the jets)
  const cols = ['#d1a465', '#a97b43', '#e2c08a', '#8d6535'];
  const LP = [[470, 1250], [380, 1245], [320, 1200], [305, 1080], [335, 800], [360, 450], [375, 0]];
  const RP = [[530, 1250], [620, 1245], [680, 1200], [690, 1080], [655, 800], [630, 450], [620, 0]];
  for (const [p, s] of [[LP, 31], [RP, 32]]) {
    flow(c, p, t * 110, { col: 'rgba(160,215,250,.8)', r: 2.6, gap: 18, w: 46, seed: s, hi: true });
    flow(c, p, t * 85 + 13, { chip: true, cols, r: 4, gap: 16, w: 52, seed: s + 10 });
  }
  // fresh cuttings popping off the face
  for (let k = 0; k < 18; k++) { const R = rng(k + 50), ph = ((t * (1.4 + R()) + R()) % 1), x = 360 + R() * 280, y = 1255 - ph * 40; c.globalAlpha = 1 - ph; c.fillStyle = cols[k % 4]; c.beginPath(); c.arc(x + (x - 500) * ph * .4, y, 2.5 + 2 * R(), 0, TAU); c.fill(); }
  c.globalAlpha = 1;
}

// ---------- 5. shale shaker ----------
const deckY = x => 432 + (x - 480) * .128;
function shakerScene(c, t) {
  // inlet pour
  c.save(); c.beginPath(); c.rect(470, 230, 90, 80); c.clip();
  flow(c, [[515, 228], [512, 300]], t * 220, { col: 'rgba(200,160,90,.75)', r: 5, gap: 8, w: 36, streak: 16, seed: 40 }); c.restore();
  // overflow from the feed box onto the deck
  for (let k = 0; k < 9; k++) { const x = 488 + k * 22; flow(c, [[x, 372], [x + 6, 432]], t * 160 + k * 7, { col: 'rgba(214,168,96,.8)', r: 2.6, gap: 12, streak: 10, seed: 41 + k }); }
  // liquid dropping through the screen into the pan
  for (let k = 0; k < 24; k++) { const R = rng(k + 70), x = 470 + R() * 520, y0 = deckY(x) + 70, ph = ((t * (1.6 + R()) + R()) % 1); c.globalAlpha = .9 * (1 - ph * .6); c.fillStyle = '#e8b64a'; c.beginPath(); c.ellipse(x, y0 + ph * 80, 2.2, 4, 0, 0, TAU); c.fill(); }
  for (let k = 0; k < 7; k++) { const R = rng(k + 90), ph = ((t * .9 + R()) % 1); c.globalAlpha = .6 * (1 - ph); c.strokeStyle = '#ffe9a8'; c.lineWidth = 1.5; c.beginPath(); c.ellipse(480 + R() * 480, 640 + R() * 40, 4 + 22 * ph, 1.5 + 5 * ph, 0, 0, TAU); c.stroke(); }
  c.globalAlpha = 1;
  // cuttings walking along the deck (hop on every vibration cycle), then dropping into the bin
  const hop = Math.abs(Math.sin(t * 25));
  for (let k = 0; k < 70; k++) {
    const R = rng(k + 100), lane = R(), sp = 55 + 20 * R(), d = ((k * 17 + t * sp) % 760);
    const x = 640 + d + lane * -60, y = deckY(x) + 12 + lane * 60 - hop * 2.2;
    if (x > 1350) { const fall = (x - 1350) / sp, fx = 1350 + (x - 1350) * .35, fy = deckY(1350) + 20 + lane * 50 + 300 * fall * fall; if (fy > 760) continue; c.fillStyle = '#6f5a44'; c.beginPath(); c.arc(fx, fy, 2.5 + 2 * R(), 0, TAU); c.fill(); continue; }
    c.fillStyle = ['#7a6450', '#5f4c3a', '#8b7560'][k % 3]; c.beginPath(); c.arc(x, y, 2.2 + 2.2 * R(), 0, TAU); c.fill();
  }
  // vibratory motors spinning (counter-rotating)
  for (const [mx, my, dir] of [[805, 330, 1], [962, 318, -1]]) { c.save(); c.beginPath(); c.arc(mx, my, 44, 0, TAU); c.clip(); const a = t * 18 * dir; for (let k = 0; k < 2; k++) { c.strokeStyle = 'rgba(255,255,255,.45)'; c.lineWidth = 5; c.beginPath(); c.arc(mx, my, 30, a + k * Math.PI, a + k * Math.PI + .9); c.stroke(); } c.restore(); }
  // cleaned mud leaving through the outlet
  flow(c, [[872, 790], [960, 812], [1100, 848]], t * 120, { col: 'rgba(255,236,160,.7)', r: 3, gap: 26, streak: 18, seed: 60 });
}

// ---------- 6. solids control & tanks ----------
function solidsScene(c, t) {
  flow(c, [[0, 300], [150, 300], [185, 330], [195, 390]], t * 130, { col: 'rgba(205,160,95,.8)', r: 4, gap: 22, w: 10, hi: true, seed: 80 });
  for (const [p, s] of [[[[495, 420], [600, 418]], 81], [[[785, 420], [860, 420]], 82], [[[1025, 425], [1095, 425]], 83], [[[1440, 585], [1430, 690], [1540, 690]], 84]])
    flow(c, p, t * 110, { col: 'rgba(255,236,170,.75)', r: 3, gap: 22, streak: 14, seed: s });
  // underflow dripping from the cone apexes
  for (const [x, y] of [[632, 462], [675, 462], [716, 462], [890, 462], [921, 462], [952, 462], [983, 462]]) for (let k = 0; k < 3; k++) { const ph = ((t * 1.7 + k / 3 + x * .01) % 1); c.globalAlpha = 1 - ph; c.fillStyle = '#9b7444'; c.beginPath(); c.arc(x, y + ph * 30, 2.4, 0, TAU); c.fill(); }
  c.globalAlpha = 1;
  // cuttings off the shaker into the disposal bin
  for (let k = 0; k < 30; k++) { const R = rng(k + 120), ph = ((t * .9 + R()) % 1); c.fillStyle = '#6f5a44'; c.globalAlpha = 1; c.beginPath(); c.arc(260 - ph * 90 + R() * 30, 470 + ph * 90 + R() * 10, 2 + 2 * R(), 0, TAU); c.fill(); }
  // centrifuge bowl spinning
  spin(c, 1110, 370, 1340, 450, t, 2.5, .3, 4);
  // agitators stirring the tanks
  for (const [x, y] of [[630, 662], [975, 662], [1268, 662]]) for (let k = 0; k < 3; k++) { const ph = ((t * .45 + k / 3) % 1); c.globalAlpha = .5 * (1 - ph); c.strokeStyle = '#ffe2a8'; c.lineWidth = 2; c.beginPath(); c.ellipse(x, y, 20 + 120 * ph, 4 + 18 * ph, 0, 0, TAU); c.stroke(); }
  c.globalAlpha = 1;
}

// ---------- 7. the whole loop ----------
const LOOP = [[1472, 612], [1452, 742], [880, 742], [872, 558], [600, 556], [576, 470], [576, 150], [598, 122], [632, 142], [672, 215], [668, 288], [610, 330], [530, 338], [478, 300], [466, 320],
  [466, 875], [442, 868], [440, 480], [470, 462], [565, 470], [580, 505], [800, 505], [835, 525], [905, 468], [1040, 486], [1170, 486], [1310, 476], [1330, 560], [1320, 640], [1405, 690], [1470, 655], [1472, 612]];
const LOOP_STEPS = [[0, '1', 'Mud pumps push the mud up the standpipe'], [.2, '2', 'Down the drill string to the bit'], [.37, '3', 'Up the annulus with the cuttings'], [.47, '4', 'Out through the flowline to the shaker'], [.6, '5', 'Desander, desilter, centrifuge'], [.83, '6', 'Back to the tanks and the pumps']];
function loopScene(c, t, dur) {
  const L = lenOf(LOOP), tot = L[L.length - 1], k = clamp((t - .6) / (dur - 4.2));
  // faint full path
  c.save(); c.globalAlpha = .35 * lin(t, .2, .6); c.strokeStyle = '#ffffff'; c.lineWidth = 3; c.setLineDash([10, 9]); c.lineDashOffset = -t * 40;
  c.beginPath(); LOOP.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.stroke(); c.setLineDash([]); c.restore();
  // the travelled part
  const d = k * tot;
  c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
  for (const [w, col] of [[26, 'rgba(255,209,102,.28)'], [10, 'rgba(255,209,102,.95)'], [3, 'rgba(255,255,230,1)']]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(LOOP[0][0], LOOP[0][1]); for (let i = 1; i < LOOP.length && L[i] <= d; i++) c.lineTo(LOOP[i][0], LOOP[i][1]); const q = pat(LOOP, L, d); c.lineTo(q[0], q[1]); c.stroke(); }
  c.restore();
  const q = pat(LOOP, L, d); glow(c, q[0], q[1], 70, 'rgba(255,230,160,1)', .95); glow(c, q[0], q[1], 20, 'rgba(255,255,255,1)', 1);
  if (k >= 1) flow(c, LOOP, t * 160, { col: 'rgba(255,220,130,.9)', r: 4, gap: 60, seed: 99 });
  spin(c, 455, 300, 478, 880, t, .9, .3);
}

// ---------- scene list ----------
const SCN = [
  { key: 'overview', dur: 4.2, iw: 1672, ih: 941, cam: [[0, 836, 470, 1.12], [4.2, 836, 470, 1.04]], title: true, amb: 'rig' },
  { key: 'pump', dur: 13.5, iw: 1672, ih: 941, cam: [[0, 836, 470, 1.0], [2.2, 836, 470, 1.04], [4.2, 1150, 470, 1.7], [8.2, 1160, 480, 1.7], [9.4, 700, 450, 1.08], [13.5, 760, 460, 1.12]], draw: pumpScene, amb: 'pump',
    caps: [[.4, 8.4, '1', 'Mud pump: pistons force the mud out at up to 5,000–7,500 psi'], [8.7, 13.4, '1', 'Each stroke: suction valve in, discharge valve out']] },
  { key: 'standpipe', dur: 8.5, iw: 1024, ih: 1536, cam: [[0, 380, 1250, 1.0], [5.4, 395, 520, 1.0], [8.5, 560, 300, 1.08]], draw: standpipeScene, amb: 'flow',
    caps: [[.4, 8.3, '2', 'Standpipe: up the derrick, through the gooseneck, into the rotary hose']] },
  { key: 'string', dur: 10, iw: 1672, ih: 941, cam: [[0, 300, 250, 1.55], [3.0, 300, 560, 1.55], [4.6, 858, 140, 1.6], [10, 858, 720, 1.6]], draw: stringScene, amb: 'drill',
    caps: [[.4, 4.4, '3', 'Top drive turns the string; the mud goes down inside it'], [4.8, 9.8, '3', 'MWD pulses data up the mud; the motor turns the bit']] },
  { key: 'bit', dur: 11.5, iw: 1086, ih: 1448, cam: [[0, 500, 330, 1.0], [3.4, 500, 720, 1.0], [6.0, 500, 1080, 1.2], [9.0, 500, 1120, 1.2], [11.5, 500, 860, 1.0]], draw: bitScene, amb: 'bit',
    caps: [[.4, 5.6, '4', 'Inside the string: clean mud rushes down to the bit'], [5.9, 11.3, '4', 'Nozzles jet the bottom; cuttings ride up the annulus']] },
  { key: 'shaker', dur: 10.5, iw: 1672, ih: 941, cam: [[0, 600, 330, 1.45], [3.2, 640, 420, 1.4], [6.6, 1000, 540, 1.35], [10.5, 836, 470, 1.02]], draw: shakerScene, amb: 'shaker', shake: 1.3,
    caps: [[.4, 10.3, '5', 'Shale shaker: liquid falls through, cuttings walk off the end']] },
  { key: 'solids', dur: 9.5, iw: 1672, ih: 941, cam: [[0, 380, 400, 1.35], [3.6, 820, 430, 1.3], [6.6, 1230, 560, 1.25], [9.5, 836, 470, 1.02]], draw: solidsScene, amb: 'plant',
    caps: [[.4, 9.3, '6', 'Desander, desilter, centrifuge, then the tanks and back to the pumps']] },
  { key: 'overview', dur: 15, iw: 1672, ih: 941, cam: [[0, 836, 470, 1.0], [15, 836, 470, 1.05]], draw: loopScene, amb: 'rig', loop: true },
];
let TOTAL = 0; SCN.forEach(s => { s.start = TOTAL; TOTAL += s.dur; }); TOTAL += .8;

function chip(c, a, n, s, y = 950) {
  if (a <= 0) return;
  c.save(); c.globalAlpha = a; c.font = font(34, 600);
  const tw = c.measureText(s).width, pad = n ? 96 : 40, bw = tw + pad + 34, x = W / 2 - bw / 2; y += (1 - a) * 14;
  c.fillStyle = 'rgba(14,30,58,.92)'; c.beginPath(); c.roundRect(x, y, bw, 80, 14); c.fill();
  c.strokeStyle = 'rgba(205,220,240,.85)'; c.lineWidth = 2; c.stroke();
  if (n) { c.fillStyle = '#ffb703'; c.beginPath(); c.arc(x + 50, y + 40, 25, 0, TAU); c.fill(); c.fillStyle = '#10213f'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = font(30, 700); c.fillText(n, x + 50, y + 41); }
  c.fillStyle = '#fff'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.font = font(34, 600); c.fillText(s, x + pad, y + 42);
  c.restore();
}
function drawScene(c, i, t) {
  const sc = SCN[i];
  c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1;
  applyCam(c, sc, t, sc.shake ?? 0);
  c.drawImage(A[sc.key], 0, 0, sc.iw, sc.ih);
  if (sc.draw) sc.draw(c, t, sc.dur);
  c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1;
  if (sc.title) {
    c.fillStyle = `rgba(6,12,24,${.55 * (1 - lin(t, 3.2, 1))})`; c.fillRect(0, 0, W, H);
    const a = Math.min(lin(t, .3, .8), 1 - lin(t, 3.2, .8));
    c.save(); c.globalAlpha = a; c.textAlign = 'center'; c.fillStyle = '#ffb703'; c.font = font(30, 700); c.fillText('DRILLING FLUID · THE FULL LOOP', W / 2, 470);
    c.fillStyle = '#fff'; c.font = font(86, 700); c.fillText('Mud Circulation', W / 2, 570);
    c.fillStyle = '#d8e2f0'; c.font = font(32, 500); c.fillText('pump → standpipe → drill string → bit → annulus → shaker → tanks', W / 2, 630); c.restore();
  }
  if (sc.key === 'pump') pumpInset(c, t, Math.min(lin(t, 9.6, .6), 1 - lin(t, sc.dur - .6, .5)));
  if (sc.key === 'standpipe') gauge(c, 1700, 300, 120, 3150 + 120 * Math.sin(TAU * t * 3 / PUMP.P) + 40 * Math.sin(TAU * t * 1.3), 5000, 'standpipe pressure (SPP)', Math.min(lin(t, 1.2, .6), 1 - lin(t, 5.6, .6)));
  for (const [a, b, n, s] of sc.caps || []) chip(c, Math.min(lin(t, a + .15, .35), 1 - lin(t, b - .3, .3)), n, s);
  if (sc.loop) {
    const k = clamp((t - .6) / (sc.dur - 4.2)); let cur = LOOP_STEPS[0]; for (const s of LOOP_STEPS) if (k >= s[0]) cur = s;
    if (k < 1) chip(c, lin(t, .5, .4), cur[1], cur[2]);
    else chip(c, lin(t, sc.dur - 3.5, .4), '', 'One loop: clean the hole, cool the bit, control the well');
  }
}
function postFX(c, T) {
  c.setTransform(1, 0, 0, 1, 0, 0);
  const v = c.createRadialGradient(W / 2, H / 2, H * .45, W / 2, H / 2, H * 1.05); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.34)');
  c.fillStyle = v; c.fillRect(0, 0, W, H);
  c.globalAlpha = .04; c.globalCompositeOperation = 'overlay'; c.drawImage(grain[Math.floor(T * 24) % grain.length], 0, 0, W, H); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
  const f = Math.max(1 - lin(T, 0, .6), lin(T, TOTAL - .9, .9));
  if (f > 0) { c.fillStyle = `rgba(0,0,0,${f})`; c.fillRect(0, 0, W, H); }
}
function renderFrame(T) {
  T = clamp(T, 0, TOTAL - 1e-3);
  let i = SCN.length - 1; for (let k = 0; k < SCN.length; k++) if (T < SCN[k].start + SCN[k].dur) { i = k; break; }
  const t = Math.min(T - SCN[i].start, SCN[i].dur);
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
  if (i > 0 && t < XF) {
    drawScene(ctx, i - 1, SCN[i - 1].dur + t);
    drawScene(scrx, i, t);
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = smooth(t / XF); ctx.drawImage(scr, 0, 0); ctx.globalAlpha = 1;
  } else drawScene(ctx, i, t);
  postFX(ctx, T);
}

const load = (k, src) => new Promise(r => { const i = new Image(); i.onload = () => { A[k] = i; r(); }; i.src = src; });
function cropOf(img, [x0, y0, x1, y1], feather) {
  const c = document.createElement('canvas'); c.width = (x1 - x0) * 2; c.height = (y1 - y0) * 2; const g = c.getContext('2d');
  g.drawImage(img, x0 * 2, y0 * 2, c.width, c.height, 0, 0, c.width, c.height);
  if (feather) { g.globalCompositeOperation = 'destination-in'; const lg = g.createLinearGradient(0, 0, feather * 2, 0); lg.addColorStop(0, 'rgba(0,0,0,0)'); lg.addColorStop(1, 'rgba(0,0,0,1)'); g.fillStyle = lg; g.fillRect(0, 0, c.width, c.height); }
  return c;
}
async function init() {
  const cv = document.getElementById('cv'); ctx = cv.getContext('2d'); ctx.imageSmoothingQuality = 'high';
  await Promise.all([...new Set(SCN.map(s => s.key))].map(k => load(k, `assets/${k}2x.png`)).concat([document.fonts.load(font(34, 600), 'Aa'), document.fonts.load(font(30, 700), 'Aa'), document.fonts.load(font(86, 700), 'Aa'), document.fonts.load(font(17, 500), 'Aa')]));
  scr = document.createElement('canvas'); scr.width = W; scr.height = H; scrx = scr.getContext('2d'); scrx.imageSmoothingQuality = 'high';
  CROP.piston = cropOf(A.pump, PUMP.crop, 40); CROP.dv = cropOf(A.pump, PUMP.dv); CROP.sv = cropOf(A.pump, PUMP.sv);
  const pc = document.createElement('canvas'); pc.width = pc.height = 1; const pg = pc.getContext('2d'); pg.drawImage(A.pump, 1205 * 2, 455 * 2, 2, 2, 0, 0, 1, 1); const d = pg.getImageData(0, 0, 1, 1).data; LINER = `rgb(${d[0]},${d[1]},${d[2]})`;
  for (let i = 0; i < 4; i++) { const g = document.createElement('canvas'); g.width = 480; g.height = 270; const gx = g.getContext('2d'), im = gx.createImageData(480, 270), R = rng(90 + i); for (let p = 0; p < im.data.length; p += 4) { const v = R() * 255; im.data[p] = im.data[p + 1] = im.data[p + 2] = v; im.data[p + 3] = 255; } gx.putImageData(im, 0, 0); grain.push(g); }
  window.READY = true;
  return { total: TOTAL, period: PUMP.P, scenes: SCN.map(s => ({ id: s.key, start: s.start, dur: s.dur, amb: s.amb, cues: [] })), events: SCN.slice(1).map(s => ({ t: s.start - .25, type: 'whoosh' })) };
}
