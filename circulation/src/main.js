// Drilling mud circulation: the full loop, built from seven still images that come alive.
// Scenes: title -> mud pump -> standpipe -> top drive & string -> bit & annulus -> shale shaker
// -> solids control & tanks -> the whole loop. Deterministic: renderFrame(T) draws any moment.
// Motion: textured flow ribbons, parts rotated from pre-computed sprites (tools/prep_rot.py),
// rotating gear teeth and tank surfaces, a vibrating shaker basket.
const W = 1920, H = 1080, TAU = Math.PI * 2, XF = .7;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lerp = (a, b, k) => a + (b - a) * k;
const ease = x => { x = clamp(x); return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const smooth = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const lin = (t, a, d) => clamp((t - a) / d);
function rng(seed) { let s = seed >>> 0; return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const font = (s, w = 600) => `${w} ${s}px "Golos Text", "DejaVu Sans", sans-serif`;
const A = {}, PAT = {}, PATI = {};
let ctx, scr, scrx, lay, layx, grain = [], CROP = {};

// ---------- polylines ----------
function plen(p) { const L = [0]; for (let i = 1; i < p.length; i++) L.push(L[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); return L; }
function pat(p, L, d) {
  d = clamp(d, 0, L[L.length - 1]);
  for (let i = 1; i < p.length; i++) if (d <= L[i]) { const k = (d - L[i - 1]) / (L[i] - L[i - 1] || 1); return [lerp(p[i - 1][0], p[i][0], k), lerp(p[i - 1][1], p[i][1], k), Math.atan2(p[i][1] - p[i - 1][1], p[i][0] - p[i - 1][0])]; }
  return [...p[p.length - 1], 0];
}
const PL = new Map(); const lenOf = p => { if (!PL.has(p)) PL.set(p, plen(p)); return PL.get(p); };

// ---------- flow textures ----------
function makePat(kind, fade = true) {
  const w = 512, h = 128, cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d'), R = rng(kind.length * 31 + 7);
  const base = { mud: [148, 96, 44], clean: [70, 150, 215], ret: [118, 88, 58], hot: [255, 196, 96], dark: [96, 58, 24], ochre: [178, 134, 66], annul: [70, 66, 58] }[kind];
  const lite = { mud: '246,206,150', clean: '235,250,255', ret: '226,190,140', hot: '255,246,210', dark: '232,178,110', ochre: '246,222,168', annul: '150,165,170' }[kind];
  const dark = { mud: '60,34,12', clean: '20,70,120', ret: '48,32,18', hot: '170,100,30', dark: '34,18,6', ochre: '104,70,30', annul: '30,28,24' }[kind];
  g.fillStyle = `rgb(${base})`; g.fillRect(0, 0, w, h);
  const wrap = f => { for (const o of [-w, 0, w]) f(o); };
  for (let i = 0; i < 46; i++) { const x = R() * w, y = R() * h, r = 14 + R() * 40, l = R() < .5; wrap(o => { const gr = g.createRadialGradient(x + o, y, 0, x + o, y, r); gr.addColorStop(0, `rgba(${l ? lite : dark},${.16 + .14 * R()})`); gr.addColorStop(1, `rgba(${l ? lite : dark},0)`); g.fillStyle = gr; g.fillRect(x + o - r, y - r, 2 * r, 2 * r); }); }
  g.lineCap = 'round'; g.filter = 'blur(.8px)';
  for (let i = 0; i < 260; i++) { const x = R() * w, y = R() * h, L = 30 + R() * 230, t = .8 + R() * 3.6, l = R() < (kind === 'annul' ? .35 : .72), a = (.25 + .6 * R()) * (kind === 'annul' ? .28 : 1); g.strokeStyle = `rgba(${l ? lite : dark},${a})`; g.lineWidth = t; wrap(o => { g.beginPath(); g.moveTo(x + o, y); g.lineTo(x + o + L, y + (R() - .5) * 2); g.stroke(); }); }
  g.filter = 'none';
  if (kind === 'ret' || kind === 'annul') for (let i = 0; i < 220; i++) { const x = R() * w, y = 14 + R() * (h - 28), s = 2 + R() * 4.5, a = R() * TAU; g.fillStyle = ['#d7ad6c', '#a9773e', '#e9cc94', '#7d5a33'][i % 4]; wrap(o => { g.beginPath(); for (let k = 0; k < 5; k++) { const an = a + k / 5 * TAU, rr = s * (.6 + .5 * R()); g.lineTo(x + o + Math.cos(an) * rr, y + Math.sin(an) * rr * .8); } g.fill(); }); }
  if (kind === 'clean') for (let i = 0; i < 120; i++) { const x = R() * w, y = R() * h, r = 1 + 3 * R(); wrap(o => { g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 1; g.beginPath(); g.arc(x + o, y, r, 0, TAU); g.stroke(); }); }
  if (!fade) return cv;
  g.globalCompositeOperation = 'destination-in';
  const fg = g.createLinearGradient(0, 0, 0, h); fg.addColorStop(0, 'rgba(0,0,0,0)'); fg.addColorStop(.2, 'rgba(0,0,0,1)'); fg.addColorStop(.8, 'rgba(0,0,0,1)'); fg.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = fg; g.fillRect(0, 0, w, h);
  return cv;
}
function layerBegin(c) { layx.setTransform(1, 0, 0, 1, 0, 0); layx.globalCompositeOperation = 'source-over'; layx.globalAlpha = 1; layx.clearRect(0, 0, W, H); layx.save(); layx.setTransform(c.getTransform()); return layx; }
function layerEnd(c, a, op = 'source-over') { layx.restore(); c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = a; c.globalCompositeOperation = op; c.drawImage(lay, 0, 0); c.restore(); }
// a textured stream along a path; off = distance the liquid has moved
function ribbonOn(l, p, w, off, kind) {
  const L = lenOf(p), pt = PAT[kind], ext = w * .35;
  for (let i = 1; i < p.length; i++) {
    const [x0, y0] = p[i - 1], [x1, y1] = p[i], len = Math.hypot(x1 - x0, y1 - y0); if (len < .5) continue;
    l.save(); l.translate(x0, y0); l.rotate(Math.atan2(y1 - y0, x1 - x0));
    pt.setTransform(new DOMMatrix().translate(off - L[i - 1], -w / 2).scale(w / 128));
    l.fillStyle = pt; l.fillRect(-ext, -w / 2, len + 2 * ext, w); l.restore();
  }
}
function ribbon(c, p, w, off, kind, a = .75, o = {}) {
  if (a <= .01) return;
  const l = layerBegin(c);
  if (o.clip) { l.beginPath(); o.clip(l); l.clip(); }
  ribbonOn(l, p, w, off, kind);
  if (o.fade) { l.globalCompositeOperation = 'destination-in'; o.fade(l); }
  layerEnd(c, a, o.op);
}
// a jet: a widening cone of streaming liquid
function jet(c, x, y, ang, len, w0, w1, off, a = .85) {
  const l = layerBegin(c); l.translate(x, y); l.rotate(ang);
  l.beginPath(); l.moveTo(0, -w0 / 2); l.lineTo(len, -w1 / 2); l.lineTo(len, w1 / 2); l.lineTo(0, w0 / 2); l.closePath(); l.clip();
  const pt = PAT.clean; pt.setTransform(new DOMMatrix().translate(off, -w1 / 2).scale(w1 / 128 * .7, w1 / 128)); l.fillStyle = pt; l.fillRect(0, -w1 / 2, len, w1);
  l.globalCompositeOperation = 'destination-in'; const g = l.createLinearGradient(0, 0, len, 0); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(.75, 'rgba(0,0,0,.8)'); g.addColorStop(1, 'rgba(0,0,0,0)'); l.fillStyle = g; l.fillRect(0, -w1, len, 2 * w1);
  layerEnd(c, a, 'lighter');
}
// loose particles riding a path
function flow(c, p, off, o = {}) {
  const L = lenOf(p), tot = L[L.length - 1], gap = o.gap ?? 26, n = Math.floor(tot / gap) + 1, R = rng(o.seed ?? 1);
  for (let i = 0; i < n; i++) {
    const j = R() - .5, j2 = R(), sz = (o.r ?? 3) * (.6 + .8 * R());
    const d = ((i * gap + off * (o.vary ? .75 + .5 * R() : 1) + j2 * gap * .8) % tot + tot) % tot;
    const q = pat(p, L, d), w = (o.w ?? 0) * j, nx = -Math.sin(q[2]), ny = Math.cos(q[2]);
    const x = q[0] + nx * w + (o.wob ?? 0) * Math.sin(off * .05 + i), y = q[1] + ny * w;
    const fade = Math.min(1, d / 40, (tot - d) / 40) * (o.a ?? 1); if (fade <= .01) continue;
    c.globalAlpha = fade;
    if (o.streak) { c.strokeStyle = o.col ?? '#fff'; c.lineWidth = sz; c.lineCap = 'round'; c.beginPath(); c.moveTo(x - Math.cos(q[2]) * o.streak, y - Math.sin(q[2]) * o.streak); c.lineTo(x, y); c.stroke(); }
    else if (o.chip) { c.fillStyle = o.cols[i % o.cols.length]; c.save(); c.translate(x, y); c.rotate(i + off * .03); c.beginPath(); c.moveTo(-sz, -sz * .6); c.lineTo(sz * .9, -sz * .8); c.lineTo(sz * .7, sz * .7); c.lineTo(-sz * .8, sz * .5); c.closePath(); c.fill(); c.restore(); }
    else { c.fillStyle = o.col ?? '#fff'; c.beginPath(); c.arc(x, y, sz, 0, TAU); c.fill(); if (o.hi) { c.fillStyle = 'rgba(255,255,255,.8)'; c.beginPath(); c.arc(x - sz * .35, y - sz * .35, sz * .3, 0, TAU); c.fill(); } }
  }
  c.globalAlpha = 1;
}
const CHIPS = ['#d7ad6c', '#a9773e', '#e9cc94', '#7d5a33'];
function spin(c, x0, y0, x1, y1, T, rate, a = .4, n = 3) {
  c.save(); c.beginPath(); c.rect(x0, y0, x1 - x0, y1 - y0); c.clip();
  const w = x1 - x0;
  for (let k = 0; k < n; k++) {
    const p = ((T * rate + k / n) % 1 + 1) % 1, x = x0 + w * (.5 - .5 * Math.cos(Math.PI * p)), bw = w * .16 * Math.sin(Math.PI * p) + 1;
    const g = c.createLinearGradient(x - bw, 0, x + bw, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.5, `rgba(255,255,255,${a * Math.sin(Math.PI * p)})`); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(x - bw, y0, bw * 2, y1 - y0);
    c.fillStyle = `rgba(0,0,0,${.18 * Math.sin(Math.PI * p)})`; c.fillRect(x + bw, y0, 2.5, y1 - y0);
  }
  c.restore();
}
const place = (c, key, g) => c.drawImage(A[key], g.x, g.y, g.w, g.h);
function strokePath(c, p) { c.beginPath(); p.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); c.stroke(); }
// arrow glyphs travelling along a path (the painted arrows, now moving with the flow)
function arrowsAlong(c, p, off, gap, col, s = 14, a = .95) {
  const L = lenOf(p), tot = L[L.length - 1];
  for (let d = ((off % gap) + gap) % gap; d < tot; d += gap) {
    const q = pat(p, L, d), fa = Math.min(1, d / 40, (tot - d) / 40) * a; if (fa <= .02) continue;
    c.save(); c.globalAlpha = fa; c.translate(q[0], q[1]); c.rotate(q[2]);
    c.fillStyle = col; c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(s, 0); c.lineTo(-s * .2, -s * .75); c.lineTo(-s * .2, -s * .3); c.lineTo(-s, -s * .3); c.lineTo(-s, s * .3); c.lineTo(-s * .2, s * .3); c.lineTo(-s * .2, s * .75); c.closePath(); c.fill(); c.stroke();
    c.restore();
  }
}
function glow(c, x, y, r, col, a = 1) { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); c.globalAlpha = a; c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); c.globalAlpha = 1; }
// a rotating part from its sprite sheet; turns = revolutions so far
function rot(c, name, turns) {
  const m = ROT[name], f = Math.floor((((turns % 1) + 1) % 1) * m.nf) % m.nf, gy = Math.floor(f / 6), gx = f % 6;
  c.drawImage(A['rot_' + name], gx * m.fw, gy * m.fh, m.fw, m.fh, m.x, m.y, m.w, m.h);
}
function restore(c, key, [x0, y0, x1, y1]) { c.drawImage(A[key], x0 * 2, y0 * 2, (x1 - x0) * 2, (y1 - y0) * 2, x0, y0, x1 - x0, y1 - y0); }
// rotate the image around (cx,cy) inside an ellipse (rx,ry): for gear rims and stirred tank surfaces
function ellRot(c, key, cx, cy, rx, ry, ang, clip) {
  c.save(); c.beginPath(); clip(c); c.clip();
  c.translate(cx, cy); c.scale(rx / ry, 1); c.rotate(ang); c.scale(ry / rx, 1); c.translate(-cx, -cy);
  c.drawImage(A[key], 0, 0, A[key].width / 2, A[key].height / 2); c.restore();
}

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
// Slider-crank on one shaft: the bull gear sits on the crankshaft and turns with it; the rod's big end
// orbits the shaft centre, the small end rides the crosshead pin, the crosshead + piston slide in a line.
const PUMP = { P: .95, dv: [1222, 296, 1312, 388], sv: [1208, 578, 1322, 668] };
const SUC = [[1672, 772], [1500, 772], [1350, 752], [1282, 712], [1264, 650], [1258, 585], [1255, 540]];
const DIS = [[1262, 392], [1266, 350], [1268, 290], [1290, 232], [1352, 196], [1372, 150], [1380, 80], [1420, 34], [1500, 26], [1672, 26]];
const halfInt = (ph, pos) => { const n = Math.floor(ph / TAU), u = ph - n * TAU; return 2 * n + (pos ? (u < Math.PI ? 1 - Math.cos(u) : 2) : (u < Math.PI ? 0 : 1 + Math.cos(u))); };
const KIN = (() => {
  const [cx, cy] = PG.C, [bx, by] = PG.B0, [sx, sy] = PG.S0, [gx, gy] = PG.G0, [ex, ey] = PG.E0;
  const r = Math.hypot(bx - cx, by - cy), th0 = Math.atan2(by - cy, bx - cx), L = Math.hypot(sx - bx, sy - by);
  const r2 = 30, ph2 = th0 + TAU / 3, cl = [gx - r2 * Math.cos(ph2), gy - r2 * Math.sin(ph2)], L2 = Math.hypot(ex - gx, ey - gy);
  return { r, th0, L, r2, cl, L2, a0: Math.atan2(sy - by, sx - bx), a20: Math.atan2(ey - gy, ex - gx) };
})();
function crank(th) {
  const [cx, cy] = PG.C, B = [cx + KIN.r * Math.cos(th), cy + KIN.r * Math.sin(th)];
  const S = [B[0] + Math.sqrt(KIN.L ** 2 - (PG.S0[1] - B[1]) ** 2), PG.S0[1]];
  const G = [KIN.cl[0] + KIN.r2 * Math.cos(th + TAU / 3), KIN.cl[1] + KIN.r2 * Math.sin(th + TAU / 3)];
  const E = [G[0] + Math.sqrt(KIN.L2 ** 2 - (PG.E0[1] - G[1]) ** 2), PG.E0[1]];
  return { B, S, G, E, dx: S[0] - PG.S0[0] };
}
function rodAt(c, key, P0, P, ang) { c.save(); c.translate(P[0], P[1]); c.rotate(ang); c.translate(-P0[0], -P0[1]); place(c, key, PG[key]); c.restore(); }
function bullGear(c, ang, span) {
  const [cx, cy] = PG.C, l = layerBegin(c), sz = PG.faceS / 2;
  l.beginPath(); l.ellipse(cx, cy, PG.RX + 3, PG.RY + 3, 0, 0, TAU); l.clip();
  const n = 8;
  for (let k = 0; k < n; k++) {   // motion blur: average of n positions across the shutter
    l.save(); l.globalAlpha = 1 / (k + 1); l.translate(cx, cy); l.scale(PG.RX / PG.RY, 1); l.rotate(ang - span * (k / (n - 1) - .5));
    l.drawImage(A.gear_face, -sz / 2, -sz / 2, sz, sz); l.restore();
  }
  l.globalAlpha = 1; l.globalCompositeOperation = 'source-atop'; place(l, 'gear_shade', PG.shade);
  layerEnd(c, 1);
}
function pumpScene(c, t) {
  const w = TAU / PUMP.P, th = KIN.th0 + w * t, k = crank(th), v = Math.sin(th - KIN.th0 + Math.PI / 2) >= 0 ? 1 : -1;
  const vel = -Math.sin(th);                      // piston velocity sign: + forward (discharge), - back (suction)
  bullGear(c, th - KIN.th0, w / 60);
  place(c, 'pump_fg', PG.fg);
  // crank throw: web with counterweight, turning about the shaft
  const [cx, cy] = PG.C;
  c.save(); c.translate(cx, cy); c.rotate(th);
  const g = c.createLinearGradient(0, -24, 0, 24); g.addColorStop(0, '#5d6670'); g.addColorStop(.45, '#c9d1d8'); g.addColorStop(1, '#30363d');
  c.fillStyle = g; c.beginPath(); c.moveTo(0, -30); c.lineTo(KIN.r, -22); c.arc(KIN.r, 0, 22, -Math.PI / 2, Math.PI / 2); c.lineTo(0, 30); c.arc(0, 0, 30, Math.PI / 2, Math.PI * 1.5); c.fill();
  c.fillStyle = '#3a4048'; c.beginPath(); c.arc(0, 0, 46, Math.PI * .72, Math.PI * 1.28); c.lineTo(0, 0); c.fill();
  c.fillStyle = '#1c2126'; c.beginPath(); c.arc(KIN.r, 0, 11, 0, TAU); c.fill(); c.fillStyle = '#9aa4ad'; c.beginPath(); c.arc(0, 0, 9, 0, TAU); c.fill();
  c.restore();
  // second throw's rod (behind), crosshead + piston, main rod, guide plate
  rodAt(c, 'rod_l', PG.G0, k.G, Math.atan2(k.E[1] - k.G[1], k.E[0] - k.G[0]) - KIN.a20);
  place(c, 'xhead', { ...PG.xhead, x: PG.xhead.x + k.dx });
  // mud in the cylinder: fills the space the piston leaves
  const sOff = halfInt(th - KIN.th0 + Math.PI / 2, false) * 80, dOff = halfInt(th - KIN.th0 + Math.PI / 2, true) * 95;
  ribbon(c, [[1120, 462], [1360, 462]], 150, (dOff - sOff) * 1.2, 'dark', .9, { clip: l => l.roundRect(1166 + k.dx, 402, 172 - k.dx, 122, 14) });
  rodAt(c, 'rod_u', PG.B0, k.B, Math.atan2(k.S[1] - k.B[1], k.S[0] - k.B[0]) - KIN.a0);
  place(c, 'plate', PG.plate);
  // valves lift with the flow
  const ld = 8 * Math.sqrt(Math.max(0, vel)), ls = 8 * Math.sqrt(Math.max(0, -vel));
  for (const [r, l, key] of [[PUMP.dv, ld, 'dv'], [PUMP.sv, ls, 'sv']]) c.drawImage(CROP[key], r[0], r[1] - l, r[2] - r[0], r[3] - r[1]);
  ribbon(c, SUC, 44, sOff, 'dark', .55 + .45 * Math.max(0, -vel));
  ribbon(c, DIS, 44, dOff, 'dark', .55 + .45 * Math.max(0, vel));
  flow(c, SUC, sOff, { col: 'rgba(240,200,140,.95)', r: 3.5, gap: 13, w: 18, hi: true, seed: 3 });
  flow(c, DIS, dOff, { col: 'rgba(250,210,150,.95)', r: 3.5, gap: 13, w: 16, hi: true, seed: 4 });
  if (vel > .2) glow(c, 1268, 330, 46, 'rgba(255,200,130,.9)', .45 * vel);
  if (vel < -.2) glow(c, 1262, 610, 46, 'rgba(255,200,130,.9)', -.45 * vel);
  place(c, 'pump_labels', PG.labels);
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
  const cx = gx + ((t / PUMP.P) % 2) / 2 * gw; c.strokeStyle = 'rgba(255,255,255,.7)'; c.setLineDash([4, 4]); c.beginPath(); c.moveTo(cx, gy - gh); c.lineTo(cx, gy + 4); c.stroke(); c.setLineDash([]);
  c.restore();
}

