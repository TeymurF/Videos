// ---------- 5. the well in cross-section ----------
// Close on the surface (wellhead, casing and cement through the fresh-water layer), out to the whole well as the
// depth is named, then in toward the toe, where the next shot goes inside the casing. The picture is close to
// scale in depth and length (~257 px per km); the diameters are not.
// Picture coordinates are the widened picture's (the painting sits G.well.ex px in from its left edge).
// Base framing (the frac tree whole, with room above it), then: a slow drift down the casing; out to the whole well,
// tree to toe; a slight drift toward the toe; down and in onto the lateral near the toe, nearly done as the shot
// dissolves into the casing.
const CAM_5B = [404, 220, 2.62];
const CAM_5 = [[-0.5, 4.0, 18, 18, 2.48 / 2.62], [3.3, 6.6, 406.5, 232, 1.17 / 2.48], [5.9, 8.5, 16, 2, 1.008], [7.5, 9.9, 44.3, 378, 2.5 / (1.17 * 1.008)]];

// ---------- the fresh water: it seeps slowly through the gravel (the grains stay put; only the light on the water moves) ----------
let AQ = null;
INIT_HOOKS.push(() => {
  if (!A.well) return;
  const g = G.well, S = srcOf('well', g.aq);
  AQ = regionW('wellaq', g.aq, .75, (x, y) => {
    if (x > g.aqHole[0] && x < g.aqHole[2]) return 0;
    samp(S, x, y); return smooth((SB_ - SR_ - 12) / 50) * smooth((y - g.aq[1]) / 8) * smooth((g.aq[3] - y) / 8);
  });
});
// ---------- dimension lines (world-anchored, drawn at a constant size on screen) ----------
function dimLine(c, x0, y0, x1, y1, k, ext, title, value, ka, tpos) {
  if (k <= 0) return;
  const s = CAM.s, lw = 2.2 / s, ah = 13 / s, L = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / L, uy = (y1 - y0) / L;
  const xe = x0 + ux * L * k, ye = y0 + uy * L * k, a = Math.min(1, k * 4);
  c.save(); c.globalAlpha = a; c.lineCap = 'round';
  // extension lines (dashed) and end ticks
  c.setLineDash([6 / s, 5 / s]); c.lineWidth = 1.5 / s; c.strokeStyle = 'rgba(255,255,255,.8)';
  for (const [e0, e1, t0] of ext) if (k >= t0) { c.beginPath(); c.moveTo(...e0); c.lineTo(...e1); c.stroke(); }
  c.setLineDash([]);
  // the line with a dark halo, so it reads on any rock
  for (const [col, w] of [['rgba(0,0,0,.45)', lw * 2.4], ['#fff', lw]]) {
    c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(x0, y0); c.lineTo(xe, ye); c.stroke();
    c.beginPath(); c.moveTo(x0 - uy * 9 / s, y0 + ux * 9 / s); c.lineTo(x0 + uy * 9 / s, y0 - ux * 9 / s); c.stroke();
    if (k >= 1) { c.beginPath(); c.moveTo(x1 - uy * 9 / s, y1 + ux * 9 / s); c.lineTo(x1 + uy * 9 / s, y1 - ux * 9 / s); c.stroke(); }
  }
  // arrowheads: at the start, and on the growing end
  const head = (x, y, dx, dy) => { c.beginPath(); c.moveTo(x, y); c.lineTo(x - dx * ah + dy * ah * .42, y - dy * ah - dx * ah * .42); c.lineTo(x - dx * ah - dy * ah * .42, y - dy * ah + dx * ah * .42); c.closePath(); c.fill(); };
  c.fillStyle = '#fff'; head(x0, y0, -ux, -uy); head(xe, ye, ux, uy);
  c.restore();
  // the value in a panel across the line
  if (ka > 0) {
    const [px, py] = tpos;
    c.save(); c.globalAlpha = ka; c.setTransform(1, 0, 0, 1, 0, 0);
    const [sx, sy] = toScreen(px, py);
    c.font = font(40, 700); const tw = Math.max(c.measureText(value).width, 110);
    const bw = tw + 44, bh = 98, bx = sx - bw / 2, by = sy - bh / 2 + (1 - ka) * 8;
    panel(c, bx, by, bw, bh, 1);
    c.fillStyle = '#ffb703'; c.font = font(19, 700); c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillText(title, sx, by + 34);
    c.fillStyle = '#fff'; c.font = font(40, 700); c.fillText(value, sx, by + 80);
    c.restore();
  }
}

