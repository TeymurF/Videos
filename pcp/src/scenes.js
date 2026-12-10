// The film: the drive on the wellhead -> down the well to the pump -> the pump taken apart and put together ->
// inside the working pump (the cavities, a cross-section) -> the oil going up the tubing to the surface.
// Deterministic: renderFrame(T) draws any moment. Short captions, no voice.
//
// Every scene is one picture; its camera is {cx, cy, s, r} in that picture's px: screen = centre + s R(r) (p - c).
// A transition maps one picture onto the other (p_B = C_B + k R(phi) (p_A - C_A), matched on the same part), so the
// two cameras show the same thing while one picture dissolves into the other. Between the upright well and the pump
// lying on its side the view turns a quarter turn: the pump's lower end (the intake) goes from down to left.
const TOTAL = 60;
const font = (sz, w = 600) => `${w} ${sz}px "Golos Text"`;
const DRV = GEO2.DRIVE, WEL = GEO2.WELL, EXP = GEO2.EXPL;
let ctx, cv, grain = [], OFF = null, OFFX = null, SCN = null, SCNX = null, WPX = null, WRODS = null;

// ---------- cameras ----------
function tfOf(cam, w = W, h = H) {
  const c = Math.cos(cam.r || 0) * cam.s, s = Math.sin(cam.r || 0) * cam.s;
  return [c, s, -s, c, w / 2 - (c * cam.cx - s * cam.cy), h / 2 - (s * cam.cx + c * cam.cy)];
}
function toScreen(cam, x, y) { const t = tfOf(cam); return [t[0] * x + t[2] * y + t[4], t[1] * x + t[3] * y + t[5]]; }
const MAP = {
  DW: { CA: DRV.TEE, CB: WEL.TEE, k: .40, phi: 0 },                       // the drive picture -> the well's top
  WX: { CA: [489, 1275], CB: [686, 485], k: 2.75, phi: PI / 2 },          // the pump in the well -> taken apart
  XO: { CA: [686, 485], CB: [918, 484], k: 1.52, phi: 0 },                // put together -> the cutaway
  OW: { CA: [926.5, 484], CB: [489, 1275], k: .265, phi: -PI / 2 },       // the cutaway -> the pump in the well
};
function camMap(c, M) {
  const dx = c.cx - M.CA[0], dy = c.cy - M.CA[1], co = Math.cos(M.phi), si = Math.sin(M.phi);
  return { cx: M.CB[0] + M.k * (co * dx - si * dy), cy: M.CB[1] + M.k * (si * dx + co * dy), s: c.s / M.k, r: (c.r || 0) - M.phi };
}
function camUnmap(c, M) {
  const dx = (c.cx - M.CB[0]) / M.k, dy = (c.cy - M.CB[1]) / M.k, co = Math.cos(-M.phi), si = Math.sin(-M.phi);
  return { cx: M.CA[0] + co * dx - si * dy, cy: M.CA[1] + si * dx + co * dy, s: c.s * M.k, r: (c.r || 0) + M.phi };
}
function camLerp(a, b, e) {
  return { cx: lerp(a.cx, b.cx, e), cy: lerp(a.cy, b.cy, e), s: Math.exp(lerp(Math.log(a.s), Math.log(b.s), e)), r: lerp(a.r || 0, b.r || 0, e) };
}
// keys: [t, cx, cy, s]
function keyCam(K, T) {
  let k = K.findIndex(c => c[0] >= T); if (k <= 0) k = k < 0 ? K.length - 1 : 1;
  const a = K[k - 1], b = K[k], e = T >= b[0] ? 1 : T <= a[0] ? 0 : ease((T - a[0]) / (b[0] - a[0]));
  return camLerp({ cx: a[1], cy: a[2], s: a[3] }, { cx: b[1], cy: b[2], s: b[3] }, e);
}
const FIT = W / 1672;
// the oil's level in the tubing: it starts up when the pump does, then (after the cut) climbs to the surface
const TUB_TOP = 368;
function tubLevel(T) {
  if (T < 47.5) return WEL.PUMP_TOP - 12 * clamp(T - 4, 0, 14);
  return lerp(WEL.PUMP_TOP - 12 * 14, TUB_TOP - 14, S5((T - 48) / 5.2));
}
const K_DRIVE = [[0, 836, 470, FIT], [5.6, 856, 474, FIT * 1.07], [6.4, 862, 476, FIT * 1.09]];
const K_WELL1 = [[8.0, 489, 300, 1.55], [9.6, 489, 470, 1.62], [11.6, 489, 600, 1.62], [15.0, 489, 1330, 1.55], [16.6, 489, 1290, 3.1], [18.0, 489, 1290, 3.15]];
const K_EXPL = [[20.0, 836, 478, FIT], [25.2, 836, 482, FIT * 1.05], [28.6, 640, 486, FIT * 1.32], [29.4, 600, 485, 1.80]];
const K_PUMP = [[30.6, 788, 484, 1.184], [32.4, 640, 484, 1.9], [34.4, 640, 484, 1.9], [37.0, 1080, 484, 1.9], [38.2, 830, 484, 2.3],
  [41.8, 830, 484, 2.3], [44.4, 918, 484, FIT], [45.0, 918, 484, FIT]];