// ---------- 2. standpipe ----------
const SPF = [[300, 1378], [345, 1352], [376, 1302], [385, 1240], [385, 330], [390, 270], [410, 218], [448, 186], [500, 176], [566, 188]];
const HOSE = [[600, 205], [680, 232], [760, 282], [850, 362], [950, 440], [1030, 482]];
const INL = [[0, 1385], [120, 1385], [240, 1382], [300, 1378]];
function standpipeScene(c, t) {
  c.save(); c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = '#1f5b98'; c.lineWidth = 50; strokePath(c, SPF); c.restore();
  ribbon(c, SPF, 60, t * 520, 'clean', 1);
  flow(c, SPF, t * 520, { col: 'rgba(235,248,255,.95)', r: 2.6, gap: 9, w: 34, streak: 20, seed: 7 });
  arrowsAlong(c, SPF.slice(0, 6), t * 520, 170, '#5fd6ff', 15);
  ribbon(c, INL, 60, t * 420, 'clean', .35, { op: 'lighter' });
  for (let k = 0; k < 3; k++) { const L = lenOf(HOSE), d = ((t * 3 / PUMP.P + k / 3) % 1) * L[L.length - 1], q = pat(HOSE, L, d); glow(c, q[0], q[1], 55, 'rgba(160,215,255,.9)', .45); }
  place(c, 'sp_labels', MG.sp_labels);
}
function gauge(c, x, y, r, val, max, label, a) {
  if (a <= .01) return;
  c.save(); c.globalAlpha = a;
  c.fillStyle = 'rgba(10,24,48,.92)'; c.beginPath(); c.roundRect(x - r - 24, y - r - 24, 2 * r + 48, 2 * r + 96, 18); c.fill(); c.strokeStyle = 'rgba(205,220,240,.8)'; c.lineWidth = 2; c.stroke();
  c.fillStyle = '#f4f6f8'; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.strokeStyle = '#59616b'; c.lineWidth = 5; c.stroke();
  const a0 = Math.PI * .75, a1 = Math.PI * 2.25;
  for (let i = 0; i <= 10; i++) { const an = lerp(a0, a1, i / 10); c.strokeStyle = '#222'; c.lineWidth = i % 2 ? 1.5 : 3; c.beginPath(); c.moveTo(x + Math.cos(an) * r * .78, y + Math.sin(an) * r * .78); c.lineTo(x + Math.cos(an) * r * .92, y + Math.sin(an) * r * .92); c.stroke(); if (!(i % 2)) { c.fillStyle = '#222'; c.font = font(15, 700); c.textAlign = 'center'; c.fillText(String(max * i / 10 / 1000) + 'k', x + Math.cos(an) * r * .62, y + Math.sin(an) * r * .62 + 5); } }
  c.strokeStyle = '#d0302a'; c.lineWidth = 7; c.beginPath(); c.arc(x, y, r * .86, lerp(a0, a1, .8), a1); c.stroke();
  const an = lerp(a0, a1, val / max); c.strokeStyle = '#c81e1e'; c.lineWidth = 4; c.beginPath(); c.moveTo(x - Math.cos(an) * 14, y - Math.sin(an) * 14); c.lineTo(x + Math.cos(an) * r * .8, y + Math.sin(an) * r * .8); c.stroke();
  c.fillStyle = '#333'; c.beginPath(); c.arc(x, y, 9, 0, TAU); c.fill();
  c.textAlign = 'center'; c.fillStyle = '#fff'; c.font = font(26, 700); c.fillText(Math.round(val).toLocaleString('en-US') + ' psi', x, y + r + 40);
  c.font = font(17, 500); c.fillStyle = '#cfd8e6'; c.fillText(label, x, y + r + 64);
  c.restore();
}

