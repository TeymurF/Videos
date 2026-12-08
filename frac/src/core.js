// Hydraulic fracturing film: shared engine. Every scene is one picture (1536 x 1024) drawn under a camera, with
// the moving parts cut out of it and animated, plus per-pixel shaders for water, slurry and smoke (the picture
// itself advected along a flow field).
const W = 1920, H = 1080, TAU = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lerp = (a, b, k) => a + (b - a) * k;
const ease = x => { x = clamp(x); return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const smooth = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const lin = (t, a, d) => clamp((t - a) / d);
const win = (t, a, b, f = .4) => Math.min(lin(t, a, f), 1 - lin(t, b - f, f));
function rng(seed) { let s = seed >>> 0; return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const font = (s, w = 600) => `${w} ${s}px "Golos Text", "DejaVu Sans", sans-serif`;
const A = {}, PAT = {};
let ctx, lay, layx, scr, scrx, grain = [], CAM = { cx: 768, cy: 512, s: 1 };

function plen(p) { const L = [0]; for (let i = 1; i < p.length; i++) L.push(L[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); return L; }
function pat(p, L, d) { d = clamp(d, 0, L[L.length - 1]); for (let i = 1; i < p.length; i++) if (d <= L[i]) { const k = (d - L[i - 1]) / (L[i] - L[i - 1] || 1); return [lerp(p[i - 1][0], p[i][0], k), lerp(p[i - 1][1], p[i][1], k), Math.atan2(p[i][1] - p[i - 1][1], p[i][0] - p[i - 1][0])]; } return [...p[p.length - 1], 0]; }
const PL = new Map(); const lenOf = p => { if (!PL.has(p)) PL.set(p, plen(p)); return PL.get(p); };
function polyPath(l, p) { l.moveTo(p[0][0], p[0][1]); for (const q of p.slice(1)) l.lineTo(q[0], q[1]); l.closePath(); }
function layerBegin(c) { layx.setTransform(1, 0, 0, 1, 0, 0); layx.globalCompositeOperation = 'source-over'; layx.globalAlpha = 1; layx.filter = 'none'; layx.clearRect(0, 0, W, H); layx.save(); layx.setTransform(c.getTransform()); return layx; }
function layerEnd(c, a = 1, op = 'source-over') { layx.restore(); c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = a; c.globalCompositeOperation = op; c.drawImage(lay, 0, 0); c.restore(); }
function glow(c, x, y, r, col, a = 1) { if (a <= .01) return; const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); c.save(); c.globalAlpha = a; c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); c.restore(); }
const place = (c, key, g, dx = 0, dy = 0) => c.drawImage(A[key], g.x + dx, g.y + dy, g.w, g.h);
// a picture is drawn in its own pixel coordinates (the 2x asset at half size)
const pic = (c, key) => c.drawImage(A[key], 0, 0, A[key].width / 2, A[key].height / 2);

// ---------- camera: keyframes [t, cx, cy, s] eased between ----------
function camAt(K, t) {
  if (t <= K[0][0]) return { cx: K[0][1], cy: K[0][2], s: K[0][3] };
  for (let i = 1; i < K.length; i++) if (t <= K[i][0]) { const a = K[i - 1], b = K[i], e = ease((t - a[0]) / (b[0] - a[0])); return { cx: lerp(a[1], b[1], e), cy: lerp(a[2], b[2], e), s: Math.exp(lerp(Math.log(a[3]), Math.log(b[3]), e)) }; }
  const L = K[K.length - 1]; return { cx: L[1], cy: L[2], s: L[3] };
}
function applyCam(c, cm, shake = 0, t = 0) {
  CAM = cm;
  c.setTransform(cm.s, 0, 0, cm.s, W / 2 - cm.cx * cm.s + shake * Math.sin(t * 91), H / 2 - cm.cy * cm.s + shake * Math.cos(t * 77));
}
const toScreen = (x, y) => [(x - CAM.cx) * CAM.s + W / 2, (y - CAM.cy) * CAM.s + H / 2];
function clear(c, col = '#020610') { c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.fillStyle = col; c.fillRect(0, 0, W, H); }
function sideFills(c, key, w, h) { c.drawImage(A[key + '_l'], -900, 0, 900, h); c.drawImage(A[key + '_r'], w, 0, 900, h); }

// ---------- software shaders: small regions rendered per pixel in picture space ----------
let NZ = null, NGX = null, NGY = null, SH = 0, SX = 0, SY = 0, OR = 0, OG = 0, OB = 0, OA = 1, VX = 0, VY = 0, GAIN = 1;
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
// a shader region: box [x0,y0,x1,y1] in picture px rendered at `scale` px per picture px; mask = polys minus holes, feathered
function region(key, box, scale, polys, holes = [], feather = 1.2) {
  if (SHB[key]) return SHB[key];
  const w = Math.ceil((box[2] - box[0]) * scale), h = Math.ceil((box[3] - box[1]) * scale);
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const cx = cv.getContext('2d');
  const mc = document.createElement('canvas'); mc.width = w; mc.height = h; const mg = mc.getContext('2d');
  mg.filter = `blur(${scale * feather}px)`; mg.setTransform(scale, 0, 0, scale, -box[0] * scale, -box[1] * scale); mg.fillStyle = '#fff';
  mg.beginPath(); for (const p of polys) polyPath(mg, p); mg.fill();
  if (holes.length) { mg.globalCompositeOperation = 'destination-out'; mg.beginPath(); for (const p of holes) polyPath(mg, p); mg.fill(); }
  mg.filter = 'none';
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
function drawRegion(c, b, a = 1, op = 'source-over') { c.save(); c.globalAlpha = a; c.globalCompositeOperation = op; c.drawImage(b.cv, b.box[0], b.box[1], b.w / b.scale, b.h / b.scale); c.restore(); }
// pixels of a 2x picture inside box (picture px) for the shaders to sample
const SRC = {};
function srcOf(key, box) {
  const id = key + box.join(','); if (SRC[id]) return SRC[id];
  const w = (box[2] - box[0]) * 2, h = (box[3] - box[1]) * 2, cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const g = cv.getContext('2d'); g.drawImage(A[key], box[0] * 2, box[1] * 2, w, h, 0, 0, w, h);
  return (SRC[id] = { d: g.getImageData(0, 0, w, h).data, w, h, x0: box[0], y0: box[1] });
}
let SR_ = 0, SG_ = 0, SB_ = 0;
function samp(S, x, y) {   // bilinear sample of a source (picture px)
  let fx = (x - S.x0) * 2 - .5, fy = (y - S.y0) * 2 - .5; const sw = S.w, sh = S.h, sd = S.d;
  fx = fx < 0 ? 0 : fx > sw - 1.001 ? sw - 1.001 : fx; fy = fy < 0 ? 0 : fy > sh - 1.001 ? sh - 1.001 : fy;
  const ix = fx | 0, iy = fy | 0, ax = fx - ix, ay = fy - iy, i0 = (iy * sw + ix) * 4, i1 = i0 + sw * 4;
  const a00 = (1 - ax) * (1 - ay), a10 = ax * (1 - ay), a01 = (1 - ax) * ay, a11 = ax * ay;
  SR_ = sd[i0] * a00 + sd[i0 + 4] * a10 + sd[i1] * a01 + sd[i1 + 4] * a11;
  SG_ = sd[i0 + 1] * a00 + sd[i0 + 5] * a10 + sd[i1 + 1] * a01 + sd[i1 + 5] * a11;
  SB_ = sd[i0 + 2] * a00 + sd[i0 + 6] * a10 + sd[i1 + 2] * a01 + sd[i1 + 6] * a11;
}
// flow-map advection: each pixel shows the picture from where that bit of fluid was a moment ago; two copies
// half a period apart are cross-faded so the stretching never builds up, with a noise phase offset so the
// whole region never pulses at once. vel(x, y) sets VX, VY (picture px/s) and GAIN.
function flowShader(S, t, per, vel, pk = .03) {
  return (x, y) => {
    vel(x, y);
    ns(x * pk + 17.3, y * pk + 31.7); const ph = t / per + SH * 1.7;
    const f1 = ph - Math.floor(ph), f2 = ph + .5 - Math.floor(ph + .5), w1 = 1 - Math.abs(2 * f1 - 1), w2 = 1 - w1;
    const vx = VX * per, vy = VY * per;
    samp(S, x - vx * f1, y - vy * f1); let r = SR_ * w1, g = SG_ * w1, b = SB_ * w1;
    samp(S, x - vx * f2, y - vy * f2); r += SR_ * w2; g += SG_ * w2; b += SB_ * w2;
    OR = r * GAIN; OG = g * GAIN; OB = b * GAIN; OA = 1;
  };
}
// open sea seen at a low angle: the picture's own waves roll toward the camera (advected, bigger and faster
// near the camera) and every bit of surface rocks a little (noise displacement in perspective)
function seaShader(S, t, o) {
  const per = o.per || 2.2, hy = o.hy, span = o.by - o.hy, v0 = o.v || 9, amp = o.amp || 1;
  return (x, y) => {
    const p = clamp((y - hy) / span), q = .18 + p, pp = p * Math.sqrt(p);
    ns(x * .55 / q + t * 2.2, (y - hy) * 2.6 / (q * q) - t * 7.5); let dx = SX, dy = SY;
    ns(x * .3 / q - t * 1.5 + 91, (y - hy) * 1.5 / (q * q) - t * 4.5 + 37); dx += SX; dy += SY;
    dx *= 26 * amp * pp; dy *= 9 * amp * pp;
    ns(x * .04 + 5, y * .09 + 3); const ph = t / per + SH * 1.7;
    const f1 = ph - Math.floor(ph), f2 = ph + .5 - Math.floor(ph + .5), w1 = 1 - Math.abs(2 * f1 - 1), w2 = 1 - w1;
    const v = v0 * pp * per;
    samp(S, x + dx, y + dy - v * f1); let r = SR_ * w1, g = SG_ * w1, b = SB_ * w1;
    samp(S, x + dx, y + dy - v * f2); r += SR_ * w2; g += SG_ * w2; b += SB_ * w2;
    OR = r; OG = g; OB = b; OA = 1;
  };
}

// ---------- overlays ----------
function panel(c, x, y, w, h, a, red = false) { c.fillStyle = red ? `rgba(70,12,12,${.92 * a})` : `rgba(8,20,40,${.9 * a})`; c.beginPath(); c.roundRect(x, y, w, h, 14); c.fill(); c.strokeStyle = red ? `rgba(255,140,120,${.85 * a})` : `rgba(205,220,240,${.8 * a})`; c.lineWidth = 2; c.stroke(); }
let CAPS = [], LABELS = [];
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
// callouts: [t0, t1, wx, wy, dx, dy, text, red]  (world point, label offset on screen)
function labels(c, T, list) {
  for (const [t0, t1, wx, wy, dx, dy, s, red] of list) {
    const a = Math.min(lin(T, t0, .35), 1 - lin(T, t1 - .35, .35)); if (a <= 0) continue;
    const [ax, ay] = toScreen(wx, wy), lx = ax + dx, ly = ay + dy;
    c.save(); c.globalAlpha = a; c.font = font(27, 700); const tw = c.measureText(s).width;
    const bx = dx < 0 ? lx - tw - 30 : lx, by = ly - 25;
    c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 2; c.beginPath(); c.moveTo(ax, ay); c.lineTo(dx < 0 ? bx + tw + 30 : bx, ly); c.stroke();
    c.fillStyle = red ? '#ff6a5a' : '#ffd166'; c.beginPath(); c.arc(ax, ay, 6, 0, TAU); c.fill();
    c.fillStyle = red ? 'rgba(90,16,16,.92)' : 'rgba(12,28,56,.92)'; c.beginPath(); c.roundRect(bx, by, tw + 30, 50, 10); c.fill(); c.strokeStyle = red ? 'rgba(255,140,120,.9)' : 'rgba(205,220,240,.85)'; c.stroke();
    c.fillStyle = '#fff'; c.textBaseline = 'middle'; c.fillText(s, bx + 15, ly + 1);
    c.restore();
  }
}

// a shader region whose mask is the alpha of a prepared image placed at g (picture px)
function regionImg(key, g, scale, maskKey) {
  if (SHB[key]) return SHB[key];
  const box = [g.x, g.y, g.x + g.w, g.y + g.h], w = Math.ceil(g.w * scale), h = Math.ceil(g.h * scale);
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const cx = cv.getContext('2d');
  const mc = document.createElement('canvas'); mc.width = w; mc.height = h; const mg = mc.getContext('2d');
  mg.drawImage(A[maskKey], 0, 0, w, h);
  const md = mg.getImageData(0, 0, w, h).data, mask = new Uint8Array(w * h); for (let i = 0; i < w * h; i++) mask[i] = md[i * 4 + 3];
  return (SHB[key] = { cv, cx, im: cx.createImageData(w, h), w, h, mask, box, scale });
}
// a region with a per-pixel weight computed once (wfn(x, y) -> 0..1); pixels with zero weight are skipped
function regionW(key, box, scale, wfn) {
  if (SHB[key]) return SHB[key];
  const w = Math.ceil((box[2] - box[0]) * scale), h = Math.ceil((box[3] - box[1]) * scale);
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const cx = cv.getContext('2d');
  const mask = new Uint8Array(w * h), wt = new Float32Array(w * h);
  for (let py = 0; py < h; py++) for (let px = 0; px < w; px++) { const v = wfn(box[0] + (px + .5) / scale, box[1] + (py + .5) / scale); wt[py * w + px] = v; mask[py * w + px] = v > .004 ? 255 : 0; }
  return (SHB[key] = { cv, cx, im: cx.createImageData(w, h), w, h, mask, box, scale, wt });
}
let WT = 0;   // the current pixel's weight inside runShaderW
function runShaderW(b, fn) {
  const d = b.im.data, w = b.w, h = b.h, mask = b.mask, wt = b.wt, x0 = b.box[0], y0 = b.box[1], s = b.scale; let i = 0, j = 0;
  for (let py = 0; py < h; py++) {
    const y = y0 + (py + .5) / s;
    for (let px = 0; px < w; px++, i += 4, j++) {
      if (!mask[j]) { d[i + 3] = 0; continue; }
      WT = wt[j]; fn(x0 + (px + .5) / s, y);
      d[i] = OR; d[i + 1] = OG; d[i + 2] = OB; d[i + 3] = OA * 255;
    }
  }
  b.cx.putImageData(b.im, 0, 0);
  return b.cv;
}
// ---------- motion blur: sub-frames averaged ----------
const MB = {};
function mbCanvas(k) { if (!MB[k]) { const cv = document.createElement('canvas'); cv.width = W; cv.height = H; MB[k] = [cv, cv.getContext('2d')]; } return MB[k]; }
function motionBlur(c, n, span, draw) {
  const [acc, ax] = mbCanvas('acc'), [tmp, tx] = mbCanvas('tmp');
  ax.setTransform(1, 0, 0, 1, 0, 0); ax.globalCompositeOperation = 'source-over'; ax.globalAlpha = 1; ax.clearRect(0, 0, W, H);
  for (let i = 0; i < n; i++) {
    tx.setTransform(1, 0, 0, 1, 0, 0); tx.globalAlpha = 1; tx.globalCompositeOperation = 'source-over'; tx.clearRect(0, 0, W, H);
    tx.setTransform(c.getTransform()); draw(tx, ((i + .5) / n - .5) * span);
    ax.globalCompositeOperation = 'lighter'; ax.globalAlpha = 1 / n; ax.drawImage(tmp, 0, 0);
  }
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.drawImage(acc, 0, 0); c.restore();
}
// a camera through keyframes [t, cx, cy, s] with continuous velocity (monotone cubic: no overshoot; it stops only
// at the first and last key), kept inside the picture
const SPL = new Map();
function pchip(T, v) {
  const n = T.length, d = [], m = new Array(n).fill(0);
  for (let i = 0; i < n - 1; i++) d.push((v[i + 1] - v[i]) / (T[i + 1] - T[i]));
  for (let i = 1; i < n - 1; i++) {
    if (d[i - 1] * d[i] <= 0) continue;
    const h0 = T[i] - T[i - 1], h1 = T[i + 1] - T[i];
    m[i] = 3 * (h0 + h1) / ((2 * h1 + h0) / d[i - 1] + (h1 + 2 * h0) / d[i]);
  }
  return m;
}
function camSpline(K, t, pw = 1536, ph = 1024) {
  if (!SPL.has(K)) { const T = K.map(k => k[0]), V = [1, 2, 3].map(j => K.map(k => j === 3 ? Math.log(k[j]) : k[j])); SPL.set(K, { T, V, M: V.map(v => pchip(T, v)) }); }
  const { T, V, M } = SPL.get(K), n = T.length;
  const at = j => {
    if (t <= T[0]) return V[j][0]; if (t >= T[n - 1]) return V[j][n - 1];
    let i = 1; while (t > T[i]) i++;
    const h = T[i] - T[i - 1], u = (t - T[i - 1]) / h, u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * V[j][i - 1] + (u3 - 2 * u2 + u) * h * M[j][i - 1] + (-2 * u3 + 3 * u2) * V[j][i] + (u3 - u2) * h * M[j][i];
  };
  const s = Math.exp(at(2)), hw = W / 2 / s, hh = H / 2 / s;
  return { cx: clamp(at(0), hw, pw - hw), cy: clamp(at(1), hh, ph - hh), s };
}
// the world drawn under several cameras spread over the shutter (half a frame) and averaged, when it moves fast
// enough to smear; the running mean keeps 8-bit error under a level
function camBlurDraw(c, camFn, t, draw, shutter = 1 / 60) {
  const a = camFn(t - shutter / 2), b = camFn(t + shutter / 2);
  let mv = 0;
  for (const [x, y] of [[0, 0], [W, 0], [0, H], [W, H], [W / 2, H / 2]]) {
    const wx = (x - W / 2) / a.s + a.cx, wy = (y - H / 2) / a.s + a.cy;
    mv = Math.max(mv, Math.hypot((wx - b.cx) * b.s + W / 2 - x, (wy - b.cy) * b.s + H / 2 - y));
  }
  const n = Math.min(10, Math.ceil(mv / 2.2));
  if (n <= 1) { applyCam(c, camFn(t)); draw(c); return; }
  const [acc, ax] = mbCanvas('acc'), [tmp, tx] = mbCanvas('tmp');
  for (let i = 0; i < n; i++) {
    tx.setTransform(1, 0, 0, 1, 0, 0); tx.globalAlpha = 1; tx.globalCompositeOperation = 'source-over'; tx.fillStyle = '#000'; tx.fillRect(0, 0, W, H);
    applyCam(tx, camFn(t + ((i + .5) / n - .5) * shutter)); draw(tx);
    ax.setTransform(1, 0, 0, 1, 0, 0); ax.globalCompositeOperation = 'source-over'; ax.globalAlpha = 1 / (i + 1); ax.drawImage(tmp, 0, 0);
  }
  ax.globalAlpha = 1;
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.drawImage(acc, 0, 0); c.restore();
  applyCam(c, camFn(t));
}
const INIT_HOOKS = [];