function camDrive(T) { return T <= 6.4 ? keyCam(K_DRIVE, T) : camUnmap(camWell(T), MAP.DW); }
function camWell(T) {
  if (T < 8.0) {   // from the drive picture's last view to the well's first
    const a = camMap(keyCam(K_DRIVE, 6.4), MAP.DW), b = keyCam(K_WELL1, 8.0);
    return camLerp(a, b, ease((T - 6.4) / 1.6));
  }
  if (T < 18.0) return keyCam(K_WELL1, T);
  if (T < 20.0) return camUnmap(camExpl(T), MAP.WX);
  if (T < 45.0) return camUnmap(camPump(T), MAP.OW);
  if (T < 47.0) {   // from the pump lying down back to the well, upright
    const a = camMap(keyCam(K_PUMP, 45), MAP.OW), b = { cx: 489, cy: 1200, s: 2.6, r: 0 };
    return camLerp(a, b, ease((T - 45) / 2));
  }
  if (T < 48.0) return camLerp({ cx: 489, cy: 1200, s: 2.6 }, { cx: 489, cy: tubLevel(48) + 60, s: 2.4 }, ease(T - 47));
  if (T < 53.2) return { cx: 489, cy: tubLevel(T) + 60, s: 2.4, r: 0 };
  return keyCam([[53.2, 489, tubLevel(53.2) + 60, 2.4], [54.4, 600, 300, 2.3], [56.6, 640, 296, 2.2], [58.6, 470, 836, 1080 / 1672], [60, 470, 836, 1080 / 1672]], T);
}
function camExpl(T) {
  if (T < 20.0) { const a = camMap(keyCam(K_WELL1, 18), MAP.WX), b = keyCam(K_EXPL, 20); return camLerp(a, b, ease((T - 18) / 2)); }
  if (T < 29.4) return keyCam(K_EXPL, T);
  return camUnmap(camPump(T), MAP.XO);
}
function camPump(T) {
  if (T < 29.4) return camMap(camExpl(T), MAP.XO);
  if (T < 30.6) { const a = camMap(keyCam(K_EXPL, 29.4), MAP.XO), b = keyCam(K_PUMP, 30.6); return camLerp(a, b, ease((T - 29.4) / 1.2)); }
  if (T < 45.0) return keyCam(K_PUMP, T);
  return camUnmap(camWell(T), MAP.OW);
}

// ---------- region shaders in picture px (an offscreen buffer at some px per picture px) ----------
const RSHB = {};
function regionShader(key, box, sc, fn) {
  const w = Math.ceil((box[2] - box[0]) * sc), h = Math.ceil((box[3] - box[1]) * sc);
  if (!RSHB[key]) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); RSHB[key] = { c, g, im: g.createImageData(w, h) }; }
  const B = RSHB[key], d = B.im.data;
  for (let py = 0, i = 0; py < h; py++) {
    const y = box[1] + (py + .5) / sc;
    for (let px = 0; px < w; px++, i += 4) {
      const a = fn(box[0] + (px + .5) / sc, y);
      if (a <= 0) { d[i + 3] = 0; continue; }
      d[i] = PR; d[i + 1] = PG; d[i + 2] = PB; d[i + 3] = 255 * Math.min(1, a);
    }
  }
  B.g.putImageData(B.im, 0, 0); return B.c;
}
function visible(cam, box, w = W, h = H) {   // does the box show on screen (rough: by the camera's reach)
  const rr = Math.hypot(w, h) / 2 / cam.s;
  return box[2] > cam.cx - rr && box[0] < cam.cx + rr && box[3] > cam.cy - rr && box[1] < cam.cy + rr;
}
function samp(P, x, y, sc = 2) {   // a picture's pixel at picture px (nearest, 2x data)
  const ix = clamp(Math.floor(x * sc), 0, P.w - 1), iy = clamp(Math.floor(y * sc), 0, P.h - 1), i = (iy * P.w + ix) * 4;
  PR = P.d[i]; PG = P.d[i + 1]; PB = P.d[i + 2];
}

// ---------- a turning arrow round a rod (an ellipse seen from the side; its front half runs right to left) ----------
function turnArrow(g, x, y, rx, ry, a, T, lw = 2.2) {
  if (a <= 0) return;
  const ph = theta(T) * .5;
  g.save(); g.globalAlpha = a; g.lineCap = 'round';
  // the back half, faint, behind the rod (drawn first; the rod is in the picture)
  g.strokeStyle = 'rgba(255,183,3,.35)'; g.lineWidth = lw * .7;
  g.beginPath(); g.ellipse(x, y, rx, ry, 0, PI, TAU); g.stroke();
  g.strokeStyle = '#ffb703'; g.lineWidth = lw;
  g.setLineDash([rx * .9, rx * .35]); g.lineDashOffset = ph * rx;
  g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, PI); g.stroke(); g.setLineDash([]);
  // the head, on the left end of the front half, pointing on round the back
  const hx = x - rx * .96, hy = y + ry * .28;
  g.fillStyle = '#ffb703'; g.beginPath(); g.moveTo(hx - lw * 1.6, hy - ry * .9); g.lineTo(hx - lw * 2.4, hy + lw * 1.6); g.lineTo(hx + lw * 2.4, hy + lw * .4); g.closePath(); g.fill();
  g.restore();
}

// ---------- scene 1: the drive on the wellhead ----------
function drawDrive(g, T, cam) {
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#1e1e21'; g.fillRect(0, 0, g.canvas.width, g.canvas.height);
  g.setTransform(...tfOf(cam, g.canvas.width, g.canvas.height));
  drawExt(g, A.drive2x, DRV.W, DRV.H);
  const a = smooth((T - 2.3) / .6) * (1 - smooth((T - 6.6) / .4));
  turnArrow(g, DRV.ROD.x, 478, 25, 7, a, T, 2.6);
  turnArrow(g, DRV.ROD.x + 2, 60, 22, 6, a * .85, T, 2.4);
}

