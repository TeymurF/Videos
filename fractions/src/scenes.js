// The film: crude oil comes up at a pumpjack -> what it is made of -> a lab distillation (one flask heated step by
// step: gas, gasoline, kerosene, diesel come off in turn, the residue stays) -> the refinery does the same without
// stopping: the furnace, the column (sorted by height), the products. Short English captions, no voice.
// Deterministic: renderFrame(T) draws any moment.
const TOTAL = 42;
let ctx, cv, grain = [], SCN = null, SCNX = null;

// ---------- scene 1: the pumpjack ----------
const FIT_PJ = W / PJ.W;
const K_PJ = [[0, 836, 470, FIT_PJ * 1.02], [3.4, 830, 476, FIT_PJ * 1.08], [7.4, 1200, 620, FIT_PJ * 1.8]];
const camPJ = T => keyCam(K_PJ, T);

// ---------- scene 2: the flask, and into the oil: the molecules ----------
const FIT_FL = W / FL.W;
const K_FL = [[6.9, 836, 470, FIT_FL * 1.0], [9.4, 834, 500, FIT_FL * 1.12], [10.7, 831, 660, FIT_FL * 6], [13.6, 831, 660, FIT_FL * 6.4], [14.6, 831, 563, FIT_FL * 1.1]];
const camFl = T => keyCam(K_FL, T);
let ML_END = 0;   // the long molecule's end carbon the label points at

// ---------- scene 3: the lab distillation ----------
// it starts as the flask picture's camera, mapped onto the lab's flask (the two round flasks matched)
const M_FL_LAB = { CA: FL.C, CB: LAB.FL_C, k: LAB.FL_R / FL.R };
const K_LAB = [[14.6, LAB.FL_C[0], LAB.FL_C[1], FIT_FL * 1.1 * FL.R / LAB.FL_R], [15.8, 590, 420, 1.9], [17.0, 590, 420, 1.9], [18.6, 1060, 470, 1.05], [40.5, 1072, 470, 1.05]];
const camLab = T => T < 14.6 ? camMap(camFl(T), M_FL_LAB) : keyCam(K_LAB, T);

