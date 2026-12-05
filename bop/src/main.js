// Subsea BOP: drilling -> gas kick -> shut-in -> choke & kill -> blind shear. One continuous world:
// the exterior and the cutaway share coordinates (1024 x 1536); the geology image continues below (offset GEO_Y).
const W = 1920, H = 1080, TAU = Math.PI * 2, IW = 1024, IH = 1536, GEO_Y = 1175, BLEND = [1290, 1420];
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lerp = (a, b, k) => a + (b - a) * k;
const ease = x => { x = clamp(x); return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const smooth = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const lin = (t, a, d) => clamp((t - a) / d);
const win = (t, a, b, f = .4) => Math.min(lin(t, a, f), 1 - lin(t, b - f, f));
function rng(seed) { let s = seed >>> 0; return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const font = (s, w = 600) => `${w} ${s}px "Golos Text", "DejaVu Sans", sans-serif`;
const A = {}, PAT = {};
let ctx, lay, layx, grain = [], CAM = { cx: 512, cy: 768, s: 1 };

// ---------- timeline (s) ----------
const TOTAL = 60;   // length of the main part in its own (old) time; the full film adds the ship pre-roll
const T_REV = 3.8, T_KICK = 19.0, T_PUMPS_OFF = 25.0, T_CMD = 31.8, T_ANN = 35.0, T_RAM = 38.2, T_CHOKE = 41.6, T_KILL = 42.4, T_SHEAR = 48.6;
const CAMK = [
  [0, 512, 768, .70], [3.8, 512, 740, .76], [6.0, 512, 430, 1.45], [8.6, 512, 440, 1.45], [9.8, 512, 930, 1.45], [12.4, 512, 940, 1.45], [15.6, 512, 2050, 1.9], [19.0, 512, 2390, 2.0],
  [22.5, 512, 2380, 2.0], [27.4, 512, 1990, 1.9], [28.8, 512, 845, 2.3], [31.0, 512, 845, 2.3], [32.0, 500, 690, 1.25], [34.2, 500, 690, 1.25],
  [35.0, 514, 395, 2.4], [37.3, 514, 395, 2.4], [38.0, 514, 905, 2.3], [41.0, 514, 905, 2.3], [41.8, 420, 820, 1.35], [47.0, 420, 820, 1.35],
  [47.8, 514, 700, 2.5], [52.4, 514, 700, 2.5], [53.8, 512, 768, .72], [TOTAL, 512, 768, .75],
];
let CAPS = [
  [6.2, 12.6, '', 'Normal drilling: every preventer is open, mud returns up the annulus'],
  [13.2, 18.8, '', 'The bit drills into a gas-bearing sandstone'],
  [19.2, 23.8, '!', 'Kick: gas pressure beats the mud weight, gas flows into the well'],
  [24.0, 28.3, '!', 'Returns speed up, the pit level rises: the driller spots the kick'],
  [28.8, 31.5, '', 'Pumps off, rotation stopped, tool joint clear of the rams'],
  [31.9, 34.6, '', 'Close command: the control pod fires, accumulators push 3,000 psi'],
  [34.9, 37.7, '1', 'The annular preventer squeezes shut around the pipe'],
  [37.9, 41.1, '2', 'The pipe rams close on the pipe body and lock'],
  [41.5, 47.2, '3', 'Gas is bled off through the choke line, kill mud is pumped in'],
  [47.7, 52.6, '!', 'Last resort: the blind shear rams cut the pipe and seal the well'],
];
const LABELS = [ // [t0, t1, wx, wy, dx, dy, text]  (dx, dy: label offset on screen)
  [6.3, 8.7, 512, 205, 280, -30, 'Riser flex joint'], [6.7, 8.7, 590, 340, 300, -20, 'Upper annular preventer'], [7.1, 8.7, 590, 475, 300, 10, 'Lower annular preventer'],
  [7.5, 8.7, 312, 400, -200, -150, 'Control pod (blue)'], [7.8, 8.7, 706, 416, 250, 230, 'Control pod (yellow)'],
  [9.9, 13.0, 430, 697, -330, 0, 'Blind shear rams'], [10.2, 13.0, 600, 790, 330, 0, 'Casing shear rams'], [10.5, 13.0, 430, 880, -330, 0, 'Pipe rams'],
  [10.8, 13.0, 600, 960, 330, 0, 'Variable-bore rams'], [11.1, 13.0, 430, 1050, -330, 0, 'Lower pipe rams'], [11.4, 13.0, 248, 900, -200, 110, 'Choke & kill valves'],
  [11.7, 13.0, 145, 1000, -40, 170, 'Accumulators (N\u2082 + fluid)'], [12.0, 13.0, 512, 1215, 330, -60, 'Wellhead connector'],
];

// ---------- helpers ----------
function plen(p) { const L = [0]; for (let i = 1; i < p.length; i++) L.push(L[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); return L; }
function pat(p, L, d) { d = clamp(d, 0, L[L.length - 1]); for (let i = 1; i < p.length; i++) if (d <= L[i]) { const k = (d - L[i - 1]) / (L[i] - L[i - 1] || 1); return [lerp(p[i - 1][0], p[i][0], k), lerp(p[i - 1][1], p[i][1], k), Math.atan2(p[i][1] - p[i - 1][1], p[i][0] - p[i - 1][0])]; } return [...p[p.length - 1], 0]; }
const PL = new Map(); const lenOf = p => { if (!PL.has(p)) PL.set(p, plen(p)); return PL.get(p); };
function polyPath(l, p) { l.moveTo(p[0][0], p[0][1]); for (const q of p.slice(1)) l.lineTo(q[0], q[1]); l.closePath(); }
function layerBegin(c) { layx.setTransform(1, 0, 0, 1, 0, 0); layx.globalCompositeOperation = 'source-over'; layx.globalAlpha = 1; layx.clearRect(0, 0, W, H); layx.save(); layx.setTransform(c.getTransform()); return layx; }
function layerEnd(c, a = 1, op = 'source-over') { layx.restore(); c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = a; c.globalCompositeOperation = op; c.drawImage(lay, 0, 0); c.restore(); }
function glow(c, x, y, r, col, a = 1) { if (a <= .01) return; const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); c.save(); c.globalAlpha = a; c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); c.restore(); }
function spin(c, x0, y0, x1, y1, ang, a = .4, n = 3) {   // light bands sweeping round a cylinder; ang in turns
  c.save(); c.beginPath(); c.rect(x0, y0, x1 - x0, y1 - y0); c.clip(); const w = x1 - x0;
  for (let k = 0; k < n; k++) {
    const p = ((ang + k / n) % 1 + 1) % 1, x = x0 + w * (.5 - .5 * Math.cos(Math.PI * p)), bw = w * .18 * Math.sin(Math.PI * p) + .5;
    const g = c.createLinearGradient(x - bw, 0, x + bw, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.5, `rgba(255,250,235,${a * Math.sin(Math.PI * p)})`); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(x - bw, y0, bw * 2, y1 - y0); c.fillStyle = `rgba(0,0,0,${.2 * Math.sin(Math.PI * p)})`; c.fillRect(x + bw, y0, 1.2, y1 - y0);
  }
  c.restore();
}
function makeMud(dark) {
  const w = 256, h = 512, cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d'), R = rng(dark ? 9 : 5);
  g.fillStyle = dark ? '#3a2412' : '#7a5228'; g.fillRect(0, 0, w, h);
  const wrap = f => { for (const o of [-h, 0, h]) f(o); };
  g.lineCap = 'round';
  for (let i = 0; i < 220; i++) { const x = R() * w, y = R() * h, L = 30 + R() * 160, l = R() < .55; g.strokeStyle = l ? `rgba(230,190,130,${.15 + .3 * R()})` : `rgba(30,16,6,${.2 + .3 * R()})`; g.lineWidth = 1 + R() * 3; wrap(o => { g.beginPath(); g.moveTo(x, y + o); g.lineTo(x + (R() - .5) * 3, y + o + L); g.stroke(); }); }
  for (let i = 0; i < 160; i++) { const x = R() * w, y = R() * h, s = 1.5 + R() * 3; g.fillStyle = ['#d7ad6c', '#a9773e', '#e9cc94', '#5d4128'][i % 4]; wrap(o => { g.fillRect(x, y + o, s, s * .8); }); }
  return cv;
}
// a vertical stream (texture moving along y by v px) filling a polygon
function stream(c, poly, key, off, a, scale = .5) {
  if (a <= .01) return;
  const l = layerBegin(c); l.beginPath(); polyPath(l, poly); l.clip();
  const p = PAT[key]; p.setTransform(new DOMMatrix([scale, 0, 0, scale, 0, off])); l.fillStyle = p;
  const xs = poly.map(q => q[0]), ys = poly.map(q => q[1]); l.fillRect(Math.min(...xs), Math.min(...ys), Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
  layerEnd(c, a);
}

// ---------- camera ----------
function camAt(T) {
  if (T <= CAMK[0][0]) return { cx: CAMK[0][1], cy: CAMK[0][2], s: CAMK[0][3] };
  for (let i = 1; i < CAMK.length; i++) if (T <= CAMK[i][0]) { const a = CAMK[i - 1], b = CAMK[i], e = ease((T - a[0]) / (b[0] - a[0])); return { cx: lerp(a[1], b[1], e), cy: lerp(a[2], b[2], e), s: Math.exp(lerp(Math.log(a[3]), Math.log(b[3]), e)) }; }
  const L = CAMK[CAMK.length - 1]; return { cx: L[1], cy: L[2], s: L[3] };
}
const toScreen = (x, y) => [(x - CAM.cx) * CAM.s + W / 2, (y - CAM.cy) * CAM.s + H / 2];

// ---------- state functions ----------
const rotTurns = T => (T < T_PUMPS_OFF - 1 ? T : T < T_PUMPS_OFF ? (T_PUMPS_OFF - 1) + (T - T_PUMPS_OFF + 1) - .5 * (T - T_PUMPS_OFF + 1) ** 2 : T_PUMPS_OFF - .5) * .9;
const pumps = T => 1 - lin(T, T_PUMPS_OFF - .6, 1.2);
const mudOff = T => T < T_PUMPS_OFF + .6 ? T * 140 * (T < T_KICK ? 1 : 1 + .5 * lin(T, T_KICK, 3)) : (T_PUMPS_OFF + .6) * 140 * 1.5;
const annClose = T => ease((T - T_ANN) / 1.2);
const ramClose = T => ease((T - T_RAM) / 1.0);
const shearClose = T => ease((T - T_SHEAR) / 1.0);
const front = T => T < T_KICK ? 1e9 : 2420 - 40 * (T - T_KICK) - 1.5 * (T - T_KICK) ** 2;
const RAM_BAR = 912, ANN_BAR = 414;

// ---------- world layers ----------
function sideFills(c, key, y0, h) {
  c.drawImage(A[key + '_l'], -900, y0, 900, h); c.drawImage(A[key + '_r'], IW, y0, 900, h);
}
function world(c, T) {
  // geology below (with its own side fills)
  sideFills(c, 'geo', GEO_Y, IH); c.drawImage(A.geo, 0, GEO_Y, IW, IH);
  // exterior -> cutaway reveal (sweep from top to bottom), cut blended into the geology below the seabed
  const rk = ease((T - T_REV) / 2.2), sy = lerp(-200, IH + 100, rk);
  const l = layerBegin(c);
  sideFills(l, 'cut', 0, IH); l.drawImage(A.cut, 0, 0, IW, IH);
  l.globalCompositeOperation = 'destination-in';
  const gm = l.createLinearGradient(0, BLEND[0], 0, BLEND[1]); gm.addColorStop(0, 'rgba(0,0,0,1)'); gm.addColorStop(1, 'rgba(0,0,0,0)');
  l.fillStyle = gm; l.fillRect(-900, -100, IW + 1800, IH + 200);
  layerEnd(c, 1);
  if (rk < 1) {   // the exterior, still covering everything below the sweep line
    c.save(); c.beginPath(); c.rect(-900, sy, IW + 1800, IH + 400); c.clip(); sideFills(c, 'ext', 0, IH); c.drawImage(A.ext, 0, 0, IW, IH); c.restore();
    const g = c.createLinearGradient(0, sy - 80, 0, sy + 30); g.addColorStop(0, 'rgba(180,230,255,0)'); g.addColorStop(.7, 'rgba(200,240,255,.45)'); g.addColorStop(1, 'rgba(200,240,255,0)');
    c.fillStyle = g; c.fillRect(-900, sy - 80, IW + 1800, 110);
  }
}

// ---------- drill pipe, bit, mud ----------
const GA = y => GEO_Y + y;   // geology image y -> world
const ANNULUS = [   // left and right annulus polygons (world)
  [[491, 0], [503, 0], [503, 1290], [491, 1290]], [[524, 0], [536, 0], [536, 1290], [524, 1290]],
  [[481, GA(190)], [500, GA(190)], [500, GA(1070)], [481, GA(1070)]], [[525, GA(190)], [545, GA(190)], [545, GA(1070)], [525, GA(1070)]],
  [[460, GA(1070)], [494, GA(1070)], [494, GA(1300)], [470, GA(1395)], [460, GA(1300)]], [[538, GA(1070)], [560, GA(1070)], [560, GA(1300)], [552, GA(1395)], [538, GA(1300)]],
];
function drilling(c, T) {
  const ang = rotTurns(T), pa = .55 * (1 - lin(T, T_PUMPS_OFF + .4, .8)) + .1;
  // returns up the annulus (texture streaming upward while the pumps run)
  const mo = -mudOff(T);
  for (let i = 0; i < ANNULUS.length; i++) stream(c, ANNULUS[i], 'mud', mo, (i < 2 ? .32 : .55) * (T < T_ANN ? 1 : 1 - lin(T, T_ANN, 1)) * (.35 + .65 * pumps(T)));
  // the pipe turning: in the stack (above the shear rams region drawn later) and in the well
  spin(c, 503, -50, 524, BLEND[1], ang, pa);
  spin(c, 500, GA(200), 525, GA(1110), ang, pa); spin(c, 490, GA(1110), 540, GA(1300), ang, pa * .9);
  // the bit
  const b = G.bit, f = Math.floor(((ang * 1.4) % 1 + 1) % 1 * b.nf) % b.nf;
  c.drawImage(A.bit_rot, (f % 6) * b.fw, Math.floor(f / 6) * b.fh, b.fw, b.fh, b.x, GA(b.y), b.w, b.h);
  // cuttings at the bit while drilling
  const dr = 1 - lin(T, T_PUMPS_OFF - 1, 1);
  if (dr > 0) for (let k = 0; k < 40; k++) {
    const R = rng(k + 300), q = ((T * (1.2 + R()) + R()) % 1), sd = R() < .5 ? -1 : 1, x = 516 + sd * (30 + 14 * q + 8 * R()), y = GA(1392) - q * 90;
    c.globalAlpha = dr * (1 - q * .7); c.fillStyle = ['#c89a5c', '#8d6535', '#e2c08a'][k % 3]; c.fillRect(x, y, 2 + 2 * R(), 2 + 1.5 * R());
  }
  c.globalAlpha = 1;
}

// ---------- gas ----------
const annBounds = y => y > GA(1070) ? [462, 498, 540, 558] : y > GA(190) ? [483, 499, 526, 543] : [493, 502, 525, 534];
function gas(c, T) {
  if (T < T_KICK) return;
  const fr = front(T), drain = clamp((T - T_CHOKE) / 5);
  // gas moving through the sand toward the well: streaks converging on the borehole, a glow at the wall
  const inflow = lin(T, T_KICK - .2, 1.2) * (1 - lin(T, T_RAM + 2, 6) * .7);
  if (inflow > 0) {
    for (const xe of [462, 558]) { const g = c.createRadialGradient(xe, GA(1290), 10, xe, GA(1290), 170); g.addColorStop(0, `rgba(200,235,255,${.3 * inflow * (.8 + .2 * Math.sin(T * 5))})`); g.addColorStop(1, 'rgba(200,235,255,0)'); c.fillStyle = g; c.fillRect(xe - 170, GA(1150), 340, 260); }
    c.lineCap = 'round';
    for (let i = 0; i < 420; i++) {
      const R = rng(1000 + i), side = R() < .5 ? -1 : 1, y = GA(1165 + 220 * R()), per = 1.6 + 1.6 * R(), q = ((T - T_KICK) / per + R()) % 1;
      const xe = side < 0 ? 462 : 558, x0 = side < 0 ? 40 + 260 * R() : 984 - 260 * R(), e = q * q * .7 + q * .3, x = lerp(x0, xe, e), vx = (xe - x0) * (1.4 * q + .3) / per;
      const a = inflow * Math.min(1, q * 5, (1 - q) * 10); if (a <= .02) continue;
      const L = clamp(Math.abs(vx) * .05, 2, 12), r = .9 + 1.2 * R(), yy = y + Math.sin(q * 9 + i) * 2;
      c.globalAlpha = a * .9; c.strokeStyle = '#f2fbff'; c.lineWidth = r * 1.6; c.beginPath(); c.moveTo(x - Math.sign(vx) * L, yy); c.lineTo(x, yy); c.stroke();
    }
    c.globalAlpha = 1;
  }
  // bubbles in the annulus, rising and growing as the pressure drops; held under closed elements
  const N = 950, span = 30;
  for (let i = 0; i < N; i++) {
    const R = rng(5000 + i), ts = T_KICK + span * Math.pow(R(), 1.3), age = T - ts; if (age < 0) continue;
    const kv = .8 + .35 * R(), y0 = GA(1170 + 220 * R());
    let y = y0 - (40 * age + 1.5 * age * age) * kv;
    y = Math.max(y, fr + 20 * R());
    if (T > T_RAM + .9 && y < RAM_BAR + 4) { const passed = y0 - (40 * (T_RAM + .9 - ts) + 1.5 * (T_RAM + .9 - ts) ** 2) * kv < RAM_BAR; if (!passed) y = RAM_BAR + 4 + 70 * R() * R(); }
    if (T > T_ANN + 1 && y < ANN_BAR) y = ANN_BAR + 30 * R();
    if (y > GA(1395)) continue;
    const trapped = T > T_RAM + .9 && y < RAM_BAR + 80 && y > RAM_BAR;
    if (trapped && R() < drain) continue;                            // bled off through the choke
    const [l0, l1, r0, r1] = annBounds(y), left = R() < .5, wob = Math.sin(age * 4 + i) * 1.5;
    const x = left ? lerp(l0, l1, R()) + wob : lerp(r0, r1, R()) + wob;
    const r = Math.min(6, (1.3 + 1.1 * R()) * (1 + (GA(1300) - y) / 800));
    c.globalAlpha = .9; c.strokeStyle = 'rgba(235,248,255,.95)'; c.lineWidth = .7; c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke();
    c.fillStyle = 'rgba(200,230,255,.22)'; c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(x - r * .35, y - r * .35, r * .3, 0, TAU); c.fill();
  }
  c.globalAlpha = 1;
}

// ---------- preventers ----------
function annular(c, T) {
  // [packer y0, y1, piston y1, left x0, right x1]; the picture shows both packers squeezed on the pipe:
  // open = each half pulled back toward the body, the piston lowered
  for (const [y0, y1, p1, x0, x1, k] of [[314, 369, 414, 418, 612, annClose(T)], [446, 503, 545, 416, 614, 0]]) {
    const g = 11 * (1 - k), pd = 7 * (1 - k), pl = 503, pr = 527;
    c.save();
    c.fillStyle = '#1c0f0d'; c.fillRect(x0, y0, pl - x0, p1 - y0); c.fillRect(pr, y0, x1 - pr, p1 - y0);
    c.drawImage(A.cut, x0 * 2, y1 * 2, (pl - x0) * 2, (p1 - y1) * 2, x0, y1 + pd, pl - x0, p1 - y1);
    c.drawImage(A.cut, pr * 2, y1 * 2, (x1 - pr) * 2, (p1 - y1) * 2, pr, y1 + pd, x1 - pr, p1 - y1);
    c.drawImage(A.cut, x0 * 2, y0 * 2, (pl - x0) * 2, (y1 - y0) * 2, x0, y0 + pd * .5, pl - x0 - g, y1 - y0);
    c.drawImage(A.cut, pr * 2, y0 * 2, (x1 - pr) * 2, (y1 - y0) * 2, pr + g, y0 + pd * .5, x1 - pr - g, y1 - y0);
    // closing fluid entering under the piston
    if (k > 0 && k < 1) { glow(c, x0 + 40, p1 - 6, 30, 'rgba(255,70,50,.9)', .5 * Math.sin(Math.PI * k)); glow(c, x1 - 40, p1 - 6, 30, 'rgba(255,70,50,.9)', .5 * Math.sin(Math.PI * k)); }
    c.restore();
  }
}
function ram(c, key, dx, side) {   // side: +1 left half (moves right), -1 right half
  const r = G.rams[key], rb = r.rodbox, b = r.block;
  if (side > 0) c.drawImage(A[key + '_rod'], rb[0], rb[1], rb[2] - rb[0] + dx, rb[3] - rb[1]);
  else c.drawImage(A[key + '_rod'], rb[0] - dx, rb[1], rb[2] - rb[0] + dx, rb[3] - rb[1]);
  c.drawImage(A[key + '_block'], b.x + side * dx, b.y, b.w, b.h);
}
function rams(c, T) {
  // upper pipe rams: open (retracted 30 px) until the close command, then driven in and locked
  const kp = ramClose(T), dp = -30 * (1 - kp);
  ram(c, 'pL', dp, 1); ram(c, 'pR', dp, -1);
  if (kp > 0 && kp < 1) for (const x of [325, 702]) glow(c, x, 880, 34, 'rgba(255,60,40,.9)', .6 * Math.sin(Math.PI * kp));
  // ram locks: a lock bolt slides in behind each piston once the rams are home
  const lk = win(T, T_RAM + 1.0, T_CHOKE + .2, .3);
  if (lk > 0) for (const x of [352, 676]) { c.save(); c.globalAlpha = lk; c.font = font(8.5, 700); c.textAlign = 'center'; c.textBaseline = 'middle'; const w = 34;
    c.fillStyle = 'rgba(10,20,40,.9)'; c.beginPath(); c.roundRect(x - w / 2, 838, w, 13, 3); c.fill(); c.strokeStyle = '#ffd166'; c.lineWidth = .8; c.stroke(); c.fillStyle = '#ffd166'; c.fillText('LOCKED', x, 845); c.restore(); }
  // blind shear rams
  const ks = shearClose(T), ds = 34 * ks;
  ram(c, 'sR', ds, -1); ram(c, 'sL', ds, 1);
  // sparks where the blades bite the pipe
  if (ks > .25 && ks < .75) { const q = (ks - .25) / .5; for (let i = 0; i < 26; i++) { const R = rng(i + 77 + Math.floor(T * 30)), a = R() * TAU, d = 6 + 30 * R() * q; c.globalAlpha = 1 - q * .6; c.strokeStyle = '#ffd98a'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(513, 690); c.lineTo(513 + Math.cos(a) * d, 690 + Math.sin(a) * d * .6); c.stroke(); } c.globalAlpha = 1; glow(c, 513, 690, 30, 'rgba(255,220,150,1)', .8 * Math.sin(Math.PI * q)); }
}
function toolJoint(c, T) {   // the tool joint kept between the rams, not across them
  const a = win(T, 28.9, 31.4, .3); if (a <= 0) return;
  const p = .6 + .4 * Math.sin(T * 8);
  c.save(); c.globalAlpha = a; c.strokeStyle = `rgba(255,209,102,${p})`; c.lineWidth = 1.6; c.setLineDash([4, 3]);
  c.beginPath(); c.roundRect(496, 782, 34, 54, 5); c.stroke(); c.setLineDash([]);
  c.font = font(9, 700); c.textBaseline = 'middle'; const s = 'Tool joint', w = c.measureText(s).width + 10;
  c.fillStyle = 'rgba(10,20,40,.92)'; c.beginPath(); c.roundRect(536, 802, w, 14, 3); c.fill(); c.strokeStyle = '#ffd166'; c.lineWidth = .8; c.stroke();
  c.fillStyle = '#ffd166'; c.fillText(s, 541, 809.5); c.restore();
}
function accumulator(c, T) {
  // N2 above the separator, hydraulic fluid below: the fluid is pushed out when the functions fire
  const d = 30 * (lin(T, T_CMD, 3.5) * .55 + lin(T, T_RAM, 1.2) * .25 + lin(T, T_SHEAR, 1.2) * .2), x0 = 116, x1 = 172;
  if (d <= .1) return;
  c.drawImage(A.cut, x0 * 2, 872 * 2, (x1 - x0) * 2, 114 * 2, x0, 872, x1 - x0, 114 + d);
  c.drawImage(A.cut, x0 * 2, 986 * 2, (x1 - x0) * 2, 68 * 2, x0, 986 + d, x1 - x0, 68 - d);
}
function pods(c, T) {
  const k = win(T, T_CMD, T_SHEAR + 1.5, .3);
  if (k <= 0) return;
  const blink = .5 + .5 * Math.sin(T * 14);
  for (const [x0, y0, x1, y1, col] of [[244, 316, 384, 484, 'rgba(80,170,255,'], [636, 344, 776, 490, 'rgba(255,220,80,']]) {
    c.save(); c.globalAlpha = k * (.25 + .2 * blink); c.strokeStyle = col + '1)'; c.lineWidth = 4; c.shadowColor = col + '1)'; c.shadowBlur = 18; c.strokeRect(x0, y0, x1 - x0, y1 - y0); c.restore();
    for (let i = 0; i < 6; i++) glow(c, x0 + 22 + i * 19, y0 + 40, 7, 'rgba(120,255,140,1)', k * (i % 2 ? blink : 1 - blink));
  }
  // hydraulic signal running from the pods down to the preventers
  for (const p of [[[300, 486], [300, 600], [330, 680], [330, 880]], [[700, 492], [700, 600], [690, 690], [690, 880]], [[300, 486], [360, 380]], [[700, 492], [640, 380]]]) {
    const L = lenOf(p), tot = L[L.length - 1];
    for (let d = ((T * 220) % 40); d < tot; d += 40) { const q = pat(p, L, d); glow(c, q[0], q[1], 7, 'rgba(255,80,60,1)', k * .85); }
  }
}
const CHOKE = [[498, 928], [300, 940], [258, 946], [210, 946], [192, 925], [192, 690], [200, 650], [210, 520], [210, 300], [205, 150], [205, -40]];
const KILL = [[800, 560], [792, 700], [776, 780], [770, 860], [730, 925], [600, 932], [532, 932]];
function chokeKill(c, T) {
  const kc = lin(T, T_CHOKE, .8), kk = lin(T, T_KILL, .8);
  if (kc > 0) {   // gas out through the choke line, up to the choke manifold on the rig
    const L = lenOf(CHOKE), tot = L[L.length - 1], reach = (T - T_CHOKE) * 260;
    c.save(); c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath();
    for (let d = 0; d <= Math.min(reach, tot); d += 6) { const q = pat(CHOKE, L, d); d ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); }
    c.globalAlpha = kc * .35; c.strokeStyle = '#bfe6ff'; c.lineWidth = 14; c.stroke(); c.globalAlpha = kc * .8; c.strokeStyle = '#eaf6ff'; c.lineWidth = 3; c.setLineDash([10, 14]); c.lineDashOffset = -T * 260; c.stroke(); c.restore();
    for (let i = 0; i < 140; i++) { const R = rng(i + 900), d = ((T - T_CHOKE) * (200 + 80 * R()) + R() * tot) % tot, q = pat(CHOKE, L, d); if (d > reach) continue; c.globalAlpha = kc; c.strokeStyle = '#ffffff'; c.lineWidth = .9; c.beginPath(); c.arc(q[0] + (R() - .5) * 8, q[1] + (R() - .5) * 8, 1.8 + 2.8 * R(), 0, TAU); c.stroke(); c.fillStyle = 'rgba(200,235,255,.3)'; c.fill(); }
    c.globalAlpha = 1; glow(c, 250, 935, 46, 'rgba(160,220,255,1)', kc * .55);
  }
  if (kk > 0) {   // heavy kill mud in through the kill line
    const L = lenOf(KILL), tot = L[L.length - 1];
    c.save(); c.lineCap = 'round'; c.lineJoin = 'round'; c.globalAlpha = kk * .95; c.strokeStyle = '#4a2c12'; c.lineWidth = 10;
    c.setLineDash([16, 10]); c.lineDashOffset = -(T - T_KILL) * 120; c.beginPath(); KILL.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); c.stroke();
    c.strokeStyle = '#d59a52'; c.lineWidth = 3; c.stroke(); c.restore();
    glow(c, 770, 840, 40, 'rgba(255,190,120,1)', kk * .35);
  }
}

