// Scene 10: the products (src/assets/products7.webp): the seven fractions side by side, each lit in turn as its use is
// named. Scene 10: the whole chain at once (src/assets/overview.webp, made ready by tools/prep_overview.py): the
// pumpjack works, the crude runs to the tank and the furnace, the flames move, the oil heats up in the coil, the
// vapour rises in the column and each fraction runs off to its own tank.

// ---------- the products ----------
// each: fraction, centre x, its body (x0, y0, x1, y1) for the glint, the colour its light on the floor takes
const PR = {
  W: 1774, H: 887,
  IT: [['gas', 185, [62, 250, 310, 670], [90, 160, 255]], ['gasoline', 443, [342, 345, 543, 668], [235, 235, 220]],
       ['kerosene', 672, [573, 345, 771, 668], [245, 235, 170]], ['diesel', 900, [801, 345, 999, 668], [246, 200, 70]],
       ['lube', 1128, [1029, 345, 1227, 668], [240, 140, 50]], ['fuel', 1357, [1258, 345, 1456, 668], [190, 86, 44]],
       ['residue', 1608, [1490, 350, 1728, 668], [170, 150, 140]]],
  TOP: [244, 247, 247, 247, 247, 247, 346],
  FLOOR: 676,
};
const PR_T0 = 87.0, PR_DT = .55;   // when the first item is lit; the step

function drawProducts(g, T, cam) {
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  setCam(g, cam); drawExt(g, A.products, PR.W, PR.H);
  PR.IT.forEach(([f, cx, b, lc], i) => {
    const tl = PR_T0 + i * PR_DT, dt = T - tl;
    if (dt < 0) return;
    // its light on the floor: comes up as it is named, then stays, softer
    const e = smooth(dt / .5) * (.5 + .5 * Math.exp(-dt * 1.4)) * (1 - smooth((T - 94.0) / .8) * .5);
    g.save(); g.globalCompositeOperation = 'lighter'; g.translate(cx, PR.FLOOR); g.scale(1, .2);
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, 170);
    gr.addColorStop(0, rgba(lc, .3 * e)); gr.addColorStop(1, rgba(lc, 0));
    g.fillStyle = gr; g.fillRect(-170, -170, 340, 340); g.restore();
    // a glint runs across the glass (or the cylinder's paint) once
    const u = dt / .75;
    if (u < 1) {
      g.save(); g.beginPath(); g.roundRect(b[0], b[1], b[2] - b[0], b[3] - b[1], 36); g.clip();
      g.globalCompositeOperation = 'lighter';
      const x = lerp(b[0] - 80, b[2] + 80, ease(u)), sk = .32;
      const gl = g.createLinearGradient(x - 40, 0, x + 40, 0);
      gl.addColorStop(0, 'rgba(255,255,255,0)'); gl.addColorStop(.5, `rgba(255,255,255,${.2 * Math.sin(PI * u)})`); gl.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gl; g.setTransform(g.getTransform().multiply(new DOMMatrix([1, 0, -sk, 1, sk * (b[1] + b[3]) / 2, 0])));
      g.fillRect(x - 40, b[1], 80, b[3] - b[1]); g.restore();
    }
  });
  g.setTransform(1, 0, 0, 1, 0, 0);
}

