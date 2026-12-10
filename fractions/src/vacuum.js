// Scene 8: the vacuum unit (src/assets/vac_unit.webp). The first column's residue (everything that boils above
// ~350 C) still holds the heavy oils. Heated hotter it would crack (break down), so it is heated only to ~400 C in a
// second furnace and goes into a vacuum column: at low pressure everything boils at a lower temperature, so the heavy
// oils boil off there. Steam ejectors at the top pull the vacuum. Side draws: lubricating oil (upper), fuel oil
// (lower); what does not boil even there leaves at the bottom: the residue (bitumen, asphalt).
// Scene 9: the vacuum column cut open (src/assets/vac_column.webp): the feed flashes in the open zone at the bottom;
// the vapour rises through three beds of structured packing; liquid sprayed onto each bed from the distributor above
// it runs down through the packing, meets the rising vapour and condenses its heavier part; the two upper beds'
// liquid gathers on a chimney tray (the vapour goes up through the chimneys) and is drawn off at the side; the
// lowest bed's liquid falls back to the bottom with the residue.

// ---------- the unit (picture px) ----------
const VU = {
  W: 1671, H: 941,
  INLET: [[-1400, 770], [172, 770]],                     // in from the first column's bottom
  COIL_Y: [745, 716, 687, 657, 630], COIL_X: [226, 496],  // the radiant coil's runs (the bottom one first)
  OUT: [[545, 740], [705, 740], [718, 737], [729, 729], [737, 719], [744, 706]],   // the transfer line into the column
  FLAMES: [230, 267.5, 304, 340, 376, 412.5, 448.5, 485], FL_Y: [758, 810], FL_X0: 17,
  STACK: [352, 160],
  COLX: [764, 960], COLY: [258, 728],
  BEDS: [[300, 392], [454, 545], [609, 698]],
  DRAWS: [['lube', 455, 985, 1262], ['fuel', 621, 985, 1262], ['residue', 796, 922, 1275]],
  VAC: [[855, 70], [855, 42], [861, 32], [872, 27], [968, 27], [979, 32], [985, 44], [985, 138], [990, 145], [1000, 146], [1240, 146]],
  VAC2: [[985, 83], [1260, 83]],
};
function vuCoil() {
  const Y = VU.COIL_Y, [xl, xr] = VU.COIL_X, P = [[172, 770], [200, 770], [210, 767], [216, 760], [218, 752], [xl, Y[0]]];
  for (let k = 0; k < Y.length; k++) {
    const toRight = k % 2 === 0, xe = k === Y.length - 1 ? 515 : toRight ? xr : xl; P.push([xe, Y[k]]);
    if (k === Y.length - 1) break;
    const yc = (Y[k] + Y[k + 1]) / 2, r = (Y[k] - Y[k + 1]) / 2;
    for (let j = 1; j < 8; j++) { const a = PI * j / 8; P.push([xe + (toRight ? 1 : -1) * r * Math.sin(a), yc + r * Math.cos(a)]); }
  }
  return P;
}
let VU_COIL = null, VUFL = null;
const VU_K = 2;   // the flames are warped at twice the picture's resolution

