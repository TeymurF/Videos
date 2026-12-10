// The film: crude oil comes up at a pumpjack -> what it is made of -> a lab distillation (one flask heated step by
// step: gas, gasoline, kerosene, diesel come off in turn, the residue stays) -> the refinery does the same without
// stopping: the furnace, the column (sorted by height), the products. Short English captions, no voice.
// Deterministic: renderFrame(T) draws any moment.
const TOTAL = 90;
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

// ---------- scene 4: the refinery; scene 5: the furnace ----------
const FIT_RF = W / RF.W, FIT_FU = W / FURN.W;
const K_RF = [[40.4, 836, 470, FIT_RF * 1.04], [45.2, 880, 420, FIT_RF * 1.3]];
const camRf = T => keyCam(K_RF, T);
const K_FU = [[44.4, 836, 470, FIT_FU * 1.02], [46.6, 836, 470, FIT_FU * 1.02], [48.0, 830, 560, FIT_FU * 1.55], [49.4, 900, 600, FIT_FU * 1.6], [51.2, 1300, 707, FIT_FU * 2.3]];
const camFu = T => keyCam(K_FU, T);

// ---------- scene 6: the column; scene 7: a tray ----------
const FIT_COLV = H / COL.H, FIT_TR = W / TRY.W;
const M_FU_COL = { CA: [1300, 707], CB: [175, COL.FEED], k: 40 / 45 };
const K_COL = [[51.2, 175, COL.FEED, FIT_FU * 2.3 / (40 / 45)], [52.8, 420, 1318, 1.5], [53.8, 420, 1318, 1.5], [56.2, 445, 520, 1.15], [57.4, 445, 650, 2.5]];
const K_COL2 = [[61.2, 470, 836, FIT_COLV * 1.25], [62.6, 470, 836, FIT_COLV], [70, 470, 836, FIT_COLV]];
const camCol = T => T < 51.2 ? camMap(camFu(T), M_FU_COL) : T < 59 ? keyCam(K_COL, T) : keyCam(K_COL2, T);
const K_TRY = [[56.6, 836, 470, FIT_TR * .96], [61.8, 836, 480, FIT_TR * 1.12]];
const camTry = T => keyCam(K_TRY, T);