// ---------- the overview ----------
const OV = {
  W: OVW.W, H: OVW.H,   // the overview with the vacuum unit set to its right (tools/prep_ovwide.py)
  // the crude: wellhead -> tank; tank -> furnace (picture px, along the pipes' axes)
  WELL: [[270, 805], [306, 805], [315, 802], [319, 796], [320, 786], [320, 775], [322, 768], [328, 764], [336, 762], [383, 762]],
  FEED: [[552, 777], [590, 777], [598, 774], [602, 768], [603, 758], [603, 740], [605, 731], [611, 725], [620, 723], [668, 723]],
  // the coil in the firebox (in at the second run's right end, out at the bottom right) and on to the column
  COIL_Y: [666, 654, 676, 688, 709, 719], COIL_X: [709, 850],
  OUT: [[850, 719], [857, 721], [861, 727], [863, 735], [867, 742], [876, 745], [995, 745]],
  FLAMES: [720, 739, 758, 776, 795, 814, 834], FL_Y: [736, 778], FL_X0: 9.5,
  STACK: [762, 281],
  OVH: [[1075, 80], [1075, 45], [1078, 38], [1086, 35], [1238, 35], [1245, 38], [1248, 45], [1248, 58]],
  REFLUX: [[1340, 120], [1340, 158], [1336, 164], [1328, 165], [1136, 165], [1130, 168], [1127, 176], [1127, 215]],
  COLX: [1036, 1140], COLY: [130, 792],
  DRAWS: [['gas', 237.5], ['gasoline', 347.5], ['kerosene', 457.5], ['diesel', 565]],
  DRAW_X: [1152, 1475],
  RES: [[1152, 782.5], [OVW.VX + 172 * OVW.S, 782.5]],   // the residue: on to the vacuum unit's furnace
};
// the coil as one path: along a run, a U-bend (half circle) at the end, the next run back
function coilPath() {
  const [xl, xr] = OV.COIL_X, Y = OV.COIL_Y, P = [[842, Y[0]]];
  for (let k = 0; k < Y.length; k++) {
    const toLeft = k % 2 === 0, xe = toLeft ? xl : xr; P.push([xe, Y[k]]);
    if (k === Y.length - 1) break;
    const yc = (Y[k] + Y[k + 1]) / 2, r = Math.abs(Y[k + 1] - Y[k]) / 2, s = Y[k + 1] > Y[k] ? 1 : -1;
    for (let j = 1; j < 8; j++) { const a = PI * j / 8; P.push([xe + (toLeft ? -1 : 1) * r * Math.sin(a), yc - s * r * Math.cos(a)]); }
  }
  return P;
}
let OV_COIL = null, OVFL = null;
// a pipe takes its content's colour: 'color' keeps the steel's own light and shade, only the hue changes
function tintPipe(g, P, w, col, a) {
  g.save(); g.globalCompositeOperation = 'color'; g.globalAlpha = a; g.strokeStyle = rgba(col, 1); g.lineWidth = w; g.lineJoin = 'round'; g.lineCap = 'butt';
  g.beginPath(); P.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.stroke(); g.restore();
}
const CRUDE = [120, 72, 36];