// ---------- 3. top drive & drill string ----------
const ANN_L = [[776, 905], [772, 600], [778, 300], [775, -20]], ANN_R = [[940, 905], [943, 600], [938, 300], [940, -20]];
function stringScene(c, t) {
  c.drawImage(A.string, 288 * 2, 330 * 2, 48 * 2, 92 * 2, 288, 432, 48, 92);       // paint the static arrow off the pipe
  spin(c, 298, 300, 328, 645, t, .8, .45); spin(c, 288, 230, 336, 300, t, .8, .3);
  arrowsAlong(c, [[312, 300], [312, 640]], t * 300, 120, '#ffc933', 13);
  // annulus: mud and cuttings rising, drawn behind the BHA
  texFill(c, 'annulS', MG.st_hole, -Math.PI / 2, t * 150, .45, null);
  place(c, 'st_bha', MG.st_bha);
  spin(c, 832, 0, 885, 222, t, .8); spin(c, 812, 222, 906, 342, t, .8); spin(c, 806, 342, 912, 452, t, .8);
  rot(c, 'motorB', t * .9); rot(c, 'stabB', t * .9); rot(c, 'bitB', t * .9);
  ribbon(c, [[858, -20], [858, 600]], 22, -t * 420, 'hot', .45, { op: 'lighter' });
  arrowsAlong(c, [[858, -10], [858, 440]], t * 420, 150, '#ffc933', 14);
  for (const p of [ANN_L, ANN_R]) { flow(c, p, t * 120, { chip: true, cols: CHIPS, r: 3.6, gap: 12, w: 30, seed: p === ANN_L ? 12 : 13, vary: true }); arrowsAlong(c, p, t * 150, 190, '#38d6ff', 13); }
  for (let k = 0; k < 4; k++) { const age = ((t + k * .55) % 2.2), y = 395 - age * 200; if (y < -20) continue; c.globalAlpha = .85 * (1 - age / 2.2); c.strokeStyle = '#ffd166'; c.lineWidth = 4; c.beginPath(); c.ellipse(858, y, 64 + age * 8, 12, 0, 0, TAU); c.stroke(); }
  c.globalAlpha = 1;
  for (let k = 0; k < 40; k++) { const R = rng(k + 300), ph = ((t * (1.2 + R()) + R()) % 1), sd = R() < .5 ? -1 : 1, x = 858 + sd * (70 + 26 * ph + 14 * R()), y = 895 - ph * 150; c.globalAlpha = 1 - ph * .6; c.fillStyle = CHIPS[k % 4]; c.beginPath(); c.arc(x, y, 2.4 + 2 * R(), 0, TAU); c.fill(); }
  c.globalAlpha = 1;
  place(c, 'st_labels', MG.st_labels);
}

