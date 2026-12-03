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
let ctx, scr, scrx, lay, layx, lay2, lay2x, grain = [], CROP = {};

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

// ---------- software shaders: small regions rendered per pixel in image space ----------
// tileable noise (height + gradient), flow-mapped liquid surfaces, simple liquid lighting
let NZ = null, NGX = null, NGY = null, SH = 0, SX = 0, SY = 0, OR = 0, OG = 0, OB = 0, OA = 1;
function initNoise() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 256; const g = cv.getContext('2d'); g.drawImage(A.turb, 0, 0, 256, 256);
  const d = g.getImageData(0, 0, 256, 256).data; NZ = new Float32Array(65536); NGX = new Float32Array(65536); NGY = new Float32Array(65536);
  let mn = 1e9, mx = -1e9; for (let i = 0; i < 65536; i++) { const v = d[i * 4]; NZ[i] = v; if (v < mn) mn = v; if (v > mx) mx = v; }
  for (let i = 0; i < 65536; i++) NZ[i] = (NZ[i] - mn) / (mx - mn);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) { const i = y * 256 + x; NGX[i] = (NZ[y * 256 + ((x + 1) & 255)] - NZ[y * 256 + ((x + 255) & 255)]) * .5; NGY[i] = (NZ[((y + 1) & 255) * 256 + x] - NZ[((y + 255) & 255) * 256 + x]) * .5; }
}
function ns(x, y) {   // bilinear sample of the tileable noise: SH value, SX/SY gradient (per noise px)
  x -= Math.floor(x * .00390625) * 256; y -= Math.floor(y * .00390625) * 256;
  let ix = x | 0, iy = y | 0; const fx = x - ix, fy = y - iy; ix &= 255; iy &= 255;
  const ix1 = (ix + 1) & 255, iy1 = (iy + 1) & 255, i00 = (iy << 8) + ix, i10 = (iy << 8) + ix1, i01 = (iy1 << 8) + ix, i11 = (iy1 << 8) + ix1;
  const a = (1 - fx) * (1 - fy), b = fx * (1 - fy), c = (1 - fx) * fy, d = fx * fy;
  SH = NZ[i00] * a + NZ[i10] * b + NZ[i01] * c + NZ[i11] * d;
  SX = NGX[i00] * a + NGX[i10] * b + NGX[i01] * c + NGX[i11] * d;
  SY = NGY[i00] * a + NGY[i10] * b + NGY[i01] * c + NGY[i11] * d;
}
const SHB = {};
function region(key, box, scale, polys) {
  if (SHB[key]) return SHB[key];
  const w = Math.ceil((box[2] - box[0]) * scale), h = Math.ceil((box[3] - box[1]) * scale);
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const cx = cv.getContext('2d');
  const mc = document.createElement('canvas'); mc.width = w; mc.height = h; const mg = mc.getContext('2d');
  mg.filter = `blur(${scale * 1.2}px)`; mg.setTransform(scale, 0, 0, scale, -box[0] * scale, -box[1] * scale); mg.fillStyle = '#fff'; mg.beginPath(); for (const p of polys) polyPath(mg, p); mg.fill(); mg.filter = 'none';
  const md = mg.getImageData(0, 0, w, h).data, mask = new Uint8Array(w * h); for (let i = 0; i < w * h; i++) mask[i] = md[i * 4 + 3];
  return (SHB[key] = { cv, cx, im: cx.createImageData(w, h), w, h, mask, box, scale });
}
function runShader(b, fn) {
  const d = b.im.data, w = b.w, h = b.h, mask = b.mask, x0 = b.box[0], y0 = b.box[1], s = b.scale; let i = 0, j = 0;
  for (let py = 0; py < h; py++) {
    const y = y0 + (py + .5) / s;
    for (let px = 0; px < w; px++, i += 4, j++) {
      const m = mask[j]; if (!m) { d[i + 3] = 0; continue; }
      fn(x0 + (px + .5) / s, y);
      d[i] = OR; d[i + 1] = OG; d[i + 2] = OB; d[i + 3] = OA * m;
    }
  }
  b.cx.putImageData(b.im, 0, 0);
  return b.cv;
}
function drawRegion(c, b) { c.drawImage(b.cv, b.box[0], b.box[1], b.w / b.scale, b.h / b.scale); }
// opaque liquid surface seen from above at elevation sin = se; gradient (gx, gy) in surface units (y = away);
// env: [dark r,g,b, light r,g,b] reflected surroundings; sun: [lx, ly, lz, power, strength]
function liquidShade(br, bg, bb, gx, gy, k, se, env, sun) {
  let nx = -gx * k, ny = -gy * k, nz = 1; const nl = 1 / Math.sqrt(nx * nx + ny * ny + 1); nx *= nl; ny *= nl; nz *= nl;
  const ce = Math.sqrt(1 - se * se), nv = -ny * ce + nz * se;
  const rx = 2 * nv * nx, ry = 2 * nv * ny + ce, rz = 2 * nv * nz - se;
  const F = .025 + .975 * Math.pow(1 - Math.max(0, nv), 5);
  const up = clamp(rz * 1.6 + .15);
  const er = env[0] + (env[3] - env[0]) * up, eg = env[1] + (env[4] - env[1]) * up, eb = env[2] + (env[5] - env[2]) * up;
  const sp = Math.pow(Math.max(0, rx * sun[0] + ry * sun[1] + rz * sun[2]), sun[3]) * sun[4] * 255;
  OR = br * (1 - F) + er * F + sp; OG = bg * (1 - F) + eg * F + sp * .94; OB = bb * (1 - F) + eb * F + sp * .82;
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
const PUMP = { P: .95 };
const SUC = [[1672, 776], [1500, 776], [1350, 760], [1290, 724], [1268, 660], [1262, 600]];
const DIS = [[1266, 300], [1270, 250], [1300, 214], [1356, 190], [1376, 140], [1384, 80], [1424, 36], [1500, 28], [1672, 28]];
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
  rodAt(c, 'rod_u', PG.B0, k.B, Math.atan2(k.S[1] - k.B[1], k.S[0] - k.B[0]) - KIN.a0);
  place(c, 'plate', PG.plate);
  fluidEnd(c, t, k);
  place(c, 'pump_labels', PG.labels);
}
// ---- fluid end: the cylinder is always full of mud. Suction stroke (piston going back): the suction valve
// lifts, mud rises through it into the cylinder and follows the piston. Discharge stroke: the suction valve
// seats, the discharge valve lifts, the piston pushes the mud across and up through it.
const CH = { x1: 1344, y0: 400, y1: 524, xv: 1266, hw: 34, xf0: 1166, lift: 7 };
const xfAt = tt => CH.xf0 + crank(KIN.th0 + TAU / PUMP.P * tt).dx;
const vpAt = tt => (xfAt(tt + .004) - xfAt(tt - .004)) / .008;
function chamberVel(x, y, tt, vp, xf) {
  const s = smooth((x - xf) / Math.max(12, CH.xv - xf)), gx = Math.exp(-(((x - CH.xv) / 30) ** 2)), av = Math.abs(vp), ky = (y - CH.y0) / (CH.y1 - CH.y0);
  let u = vp * (1 - s), w = -av * 1.7 * gx * (vp >= 0 ? .35 + 1.3 * (1 - ky) : .35 + 1.3 * ky);
  if (x > CH.xv + 26) { const e = av * .3; u -= e * Math.cos(ky * Math.PI); w += e * .6 * Math.sin((x - CH.xv) / 40); }
  const tb = .35 + av / 300;
  u += 22 * tb * Math.sin(y * .09 + tt * 3.1 + x * .02); w += 16 * tb * Math.sin(x * .08 - tt * 2.7);
  return [u, w];
}
function pumpParticles(c, t) {
  const dt = 1 / 120, cols = ['rgba(196,152,98,.6)', 'rgba(222,186,132,.5)', 'rgba(40,22,10,.55)', 'rgba(255,248,230,.4)'];
  const run = (seed, n, life, spawn) => {
    for (let i = 0; i < n; i++) {
      const R = rng(seed * 1000 + i), per = life * (1 + R()), ph = R() * per, cyc = Math.floor((t + ph) / per), ts = cyc * per - ph;
      const R2 = rng(seed * 7777 + i * 31 + cyc * 977), age = t - ts;
      let [x, y, ok] = spawn(R2, ts); if (!ok) continue;
      let u = 0, w = 0, out = false;
      for (let tt = ts; tt < t; tt += dt) {
        const vp = vpAt(tt), xf = xfAt(tt);
        if (y < CH.y0 - 2) {                     // in the discharge port / pocket: carried up and away
          if (vp <= 0 && y > 300) { u = 0; w = 0; } else { u = (x - CH.xv) * 1.2 + 30; w = -Math.max(220, Math.abs(vp) * 2); }
          if (y < 262) { out = true; break; }
        } else if (y > CH.y1 + 2) {              // in the suction port: drawn up only on the suction stroke
          u = (CH.xv - x) * 1.5; w = vp < 0 ? vp * 2.2 : 0;
        } else [u, w] = chamberVel(x, y, tt, vp, xf);
        x += u * dt; y += w * dt;
        if (y >= CH.y0 - 2 && y <= CH.y1 + 2) {
          x = clamp(x, xf + 3, CH.x1 - 4);
          const port = Math.abs(x - CH.xv) < CH.hw;
          if (!port) y = clamp(y, CH.y0 + 2, CH.y1 - 2);
        }
      }
      if (out) continue;
      const fa = Math.min(1, age / .15, (ts + per - t) / .2); if (fa <= 0) continue;
      const sz = .8 + 1.4 * R(), col = cols[Math.floor(R() * 4)], bl = .012;
      c.globalAlpha = fa; c.strokeStyle = col; c.lineWidth = sz; c.lineCap = 'round';
      c.beginPath(); c.moveTo(x - u * bl, y - w * bl); c.lineTo(x + .01, y); c.stroke();
    }
    c.globalAlpha = 1;
  };
  // suspended solids and bubbles in the cylinder
  run(11, 150, 1.3, (R, ts) => { const xf = xfAt(ts); return [lerp(xf + 4, CH.x1 - 6, R()), lerp(CH.y0 + 4, CH.y1 - 4, R()), true]; });
  // mud drawn in through the suction valve
  run(12, 90, .9, (R, ts) => [CH.xv + (R() - .5) * 2 * CH.hw * .8, 586 + R() * 20, vpAt(ts) < -60]);
}
function fallSheet(c, poly, t, v, a, tint) {   // a sheet of moving liquid (texture streaming along -y by v px/s)
  if (a <= .01) return;
  const l = layerBegin(c); l.beginPath(); polyPath(l, poly); l.clip();
  const xs = poly.map(q => q[0]), ys = poly.map(q => q[1]), x0 = Math.min(...xs), y0 = Math.min(...ys);
  l.fillStyle = tint; l.fillRect(x0 - 2, y0 - 2, Math.max(...xs) - x0 + 4, Math.max(...ys) - y0 + 4);
  const p = PATI.fall; p.setTransform(new DOMMatrix([.25, 0, 0, .5, x0, -v * t])); l.globalCompositeOperation = 'overlay'; l.fillStyle = p; l.fillRect(x0 - 2, y0 - 2, Math.max(...xs) - x0 + 4, Math.max(...ys) - y0 + 4);
  layerEnd(c, a);
}
function cylShader(t, k) {
  const xf = CH.xf0 + k.dx, dx = k.dx, cum = cumThroughput(t), y0 = CH.y0, hg = CH.y1 - CH.y0, xv = CH.xv;
  return (x, y) => {
    if (x < xf - 1) { OA = 0; return; }
    const ky = (y - y0) / hg;
    ns(x * .9 - dx * .9 + t * 7, y * 1.1 - t * 5); const wx = SH - .5;
    ns(x * .8 - dx * .8 - t * 6 + 120, y * 1.0 + t * 4 + 60); const wy = SH - .5;
    const wc = Math.exp(-(((x - xv) / 34) ** 2));
    // flow-aligned streaks (stretched along the motion: horizontal in the barrel, vertical at the valves) + eddies
    ns((x - dx) * .7 + wx * 34, y * 3.0 + wy * 26); const sA = SH;
    ns(x * 3.0 + wx * 26 + 50, (y + cum * 1.25) * .7 + wy * 34); const sB = SH;
    ns((x - dx) * 1.6 + wx * 50 + 9, y * 1.8 + wy * 50 + 31); const e = SH;
    const st = sA + (sB - sA) * wc;
    const cyl = .3 + .7 * Math.pow(Math.sin(Math.PI * (ky * .9 + .05)), .7), hl = Math.exp(-(((ky - .33) / .09) ** 2)) * .13;
    const v = cyl * (.66 + 1.05 * (st - .5) + .7 * (e - .5)) + hl * 1.4;
    OR = 158 * v + 12; OG = 103 * v + 8; OB = 50 * v + 3;
    const m = .48 + .52 * clamp((x - xf) / 22); OR *= m; OG *= m; OB *= m;
    OA = clamp(x - xf + 1);
  };
}
// mud squeezing through an open valve: thin streams rising round the edges of the lifted disc
function valveJets(c, t, xL, xR, y0, y1, a, seed) {
  if (a <= .02) return;
  for (const [xa, sd] of [[xL, -1], [xR, 1]]) for (let i = 0; i < 9; i++) {
    const R = rng(seed + i * 7 + (sd > 0 ? 100 : 0)), per = .12 + .08 * R(), q = ((t + R() * per) / per) % 1;
    const x = xa + sd * (2 + 5 * R()) * q, y = lerp(y0, y1, q);
    c.globalAlpha = a * (1 - q) * .9; c.strokeStyle = ['#8a5c28', '#b07c3c', '#d4a464'][i % 3]; c.lineWidth = 1.4 + 1.6 * R(); c.lineCap = 'round';
    c.beginPath(); c.moveTo(x, y - (y1 - y0) * .12); c.lineTo(x, y); c.stroke();
  }
  c.globalAlpha = 1;
}
function fluidEnd(c, t, k) {
  const xf = CH.xf0 + k.dx, vp = vpAt(t), L = CH.lift;
  const ld = L * smooth((vp - 15) / 110), ls = L * smooth((-vp - 15) / 110);
  // the mud in the cylinder, rendered per pixel: between the piston and the valves the whole column moves with
  // the piston (plug flow); at the valves it turns and rises (in from the suction valve, out through the discharge
  // valve); everywhere it churns a little
  const b = region('cyl', [CH.xf0 - 112, CH.y0, CH.x1, CH.y1], 2, [[[CH.xf0 - 112, CH.y0], [CH.x1 - 12, CH.y0], [CH.x1, CH.y0 + 14], [CH.x1, CH.y1 - 14], [CH.x1 - 12, CH.y1], [CH.xf0 - 112, CH.y1]]]);
  runShader(b, cylShader(t, k)); drawRegion(c, b);
  pumpParticles(c, t);
  // valves: only the discs move; the springs compress / stretch
  c.drawImage(A.vds, PG.vds.x, PG.vds.y, PG.vds.w, PG.vds.h - ld);
  c.drawImage(A.vd, PG.vd.x, PG.vd.y - ld, PG.vd.w, PG.vd.h);
  c.drawImage(A.vss, PG.vss.x, PG.vss.y - ls, PG.vss.w, PG.vss.h + ls);
  c.drawImage(A.vs, PG.vs.x, PG.vs.y - ls, PG.vs.w, PG.vs.h);
  valveJets(c, t, 1230, 1300, 380 - ld, 330, ld / L, 11);
  valveJets(c, t, 1220, 1303, 560 - ls, 528, ls / L, 23);
  // flow in the manifolds: suction arrows move only on the suction stroke, discharge arrows only on discharge
  const th = KIN.th0 + TAU / PUMP.P * t, ph0 = th - KIN.th0 + Math.PI / 2;
  arrowsAlong(c, SUC, halfInt(ph0, false) * 90, 70, '#ffc933', 12, .9);
  arrowsAlong(c, DIS, halfInt(ph0, true) * 110, 70, '#ffc933', 12, .9);
}
const CUM = { t: -1, v: 0 };
function cumThroughput(t) {   // integral of |piston speed|: the mud that has passed through the valves
  if (t < CUM.t) { CUM.t = 0; CUM.v = 0; }
  for (let tt = Math.max(CUM.t, 0); tt < t; tt += 1 / 240) CUM.v += Math.abs(vpAt(tt)) / 240;
  CUM.t = t; return CUM.v;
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
  const l = layerBegin(c), xs = poly.map(q => q[0]), ys = poly.map(q => q[1]), fe = o.feather ?? 0;
  const bx = Math.min(...xs) - 4 - fe * 3, by = Math.min(...ys) - 4 - fe * 3, bw = Math.max(...xs) - bx + 8 + fe * 6, bh = Math.max(...ys) - by + 8 + fe * 6;
  if (!fe) { l.beginPath(); polyPath(l, poly); l.clip(); }
  const p = PATI[key], ca = Math.cos(ang), sa = Math.sin(ang);
  p.setTransform(new DOMMatrix([ca * scale, sa * scale, (-sa + (o.shear ?? 0)) * scale, ca * scale, (o.ox ?? 0) + ca * off, (o.oy ?? 0) + sa * off + (o.hop ?? 0)]));
  l.fillStyle = p; l.fillRect(bx, by, bw, bh);
  if (o.tint) { l.globalCompositeOperation = o.tintOp ?? 'source-atop'; l.fillStyle = o.tint; l.fillRect(bx, by, bw, bh); l.globalCompositeOperation = 'source-over'; }
  if (o.shade) { l.globalCompositeOperation = 'source-atop'; l.fillStyle = o.shade(l); l.fillRect(bx, by, bw, bh); l.globalCompositeOperation = 'source-over'; }
  if (fe) { l.globalCompositeOperation = 'destination-in'; const z = l.getTransform().a; l.filter = `blur(${fe * z}px)`; l.fillStyle = '#fff'; l.beginPath(); polyPath(l, poly); l.fill(); l.filter = 'none'; }
  if (mask) { l.globalCompositeOperation = 'destination-in'; l.fillStyle = mask(l); l.fillRect(bx, by, bw, bh); }
  layerEnd(c, o.a ?? 1);
}
const gradX = (stops, x0, x1) => l => { const g = l.createLinearGradient(x0, 0, x1, 0); for (const [k, a] of stops) g.addColorStop(k, `rgba(0,0,0,${a})`); return g; };
const gradY = (stops, y0, y1) => l => { const g = l.createLinearGradient(0, y0, 0, y1); for (const [k, a] of stops) g.addColorStop(k, `rgba(0,0,0,${a})`); return g; };
const deckY = x => 432 + (x - 480) * .128;
// a liquid surface seen at an angle: base colour, soft body variation, two layers of moving reflections
function liquidSurf(c, poly, t, o) {
  const l = layerBegin(c); l.beginPath(); polyPath(l, poly); l.clip();
  const xs = poly.map(q => q[0]), ys = poly.map(q => q[1]), x0 = Math.min(...xs) - 4, y0 = Math.min(...ys) - 4, w = Math.max(...xs) - x0 + 8, h = Math.max(...ys) - y0 + 8;
  const g = l.createLinearGradient(0, o.gy[0], 0, o.gy[1]); o.base.forEach(([q, cc]) => g.addColorStop(q, cc)); l.fillStyle = g; l.fillRect(x0, y0, w, h);
  const mat = (s, sq, ang, e, f) => { const ca = Math.cos(ang), sa = Math.sin(ang); return new DOMMatrix([ca * s, sq * sa * s, -sa * s, sq * ca * s, e, f]); };
  if (o.turb) { const q = o.turb, ca = Math.cos(q.ang), sa = Math.sin(q.ang); PATI.turb.setTransform(mat(q.s, q.sq, q.ang, x0 + ca * q.v * t, y0 + q.sq * sa * q.v * t)); l.globalCompositeOperation = 'soft-light'; l.globalAlpha = q.a; l.fillStyle = PATI.turb; l.fillRect(x0, y0, w, h); }
  for (const q of o.caus || []) { const ca = Math.cos(q.ang), sa = Math.sin(q.ang); PATI.caustic.setTransform(mat(q.s, q.sq, q.ang, x0 + (q.ox || 0) + ca * q.v * t, y0 + (q.oy || 0) + q.sq * sa * q.v * t)); l.globalCompositeOperation = 'screen'; l.globalAlpha = q.a; l.fillStyle = PATI.caustic; l.fillRect(x0, y0, w, h); }
  l.globalCompositeOperation = 'source-over'; l.globalAlpha = 1;
  if (o.extra) o.extra(l);
  if (o.mask) { l.globalCompositeOperation = 'destination-in'; l.fillStyle = o.mask(l); l.fillRect(x0, y0, w, h); }
  layerEnd(c, o.a ?? 1);
}
function ripples(l, pts, t, sq, col = '255,246,226') {   // pts: [x, y, period, phase, rmax]
  for (const [x, y, per, ph, rm] of pts) for (let k = 0; k < 2; k++) {
    const q = ((t + ph + k * per / 2) / per) % 1, r = 1.5 + rm * q;
    l.globalAlpha = .55 * (1 - q) ** 1.5; l.strokeStyle = `rgb(${col})`; l.lineWidth = 1.1;
    l.beginPath(); l.ellipse(x, y, r, r * sq, 0, 0, TAU); l.stroke();
  }
  l.globalAlpha = 1;
}
// falling liquid: one or more columns, wobbling, streaked, lit like cylinders
function fallingCols(c, cols, t, v, tint) {
  const l = layerBegin(c); l.beginPath();
  const edges = [];
  for (const [x0, y0, x1, y1, w0, w1, ph] of cols) {
    const n = Math.max(4, Math.ceil((y1 - y0) / 5)), L = [], Rr = [];
    for (let i = 0; i <= n; i++) {
      const k = i / n, x = lerp(x0, x1, k), y = lerp(y0, y1, k), wd = lerp(w0, w1, k) / 2, wob = (.6 + 1.6 * k) * Math.sin(y * .22 - t * 19 + ph) + .5 * Math.sin(y * .51 + t * 13 + ph * 2);
      L.push([x - wd + wob, y]); Rr.push([x + wd + wob * .7, y]);
    }
    const poly = L.concat(Rr.reverse()); polyPath(l, poly); edges.push([x0, y0, x1, y1, w0, w1]);
  }
  l.clip();
  l.fillStyle = tint; l.fillRect(0, 0, 2000, 2000);
  PATI.fall.setTransform(new DOMMatrix([.22, 0, 0, .7, 0, v * t])); l.globalCompositeOperation = 'overlay'; l.fillStyle = PATI.fall; l.fillRect(0, 0, 2000, 2000);
  l.globalCompositeOperation = 'source-over';
  for (const [x0, y0, x1, y1, w0] of edges) {     // cylindrical shading across each column
    const cx = (x0 + x1) / 2, g = l.createLinearGradient(cx - w0 / 2 - 2, 0, cx + w0 / 2 + 2, 0);
    g.addColorStop(0, 'rgba(20,10,2,.6)'); g.addColorStop(.3, 'rgba(255,236,200,.08)'); g.addColorStop(.42, 'rgba(255,240,210,.16)'); g.addColorStop(.6, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(20,10,2,.65)');
    l.fillStyle = g; l.fillRect(Math.min(x0, x1) - w0, y0 - 2, Math.abs(x1 - x0) + 2 * w0, y1 - y0 + 4);
  }
  layerEnd(c, 1);
}
function splash(c, x, y, t, n, spread, seed, col = 'rgba(214,170,100,.9)') {
  for (let i = 0; i < n; i++) {
    const R = rng(seed * 131 + i), per = .35 + .3 * R(), q = ((t + R() * per) / per) % 1, a = -Math.PI / 2 + (R() - .5) * 2.4, sp = spread * (.5 + R());
    const px = x + Math.cos(a) * sp * q, py = y + Math.sin(a) * sp * q * .8 + 60 * q * q;
    c.globalAlpha = (1 - q) * .9; c.fillStyle = col; c.beginPath(); c.arc(px, py, .8 + 1.4 * R() * (1 - q), 0, TAU); c.fill();
  }
  c.globalAlpha = 1;
}
const MUD = ['#7a5428', '#a87a3c', '#c8984e', '#8a6230'];
const POOL = [[0, '#6b4a20'], [.45, '#a77a3a'], [1, '#c29550']];
function shakerScene(c, t) {
  const fr = 7.3, vb = Math.sin(TAU * fr * t) * 2.2, vx = vb * .7, vy = -vb * .7, hop = Math.abs(Math.sin(TAU * fr * t)) * 1.6;
  const R = SG.reg;
  c.drawImage(CROP.basket, 396 + vx, 172 + vy, 980, 486);
  c.save(); c.translate(vx, vy);
  // feed box: the flowline pours in; the pool churns and spreads toward the weir
  liquidSurf(c, R.tray, t, { gy: [284, 314], base: POOL, turb: { s: .35, sq: .3, ang: 0, v: 40, a: .8 },
    caus: [{ s: .3, sq: .25, ang: 0, v: 70, a: .3 }, { s: .2, sq: .25, ang: .5, v: -45, a: .2 }],
    extra: l => ripples(l, [[516, 300, .7, 0, 46], [500, 303, .9, .3, 34], [540, 298, .8, .6, 38]], t, .22) });
  // the cuttings bed on the screen (walks off the end) and the pool at the feed end draining through it
  texFill(c, 'cut', R.deck, DEG, t * 58, .34, gradX([[0, 0], [.18, 0], [.34, .9], [1, 1]], 466, 1356), { hop: -hop, shear: -.1 });
  liquidSurf(c, R.deck, t, { gy: [400, 520], base: POOL, turb: { s: .4, sq: .35, ang: DEG, v: 110, a: .8 },
    caus: [{ s: .36, sq: .35, ang: DEG, v: 120, a: .3 }, { s: .24, sq: .35, ang: DEG + .4, v: 80, a: .2, ox: 37 }],
    extra: l => { // vibration ripples: fine standing waves across the pool, flickering with the throw
      l.globalCompositeOperation = 'screen'; l.strokeStyle = `rgba(255,236,200,${.12 + .1 * Math.sin(TAU * fr * t)})`; l.lineWidth = 1;
      for (let x = 470; x < 900; x += 9) { l.beginPath(); l.moveTo(x, deckY(x) - 30); l.lineTo(x - 6, deckY(x) + 70); l.stroke(); }
      l.globalCompositeOperation = 'source-over'; },
    mask: gradX([[0, 1], [.25, 1], [.42, .6], [.56, .15], [.66, 0]], 466, 1356) });
  // the overflow off the feed-box lip: a row of falling streams onto the pool
  const cols = []; for (let i = 0; i < 15; i++) { const Rr = rng(500 + i), x = 480 + i * 14.4 + (Rr() - .5) * 3; cols.push([x, 368, x + 7, 442 + (x - 480) * .06, 15, 5 + Rr() * 4, Rr() * 6]); }
  fallingCols(c, cols, t, 420, '#80592a');
  for (let i = 0; i < 15; i += 2) splash(c, 487 + i * 14.4, 442 + i * .9, t, 5, 8, 40 + i);
  // motors turning against each other
  for (const [mx, my, dir] of [[805, 330, 1], [962, 318, -1]]) { c.save(); c.beginPath(); c.arc(mx, my, 46, 0, TAU); c.clip(); const a = t * 9 * dir; for (let k = 0; k < 3; k++) { c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 6; c.beginPath(); c.arc(mx, my, 32, a + k * TAU / 3, a + k * TAU / 3 + .8); c.stroke(); } c.restore(); }
  c.restore();
  // the flowline pour (fixed pipe, not vibrating) into the feed box
  fallingCols(c, [[515, 246, 517, 300, 70, 62, 0]], t, 520, '#6a4620');
  splash(c, 516, 298, t, 26, 20, 7);
  // liquid draining through the screen: thin streams near the feed end, drops further on
  const top = x => 488 + (x - 465) * .22, bot = x => 594 + (x - 470) * .135;
  const hits = [];
  for (let k = 0; k < 120; k++) {
    const Rr = rng(k + 70), x = 474 + 520 * Math.pow(Rr(), 1.6), y0 = top(x) + 2, y1 = bot(x), stream = x < 690 && Rr() < .6;
    c.strokeStyle = MUD[k % 4]; c.lineCap = 'round';
    if (stream) { c.globalAlpha = .85; c.lineWidth = .9 + Rr(); c.setLineDash([8 + 10 * Rr(), 4 + 6 * Rr()]); c.lineDashOffset = -t * (300 + 120 * Rr()); c.beginPath(); c.moveTo(x, y0); c.lineTo(x + 1, y1); c.stroke(); c.setLineDash([]); hits.push([x, y1, .5 + Rr() * .4, Rr(), 10 + 8 * Rr()]); }
    else { const per = .45 + .5 * Rr(), q = ((t + Rr() * per) / per) % 1, y = lerp(y0, y1, q * q); c.globalAlpha = .9; c.lineWidth = 1.2 + 1.2 * Rr(); c.beginPath(); c.moveTo(x, y - 3 - 9 * q); c.lineTo(x, y + 2); c.stroke(); if (Rr() < .5) hits.push([x, y1, per, 1 - (Rr() * per % per) / per, 9 + 6 * Rr()]); }
  }
  c.globalAlpha = 1;
  // the pan: a pool of cleaned mud running to the outlet, rippled by the falling liquid
  liquidSurf(c, R.pan, t, { gy: [570, 720], base: [[0, '#8a5e22'], [.5, '#c08a34'], [1, '#a5752a']], turb: { s: .45, sq: .3, ang: .15, v: 45, a: .7 },
    caus: [{ s: .4, sq: .28, ang: .15, v: 55, a: .3 }, { s: .27, sq: .28, ang: -.35, v: 35, a: .2, ox: 90 }],
    extra: l => ripples(l, hits, t, .25) });
  cascade(c, t);
  place(c, 'shaker_labels', SG.labels);
}
// cuttings leaving the end of the screen: thrown forward, falling under gravity onto the pile, rolling down it
const LIP = [[1150, 632], [1352, 554]];
const pileY = x => 702 - 10 * Math.exp(-(((x - 1330) / 70) ** 2));
// sprite atlas of rock chips cut from the photographed cuttings: irregular outline, lit from the upper left
let CHIPA = null;
function makeChips() {
  const n = 48, sz = 32, cv = document.createElement('canvas'); cv.width = sz * 8; cv.height = sz * 6; const g = cv.getContext('2d'), R = rng(77);
  for (let i = 0; i < n; i++) {
    const ox = (i % 8) * sz + sz / 2, oy = Math.floor(i / 8) * sz + sz / 2, k = 6 + Math.floor(R() * 4), rr = [];
    for (let j = 0; j < k; j++) rr.push(sz * (.26 + .2 * R()));
    g.save(); g.beginPath(); for (let j = 0; j < k; j++) { const an = j / k * TAU + R() * .3; g.lineTo(ox + Math.cos(an) * rr[j], oy + Math.sin(an) * rr[j] * .85); } g.closePath();
    g.save(); g.clip();
    const src = i % 2 ? A.cut_tex : A.ss_cut_tex, sx = R() * (src.width - 80), sy = R() * (src.height - 80);
    g.drawImage(src, sx, sy, 64, 64, ox - sz / 2, oy - sz / 2, sz, sz);
    const lg = g.createLinearGradient(ox - sz / 2, oy - sz / 2, ox + sz / 2, oy + sz / 2); lg.addColorStop(0, 'rgba(255,240,215,.35)'); lg.addColorStop(.5, 'rgba(0,0,0,0)'); lg.addColorStop(1, 'rgba(10,6,2,.55)');
    g.fillStyle = lg; g.fillRect(ox - sz / 2, oy - sz / 2, sz, sz); g.restore();
    g.strokeStyle = 'rgba(25,18,12,.7)'; g.lineWidth = 1.4; g.stroke(); g.restore();
  }
  CHIPA = { cv, sz, n };
}
function chip2(c, x, y, size, rot, id, a = 1) {
  const s = CHIPA.sz, i = id % CHIPA.n;
  c.save(); c.globalAlpha = a; c.translate(x, y); c.rotate(rot); c.drawImage(CHIPA.cv, (i % 8) * s, Math.floor(i / 8) * s, s, s, -size, -size, 2 * size, 2 * size); c.restore();
}
function cascade(c, t) {
  // the pile in the bin is alive where the stream lands: its surface creeps away down both slopes
  const PILE_R = [[1330, 696], [1380, 690], [1430, 698], [1480, 714], [1530, 736], [1578, 760], [1540, 766], [1470, 748], [1400, 730], [1340, 718]];
  const PILE_L = [[1236, 712], [1280, 700], [1330, 696], [1340, 718], [1290, 726], [1240, 724]];
  const fade = (x0, x1) => l => { const g = l.createRadialGradient(1330, 700, 10, 1330, 700, Math.abs(x1 - x0)); g.addColorStop(0, 'rgba(0,0,0,.95)'); g.addColorStop(.7, 'rgba(0,0,0,.6)'); g.addColorStop(1, 'rgba(0,0,0,0)'); return g; };
  texFill(c, 'pile', PILE_R, .42, t * 26, .5, fade(1330, 1580), { feather: 2 });
  texFill(c, 'pile', PILE_L, Math.PI - .5, t * 22, .5, fade(1330, 1236), { feather: 2 });
  // fines: a dense rain of small grains leaving the lip with the chunks
  for (let i = 0; i < 700; i++) {
    const R = rng(5000 + i), per = .5 + .3 * R(), q = ((t + R() * per) / per) % 1, tt = q * per;
    const u = R(), sx = lerp(LIP[0][0], LIP[1][0], u), sy = lerp(LIP[0][1], LIP[1][1], u) + 3;
    const vx = Math.cos(DEG) * (40 + 50 * R()), vy = Math.sin(DEG) * 40 - 10 * R(), x = sx + vx * tt, y = sy + vy * tt + 850 * tt * tt;
    if (y > pileY(x) + 4) continue;
    c.globalAlpha = .85; c.fillStyle = ['#6a5848', '#4c3e31', '#8f7a63', '#3a2f26'][i & 3];
    c.fillRect(x, y, 1.3 + R() * 1.4, 1.3 + R() * 1.4 + Math.min(5, (vy + 1700 * tt) * .006));
  }
  c.globalAlpha = 1;
  const G = 1700, dir = [Math.cos(DEG), Math.sin(DEG)], N = 640;
  for (let i = 0; i < N; i++) {
    const R = rng(900 + i), per = .7 + .35 * R(), ph = R() * per, cyc = Math.floor((t + ph) / per), ts = cyc * per - ph, age = t - ts;
    const R2 = rng(13 * i + cyc * 7919 + 5), u = R2(), sx = lerp(LIP[0][0], LIP[1][0], u), sy = lerp(LIP[0][1], LIP[1][1], u) + 4;
    const sp = 45 + 55 * R2(), vx = dir[0] * sp + (R2() - .5) * 20, vy = dir[1] * sp - 15 * R2();
    // time to land on the pile
    let tl = 0; for (let q = 0; q < 1.2; q += .01) { if (sy + vy * q + .5 * G * q * q >= pileY(sx + vx * q)) { tl = q; break; } }
    let x, y, a;
    if (age < tl) { x = sx + vx * age; y = sy + vy * age + .5 * G * age * age; a = 1; }
    else {                                                     // landed: roll and slide down the pile, slowing
      const xl = sx + vx * tl, rs = age - tl, side = xl > 1330 ? 1 : -1, d = 46 * (1 - Math.exp(-3.2 * rs)) * (.4 + .8 * R2());
      x = xl + side * d * .95; y = pileY(xl) + d * .32 + Math.abs(Math.sin(rs * 18)) * 2 * Math.exp(-4 * rs); a = clamp(1 - (rs - .25) / .35);
    }
    if (a <= 0) continue;
    const sz = 2.4 + 5.5 * Math.pow(R(), 1.5), rot = R() * 6 + age * (4 + 6 * R());
    const vyNow = age < tl ? vy + G * age : 0, st = Math.min(14, vyNow * .012);
    if (st > 2) { c.globalAlpha = a * .35; c.strokeStyle = '#4a3c30'; c.lineWidth = sz * .8; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, y - st); c.lineTo(x, y); c.stroke(); }
    chip2(c, x, y, sz * 1.25, rot, i, a);
  }
  c.globalAlpha = 1;
}

