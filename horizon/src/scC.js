// ---------- C / E. the BOP cutaway: annular and pipe rams close, the pipe buckles; later the shear rams fail ----------
const T_ERUPT = 33.9, T_ANN = 36.2, T_RAM = 39.0, T_BUCKLE = 44.4, T_SHEAR = 56.0;
const CAM_C = [[33.9, 512, 640, 1.02], [35.2, 514, 395, 2.2], [38.4, 514, 395, 2.2], [38.95, 514, 880, 2.2], [40.9, 514, 880, 2.2], [41.9, 512, 470, 1.22], [43.4, 512, 470, 1.22], [44.4, 510, 690, 2.4], [46.7, 510, 690, 2.5]];
const CAM_E = [[54.4, 510, 700, 2.05], [55.7, 510, 696, 2.55], [58.3, 510, 692, 2.6], [59.7, 512, 520, 1.45], [61.8, 512, 500, 1.38]];
const RAM_BAR = 912, ANN_BAR = 414, PIPE0 = 548, PIPE1 = 853, BUCKLE_A = 7.5, TIP_Y = 684;
const annClose = T => ease((T - T_ANN) / 1.2);
const ramClose = T => ease((T - T_RAM) / 1.0);
const bendAt = T => BUCKLE_A * ease((T - T_BUCKLE) / 1.6);
const shearK = T => ease((T - T_SHEAR) / .9);
// how far each shear-ram block has travelled: the left blade meets the pipe at once (it is pressed against that side),
// the right one has 14 px to go; both stall on the flattened pipe with a gap between the tips
const shearL = T => 9 * shearK(T), shearR = T => 22 * shearK(T);
// the annulars are painted closed on the pipe. Open = the packer's inner face pulled back from the pipe: each row of
// the packer is squeezed toward the housing (nothing at the housing wall moves, the squeeze fades out at the packer's
// top and bottom), and the gap shows the dark far side of the packer.
const ANNS = [[306, 372, annClose], [446, 508, () => 0]];   // packer rows (upper closes, lower stays open)
function annular(c, T) {
  const pl = 503, pr = 529, xl = 440, xr = 592;
  for (const [y0, y1, kf] of ANNS) {
    const k = kf(T), g = 11 * (1 - k);
    if (g > .05) for (let y = y0; y < y1; y++) {
      const w = Math.pow(Math.sin(Math.PI * (y + .5 - y0) / (y1 - y0)), .5), d = g * w;
      if (d < .05) continue;
      c.fillStyle = '#160c0a'; c.fillRect(pl - d - .3, y, d + .3, 1.02); c.fillRect(pr, y, d + .3, 1.02);
      c.drawImage(A.cut, xl * 2, y * 2, (pl - xl) * 2, 2, xl, y, pl - xl - d, 1.02);
      c.drawImage(A.cut, pr * 2, y * 2, (xr - pr) * 2, 2, pr + d, y, xr - pr - d, 1.02);
    }
    if (k > 0 && k < 1) { glow(c, 458, y1 + 36, 30, 'rgba(255,70,50,.9)', .5 * Math.sin(Math.PI * k)); glow(c, 572, y1 + 36, 30, 'rgba(255,70,50,.9)', .5 * Math.sin(Math.PI * k)); }
  }
}
// one ram: the block and its operating rod move together by dx (side +1: the left ram, -1: the right one); the rod
// slides through the bonnet's gland, so it is clipped at the gland face (the cylinder, gland and bonnet stay put)
function ram(c, key, dx, side) {
  const r = G.cut.rams[key], rd = r.rod, b = r.block;
  c.save(); c.beginPath();
  if (side > 0) c.rect(r.gland, rd.y - 1, 400, rd.h + 2); else c.rect(r.gland - 400, rd.y - 1, 400, rd.h + 2);
  c.clip(); c.drawImage(A[key + '_rod'], rd.x + side * dx, rd.y, rd.w, rd.h); c.restore();
  c.drawImage(A[key + '_block'], b.x + side * dx, b.y, b.w, b.h);
}
// the drill pipe between the lower annular and the pipe rams, drawn slice by slice: buckled sideways by the
// pressure, flattened where the shear blades close on it
const pipeDx = (y, a) => -a * Math.sin(Math.PI * (y - PIPE0) / (PIPE1 - PIPE0));
function drillPipe(c, T) {
  const g = G.cut.pipe, a = bendAt(T), ks = shearK(T), img = A.pipe_strip, sw = img.width;
  const tipL = 495.5 + shearL(T), tipR = 535.5 - shearR(T);
  for (let y = PIPE0; y < PIPE1; y++) {
    let dx = pipeDx(y + .5, a), sx = 1, cx0 = 515.75 + dx;
    if (ks > 0) {   // squeezed between the blade tips: narrower toward the tip height, pinned to the gap between them
      const b = Math.exp(-(((y + .5 - TIP_Y) / 9) ** 2)), w0 = 25.5, room = Math.min(w0, Math.max(6, tipR - tipL));
      const wy = lerp(w0, room, b); sx = wy / w0; const mid = (tipL + tipR) / 2; cx0 = lerp(cx0, clamp(cx0, tipL + wy / 2, tipR - wy / 2), b);
      dx = cx0 - 515.75;
    }
    const w = g.w * sx;
    c.drawImage(img, 0, (y - PIPE0) * 2, sw, 2, cx0 - (515.75 - g.x) * sx, y, w, 1.04);
  }
  if (ks > 0) {   // the crushed, torn pipe wall at the blades
    const s = clamp(ks * 1.5);
    c.save(); c.globalAlpha = s; c.strokeStyle = 'rgba(30,20,16,.85)'; c.lineWidth = 1.2;
    for (const yy of [678, 684, 690]) { c.beginPath(); c.moveTo(tipL + 1, yy); c.quadraticCurveTo((tipL + tipR) / 2, yy + (yy - 684) * .3 + 1.5, tipR - 1, yy); c.stroke(); }
    c.strokeStyle = 'rgba(255,235,200,.6)'; c.lineWidth = .7; c.beginPath(); c.moveTo(tipL + 1, 681); c.lineTo(tipR - 1, 682); c.stroke(); c.restore();
  }
}
function rams(c, T) {
  const kp = ramClose(T), dp = -22 * (1 - kp);   // pulled back 22 px when open (clear of the bonnet)
  ram(c, 'pL', dp, 1); ram(c, 'pR', dp, -1);
  if (kp > 0 && kp < 1) for (const x of [325, 702]) glow(c, x, 880, 34, 'rgba(255,60,40,.9)', .6 * Math.sin(Math.PI * kp));
  const ks = shearK(T);
  ram(c, 'sL', shearL(T), 1); ram(c, 'sR', shearR(T), -1);
  if (ks > 0 && ks < 1) for (const x of [380, 650]) glow(c, x, 698, 30, 'rgba(255,60,40,.9)', .6 * Math.sin(Math.PI * ks));
  if (ks > .2 && ks < .9) {   // sparks where the blades bite
    const q = (ks - .2) / .7, x0 = (495.5 + shearL(T) + 535.5 - shearR(T)) / 2;
    for (let i = 0; i < 26; i++) { const R = rng(i + 77 + Math.floor(T * 30)), an = R() * TAU, d = 6 + 30 * R() * q; c.globalAlpha = 1 - q * .6; c.strokeStyle = '#ffd98a'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(x0, TIP_Y); c.lineTo(x0 + Math.cos(an) * d, TIP_Y + Math.sin(an) * d * .6); c.stroke(); }
    c.globalAlpha = 1; glow(c, x0, TIP_Y, 30, 'rgba(255,220,150,1)', .8 * Math.sin(Math.PI * q));
  }
}
// gas and mud racing up the bore; the annular holds most of it back (but leaks), the pipe rams stop it from below
function boreFlow(c, T, film) {
  const tA = T_ANN + .75, tR = T_RAM + .9;
  for (let i = 0; i < 900; i++) {
    const R = rng(9000 + i), ts = 27 + 19.5 * R(), age = T - ts; if (age < 0) continue;
    const v = 240 + 120 * R(), y0 = 1560 + 40 * R(), leaker = R() < .3, mud = R() < .38;
    let y = y0 - v * age;
    const yAt = tt => y0 - v * (tt - ts);
    if (T > tR && yAt(tR) > RAM_BAR) y = Math.max(y, RAM_BAR + 4 + 60 * R() * R());           // held under the closed rams
    if (T > tA && yAt(tA) > ANN_BAR && !(T > tR && yAt(tR) > RAM_BAR)) {
      if (!leaker) y = Math.max(y, ANN_BAR + 6 + 40 * R() * R());
      else { const tr = tA + 3.5 * R(), yy = ANN_BAR - (v * .7) * (T - tr); y = T < tr ? Math.max(y, ANN_BAR + 4) : Math.max(y, Math.min(yy, ANN_BAR)); }
    }
    if (y < -60 || y > 1536) continue;
    const left = R() < .5, wob = Math.sin(age * 5 + i) * 1.2;
    const x = left ? 496.5 + 5.5 * R() + wob : 529 + 6 * R() + wob;
    if (mud) { c.globalAlpha = .7; c.strokeStyle = R() < .5 ? '#7a5428' : '#a87a3c'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + 6 + 6 * R()); c.stroke(); }
    else { const r = Math.min(4.2, (1.2 + 1.2 * R()) * (1 + (1536 - y) / 900)); c.globalAlpha = .9; c.strokeStyle = 'rgba(235,248,255,.95)'; c.lineWidth = .6; c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke(); c.fillStyle = 'rgba(200,230,255,.22)'; c.fill(); }
  }
  c.globalAlpha = 1;
}
// after the shear rams stall: oil and gas forced through the gap and the torn pipe fill the bore above them (drawn
// behind the pipe: in the cutaway the fluid in front of the pipe is cut away with the steel)
function oilBehind(c, T) {
  const k = lin(T, T_SHEAR + .6, .8); if (k <= 0) return;
  const l = layerBegin(c); l.beginPath(); l.rect(494, -60, 44, TIP_Y + 60); l.clip();
  PAT.oil.setTransform(new DOMMatrix([.5, 0, 0, .5, 494, -(T - T_SHEAR) * 260])); l.fillStyle = PAT.oil; l.fillRect(494, -60, 44, TIP_Y + 60);
  layerEnd(c, .62 * k);
  c.drawImage(A.cut, 503.5 * 2, 0, 24.5 * 2, PIPE0 * 2, 503.5, 0, 24.5, PIPE0);   // the pipe above the buckled section, in front
}
// after the shear rams stall: oil and gas forced through the gap and the torn pipe, up the bore
function blowFlow(c, T) {
  const k = lin(T, T_SHEAR + .6, .8); if (k <= 0) return;
  const x0 = (495.5 + shearL(T) + 535.5 - shearR(T)) / 2;
  for (let i = 0; i < 420; i++) {
    const R = rng(12000 + i), per = 1.4 + .8 * R(), q = ((T - T_SHEAR) / per + R()) % 1, y = TIP_Y - q * (TIP_Y + 80);
    const spread = clamp(q * 8), x = lerp(x0 + (R() - .5) * 6, R() < .5 ? 497 + 6 * R() : 529 + 6 * R(), spread) + Math.sin(q * 30 + i) * 1.2;
    if (R() < .55) { c.globalAlpha = .9 * k; c.fillStyle = '#2a1606'; c.beginPath(); c.arc(x, y, 1 + R(), 0, TAU); c.fill(); }
    else { c.globalAlpha = .85 * k; c.strokeStyle = 'rgba(235,248,255,.9)'; c.lineWidth = .6; c.beginPath(); c.arc(x, y, 1.2 + 1.6 * R(), 0, TAU); c.stroke(); }
  }
  c.globalAlpha = 1;
  glow(c, x0, TIP_Y - 4, 16, 'rgba(60,35,15,1)', .5 * k);
}
function pods(c, T, t0, t1) {
  const k = win(T, t0, t1, .3); if (k <= 0) return;
  const blink = .5 + .5 * Math.sin(T * 14);
  for (const [x0, y0, x1, y1, col] of [[244, 316, 384, 484, 'rgba(80,170,255,'], [636, 344, 776, 490, 'rgba(255,220,80,']]) {
    c.save(); c.globalAlpha = k * (.25 + .2 * blink); c.strokeStyle = col + '1)'; c.lineWidth = 4; c.shadowColor = col + '1)'; c.shadowBlur = 18; c.strokeRect(x0, y0, x1 - x0, y1 - y0); c.restore();
    for (let i = 0; i < 6; i++) glow(c, x0 + 22 + i * 19, y0 + 40, 7, 'rgba(120,255,140,1)', k * (i % 2 ? blink : 1 - blink));
  }
  for (const p of [[[300, 486], [300, 600], [338, 698]], [[700, 492], [700, 600], [692, 698]]]) {
    const L = lenOf(p), tot = L[L.length - 1];
    for (let d = ((T * 220) % 40); d < tot; d += 40) { const q = pat(p, L, d); glow(c, q[0], q[1], 7, 'rgba(255,80,60,1)', k * .85); }
  }
}
function rovCut(c, t) {
  const g = G.cut.rov, b = Math.sin(t * 1.3) * 1.6, bx = Math.sin(t * .7 + 1) * 1.0;
  place(c, 'rov_cut', g, bx, b);
  for (const [x, y] of [[873, 442], [938, 432], [900, 488]]) glow(c, x + bx, y + b, 22, 'rgba(220,240,255,1)', .45 + .15 * Math.sin(t * 9 + x));
}
const LABELS_C = [
  [34.9, 36.8, 590, 342, 300, -30, 'Annular preventer'],
  [37.0, 38.5, 590, 342, 300, -30, 'Annular closes, but leaks', 1],
  [39.4, 41.0, 600, 880, 330, 0, 'Pipe rams close and seal'],
  [41.8, 43.5, 516, 60, 330, 40, 'Gas already in the riser', 1],
  [45.0, 46.7, 506, 640, -350, -20, 'Drill pipe buckles off-centre', 1],
  [54.8, 56.7, 430, 699, -330, 0, 'Blind shear rams'],
  [57.0, 61.6, 509, 684, 330, -50, 'Pipe off-centre: the rams cannot seal', 1],
  [59.8, 61.8, 516, 300, 330, 20, 'Oil and gas keep coming'],
];
function sceneBOP(c, t, K) {
  clear(c, '#020610'); const cm = camAt(K, t);
  const sh = (t > T_RAM + .8 && t < T_RAM + 1.2 ? 2 : 0) + (t > T_SHEAR + .3 && t < T_SHEAR + 1.1 ? 3 : 0);
  applyCam(c, cm, sh, t);
  sideFills(c, 'cut', 1024, 1536); pic(c, 'cut');
  rovCut(c, t);
  oilBehind(c, t);
  drillPipe(c, t);
  annular(c, t);
  if (t < 50) boreFlow(c, t);
  rams(c, t);
  blowFlow(c, t);
}