// ---------- 4. bit & annulus ----------
const JETS = [[412, 1062, 2.05, 230], [500, 1052, Math.PI / 2, 210], [588, 1062, 1.09, 230]];
const LP = [[480, 1252], [390, 1248], [325, 1205], [305, 1085], [335, 800], [360, 450], [375, -30]];
const RP = [[520, 1252], [610, 1248], [675, 1205], [692, 1085], [656, 800], [632, 450], [622, -30]];
function bitScene(c, t) {
  const turns = t * .55;
  texFill(c, 'annulS', MG.bt_hole, -Math.PI / 2, t * 170, .6, null);
  place(c, 'bt_bha', MG.bt_bha);
  spin(c, 442, 0, 558, 446, t, .55, .4); rot(c, 'stabA', turns); rot(c, 'bitA', turns);
  // clean mud rushing down inside the string (the cutaway windows)
  for (const [ya, yb] of [[140, 446], [566, 706]]) { texFill(c, 'cleanS', [[466, ya], [534, ya], [534, yb], [466, yb]], Math.PI / 2, t * 520, .55, null); arrowsAlong(c, [[500, ya + 4], [500, yb - 4]], t * 520, 130, '#ffc933', 16); }
  for (const [x, y, a, len] of JETS) { jet(c, x, y, a, len, 16, 120, -t * 900, .95); glow(c, x, y + 4, 26, 'rgba(190,235,255,.95)', .7); }
  for (const p of [LP, RP]) { flow(c, p, t * 140, { chip: true, cols: CHIPS, r: 4.4, gap: 9, w: 64, seed: p === LP ? 41 : 42, vary: true }); flow(c, p, t * 170, { col: 'rgba(200,235,255,.8)', r: 2.2, gap: 16, w: 60, streak: 12, seed: p === LP ? 43 : 44 }); arrowsAlong(c, p, t * 170, 230, '#38d6ff', 20); }
  for (let k = 0; k < 46; k++) { const R = rng(k + 50), ph = ((t * (1.6 + R()) + R()) % 1), x0 = 340 + R() * 320, x = x0 + (x0 - 500) * ph * .6, y = 1258 - Math.sin(ph * Math.PI) * 50 - ph * 20; c.globalAlpha = 1 - ph * .7; c.fillStyle = CHIPS[k % 4]; c.save(); c.translate(x, y); c.rotate(ph * 6 + k); const s = 2.5 + 2.5 * R(); c.beginPath(); for (let j = 0; j < 6; j++) { const an = j / 6 * TAU, rr = s * (.55 + .6 * R()); c.lineTo(Math.cos(an) * rr, Math.sin(an) * rr * .8); } c.fill(); c.restore(); }
  c.globalAlpha = 1;
  place(c, 'bt_labels', MG.bt_labels);
}