// ---------- scene 9: the products; scene 10: the whole chain ----------
const FIT_PR = W / PR.W, FIT_OV = W / OV.W;
const K_PR = [[70.2, 836, 470, FIT_PR * 1.035], [79.4, 836, 470, FIT_PR * 1.0]];
const camPr = T => keyCam(K_PR, T);
const K_OV = [[78.6, 660, 560, FIT_OV * 1.32], [79.6, 660, 560, FIT_OV * 1.32], [83.4, 836, 470, FIT_OV], [90, 836, 470, FIT_OV]];
const camOv = T => keyCam(K_OV, T);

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
// the column's temperature at the height in the middle of the screen, on a pill at the left, pointing at the wall
function colReadout(c, T, cam, a) {
  if (a <= 0) return;
  const y = cam.cy, t = colTemp(y), [sx, sy] = toScreen(cam, COL.XL - 40, y), bx = sx - 330;
  c.save(); c.globalAlpha = a;
  c.strokeStyle = 'rgba(255,183,3,.95)'; c.lineWidth = 2; c.beginPath(); c.moveTo(bx + 200, sy); c.lineTo(sx, sy); c.stroke();
  c.fillStyle = '#ffb703'; c.beginPath(); c.arc(sx, sy, 5, 0, TAU); c.fill();
  c.fillStyle = 'rgba(12,12,14,.82)'; c.beginPath(); c.roundRect(bx, sy - 30, 200, 60, 30); c.fill();
  c.fillStyle = '#fff'; c.font = font(36, 700); c.textBaseline = 'middle'; c.textAlign = 'center'; c.fillText(`~${Math.round(t / 5) * 5} °C`, bx + 100, sy + 2);
  c.restore();
}
// one line of the column's stack: a dot at the nozzle, a line out to a pill with the fraction, its carbons and its range
function stackLabel(c, a, sx, sy, lx, f, ly = sy) {
  if (a <= 0) return;
  const F = FR[f];
  c.save(); c.globalAlpha = a;
  c.strokeStyle = rgba(F.col, .95); c.lineWidth = 2; c.beginPath(); c.moveTo(sx, sy); c.lineTo(lerp(sx, lx, a), lerp(sy, ly, a)); c.stroke();
  c.fillStyle = rgba(F.col, 1); c.strokeStyle = 'rgba(0,0,0,.6)'; c.beginPath(); c.arc(sx, sy, 5.5, 0, TAU); c.stroke(); c.fill();
  c.font = font(28, 700); const w1 = c.measureText(F.name).width; c.font = font(22, 600); const sub = `${F.c} · ${F.t}`, w2 = c.measureText(sub).width;
  const bw = w1 + w2 + 74, bh = 50, bx = lx + (1 - a) * 12;
  c.fillStyle = 'rgba(12,12,14,.84)'; c.beginPath(); c.roundRect(bx, ly - bh / 2, bw, bh, bh / 2); c.fill();
  c.fillStyle = rgba(F.col, 1); c.beginPath(); c.arc(bx + 24, ly, 8, 0, TAU); c.fill();
  c.fillStyle = '#fff'; c.textBaseline = 'middle'; c.font = font(28, 700); c.fillText(F.name, bx + 42, ly + 1);
  c.fillStyle = 'rgba(255,255,255,.7)'; c.font = font(22, 600); c.fillText(sub, bx + 54 + w1, ly + 2);
  c.restore();
}
// the temperature down the column: a bar, red (hot) at the bottom to blue (cooler) at the top
function tempBar(c, a, cam) {
  if (a <= 0) return;
  const [x, y0] = toScreen(cam, 90, 1326), [, y1] = toScreen(cam, 90, COL.TR[0]);   // ends just above the feed pipe
  c.save(); c.globalAlpha = a;
  const gr = c.createLinearGradient(0, y0, 0, y1); gr.addColorStop(0, '#e8432c'); gr.addColorStop(.5, '#f0a030'); gr.addColorStop(1, '#4aa8e8');
  c.fillStyle = gr; c.beginPath(); c.roundRect(x - 7, y1, 14, (y0 - y1) * a, 7); c.fill();
  c.fillStyle = '#fff'; c.font = font(30, 700); c.textAlign = 'right'; c.textBaseline = 'middle';
  c.fillText('~370 °C', x - 22, y0 - 10); c.fillText('~100 °C', x - 22, y1 + 4);
  c.font = font(22, 600); c.fillStyle = 'rgba(255,255,255,.7)'; c.fillText('hottest', x - 22, y0 - 44); c.fillText('coolest', x - 22, y1 + 34);
  c.restore();
}
// a product's label: its colour, its name, what it is used for (centred at sx, its bottom at sy)
function prodLabel(c, a, sx, sy, f, lines) {
  if (a <= 0) return;
  const F = FR[f];
  c.save(); c.globalAlpha = a; c.font = font(28, 700); const w1 = c.measureText(F.name).width + 26;
  c.font = font(21, 600); const w2 = Math.max(...lines.map(l => c.measureText(l).width));
  const bw = Math.max(w1, w2) + 34, bh = 54 + lines.length * 27, bx = sx - bw / 2, by = sy - bh + (1 - a) * 8;
  c.fillStyle = 'rgba(12,12,14,.82)'; c.beginPath(); c.roundRect(bx, by, bw, bh, 16); c.fill();
  const x0 = sx - w1 / 2;
  c.fillStyle = rgba(F.col, 1); c.beginPath(); c.arc(x0 + 7, by + 28, 7, 0, TAU); c.fill();
  c.strokeStyle = 'rgba(255,255,255,.45)'; c.lineWidth = 1.2; c.stroke();
  c.fillStyle = '#fff'; c.textBaseline = 'middle'; c.textAlign = 'left'; c.font = font(28, 700); c.fillText(F.name, x0 + 26, by + 29);
  c.font = font(21, 600); c.textAlign = 'center'; c.fillStyle = 'rgba(255,255,255,.8)';
  lines.forEach((l, k) => c.fillText(l, sx, by + 62 + k * 27));
  c.restore();
}
// a fraction's tag on its pipe in the overview: colour, name, boiling range (centred at sx, its bottom at sy)
function ovTag(c, a, sx, sy, f) {
  if (a <= 0) return;
  const F = FR[f];
  c.save(); c.globalAlpha = a; c.font = font(23, 700); const w1 = c.measureText(F.name).width; c.font = font(18, 600); const w2 = c.measureText(F.t).width;
  const bw = w1 + w2 + 64, bh = 40, bx = sx - bw / 2, by = sy - bh + (1 - a) * 6;
  c.fillStyle = 'rgba(12,12,14,.82)'; c.beginPath(); c.roundRect(bx, by, bw, bh, 20); c.fill();
  c.fillStyle = rgba(F.col, 1); c.beginPath(); c.arc(bx + 21, by + 20, 6.5, 0, TAU); c.fill();
  c.strokeStyle = 'rgba(255,255,255,.45)'; c.lineWidth = 1.2; c.stroke();
  c.textBaseline = 'middle'; c.textAlign = 'left'; c.fillStyle = '#fff'; c.font = font(23, 700); c.fillText(F.name, bx + 38, by + 21);
  c.font = font(18, 600); c.fillStyle = 'rgba(255,255,255,.72)'; c.fillText(F.t, bx + 50 + w1, by + 22);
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
  if (T > 40 && T < 46) caption(c, T, 41.8, 44.6, 'Distillation columns', camRf(T), 905, 300, 260, -120);
  if (T > 44 && T < 52) {
    const cf = camFu(T);
    title(c, T, 45.3, 47.2, 'The furnace heats the crude to about 370 °C', W / 2, 92, 44);
    caption(c, T, 45.6, 47.2, 'Crude in', cf, 300, 355, -40, -120);
    caption(c, T, 47.8, 50.0, 'Oil runs through the tubes over the burners', cf, 760, 537, 150, -310);
    caption(c, T, 49.4, 51.6, 'Out at ~370 °C: part liquid, part vapour', cf, 1300, 707, 120, -190);
  }
  if (T > 51 && T < 58) {
    const cc = camCol(T);
    caption(c, T, 51.8, 54.4, 'Into the column, near the bottom', cc, 250, COL.FEED, -60, -190);
    title(c, T, 52.6, 55.0, 'The vapour rises,', 420, 200, 44);
    title(c, T, 52.7, 55.0, 'the heavy liquid falls', 420, 256, 44);
    caption(c, T, 53.0, 55.0, 'Residue', cc, 470, 1446, 330, 40);
    title(c, T, 55.0, 57.4, 'Higher up, it is cooler', 420, 200, 44);
    colReadout(c, T, cc, win(T, 54.2, 57.0, .4));
  }
  if (T > 56.5 && T < 62.2) {
    const ct = camTry(T);
    title(c, T, 57.6, 61.8, 'On every tray the vapour bubbles through liquid', W / 2, 92, 44);
    caption(c, T, 58.0, 61.6, 'Bubble cap', ct, 505, 378, -150, -170);
    caption(c, T, 58.6, 61.6, 'Heavier parts condense into the liquid', ct, 640, 468, -260, 290);
    caption(c, T, 59.2, 61.6, 'Lighter parts rise on as vapour', ct, 1000, 262, 130, -50);
    caption(c, T, 59.8, 61.6, 'Over the weir, down to the tray below', ct, 1412, 640, -330, 180);
  }
  if (T > 61.5 && T < 71) {
    const cc = camCol(T), lx = 1190;
    title(c, T, 62.6, 70.4, 'Each fraction', 330, 470, 44);
    title(c, T, 62.7, 70.4, 'leaves at its own height', 330, 526, 44);
    tempBar(c, smooth((T - 62.8) / 1.2) * (1 - smooth((T - 70) / .4)), cc);
    const rows = [['gas', 822, 46], ['gasoline', 728, 422], ['kerosene', 728, 617], ['diesel', 728, 812], ['heavy', 728, 1013], ['residue', 690, 1560]];
    rows.forEach(([f, x, y], i) => { const [sx, sy] = toScreen(cc, x, y); stackLabel(c, win(T, 63.2 + i * .45, 70.4, .4), sx, sy, lx, f, Math.max(sy, 92)); });
  }
  if (T > 70.5 && T < 79.5) {
    const cp = camPr(T);
    title(c, T, 71.0, 78.7, 'What each fraction is used for', W / 2, 92, 44);
    const USES = [['Cooking and heating', '(bottled LPG)'], ['Fuel for cars'], ['Jet fuel'], ['Trucks, trains,', 'ships'],
      ['Cracked into more', 'gasoline and diesel'], ['Asphalt for roads,', 'fuel oil, lubricants']];
    PR.IT.forEach(([f, cx], i) => { const [sx, sy] = toScreen(cp, cx, PR.TOP[i] - 26); prodLabel(c, win(T, PR_T0 + i * PR_DT, 78.7, .4), sx, sy, f, USES[i]); });
  }
  if (T > 79 && T < 90) {
    const co = camOv(T);
    caption(c, T, 79.9, 85.0, 'Oil well', co, 229, 565, -150, -150);
    caption(c, T, 80.4, 85.0, 'Crude oil tank', co, 455, 600, -90, -130);
    caption(c, T, 80.9, 85.0, 'Furnace, ~370 °C', co, 735, 690, -250, -300);
    caption(c, T, 81.5, 85.0, 'Distillation column', co, 1036, 330, -550, -149);
    OV.DRAWS.forEach(([f, y], i) => { const [sx, sy] = toScreen(co, 1300, y - 12); ovTag(c, win(T, 82.6 + i * .3, 89.4, .4), sx, sy, f); });
    title(c, T, 85.4, 89.6, 'Crude oil, separated by boiling point', 560, 150, 46);
    title(c, T, 85.7, 89.6, 'gas · gasoline · kerosene · diesel · heavy gas oil · residue', 560, 206, 26, 600);
  }
}

