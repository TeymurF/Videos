// ---------- 10. after the frac: the fleet leaves the pad; the battery, the flowlines and the flare come ----------
// A time-lapse on the pad picture. The fleet goes in groups of things that belong together, each all at once, from
// the back of the pad to the front where they overlap (prep_after_tm.py made the map of when each bit of the picture
// turns into the empty pad, pad_e: the wireline truck with its wire, the crane with the lubricator it holds, the sand,
// the two rows of pumps, the missile with its iron, the blender with the tank, the frac trees, which become
// production trees); then the tank battery comes with its flare stack, then the flowlines from the four trees to it;
// then the flare is lit. The flame is the photograph's own, licking (displaced by eddies rising through it, its
// height, lean and brightness flickering); the hot gas over it and over the heater-treater's stack and shell makes the
// air shimmer.
const C10 = {};
const T10 = { bat: 1.66, lines: 1.86, fade: .18, ign: 2.3, card: 3.55 };
let SA_ = 0;
function sampA(S, x, y) {   // bilinear sample of a 2x RGBA source (picture px), the colour weighted by alpha
  let fx = (x - S.x0) * 2 - .5, fy = (y - S.y0) * 2 - .5; const sw = S.w, sh = S.h, sd = S.d;
  if (fx < -1 || fy < -1 || fx > sw || fy > sh) { SR_ = SG_ = SB_ = SA_ = 0; return; }
  fx = fx < 0 ? 0 : fx > sw - 1.001 ? sw - 1.001 : fx; fy = fy < 0 ? 0 : fy > sh - 1.001 ? sh - 1.001 : fy;
  const ix = fx | 0, iy = fy | 0, ax = fx - ix, ay = fy - iy, i0 = (iy * sw + ix) * 4, i1 = i0 + sw * 4;
  const w00 = (1 - ax) * (1 - ay) * sd[i0 + 3], w10 = ax * (1 - ay) * sd[i0 + 7], w01 = (1 - ax) * ay * sd[i1 + 3], w11 = ax * ay * sd[i1 + 7];
  const ws = w00 + w10 + w01 + w11; SA_ = ws / 255;
  if (ws < .01) { SR_ = SG_ = SB_ = 0; return; }
  SR_ = (sd[i0] * w00 + sd[i0 + 4] * w10 + sd[i1] * w01 + sd[i1 + 4] * w11) / ws;
  SG_ = (sd[i0 + 1] * w00 + sd[i0 + 5] * w10 + sd[i1 + 1] * w01 + sd[i1 + 5] * w11) / ws;
  SB_ = (sd[i0 + 2] * w00 + sd[i0 + 6] * w10 + sd[i1 + 2] * w01 + sd[i1 + 6] * w11) / ws;
}
function rgbaOf(img, x0, y0) {
  const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height;
  const g = cv.getContext('2d'); g.drawImage(img, 0, 0);
  return { d: g.getImageData(0, 0, cv.width, cv.height).data, w: cv.width, h: cv.height, x0, y0 };
}
// the empty pad with the battery on it, inside box (picture px), for the heat shimmer to sample
function compSrc10(box) {
  const w = (box[2] - box[0]) * 2, h = (box[3] - box[1]) * 2, cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const g = cv.getContext('2d'), f = G.after.f;
  g.drawImage(A.pad_e, box[0] * 2, box[1] * 2, w, h, 0, 0, w, h);
  g.drawImage(A.pad_f, (box[0] - f.x) * 2, (box[1] - f.y) * 2, w, h, 0, 0, w, h);
  return { d: g.getImageData(0, 0, w, h).data, w, h, x0: box[0], y0: box[1] };
}
INIT_HOOKS.push(() => {
  if (!G.after || !G.after_tm || !A.pad_tm) return;
  const M = rgbaOf(A.pad_tm, 0, 0), n = M.w * M.h;
  C10.T = new Float32Array(n); C10.F = new Float32Array(n);
  let t0 = 1e9, t1 = 0;
  for (let i = 0; i < n; i++) {
    const a = M.d[i * 4] / 100, f = Math.max(M.d[i * 4 + 1], 1) / 100;
    C10.T[i] = a; C10.F[i] = f; t0 = Math.min(t0, a); t1 = Math.max(t1, a + f);
  }
  C10.t0 = t0; C10.t1 = t1;
  C10.mask = document.createElement('canvas'); C10.mask.width = M.w; C10.mask.height = M.h;
  C10.mx = C10.mask.getContext('2d'); C10.mim = C10.mx.createImageData(M.w, M.h);
  const gr = Object.fromEntries(G.after_tm.groups.map(([k, t, f]) => [k, [t, f]]));
  C10.van = gr.van;
  C10.fl = rgbaOf(A.pad_flame, G.after.flame.x, G.after.flame.y);
  C10.comp = compSrc10(SEP10); C10.plsrc = compSrc10([PLBOX10[0] - 8, PLBOX10[1] - 8, PLBOX10[2] + 8, PLBOX10[3] + 8]);
  C10.ok = true;
  const s0 = SC.after[0];
  TL.after = { leave: G.after_tm.groups.map(([k, t]) => [k, s0 + t]).sort((a, b) => a[1] - b[1]),
    battery: s0 + T10.bat, lines: s0 + T10.lines, flare: s0 + T10.ign };
});