// ---------- 5. shale shaker ----------
// Linear-motion shaker: two counter-rotating vibrators throw the basket along a straight line ~45 degrees
// to the screen. The liquid drains through near the feed end (the pool), the cuttings are conveyed along
// the screen as a walking bed and fall off the end. Every painted mud surface is replaced by moving layers.
const DEG = Math.atan(SG.slope);
function polyPath(l, p) { l.moveTo(p[0][0], p[0][1]); for (const q of p.slice(1)) l.lineTo(q[0], q[1]); l.closePath(); }
// fill a polygon with an image texture scrolled along direction ang; mask(x) gives alpha along x
function texFill(c, key, poly, ang, off, scale, mask, o = {}) {
  const l = layerBegin(c);
  l.beginPath(); polyPath(l, poly); l.clip();
  const p = PATI[key], ca = Math.cos(ang), sa = Math.sin(ang);
  p.setTransform(new DOMMatrix([ca * scale, sa * scale, (-sa + (o.shear ?? 0)) * scale, ca * scale, (o.ox ?? 0) + ca * off, (o.oy ?? 0) + sa * off + (o.hop ?? 0)]));
  l.fillStyle = p; const xs = poly.map(q => q[0]), ys = poly.map(q => q[1]);
  l.fillRect(Math.min(...xs) - 4, Math.min(...ys) - 4, Math.max(...xs) - Math.min(...xs) + 8, Math.max(...ys) - Math.min(...ys) + 8);
  if (o.tint) { l.globalCompositeOperation = 'source-atop'; l.fillStyle = o.tint; l.fillRect(Math.min(...xs) - 4, Math.min(...ys) - 4, 2000, 2000); }
  if (mask) { l.globalCompositeOperation = 'destination-in'; l.fillStyle = mask(l); l.fillRect(Math.min(...xs) - 4, Math.min(...ys) - 4, 2000, 2000); }
  layerEnd(c, o.a ?? 1);
}
const gradX = (stops, x0, x1) => l => { const g = l.createLinearGradient(x0, 0, x1, 0); for (const [k, a] of stops) g.addColorStop(k, `rgba(0,0,0,${a})`); return g; };
const gradY = (stops, y0, y1) => l => { const g = l.createLinearGradient(0, y0, 0, y1); for (const [k, a] of stops) g.addColorStop(k, `rgba(0,0,0,${a})`); return g; };
const deckY = x => 432 + (x - 480) * .128;
function shakerScene(c, t) {
  const fr = 7.3, vb = Math.sin(TAU * fr * t) * 2.2, vx = vb * .7, vy = -vb * .7, hop = Math.abs(Math.sin(TAU * fr * t)) * 1.6;
  const R = SG.reg;
  c.drawImage(CROP.basket, 396 + vx, 172 + vy, 980, 486);
  c.save(); c.translate(vx, vy);
  // feed box: mud running along the tray
  texFill(c, 'ochreS', R.tray, 0, t * 70, .35, null);
  // inlet pour: a solid falling column from the flowline flange
  texFill(c, 'ochreS', R.pour, Math.PI / 2, t * 300, .3, gradX([[0, 0], [.12, 1], [.88, 1], [1, 0]], 468, 564));
  // overflow sheet off the feed box lip onto the screen
  texFill(c, 'ochreS', R.spill, Math.PI / 2 - .12, t * 220, .3, gradY([[0, 1], [.85, 1], [1, .6]], 360, 450));
  // the walking cuttings bed (appears as the pool drains) and the pool at the feed end
  texFill(c, 'cut', R.deck, DEG, t * 58, .34, gradX([[0, 0], [.18, 0], [.34, .9], [1, 1]], 466, 1356), { hop: -hop, shear: -.1 });
  texFill(c, 'ochreS', R.deck, DEG, t * 110, .42, gradX([[0, 1], [.25, 1], [.42, .55], [.56, .12], [.66, 0]], 466, 1356));
  // glints on the pool
  for (let k = 0; k < 26; k++) { const Rr = rng(k + 700), d = ((t * (80 + 30 * Rr()) + Rr() * 400) % 400), x = 480 + d, y = deckY(x) + 8 + Rr() * 60; c.globalAlpha = .55 * (1 - d / 400); c.strokeStyle = '#fff1cf'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 10 + 14 * Rr(), y + 2); c.stroke(); }
  c.globalAlpha = 1;
  // motors turning against each other
  for (const [mx, my, dir] of [[805, 330, 1], [962, 318, -1]]) { c.save(); c.beginPath(); c.arc(mx, my, 46, 0, TAU); c.clip(); const a = t * 9 * dir; for (let k = 0; k < 3; k++) { c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 6; c.beginPath(); c.arc(mx, my, 32, a + k * TAU / 3, a + k * TAU / 3 + .8); c.stroke(); } c.restore(); }
  c.restore();
  // the pan: a moving pool of cleaned mud running to the outlet
  const l = layerBegin(c); l.beginPath(); polyPath(l, R.pan); l.clip();
  const pg = l.createLinearGradient(0, 570, 0, 720); pg.addColorStop(0, '#9b6a1e'); pg.addColorStop(.5, '#c98f2e'); pg.addColorStop(1, '#a7741f'); l.fillStyle = pg; l.fillRect(390, 560, 640, 170);
  layerEnd(c, 1);
  texFill(c, 'ochreS', R.pan, .2, t * 60, .5, null, { a: .6 });
  // liquid raining through the screen into the pan
  for (let k = 0; k < 170; k++) {
    const Rr = rng(k + 70), x = 472 + Rr() * 530 * (.25 + .75 * Rr()), top = 482 + (x - 465) * .22 + 6, bot = 600 + (x - 470) * .15, ph = ((t * (1.5 + 1.3 * Rr()) + Rr()) % 1), y = lerp(top, bot, ph * ph);
    c.globalAlpha = .95; c.strokeStyle = Rr() < .5 ? '#e0a83e' : '#b97d22'; c.lineWidth = 1.5 + 1.8 * Rr(); c.beginPath(); c.moveTo(x, y - 6 - 10 * ph); c.lineTo(x, y + 4); c.stroke();
    if (ph > .9) { c.globalAlpha = .7; c.strokeStyle = '#ffe9b0'; c.lineWidth = 1.2; c.beginPath(); c.ellipse(x, bot + 4, 3 + 40 * (ph - .9), 1 + 8 * (ph - .9), 0, 0, TAU); c.stroke(); }
  }
  c.globalAlpha = 1;
  // cuttings falling off the end into the bin
  texFill(c, 'cut', R.fall, 1.2, t * 150, .3, gradX([[0, 0], [.1, 1], [.9, 1], [1, .2]], 1140, 1400));
  for (let k = 0; k < 70; k++) { const Rr = rng(k + 400), ph = ((t * (.9 + .6 * Rr()) + Rr()) % 1), x = 1300 + 60 * ph + 70 * Rr() - 40, y = 548 + 190 * ph * ph + 16 * Rr(); c.fillStyle = ['#7a6450', '#5f4c3a', '#8b7560', '#a08a6c'][k % 4]; c.beginPath(); c.ellipse(x, y, 2 + 3 * Rr(), 1.6 + 2 * Rr(), k, 0, TAU); c.fill(); }
  // cleaned mud leaving through the outlet
  ribbon(c, [[860, 788], [960, 810], [1110, 850]], 30, t * 200, 'hot', .45, { op: 'lighter' });
  place(c, 'shaker_labels', SG.labels);
}