// ---------- overlays ----------
function caption(c, T) {
  for (const [a, b, n, s] of CAPS) {
    const al = win(T, a, b, .35); if (al <= 0) continue;
    c.save(); c.globalAlpha = al; c.font = font(36, 600);
    const tw = c.measureText(s).width, pad = n ? 100 : 44, bw = tw + pad + 36, x = W / 2 - bw / 2, y = 952 + (1 - al) * 14;
    c.fillStyle = n === '!' ? 'rgba(90,16,16,.92)' : 'rgba(12,28,56,.92)'; c.beginPath(); c.roundRect(x, y, bw, 82, 14); c.fill();
    c.strokeStyle = n === '!' ? 'rgba(255,140,120,.9)' : 'rgba(205,220,240,.85)'; c.lineWidth = 2; c.stroke();
    if (n) { c.fillStyle = n === '!' ? '#ff5a4a' : '#ffb703'; c.beginPath(); c.arc(x + 52, y + 41, 26, 0, TAU); c.fill(); c.fillStyle = '#10213f'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = font(32, 700); c.fillText(n, x + 52, y + 42); }
    c.fillStyle = '#fff'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.font = font(36, 600); c.fillText(s, x + pad, y + 43);
    c.restore();
  }
}
function labels(c, T) {
  for (const [t0, t1, wx, wy, dx, dy, s] of LABELS) {
    const a = Math.min(lin(T, t0, .35), 1 - lin(T, t1 - .35, .35)); if (a <= 0) continue;
    const [ax, ay] = toScreen(wx, wy), lx = ax + dx, ly = ay + dy;
    c.save(); c.globalAlpha = a; c.font = font(27, 700); const tw = c.measureText(s).width;
    const bx = dx < 0 ? lx - tw - 30 : lx, by = ly - 25;
    c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 2; c.beginPath(); c.moveTo(ax, ay); c.lineTo(dx < 0 ? bx + tw + 30 : bx, ly); c.stroke();
    c.fillStyle = '#ffd166'; c.beginPath(); c.arc(ax, ay, 6, 0, TAU); c.fill();
    c.fillStyle = 'rgba(12,28,56,.92)'; c.beginPath(); c.roundRect(bx, by, tw + 30, 50, 10); c.fill(); c.strokeStyle = 'rgba(205,220,240,.85)'; c.stroke();
    c.fillStyle = '#fff'; c.textBaseline = 'middle'; c.fillText(s, bx + 15, ly + 1);
    c.restore();
  }
}
function panel(c, x, y, w, h, a) { c.fillStyle = `rgba(8,20,40,${.9 * a})`; c.beginPath(); c.roundRect(x, y, w, h, 14); c.fill(); c.strokeStyle = `rgba(205,220,240,${.8 * a})`; c.lineWidth = 2; c.stroke(); }
function insets(c, T) {
  // pit volume: rises after the kick, alarm
  let a = win(T, T_KICK + 3.5, T_CMD + .3, .4);
  if (a > 0) {
    const x = 1470, y = 120, gain = 14 * smooth((T - T_KICK - 1) / 9), alarm = gain > 5 && Math.sin(T * 12) > 0;
    c.save(); c.globalAlpha = a; panel(c, x, y, 390, 200, 1);
    c.fillStyle = '#cfd8e6'; c.font = font(22, 700); c.fillText('PIT VOLUME', x + 24, y + 42);
    c.fillStyle = gain > 5 ? '#ff6a5a' : '#fff'; c.font = font(52, 700); c.fillText(`+${gain.toFixed(1)} bbl`, x + 24, y + 108);
    c.fillStyle = 'rgba(255,255,255,.15)'; c.fillRect(x + 24, y + 135, 340, 16); c.fillStyle = '#ff6a5a'; c.fillRect(x + 24, y + 135, 340 * gain / 20, 16);
    if (alarm) { c.fillStyle = '#ff3b2f'; c.font = font(22, 700); c.fillText('▲ KICK ALARM', x + 24, y + 182); }
    c.restore();
  }
  // shut-in pressure
  a = win(T, T_RAM + 1.2, T_SHEAR - .4, .4);
  if (a > 0) {
    const x = 1470, y = 120, p = 720 * smooth((T - T_RAM - .8) / 2.5) * (1 - .25 * smooth((T - T_KILL - 1) / 4));
    c.save(); c.globalAlpha = a; panel(c, x, y, 390, 170, 1);
    c.fillStyle = '#cfd8e6'; c.font = font(22, 700); c.fillText('CASING PRESSURE (SICP)', x + 24, y + 42);
    c.fillStyle = '#fff'; c.font = font(52, 700); c.fillText(`${Math.round(p)} psi`, x + 24, y + 108);
    c.fillStyle = '#9fe870'; c.font = font(22, 700); c.fillText('well shut in', x + 24, y + 148); c.restore();
  }
}
function title(c, T) {
  const a = win(T, .5, 3.9, .6); if (a <= 0) return;
  c.save(); c.globalAlpha = a; c.textAlign = 'center';
  const g = c.createLinearGradient(0, 330, 0, 760); g.addColorStop(0, 'rgba(4,10,20,0)'); g.addColorStop(.5, 'rgba(4,10,20,.6)'); g.addColorStop(1, 'rgba(4,10,20,0)'); c.fillStyle = g; c.fillRect(0, 330, W, 430);
  c.fillStyle = '#ffb703'; c.font = font(30, 700); c.fillText('WELL CONTROL', W / 2, 470);
  c.fillStyle = '#fff'; c.font = font(88, 700); c.fillText('Blowout Preventer', W / 2, 570);
  c.fillStyle = '#d8e2f0'; c.font = font(34, 500); c.fillText('How a subsea BOP shuts in a gas kick', W / 2, 630);
  c.restore();
}
function finale(c, T) {
  const a = lin(T, 53.4, .6); if (a <= 0) return;
  const items = [['Annular preventer', 'CLOSED'], ['Pipe rams', 'CLOSED & LOCKED'], ['Blind shear rams', 'CLOSED'], ['Choke line', 'GAS BLED OFF'], ['Kill line', 'HEAVY MUD IN']];
  c.save(); const x = 1380, y = 230;
  c.globalAlpha = a; panel(c, x, y, 470, 70 + items.length * 64, 1);
  c.fillStyle = '#9fe870'; c.font = font(30, 700); c.fillText('WELL SECURED', x + 28, y + 50);
  items.forEach(([n, s], i) => { const b = lin(T, 53.8 + i * .25, .3); c.globalAlpha = a * b; c.fillStyle = '#fff'; c.font = font(25, 600); c.fillText(n, x + 28, y + 110 + i * 64); c.fillStyle = '#9fe870'; c.font = font(21, 700); c.fillText(s, x + 28, y + 136 + i * 64); });
  c.restore();
}
function snow(c, T) {   // marine snow drifting in front of the camera (underwater shots only)
  const a = 1 - smooth((CAM.cy - 1250) / 300); if (a <= 0) return;
  for (let i = 0; i < 120; i++) { const R = rng(i + 4000), x = ((R() * W + T * (8 + 14 * R())) % W), y = ((R() * H + T * (10 + 20 * R())) % H), r = .6 + 1.8 * R(); c.globalAlpha = a * (.15 + .35 * R()); c.fillStyle = '#cfe6ff'; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }
  c.globalAlpha = 1;
}
function postFX(c, T) {
  c.setTransform(1, 0, 0, 1, 0, 0);
  const v = c.createRadialGradient(W / 2, H / 2, H * .45, W / 2, H / 2, H * 1.05); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.36)');
  c.fillStyle = v; c.fillRect(0, 0, W, H);
  c.globalAlpha = .04; c.globalCompositeOperation = 'overlay'; c.drawImage(grain[Math.floor(T * 24) % grain.length], 0, 0, W, H); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
  const f = Math.max(1 - lin(T, 0, .6), lin(T, FILM - .9, .9)); if (f > 0) { c.fillStyle = `rgba(0,0,0,${f})`; c.fillRect(0, 0, W, H); }
}