function drawWellWorld(c, t) {
  pic(c, 'well');
  if (AQ) drawRegion(c, AQ, 1, 'soft-light');
  place(c, 'well_tree', G.well.tree);   // the frac tree on the wellhead (rendered in tools/tree3d.py)
}
function scene_well(c, t) {
  clear(c, '#0d0c0b');
  const cam = u => camMoves(CAM_5B, CAM_5, u, G.well.pw, G.well.ph);
  // the water's shimmer is computed once per frame (it barely moves within a shutter)
  const cm = cam(t), vis = (G.well.aq[3] - cm.cy) * cm.s + H / 2 > -60 && (G.well.aq[1] - cm.cy) * cm.s + H / 2 < H + 60;
  if (AQ && vis) runShaderAq(t);
  camBlurDraw(c, cam, t, x => drawWellWorld(x, t));
  const g = G.well, E = g.ex;
  // depth: the surface to the lateral's level (beside the well); then the lateral, heel to toe
  const kv = ease(lin(t, 4.3, 1.4)), kh = ease(lin(t, 6.25, 1.2)), out = 1 - lin(t, 8.0, .4);
  dimLine(c, E + 84, g.surf, E + 84, g.yc, kv * out, [[[E + 93, g.yc], [E + 246, g.yc], .98]], 'DEPTH', '~3 km', Math.min(lin(t, 5.1, .45), out), [E + 84, (g.surf + g.yc) / 2]);
  dimLine(c, g.heel, 830, g.toe, 830, kh * out, [[[g.heel, 821], [g.heel, 874], 0], [[g.toe, 821], [g.toe, 873], .98]], 'LATERAL', '~3 km', Math.min(lin(t, 6.9, .45), out), [(g.heel + g.toe) / 2, 830]);
}
function runShaderAq(t) {
  runShaderW(AQ, (x, y) => {
    ns(x * .9 - t * 8, y * 4.2 + 11); let v = SH;
    ns(x * 1.7 - t * 19 + 53, y * 6.5 - t * .6 + 29); v = v * .65 + SH * .35;
    const d = clamp((v - .5) * 2.6, -1, 1);
    OR = 128 + d * 34; OG = 128 + d * 44; OB = 128 + d * 50; OA = WT;
  });
}
function labels_well(c, t, T) {
  const t0 = SC.well[0], E = G.well.ex;
  labels(c, T, [[t0 + .45, t0 + 4.2, E + 190, 330, 150, 80, 'Steel casing'], [t0 + 1.15, t0 + 4.2, E + 210, 296, 160, -40, 'Cement'],
    [t0 + 2.85, t0 + 4.6, E + 430, 206, 70, -120, 'Fresh water'], [t0 + 6.6, t0 + 8.4, E + 1262, 868, -40, -150, 'Shale']]);
  // a reminder that the pipe is drawn far too wide (6 km of well would make it a hairline)
  const a = win(t, .4, 8.5, .5); if (a <= 0) return;
  c.save(); c.globalAlpha = a * .85; c.font = font(24, 600); c.textAlign = 'right'; c.textBaseline = 'alphabetic';
  c.fillStyle = 'rgba(0,0,0,.55)'; c.fillText('Diameters not to scale', W - 58, H - 46); c.fillStyle = '#fff'; c.fillText('Diameters not to scale', W - 60, H - 48);
  c.restore();
}