// ---------- 6. solids control & tanks ----------
function solidsScene(c, t) {
  // tank surfaces stirred by the agitators
  for (const [x, y] of [[632, 664], [976, 664], [1270, 664]]) ellRot(c, 'solids', x, y, 150, 34, t * .9, l => l.ellipse(x, y, 150, 34, 0, 0, TAU));
  ribbon(c, [[-20, 300], [150, 300], [186, 332], [195, 392]], 30, t * 230, 'ret', .8);
  for (const p of [[[492, 418], [604, 418]], [[782, 420], [864, 420]], [[1022, 425], [1100, 425]]]) ribbon(c, p, 24, t * 200, 'mud', .7);
  ribbon(c, [[1440, 582], [1432, 690], [1545, 690]], 30, t * 200, 'mud', .7);
  // cone underflows
  for (const [x, y] of [[632, 462], [675, 462], [716, 462], [890, 462], [921, 462], [952, 462], [983, 462]]) ribbon(c, [[x, y], [x, y + 46]], 7, -t * 160, 'ret', .9);
  // cuttings off the shaker into the disposal bin
  ribbon(c, [[262, 470], [215, 505], [168, 560]], 54, t * 140, 'ret', .8);
  for (let k = 0; k < 40; k++) { const R = rng(k + 120), ph = ((t * .9 + R()) % 1); c.fillStyle = '#6f5a44'; c.beginPath(); c.arc(260 - ph * 100 + R() * 30, 470 + ph * 95 + R() * 10, 2 + 2 * R(), 0, TAU); c.fill(); }
  spin(c, 1110, 370, 1340, 452, t, 2.4, .4, 4);
  const vb = Math.sin(TAU * 7.3 * t) * 1.5; c.drawImage(A.solids, 230 * 2, 290 * 2, 290 * 2, 200 * 2, 230 + vb, 290 - vb, 290, 200);
}