// ---------- the frame ----------
// which pictures show when: [draw, camera, in (start, end of the dissolve in), out (end of being drawn)]
const SCENES = [
  [drawPumpjack, camPJ, [-1, -1], 7.8],
  [drawFlask, camFl, [6.9, 7.7], 15.1],
  [drawLab, camLab, [14.3, 15.1], 41.2],
  [drawRefinery, camRf, [40.4, 41.2], 45.2],
  [drawFurnace, camFu, [44.4, 45.2], 51.2],
  [drawColumn, camCol, [50.4, 51.2], 57.4],
  [drawTray, camTry, [56.6, 57.4], 62.0],
  [drawColumn, camCol, [61.2, 62.0], 71.0],
  [drawProducts, camPr, [70.2, 71.0], 79.4],
  [drawOverview, camOv, [78.6, 79.4], 99],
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
  await Promise.all([initPumpjack(), initMolecules(), initLab(), initRefinery(), initColumn(), initFinale(), ...[500, 600, 700].map(w => document.fonts.load(font(30, w), 'Aa'))]);
  [SCN, SCNX] = canvas(W, H); ML_END = molEnd(1, 1);
  for (let i = 0; i < 4; i++) { const [g, gx] = canvas(480, 270), im = gx.createImageData(480, 270), Rn = rng(90 + i); for (let p = 0; p < im.data.length; p += 4) { const v = Rn() * 255; im.data[p] = im.data[p + 1] = im.data[p + 2] = v; im.data[p + 3] = 255; } gx.putImageData(im, 0, 0); grain.push(g); }
  window.READY = true;
  // timings for the sound (audio.py): the pumpjacks' stroke reversals, the lab, the cuts and the camera moves
  const rev = (st, t0, t1) => { const out = []; let p = st(t0).al, dp = 0; for (let T = t0 + .01; T < t1; T += .01) { const a = st(T).al, d = a - p; if (dp && Math.sign(d) !== Math.sign(dp)) out.push([+T.toFixed(2), dp > 0 ? 'bottom' : 'top']); if (d) dp = d; p = a; } return out; };
  const timing = { pj: rev(pjState, 0, 8.5), ov: rev(ovState, 78, TOTAL), stages: LSTAGE, cut: CUT, swap: LT.swap, burner: [LT.on, LT.off],
    prod: [PR_T0, PR_DT], stack: [63.2, .45], tags: [82.6, .3] };
  const cuts = SCENES.filter(s => s[2][0] > 0).map(s => s[2]);
  const moves = [[9.4, 10.7], [13.6, 14.6], [16.9, 18.6], [46.6, 48.0], [49.4, 51.2], [53.8, 56.2], [79.6, 83.4]];
  return { total: TOTAL, scenes: [{ cues: [] }], timing, cuts, moves };
}