// ---------- captions ----------
// the lab's thermometer reading: a pill with the number, its line to the top of the red column
function readout(c, T, cam) {
  const a = win(T, 16.3, 37.3, .5); if (a <= 0) return;
  const Tc = labTemp(T), [x, y0, y1] = LB.TH, top = lerp(y1, y0 + 6, clamp((Tc - 20) / 340)), [sx, sy] = toScreen(cam, x, top);
  const tx = `${Math.round(Tc)} °C`, bx = sx + 46, by = sy - 26;
  c.save(); c.globalAlpha = a; c.font = font(34, 700); const tw = c.measureText('000 °C').width + 2;
  c.strokeStyle = 'rgba(255,183,3,.95)'; c.lineWidth = 2; c.beginPath(); c.moveTo(sx + 4, sy); c.lineTo(bx, sy); c.stroke();
  c.fillStyle = '#ffb703'; c.beginPath(); c.arc(sx + 1, sy, 4, 0, TAU); c.fill();
  c.fillStyle = 'rgba(12,12,14,.82)'; c.beginPath(); c.roundRect(bx, by, tw + 42, 52, 26); c.fill();
  c.fillStyle = '#fff'; c.textBaseline = 'middle'; c.textAlign = 'right'; c.fillText(tx, bx + 21 + tw, by + 27);
  c.restore();
}
// a small two-line tag (name in the fraction's colour, the range under it), centred at sx, its bottom at sy
function tag(c, a, sx, sy, name, sub, col) {
  if (a <= 0) return;
  c.save(); c.globalAlpha = a; c.font = font(24, 700); const w1 = c.measureText(name).width; c.font = font(18, 600); const w2 = c.measureText(sub).width;
  const bw = Math.max(w1 + 26, w2) + 28, bh = 66, bx = sx - bw / 2, by = sy - bh + (1 - a) * 8;
  c.fillStyle = 'rgba(12,12,14,.82)'; c.beginPath(); c.roundRect(bx, by, bw, bh, 14); c.fill();
  c.fillStyle = rgba(col, 1); c.beginPath(); c.arc(bx + 20, by + 22, 6.5, 0, TAU); c.fill();
  c.fillStyle = '#fff'; c.textBaseline = 'middle'; c.font = font(24, 700); c.fillText(name, bx + 33, by + 23);
  c.fillStyle = 'rgba(255,255,255,.7)'; c.font = font(18, 600); c.fillText(sub, bx + 14, by + 48);
  c.restore();
}
// the colour key used all through the film: the fractions, light to heavy
function legend(c, a, y = 1004) {
  if (a <= 0) return;
  const keys = ['gas', 'gasoline', 'kerosene', 'diesel', 'heavy', 'residue'];
  c.save(); c.globalAlpha = a; c.textBaseline = 'middle';
  const ws = keys.map(k => { c.font = font(23, 700); const w1 = c.measureText(FR[k].name).width; c.font = font(19, 600); return Math.max(w1, c.measureText(FR[k].c).width) + 34; });
  const gap = 26, tot = ws.reduce((s, w) => s + w, 0) + gap * (keys.length - 1) + 230, x0 = W / 2 - tot / 2, bh = 74;
  c.fillStyle = 'rgba(12,12,14,.8)'; c.beginPath(); c.roundRect(x0 - 26, y - bh / 2 + (1 - a) * 8, tot + 52, bh, 18); c.fill();
  let x = x0; const yy = y + (1 - a) * 8;
  keys.forEach((k, i) => {
    c.fillStyle = rgba(MOLCOL[k], 1); c.beginPath(); c.arc(x + 9, yy - 12, 8, 0, TAU); c.fill();
    c.fillStyle = '#fff'; c.font = font(23, 700); c.fillText(FR[k].name, x + 26, yy - 12);
    c.fillStyle = 'rgba(255,255,255,.66)'; c.font = font(19, 600); c.fillText(FR[k].c, x + 26, yy + 16);
    x += ws[i] + gap;
  });
  // the arrow: boiling point rises to the right
  c.strokeStyle = '#ffb703'; c.fillStyle = '#ffb703'; c.lineWidth = 2.5;
  c.beginPath(); c.moveTo(x, yy - 12); c.lineTo(x + 190, yy - 12); c.stroke();
  c.beginPath(); c.moveTo(x + 200, yy - 12); c.lineTo(x + 186, yy - 19); c.lineTo(x + 186, yy - 5); c.closePath(); c.fill();
  c.font = font(19, 600); c.fillText('boiling point', x, yy + 16);
  c.restore();
}
function captions(c, T) {
  if (T > 7 && T < 15) {
    title(c, T, 7.9, 10.1, 'What is crude oil made of?', W / 2, 92, 48);
    title(c, T, 10.9, 12.7, 'A mix of hydrocarbons: carbon (C) and hydrogen (H)', W / 2, 92, 42);
    title(c, T, 12.7, 14.3, 'The bigger the molecule, the higher it boils', W / 2, 92, 42);
    const I = { cx: W / 2, cy: H / 2, s: 1, r: 0 };
    const [px, py, ps] = molAt(0, T, 1); caption(c, T, 11.1, 13.7, 'Propane, C3H8 · gas', I, px, py - ps * 1.6, -40, -130);
    const [qx, qy, qs] = molAt(1, T, ML_END); caption(c, T, 11.4, 13.7, 'C35H72 · residue', I, qx, qy + qs * 1.2, 40, 110);
    legend(c, win(T, 11.0, 14.0, .5));
  }
  if (T < 8) {
    const cp = camPJ(T);
    caption(c, T, 0.9, 3.9, 'Crude oil comes up from the well', cp, 940, 640, 330, -150);
    caption(c, T, 4.2, 7.3, 'By pipeline to the refinery', cp, 1330, 752, 40, 120);
  }
  if (T > 14 && T < 42) {
    const cl = camLab(T), B = LB.BOT;
    title(c, T, 15.4, 18.4, 'In the lab:', 1290, 842, 42);
    title(c, T, 15.5, 18.4, 'one flask, heated step by step', 1290, 898, 42);
    readout(c, T, cl);
    const st = LSTAGE, f = k => FR[st[k][0]];
    caption(c, T, st[0][1] + .1, st[0][2] + .3, `${f(0).name} (${f(0).c}) · ${f(0).t} — it does not condense`, cl, B.cx, 550, 260, -215);
    for (let k = 1; k < 4; k++) caption(c, T, st[k][1] + .1, st[k][2] - .1, `${f(k).name} (${f(k).c}) · ${f(k).t}`, cl, B.cx, 800, 330, -520);
    // what we got: the receivers in a row, the residue in the flask
    for (let k = 0; k < 3; k++) {
      const [sx, sy] = toScreen(cl, B.cx + (3 - k) * SLOT, 532), fr = FR[st[k + 1][0]];
      tag(c, win(T, 34.4 + k * .15, 38.6, .4), sx, sy, fr.name, fr.t, fr.col);
    }
    caption(c, T, 34.9, 38.6, 'Residue stays in the flask', cl, LB.FL_C[0] + 30, 610, 400, 60);
    title(c, T, 37.4, 41.4, 'At the refinery: the same, but non-stop —', W / 2, 92, 42);
    title(c, T, 37.6, 41.4, 'the fractions are sorted by height, not by time', W / 2, 148, 42);
  }
}

// ---------- the frame ----------
// which pictures show when: [draw, camera, in (start, end of the dissolve in), out (end of being drawn)]
const SCENES = [
  [drawPumpjack, camPJ, [-1, -1], 7.8],
  [drawFlask, camFl, [6.9, 7.7], 15.1],
  [drawLab, camLab, [14.3, 15.1], 99],
];
function drawScene(g, j, T) { const [fn, camF] = SCENES[j]; fn(g, T, camF(T)); }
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
  await Promise.all([initPumpjack(), initMolecules(), initLab(), ...[500, 600, 700].map(w => document.fonts.load(font(30, w), 'Aa'))]);
  [SCN, SCNX] = canvas(W, H); ML_END = molEnd(1, 1);
  for (let i = 0; i < 4; i++) { const [g, gx] = canvas(480, 270), im = gx.createImageData(480, 270), Rn = rng(90 + i); for (let p = 0; p < im.data.length; p += 4) { const v = Rn() * 255; im.data[p] = im.data[p + 1] = im.data[p + 2] = v; im.data[p + 3] = 255; } gx.putImageData(im, 0, 0); grain.push(g); }
  window.READY = true;
  return { total: TOTAL, scenes: [{ cues: [] }] };
}