// ---------- 7. the whole loop ----------
const SUPPLY = [[1472, 612], [1452, 742], [880, 742], [872, 558], [600, 556], [576, 470], [576, 150], [598, 122], [632, 142], [672, 215], [668, 288], [610, 330], [530, 338], [478, 300], [466, 320], [466, 875]];
const RETURN = [[466, 875], [442, 868], [440, 480], [470, 462], [565, 470], [580, 505], [800, 505], [835, 525], [905, 468], [1040, 486], [1170, 486], [1310, 476], [1330, 560], [1320, 640], [1405, 690], [1470, 655], [1472, 612]];
const LOOP = SUPPLY.concat(RETURN.slice(1));
const LOOP_STEPS = [[0, '1', 'Mud pumps push the mud up the standpipe'], [.2, '2', 'Down the drill string to the bit'], [.37, '3', 'Up the annulus with the cuttings'], [.47, '4', 'Out through the flowline to the shaker'], [.6, '5', 'Desander, desilter, centrifuge'], [.83, '6', 'Back to the tanks and the pumps']];
function loopScene(c, t, dur, title) {
  spin(c, 455, 300, 478, 880, t, .9, .4);
  ribbon(c, SUPPLY, 14, t * 260, 'clean', .9);
  ribbon(c, RETURN, 14, t * 200, 'ret', .9);
  if (title) return;
  const L = lenOf(LOOP), tot = L[L.length - 1], k = clamp((t - .6) / (dur - 4.2)), d = k * tot;
  c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
  for (const [w, col] of [[26, 'rgba(255,209,102,.28)'], [9, 'rgba(255,209,102,.95)']]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(LOOP[0][0], LOOP[0][1]); for (let i = 1; i < LOOP.length && L[i] <= d; i++) c.lineTo(LOOP[i][0], LOOP[i][1]); const q = pat(LOOP, L, d); c.lineTo(q[0], q[1]); c.stroke(); }
  c.restore();
  const q = pat(LOOP, L, d); glow(c, q[0], q[1], 80, 'rgba(255,230,160,1)', .95); glow(c, q[0], q[1], 22, 'rgba(255,255,255,1)', 1);
}

