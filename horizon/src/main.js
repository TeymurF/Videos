// Deepwater Horizon film: the timeline. Eight scenes, cross-faded, with captions, the depth gauge,
// the clock of the night of 20 April 2010 and the data panels laid over them.
const FILM = 84.5;
const SCN = [['A', 0, 10.6], ['B', 10.6, 33.9], ['C', 33.9, 46.4], ['D', 46.4, 54.4], ['E', 54.4, 61.8], ['F', 61.8, 69.0], ['G', 69.0, 76.0], ['H', 76.0, FILM]];
const XF = [.7, .6, .5, .5, .6, .6, .8];   // cross-fade length at each boundary
CAPS = [
  [4.4, 10.2, '', 'Macondo well, Gulf of Mexico: 1,522 m of water, 5,596 m below sea level'],
  [11.3, 18.7, '', 'The cement at the bottom of the well is weak: channels and voids'],
  [19.3, 23.2, '!', 'Negative pressure test: the well is leaking, but the result is accepted'],
  [23.5, 26.3, '', 'Heavy mud is swapped for seawater: less weight holds the well back'],
  [26.6, 33.6, '!', '20:52 – oil and gas flow into the well, unnoticed for almost 50 minutes'],
  [34.3, 40.2, '', '21:40 – mud erupts on the rig floor; the annular, then the pipe rams close'],
  [40.6, 46.1, '!', 'Gas is already in the riser; the pressure buckles the drill pipe'],
  [46.9, 49.7, '', '21:49 – the gas cloud reaches the engines'],
  [50.1, 54.2, '!', 'Explosion: 11 killed, 115 escape'],
  [54.9, 61.5, '!', 'The blind shear rams close on the off-centre pipe and can’t seal it'],
  [62.2, 68.8, '', 'The rig sinks on 22 April; for 87 days oil flows into the Gulf'],
  [69.5, 75.7, '', '15 July: a capping stack is closed on the well; the flow stops'],
];

function drawScene(c, i, T) {
  const id = SCN[i][0];
  if (id === 'A') sceneCalm(c, T, camAt(CAM_A, T));
  else if (id === 'B') sceneWell(c, T);
  else if (id === 'C') sceneBOP(c, T, CAM_C);
  else if (id === 'D') { if (T < T_BOOM) sceneNight(c, T); else sceneFire(c, T); flashFX(c, T); }
  else if (id === 'E') sceneBOP(c, T, CAM_E);
  else if (id === 'F') sceneSlick(c, T);
  else if (id === 'G') sceneCap(c, T);
  else sceneEnd(c, T);
  c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.filter = 'none';
  if (id === 'B') labels(c, T, LABELS_B);
  if (id === 'C' || id === 'E') labels(c, T, LABELS_C);
  if (id === 'G') snow(c, T, .5);
}
function blendIn(j, T, a) {
  if (a <= .002) return;
  drawScene(scrx, j, T);
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = a; ctx.drawImage(scr, 0, 0); ctx.globalAlpha = 1;
}

// ---------- overlays ----------
let CAM_A_END = null;
function depthPanel(c, T) {
  const a = win(T, 4.2, 13.2, .4); if (a <= 0) return;
  if (!CAM_A_END) CAM_A_END = camAt(CAM_A, 10.3).cy;
  const d = T < 10.3 ? 1522 * clamp((camAt(CAM_A, T).cy - 400) / (CAM_A_END - 400)) : lerp(1522, 5596, smooth((T - 10.3) / 1.5));
  const tag = T > 11.5 ? 'BOTTOM OF THE WELL' : d > 1490 && T < 10.4 ? 'SEABED' : '';
  c.save(); c.globalAlpha = a; panel(c, 70, 70, 400, 150, 1);
  c.fillStyle = '#cfd8e6'; c.font = font(22, 700); c.fillText('DEPTH', 96, 108);
  if (tag) { c.fillStyle = '#ffb703'; c.textAlign = 'right'; c.fillText(tag, 444, 108); c.textAlign = 'left'; }
  c.fillStyle = '#fff'; c.font = font(54, 700); c.fillText(`${Math.round(d).toLocaleString('en-US')} m`, 96, 168);
  c.fillStyle = '#9fb0c8'; c.font = font(22, 600); c.fillText('below sea level', 96, 202);
  c.restore();
}
function clockMin(T) {   // minutes after midnight on the badge
  if (T < 30.9) return 1252;                                                // 20:52
  if (T < 33.9) return lerp(1252, 1300, smooth((T - 30.9) / 2.7));          // ... unnoticed ... 21:40
  if (T < T_ANN) return 1300;
  if (T < T_RAM - .7) return 1301;                                          // 21:41 annular
  if (T < 46.3) return lerp(1301, 1307, smooth((T - (T_RAM - .7)) / .7));   // 21:47 pipe rams
  return lerp(1307, 1309, smooth((T - 46.3) / .9));                         // 21:49, as the narration says it
}
function clockBadge(c, T) {
  const a = win(T, 26.5, 54.3, .4); if (a <= 0) return;
  const m = Math.floor(clockMin(T) + 1e-6), red = T > T_ERUPT, p = n => String(n).padStart(2, '0');
  c.save(); c.globalAlpha = a; panel(c, 70, 70, 290, 136, 1, red);
  c.fillStyle = red ? '#ff9a8a' : '#ffb703'; c.font = font(22, 700); c.fillText('20 APRIL 2010', 96, 108);
  c.fillStyle = '#fff'; c.font = font(60, 700); c.fillText(`${p(Math.floor(m / 60))}:${p(m % 60)}`, 96, 178);
  c.restore();
}
function overlays(c, T) {
  c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
  negTest(c, T); kickInset(c, T); slickInset(c, T); capInset(c, T);
  depthPanel(c, T); clockBadge(c, T);
  titleA(c, T); caption(c, T);
}
function postFX(c, T) {
  c.setTransform(1, 0, 0, 1, 0, 0);
  const v = c.createRadialGradient(W / 2, H / 2, H * .45, W / 2, H / 2, H * 1.05); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.36)');
  c.fillStyle = v; c.fillRect(0, 0, W, H);
  c.globalAlpha = .04; c.globalCompositeOperation = 'overlay'; c.drawImage(grain[Math.floor(T * 24) % grain.length], 0, 0, W, H); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
  const f = Math.max(1 - lin(T, 0, .6), lin(T, FILM - 1.0, 1.0)); if (f > 0) { c.fillStyle = `rgba(0,0,0,${f})`; c.fillRect(0, 0, W, H); }
}
function renderFrame(T) {
  T = clamp(T, 0, FILM - 1e-3);
  let i = SCN.findIndex(s => T < s[2]); if (i < 0) i = SCN.length - 1;
  drawScene(ctx, i, T);
  if (i > 0) { const b = SCN[i][1], h = XF[i - 1] / 2; if (T < b + h) blendIn(i - 1, T, 1 - smooth((T - (b - h)) / (2 * h))); }
  if (i < SCN.length - 1) { const b = SCN[i][2], h = XF[i] / 2; if (T > b - h) blendIn(i + 1, T, smooth((T - (b - h)) / (2 * h))); }
  overlays(ctx, T); postFX(ctx, T);
}

