// Shared pieces: maths, images, cameras, captions.
//
// Every scene is one picture; its camera is {cx, cy, s, r} in that picture's px: screen = centre + s R(r) (p - c).
// A transition maps one picture onto the other (p_B = C_B + k R(phi) (p_A - C_A), matched on the same thing), so the
// two cameras show the same place while one picture dissolves into the other.
const W = 1920, H = 1080, TAU = Math.PI * 2, PI = Math.PI;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lerp = (a, b, k) => a + (b - a) * k;
const ease = x => { x = clamp(x); return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const smooth = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const S5 = x => { x = clamp(x); return x * x * x * (x * (x * 6 - 15) + 10); };
const win = (T, t0, t1, f = .35) => smooth((T - t0) / f) * (1 - smooth((T - (t1 - f)) / f));
function rng(seed) { let s = seed >>> 0; return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const font = (sz, w = 600) => `${w} ${sz}px "Golos Text"`;

// ---------- images ----------
const A = {};
const load = (k, src) => new Promise((res, rej) => { const i = new Image(); i.onload = () => { A[k] = i; res(); }; i.onerror = () => rej(new Error('missing ' + src)); i.src = src; });
function pixels(img, w = img.width, h = img.height) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.drawImage(img, 0, 0, w, h);
  return { d: g.getImageData(0, 0, w, h).data, w, h };
}
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; return [c, g]; }
// a picture drawn with its edge pixels stretched outwards, so a camera that turns or pulls back never shows its border
const EXTC = new Map();
function drawExt(g, im, w, h, E = 4000) {
  let m = EXTC.get(im);
  if (!m) { m = document.createElement('canvas'); m.width = Math.max(4, im.width >> 4); m.height = Math.max(4, im.height >> 4); const mg = m.getContext('2d'); mg.imageSmoothingQuality = 'high'; mg.drawImage(im, 0, 0, m.width, m.height); EXTC.set(im, m); }
  const mw = m.width, mh = m.height, o = 2;
  g.drawImage(m, 0, 1, 1, mh - 2, -E, 0, E + o, h);  g.drawImage(m, mw - 1, 1, 1, mh - 2, w - o, 0, E + o, h);
  g.drawImage(m, 1, 0, mw - 2, 1, 0, -E, w, E + o);  g.drawImage(m, 1, mh - 1, mw - 2, 1, 0, h - o, w, E + o);
  g.drawImage(m, 0, 0, 1, 1, -E, -E, E + o, E + o); g.drawImage(m, mw - 1, 0, 1, 1, w - o, -E, E + o, E + o);
  g.drawImage(m, 0, mh - 1, 1, 1, -E, h - o, E + o, E + o); g.drawImage(m, mw - 1, mh - 1, 1, 1, w - o, h - o, E + o, E + o);
  g.drawImage(im, 0, 0, w, h);
}

// ---------- cameras ----------
function tfOf(cam, w = W, h = H) {
  const c = Math.cos(cam.r || 0) * cam.s, s = Math.sin(cam.r || 0) * cam.s;
  return [c, s, -s, c, w / 2 - (c * cam.cx - s * cam.cy), h / 2 - (s * cam.cx + c * cam.cy)];
}
function toScreen(cam, x, y) { const t = tfOf(cam); return [t[0] * x + t[2] * y + t[4], t[1] * x + t[3] * y + t[5]]; }
function camMap(c, M) {
  const dx = c.cx - M.CA[0], dy = c.cy - M.CA[1], co = Math.cos(M.phi || 0), si = Math.sin(M.phi || 0);
  return { cx: M.CB[0] + M.k * (co * dx - si * dy), cy: M.CB[1] + M.k * (si * dx + co * dy), s: c.s / M.k, r: (c.r || 0) - (M.phi || 0) };
}
function camUnmap(c, M) {
  const dx = (c.cx - M.CB[0]) / M.k, dy = (c.cy - M.CB[1]) / M.k, co = Math.cos(-(M.phi || 0)), si = Math.sin(-(M.phi || 0));
  return { cx: M.CA[0] + co * dx - si * dy, cy: M.CA[1] + si * dx + co * dy, s: c.s * M.k, r: (c.r || 0) + (M.phi || 0) };
}
function camLerp(a, b, e) {
  return { cx: lerp(a.cx, b.cx, e), cy: lerp(a.cy, b.cy, e), s: Math.exp(lerp(Math.log(a.s), Math.log(b.s), e)), r: lerp(a.r || 0, b.r || 0, e) };
}
// keys: [t, cx, cy, s]; eased between keys
function keyCam(K, T) {
  let k = K.findIndex(c => c[0] >= T); if (k <= 0) k = k < 0 ? K.length - 1 : 1;
  const a = K[k - 1], b = K[k], e = T >= b[0] ? 1 : T <= a[0] ? 0 : ease((T - a[0]) / (b[0] - a[0]));
  return camLerp({ cx: a[1], cy: a[2], s: a[3] }, { cx: b[1], cy: b[2], s: b[3] }, e);
}
function setCam(g, cam) { g.setTransform(...tfOf(cam)); }

// ---------- captions: a dark pill with the text; a thin line from it to the thing it names ----------
function caption(c, T, t0, t1, text, cam, ax, ay, ox, oy, sz = 30) {
  const a = win(T, t0, t1); if (a <= 0) return;
  const [sx, sy] = cam ? toScreen(cam, ax, ay) : [ax, ay];
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = a; c.font = font(sz, 600);
  const tw = c.measureText(text).width, bw = tw + 2 * sz * .8, bh = sz * 1.9;
  const bx = clamp(sx + ox - bw / 2, 30, W - 30 - bw), by = clamp(sy + oy - bh / 2 + (1 - a) * 8, 30, H - 30 - bh);
  const ex = clamp(sx, bx + 14, bx + bw - 14), ey = sy < by ? by : sy > by + bh ? by + bh : by + bh / 2;
  if (cam && Math.hypot(ex - sx, ey - sy) > 8) {
    c.strokeStyle = 'rgba(255,183,3,.95)'; c.lineWidth = 2; c.beginPath(); c.moveTo(ex, ey); c.lineTo(lerp(ex, sx, a), lerp(ey, sy, a)); c.stroke();
    c.fillStyle = '#ffb703'; c.strokeStyle = 'rgba(0,0,0,.6)'; c.lineWidth = 2; c.beginPath(); c.arc(sx, sy, 5 * a, 0, TAU); c.stroke(); c.fill();
  }
  c.fillStyle = 'rgba(12,12,14,.8)'; c.beginPath(); c.roundRect(bx, by, bw, bh, bh / 2); c.fill();
  c.fillStyle = '#ffb703'; c.beginPath(); c.arc(bx + sz * .55, by + bh / 2, sz * .14, 0, TAU); c.fill();
  c.fillStyle = '#fff'; c.textBaseline = 'middle'; c.fillText(text, bx + sz * .95, by + bh / 2 + 1);
  c.restore();
}
// a title line on its own (no pointer), centred at x, y
function title(c, T, t0, t1, text, x, y, sz = 44, w = 700) {
  const a = win(T, t0, t1, .45); if (a <= 0) return;
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = a; c.font = font(sz, w); c.textAlign = 'center'; c.textBaseline = 'middle';
  c.shadowColor = 'rgba(0,0,0,.7)'; c.shadowBlur = 18; c.fillStyle = '#fff'; c.fillText(text, x, y + (1 - a) * 10);
  c.restore();
}