// ---------- scenes 2 and 5: the well ----------
const RUBW = [30, 29, 28];
function drawWell(g, T, cam) {
  const gw = g.canvas.width, gh = g.canvas.height;
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#1b1b1d'; g.fillRect(0, 0, gw, gh);
  g.setTransform(...tfOf(cam, gw, gh));
  drawExt(g, A.well2x, WEL.W, WEL.H);
  const th = theta(T), lev = tubLevel(T), AX = WEL.AXIS;
  // the tubing (drawn cut open like the casing): two steel walls, the far side of its bore behind the rods; the
  // oil in it up to its level; couplings every so often
  const TB = [AX - 24, TUB_TOP - 4, AX + 24, WEL.PUMP_TOP + 6];
  if (visible(cam, TB, gw, gh)) {
    const RO = 21, RI = 17.5, flow = 40 * T;
    const cpl = y => { for (const yc of [560, 800, 1000]) if (Math.abs(y - yc) < 6) return 1 - Math.max(0, Math.abs(y - yc) - 4) / 2; return 0; };
    const cvs = regionShader('tub', TB, 2, (x, y) => {
      const dx = x - AX, ax = Math.abs(dx), kc = cpl(y), ro = RO + 3 * kc;
      if (ax > ro + .5) return 0;
      const top = clamp((y - TUB_TOP) / 4), bot = clamp((WEL.PUMP_TOP + 4 - y) / 6);
      if (ax > RI) {   // the wall's cut edge: steel, lit from the left
        const u = (ax - RI) / (ro - RI), L = (dx < 0 ? 150 : 105) + 70 * Math.sin(u * PI) + 12 * kc + 12 * (nz(x * 3, y * .4) - .5);
        PR = L; PG = L * 1.01; PB = L * 1.05; return clamp(ro + .5 - ax) * top * bot;
      }
      const rl = samp2(WRODS, AX - 6.5, y) > .5 && samp2(WRODS, AX + 6.5, y) > .5 ? 10 : 5.5;   // a coupling is wider than the rod
      const rod = ax < rl ? samp2(WRODS, x, y) * clamp((rl - ax) * 2) : 0;   // the rods and their couplings only
      if (rod > .98) return 0;
      const dep = Math.sqrt(RI * RI - dx * dx), nx = -dx / RI, lam = clamp(.35 + .55 * nx + .2);
      let r = 30 * (.5 + lam), gg = 31 * (.5 + lam), b = 34 * (.5 + lam);
      const oil = clamp((y - lev) * 2 + .5);
      if (oil > 0) {
        const n = .7 + .35 * nz((y + flow) * .25, x * 1.2) + .15 * nz((y + 1.7 * flow) * .7, x * 3 + 9);
        oilMix(r, gg, b, dep, n * (.95 + .15 * nx), oil); r = OR_; gg = OG_; b = OB_;
        if (Math.abs(y - lev) < 1.2) { r += 60; gg += 40; b += 14; }      // the surface catches the light
      }
      PR = r; PG = gg; PB = b; return (1 - rod) * top * bot;
    });
    g.drawImage(cvs, TB[0], TB[1], TB[2] - TB[0], TB[3] - TB[1]);
  }
  // the oil round the pump, between it and the casing, from the level it stands at down to the bottom; it comes in
  // from the rock through the perforations
  const AB = [WEL.CASING[0], 1176, WEL.CASING[1], WEL.BOTTOM + 1];
  const LEVA = 1182;
  if (visible(cam, AB, gw, gh)) {
    const cvs = regionShader('ann', AB, 2, (x, y) => {
      const yi = Math.round(y - WEL.PY0); let pl = -1, pr = -1;
      if (yi >= 0 && yi < WEL.PL.length) { pl = WEL.PL[yi]; pr = WEL.PR[yi]; }
      const lev = LEVA + 1.2 * Math.sin(x * .3 + T * 2.1);
      const a = clamp((y - lev) * 2 + .5) * clamp((x - WEL.CASING[0]) * 2) * clamp((WEL.CASING[1] - x) * 2) * (pl > 0 ? Math.max(clamp((pl - x) * 2 + .5), clamp((x - pr) * 2 + .5)) : 1);
      if (a <= 0) return 0;
      samp(WPX, x, y);
      const dx = x - WEL.AXIS, dep = Math.sqrt(Math.max(0, 33 * 33 - dx * dx)) * .7;
      const n = .7 + .3 * nz(x * 1.5, (y + 14 * T) * .3);
      oilMix(PR, PG, PB, dep, n, 1); PR = OR_; PG = OG_; PB = OB_;
      if (Math.abs(y - lev) < 1) { PR += 50; PG += 32; PB += 10; }
      return a;
    });
    g.drawImage(cvs, AB[0], AB[1], AB[2] - AB[0], AB[3] - AB[1]);
    perforations(g, T);
  }
  // the pump's window: the rotor turning in its stator, the cavities full of oil
  const PW = WEL.WIN;
  if (visible(cam, [PW[0], PW[1], PW[2], PW[3]], gw, gh)) {
    const Ew = 3.4, Rw = 7.6, Pw = 60, hw = (PW[2] - PW[0]) / 2, Y1 = PW[3] - 5;
    const cvs = regionShader('win', PW, 3, (x, y) => {
      const dx = x - AX, a = clamp((hw - Math.abs(dx)) * 3 - .5);
      if (a <= 0) return 0;
      const u = (PW[3] - y) / Pw;
      const xc = AX + Ew * (Math.sin(TAU * u - th) + Math.sin(th));
      // the bore behind: dark rubber, the oil in the cavities
      const dep = Math.sqrt(Math.max(0, hw * hw - dx * dx));
      oilMix(RUBW[0] * (.7 + .5 * clamp(-dx / hw + .3)), RUBW[1] * .9, RUBW[2] * .9, dep * 1.6, .8 + .3 * nz((y - 2 * Pw * th / TAU) * .4, x), 1);
      let r = OR_, gg = OG_, b = OB_;
      // the rotor, textured with the cutaway's own rotor (turning = its helix moving along)
      const v = (x - xc) / Rw, cap = clamp((Y1 - y) / Rw);
      const hv = Math.sqrt(Math.max(0, 1 - (1 - cap) * (1 - cap)));
      const aR = clamp((hv - Math.abs(v)) * Rw * 3 + .5);
      if (aR > 0) {
        sampWrap(TILE, (u - th / TAU) * TILE.w, (clamp(v, -1, 1) * .99 / GEO.VMAX + 1) * .5 * TILE.h);
        const mk = markAt(v, th); if (mk > 0) { markPaint(PR, PG, PB, mk); PR = OR_; PG = OG_; PB = OB_; }
        r = lerp(r, PR * .82, aR); gg = lerp(gg, PG * .82, aR); b = lerp(b, PB * .84, aR);
      }
      PR = r; PG = gg; PB = b; return a;
    });
    g.drawImage(cvs, PW[0], PW[1], PW[2] - PW[0], PW[3] - PW[1]);
  }
  // in the oil layer: oil working through the rock towards the well
  oilInRock(g, T, cam);
  // the rotor turning, at the top of its window (while the pump is named)
  const ap = smooth((T - 15.9) / .5) * (1 - smooth((T - 17.9) / .4));
  turnArrow(g, AX, PW[1] + 9, 13, 3.6, ap, T, 1.4);
  // the rods turning (shown while they are named)
  const ar = smooth((T - 9.8) / .5) * (1 - smooth((T - 12.2) / .4));
  turnArrow(g, AX, 690, 15, 4, ar, T, 1.6); turnArrow(g, AX, 885, 15, 4, ar, T, 1.6);
  // at the top: the oil goes off along the flowline
  const af = smooth((T - 53.4) / .6) * (1 - smooth((T - 58.4) / .8));
  if (af > 0) {
    g.save(); g.globalAlpha = af; g.fillStyle = '#ffb703';
    for (let k = 0; k < 7; k++) {
      const x = WEL.FLOW_X[0] + 20 + ((k * 52 + 60 * (T - 53.4)) % 330), y = WEL.FLOW_Y, s = 4.2;
      const fa = clamp((x - WEL.FLOW_X[0] - 10) / 20) * clamp((WEL.FLOW_X[1] - 20 - x) / 30);
      g.globalAlpha = af * fa; g.beginPath(); g.moveTo(x - s, y - s); g.lineTo(x + s * .6, y); g.lineTo(x - s, y + s); g.lineTo(x - s * .4, y); g.closePath(); g.fill();
    }
    g.restore();
  }
}
function samp2(P, x, y) {   // the rods' mask at picture px
  const R0 = WEL.RODS, ix = Math.floor((x - R0[0]) * 2), iy = Math.floor((y - R0[1]) * 2);
  if (ix < 0 || iy < 0 || ix >= P.w || iy >= P.h) return 0;
  return P.d[(iy * P.w + ix) * 4] / 255;
}
const PERF = [1466, 1504, 1542, 1580, 1618];
function perforations(g, T) {
  // holes shot through the casing and the cement into the oil layer, oil running in along them
  g.save();
  for (const sg of [-1, 1]) for (const y of PERF) {
    const x0 = sg < 0 ? 405 : 575, x1 = sg < 0 ? WEL.CASING[0] + 1 : WEL.CASING[1] - 1;
    const xa = Math.min(x0, x1), xb = Math.max(x0, x1);
    const gr = g.createLinearGradient(x0, 0, x1, 0); gr.addColorStop(0, 'rgba(8,5,2,0)'); gr.addColorStop(.25, 'rgba(10,6,2,.9)'); gr.addColorStop(1, 'rgba(14,8,3,.95)');
    g.fillStyle = gr; g.beginPath(); g.ellipse((xa + xb) / 2, y, (xb - xa) / 2, 3.2, 0, 0, TAU); g.fill();
    for (let k = 0; k < 4; k++) {   // drops running in
      const f = ((T * .9 + k * .25 + (y % 7) * .13) % 1), x = lerp(x0, x1 + sg * -6, f);
      g.fillStyle = `rgba(${200 + 40 * f | 0},${110 + 40 * f | 0},30,${(.75 * Math.sin(PI * f)).toFixed(3)})`;
      g.beginPath(); g.ellipse(x, y + Math.sin(f * 9 + k) * .8, 2.6, 1.3, 0, 0, TAU); g.fill();
    }
  }
  g.restore();
}
let ROCK = [];
function oilInRock(g, T, cam) {
  if (!visible(cam, [0, WEL.OIL_TOP, WEL.W, WEL.H], g.canvas.width, g.canvas.height)) return;
  g.save();
  for (const p of ROCK) {
    const f = ((T * p.v + p.ph) % 1), x = lerp(p.x, p.sg < 0 ? 418 : 562, f * f), y = p.y + (p.ty - p.y) * f * f;
    const a = .55 * Math.sin(PI * f);
    g.fillStyle = `rgba(16,9,3,${a.toFixed(3)})`; g.beginPath(); g.ellipse(x, y, p.r * 1.3, p.r, 0, 0, TAU); g.fill();
    g.fillStyle = `rgba(255,214,150,${(a * .7).toFixed(3)})`; g.beginPath(); g.arc(x - p.r * .35, y - p.r * .35, p.r * .35, 0, TAU); g.fill();
  }
  g.restore();
}