// ---------- set-up ----------
function makeOil() {   // oil and gas streaming up: dark brown with amber and white (gas) streaks, tileable in y
  const w = 96, h = 512, cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d'), R = rng(77);
  g.fillStyle = '#2a170a'; g.fillRect(0, 0, w, h); g.lineCap = 'round';
  for (let i = 0; i < 170; i++) {
    const x = R() * w, y = R() * h, L = 20 + R() * 120, k = R(), dx = (R() - .5) * 4, lw = 1 + R() * 3;
    g.strokeStyle = k < .45 ? `rgba(150,95,40,${.2 + .3 * R()})` : k < .7 ? `rgba(225,235,240,${.12 + .2 * R()})` : `rgba(10,5,2,${.3 + .3 * R()})`; g.lineWidth = lw;
    for (const o of [-h, 0, h]) { g.beginPath(); g.moveTo(x, y + o); g.lineTo(x + dx, y + o + L); g.stroke(); }
  }
  return cv;
}
const load = (k, src) => new Promise((res, rej) => { const i = new Image(); i.onload = () => { A[k] = i; res(); }; i.onerror = () => rej(new Error('missing ' + src)); i.src = src; });
async function init() {
  const cv = document.getElementById('cv'); ctx = cv.getContext('2d'); ctx.imageSmoothingQuality = 'high';
  const keys = [['calm', 'calm2x.png'], ['calm_night', 'calm_night2x.png'], ['well', 'well2x.png'], ['cut', 'cut2x.png'], ['fire', 'fire2x.png'], ['slick', 'slick2x.png'], ['cap', 'cap2x.png']];
  for (const k of ['rov_calm', 'vessel', 'well_l', 'well_r', 'flap0', 'flap1', 'sw_tex', 'mud_tex', 'ann_tex', 'cut_l', 'cut_r', 'pipe_strip', 'rov_cut', 'fire_struct',
    'lifeboat0', 'lifeboat1', 'lifeboat2', 'sboat0', 'sboat1', 'sboat2', 'cap_l', 'cap_r', 'cap_stack', 'rov_capL', 'rov_capL_beam', 'rov_capR', 'caustic', 'turb']) keys.push([k, k + '.png']);
  for (const r of ['pL', 'pR', 'sL', 'sR']) keys.push([r + '_block', r + '_block.png'], [r + '_rod', r + '_rod.png']);
  await Promise.all(keys.map(([k, f]) => load(k, 'assets/' + f)).concat([500, 600, 700].map(w => document.fonts.load(font(30, w), 'Aa'))));
  const mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; return [c, x]; };
  [lay, layx] = mk(); [scr, scrx] = mk();
  PAT.caustic = ctx.createPattern(A.caustic, 'repeat'); PAT.mud = ctx.createPattern(A.mud_tex, 'repeat'); PAT.sw = ctx.createPattern(A.sw_tex, 'repeat');
  PAT.ann = ctx.createPattern(A.ann_tex, 'repeat'); PAT.oil = ctx.createPattern(makeOil(), 'repeat');
  PUFF = makePuff(); makeOilPuffs(); initNoise();
  for (let i = 0; i < 4; i++) { const g = document.createElement('canvas'); g.width = 480; g.height = 270; const gx = g.getContext('2d'), im = gx.createImageData(480, 270), R = rng(90 + i); for (let p = 0; p < im.data.length; p += 4) { const v = R() * 255; im.data[p] = im.data[p + 1] = im.data[p + 2] = v; im.data[p + 3] = 255; } gx.putImageData(im, 0, 0); grain.push(g); }
  window.READY = true;
  return {
    total: FILM, scenes: [{ cues: CAPS.map(([a, b, n, s]) => ({ start: a, end: b, text: s })) }], bounds: SCN,
    tl: { disp: T_DISP, kick: T_KICK, erupt: T_ERUPT, ann: T_ANN, ram: T_RAM, buckle: T_BUCKLE, gas: T_GAS, boom: T_BOOM, shear: T_SHEAR, cap0: T_CAP0, land: T_LAND, valve: T_VALVE, end: T_H },
  };
}
