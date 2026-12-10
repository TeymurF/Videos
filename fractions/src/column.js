// Scene 6: the distillation column (src/assets/column.webp, one side nozzle taken off by tools/prep_column.py).
// The hot crude comes in near the bottom (left nozzle). Its vapour rises through the trays (13 bubble-cap trays);
// on each tray it bubbles through liquid, the heavier part of it condenses there, and the liquid runs across the tray,
// over the weir and down the downcomer (alternately at the right and at the left) to the tray below. The column is
// hottest at the bottom (~370 C) and coolest at the top (~100 C), so each fraction gathers at its own height and is
// drawn off there: gasoline, kerosene, diesel, heavy gas oil at the side nozzles; gas leaves at the top (through the
// condenser); the residue at the bottom.
// Scene 7: one tray close up (src/assets/tray.webp).
const COL = {
  W: 941, H: 1672, PADL: 1300, PADR: 1300,   // the plate is widened by PADL / PADR (tools/prep_column.py)
  TR: [293, 385, 478, 570, 663, 757, 850, 945, 1040, 1133, 1228, 1321, 1415],   // tray decks (front edge)
  XL: 337, XR: 553,                       // the inner walls
  CAPS: [[373, 410, 445, 480, 517], [368, 405, 440, 475, 510]],   // caps on trays draining right / left
  DRAW: [['gasoline', 422], ['kerosene', 617], ['diesel', 812], ['heavy', 1013]],   // side nozzles (right)
  FEED: 1370, BOT: 1500,
};
// the column's temperature at height y (C): hottest at the bottom; the draw-offs sit where their fraction condenses
const COL_TY = [[150, 100], [422, 140], [617, 215], [812, 290], [1013, 345], [1370, 370], [1480, 372]];
function colTemp(y) {
  const A = COL_TY; if (y <= A[0][0]) return A[0][1];
  for (let i = 1; i < A.length; i++) if (y <= A[i][0]) return lerp(A[i - 1][1], A[i][1], (y - A[i - 1][0]) / (A[i][0] - A[i - 1][0]));
  return A[A.length - 1][1];
}
// what condenses (as liquid) at t C, as a colour, blended across the cuts
const CUTS2 = [[180, 'gasoline', 'kerosene'], [270, 'kerosene', 'diesel'], [340, 'diesel', 'heavy'], [368, 'heavy', 'residue']];
function liqCol(t) {
  let c = FR.gasoline.col;
  for (const [tc, f0, f1] of CUTS2) if (t > tc - 12) { const k = smooth((t - tc + 12) / 24); c = FR[f0].col.map((v, i) => lerp(v, FR[f1].col[i], k)); }
  return c;
}
const COLV = [255, 236, 210];   // vapour: a warm white