// where the pad has become the empty pad: the time map's alpha now, one cell per picture px
function mask10(t) {
  const T = C10.T, F = C10.F, d = C10.mim.data, n = T.length;
  for (let i = 0, j = 3; i < n; i++, j += 4) {
    const k = (t - T[i]) / F[i];
    d[j] = k <= 0 ? 0 : k >= 1 ? 255 : 255 * k * k * (3 - 2 * k);
  }
  C10.mx.putImageData(C10.mim, 0, 0);
}

// ---------- the flare ----------
// the flame stands on the stack's tip and grows when lit (a quick puff over its full size, then settling); it licks:
// eddies rise through it at ~30 px/s, displacing it more the higher up; its height, lean and brightness flicker
const FLBOX10 = [1238, 146, 1332, 236];
function flame10(c, t) {
  const k = (t - T10.ign) / .5; if (k <= 0) return;
  const [bx, by] = G.after.tip, S = C10.fl;
  const grow = S5(k) * (1 + .14 * Math.exp(-Math.pow((k - .8) / .28, 2))), al = clamp(k * 3);
  ns(t * 150, 7.3); const n1 = SH - .5; ns(t * 410, 91.1); const n2 = SH - .5;
  ns(t * 95, 151.7); const n3 = SH - .5; ns(t * 260, 203.3); const n4 = SH - .5;
  const sy = grow * (1 + .22 * n1 + .12 * n2), sx = grow * (1 + .06 * n2), lean = .14 * n3, gain = 1 + .14 * n4 + .06 * n1;
  const b = region('flame10', FLBOX10, 3, [[[FLBOX10[0], FLBOX10[1]], [FLBOX10[2], FLBOX10[1]], [FLBOX10[2], FLBOX10[3]], [FLBOX10[0], FLBOX10[3]]]], [], 0);
  const ty = t * 30;
  runShader(b, (x, y) => {
    const v = by - y, q = clamp(v / 48), u = x - bx;
    let xs = bx + (u - lean * v) / sx, ys = by - v / sy;
    ns(x * 3.1 + 11, (y + ty) * 3.1); let dx = SH - .5; ns(x * 3.1 + 97, (y + ty) * 3.1 + 53); let dy = SH - .5;
    ns(x * 7.3 + 41, (y + ty * 1.6) * 7.3 + 9); dx += (SH - .5) * .45; ns(x * 7.3 + 173, (y + ty * 1.6) * 7.3 + 77); dy += (SH - .5) * .45;
    xs += dx * 11 * q; ys += dy * 7 * q;
    sampA(S, xs, ys);
    OR = Math.min(255, SR_ * gain); OG = Math.min(255, SG_ * gain); OB = Math.min(255, SB_ * gain); OA = SA_ * al;
  });
  drawRegion(c, b);
  // a faint bloom round it (the flame is far brighter than anything else on the pad)
  c.save(); c.globalCompositeOperation = 'lighter';
  glow(c, bx + 13 * grow, by - 20 * grow * sy / Math.max(grow, .01), 30 * Math.max(grow, .2), 'rgba(255,140,50,1)', .13 * al * gain);
  c.restore();
}

// ---------- heat shimmer ----------
// the burnt gas over the flame: up from its tip, leaning with the wind (as the flame does), widening, fading
const PLBOX10 = [1262, 40, 1420, 198];
function plume10(x, y) {
  const h = 190 - y; if (h < -4) return 0;
  const cx = 1298 + h * .55, w = 4.5 + h * .2, d = (x - cx) / w;
  return Math.exp(-d * d) * Math.exp(-Math.max(h, 0) / 70) * clamp((h + 4) / 8);
}
// over the heater-treater: a thin layer of warm air over its shell, rising slowly, and the hot exhaust from its stack,
// rising fast and leaning with the wind like the flare's flame. SEP10 is the source both sample: the pad and the battery
const SEP10 = [856, 276, 1110, 430], SHELL10 = [862, 396, 1062, 426], STACK10 = [1012, 282, 1104, 364];
function shellW10(x, y) {
  const h = 419 - y; if (h < -2 || x < 868 || x > 1056) return 0;
  return Math.exp(-Math.max(h, 0) / 8) * clamp((h + 2) / 4) * clamp((x - 868) / 12) * clamp((1056 - x) / 12);
}
function stackW10(x, y) {
  const h = 359 - y; if (h < -3) return 0;
  const cx = 1035 + h * .5, w = 2.2 + h * .17, d = (x - cx) / w;
  return Math.min(1, Math.exp(-d * d) * Math.exp(-Math.max(h, 0) / 32) * clamp((h + 3) / 4) * clamp((75 - h) / 15));
}
function shimmer10(c, t, src, key, box, wfn, amp, rise) {
  const b = regionW(key, box, 2, wfn), ty = t * rise;
  runShaderW(b, (x, y) => {
    ns(x * 8.7 + 3, (y + ty) * 8.7); let dx = SH - .5; ns(x * 8.7 + 131, (y + ty) * 8.7 + 71); let dy = SH - .5;
    ns(x * 3.3 + 57, (y + ty * .7) * 3.3 + 19); dx += (SH - .5) * .7; ns(x * 3.3 + 211, (y + ty * .7) * 3.3 + 113); dy += (SH - .5) * .7;
    const a = amp * WT;
    samp(src, x + dx * a, y + dy * a); OR = SR_; OG = SG_; OB = SB_; OA = 1;
  });
  drawRegion(c, b);
}

