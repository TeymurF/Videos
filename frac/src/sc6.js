// ---------- 7. the block: the stage is pumped, the rock splits, the sand goes in, the water flushes, the pumps stop ----------
// block2x.png is the fractured block with its fractures taken out; each fracture is put back from its own layers (water,
// sand), grown out from where the well crosses it (the perforations). The four on the left are this stage's; the two
// right of the plug are the last stage's: closed, propped by the sand they hold. A slot cut along the casing shows the
// flow inside: down to the plug and out through the perforations.
const C7 = {};
const T7 = { open: .5, brk: 3.92, grow: 4.9, sandA: 10.85, bankA: 11.3, bankB: 15.6, flush: 15.3, stop: 17.33 };
const wy7 = x => 582 - .0992 * (x - 230), wr7 = x => 37 - .0115 * (x - 230);
// the pump rate (0..1 of 100 bbl/min) and the sand in the slurry (lb/gal), against scene time
function rate7(t) {
  if (t < T7.open) return 0;
  let q = 0;
  for (const [a, v] of [[.5, .2], [1.1, .5], [1.7, .8], [2.3, 1]]) if (t > a) q = lerp(q, v, smooth((t - a) / .35));   // stepped up
  if (t > T7.stop) q *= Math.max(0, 1 - (t - T7.stop) / .18);
  return q;
}
function sand7(t) {   // lb/gal at the blender, stepped up, then the flush
  if (t < T7.sandA || t >= T7.flush) return 0;
  return .5 * (1 + Math.floor((t - T7.sandA) / .9));
}
INIT_HOOKS.push(() => {
  if (!G.block) return;
  C7.L = G.block.lens.map(L => {
    const n = L.lo.length, pts = [];
    for (let j = 0; j < n; j++) pts.push([L.lo[j], L.y0 + 2 * j]);
    pts.push([(L.lo[n - 1] + L.hi[n - 1]) / 2, L.bot]);
    for (let j = n - 1; j >= 0; j--) pts.push([L.hi[j], L.y0 + 2 * j]);
    const ax = Math.max(...L.hi.map(v => v - L.xw), ...L.lo.map(v => L.xw - v)), ay = Math.max(L.yw - L.top, L.bot - L.yw);
    return { ...L, pts, ax, ay, cx: L.lo.map((v, j) => (v + L.hi[j]) / 2) };
  });
  C7.start = [3.92, 4.04, 3.98, 4.12];                                  // each cluster breaks down
  // the flow down the casing, tabulated: how far it has gone
  const dt = 1 / 240, n = Math.ceil(19 / dt);
  C7.fx = new Float32Array(n + 1); C7.dt = dt;
  for (let i = 0; i < n; i++) C7.fx[i + 1] = C7.fx[i] + 700 * rate7(i * dt) * dt;
  // the slot's particles: each leaves by one of the four clusters
  const R = rng(707); C7.sp = [];
  for (let i = 0; i < 190; i++) { const k = Math.floor(R() * 4); C7.sp.push({ k, ph: R(), v: (R() - .5) * 1.6, r: R(), sz: R() }); }
  // the fractures' particles
  C7.lp = [0, 1, 2, 3].map(k => { const RL = rng(800 + k), a = []; for (let i = 0; i < 120; i++) a.push({ s: T7.brk + .05 + (T7.stop - T7.brk) * (i + RL()) / 120, th: RL() * TAU, d: .25 + .75 * Math.sqrt(RL()), r: RL(), w: RL() }); return a; });
  C7.ok = true;
  TL.block = { pumps: SC.block[0] + T7.open, crack: SC.block[0] + T7.brk, sand: SC.block[0] + T7.sandA, flush: SC.block[0] + T7.flush, stop: SC.block[0] + T7.stop };
});
const fx7 = t => { const j = clamp(t / C7.dt, 0, C7.fx.length - 1), i = Math.floor(j), w = j - i; return C7.fx[i] + (C7.fx[Math.min(i + 1, C7.fx.length - 1)] - C7.fx[i]) * w; };
function fxInv7(X) { let a = 0, b = C7.fx.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (C7.fx[m] < X) a = m; else b = m; } return a * C7.dt; }
// how far each fracture has grown (0..1 of the painted one): fast at first, slowing (a radial fracture's radius goes
// as about t^0.45)
const grow7 = (t, k) => Math.pow(clamp((t - C7.start[k]) / T7.grow), .5);
// the top of each sand bank, rising from the fracture's bottom to the painted top
const bank7 = (t, L) => lerp(L.bot + 2, L.sand - 6, smooth((t - T7.bankA) / (T7.bankB - T7.bankA)));
// with the pumps stopped the water leaks off into the rock and the walls come together: shut where nothing holds them
// apart, held open where the sand lies (0..1, quick at first)
const close7 = t => { const u = clamp((t - T7.stop - .04) / 1.0); return 1 - Math.pow(1 - u, 2.2); };