// the pumpjack: the same linkage as scene 1 (pumpjack.js), on this picture's measures
const OV_A = Math.hypot(OVG.Q0[0] - OVG.S[0], OVG.Q0[1] - OVG.S[1]);
const OV_L = Math.hypot(OVG.Q0[0] - OVG.P0[0], OVG.Q0[1] - OVG.P0[1]);
const OV_PHI0 = Math.atan2(OVG.P0[1] - OVG.O[1], OVG.P0[0] - OVG.O[0]);
function ovState(T) {
  const S = OVG.S, phi = OV_PHI0 + PJ_OM * T, P = [OVG.O[0] + OVG.RC * Math.cos(phi), OVG.O[1] + OVG.RC * Math.sin(phi)];
  const dx = P[0] - S[0], dy = P[1] - S[1], d = Math.hypot(dx, dy), ex = dx / d, ey = dy / d;
  const xd = (OV_A * OV_A - OV_L * OV_L + d * d) / (2 * d), h = Math.sqrt(Math.max(0, OV_A * OV_A - xd * xd));
  const c1 = [S[0] + xd * ex - h * ey, S[1] + xd * ey + h * ex], c2 = [S[0] + xd * ex + h * ey, S[1] + xd * ey - h * ex];
  const Q = Math.hypot(c1[0] - OVG.Q0[0], c1[1] - OVG.Q0[1]) < Math.hypot(c2[0] - OVG.Q0[0], c2[1] - OVG.Q0[1]) ? c1 : c2;
  let al = Math.atan2(Q[1] - S[1], Q[0] - S[0]) - Math.atan2(OVG.Q0[1] - S[1], OVG.Q0[0] - S[0]);
  al -= TAU * Math.round(al / TAU);
  return { cr: phi - OV_PHI0, P, Q, al, dy: (OVG.XROD - S[0]) * al };
}
// a bar from a to b, w wide, shaded across (dark edge, lit middle, dark edge)
function bar(g, a, b, w, c0, c1, c2) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / L * w / 2, ny = (b[0] - a[0]) / L * w / 2;
  const gr = g.createLinearGradient(a[0] - nx, a[1] - ny, a[0] + nx, a[1] + ny);
  gr.addColorStop(0, c0); gr.addColorStop(.45, c1); gr.addColorStop(1, c2);
  g.fillStyle = gr; g.beginPath(); g.moveTo(a[0] - nx, a[1] - ny); g.lineTo(b[0] - nx, b[1] - ny); g.lineTo(b[0] + nx, b[1] + ny); g.lineTo(a[0] + nx, a[1] + ny); g.closePath(); g.fill();
}
function ovPumpjack(g, T) {
  const G = OVG, st = ovState(T), sp = (im, b) => g.drawImage(im, b[0], b[1], b[2], b[3]);
  // the crank and its counterweights, then the hub over them (its bolt turns with it)
  pjAbout(g, G.O, st.cr, () => sp(A.ov_crank, G.CRANK));
  let gr = g.createRadialGradient(G.O[0] - 1.5, G.O[1] - 1.5, 0, G.O[0], G.O[1], 6);
  gr.addColorStop(0, '#d8dbe2'); gr.addColorStop(.6, '#8a8e98'); gr.addColorStop(1, '#3c3e45');
  g.fillStyle = gr; g.beginPath(); g.arc(G.O[0], G.O[1], 5.6, 0, TAU); g.fill();
  g.fillStyle = '#c8402c'; g.beginPath(); g.arc(G.O[0], G.O[1], 3.3, 0, TAU); g.fill();
  g.fillStyle = '#2a2a2e'; g.beginPath(); g.arc(G.O[0] + 1.8 * Math.cos(st.cr + 2.2), G.O[1] + 1.8 * Math.sin(st.cr + 2.2), .9, 0, TAU); g.fill();
  // the bridle: two wire ropes from the horsehead's face (behind it) down to the carrier bar
  const yc = G.Y_CARRIER + st.dy;
  g.strokeStyle = '#1b1a1c'; g.lineWidth = .9;
  for (const ox of [-1.5, 1.5]) { g.beginPath(); g.moveTo(G.XROD + ox, G.S[1]); g.lineTo(G.XROD + ox, yc); g.stroke(); }
  // the beam with the horsehead
  pjAbout(g, G.S, st.al, () => sp(A.ov_beam, G.BEAM));
  // the polished rod, from the carrier bar down into the stuffing box; the carrier bar (clamp) on it
  if (yc + 2 < G.Y_SB) bar(g, [G.XROD, yc + 2], [G.XROD, G.Y_SB], 2.8, '#6d7078', '#e4e6ea', '#7b7e86');
  g.fillStyle = '#a83222'; g.beginPath(); g.roundRect(G.XROD - 5, yc - 2.2, 10, 4.4, 1.2); g.fill();
  g.fillStyle = 'rgba(255,200,180,.5)'; g.fillRect(G.XROD - 4.5, yc - 2, 9, .9);
  // the pitman: the equalizer's pin under the beam's tail to the wrist pin; a bearing block at its top
  const Q = st.Q, P = st.P, L = Math.hypot(P[0] - Q[0], P[1] - Q[1]), ux = (P[0] - Q[0]) / L, uy = (P[1] - Q[1]) / L;
  pjAbout(g, Q, st.al + Math.atan2(594 - 631.5, 213.5 - 79.5), () => { g.fillStyle = '#4a4d55'; g.fillRect(Q[0] - 6, Q[1] - 2.2, 12, 4.4); });
  bar(g, Q, P, 4.4, '#3e4048', '#a4a8b2', '#4c4f57');
  bar(g, [Q[0] - ux * 2, Q[1] - uy * 2], [Q[0] + ux * 9, Q[1] + uy * 9], 7, '#33353c', '#7c808a', '#3a3c43');
  g.fillStyle = '#1e1f23'; g.beginPath(); g.arc(Q[0], Q[1], 1.4, 0, TAU); g.fill();
  gr = g.createRadialGradient(P[0] - .8, P[1] - .8, 0, P[0], P[1], 3.2);
  gr.addColorStop(0, '#e2e4ea'); gr.addColorStop(1, '#5a5d66');
  g.fillStyle = gr; g.beginPath(); g.arc(P[0], P[1], 3.1, 0, TAU); g.fill();
  g.fillStyle = '#222328'; g.beginPath(); g.arc(P[0], P[1], 1.1, 0, TAU); g.fill();
  // the railing in front of the crank's sweep
  sp(A.ov_fence, G.FENCE);
}