// ---------- scene list ----------
const SCN = [
  { key: 'overview', dur: 4.2, iw: 1672, ih: 941, cam: [[0, 836, 470, 1.12], [4.2, 836, 470, 1.04]], title: true, draw: (c, t, d) => loopScene(c, t, d, true), amb: 'rig' },
  { key: 'pump_base', dur: 13.5, iw: 1672, ih: 941, cam: [[0, 836, 470, 1.0], [2.0, 836, 470, 1.04], [3.8, 1150, 470, 1.7], [7.6, 1160, 480, 1.7], [8.8, 420, 450, 1.55], [10.8, 430, 452, 1.55], [12.2, 760, 460, 1.1], [13.5, 770, 460, 1.12]], draw: pumpScene, amb: 'pump',
    caps: [[.4, 7.9, '1', 'Mud pump: pistons force the mud out at up to 5,000–7,500 psi'], [8.2, 13.4, '1', 'The bull gear turns the crankshaft; every turn is one stroke']] },
  { key: 'standpipe', dur: 8.5, iw: 1024, ih: 1536, cam: [[0, 380, 1250, 1.0], [5.4, 395, 520, 1.0], [8.5, 560, 300, 1.08]], draw: standpipeScene, amb: 'flow',
    caps: [[.4, 8.3, '2', 'Standpipe: up the derrick, through the gooseneck, into the rotary hose']] },
  { key: 'string', dur: 10, iw: 1672, ih: 941, cam: [[0, 300, 250, 1.55], [3.0, 300, 560, 1.55], [4.6, 858, 140, 1.6], [7.6, 858, 560, 1.6], [10, 858, 760, 1.75]], draw: stringScene, amb: 'drill',
    caps: [[.4, 4.4, '3', 'Top drive turns the string; the mud goes down inside it'], [4.8, 9.8, '3', 'MWD pulses data up the mud; the motor turns the bit']] },
  { key: 'bit', dur: 11.5, iw: 1086, ih: 1448, cam: [[0, 500, 330, 1.0], [3.4, 500, 720, 1.0], [6.0, 500, 1080, 1.2], [9.0, 500, 1120, 1.25], [11.5, 500, 860, 1.0]], draw: bitScene, amb: 'bit',
    caps: [[.4, 5.6, '4', 'Inside the string: clean mud rushes down to the bit'], [5.9, 11.3, '4', 'Nozzles jet the bottom; cuttings ride up the annulus']] },
  { key: 'shaker_base', dur: 10.5, iw: 1672, ih: 941, cam: [[0, 600, 330, 1.45], [3.2, 640, 420, 1.4], [6.6, 1000, 540, 1.35], [10.5, 836, 470, 1.02]], draw: shakerScene, amb: 'shaker', shake: .8,
    caps: [[.4, 10.3, '5', 'Shale shaker: liquid falls through, cuttings walk off the end']] },
  { key: 'solids', dur: 9.5, iw: 1672, ih: 941, cam: [[0, 380, 400, 1.35], [3.6, 820, 430, 1.3], [6.6, 1230, 600, 1.25], [9.5, 836, 470, 1.02]], draw: solidsScene, amb: 'plant',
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
  c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
  if (sc.title) {
    c.fillStyle = `rgba(6,12,24,${.55 * (1 - lin(t, 3.2, 1))})`; c.fillRect(0, 0, W, H);
    const a = Math.min(lin(t, .3, .8), 1 - lin(t, 3.2, .8));
    c.save(); c.globalAlpha = a; c.textAlign = 'center'; c.fillStyle = '#ffb703'; c.font = font(30, 700); c.fillText('DRILLING FLUID · THE FULL LOOP', W / 2, 470);
    c.fillStyle = '#fff'; c.font = font(86, 700); c.fillText('Mud Circulation', W / 2, 570);
    c.fillStyle = '#d8e2f0'; c.font = font(32, 500); c.fillText('pump → standpipe → drill string → bit → annulus → shaker → tanks', W / 2, 630); c.restore();
  }
  if (sc.key === 'pump_base') pumpInset(c, t, Math.min(lin(t, 11.2, .6), 1 - lin(t, sc.dur - .5, .4)));
  if (sc.key === 'standpipe') gauge(c, 1700, 300, 120, 3150 + 160 * Math.sin(TAU * t * 3 / PUMP.P) + 40 * Math.sin(TAU * t * 1.3), 5000, 'standpipe pressure (SPP)', Math.min(lin(t, 1.2, .6), 1 - lin(t, 5.6, .6)));
  for (const [a, b, n, s] of sc.caps || []) chip(c, Math.min(lin(t, a + .15, .35), 1 - lin(t, b - .3, .3)), n, s);
  if (sc.loop) {
    const k = clamp((t - .6) / (sc.dur - 4.2)); let cur = LOOP_STEPS[0]; for (const s of LOOP_STEPS) if (k >= s[0]) cur = s;
    if (k < 1) chip(c, lin(t, .5, .4), cur[1], cur[2]);
    else chip(c, lin(t, sc.dur - 3.5, .4), '', 'One loop: clean the hole, cool the bit, control the well');
  }
}
function postFX(c, T) {
  c.setTransform(1, 0, 0, 1, 0, 0);
  const v = c.createRadialGradient(W / 2, H / 2, H * .45, W / 2, H / 2, H * 1.05); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.32)');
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

const EXTRA = ['gear_face', 'gear_shade', 'pump_fg', 'rod_u', 'rod_l', 'xhead', 'plate', 'pump_labels', 'shaker_labels', 'cut_tex', 'mud_tex', 'sp_labels', 'st_labels', 'st_bha', 'bt_labels', 'bt_bha'];
const load = (k, src) => new Promise(r => { const i = new Image(); i.onload = () => { A[k] = i; r(); }; i.src = src; });
function cropOf(img, [x0, y0, x1, y1], fl = 0, edges = '') {
  // crop at 2x with feathered edges: fl = left feather (image px); edges: 't', 'b', 'r' get a 10 px feather
  const c = document.createElement('canvas'); c.width = (x1 - x0) * 2; c.height = (y1 - y0) * 2; const g = c.getContext('2d');
  g.drawImage(img, x0 * 2, y0 * 2, c.width, c.height, 0, 0, c.width, c.height);
  if (!fl && !edges) return c;
  const m = document.createElement('canvas'); m.width = c.width; m.height = c.height; const mg = m.getContext('2d'), w = c.width, h = c.height, f = 20;
  const im = mg.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let a = 1;
    if (fl) a *= clamp(x / (fl * 2));
    if (edges.includes('r')) a *= clamp((w - 1 - x) / f);
    if (edges.includes('t')) a *= clamp(y / f);
    if (edges.includes('b')) a *= clamp((h - 1 - y) / f);
    im.data[(y * w + x) * 4 + 3] = a * 255;
  }
  mg.putImageData(im, 0, 0);
  g.globalCompositeOperation = 'destination-in'; g.drawImage(m, 0, 0);
  return c;
}
async function init() {
  const cv = document.getElementById('cv'); ctx = cv.getContext('2d'); ctx.imageSmoothingQuality = 'high';
  await Promise.all([...new Set(SCN.map(s => s.key).concat(['pump']))].map(k => load(k, `assets/${k}2x.png`)).concat(Object.keys(ROT).map(k => load('rot_' + k, `assets/rot_${k}.png`)),
    EXTRA.map(k => load(k, `assets/${k}.png`)),
    [document.fonts.load(font(34, 600), 'Aa'), document.fonts.load(font(30, 700), 'Aa'), document.fonts.load(font(86, 700), 'Aa'), document.fonts.load(font(17, 500), 'Aa')]));
  scr = document.createElement('canvas'); scr.width = W; scr.height = H; scrx = scr.getContext('2d'); scrx.imageSmoothingQuality = 'high';
  lay = document.createElement('canvas'); lay.width = W; lay.height = H; layx = lay.getContext('2d'); layx.imageSmoothingQuality = 'high';
  for (const k of ['mud', 'clean', 'ret', 'hot', 'dark']) PAT[k] = ctx.createPattern(makePat(k), 'repeat');
  CROP.dv = cropOf(A.pump, PUMP.dv); CROP.sv = cropOf(A.pump, PUMP.sv);
  CROP.basket = cropOf(A.shaker_base, [396, 172, 1376, 658], 10, 'tbr');
  for (const k of ['cut', 'mud']) PATI[k] = ctx.createPattern(A[k + '_tex'], 'repeat');
  for (const k of ['ochre', 'annul', 'clean', 'dark']) PATI[k + 'S'] = ctx.createPattern(makePat(k, false), 'repeat');
  for (let i = 0; i < 4; i++) { const g = document.createElement('canvas'); g.width = 480; g.height = 270; const gx = g.getContext('2d'), im = gx.createImageData(480, 270), R = rng(90 + i); for (let p = 0; p < im.data.length; p += 4) { const v = R() * 255; im.data[p] = im.data[p + 1] = im.data[p + 2] = v; im.data[p + 3] = 255; } gx.putImageData(im, 0, 0); grain.push(g); }
  window.READY = true;
  return { total: TOTAL, period: PUMP.P, scenes: SCN.map(s => ({ id: s.key, start: s.start, dur: s.dur, amb: s.amb, cues: [] })), events: SCN.slice(1).map(s => ({ t: s.start - .25, type: 'whoosh' })) };
}