// ---------- scene 3: the pump taken apart, then put together ----------
const T_SC0 = 25.6, T_SC1 = 28.6, T_IJ0 = 28.2, T_IJ1 = 29.0;
function drawExpl(g, T, cam) {
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#1c1c1f'; g.fillRect(0, 0, g.canvas.width, g.canvas.height);
  g.setTransform(...tfOf(cam, g.canvas.width, g.canvas.height));
  drawExt(g, A.exploded_bg2x, EXP.W, EXP.H);
  // the intake slides up against the stator
  const dI = EXP.GAP * ease((T - T_IJ0) / (T_IJ1 - T_IJ0)), IB = EXP.IB;
  if (dI > 0) { g.drawImage(A.exploded_bg2x, 4, IB[1] * 2, 2, (IB[3] - IB[1]) * 2, 0, IB[1], dI + 2, IB[3] - IB[1]); }
  g.drawImage(A.xintake, IB[0] + dI, IB[1], IB[2] - IB[0], IB[3] - IB[1]);
  // the rotor is screwed in: it turns one turn per pitch it goes in, like a screw in a nut, so its helix stands
  // still against the stator while its ends (the tip, the head with its pin) move along: the helix is drawn
  // fixed (the picture's own helix, carried on to the left a pitch at a time), between the moving tip and head
  const dR = -660 * S5((T - T_SC0) / (T_SC1 - T_SC0)), psi = -TAU * dR / EXP.PITCH;
  const RB = EXP.RB, ST = EXP.ST, WN = EXP.WINDOW, HX = EXP.HELIX[1], HC = helixStrip();
  const drawRotor = () => {
    const x0 = RB[0] + dR, x1 = HX + dR;
    // the tip: the helix cut off, its end rounded
    const xt = x0 + 22, cy = HC.cy[clamp(Math.round((xt - HC.x0) * 2), 0, HC.cy.length - 1)];
    g.save(); g.beginPath(); g.rect(xt, RB[1], x1 - xt + .5, RB[3] - RB[1]); g.ellipse(xt, cy, 12, 26, 0, PI / 2, PI * 1.5); g.clip();
    g.drawImage(HC.c, HC.x0, RB[1], HC.c.width / 2, RB[3] - RB[1]); g.restore();
    const sx = (HX - RB[0]) * 2;   // the head and its neck: rigid, they only slide
    g.drawImage(A.xrotor, sx, 0, A.xrotor.width - sx, A.xrotor.height, x1, RB[1], RB[2] - HX, RB[3] - RB[1]);
    pinPatch(g, dR, psi);
    rotorMark(g, xt, x1, psi);
  };
  g.save(); g.beginPath(); g.rect(ST[1], 0, 2000, EXP.H); g.clip(); drawRotor(); g.restore();
  if (RB[0] + dR < WN[1]) {   // seen through the stator's window, in the dark of the bore
    g.save(); g.beginPath(); g.roundRect(WN[0] + 4, 452, WN[1] - WN[0] - 8, 70, 10); g.clip();
    g.globalAlpha = .6; drawRotor(); g.restore();
  }
}
// the rotor's helix as it stands while being screwed in: the picture's own from EXP.HELIX[0] up to the head,
// and to the left of that one pitch of it, repeated; with the centre of the rotor's section for each column
let HELIXC = null;
function helixStrip() {
  if (HELIXC) return HELIXC;
  const RB = EXP.RB, [h0, h1] = EXP.HELIX, P = EXP.PITCH, x0 = RB[0] - 760, im = A.xrotor, H2 = im.height;
  const c = document.createElement('canvas'); c.width = Math.ceil((h1 - x0) * 2); c.height = H2;
  const g = c.getContext('2d');
  g.drawImage(im, (h0 - RB[0]) * 2, 0, (h1 - h0) * 2, H2, (h0 - x0) * 2, 0, (h1 - h0) * 2, H2);
  for (let k = 1; h0 - k * P + P > x0; k++)
    g.drawImage(im, (h0 - RB[0]) * 2, 0, P * 2 + 1, H2, (h0 - k * P - x0) * 2, 0, P * 2 + 1, H2);
  const d = g.getImageData(0, 0, c.width, H2).data, cy = new Float32Array(c.width);
  for (let i = 0; i < c.width; i++) {
    let a = -1, b = -1; for (let j = 0; j < H2; j++) if (d[(j * c.width + i) * 4 + 3] > 128) { if (a < 0) a = j; b = j; }
    cy[i] = a < 0 ? (i ? cy[i - 1] : EXP.AXIS) : RB[1] + (a + b) / 4;
  }
  return HELIXC = { c, x0, cy };
}
// the mark along the rotor (as markAt in main.js), drawn column by column on the helix at its own height
function rotorMark(g, xa, xb, psi) {
  const HC = helixStrip(), Rr = 22.5, w = MARKW;
  for (const a of [MARK - psi, MARK - psi + PI]) {
    const v0 = Math.sin(a - w), v1 = Math.sin(a + w), vis = clamp(-Math.cos(a) * 4);
    if (vis <= 0) continue;
    g.fillStyle = `rgba(${MARKC.join(',')},${(.85 * vis).toFixed(3)})`;
    for (let x = Math.ceil(xa * 2) / 2; x < xb; x += .5) {
      const cy = HC.cy[clamp(Math.round((x - HC.x0) * 2), 0, HC.cy.length - 1)];
      g.fillRect(x, cy + Rr * Math.min(v0, v1), .55, Rr * Math.abs(v1 - v0));
    }
  }
}
// the flat with the pin on the rotor's head, turned by psi round the head's axis (both ends of the pin)
function pinPatch(g, dR, psi) {
  const HD = EXP.HEAD, P = EXP.PIN, img = A.xpin, n = img.height, rows = P[3] - P[1];
  for (const ph0 of [0, PI]) {
    for (let j = 0; j < n; j++) {
      const y0 = P[1] + j / 2, y1 = y0 + .5;
      const p0 = Math.asin(clamp((y0 - HD.c) / HD.r, -1, 1)) + psi + ph0, p1 = Math.asin(clamp((y1 - HD.c) / HD.r, -1, 1)) + psi + ph0;
      const c0 = Math.cos(p0), c1 = Math.cos(p1); if (c0 <= 0 && c1 <= 0) continue;
      const a = HD.c + HD.r * Math.sin(p0), b = HD.c + HD.r * Math.sin(p1); if (b - a < 1e-3) continue;
      // turned towards the edge it fades into the head's own (plain, already shaded) surface
      g.globalAlpha = clamp((c0 + c1) * .9);
      g.drawImage(img, 0, j, img.width, 1, P[0] + dR, a, P[2] - P[0], b - a + .25);
    }
  }
  g.globalAlpha = 1;
}