function drawOverview(g, T, cam) {
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  setCam(g, cam); drawExt(g, A.ov_wide, OV.W, OV.H);
  const K = OVG.K, R1 = rng(77);
  // the furnace: flames redrawn through a warp that is still at each box's edges (as in scene 5)
  const [Y0, Y1] = OV.FL_Y, HH = Y1 - Y0, X0 = OV.FL_X0, [fc, fg] = OVFL;
  OV.FLAMES.forEach((cx, i) => {
    fg.setTransform(1, 0, 0, 1, 0, 0); fg.clearRect(0, 0, fc.width, fc.height);
    const ph = i * 2.3;
    for (let r = 0; r < HH * K; r++) {
      const y = Y0 + r / K, hh = (Y1 - y) / HH, env = Math.sin(PI * hh);
      const dx = env * (1.6 * Math.sin(T * 7.3 + y * .22 + ph) + .8 * Math.sin(T * 13.1 - y * .46 + ph * 1.7));
      const sy = clamp(y + env * 2.2 * Math.sin(T * 5.7 + ph * .9) + env * 1 * Math.sin(T * 11.9 + ph), Y0, Y1 - .5);
      fg.drawImage(A.ov_wide, (cx - X0) * K, sy * K, X0 * K, 1, 0, r, (X0 + dx) * K, 1);
      fg.drawImage(A.ov_wide, cx * K, sy * K, X0 * K, 1, (X0 + dx) * K, r, (X0 - dx) * K, 1);
    }
    g.drawImage(fc, 0, 0, 2 * X0 * K, HH * K, cx - X0, Y0, 2 * X0, HH);
  });
  g.save(); g.globalCompositeOperation = 'lighter';
  OV.FLAMES.forEach((cx, i) => {
    const f = fuFlick(T, i), gr = g.createRadialGradient(cx, 758, 0, cx, 758, 26);
    gr.addColorStop(0, `rgba(255,190,80,${.05 + .09 * f})`); gr.addColorStop(1, 'rgba(255,120,30,0)');
    g.fillStyle = gr; g.fillRect(cx - 26, 732, 52, 52);
  });
  g.fillStyle = `rgba(255,120,40,${.02 + .03 * fuFlick(T * .7, 9)})`; g.fillRect(702, 640, 158, 138);
  g.restore();
  // the pipes in their contents' colours: crude to the tank and the furnace; the fractions to their tanks; reflux
  tintPipe(g, OV.WELL, 11, CRUDE, .8); tintPipe(g, OV.FEED, 13, CRUDE, .8);
  OV.DRAWS.forEach(([f, y]) => tintPipe(g, [[OV.DRAW_X[0] + 6, y], [OV.DRAW_X[1] - 4, y]], 12, FR[f].col, .8));
  tintPipe(g, [[OV.RES[0][0] + 6, OV.RES[0][1]], OV.RES[1]], 12, [110, 70, 50], .8);
  tintPipe(g, OV.REFLUX, 8, FR.gasoline.col, .7);
  g.save(); g.globalCompositeOperation = 'lighter';
  // the flows: crude (dark, cool) to the tank and the furnace; heating up in the coil; hot, to the column
  flowGlow(g, OV.WELL, T, 40, 12, 7, .02, .05, .5, 20);
  flowGlow(g, OV.FEED, T, 40, 12, 7, .05, .1, .5, 20);
  flowGlow(g, OV_COIL, T, 40, 7, 4, .3, .95, .5, 14);
  flowGlow(g, OV.OUT, T, 40, 13, 8, .95, 1, .5, 20);
  // the column: vapour rising through it; overhead to the condenser, the condensed part back down as reflux
  const vs = tinted(COLV);
  for (let j = 0; j < 70; j++) {
    const per = 2.4 + R1() * 1.6, u = (T / per + R1()) % 1, x = lerp(OV.COLX[0] + 12, OV.COLX[1] - 12, R1()) + 8 * Math.sin(u * 6 + j);
    const y0 = lerp(OV.COLY[1] - 40, OV.COLY[0] + 60, R1()), y = y0 - 90 * u, r = 8 + 14 * u;
    g.globalAlpha = .09 * Math.sin(PI * u) * smooth((y - OV.COLY[0]) / 30); g.drawImage(vs, x - r, y - r, 2 * r, 2 * r);
  }
  g.globalAlpha = 1;
  flowGlowC(g, OV.OVH, T, 40, 12, 7, COLV, .45, 18);
  flowGlowC(g, OV.REFLUX, T, 30, 9, 5, FR.gasoline.col, .42, 16);
  // each fraction to its tank, in its colour
  OV.DRAWS.forEach(([f, y], i) => flowGlowC(g, [[OV.DRAW_X[0], y], [OV.DRAW_X[1], y]], T + i * .23, 34, 13, 7, FR[f].col, .5, 18));
  flowGlowC(g, OV.RES, T, 34, 13, 7, [170, 104, 76], .6, 18);
  g.restore();
  // the furnace's stack: flue gas, thin, rising and leaning a little
  for (let i = 0; i < 16; i++) {
    const per = 3.4 + R1() * 1.2, u = (T / per + R1()) % 1, wob = R1() * TAU, rise = 90 * u;
    const x = OV.STACK[0] + .2 * rise + 4 * Math.sin(u * 5 + wob) * u, y = OV.STACK[1] - 3 - rise, r = 3 + 16 * u;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(190,192,200,${.13 * Math.sin(PI * Math.min(1, u * 1.6)) * (1 - u)})`); gr.addColorStop(1, 'rgba(190,192,200,0)');
    g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  ovPumpjack(g, T);
  // the vacuum unit, where it stands in this picture
  g.save(); g.translate(OVW.VX, OVW.VY); g.scale(OVW.S, OVW.S); vuLife(g, T, A.vac_unit, { tint: [140] }); g.restore();
  g.setTransform(1, 0, 0, 1, 0, 0);
}

async function initFinale() {
  await Promise.all([load('products', 'assets/products7.webp'), load('ov_wide', 'assets/ov_wide.png'), load('ov_beam', 'assets/ov_beam.png'),
    load('ov_crank', 'assets/ov_crank.png'), load('ov_fence', 'assets/ov_fence.png')]);
  OV_COIL = coilPath().concat([[850, 719]]).slice(0, -1);
  OVFL = canvas(Math.ceil(2 * OV.FL_X0 * OVG.K) + 2, (OV.FL_Y[1] - OV.FL_Y[0]) * OVG.K);
}