// flames redrawn through a warp that is still at each box's edges (burner below, tube above, sides)
function warpFlames(g, img, xs, Y0, Y1, X0, K, buf, T, amp = 1) {
  const HH = Y1 - Y0, [fc, fg] = buf;
  xs.forEach((cx, i) => {
    fg.setTransform(1, 0, 0, 1, 0, 0); fg.clearRect(0, 0, fc.width, fc.height);
    const ph = i * 2.3;
    for (let r = 0; r < HH * K; r++) {
      const y = Y0 + r / K, hh = (Y1 - y) / HH, env = Math.sin(PI * hh);
      const dx = amp * env * (1.8 * Math.sin(T * 7.3 + y * .2 + ph) + .9 * Math.sin(T * 13.1 - y * .42 + ph * 1.7));
      const sy = clamp(y + amp * env * (2.6 * Math.sin(T * 5.7 + ph * .9) + 1.1 * Math.sin(T * 11.9 + ph)), Y0, Y1 - .5);
      fg.drawImage(img, cx - X0, sy, X0, 1 / K, 0, r, (X0 + dx) * K, 1);
      fg.drawImage(img, cx, sy, X0, 1 / K, (X0 + dx) * K, r, (X0 - dx) * K, 1);
    }
    g.drawImage(fc, 0, 0, 2 * X0 * K, HH * K, cx - X0, Y0, 2 * X0, HH);
  });
}
// thin flue gas from a stack top, leaning a little
function stackSmoke(g, T, x0, y0, R1, n = 16, rise = 110, sz = 20) {
  for (let i = 0; i < n; i++) {
    const per = 3.4 + R1() * 1.2, u = (T / per + R1()) % 1, wob = R1() * TAU, h = rise * u;
    const x = x0 + .2 * h + 5 * Math.sin(u * 5 + wob) * u, y = y0 - 3 - h, r = 3 + sz * u;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(190,192,200,${.13 * Math.sin(PI * Math.min(1, u * 1.6)) * (1 - u)})`); gr.addColorStop(1, 'rgba(190,192,200,0)');
    g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
}
// the colours the vacuum fractions glow with (their own colours, lit so they read on steel)
const VCOL = { lube: [236, 150, 66], fuel: [200, 104, 60], residue: [150, 100, 78], wash: [176, 96, 58] };

// the unit's moving parts, in its own picture px (also drawn inside the overview, scaled)
function vuLife(g, T, img, opt = {}) {
  const R1 = rng(88), a = opt.a ?? 1;
  warpFlames(g, img, VU.FLAMES, VU.FL_Y[0], VU.FL_Y[1], VU.FL_X0, VU_K, VUFL, T);
  g.save(); g.globalCompositeOperation = 'lighter';
  VU.FLAMES.forEach((cx, i) => {
    const f = fuFlick(T, i), gr = g.createRadialGradient(cx, 790, 0, cx, 790, 40);
    gr.addColorStop(0, `rgba(255,190,80,${.05 + .09 * f})`); gr.addColorStop(1, 'rgba(255,120,30,0)');
    g.fillStyle = gr; g.fillRect(cx - 40, 750, 80, 80);
  });
  g.fillStyle = `rgba(255,120,40,${.025 + .035 * fuFlick(T * .7, 9)})`; g.fillRect(200, 585, 330, 235);
  g.restore();
  if (opt.tint) {
    tintPipe(g, VU.INLET.map(p => [Math.max(p[0], opt.tint[0]), p[1]]), 22, FR.atres.col, .7);   // from x = opt.tint[0] on
    VU.DRAWS.forEach(([f, y, x0, x1]) => tintPipe(g, [[x0 + 4, y], [x1 - 6, y]], 14, VCOL[f], .7));
  }
  tintPipe(g, VU.OUT, 30, [255, 130, 50], .5);
  g.save(); g.globalCompositeOperation = 'lighter';
  // the residue in (warm, dark); heating up in the coil; out hot to the column
  flowGlowC(g, VU.INLET.map(p => [Math.max(p[0], opt.tint ? opt.tint[0] : -1e4), p[1]]), T, 50, 18, 10, [150, 80, 40], .45 * a, 30);
  flowGlow(g, VU_COIL, T, 50, 9, 5, .3, .95, .5 * a, 18);
  flowGlow(g, VU.OUT, T, 50, 20, 13, .95, 1, .5 * a, 28);
  // the column: vapour rising; the liquid running down through the beds
  const vs = tinted(COLV);
  for (let j = 0; j < 60; j++) {
    const per = 2.6 + R1() * 1.4, u = (T / per + R1()) % 1, x = lerp(VU.COLX[0] + 14, VU.COLX[1] - 14, R1()) + 6 * Math.sin(u * 6 + j);
    const y0 = lerp(VU.COLY[1] - 10, VU.COLY[0] + 80, R1()), y = y0 - 110 * u, r = 8 + 14 * u;
    g.globalAlpha = .09 * a * Math.sin(PI * u) * smooth((y - VU.COLY[0]) / 30); g.drawImage(vs, x - r, y - r, 2 * r, 2 * r);
  }
  VU.BEDS.forEach(([y0, y1], b) => {
    const col = b === 0 ? VCOL.lube : b === 1 ? VCOL.fuel : VCOL.wash, sp = tinted(col);
    for (let j = 0; j < 26; j++) {
      const per = 2.2 + R1(), u = (T / per + R1()) % 1, x = lerp(VU.COLX[0] + 8, VU.COLX[1] - 8, R1()), y = lerp(y0 - 22, y1, u), r = 2.4;
      g.globalAlpha = .5 * a * Math.sin(PI * u); g.drawImage(sp, x - r, y - r * 1.8, 2 * r, 3.6 * r);
    }
  });
  // each fraction to its tank
  VU.DRAWS.forEach(([f, y, x0, x1], i) => flowGlowC(g, [[x0, y], [x1, y]], T + i * .23, 36, 13, 7, VCOL[f], .55 * a * (opt.hi ? opt.hi(f) : 1), 20));
  // the vapour line: what is left (light gas and steam) is pulled off by the ejectors
  flowGlowC(g, VU.VAC, T, 60, 12, 7, COLV, .3 * a, 22); flowGlowC(g, VU.VAC2, T + .3, 60, 12, 7, COLV, .3 * a, 22);
  g.restore();
  stackSmoke(g, T, VU.STACK[0], VU.STACK[1], R1, 16, 130, 24);
}
function drawVacUnit(g, T, cam) {
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  setCam(g, cam); drawExt(g, A.vac_unit, VU.W, VU.H);
  vuLife(g, T, A.vac_unit, { tint: [-1400] });
  g.setTransform(1, 0, 0, 1, 0, 0);
}

// ---------- the column cut open (picture px) ----------
const VC = {
  W: 1024, H: 1536,
  // the cut-open inside: narrow top part, wide middle, the dished bottom (an ellipse's lower half)
  CAV: [[330, 332], [530, 332], [572, 348], [588, 372], [591, 600], [606, 640], [616, 700], [617, 1125]],
  CAV_L: [[245, 1125], [245, 700], [256, 640], [270, 600], [270, 372], [286, 348]],
  DISH: [431, 1125, 186, 80],
  BEDS: [[450, 587, 272, 589], [730, 855, 248, 615], [990, 1122, 248, 615]],   // top, bottom, left, right
  NOZ: [336.5, 387.5, 437, 487.5, 536.5], TIPS: [412, 690, 954],                // spray nozzles
  TRAYS: [[620, 607.5, 600, 628], [889, 872.5, 615, 897]],                     // liquid level, chimney tops, right wall, deck
  CHIM: [332, 397.5, 465, 532.5], CHW: 17,
  FEED: 1213, BOT: 1338,
  DRAWS: [['lube', 624, 598], ['fuel', 893, 626]],                              // y, nozzle x
  VAC: [[432, 250], [432, 62], [438, 44], [450, 33], [468, 28], [556, 28], [574, 33], [586, 46], [590, 64], [590, 195], [598, 195], [822, 195]],
  VAC2: [[590, 117], [822, 117]],
};
function vcCavity(g) {
  const [cx, cy, rx, ry] = VC.DISH;
  g.beginPath(); VC.CAV.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]));
  g.ellipse(cx, cy, rx, ry, 0, 0, PI);
  VC.CAV_L.forEach(p => g.lineTo(p[0], p[1])); g.closePath();
}
function drawVacCol(g, T, cam, opt = {}) {
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  setCam(g, cam); drawExt(g, A.vac_column, VC.W, VC.H);
  const R1 = rng(61), dr = opt.draw ?? 1, hi = f => (opt.hi ? opt.hi(f) : 1);
  // ---- the pipes' contents (tinted steel): feed, side draws, bottoms ----
  tintPipe(g, [[-1400, VC.FEED], [250, VC.FEED]], 40, [200, 90, 40], .35);
  VC.DRAWS.forEach(([f, y, x0]) => tintPipe(g, [[x0 + 40, y], [2400, y]], 18, VCOL[f], .55 * dr));
  tintPipe(g, [[575, VC.BOT], [2400, VC.BOT]], 18, VCOL.residue, .55 * dr);
  // ---- inside ----
  g.save(); vcCavity(g); g.clip();
  // the liquid on each chimney tray: around the chimneys, running to the side draw
  VC.TRAYS.forEach(([yl, , xr, yd], k) => {
    const col = k === 0 ? VCOL.lube : VCOL.fuel, x0 = k === 0 ? 270 : 246, wave = x => yl + 1.1 * Math.sin(x * .13 - T * 4.5 + k);
    const gr = g.createLinearGradient(0, yl - 2, 0, yd); gr.addColorStop(0, rgba(col.map(v => Math.min(255, v * 1.1)), .62)); gr.addColorStop(1, rgba(col.map(v => v * .55), .7));
    g.fillStyle = gr; g.beginPath(); g.moveTo(x0, yd);
    for (let x = x0; x <= xr; x += 3) g.lineTo(x, wave(x));
    g.lineTo(xr, yd); g.closePath(); g.fill();
    // the chimneys stand in it: the liquid shows faintly over their lower part
    VC.CHIM.forEach(cx => {
      g.save(); g.beginPath(); g.rect(cx - VC.CHW, yl - 3, 2 * VC.CHW, yd - yl + 3); g.clip();
      g.globalAlpha = .6; g.drawImage(A.vac_column, cx - VC.CHW, yl - 3, 2 * VC.CHW, yd - yl + 3, cx - VC.CHW, yl - 3, 2 * VC.CHW, yd - yl + 3); g.restore();
    });
    // its surface catches the light
    g.strokeStyle = rgba(col.map(v => lerp(v, 255, .5)), .55); g.lineWidth = 1; g.beginPath();
    for (let x = x0; x <= xr; x += 3) { if (VC.CHIM.some(cx => Math.abs(x - cx) < VC.CHW)) { g.moveTo(x + 3, wave(x + 3)); continue; } g.lineTo(x, wave(x)); }
    g.stroke();
  });
  g.globalCompositeOperation = 'lighter';
  // the vapour: flashes up from the feed's zone, rises through everything to the top
  const vs = tinted(COLV);
  for (let j = 0; j < 150; j++) {
    const per = 3 + R1() * 1.6, u = (T / per + R1()) % 1, x0 = lerp(262, 600, R1()), y0 = lerp(1190, 420, R1() ** .8);
    const y = y0 - 150 * u, x = x0 + 8 * Math.sin(u * 5 + j), r = 12 + 18 * u, wide = y > 640 ? 1 : 0;
    if (!wide && (x < 278 || x > 584)) continue;
    const inBed = VC.BEDS.some(([b0, b1]) => y > b0 + 6 && y < b1 - 6);   // over the packing it is mostly hidden
    g.globalAlpha = (inBed ? .07 : .2) * Math.sin(PI * u); g.drawImage(vs, x - r, y - r, 2 * r, 2 * r);
  }
  // the flash: the feed comes in at the left and its vapour billows up across the open zone
  for (let j = 0; j < 40; j++) {
    const per = 1.6 + R1() * .8, u = (T / per + R1()) % 1, side = R1(), x = lerp(262, 600, side) + 30 * u * (R1() - .5);
    const y = lerp(1190 - 60 * side * side, 1110, u), r = 14 + 26 * u;
    g.globalAlpha = .16 * Math.sin(PI * u); g.drawImage(tinted([255, 226, 190]), x - r, y - r, 2 * r, 2 * r);
  }
  // the flash zone: hot vapour puffs up out of the feed; drops of the wash liquid and the residue fall
  for (let j = 0; j < 26; j++) {
    const per = 1.2 + R1() * .6, u = (T / per + R1()) % 1, x = lerp(260, 600, R1()), y = lerp(1124, 1215, u * u), r = 1.6 + R1();
    g.globalAlpha = .55 * Math.sin(PI * u); g.drawImage(tinted(VCOL.wash), x - r, y - r * 2, 2 * r, 4 * r);
  }
  // each bed: sprayed from above, the liquid runs down through the packing (bright trickles), drips off the bottom
  VC.BEDS.forEach(([y0, y1, xl, xr], b) => {
    const col = b === 0 ? VCOL.lube : b === 1 ? VCOL.fuel : VCOL.wash, sp = tinted(col.map(v => Math.min(255, v * 1.2))), tip = VC.TIPS[b];
    const spw = tinted(col.map(v => lerp(v, 255, .55)));
    // the sprays: drops fan out of each nozzle in a cone down onto the bed
    VC.NOZ.forEach((nx, n) => {
      for (let j = 0; j < 20; j++) {
        const per = .55 + R1() * .25, u = (T / per + R1()) % 1, an = (R1() - .5) * 1.05, L = (y0 - tip) / Math.cos(an);
        const x = nx + Math.sin(an) * L * u, y = tip + Math.cos(an) * L * u, r = 1.4 + R1() * .8;
        g.globalAlpha = .95 * Math.sin(PI * Math.min(1, u * 1.15)); g.drawImage(spw, x - r, y - r, 2 * r, 2 * r);
      }
    });
    for (let j = 0; j < 90; j++) {
      const per = 2.4 + R1() * 1.6, u = (T / per + R1()) % 1, x = lerp(xl + 6, xr - 6, R1()) + 2 * Math.sin(u * 9 + j), y = lerp(y0 + 4, y1 - 4, u), r = 1.5 + R1();
      g.globalAlpha = .75 * Math.sin(PI * u); g.drawImage(sp, x - r, y - r * 2.6, 2 * r, 5.2 * r);
    }
    // drips off the bed's bottom: onto the chimney tray below (or, under the lowest bed, down to the bottom)
    const yEnd = b < 2 ? VC.TRAYS[b][0] - 2 : 1125;
    if (b < 2) for (let j = 0; j < 22; j++) {
      const per = .5 + R1() * .3, u = (T / per + R1()) % 1; let x = lerp(xl + 8, xr - 8, R1());
      if (VC.CHIM.some(cx => Math.abs(x - cx) < VC.CHW + 2)) continue;   // the chimneys' hats keep it out of them
      const y = lerp(y1, yEnd, u * u), r = 1.3;
      g.globalAlpha = .7 * Math.sin(PI * u); g.drawImage(sp, x - r, y - r * 2.4, 2 * r, 4.8 * r);
    }
  });
  g.restore();
  // ---- the flows in the pipes ----
  g.save(); g.globalCompositeOperation = 'lighter';
  flowGlow(g, [[-1400, VC.FEED], [300, VC.FEED]], T, 80, 34, 20, .95, 1, .42, 50);
  VC.DRAWS.forEach(([f, y, x0], i) => flowGlowC(g, [[x0, y], [2400, y]], T + i * .3, 45, 16, 9, VCOL[f], .6 * dr * hi(f), 24));
  flowGlowC(g, [[540, VC.BOT], [2400, VC.BOT]], T, 35, 16, 9, VCOL.residue, .6 * dr * hi('residue'), 30);
  flowGlowC(g, VC.VAC, T, 70, 16, 10, COLV, .3, 30); flowGlowC(g, VC.VAC2, T + .4, 70, 16, 10, COLV, .3, 30);
  g.restore();
  g.setTransform(1, 0, 0, 1, 0, 0);
}

async function initVacuum() {
  await Promise.all([load('vac_unit', 'assets/vac_unit.webp'), load('vac_column', 'assets/vac_column.webp')]);
  VU_COIL = vuCoil();
  VUFL = canvas(Math.ceil(2 * VU.FL_X0 * VU_K) + 2, (VU.FL_Y[1] - VU.FL_Y[0]) * VU_K);
}