// ---------- the camera: the whole pad while the fleet goes, then in towards the battery, the flare and the wells ----------
const CAM10 = { base: [762, 516, 1.25], moves: [[-0.5, 2.0, 8, -6, 1.025], [1.6, 7.8, 200, -82, 1.68 / (1.25 * 1.025)]] };
const cam10 = t => camMoves(CAM10.base, CAM10.moves, t);

function drawAfter10(c, t) {
  if (t < C10.t1) {
    pic(c, 'pad'); padWater(c, t);
    // the wire goes back onto the drum before the wireline truck leaves
    const aw = 1 - smooth((t - C10.van[0]) / C10.van[1]);
    if (aw > 0) { c.save(); c.globalAlpha = aw; padWire(c); c.restore(); }
    if (t > C10.t0) {
      mask10(t);
      const l = layerBegin(c); pic(l, 'pad_e');
      l.globalCompositeOperation = 'destination-in'; l.drawImage(C10.mask, 0, 0, 1536, 1024);
      layerEnd(c);
    }
  } else pic(c, 'pad_e');
  const ab = smooth((t - T10.bat) / T10.fade), al = smooth((t - T10.lines) / T10.fade);
  if (ab > 0) { c.save(); c.globalAlpha = ab; place(c, 'pad_f', G.after.f); c.restore(); }
  if (al > 0) { c.save(); c.globalAlpha = al; place(c, 'pad_fl', G.after.fl); c.restore(); }
  // the heater-treater warms up once the oil comes; the flare's hot gas once it is lit
  const aS = smooth((t - T10.ign) / 1.5);
  if (aS > 0) {
    shimmer10(c, t, C10.comp, 'shim10s', SHELL10, shellW10, 1.8 * aS, 12);
    shimmer10(c, t, C10.comp, 'shim10x', STACK10, stackW10, 5 * aS, 40);
  }
  const aP = smooth((t - T10.ign - .1) / .6);
  if (aP > 0) shimmer10(c, t, C10.plsrc, 'shim10f', PLBOX10, plume10, 6.5 * aP, 24);
  flame10(c, t);
}
function scene_after(c, t) {
  clear(c, '#bcd3ea');
  if (!C10.ok) return;
  camBlurDraw(c, cam10, t, (x, ts) => drawAfter10(x, ts));
}

// ---------- the end card: what one well took ----------
function labels_after(c, t, T) {
  if (!C10.ok) return;
  const t0 = SC.after[0] + T10.card, a = S5((T - t0) / .5); if (a <= 0) return;
  const items = [['~50', 'stages'], ['~75,000 m³', 'water'], ['~10,000 t', 'sand'], ['1–2', 'weeks']];
  c.save();
  c.font = font(50, 700); const vw = items.map(([v]) => c.measureText(v).width);
  c.font = font(25, 600); const lw = items.map(([, l]) => c.measureText(l).width);
  c.font = font(22, 700); const tw = c.measureText('ONE WELL').width;
  const gap = 66, pad = 46, colw = items.map((_, i) => Math.max(vw[i], lw[i]));
  const w = pad + tw + gap + colw.reduce((s, v) => s + v, 0) + gap * (items.length - 1) + pad, h = 140;
  const x = Math.round(W / 2 - w / 2), y = H - 70 - h + (1 - a) * 14;
  c.globalAlpha = a; panel(c, x, y, w, h, 1);
  c.textBaseline = 'alphabetic'; c.fillStyle = '#ffb703'; c.font = font(22, 700); c.fillText('ONE WELL', x + pad, y + 78);
  let cx = x + pad + tw + gap;
  items.forEach(([v, l], i) => {
    c.globalAlpha = a * .35; c.fillStyle = 'rgba(205,220,240,1)'; c.fillRect(Math.round(cx - gap / 2), y + 30, 1.5, h - 60);
    const b = S5((T - t0 - .3 - i * .28) / .45);
    if (b > 0) {
      c.globalAlpha = a * b; c.fillStyle = '#fff'; c.font = font(50, 700); c.fillText(v, cx, y + 77 + (1 - b) * 10);
      c.fillStyle = 'rgba(205,220,240,.95)'; c.font = font(25, 600); c.fillText(l, cx, y + 113 + (1 - b) * 10);
    }
    cx += colw[i] + gap;
  });
  c.restore();
}