// ---------- scene 4: inside the working pump ----------
const XSEC = 830;                    // where the cross-section is taken (cutaway px)
let CAV_ID = 0;
function drawPumpScene(g, T, cam) {
  CAVK = smooth((T - 33.4) / .8) * (1 - smooth((T - 42.2) / 1.0));
  VW = g.canvas.width; VH = g.canvas.height;
  drawPump(g, T, cam);
  // the cross-section's plane, marked on the pump
  const as = smooth((T - 37.6) / .5) * (1 - smooth((T - 42.4) / .5));
  if (as > 0) {
    g.setTransform(...tfOf(cam, VW, VH)); g.save(); g.globalAlpha = as; g.strokeStyle = '#ffffff'; g.lineWidth = 1.6 / cam.s;
    g.setLineDash([5 / cam.s, 4 / cam.s]); g.beginPath(); g.moveTo(XSEC, YA - RIN - 10); g.lineTo(XSEC, YA + RIN + 10); g.stroke(); g.setLineDash([]);
    g.fillStyle = '#ffffff'; for (const sg of [-1, 1]) { const y = YA + sg * (RIN + 14); g.beginPath(); g.moveTo(XSEC, y + sg * -4); g.lineTo(XSEC - 4, y + sg * 3); g.lineTo(XSEC + 4, y + sg * 3); g.closePath(); g.fill(); }
    g.restore(); g.setTransform(1, 0, 0, 1, 0, 0);
  }
  VW = W; VH = H;
}
// where a cavity shows in the cut (its centroid), for the caption that follows it
function cavCentroid(id, T) {
  const th = theta(T), pSide = id % 2 === 0;
  const xc = XP + LAM * (th / PI + id + (pSide ? 1 : 1)), sx = [0, 0, 0];
  for (let x = xc - 1.2 * LAM; x <= xc + 1.2 * LAM; x += 3) {
    if (x < XW0 + 4 || x > XS1 - 2) continue;
    const u = (x - XP) / LAM, al = PI * u, ca = Math.cos(al), sa = Math.sin(al), h0 = opening(ca, sa), aC = 2 * E * Math.cos(PI * u - th);
    rotorAt(x, th); const su = u - th / PI;
    for (let y = -h0; y <= h0; y += 1.5) {
      if (RK && RCX * RCX + (y - RCY) ** 2 < RR * RR) continue;
      const side = y * sa > aC; if (cavId(su, side) !== id) continue;
      sx[0] += x; sx[1] += y; sx[2]++;
    }
  }
  return sx[2] ? [sx[0] / sx[2], YA + sx[1] / sx[2]] : null;
}
function inset(c, T, a) {
  if (a <= 0) return;
  const th = theta(T), u = (XSEC - XP) / LAM, al = PI * u, aC = 2 * E * Math.cos(PI * u - th), su = u - th / PI;
  const X0 = 1640, Y0 = 842, RR_ = 168, k = RR_ / (RIN + 8);
  c.save(); c.globalAlpha = a; c.setTransform(1, 0, 0, 1, 0, 0);
  // the panel
  c.fillStyle = 'rgba(12,12,14,.82)'; c.beginPath(); c.arc(X0, Y0, RR_ + 14, 0, TAU); c.fill();
  c.strokeStyle = 'rgba(255,255,255,.12)'; c.lineWidth = 1.5; c.stroke();
  c.translate(X0, Y0);
  // the steel tube and the rubber
  let gr = c.createRadialGradient(-30, -40, 10, 0, 0, (RIN + 7) * k); gr.addColorStop(0, '#9a9ea4'); gr.addColorStop(1, '#4b4e53');
  c.fillStyle = gr; c.beginPath(); c.arc(0, 0, (RIN + 7) * k, 0, TAU); c.fill();
  c.fillStyle = '#26262a'; c.beginPath(); c.arc(0, 0, RIN * k, 0, TAU); c.fill();
  // the bore: a slot +-2E along the angle al, R wide; the rotor splits it into two cavities
  c.save(); c.rotate(al);
  c.beginPath(); c.roundRect(-(2 * E + R) * k, -R * k, 2 * (2 * E + R) * k, 2 * R * k, R * k); c.clip();
  const col = side => { const cc = CAVC[((cavId(su, side) % 4) + 4) % 4], o = [196, 104, 22]; return `rgb(${lerp(o[0], cc[0], CAVK) | 0},${lerp(o[1], cc[1], CAVK) | 0},${lerp(o[2], cc[2], CAVK) | 0})`; };
  c.fillStyle = col(false); c.fillRect(-(2 * E + R) * k - 2, -R * k - 2, (aC + 2 * E + R) * k + 2, 2 * R * k + 4);
  c.fillStyle = col(true); c.fillRect(aC * k, -R * k - 2, (2 * E + R - aC) * k + 2, 2 * R * k + 4);
  c.restore();
  // the rotor's axis goes round a small circle (radius E) one way, the rotor turns the other way about it
  c.strokeStyle = 'rgba(255,255,255,.45)'; c.lineWidth = 1.2; c.setLineDash([4, 4]); c.beginPath(); c.arc(0, 0, E * k, 0, TAU); c.stroke(); c.setLineDash([]);
  const rx = aC * Math.cos(al) * k, ry = aC * Math.sin(al) * k;
  gr = c.createRadialGradient(rx - R * k * .35, ry - R * k * .4, 2, rx, ry, R * k); gr.addColorStop(0, '#f4f6f8'); gr.addColorStop(.6, '#a9adb3'); gr.addColorStop(1, '#5d6066');
  c.fillStyle = gr; c.beginPath(); c.arc(rx, ry, R * k, 0, TAU); c.fill();
  const ox = E * Math.cos(th) * k, oy = E * Math.sin(th) * k;   // the rotor's own axis
  c.fillStyle = '#ffb703'; c.beginPath(); c.arc(ox, oy, 3.2, 0, TAU); c.fill();
  // the red lines along the rotor (markAt in main.js), cut across: they turn with it
  c.strokeStyle = `rgb(${MARKC.join(',')})`; c.lineWidth = 6; c.lineCap = 'butt';
  for (const m of [MARK - th, MARK - th + PI]) { c.beginPath(); c.arc(rx, ry, R * k - 3, m - MARKW, m + MARKW); c.stroke(); }
  c.restore();
}