// ---------- 6. solids control & tanks ----------
// Mud agitators: a motor turns a vertical shaft with an impeller near the tank bottom; the tank contents rotate
// with it (a vortex: the middle turns like a solid body, the outside slower), so the surface swirls round the
// shaft and the swirl lines wind into spirals. Rendered per pixel with a rotating flow map.
let TSRC = null;
// the painted surface itself turns about the shaft: each pixel shows the painting from where that bit of liquid
// was a moment ago (two time-shifted copies cross-faded so the distortion never builds up)
function tankShader(i, t, b) {
  const T = SOL.tanks[i], cx = T.c[0], cy = T.c[1], sq = T.sq, Om = T.om, rc2 = T.rc * T.rc, per = 1.6;
  const ph = t / per, f1 = ph - Math.floor(ph), f2 = ph + .5 - Math.floor(ph + .5), w1 = 1 - Math.abs(2 * f1 - 1), w2 = 1 - w1, ta = f1 * per, tb = f2 * per;
  const S = TSRC, sd = S.d, sw = S.w, sh = S.h, M = b.mask, mw = b.w, mh = b.h, bx0 = b.box[0], by0 = b.box[1], bs = b.scale;
  const [hx, hy, hrx, hry] = T.hub, [s0, s1, s2, s3] = T.shaft;
  const ok = (x, y) => {
    const mx = ((x - bx0) * bs) | 0, my = ((y - by0) * bs) | 0;
    if (mx < 0 || my < 0 || mx >= mw || my >= mh || M[my * mw + mx] < 200) return false;
    const ex = (x - hx) / (hrx + 3), ey = (y - hy) / (hry + 2); if (ex * ex + ey * ey < 1) return false;
    return !(x > s0 - 2 && x < s1 + 2 && y < s3 + 2);
  };
  let SR = 0, SG2 = 0, SB = 0;
  const samp = (x, y) => {
    let fx = (x - S.x0) * 2 - .5, fy = (y - S.y0) * 2 - .5; fx = clamp(fx, 0, sw - 1.001); fy = clamp(fy, 0, sh - 1.001);
    const ix = fx | 0, iy = fy | 0, ax = fx - ix, ay = fy - iy, i0 = (iy * sw + ix) * 4, i1 = i0 + sw * 4;
    const a00 = (1 - ax) * (1 - ay), a10 = ax * (1 - ay), a01 = (1 - ax) * ay, a11 = ax * ay;
    SR = sd[i0] * a00 + sd[i0 + 4] * a10 + sd[i1] * a01 + sd[i1 + 4] * a11;
    SG2 = sd[i0 + 1] * a00 + sd[i0 + 5] * a10 + sd[i1 + 1] * a01 + sd[i1 + 5] * a11;
    SB = sd[i0 + 2] * a00 + sd[i0 + 6] * a10 + sd[i1 + 2] * a01 + sd[i1 + 6] * a11;
  };
  return (x, y) => {
    const X = x - cx, Y = (cy - y) / sq, r2 = X * X + Y * Y, om = Om * rc2 / (r2 + rc2);
    let a = -om * ta, ca = Math.cos(a), sa = Math.sin(a), xs = cx + X * ca - Y * sa, ys = cy - (X * sa + Y * ca) * sq;
    if (!ok(xs, ys)) { xs = x; ys = y; }
    samp(xs, ys); let r = SR * w1, g = SG2 * w1, bb = SB * w1;
    a = -om * tb; ca = Math.cos(a); sa = Math.sin(a); xs = cx + X * ca - Y * sa; ys = cy - (X * sa + Y * ca) * sq;
    if (!ok(xs, ys)) { xs = x; ys = y; }
    samp(xs, ys); r += SR * w2; g += SG2 * w2; bb += SB * w2;
    OR = r; OG = g; OB = bb; OA = 1;
  };
}
function tanks(c, t) {
  for (let i = 0; i < 3; i++) {
    const T = SOL.tanks[i], xs = T.poly.map(p => p[0]), ys = T.poly.map(p => p[1]);
    const b = region('tank' + i, [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], 2, [T.poly]);
    runShader(b, tankShader(i, t, b)); drawRegion(c, b);
    // the liquid behind the cut-away front wall moves with the rotation (the near side runs to the right)
    const l = layerBegin(c); l.beginPath(); polyPath(l, T.front); l.clip();
    PATI.turb.setTransform(new DOMMatrix([.9, 0, 0, .35, t * 26 * T.om, 0])); l.fillStyle = PATI.turb; l.fillRect(T.front[0][0], T.front[0][1] - 4, 360, 140);
    layerEnd(c, .22, 'soft-light');
    // shaft and hub over the liquid, turning
    const [s0, s1, s2, s3] = T.shaft, [hx, hy, hrx, hry] = T.hub;
    c.save(); c.beginPath(); c.ellipse(hx, hy, hrx, hry, 0, 0, TAU); c.rect(s0, s2, s1 - s0, s3 - s2); c.clip(); c.drawImage(A.solids, 0, 0, 1672, 941); c.restore();
    spin(c, s0, s2, s1, s3, t * T.om / 1.2, 1, .5, 3);
    for (let k = 0; k < 4; k++) { const an = t * T.om * 1.6 + k * TAU / 4, sx = hx + Math.cos(an) * hrx * .7, sy = hy + Math.sin(an) * hry * .7; if (Math.sin(an) > -.3) glow(c, sx, sy, 3.5, 'rgba(255,240,210,.9)', .7); }
    // the stirred surface laps against the shaft
    c.strokeStyle = 'rgba(255,236,190,.45)'; c.lineWidth = 1.2;
    for (let k = 0; k < 3; k++) { const q = ((t * .8 + k / 3) % 1); c.globalAlpha = .6 * (1 - q); c.beginPath(); c.ellipse(hx, hy + 2, hrx + 4 + 30 * q, (hrx + 4 + 30 * q) * T.sq, 0, 0, Math.PI); c.stroke(); }
    c.globalAlpha = 1;
  }
}
// hydrocyclone underflow: a spray from the apex of each cone, falling into the trough
function sprays(c, t) {
  for (let ci = 0; ci < SOL.cones.length; ci++) {
    const [x0, y0] = SOL.cones[ci], big = ci < 3, yt = y0 + (big ? 22 : 20);
    for (let i = 0; i < 70; i++) {
      const R = rng(ci * 997 + i), per = .22 + .12 * R(), q = ((t + R() * per) / per) % 1, life = per;
      const side = R() < .5 ? -1 : 1, ang = side * (.25 + .3 * R()), sp = 70 + 50 * R(), tt = q * life;
      const x = x0 + Math.sin(ang) * sp * tt, y = y0 + Math.cos(ang) * sp * tt + 420 * tt * tt; if (y > yt + 2) continue;
      c.globalAlpha = .85 * (1 - q * .5); c.strokeStyle = ['#7a5428', '#a87a3c', '#5e3f1c'][i % 3]; c.lineWidth = 1 + R(); c.lineCap = 'round';
      c.beginPath(); c.moveTo(x - Math.sin(ang) * 3, y - 4 - 6 * q); c.lineTo(x, y); c.stroke();
    }
    c.globalAlpha = 1;
    for (let k = 0; k < 2; k++) { const q = ((t * 3 + k * .5 + ci * .17) % 1); c.globalAlpha = .5 * (1 - q); c.strokeStyle = '#d8b07a'; c.lineWidth = 1; c.beginPath(); c.ellipse(x0, yt + 1, 4 + 12 * q, 1.2 + 2.5 * q, 0, 0, TAU); c.stroke(); }
    c.globalAlpha = 1;
  }
}
// the painted flow arrows: a light sweep runs along each one, tail to head
function arrowSweep(c, t) {
  SOL.arrows.forEach((g, i) => {
    const l = layerBegin(c); l.drawImage(A['sarr' + i], g.x, g.y, g.w, g.h);
    const q = ((t * .9 + i * .23) % 1.4) - .2, x = g.x + g.w * q;
    const gr = l.createLinearGradient(x - 26, 0, x + 26, 0); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(.5, 'rgba(255,255,235,.85)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    l.globalCompositeOperation = 'source-atop'; l.fillStyle = gr; l.fillRect(x - 26, g.y, 52, g.h);
    l.globalCompositeOperation = 'destination-in'; l.fillStyle = gr; l.fillRect(x - 26, g.y, 52, g.h);
    layerEnd(c, 1, 'lighter');
  });
}
// the small shaker: cuttings beds walk to the front edges, drop onto the chute and slide down into the bin
function smallShaker(c, t) {
  const hop = Math.abs(Math.sin(TAU * 7.3 * t)) * .9, dn = Math.PI / 2 + .17;
  const dark = (y0, y1, a0, a1) => l => { const g = l.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, `rgba(12,8,4,${a0})`); g.addColorStop(1, `rgba(12,8,4,${a1})`); return g; };
  texFill(c, 'sscut', SOL.deckA, dn, t * 16, .2, null, { hop: -hop, feather: 1.2, shade: dark(396, 426, .5, .12) });
  texFill(c, 'sscut', SOL.deckB, dn, t * 20, .24, null, { hop: -hop, feather: 1.2, shade: dark(429, 459, .38, .05) });
  texFill(c, 'sscut', SOL.chute, Math.PI / 2 + .12, t * 32, .36, null, { feather: 2.5, shade: l => { const g = l.createLinearGradient(140, 0, 300, 0); g.addColorStop(0, 'rgba(10,6,2,.42)'); g.addColorStop(.6, 'rgba(10,6,2,.12)'); g.addColorStop(1, 'rgba(10,6,2,.3)'); return g; } });
  const chunk = (x, y, sz, rot, col, id) => chip2(c, x, y, sz * 1.3, rot, id);
  const cols = ['#6e5a46', '#857057', '#5b4a3a', '#9a8467', '#b39a78'];
  const drop = (n, seed, x0, x1, y0, y1, vx, life) => {
    for (let i = 0; i < n; i++) {
      const R = rng(seed + i), per = life * (.8 + .4 * R()), q = ((t + R() * per) / per) % 1, tt = q * per;
      const sx = lerp(x0, x1, R()), x = sx + vx * tt, y = y0 + 30 * tt + .5 * 1500 * tt * tt; if (y > y1 + (R() - .5) * 6) continue;
      chunk(x, y, 1.3 + 2.4 * R(), R() * 6 + tt * 9, cols[i % 5], seed + i);
    }
  };
  drop(60, 3100, 230, 392, 426, 432, -8, .22);
  drop(110, 3200, 202, 376, 459, 478, -14, .3);
  // over the bottom edge of the chute into the bin
  drop(50, 3300, 142, 282, 556, 600, -10, .32);
  place(c, 'sol_labels', SOL.labels);
}
function solidsScene(c, t) {
  tanks(c, t);
  smallShaker(c, t);
  sprays(c, t);
  arrowSweep(c, t);
  arrowsAlong(c, SOL.pipe, t * 70, 64, '#f2c21b', 11);
  spin(c, 1110, 370, 1340, 452, t, 2.4, .4, 4);
  place(c, 'sol_labels', SOL.labels);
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
  { key: 'solids_base', dur: 10.5, iw: 1672, ih: 941, cam: [[0, 300, 430, 1.55], [3.4, 300, 440, 1.5], [4.6, 820, 420, 1.3], [6.6, 930, 640, 1.3], [8.6, 930, 650, 1.3], [10.5, 836, 470, 1.02]], draw: solidsScene, amb: 'plant',
    caps: [[.4, 10.3, '6', 'Desander, desilter, centrifuge, then the tanks and back to the pumps']] },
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

const EXTRA = ['tank_base', 'sol_labels', 'ss_cut_tex', 'sarr0', 'sarr1', 'sarr2', 'sarr3', 'gear_face', 'gear_shade', 'pump_fg', 'rod_u', 'rod_l', 'xhead', 'plate', 'pump_labels', 'vd', 'vds', 'vs', 'vss', 'caustic', 'turb', 'fall', 'shaker_labels', 'cut_tex', 'mud_tex', 'pile_tex', 'sp_labels', 'st_labels', 'st_bha', 'bt_labels', 'bt_bha'];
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
  await Promise.all([...new Set(SCN.map(s => s.key).concat(['pump', 'solids']))].map(k => load(k, `assets/${k}2x.png`)).concat(Object.keys(ROT).map(k => load('rot_' + k, `assets/rot_${k}.png`)),
    EXTRA.map(k => load(k, `assets/${k}.png`)),
    [document.fonts.load(font(34, 600), 'Aa'), document.fonts.load(font(30, 700), 'Aa'), document.fonts.load(font(86, 700), 'Aa'), document.fonts.load(font(17, 500), 'Aa')]));
  scr = document.createElement('canvas'); scr.width = W; scr.height = H; scrx = scr.getContext('2d'); scrx.imageSmoothingQuality = 'high';
  lay = document.createElement('canvas'); lay.width = W; lay.height = H; layx = lay.getContext('2d'); layx.imageSmoothingQuality = 'high';
  lay2 = document.createElement('canvas'); lay2.width = W; lay2.height = H; lay2x = lay2.getContext('2d');
  for (const k of ['mud', 'clean', 'ret', 'hot', 'dark']) PAT[k] = ctx.createPattern(makePat(k), 'repeat');
  CROP.basket = cropOf(A.shaker_base, [396, 172, 1376, 658], 10, 'tbr');
  for (const k of ['cut', 'mud', 'pile']) PATI[k] = ctx.createPattern(A[k + '_tex'], 'repeat');
  for (const k of ['caustic', 'turb', 'fall']) PATI[k] = ctx.createPattern(A[k], 'repeat');
  PATI.sscut = ctx.createPattern(A.ss_cut_tex, 'repeat');
  initNoise(); makeChips();
  { const x0 = 440, y0 = 620, w = 980 * 2, h = 110 * 2, cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d'); g.drawImage(A.solids, x0 * 2, y0 * 2, w, h, 0, 0, w, h); TSRC = { d: g.getImageData(0, 0, w, h).data, w, h, x0, y0 }; }
  for (const k of ['ochre', 'annul', 'clean', 'dark']) PATI[k + 'S'] = ctx.createPattern(makePat(k, false), 'repeat');
  for (let i = 0; i < 4; i++) { const g = document.createElement('canvas'); g.width = 480; g.height = 270; const gx = g.getContext('2d'), im = gx.createImageData(480, 270), R = rng(90 + i); for (let p = 0; p < im.data.length; p += 4) { const v = R() * 255; im.data[p] = im.data[p + 1] = im.data[p + 2] = v; im.data[p + 3] = 255; } gx.putImageData(im, 0, 0); grain.push(g); }
  window.READY = true;
  return { total: TOTAL, period: PUMP.P, scenes: SCN.map(s => ({ id: s.key, start: s.start, dur: s.dur, amb: s.amb, cues: [] })), events: SCN.slice(1).map(s => ({ t: s.start - .25, type: 'whoosh' })) };
}