// ---------- the camera ----------
const CAM7 = { base: [1040, 500, 2.7], moves: [
  [0.0, 3.6, -270, 26, 1.3 / 2.7],                    // out from the plug, to the block
  [4.0, 9.6, -20, 4, 1.42 / 1.3],                     // a slow push as the fractures grow
  [9.9, 13.0, 140, 54, 2.15 / 1.42],                  // in on the sand settling
  [14.6, 17.6, -110, -50, 1.5 / 2.15]] };             // out to the casing, flushed, and the pumps stopping
function cam7(t) {
  const cm = camMoves(CAM7.base, CAM7.moves, t, 1536, 1024);
  const u = t - T7.brk; if (u > 0 && u < .6) { const e = Math.exp(-u / .12); cm.cx += 2.2 * e * Math.sin(u * 80) / cm.s; cm.cy += 1.6 * e * Math.cos(u * 67) / cm.s; }
  return cm;
}

// ---------- drawing ----------
// the outline, grown to g of the painted one, and closed by cl: above the sand the walls come together to a crack;
// they come down onto the top of the sand, which holds them where they were
function lensPath7(c, L, g, cl = 0) {
  const n = L.lo.length;
  c.beginPath();
  L.pts.forEach(([x, y], i) => {
    if (cl > 0) {
      const j = i < n ? i : i > n ? 2 * n - i : n - 1, xc = L.cx[Math.min(j, n - 1)], m = 1 - smooth((y - (L.sand - 22)) / 16);
      x = xc + (x - xc) * (1 - .965 * cl * m);
    }
    c.lineTo(L.xw + (x - L.xw) * g, L.yw + (y - L.yw) * g);
  });
  c.closePath();
}
// a closed fracture's crack, dark against the rock
function crack7(c, L, g, cl) {
  c.save();
  // not across the casing, which is in front
  c.beginPath(); c.rect(-100, -100, 1800, 1300);
  c.moveTo(L.xw - 90, wy7(L.xw - 90) - wr7(L.xw - 90) + 1); c.lineTo(L.xw + 90, wy7(L.xw + 90) - wr7(L.xw + 90) + 1); c.lineTo(L.xw + 90, wy7(L.xw + 90) + wr7(L.xw + 90) - 1); c.lineTo(L.xw - 90, wy7(L.xw - 90) + wr7(L.xw - 90) - 1); c.closePath();
  c.clip('evenodd');
  lensPath7(c, L, g, cl); c.lineJoin = 'round';
  c.strokeStyle = `rgba(13,10,8,${.35 * cl})`; c.lineWidth = 3.2 / CAM.s; c.stroke();
  c.strokeStyle = `rgba(8,6,5,${.75 * cl})`; c.lineWidth = 1.3 / CAM.s; c.stroke();
  c.restore();
}
function drawLens7(c, t, k) {
  const L = C7.L[k], g = grow7(t, k); if (g <= 0) return;
  const [x0, y0, x1, y1] = L.box, cl = close7(t), wa = 1 - cl;
  c.save(); lensPath7(c, L, g, cl); c.clip();
  // the water, and light playing in it while it flows
  c.globalAlpha = wa; c.drawImage(A['blk_w' + (k + 1)], x0, y0, x1 - x0, y1 - y0);
  const fl = rate7(t);
  if (fl > .01) {
    PAT.caustic.setTransform(new DOMMatrix([.35, 0, 0, .35, L.xw + 40 * t, L.yw - 25 * t]));
    c.globalCompositeOperation = 'screen'; c.globalAlpha = .13 * fl * wa; c.fillStyle = PAT.caustic; c.fillRect(x0, y0, x1 - x0, y1 - y0);
    c.globalCompositeOperation = 'source-over';
  }
  // the sand bank, building up from the bottom
  if (t > T7.bankA) {
    const yb = bank7(t, L);
    c.save(); c.beginPath(); c.rect(x0 - 5, yb, x1 - x0 + 10, y1 - yb + 5); c.clip(); c.globalAlpha = 1;
    c.drawImage(A['blk_s' + (k + 1)], x0, y0, x1 - x0, y1 - y0);
    c.restore();
  }
  drawLensParticles7(c, t, k, L, g);
  c.restore();
  if (cl > 0) crack7(c, L, g, cl);
  // the fracture's front, bright while it runs out
  const fr = 1 - smooth((t - C7.start[k] - T7.grow * .55) / (T7.grow * .5));
  if (fr > .01) {
    c.save(); lensPath7(c, L, g); c.strokeStyle = `rgba(185,232,255,${.75 * fr})`; c.lineWidth = 2.2 / CAM.s; c.stroke();
    c.globalAlpha = .35 * fr; c.lineWidth = 7 / CAM.s; c.strokeStyle = 'rgba(120,200,255,.5)'; c.stroke(); c.restore();
  }
}
function drawLensParticles7(c, t, k, L, g) {
  const yb = t > T7.bankA ? bank7(t, L) : L.bot;
  for (const p of C7.lp[k]) {
    const a = t - p.s; if (a < 0 || a > 2.2) continue;
    if (rate7(p.s) < .3) continue;
    const conc = sand7(p.s - .5), isSand = conc > 0 && p.w < .35 + .25 * conc;
    const dist = p.d * (1 - Math.exp(-a / .45));
    let x = L.xw + Math.cos(p.th) * dist * L.ax * g, y = L.yw + Math.sin(p.th) * dist * L.ay * g;
    let al = clamp(a / .12) * (1 - clamp((a - 1.5) / .7));
    if (isSand) {
      y += 150 * a * a * (.6 + .6 * p.r);                    // it sinks as the flow slows
      if (y > yb - 1) { al *= 1 - clamp((y - yb) / 6); y = Math.min(y, yb + 2); }
      const sz = .7 + 1.0 * clamp((p.s - T7.sandA) / 3.5) + .4 * p.r;   // fine grains first, then coarser
      c.globalAlpha = .9 * al; c.fillStyle = p.r < .5 ? '#d8c08e' : '#bfa06c';
      c.beginPath(); c.arc(x, y, sz, 0, TAU); c.fill();
    } else {
      c.globalAlpha = .35 * al; c.fillStyle = '#cfeefc';
      c.beginPath(); c.arc(x, y, .6 + .5 * p.r, 0, TAU); c.fill();
    }
  }
  c.globalAlpha = 1;
}
function drawOldLens7(c, k) {
  // the last stage's, as this stage's will be: closed to a crack, held open where its sand lies
  const L = C7.L[k], [x0, y0, x1, y1] = L.box;
  c.save(); lensPath7(c, L, 1, 1); c.clip();
  c.save(); c.beginPath(); c.rect(x0 - 5, L.sand - 6, x1 - x0 + 10, y1 - L.sand + 10); c.clip(); c.drawImage(A['blk_s' + (k + 1)], x0, y0, x1 - x0, y1 - y0); c.restore();
  c.restore();
  crack7(c, L, 1, 1);
}
// the slot along the casing: its bore, the flow in it, the plug. The plug is the one set in the last shot, its ball
// on its seat in the cage, drawn from the same sprites at this casing's size (its bore 24.7 px across here, 112.85 there),
// set between this stage's last cluster and the last stage's first; the slot ends on it, the rest is under the steel
const SLOT7 = { x0: 252, x1: 1092, f: .46, p0: 986, k: .219 };
const ANG7 = Math.atan(-.0992);
function slotPath7(c, x0, x1, f) {
  c.beginPath(); c.moveTo(x0, wy7(x0) - f * wr7(x0)); c.lineTo(x1, wy7(x1) - f * wr7(x1)); c.lineTo(x1, wy7(x1) + f * wr7(x1)); c.lineTo(x0, wy7(x0) + f * wr7(x0)); c.closePath();
}
function drawSlot7(c, t) {
  const S = SLOT7, N = 14;
  c.save(); slotPath7(c, S.x0, S.x1, S.f); c.clip();
  // the bore's far wall curving away: in the shadow of the cut's upper edge at the top, lit a little below the middle
  for (let i = 0; i < N; i++) {
    const xa = lerp(S.x0, S.x1, i / N) - .5, xb = lerp(S.x0, S.x1, (i + 1) / N) + .5, xm = (xa + xb) / 2, h = S.f * wr7(xm) * 1.02, ym = wy7(xm);
    const gr = c.createLinearGradient(xm - .0987 * h, ym - .995 * h, xm + .0987 * h, ym + .995 * h);
    gr.addColorStop(0, '#050b0f'); gr.addColorStop(.16, '#08141a'); gr.addColorStop(.5, '#16303b'); gr.addColorStop(.64, '#1d3b47'); gr.addColorStop(.86, '#10232c'); gr.addColorStop(1, '#09151b');
    c.fillStyle = gr; c.beginPath(); c.moveTo(xa, wy7(xa) - h * 1.1); c.lineTo(xb, wy7(xb) - h * 1.1); c.lineTo(xb, wy7(xb) + h * 1.1); c.lineTo(xa, wy7(xa) + h * 1.1); c.closePath(); c.fill();
  }
  // the flow: specks of water, or sand grains when there is sand in it; each leaves by its cluster
  const X = fx7(t);
  for (const p of C7.sp) {
    const xe = C7.L[p.k].xw, span = xe - S.x0, P = span + 90;
    const d = ((p.ph * P + X) % P + P) % P; if (d > span) continue;
    const x = S.x0 + d, y = wy7(x) + p.v * S.f * wr7(x) * .85;
    const tIn = fxInv7(X - d), conc = sand7(tIn), isSand = conc > 0 && p.r < .3 + .25 * conc;
    const v = 700 * rate7(t), streak = Math.min(16, v / 60);
    const al = clamp((span - d) / 14) * clamp(d / 20);
    if (isSand) { c.globalAlpha = .95 * al; c.strokeStyle = p.sz < .5 ? '#d6be8a' : '#b89a66'; c.lineWidth = 1.4 + 1.2 * clamp((tIn - T7.sandA) / 3.5) + .5 * p.sz; }
    else { c.globalAlpha = .45 * al; c.strokeStyle = '#d4f0ff'; c.lineWidth = .9 + .6 * p.sz; }
    c.lineCap = 'round'; c.beginPath(); c.moveTo(x - streak, y + .0992 * streak); c.lineTo(x, y); c.stroke();
  }
  c.globalAlpha = 1;
  // the plug, set, its ball on the seat
  c.save(); c.translate(S.p0, wy7(S.p0)); c.rotate(ANG7); c.scale(S.k, S.k); drawPlug6(c, 1e3, G.ts.plug.n - 1, true); c.restore();
  // the upper edge's shadow on what is inside
  c.lineCap = 'butt';
  for (const [w, a] of [[5.5, .22], [2.8, .3]]) {
    c.strokeStyle = `rgba(0,0,0,${a})`; c.lineWidth = w;
    c.beginPath(); c.moveTo(S.x0, wy7(S.x0) - S.f * wr7(S.x0)); c.lineTo(S.x1, wy7(S.x1) - S.f * wr7(S.x1)); c.stroke();
  }
  // the lower cut face of the steel, seen from a little above: a narrow lit band, its inner edge dark
  const bot = x => wy7(x) + S.f * wr7(x), wt = 1.25;
  c.beginPath(); c.moveTo(S.x0, bot(S.x0)); c.lineTo(S.x1, bot(S.x1)); c.lineTo(S.x1, bot(S.x1) - wt); c.lineTo(S.x0, bot(S.x0) - wt); c.closePath();
  c.fillStyle = 'rgba(150,158,164,.92)'; c.fill();
  c.strokeStyle = 'rgba(20,24,27,.85)'; c.lineWidth = .6; c.beginPath(); c.moveTo(S.x0, bot(S.x0) - wt); c.lineTo(S.x1, bot(S.x1) - wt); c.stroke();
  c.restore();
  // the cut's edges: bright where the steel catches the light, a dark line outside
  c.save(); c.lineCap = 'round';
  const edge = (fn, s0, s1) => { c.beginPath(); c.moveTo(S.x0, fn(S.x0, s0)); c.lineTo(S.x1, fn(S.x1, s1)); c.stroke(); };
  c.strokeStyle = 'rgba(0,0,0,.5)'; c.lineWidth = 2.4 / CAM.s;
  for (const s of [-1, 1]) edge(x => wy7(x) + s * (S.f * wr7(x) + 1.6), 0, 0);
  c.strokeStyle = 'rgba(225,230,233,.75)'; c.lineWidth = 1.3 / CAM.s;
  for (const s of [-1, 1]) edge(x => wy7(x) + s * S.f * wr7(x), 0, 0);
  // and its ends, across the casing
  for (const x of [S.x0, S.x1]) {
    const h = S.f * wr7(x), dx = .0987 * h;
    c.strokeStyle = 'rgba(0,0,0,.55)'; c.lineWidth = 2.2 / CAM.s; c.beginPath(); c.moveTo(x - dx + (x === S.x1 ? 1.2 : -1.2), wy7(x) - h); c.lineTo(x + dx + (x === S.x1 ? 1.2 : -1.2), wy7(x) + h); c.stroke();
    c.strokeStyle = 'rgba(225,230,233,.6)'; c.lineWidth = 1.1 / CAM.s; c.beginPath(); c.moveTo(x - dx, wy7(x) - h); c.lineTo(x + dx, wy7(x) + h); c.stroke();
  }
  c.restore();
}
function drawBlock7(c, t) {
  c.fillStyle = '#050505'; c.fillRect(-600, -400, 1536 + 1200, 1024 + 800);
  pic(c, 'block');
  drawOldLens7(c, 4); drawOldLens7(c, 5);
  for (let k = 0; k < 4; k++) drawLens7(c, t, k);
  drawSlot7(c, t);
}
function scene_block(c, t) {
  clear(c, '#050505');
  if (!C7.ok) return;
  camBlurDraw(c, cam7, t, x => drawBlock7(x, t));
}
function labels_block(c, t, T) {
  if (!C7.ok) return;
  const t0 = SC.block[0], L = C7.L, S = SLOT7;
  labels(c, T, [
    [t0 + .6, t0 + 3.7, S.p0 + 62, wy7(S.p0 + 62) - S.f * wr7(S.p0 + 62), -40, -150, 'Plug'],
    [t0 + 1.4, t0 + 3.8, L[4].xw + 2, L[4].sand + 30, 60, 130, 'Previous stage'],
    [t0 + 6.0, t0 + 10.3, L[2].xw + 12, L[2].top + 70, 80, -70, 'Fracture'],
    [t0 + 11.6, t0 + 15.0, L[3].xw + 4, L[3].sand + 40, 80, 120, 'Sand'],
    [t0 + 15.6, t0 + 17.6, 560, wy7(560) + S.f * wr7(560) - 2, -40, 150, 'Clean water']]);
  const a = win(T, t0 + 4.4, t0 + 17.6, .5);
  if (a > 0) { c.save(); c.globalAlpha = .75 * a; c.font = font(24, 600); c.fillStyle = '#d7e3ee'; c.textBaseline = 'alphabetic'; c.fillText('Width exaggerated · not to scale', 72, H - 60); c.restore(); }
}