// ---------- captions ----------
// a caption: a dark pill with the text; a thin line from it to the thing it names
function caption(c, T, t0, t1, text, cam, ax, ay, ox, oy, sz = 30) {
  const a = smooth((T - t0) / .35) * (1 - smooth((T - (t1 - .35)) / .35)); if (a <= 0) return;
  const [sx, sy] = cam ? toScreen(cam, ax, ay) : [ax, ay];
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = a; c.font = font(sz, 600);
  const tw = c.measureText(text).width, bw = tw + 2 * sz * .8, bh = sz * 1.9;
  const bx = clamp(sx + ox - bw / 2, 30, W - 30 - bw), by = clamp(sy + oy - bh / 2 + (1 - a) * 8, 30, H - 30 - bh);
  // the line, from the box's nearest edge to the point
  const ex = clamp(sx, bx + 14, bx + bw - 14), ey = sy < by ? by : sy > by + bh ? by + bh : by + bh / 2;
  if (Math.hypot(ex - sx, ey - sy) > 8) {
    c.strokeStyle = 'rgba(255,183,3,.95)'; c.lineWidth = 2; c.beginPath(); c.moveTo(ex, ey); c.lineTo(lerp(ex, sx, a), lerp(ey, sy, a)); c.stroke();
    c.fillStyle = '#ffb703'; c.strokeStyle = 'rgba(0,0,0,.6)'; c.lineWidth = 2; c.beginPath(); c.arc(sx, sy, 5 * a, 0, TAU); c.stroke(); c.fill();
  }
  c.fillStyle = 'rgba(12,12,14,.8)'; c.beginPath(); c.roundRect(bx, by, bw, bh, bh / 2); c.fill();
  c.fillStyle = '#ffb703'; c.beginPath(); c.arc(bx + sz * .55, by + bh / 2, sz * .14, 0, TAU); c.fill();
  c.fillStyle = '#fff'; c.textBaseline = 'middle'; c.fillText(text, bx + sz * .95, by + bh / 2 + 1);
  c.restore();
}
function captions(c, T) {
  const cd = T < 8 ? camDrive(T) : null, cw = camWell(T), cx = camExpl(T), cp = camPump(T);
  // the drive
  if (T < 7) {
    caption(c, T, 1.0, 6.3, 'Drive: electric motor and gearbox', cd, 700, 250, -260, -170);
    caption(c, T, 2.7, 6.3, 'Turns the rod string', cd, DRV.ROD.x, 478, 330, -40);
    caption(c, T, 3.9, 6.3, 'Wellhead', cd, 910, 682, 320, 120);
  }
  // down the well
  if (T > 8 && T < 18.2) {
    caption(c, T, 8.7, 12.1, 'Casing', cw, 450, 600, -360, -80);
    caption(c, T, 9.3, 12.1, 'Tubing: the production pipe', cw, 468, 650, -360, 70);
    caption(c, T, 9.9, 12.1, 'The rods turn', cw, 495, 690, 340, 20);
    caption(c, T, 13.6, 16.5, 'Oil-bearing rock', cw, 250, 1560, -40, -150);
    caption(c, T, 14.2, 16.5, 'Oil flows into the well', cw, 420, 1542, 360, 150);
    caption(c, T, 15.6, 18.1, 'Progressing cavity pump', cw, 506, 1240, 360, -40, 34);
  }
  // the pump apart
  if (T > 20 && T < 29.6) {
    caption(c, T, 20.4, 25.2, 'Intake screen', cx, 170, 452, 0, -170);
    caption(c, T, 21.0, 25.2, 'Stator: rubber lining', cx, 860, 470, -40, -190);
    caption(c, T, 21.6, 25.2, 'Rotor: steel helix', cx, 1300, 470, 0, 180);
    caption(c, T, 25.8, 28.9, 'The rotor screws into the stator', cx, 1500 - 660 * S5((T - T_SC0) / (T_SC1 - T_SC0)), 470, 0, 180);
  }
  // inside
  if (T > 30.4 && T < 45.2) {
    caption(c, T, 30.9, 34.0, 'The rotor turns', cp, 560, YA + 6, 0, 210);
    caption(c, T, 31.3, 34.0, 'Stator: rubber', cp, 760, YA - 34, 120, -200);
    if (T > 34.2 && T < 37.6) { const q = cavCentroid(CAV_ID, T); if (q) caption(c, T, 34.4, 37.4, 'A cavity of oil moves up', cp, q[0], q[1], 0, -230); }
    inset(c, T, smooth((T - 37.8) / .5) * (1 - smooth((T - 42.4) / .5)));
    caption(c, T, 37.9, 42.6, 'Cross-section', null, 1290, 842, 0, 0, 28);
    caption(c, T, 38.3, 42.6, 'The rotor rolls round inside the stator', cp, XSEC, YA + RIN + 16, -380, 250);
    caption(c, T, 42.4, 45.0, 'Oil goes on into the tubing', cp, 1560, 462, -120, -200);
  }
  // up to the surface
  if (T > 47.5) {
    caption(c, T, 48.2, 52.8, 'Oil rises up the tubing', cw, 489, Math.max(tubLevel(T), TUB_TOP), 360, 0);
    caption(c, T, 54.2, 57.4, 'Oil leaves along the flowline', cw, 720, WEL.FLOW_Y, 0, -150);
    const cf = smooth((T - 58.0) / .5);
    if (cf > 0) {
      caption(c, T, 58.0, 60.5, 'Drive', cw, 420, 80, -260, 0, 24);
      caption(c, T, 58.15, 60.5, 'Rods in the tubing', cw, 489, 700, 260, 0, 24);
      caption(c, T, 58.3, 60.5, 'Pump', cw, 505, 1260, 260, 0, 24);
      caption(c, T, 58.45, 60.5, 'Oil-bearing rock', cw, 250, 1560, -260, 0, 24);
    }
  }
}

