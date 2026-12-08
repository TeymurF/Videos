// ---------- 1. shale, 3 km down: a raking light drifts across the rock; only the glints change ----------
const CAM_1 = [[0, 768, 512, 1.27], [7.4, 640, 522, 1.55]];
function lightBand(l, x0, y0, ang, w, a, col = '0,0,0') {   // a soft band of light across the picture, centred on (x0, y0)
  const dx = Math.cos(ang), dy = Math.sin(ang), g = l.createLinearGradient(x0 - dx * w, y0 - dy * w, x0 + dx * w, y0 + dy * w);
  g.addColorStop(0, `rgba(${col},0)`); g.addColorStop(.5, `rgba(${col},${a})`); g.addColorStop(1, `rgba(${col},0)`); return g;
}
function sceneShale(c, t) {
  clear(c, '#0b0906'); applyCam(c, camAt(CAM_1, t));
  pic(c, 'shale');
  const sp = G.shale.spec, bx = lerp(-300, 1850, t / 7.4), by = 512, ang = -.35;
  // the glints on the droplets flare as the light passes over them; the rock's mineral grains sparkle less
  let l = layerBegin(c); place(l, 'shale_spec', sp);
  l.globalCompositeOperation = 'destination-in'; l.fillStyle = lightBand(l, bx, by, ang, 420, 1); l.fillRect(0, 0, 1536, 1024);
  layerEnd(c, .95, 'lighter');
  l = layerBegin(c); place(l, 'shale_glit', sp);
  l.globalCompositeOperation = 'destination-in'; l.fillStyle = lightBand(l, bx, by, ang, 300, 1); l.fillRect(0, 0, 1536, 1024);
  layerEnd(c, .4, 'lighter');
  l = layerBegin(c); place(l, 'shale_oil', sp);
  l.globalCompositeOperation = 'destination-in'; l.fillStyle = lightBand(l, bx, by, ang, 520, 1); l.fillRect(0, 0, 1536, 1024);
  layerEnd(c, .22, 'screen');
  // the light itself: a broad, faint warm wash moving with the band
  l = layerBegin(c); l.fillStyle = lightBand(l, bx, by, ang, 700, .5, '255,226,180'); l.fillRect(0, 0, 1536, 1024);
  layerEnd(c, .18, 'soft-light');
}