// ---------- valves and ROV ----------
function valves(c, T) {   // fail-safe gate valves: hydraulic pressure lifts the stem and gate against the spring
  for (const [cx, t0] of [[250, T_CHOKE], [826, T_KILL]]) {
    const d = 7 * ease((T - t0 + .3) / .7); if (d <= .05) continue;
    c.drawImage(A.cut, (cx - 16) * 2, 742 * 2, 32 * 2, 58 * 2, cx - 16, 742, 32, 58 - d);          // spring compresses
    c.drawImage(A.cut, (cx - 13) * 2, (800 + d) * 2, 26 * 2, 132 * 2, cx - 13, 800, 26, 132);       // stem, disc and gate rise
  }
}
function rov(c, key, T) {
  const g = G.rov[key], b = Math.sin(T * 1.3) * 1.6, bx = Math.sin(T * .7 + 1) * 1.0;
  c.drawImage(A['rov_' + key], g.x + bx, g.y + b, g.w, g.h);
  const L = { ext: [[892, 658], [941, 652], [906, 688]], cut: [[873, 442], [938, 432], [900, 488]], ship: [[672, 1200], [712, 1197], [690, 1222]] }[key];
  for (const [x, y] of L) glow(c, x + bx, y + b, key === 'ship' ? 9 : 22, 'rgba(220,240,255,1)', .45 + .15 * Math.sin(T * 9 + x));
}

