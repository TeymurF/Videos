// Hydraulic fracturing film: the timeline. Eleven shots, cross-faded, with the labels, panels and the
// treatment chart laid over them.
const FILM = 102.6;
const SCN = [['shale', 0, 7.2], ['pad', 7.2, 16.6], ['blender', 16.6, 24.4], ['pump', 24.4, 32.6], ['well', 32.6, 41.6], ['casing', 41.6, 55.5],
  ['plug', 55.5, 58.3], ['block', 58.3, 76.4], ['prop', 76.4, 83.0], ['stages', 83.0, 94.3], ['after', 94.3, FILM]];
const XF = [.8, .7, .7, .8, .8, .6, .7, .7, .8, 1.0];   // cross-fade length at each boundary
const SC = {}; for (const [k, a, b] of SCN) SC[k] = [a, b];
const local = (k, T) => T - SC[k][0];

function drawScene(c, i, T) {
  const id = SCN[i][0], t = local(id, T);
  if (id === 'shale') sceneShale(c, t);
  else if (id === 'pad') scene_pad(c, t);
  else if (id === 'blender') scene_blender(c, t);
  else if (typeof window['scene_' + id] === 'function') window['scene_' + id](c, t, T);
  else { clear(c, '#000'); }
  c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.filter = 'none';
  if (typeof window['labels_' + id] === 'function') window['labels_' + id](c, t, T);
}
function blendIn(j, T, a) {
  if (a <= .002) return;
  drawScene(scrx, j, T);
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = a; ctx.drawImage(scr, 0, 0); ctx.globalAlpha = 1;
}

// ---------- overlays ----------
// a fact panel: small title over a big value, top left
function tag(c, T, t0, t1, title, value, x = 70, y = 70) {
  const a = win(T, t0, t1, .4); if (a <= 0) return;
  c.save(); c.globalAlpha = a; c.font = font(52, 700); const w = Math.max(c.measureText(value).width, 220) + 56;
  panel(c, x, y + (1 - a) * 10, w, 136, 1);
  c.fillStyle = '#ffb703'; c.font = font(22, 700); c.textBaseline = 'alphabetic'; c.fillText(title, x + 28, y + 44 + (1 - a) * 10);
  c.fillStyle = '#fff'; c.font = font(52, 700); c.fillText(value, x + 28, y + 106 + (1 - a) * 10);
  c.restore();
}
function titleCard(c, T, t0, t1, s) {
  const a = win(T, t0, t1, .45); if (a <= 0) return;
  c.save(); c.globalAlpha = a; c.font = font(76, 700); const tw = c.measureText(s).width, x = W / 2 - tw / 2 - 48, y = 92 + (1 - a) * 12;
  panel(c, x, y, tw + 96, 120, 1);
  c.fillStyle = '#fff'; c.textBaseline = 'middle'; c.fillText(s, x + 48, y + 62); c.restore();
}
function overlays(c, T) {
  c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
  tag(c, T, 1.0, 7.0, 'SHALE', '3 km down');
  titleCard(c, T, 8.95, 11.3, 'Hydraulic fracturing');
  tag(c, T, 11.4, 16.3, 'FRAC SPREAD', '~40,000 hp');
  tag(c, T, 20.4, 24.2, 'BLENDER', 'Water + sand ≈ 99%');
  tag(c, T, 26.4, 32.3, 'DISCHARGE PRESSURE', '~9,000 psi');
  tag(c, T, 59.4, 63.6, 'PUMP RATE', '100 bbl/min');
  if (typeof overlayCharts === 'function') overlayCharts(c, T);
  caption(c, T);
}
function postFX(c, T) {
  c.setTransform(1, 0, 0, 1, 0, 0);
  const v = c.createRadialGradient(W / 2, H / 2, H * .45, W / 2, H / 2, H * 1.05); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.34)');
  c.fillStyle = v; c.fillRect(0, 0, W, H);
  c.globalAlpha = .04; c.globalCompositeOperation = 'overlay'; c.drawImage(grain[Math.floor(T * 24) % grain.length], 0, 0, W, H); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
  const f = Math.max(1 - lin(T, 0, .6), lin(T, FILM - 1.2, 1.2)); if (f > 0) { c.fillStyle = `rgba(0,0,0,${f})`; c.fillRect(0, 0, W, H); }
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
const load = (k, src) => new Promise((res, rej) => { const i = new Image(); i.onload = () => { A[k] = i; res(); }; i.onerror = () => rej(new Error('missing ' + src)); i.src = src; });
const ASSETS = ['shale_spec', 'shale_glit', 'shale_oil', 'pad_water', 'bl_stream', 'bl_hop', 'caustic', 'turb',
  'pump_bolt', 'pump_hole', 'pump_plunger', 'pump_recip', 'pump_shank', 'pump_small', 'pump_xpin', 'pump_bigend', 'pump_ball', 'pump_dspring', 'pump_sspring', 'pump_sband',
  'well_tree',
  'ts_head', 'ts_head_sh', 'ts_gun', 'ts_gun_fired', 'ts_gun_sh', 'ts_sub', 'ts_sub_sh', 'ts_set', 'ts_set_sh', 'ts_sleeve', 'ts_sleeve_sh',
  'ts_cage', 'ts_cage_in', 'ts_ball', 'ts_cable', 'ts_plug',
  ...[1, 2, 3, 4, 5, 6].flatMap(i => ['blk_w' + i, 'blk_s' + i]), 'prop_wall', 'prop_wall_oil', 'prop_oil', 'prop_grains',
  'pad_f', 'pad_fl', 'pad_flame', 'pad_tm'];
const PICS = ['shale', 'pad', 'blender', 'pump', 'well', 'casing', 'plug', 'block', 'prop', 'pad_e'];

async function init() {
  const cv = document.getElementById('cv'); ctx = cv.getContext('2d'); ctx.imageSmoothingQuality = 'high';
  const keys = PICS.map(p => [p, p + '2x.png']).concat(ASSETS.map(k => [k, k + '.png']));
  await Promise.all(keys.map(([k, f]) => load(k, 'assets/' + f)).concat([500, 600, 700].map(w => document.fonts.load(font(30, w), 'Aa'))));
  const mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; return [c, x]; };
  [lay, layx] = mk(); [scr, scrx] = mk();
  PAT.caustic = ctx.createPattern(A.caustic, 'repeat');
  initNoise();
  for (const f of INIT_HOOKS) f();
  for (let i = 0; i < 4; i++) { const g = document.createElement('canvas'); g.width = 480; g.height = 270; const gx = g.getContext('2d'), im = gx.createImageData(480, 270), R = rng(90 + i); for (let p = 0; p < im.data.length; p += 4) { const v = R() * 255; im.data[p] = im.data[p + 1] = im.data[p + 2] = v; im.data[p + 3] = 255; } gx.putImageData(im, 0, 0); grain.push(g); }
  window.READY = true;
  return { total: FILM, scenes: [{ cues: CAPS.map(([a, b, n, s]) => ({ start: a, end: b, text: s })) }], bounds: SCN, tl: TL };
}
const TL = {};