// ---------- the frame ----------
// which pictures show when: [draw, camera, in (start, end of the dissolve in), out (start, end of being drawn)]
const SCENES = [
  [drawDrive, camDrive, [-1, -1], 7.7],
  [drawWell, camWell, [6.7, 7.7], 19.5],
  [drawExpl, camExpl, [18.5, 19.5], 30.4],
  [drawPumpScene, camPump, [29.6, 30.4], 46.4],
  [drawWell, camWell, [45.4, 46.4], 99],
];
function drawScene(g, j, T) {
  const [fn, camF] = SCENES[j], cam = camF(T);
  if (fn === drawPumpScene && Math.abs(cam.r || 0) > 1e-4) {
    // turned: draw it upright on a big square canvas, then turn that onto the frame
    const D = OFF.width; fn(OFFX, T, { cx: cam.cx, cy: cam.cy, s: cam.s, r: 0 });
    g.setTransform(1, 0, 0, 1, 0, 0); g.save(); g.translate(W / 2, H / 2); g.rotate(cam.r); g.drawImage(OFF, -D / 2, -D / 2); g.restore();
    return;
  }
  fn(g, T, cam);
}
function renderFrame(T) {
  T = clamp(T, 0, TOTAL - 1e-3);
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.filter = 'none';
  const on = [];
  SCENES.forEach((s, j) => { if (T >= s[2][0] && T < s[3]) on.push([j, s[2][0] < 0 ? 1 : smooth((T - s[2][0]) / (s[2][1] - s[2][0]))]); });
  on.forEach(([j, a], n) => {
    if (n === 0) { drawScene(ctx, j, T); return; }
    SCNX.setTransform(1, 0, 0, 1, 0, 0); SCNX.clearRect(0, 0, W, H); drawScene(SCNX, j, T);
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = a; ctx.drawImage(SCN, 0, 0); ctx.globalAlpha = 1;
  });
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const v = ctx.createRadialGradient(W / 2, H / 2, H * .42, W / 2, H / 2, H * 1.05); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.3)');
  ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = .035; ctx.globalCompositeOperation = 'overlay'; ctx.drawImage(grain[Math.floor(T * 24) % grain.length], 0, 0, W, H);
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  captions(ctx, T);
  const f = Math.max(1 - clamp(T / .8), clamp((T - (TOTAL - 1.0)) / 1.0)); if (f > 0) { ctx.fillStyle = `rgba(0,0,0,${f})`; ctx.fillRect(0, 0, W, H); }
}