function renderMain(c, T, film) {
  CAM = camAt(T);
  c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.fillStyle = '#020610'; c.fillRect(0, 0, W, H);
  const sh = (T > T_SHEAR + .4 && T < T_SHEAR + 1.2 ? 3 : 0) + (T > T_RAM + .8 && T < T_RAM + 1.2 ? 2 : 0);
  c.setTransform(CAM.s, 0, 0, CAM.s, W / 2 - CAM.cx * CAM.s + sh * Math.sin(T * 90), H / 2 - CAM.cy * CAM.s + sh * Math.cos(T * 77));
  world(c, T);
  rov(c, T < T_REV + 1.1 ? 'ext' : 'cut', film);
  if (T > T_REV + .6) {
    drilling(c, T);
    annular(c, T);
    gas(c, T);
    rams(c, T);
    valves(c, T); accumulator(c, T); pods(c, T); chokeKill(c, T); toolJoint(c, T);
  }
  c.setTransform(1, 0, 0, 1, 0, 0);
  snow(c, film); labels(c, T); insets(c, T); caption(c, T); finale(c, T);
}

// ---------- pre-roll: the drillship, then down the riser to the BOP ----------
const PRE = 9.0, XF0 = PRE - .55, XF1 = PRE + .3;
const BREAKS = [[0, 3.0], [6.6, 13.0], [11.0, 19.0], [51.0, 60.0]];   // [film time after PRE, main time]
function mainTime(u) { for (let i = 1; i < BREAKS.length; i++) if (u <= BREAKS[i][0]) { const a = BREAKS[i - 1], b = BREAKS[i]; return lerp(a[1], b[1], (u - a[0]) / (b[0] - a[0])); } return TOTAL; }
function filmTime(m) { for (let i = 1; i < BREAKS.length; i++) if (m <= BREAKS[i][1]) { const a = BREAKS[i - 1], b = BREAKS[i]; return PRE + lerp(a[0], b[0], (m - a[1]) / (b[1] - a[1])); } return FILM; }
const FILM = PRE + BREAKS[BREAKS.length - 1][0];
const SK = 4.04, SBX = 515, SBY = 1450, EBX = 501, EBY = 1395;   // ship-image BOP <-> exterior image
const shipCamOf = cm => ({ cx: (cm.cx - EBX) / SK + SBX, cy: (cm.cy - EBY) / SK + SBY, s: cm.s * SK });
function shipCam(T) {
  const end = shipCamOf(camAt(3.0));
  const K = [[0, 512, 290, 1.95], [2.8, 512, 300, 1.98], [6.4, 512, 860, 1.95], [7.6, 514, 1210, 2.4], [XF0, end.cx, end.cy, end.s]];
  if (T >= XF0) return end;
  for (let i = 1; i < K.length; i++) if (T <= K[i][0]) { const a = K[i - 1], b = K[i], e = ease((T - a[0]) / (b[0] - a[0])); return { cx: lerp(a[1], b[1], e), cy: lerp(a[2], b[2], e), s: Math.exp(lerp(Math.log(a[3]), Math.log(b[3]), e)) }; }
  return end;
}
const FISH = (() => { const R = rng(31), a = []; for (let i = 0; i < 34; i++) a.push([R() * 150, R() * 70 - 35, .7 + .5 * R(), R() * TAU]); return a; })();
function shipScene(c, T) {
  const cm = shipCam(T), sc = cm.s;
  const cy = clamp(cm.cy, H / 2 / sc, IH - H / 2 / sc);
  c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#020610'; c.fillRect(0, 0, W, H);
  c.setTransform(sc, 0, 0, sc, W / 2 - cm.cx * sc, H / 2 - cy * sc);
  c.drawImage(A.ship, 0, 0, IW, IH);
  // swell on the open sea either side of the hull
  for (const [x0, x1] of [[0, 178], [902, 1024]]) for (let x = x0; x < x1; x += 3) {
    const dy = 1.3 * Math.sin(x * .055 - T * 2.1) + .6 * Math.sin(x * .13 + T * 3.3);
    c.drawImage(A.ship, x * 2, 236 * 2, 6, 44 * 2, x, 236 + dy, 3.2, 44);
  }
  // sun glitter
  for (let i = 0; i < 40; i++) { const R = rng(i + 70), x = 15 + 175 * R(), y = 258 + 12 * R(), f = Math.max(0, Math.sin(T * (3 + 4 * R()) + i)); glow(c, x, y, 2.2, 'rgba(255,230,180,1)', f * f * .9); }
  // light under the surface: moving caustics and slowly breathing sun rays
  let l = layerBegin(c);
  PAT.caustic.setTransform(new DOMMatrix([.22, 0, 0, .1, -T * 9, 262 + T * 3])); l.fillStyle = PAT.caustic; l.fillRect(0, 266, IW, 200);
  PAT.caustic.setTransform(new DOMMatrix([.16, 0, 0, .08, T * 7 + 90, 262 - T * 2])); l.fillRect(0, 266, IW, 200);
  l.globalCompositeOperation = 'destination-in'; const gd = l.createLinearGradient(0, 266, 0, 520); gd.addColorStop(0, 'rgba(0,0,0,.5)'); gd.addColorStop(1, 'rgba(0,0,0,0)'); l.fillStyle = gd; l.fillRect(0, 266, IW, 200);
  layerEnd(c, .28, 'screen');
  l = layerBegin(c);
  for (let i = 0; i < 7; i++) { const R = rng(i + 400), x = 20 + 470 * R(), w = 14 + 30 * R(), a = .05 + .06 * Math.sin(T * (.6 + .5 * R()) + i * 2);
    const g = l.createLinearGradient(0, 268, 0, 900); g.addColorStop(0, `rgba(190,255,245,${a})`); g.addColorStop(1, 'rgba(190,255,245,0)'); l.fillStyle = g;
    l.beginPath(); l.moveTo(x, 268); l.lineTo(x + w, 268); l.lineTo(x + w + 260, 900); l.lineTo(x + 230, 900); l.closePath(); l.fill(); }
  layerEnd(c, 1, 'screen');
  // thruster wash: holding the ship on station
  for (const tx of [285, 385, 650, 748]) for (let i = 0; i < 26; i++) {
    const R = rng(tx * 7 + i), q = ((T * (1.1 + .6 * R()) + R()) % 1), x = tx + (R() - .5) * 8 + (R() - .5) * 26 * q, y = 280 + 46 * q;
    c.globalAlpha = (1 - q) * .8; c.strokeStyle = '#eafcff'; c.lineWidth = .5; c.beginPath(); c.arc(x, y, .6 + 1.6 * R() * (1 - q * .4), 0, TAU); c.stroke();
  }
  c.globalAlpha = 1;
  for (const tx of [285, 385, 650, 748]) glow(c, tx, 288, 14, 'rgba(200,250,255,1)', .35 + .1 * Math.sin(T * 7 + tx));
  // a school of fish
  const sx = 40 + T * 9;
  for (const [ox, oy, k, ph] of FISH) {
    const x = sx + ox + 4 * Math.sin(T * .8 + ph), y = 385 + oy + 3 * Math.sin(T * 1.1 + ph * 2), wag = Math.sin(T * 9 + ph) * .35;
    c.save(); c.translate(x, y); c.scale(k, k); c.fillStyle = 'rgba(30,55,60,.75)';
    c.beginPath(); c.ellipse(0, 0, 5, 1.6, 0, 0, TAU); c.fill(); c.beginPath(); c.moveTo(-4.5, 0); c.lineTo(-8, -2 + wag * 2); c.lineTo(-8, 2 + wag * 2); c.closePath(); c.fill();
    c.fillStyle = 'rgba(200,240,240,.35)'; c.fillRect(-2, -1.3, 5, .6); c.restore();
  }
  // aviation lights
  glow(c, 509, 4, 6, 'rgba(255,40,30,1)', Math.sin(T * 4) > 0 ? .95 : .15); glow(c, 955, 108, 5, 'rgba(255,40,30,1)', Math.sin(T * 4 + 1.5) > 0 ? .9 : .15);
  // marine snow, thicker in the deep
  for (let i = 0; i < 380; i++) { const R = rng(i + 7000), x = R() * IW, y0 = 330 + R() * 1180, y = y0 + ((T * (3 + 4 * R())) % 40), a = clamp((y - 360) / 400) * (.25 + .45 * R()); if (a <= .02) continue; c.globalAlpha = a; c.fillStyle = '#cfe6ff'; c.beginPath(); c.arc(x + Math.sin(T * .5 + i) * 2, y, .5 + .8 * R(), 0, TAU); c.fill(); }
  c.globalAlpha = 1;
  rov(c, 'ship', T);
  c.setTransform(1, 0, 0, 1, 0, 0);
  // depth readout while descending
  const a = win(T, 2.9, XF0 - .1, .4);
  if (a > 0) { const d = 1500 * clamp((cy - 300) / (1290 - 300)); c.save(); c.globalAlpha = a; panel(c, 1560, 110, 300, 130, 1); c.fillStyle = '#cfd8e6'; c.font = font(22, 700); c.fillText('WATER DEPTH', 1584, 150); c.fillStyle = '#fff'; c.font = font(50, 700); c.fillText(`${Math.round(d / 10) * 10} m`, 1584, 212); c.restore(); }
}
const PRE_CAPS = [[3.3, 8.0, '', 'A drillship holds station with thrusters; the riser runs down to the BOP']];
function preTitle(c, T) {
  const a = win(T, .4, 3.0, .5); if (a <= 0) return;
  c.save(); c.globalAlpha = a; c.textAlign = 'center';
  const g = c.createLinearGradient(0, 560, 0, 960); g.addColorStop(0, 'rgba(4,10,20,0)'); g.addColorStop(.5, 'rgba(4,10,20,.6)'); g.addColorStop(1, 'rgba(4,10,20,0)'); c.fillStyle = g; c.fillRect(0, 560, W, 400);
  c.fillStyle = '#ffb703'; c.font = font(30, 700); c.fillText('WELL CONTROL', W / 2, 690);
  c.fillStyle = '#fff'; c.font = font(88, 700); c.fillText('Blowout Preventer', W / 2, 790);
  c.fillStyle = '#d8e2f0'; c.font = font(34, 500); c.fillText('How a subsea BOP shuts in a gas kick', W / 2, 850);
  c.restore();
}