// ---------- the treatment chart: pressure, rate and sand against the stage's time ----------
const CH7 = { x: W - 60 - 480, y: 60, w: 480, h: 250, min: 130 };
function press7(t) {   // surface treating pressure, psi
  if (t < T7.open) return 0;
  let p;
  if (t < T7.brk) p = 9700 * (1 - Math.exp(-(t - T7.open) / 1.15));
  else if (t < T7.brk + .14) p = lerp(9700 * (1 - Math.exp(-(T7.brk - T7.open) / 1.15)), 9950, (t - T7.brk) / .14);
  else p = 8450 + 1500 * Math.exp(-(t - T7.brk - .14) / .28) + 60 * Math.sin(t * 7.1) + 35 * Math.sin(t * 13.7);
  if (t > T7.sandA + .8) p += 420 * smooth((t - T7.sandA - .8) / 4);     // the sand, heavier, raising it
  if (t > T7.flush + .9) p -= 560 * smooth((t - T7.flush - .9) / 1.2);   // the sand out of the casing
  if (t > T7.stop) { const isip = 5650 - 120 * (t - T7.stop); p = lerp(p, isip, smooth((t - T7.stop) / .22)); }
  return p;
}
function overlayCharts(c, T) {
  if (!C7.ok) return;
  const t = T - SC.block[0], a = win(T, SC.block[0] + .9, SC.block[1] + .55, .5); if (a <= 0) return;
  const { x, y, w, h } = CH7, px = x + 70, py = y + 56, pw = w - 70 - 52, ph = h - 56 - 44;
  const tm = tt => (tt - T7.open) / (T7.stop + .9 - T7.open);          // the stage, start to shut-in, across the plot
  c.save(); c.globalAlpha = a;
  panel(c, x, y, w, h, 1);
  c.fillStyle = '#ffb703'; c.font = font(18, 700); c.textBaseline = 'alphabetic'; c.fillText('TREATMENT', x + 20, y + 32);
  // the values now
  const P = press7(t), Q = 100 * rate7(t), Sd = sand7(t);
  c.font = font(17, 600); c.textAlign = 'right';
  c.fillStyle = '#ff8a5c'; c.fillText(`${(Math.round(P / 10) * 10).toLocaleString('en-US')} psi`, x + w - 18, y + 32);
  c.fillStyle = '#7cc6ff'; c.fillText(`${Q.toFixed(0)} bbl/min`, x + w - 116, y + 32);
  c.fillStyle = '#e2c387'; c.fillText(`${Sd.toFixed(1)} lb/gal`, x + w - 236, y + 32);
  c.textAlign = 'left';
  // axes
  c.strokeStyle = 'rgba(205,220,240,.35)'; c.lineWidth = 1;
  for (let i = 0; i <= 4; i++) { const yy = py + ph - ph * i / 4; c.beginPath(); c.moveTo(px, yy); c.lineTo(px + pw, yy); c.stroke(); }
  c.fillStyle = 'rgba(225,232,240,.8)'; c.font = font(15, 600); c.textAlign = 'right';
  for (let i = 0; i <= 4; i += 2) c.fillText((i * 2500).toLocaleString('en-US'), px - 8, py + ph - ph * i / 4 + 5);
  c.textAlign = 'left'; c.fillText('psi', px - 44, py - 12);
  c.textAlign = 'center';
  for (let m = 0; m <= 120; m += 30) { const xx = px + pw * (m / CH7.min) * 1.0; if (xx <= px + pw + 1) c.fillText(m === 0 ? '0' : `${m}`, xx, py + ph + 22); }
  c.fillText('min', px + pw + 34, py + ph + 22);
  c.textAlign = 'left';
  // the curves, drawn as far as now
  const tEnd = Math.min(t, T7.stop + .9), n = 180;
  const X = tt => px + pw * clamp(tm(tt)), Yp = p => py + ph - ph * p / 10000, Yq = q => py + ph - ph * q / 125, Ys = s => py + ph - ph * s / 5;
  if (tEnd > T7.open) {
    // sand concentration, a filled step
    c.beginPath(); c.moveTo(X(T7.open), Ys(0));
    for (let i = 0; i <= n; i++) { const tt = T7.open + (tEnd - T7.open) * i / n; c.lineTo(X(tt), Ys(sand7(tt))); }
    c.lineTo(X(tEnd), Ys(0)); c.closePath(); c.fillStyle = 'rgba(226,195,135,.35)'; c.fill(); c.strokeStyle = '#e2c387'; c.lineWidth = 1.6; c.stroke();
    for (const [f, col, wdt] of [[tt => Yq(100 * rate7(tt)), '#7cc6ff', 2.2], [tt => Yp(press7(tt)), '#ff8a5c', 2.6]]) {
      c.beginPath(); for (let i = 0; i <= n; i++) { const tt = T7.open + (tEnd - T7.open) * i / n; c.lineTo(X(tt), f(tt)); }
      c.strokeStyle = col; c.lineWidth = wdt; c.stroke();
    }
    c.fillStyle = '#fff'; c.beginPath(); c.arc(X(tEnd), Yp(press7(tEnd)), 4, 0, TAU); c.fill();
  }
  // where the rock broke, and the pressure with the pumps stopped
  c.font = font(16, 700);
  const ab = win(t, T7.brk + .05, 99, .3);
  if (ab > 0) { const xb = X(T7.brk + .14), yb = Yp(9950); c.globalAlpha = a * ab; c.fillStyle = '#fff'; c.textAlign = 'left'; c.fillText('Breakdown', xb + 10, yb + 4); c.beginPath(); c.arc(xb, yb, 3.5, 0, TAU); c.fill(); }
  const ai = win(t, T7.stop + .18, 99, .25);
  if (ai > 0) { const xi = X(T7.stop + .22), yi = Yp(press7(T7.stop + .22)); c.globalAlpha = a * ai; c.fillStyle = '#fff'; c.textAlign = 'right'; c.fillText('ISIP', xi - 8, yi + 20); c.beginPath(); c.arc(xi, yi, 3.5, 0, TAU); c.fill(); }
  c.restore();
}