// ---------- set-up ----------
async function init() {
  cv = document.getElementById('cv'); ctx = cv.getContext('2d'); ctx.imageSmoothingQuality = 'high';
  await Promise.all([initPump(), ...['drive2x', 'well2x', 'exploded_bg2x', 'xrotor', 'xpin', 'xintake', 'wellrods'].map(k => load(k, 'assets/' + k + '.png')),
    ...[500, 600, 700].map(w => document.fonts.load(font(30, w), 'Aa Аа'))]);
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; return [c, x]; };
  [SCN, SCNX] = mk(W, H); [OFF, OFFX] = mk(2240, 2240);
  WPX = pixels(A.well2x); WRODS = pixels(A.wellrods);
  for (let i = 0; i < 4; i++) { const g = document.createElement('canvas'); g.width = 480; g.height = 270; const gx = g.getContext('2d'), im = gx.createImageData(480, 270), Rn = rng(90 + i); for (let p = 0; p < im.data.length; p += 4) { const v = Rn() * 255; im.data[p] = im.data[p + 1] = im.data[p + 2] = v; im.data[p + 3] = 255; } gx.putImageData(im, 0, 0); grain.push(g); }
  const Rn = rng(5);
  for (let k = 0; k < 140; k++) {
    const sg = Rn() < .5 ? -1 : 1, y = WEL.OIL_TOP + 14 + Rn() * (WEL.BOTTOM - WEL.OIL_TOP - 10);
    ROCK.push({ sg, x: sg < 0 ? 60 + Rn() * 340 : 580 + Rn() * 300, y, ty: PERF[Math.floor(Rn() * PERF.length)], v: .05 + Rn() * .08, ph: Rn(), r: .9 + Rn() * 1.4 });
  }
  // the cavity the caption follows: the one on the near-window side round x 560 when it appears
  { const th = theta(34.4), su = (560 - XP) / LAM - th / PI; CAV_ID = 2 * Math.floor(su / 2); }
  window.READY = true;
  return { total: TOTAL, scenes: [{ cues: [] }], timing: { T_ROT, D_ROT, REV, T_SC0, T_SC1, T_IJ0, T_IJ1, PITCH: EXP.PITCH, SCREW: 660, TH_GULP: PI * (((XS1 - XP) / LAM) % 1) },
    // for the sound: the cuts between scenes [from, to], the camera's long moves, where each scene is on screen
    cuts: [[6.4, 8], [18, 20], [29.4, 30.6], [45, 47]], moves: [[11.6, 15], [28.6, 29.4], [34.4, 37], [41.8, 44.4], [53.2, 58.6]],
    spans: { drive: [0, 7.2], well: [7.2, 19], expl: [19, 30], pump: [30, 46], rise: [47, 53.2], top: [53.2, 60] } };
}