let scr, scrx;
function renderFrame(T) {
  T = clamp(T, 0, FILM - 1e-3);
  const c = ctx;
  if (T < XF0) { shipScene(c, T); }
  else {
    renderMain(c, T < PRE ? 3.0 : mainTime(T - PRE), T);
    if (T < XF1) { shipScene(scrx, T); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1 - smooth((T - XF0) / (XF1 - XF0)); c.drawImage(scr, 0, 0); c.globalAlpha = 1; }
  }
  c.setTransform(1, 0, 0, 1, 0, 0);
  if (T < XF1) { const sv = CAPS; CAPS_ACTIVE(c, T); preTitle(c, T); }
  postFX(c, T);
}
function CAPS_ACTIVE(c, T) { const saved = CAPS.splice(0, CAPS.length, ...PRE_CAPS); caption(c, T); CAPS.splice(0, CAPS.length, ...saved); }

const load = (k, src) => new Promise(r => { const i = new Image(); i.onload = () => { A[k] = i; r(); }; i.src = src; });
async function init() {
  const cv = document.getElementById('cv'); ctx = cv.getContext('2d'); ctx.imageSmoothingQuality = 'high';
  const keys = [['ext', 'ext2x.png'], ['cut', 'cut2x.png'], ['geo', 'geo2x.png'], ['bit_rot', 'bit_rot.png'], ['ship', 'ship2x.png'], ['caustic', 'caustic.png'], ['rov_ext', 'rov_ext.png'], ['rov_cut', 'rov_cut.png'], ['rov_ship', 'rov_ship.png']];
  for (const n of ['ext', 'cut', 'geo']) for (const s of ['l', 'r']) keys.push([`${n}_${s}`, `${n}_${s}.png`]);
  for (const k of Object.keys(G.rams)) keys.push([k + '_block', k + '_block.png'], [k + '_rod', k + '_rod.png']);
  await Promise.all(keys.map(([k, f]) => load(k, 'assets/' + f)).concat([600, 700, 500].map(w => document.fonts.load(font(30, w), 'Aa'))));
  lay = document.createElement('canvas'); lay.width = W; lay.height = H; layx = lay.getContext('2d'); layx.imageSmoothingQuality = 'high';
  PAT.mud = ctx.createPattern(makeMud(false), 'repeat');
  PAT.caustic = ctx.createPattern(A.caustic, 'repeat');
  scr = document.createElement('canvas'); scr.width = W; scr.height = H; scrx = scr.getContext('2d'); scrx.imageSmoothingQuality = 'high';
  for (let i = 0; i < 4; i++) { const g = document.createElement('canvas'); g.width = 480; g.height = 270; const gx = g.getContext('2d'), im = gx.createImageData(480, 270), R = rng(90 + i); for (let p = 0; p < im.data.length; p += 4) { const v = R() * 255; im.data[p] = im.data[p + 1] = im.data[p + 2] = v; im.data[p + 3] = 255; } gx.putImageData(im, 0, 0); grain.push(g); }
  window.READY = true;
  const tl0 = { rev: T_REV, kick: T_KICK, pumpsOff: T_PUMPS_OFF, cmd: T_CMD, ann: T_ANN, ram: T_RAM, choke: T_CHOKE, kill: T_KILL, shear: T_SHEAR };
  return { total: FILM, pre: PRE, breaks: BREAKS, tl: Object.fromEntries(Object.entries(tl0).map(([k, v]) => [k, filmTime(v)])), oldtl: { rev: T_REV, kick: T_KICK, pumpsOff: T_PUMPS_OFF, cmd: T_CMD, ann: T_ANN, ram: T_RAM, choke: T_CHOKE, kill: T_KILL, shear: T_SHEAR }, scenes: [], events: [] };
}