// ---------- 2. the frac spread from the air ----------
const CAM_2 = [[0, 768, 520, 1.26], [2.8, 786, 505, 1.31], [6.0, 880, 452, 1.55], [9.6, 1052, 466, 1.96]];
const WIND = [.55, -.35];   // drift of smoke and dust per unit rise, picture px (to the right, away from us)
let SANDPAT = null;
function makeSandTex() {   // dry frac sand on a belt: tan with lighter and darker grains, tileable
  const n = 64, cv = document.createElement('canvas'); cv.width = cv.height = n; const g = cv.getContext('2d'), R = rng(41);
  g.fillStyle = '#c9a777'; g.fillRect(0, 0, n, n);
  for (let i = 0; i < 900; i++) { const x = R() * n, y = R() * n, r = .4 + R() * 1.1, k = R();
    g.fillStyle = k < .45 ? `rgba(240,214,170,${.5 + .4 * R()})` : k < .8 ? `rgba(150,112,70,${.35 + .4 * R()})` : `rgba(95,70,45,${.3 + .3 * R()})`;
    for (const ox of [-n, 0, n]) for (const oy of [-n, 0, n]) { g.beginPath(); g.arc(x + ox, y + oy, r, 0, TAU); g.fill(); } }
  return cv;
}
INIT_HOOKS.push(() => { SANDPAT = ctx.createPattern(makeSandTex(), 'repeat'); });
function padWater(c, t) {   // the water in the tank: small wind ripples moving across it
  const g = G.pad.water, b = regionImg('padwater', g, 2, 'pad_water'), S = srcOf('pad', [g.x, g.y, g.x + g.w, g.y + g.h]);
  runShader(b, (x, y) => {
    ns(x * .9 - t * 3.1, y * 2.6 + t * .7); let dx = SX, dy = SY;
    ns(x * .5 + t * 1.7 + 40, y * 1.6 - t * .4 + 13); dx += SX * .7; dy += SY * .7;
    samp(S, x + dx * 9, y + dy * 3.2);
    const k = 1 + dy * 2.2; OR = SR_ * k; OG = SG_ * k; OB = SB_ * k; OA = 1;
  });
  drawRegion(c, b);
}
function padConveyor(c, t) {
  const [[x0, y0], [x1, y1]] = G.pad.belt, hw = G.pad.beltW, L = Math.hypot(x1 - x0, y1 - y0), a = Math.atan2(y1 - y0, x1 - x0);
  c.save(); c.translate(x0, y0); c.rotate(a);
  // the sand riding up the belt: a slightly heaped band, its grains moving with the belt (~25 px/s here)
  const sh = (t * 26) % 64;
  SANDPAT.setTransform(new DOMMatrix([.22, 0, 0, .22, sh * .22, 0]));
  c.beginPath(); c.moveTo(4, -hw * .7); c.lineTo(L - 3, -hw * .75); c.lineTo(L - 3, hw * .75); c.lineTo(4, hw * .7); c.closePath();
  c.fillStyle = SANDPAT; c.globalAlpha = .92; c.fill();
  const gr = c.createLinearGradient(0, -hw, 0, hw); gr.addColorStop(0, 'rgba(255,240,210,.25)'); gr.addColorStop(.45, 'rgba(255,240,210,0)'); gr.addColorStop(1, 'rgba(40,25,10,.35)');
  c.fillStyle = gr; c.fill();
  c.restore(); c.globalAlpha = 1;
  // over the head pulley the sand drops into the bin
  const [[fx0, fy0], [fx1, fy1]] = G.pad.fall;
  for (let i = 0; i < 26; i++) {
    const R = rng(i * 13 + 5), q = (t * (2.6 + 1.2 * R()) + R()) % 1, yy = fy0 + (fy1 - fy0) * q, xx = fx0 + (fx1 - fx0) * q + (R() - .5) * (1.2 + 3 * q);
    c.fillStyle = R() < .5 ? 'rgba(222,190,140,.85)' : 'rgba(170,130,85,.85)'; c.fillRect(xx - .5, yy - 1.5, 1.1, 3 + 3 * q);
  }
  for (let i = 0; i < 10; i++) {   // dust off the impact
    const R = rng(i * 7 + 300), q = (t * (.35 + .25 * R()) + R()) % 1;
    glow(c, fx1 + (R() - .3) * 8 + WIND[0] * 20 * q, fy1 - 3 + WIND[1] * 20 * q - 6 * q, 3 + 7 * q, 'rgba(225,200,160,1)', .16 * Math.sin(Math.PI * q));
  }
}
// heat shimmer and a faint exhaust haze over each of the 16 engines
const PLUME_H = 70;
function plumeW(x, y) {
  let s = 0;
  for (const [sx, sy] of G.pad.exh) {
    const h = sy - y; if (h < -2 || h > PLUME_H) continue;
    const cx = sx + WIND[0] / -WIND[1] * Math.max(h, 0) * .55, w = 2.5 + .22 * Math.max(h, 0), d = (x - cx) / w;
    if (d * d > 9) continue;
    s += Math.exp(-d * d) * Math.exp(-Math.max(h, 0) / 32) * clamp((h + 2) / 4);
  }
  return Math.min(1, s);
}
function padHaze(c, t, a = 1) {
  if (a <= 0) return;
  const b = regionW('padhaze', [470, 225, 1170, 525], 1.5, plumeW), S = srcOf('pad', [470, 225, 1170, 525]);
  runShaderW(b, (x, y) => {
    ns(x * .7 + t * 1.3, y * .7 + t * 6); const dx = SX, dy = SY;
    samp(S, x + dx * 3.2 * WT, y + dy * 3.2 * WT);
    const k = .16 * WT; OR = lerp(SR_, 205, k); OG = lerp(SG_, 198, k); OB = lerp(SB_, 190, k); OA = Math.min(1, WT * 2.2) * a;
  });
  drawRegion(c, b);
}
function padSmoke(c, t, a = 1) {
  if (a <= 0) return;
  for (let k = 0; k < G.pad.exh.length; k++) {
    const [sx, sy] = G.pad.exh[k];
    for (let i = 0; i < 7; i++) {
      const R = rng(k * 31 + i), q = (t * (.32 + .1 * R()) + R()) % 1, h = q * PLUME_H * 1.1;
      glow(c, sx + WIND[0] / -WIND[1] * h * .55 + (R() - .5) * 4, sy - h, 3 + .32 * h, 'rgba(120,112,104,1)', a * .09 * Math.sin(Math.PI * q) * (1 - q * .5));
    }
  }
}
function padWire(c) {   // the wireline from the drum in the truck, round the bottom sheave and up to the top sheave
  const p = G.pad.wire; c.strokeStyle = 'rgba(30,30,34,.85)'; c.lineWidth = .7;
  c.beginPath(); c.moveTo(p[0][0], p[0][1]); c.quadraticCurveTo((p[0][0] + p[1][0]) / 2, p[1][1] - 6, p[1][0], p[1][1]); c.lineTo(p[2][0], p[2][1]); c.stroke();
}
function scenePad(c, t, cm, idle = 0) {   // idle: 0 pumping, 1 the pumps stopped (scene 10)
  clear(c, '#bcd3ea'); applyCam(c, cm);
  pic(c, 'pad');
  padWater(c, t);
  if (idle < 1) padConveyor(c, t);
  padHaze(c, t, 1 - idle); padSmoke(c, t, 1 - idle);
  padWire(c);
}
function scene_pad(c, t) { scenePad(c, t, camAt(CAM_2, t)); }
function labels_pad(c, t, T) {
  labels(c, T, [[10.6, 14.6, 690, 330, 40, -120, '16 pumps'], [13.2, 16.6, 1395, 506, -30, -150, 'One well at a time']]);
}
