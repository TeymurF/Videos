// ---------- 3. the blender in cutaway ----------
const CAM_3 = [[0, 640, 395, 1.5], [4.2, 790, 440, 1.38], [7.8, 850, 500, 1.27]];
const AUG_V = 55, STREAM_V = 300, AGI_RPS = 1.1;
function augerShader(S, t) {   // inside each tube the screw's flights (and the sand between them) travel up the axis
  const a = G.blender.aug, th = a.th * Math.PI / 180, c = Math.cos(th), s = Math.sin(th), cx = a.c[0], cy = a.c[1];
  return (x, y) => {
    const dx = x - cx, dy = y - cy, xr = cx + c * dx - s * dy, yr = cy + s * dx + c * dy;
    let tb = a.tubes[0]; if (yr > tb.y1 + 5) tb = a.tubes[1];
    const P = tb.P, d = (AUG_V * t) % P, w = d / P;
    // two candidates one pitch apart, blended so the wrap never jumps (exact for a perfectly periodic screw)
    let x1 = xr - d, x2 = xr - d + P;
    while (x1 < tb.x0) x1 += P; while (x2 > tb.x1) x2 -= P; while (x2 < tb.x0) x2 += P;
    const ry = yr - cy;
    samp(S, cx + c * (x1 - cx) + s * ry, cy - s * (x1 - cx) + c * ry); let r = SR_ * (1 - w), g = SG_ * (1 - w), b = SB_ * (1 - w);
    samp(S, cx + c * (x2 - cx) + s * ry, cy - s * (x2 - cx) + c * ry); r += SR_ * w; g += SG_ * w; b += SB_ * w;
    OR = r; OG = g; OB = b; OA = 1;
  };
}
// the slurry's circulation in the cut plane: a pitched-blade agitator pumps down along the shaft, out along the
// bottom, up the walls and back in under the surface (two cells, mirror images); plus turbulence
const TUB = { xl: 677, xc: 915, xr: 1111, ys: 392 };
const tubBottom = x => x < 885 ? 648 + (x - 677) * (75 / 208) : x < 950 ? 723 : 723 - (x - 950) * (68 / 161);
function tubVel(x, y) {
  const yb = tubBottom(x), Hc = yb - TUB.ys, Y = clamp((y - TUB.ys) / Hc), A = 62;
  let u, v;
  if (x < TUB.xc) { const Wc = TUB.xc - TUB.xl, X = clamp((x - TUB.xl) / Wc); u = A * Math.sin(Math.PI * X) * Math.cos(Math.PI * Y); v = -A * Hc / Wc * Math.cos(Math.PI * X) * Math.sin(Math.PI * Y); }
  else { const Wc = TUB.xr - TUB.xc, X = clamp((x - TUB.xc) / Wc); u = -A * Math.sin(Math.PI * X) * Math.cos(Math.PI * Y); v = A * Hc / Wc * Math.cos(Math.PI * X) * Math.sin(Math.PI * Y); }
  ns(x * .045 + 3, y * .045 + 7); u += SX * 900; v += SY * 900;                        // eddies
  if (y < TUB.ys + 18) { const k = 1 - (y - (TUB.ys - 22)) / 40; u += (x < TUB.xc ? 40 : -40) * k; }   // the surface churned toward the shaft
  if (x > 885 && x < 950 && y > 680) v += 90 * (y - 680) / 43;                           // out through the bottom outlet
  VX = u; VY = v; GAIN = 1;
}
function drawBlade(c, cx, cy, phi, r0, R, w, pitch, a) {
  // a pitched flat blade on the vertical shaft, angle phi round the shaft (0 = pointing right, +pi/2 = toward us)
  const cp = Math.cos(phi), sp = Math.sin(phi), cb = Math.cos(pitch), sb = Math.sin(pitch);
  const tx = -sp * cb, ty = sb;   // chord direction projected (tangential part across the screen, the pitch vertical)
  const P = (rr, v) => [cx + cp * rr + tx * v * w, cy + ty * v * w];
  const p1 = P(r0, -.5), p2 = P(R, -.5), p3 = P(R, .5), p4 = P(r0, .5);
  // the face's normal: n = radial x chord; its z (toward the viewer) sets the light on it
  const nz = cp * sb, lit = .6 + .2 * nz + .08 * cp, L = v => Math.round(clamp(v, 0, 1) * 255), col = k => `rgb(${L(lit * k * .97)},${L(lit * k * .98)},${L(lit * k)})`;
  c.globalAlpha = a;
  const g = c.createLinearGradient(p1[0], p1[1], p4[0], p4[1]);   // across the chord: lit leading edge to shaded trailing edge
  g.addColorStop(0, col(1.18)); g.addColorStop(.18, col(1.0)); g.addColorStop(.7, col(.84)); g.addColorStop(1, col(.66));
  c.fillStyle = g; c.beginPath(); c.moveTo(...p1); c.lineTo(...p2); c.lineTo(...p3); c.lineTo(...p4); c.closePath(); c.fill();
  const g2 = c.createLinearGradient(p1[0], p1[1], p2[0], p2[1]);  // a soft sheen along the blade
  g2.addColorStop(0, 'rgba(255,255,255,0)'); g2.addColorStop(.55 + .3 * Math.sin(phi * 2), 'rgba(255,255,255,.16)'); g2.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g2; c.fill();
  c.strokeStyle = `rgba(30,32,36,${.55 * a})`; c.lineWidth = .5; c.stroke();
  c.strokeStyle = `rgba(255,255,255,${.35 * a})`; c.lineWidth = .6; c.beginPath(); c.moveTo(...p1); c.lineTo(...p2); c.stroke();
  // the arm from the hub to the blade: a round bar
  const ax0 = cx + cp * 17, ax1 = cx + cp * (r0 + 4);
  c.lineCap = 'round'; c.strokeStyle = `rgba(95,97,102,${a})`; c.lineWidth = 3.4; c.beginPath(); c.moveTo(ax0, cy); c.lineTo(ax1, cy); c.stroke();
  c.strokeStyle = `rgba(210,212,216,${a})`; c.lineWidth = 1.1; c.beginPath(); c.moveTo(ax0, cy - .7); c.lineTo(ax1, cy - .7); c.stroke(); c.lineCap = 'butt';
  c.globalAlpha = 1;
}
function agitator(c, t, front, k = 1) {
  const ph = t * AGI_RPS * TAU;
  for (const [cx, cy] of G.blender.imp) for (let j = 0; j < 4; j++) {
    for (const [dt, a] of [[-.024, .18], [-.012, .32], [0, 1]]) {   // a little motion blur: the trail first, the blade on top
      const phi = ph + dt * AGI_RPS * TAU + j * Math.PI / 2 + (cy > 500 ? Math.PI / 4 : 0), z = Math.sin(phi);
      if ((z >= 0) !== front) continue;
      drawBlade(c, cx, cy, phi, 40, 120, 34, Math.PI / 4, k * a);
    }
  }
}
function sceneBlender(c, t) {
  clear(c, '#1c1d20'); applyCam(c, camAt(CAM_3, t));
  pic(c, 'blender');
  const g = G.blender;
  // the sand in the hopper creeps down toward the augers' inlets
  let b = regionImg('blhop', g.hop, 1.5, 'bl_hop'), S = srcOf('blender', [g.hop.x, g.hop.y, g.hop.x + g.hop.w, g.hop.y + g.hop.h]);
  runShader(b, flowShader(S, t, 3.0, (x, y) => { const dx = 305 - x, dy = 505 - y, d = Math.hypot(dx, dy) + 30; VX = dx / d * 7; VY = dy / d * 7 + 2; GAIN = 1; }, .05));
  drawRegion(c, b);
  // the augers
  b = region('blaug', [280, 60, 830, 560], 1.5, g.aug.polys, g.aug.ribs, .6); S = srcOf('blender', [280, 60, 830, 560]);
  runShader(b, augerShader(S, t)); drawRegion(c, b);
  // the sand falling from the augers into the tub
  b = regionImg('blstream', g.stream, 2, 'bl_stream'); S = srcOf('blender', [g.stream.x, g.stream.y - 60, g.stream.x + g.stream.w, g.stream.y + g.stream.h]);
  runShader(b, flowShader(S, t, .3, (x, y) => { ns(x * .2, y * .02 - t * 4); VX = SX * 300; VY = STREAM_V; GAIN = 1; }, .08));
  drawRegion(c, b);
  // the slurry in the tub (the shaft and hubs are cut out of it and stay still)
  const holes = [[[g.shaft[0], g.shaft[1]], [g.shaft[2], g.shaft[1]], [g.shaft[2], g.shaft[3]], [g.shaft[0], g.shaft[3]]]].concat(g.hubs.map(h => [[h[0], h[1]], [h[2], h[1]], [h[2], h[3]], [h[0], h[3]]]));
  b = region('bltub', [670, 360, 1118, 735], 1.5, [g.tub], holes, .8); S = srcOf('blender', [670, 340, 1118, 740]);
  runShader(b, flowShader(S, t, .9, tubVel, .025)); drawRegion(c, b);
  agitator(c, t, false, .45);   // the far blades, seen through the slurry
  // the shaft and hubs in front of the far blades
  c.save(); c.beginPath(); for (const h of holes) polyPath(c, h); c.clip(); pic(c, 'blender'); c.restore();
  agitator(c, t, true);
  // droplets thrown up where the sand hits the water
  for (let i = 0; i < 40; i++) {
    const R = rng(i * 17 + 3), q = (t * (1.1 + .9 * R()) + R()) % 1, x0 = 712 + R() * 96, vx = (R() - .5) * 60, vy = -(50 + 90 * R());
    const x = x0 + vx * q * .6, y = 388 + vy * q * .6 + 260 * q * q * .36;
    if (y > 392) continue;
    c.globalAlpha = .7 * (1 - q); c.fillStyle = R() < .5 ? '#e8eef0' : '#d9c39a'; c.beginPath(); c.arc(x, y, .7 + 1.1 * R(), 0, TAU); c.fill();
  }
  c.globalAlpha = 1;
}
function scene_blender(c, t) { sceneBlender(c, t); }
function labels_blender(c, t, T) {
  labels(c, T, [[18.0, 23.9, 470, 735, -60, -40, 'Water'], [18.6, 23.9, 250, 300, -40, -150, 'Sand'], [19.3, 23.9, 640, 545, -250, 60, 'Chemicals'],
    [21.4, 24.3, 1470, 585, -40, 140, 'Slurry to the pumps, ~100 psi']]);
}