let VSPR = null;   // soft round sprite (white)
function softSprite() {
  const [c, g] = canvas(64, 64), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.5, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return c;
}
// tinted copies of the soft sprite, cached by colour
const TINT = new Map();
function tinted(col) {
  const key = col.map(v => Math.round(v / 8)).join(','); let c = TINT.get(key);
  if (!c) { const [cc, g] = canvas(64, 64); g.drawImage(VSPR, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = rgba(col, 1); g.fillRect(0, 0, 64, 64); c = cc; TINT.set(key, c); }
  return c;
}

function drawColumn(g, T, cam, opt = {}) {
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  setCam(g, cam); g.translate(-COL.PADL, 0); drawExt(g, A.col_plate, COL.W + COL.PADL + COL.PADR, COL.H); g.translate(COL.PADL, 0);
  const C = COL, R1 = rng(31);
  // ---- the bottom: the residue's pool in the dished head, slowly stirring ----
  g.save(); g.beginPath(); g.ellipse(445, 1336, 108, 136, 0, 0, PI); g.clip();
  const yp = 1428 + 1.5 * Math.sin(T * 1.3);
  let gr = g.createLinearGradient(0, yp, 0, 1474); gr.addColorStop(0, 'rgba(58,40,30,.88)'); gr.addColorStop(1, 'rgba(18,12,10,.95)');
  g.fillStyle = gr; g.fillRect(330, yp, 230, 60);
  g.strokeStyle = 'rgba(190,120,70,.5)'; g.lineWidth = 1.2; g.beginPath();
  for (let x = 336; x <= 554; x += 4) g.lineTo(x, yp + 1.2 * Math.sin(x * .09 + T * 3));
  g.stroke(); g.restore();
  // ---- each tray: its liquid, the froth at its caps, the vapour rising to the tray above, its downcomer ----
  for (let k = 0; k < C.TR.length; k++) {
    const Y = C.TR[k], right = k % 2 === 0, t = colTemp(Y - 20), col = liqCol(t), caps = C.CAPS[right ? 0 : 1];
    const top = Y - 14, bot = Y - 4;
    // the liquid on the deck (its surface ripples, moving the way it flows)
    g.save(); g.globalAlpha = .62;
    gr = g.createLinearGradient(0, top, 0, bot); gr.addColorStop(0, rgba(col.map(v => Math.min(255, v * 1.1)), .9)); gr.addColorStop(1, rgba(col.map(v => v * .55), .95));
    g.fillStyle = gr; g.beginPath(); g.moveTo(C.XL, bot);
    for (let x = C.XL; x <= C.XR; x += 4) g.lineTo(x, top + 1.3 * Math.sin(x * .16 - (right ? 1 : -1) * T * 5 + k));
    g.lineTo(C.XR, bot); g.closePath(); g.fill(); g.restore();
    // froth: bubbles bursting out of the caps' slots
    g.save(); g.globalCompositeOperation = 'lighter';
    for (const cx of caps) for (let j = 0; j < 4; j++) {
      const per = .5 + R1() * .4, u = (T / per + R1()) % 1, x = cx + (R1() - .5) * 26, y = bot - 2 - u * 10, r = .8 + R1() * 1.4;
      g.globalAlpha = .55 * Math.sin(PI * u); g.drawImage(tinted([255, 240, 215]), x - r * 2, y - r * 2, r * 4, r * 4);
    }
    g.restore();
    // the vapour rising from this tray to the one above (or to the top head)
    const yTop = k > 0 ? C.TR[k - 1] + 10 : 195, vc = liqCol(colTemp(Y - 50)).map(v => lerp(v, 255, .55));
    g.save(); g.globalCompositeOperation = 'lighter';
    const spr = tinted(vc);
    for (let j = 0; j < 16; j++) {
      const per = 1.1 + R1() * .6, u = (T / per + R1()) % 1, x0 = caps[j % 5] + (R1() - .5) * 14, sw = (R1() - .5) * 30;
      const y = lerp(top - 6, yTop, u), x = x0 + sw * u + 3 * Math.sin(T * 2 + j), r = 5 + 9 * u;
      g.globalAlpha = .16 * Math.sin(PI * u); g.drawImage(spr, x - r, y - r, 2 * r, 2 * r);
    }
    g.restore();
    // the downcomer: liquid falls from this tray's weir to the tray below
    if (k < C.TR.length - 1) {
      const x0 = right ? 530 : 339, x1 = right ? 551 : 357, y0 = Y - 12, y1 = C.TR[k + 1] - 12;
      g.save(); g.beginPath(); g.rect(x0, y0, x1 - x0, y1 - y0); g.clip();
      g.fillStyle = rgba(col, .22); g.fillRect(x0, y0, x1 - x0, y1 - y0);
      g.strokeStyle = rgba(col.map(v => Math.min(255, v * 1.15)), .5); g.lineWidth = 1.2;
      for (let j = 0; j < 5; j++) {
        const x = x0 + 3 + j * (x1 - x0 - 6) / 4, o = ((T * 140 + j * 37) % 40);
        g.setLineDash([14, 26]); g.lineDashOffset = -o; g.beginPath(); g.moveTo(x, y0); g.lineTo(x, y1); g.stroke();
      }
      g.setLineDash([]); g.restore();
    }
  }
  // ---- the feed: comes in hot; its vapour flashes up, its liquid drops to the bottom ----
  g.save(); g.globalCompositeOperation = 'lighter';
  flowGlow(g, [[-1200, C.FEED], [300, C.FEED]], T, 80, 30, 16, .95, 1, .4, 38);
  for (let j = 0; j < 24; j++) {
    const per = .9 + R1() * .5, u = (T / per + R1()) % 1, up = j % 3 !== 0;
    const x = 345 + u * (80 + R1() * 90), y = up ? C.FEED - u * (40 + R1() * 40) : C.FEED + u * u * 60;
    const r = up ? 5 + 10 * u : 2;
    g.globalAlpha = (up ? .2 : .6) * Math.sin(PI * u);
    g.drawImage(up ? tinted([255, 220, 170]) : tinted([120, 70, 40]), x - r, y - r, 2 * r, 2 * r);
  }
  g.restore();
  // ---- the pipes: overhead vapour to the condenser, liquid back (reflux), gas out of the vent; side draws; bottoms ----
  g.save(); g.globalCompositeOperation = 'lighter';
  const OVH = [[437, 175], [437, 70], [446, 42], [470, 28], [500, 25], [620, 25], [645, 33], [655, 50], [655, 80]];
  flowGlowC(g, OVH, T, 70, 14, 9, COLV, .32, 30);
  flowGlowC(g, [[776, 190], [776, 230], [766, 236], [585, 236]], T, 50, 9, 6, FR.gasoline.col, .4, 26);
  const dr = opt.draw ?? 1;
  C.DRAW.forEach(([f, y], i) => flowGlowC(g, [[575, y], [1900, y]], T + i * .3, 45, 14, 8, FR[f].col, .5 * dr * (opt.hi ? opt.hi(f) : 1), 22));
  flowGlowC(g, [[575, C.BOT], [680, C.BOT], [690, 1506], [695, 1520], [695, 1600]], T, 35, 12, 9, [150, 90, 60], .5 * dr * (opt.hi ? opt.hi('residue') : 1), 30);
  // gas: out of the condenser's vent, as a faint blue haze
  for (let j = 0; j < 12; j++) {
    const per = 1.6 + R1(), u = (T / per + R1()) % 1, x = 822 + (R1() - .5) * 10 + 14 * u, y = 46 - 70 * u, r = 4 + 12 * u;
    g.globalAlpha = .22 * Math.sin(PI * u) * (opt.hi ? .4 + .6 * opt.hi('gas') : 1); g.drawImage(tinted(FR.gas.col), x - r, y - r, 2 * r, 2 * r);
  }
  g.restore();
  g.setTransform(1, 0, 0, 1, 0, 0);
}
// like flowGlow (refinery.js), one colour
function flowGlowC(g, P, T, v, rl, rw, col, a, gap) {
  if (a <= 0) return;
  const L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const tot = L[L.length - 1], spr = tinted(col); let i = 1;
  for (let s = ((T * v) % gap + gap) % gap; s < tot; s += gap) {
    while (i < P.length - 1 && L[i] < s) i++;
    const k = (s - L[i - 1]) / (L[i] - L[i - 1] || 1), x = lerp(P[i - 1][0], P[i][0], k), y = lerp(P[i - 1][1], P[i][1], k);
    const an = Math.atan2(P[i][1] - P[i - 1][1], P[i][0] - P[i - 1][0]);
    g.save(); g.translate(x, y); g.rotate(an); g.globalAlpha = a * smooth(s / 24) * smooth((tot - s) / 24);
    g.drawImage(spr, -rl, -rw, 2 * rl, 2 * rw); g.restore();
  }
}

// ---------- the tray, close up ----------
// Liquid comes in at the left (from the downcomer above), crosses the deck past the caps and spills over the weir at
// the right into the downcomer to the tray below. Vapour comes up through the risers, turns down under each cap and
// bubbles out of its slots through the liquid; what does not condense rises on to the tray above.
const TRY = { W: 1672, H: 941, CAPS: [505, 838, 1168], SLOT: [440, 486], DECK: [540, 600], WEIR: [1312, 484], XL: 148 };
let BUB = null;   // a bubble: thin bright rim, clear middle, a glint
function bubbleSprite() {
  const [c, g] = canvas(32, 32), gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr.addColorStop(0, 'rgba(255,255,255,.05)'); gr.addColorStop(.6, 'rgba(255,255,255,.12)'); gr.addColorStop(.8, 'rgba(255,255,255,.8)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
  g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.arc(11, 11, 2.6, 0, TAU); g.fill();
  return c;
}

function drawTray(g, T, cam) {
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  setCam(g, cam); drawExt(g, A.tray, TRY.W, TRY.H);
  if (!BUB) BUB = bubbleSprite();
  const Q = TRY, col = FR.kerosene.col, dark = col.map(v => v * .6), pale = [255, 243, 212], R1 = rng(41);
  const XA = 222, XB = 1312, XF = 1388, SF = 488, SB = 478, DK = 600;
  // clear liquid: its level is set by the weir (top at 480..493), so it stands just above it
  const surf = x => SF + 1.4 * Math.sin(x * .035 - T * 3.6) + .8 * Math.sin(x * .09 + T * 5.1);
  // froth: the vapour from the slots keeps the liquid boiling up above the slots, highest round the caps;
  // none in the calm zones at the inlet and in front of the weir
  const capP = x => Math.max(...Q.CAPS.map(c => Math.exp(-(((x - c) / 125) ** 2))));
  const fEnv = x => smooth((x - 290) / 90) * smooth((1290 - x) / 90);
  const ftop = x => lerp(SF, 449 - 12 * capP(x) + 3 * Math.sin(x * .05 - T * 5.3) + 2 * Math.sin(x * .13 + T * 7.7), fEnv(x));
  let gr;
  g.save();
  // 1. the downcomer from the tray above (left): a stream falls in, the liquid stands in it and runs out under the apron
  const LV = 440 + 1.5 * Math.sin(T * 4), x0 = 141, x1 = 212;
  gr = g.createLinearGradient(0, LV, 0, DK); gr.addColorStop(0, rgba(col, .42)); gr.addColorStop(1, rgba(dark, .58));
  g.fillStyle = gr; g.beginPath(); g.moveTo(x0, DK - 6); g.lineTo(x0, LV);
  for (let x = x0; x <= x1; x += 4) g.lineTo(x, LV + 1.2 * Math.sin(x * .2 - T * 9));
  g.lineTo(x1, DK - 6); g.closePath(); g.fill();
  gr = g.createLinearGradient(160, 0, 206, 0); gr.addColorStop(0, rgba(col, .16)); gr.addColorStop(.5, rgba(col, .42)); gr.addColorStop(1, rgba(col, .16));
  g.fillStyle = gr; g.beginPath(); g.moveTo(168, 96); g.lineTo(194, 96); g.lineTo(204, LV); g.lineTo(160, LV); g.closePath(); g.fill();
  g.globalCompositeOperation = 'lighter';
  const vs = tinted(pale);
  for (let j = 0; j < 22; j++) {
    const per = .7 + R1() * .3, u = (T / per + R1()) % 1, y = lerp(96, LV, u * u), x = lerp(170, 200, R1()) + (y - 96) * .02 * (R1() - .5);
    g.globalAlpha = .32 * Math.sin(PI * u); g.drawImage(vs, x - 2.5, y - 16, 5, 32);
  }
  g.globalCompositeOperation = 'source-over';
  for (let j = 0; j < 30; j++) {
    const per = .4 + R1() * .5, u = (T / per + R1()) % 1, x = 182 + (R1() - .5) * 64, y = LV + 2 + R1() * 22 - u * 20, r = 1.5 + R1() * 2.5;
    g.globalAlpha = .6 * Math.sin(PI * u) * (x > x0 + 2 && x < x1 - 2 ? 1 : 0); g.drawImage(BUB, x - r, y - r, 2 * r, 2 * r);
  }
  g.globalAlpha = 1;
  // 2. the clear liquid on the deck: its top, seen almost edge-on, and its cut front
  g.fillStyle = rgba(col, .22); g.beginPath(); g.moveTo(XA, SB); g.lineTo(XB, SB);
  for (let x = XF; x >= XA; x -= 6) g.lineTo(x, surf(x));
  g.closePath(); g.fill();
  gr = g.createLinearGradient(0, SF, 0, DK); gr.addColorStop(0, rgba(col, .42)); gr.addColorStop(1, rgba(dark, .56));
  g.fillStyle = gr; g.beginPath(); g.moveTo(XA, DK);
  for (let x = XA; x <= XF; x += 6) g.lineTo(x, surf(x));
  g.lineTo(XF, DK); g.closePath(); g.fill();
  g.strokeStyle = rgba(col.map(v => Math.min(255, v * 1.15)), .75); g.lineWidth = 1.5; g.beginPath();
  for (let x = XA; x <= XF; x += 6) g.lineTo(x, surf(x));
  g.stroke();
  // 3. the froth
  gr = g.createLinearGradient(0, 434, 0, 492); gr.addColorStop(0, rgba(pale, .04)); gr.addColorStop(.3, rgba(pale, .3)); gr.addColorStop(1, rgba(pale, .2));
  g.fillStyle = gr; g.beginPath(); g.moveTo(290, surf(290));
  for (let x = 290; x <= 1290; x += 5) g.lineTo(x, ftop(x));
  for (let x = 1290; x >= 290; x -= 5) g.lineTo(x, surf(x) + 1);
  g.closePath(); g.fill();
  for (let j = 0; j < 460; j++) {
    const x = 290 + R1() * 1000, per = 1 + R1() * 1.5, u = (T / per + R1()) % 1, r = 1.5 + R1() * 3.2, e = fEnv(x);
    if (e < .05) continue;
    const y = lerp(surf(x) - 2, ftop(x) + 2, u);
    g.globalAlpha = .55 * Math.sin(PI * u) * e; g.drawImage(BUB, x - r, y - r, 2 * r, 2 * r);
  }
  // 4. the vapour leaves the slots as jets of bubbles and boils up through the froth
  for (const cx of Q.CAPS) for (let j = 0; j < 48; j++) {
    const kind = R1(), per = .35 + R1() * .35, u = (T / per + R1()) % 1, ys = 448 + R1() * 34, r = 2 + R1() * 3 + 2 * u;
    let x, y;
    if (kind < .55) { const sd = R1() < .5 ? -1 : 1; x = cx + sd * (101 + 34 * u); y = ys - 22 * u * u; }
    else { x = cx + (R1() * 2 - 1) * 90; y = ys - 30 * u; }
    g.globalAlpha = .85 * Math.sin(PI * Math.min(1, u * 1.15)); g.drawImage(BUB, x - r, y - r, 2 * r, 2 * r);
  }
  g.globalAlpha = 1;
  // 5. glints on the calm surface at both ends
  g.globalCompositeOperation = 'lighter'; g.lineWidth = 1.2;
  for (let j = 0; j < 18; j++) {
    const x = XA + 10 + ((T * 60 + j * 71) % (XF - XA - 20)), cz = 1 - fEnv(x), w = 20 + (j % 3) * 10;
    if (cz < .05) continue;
    const y = surf(x) - 3 - (j % 3) * 2.5;
    g.strokeStyle = `rgba(255,240,200,${.3 * cz})`; g.beginPath(); g.moveTo(x - w / 2, y + 1); g.quadraticCurveTo(x, y - 1.5, x + w / 2, y + 1); g.stroke();
  }
  // 6. the vapour that goes on, rising off the froth to the tray above
  const vv = tinted([255, 238, 205]);
  for (let j = 0; j < 40; j++) {
    const per = 2 + R1() * 1.2, u = (T / per + R1()) % 1, xa = Q.CAPS[j % 3] + (R1() - .5) * 260, x = xa + (R1() - .5) * 60 * u, y = lerp(436, 150, u), r = 14 + 34 * u;
    g.globalAlpha = .1 * Math.sin(PI * u); g.drawImage(vv, x - r, y - r, 2 * r, 2 * r);
  }
  g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  // 7. over the weir: the crest, the sheet falling down its far side, the pool in the downcomer
  const PL = 772 + 1.5 * Math.sin(T * 5), xo = y => 1399 + 22 * Math.sqrt(clamp((y - 491) / (PL - 491), 0, 1));
  g.fillStyle = rgba(col, .5); g.beginPath(); g.moveTo(XB, 476); g.lineTo(XF, 487); g.quadraticCurveTo(1398, 486, 1404, 493); g.lineTo(1398, 495); g.lineTo(XF, 492); g.lineTo(XB, 480); g.closePath(); g.fill();
  gr = g.createLinearGradient(1399, 0, 1421, 0); gr.addColorStop(0, rgba(col, .55)); gr.addColorStop(1, rgba(col, .22));
  g.fillStyle = gr; g.beginPath(); g.moveTo(1398, 491);
  for (let y = 491; y <= PL; y += 6) g.lineTo(xo(y), y);
  g.lineTo(1399, PL); g.closePath(); g.fill();
  gr = g.createLinearGradient(0, PL, 0, 806); gr.addColorStop(0, rgba(col, .42)); gr.addColorStop(1, rgba(dark, .58));
  g.fillStyle = gr; g.beginPath(); g.moveTo(1399, 806); g.lineTo(1399, PL);
  for (let x = 1399; x <= 1529; x += 4) g.lineTo(x, PL + 1.2 * Math.sin(x * .17 - T * 8));
  g.lineTo(1529, 806); g.closePath(); g.fill();
  g.globalCompositeOperation = 'lighter';
  for (let j = 0; j < 24; j++) {
    const per = .9, u = (T / per + R1()) % 1, y = lerp(491, PL, u * u), x = lerp(1400, xo(y), R1());
    g.globalAlpha = .32 * Math.sin(PI * u); g.drawImage(vs, x - 2, y - 14, 4, 28);
  }
  g.globalCompositeOperation = 'source-over';
  for (let j = 0; j < 26; j++) {
    const per = .3 + R1() * .4, u = (T / per + R1()) % 1, x = 1410 + R1() * 30 + u * 14 * R1(), y = PL + 2 + R1() * 14 - u * 14, r = 1.5 + R1() * 3;
    g.globalAlpha = .7 * Math.sin(PI * u); g.drawImage(BUB, x - r, y - r, 2 * r, 2 * r);
  }
  g.restore();
  g.setTransform(1, 0, 0, 1, 0, 0);
}

async function initColumn() {
  await Promise.all([load('col_plate', 'assets/col_plate.png'), load('tray', 'assets/tray.webp')]);
  VSPR = softSprite();
}
