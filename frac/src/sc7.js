// ---------- 8. the propped fracture, magnified: the rock closes onto the grains; the oil comes through them ----------
// Seen from the lower wall. While the pumps ran the crack was wider and the grains in it loose, in water; with them
// stopped the water leaks off into the rock and the upper wall comes down, pressing the loose grains together between
// it and those on the lower wall, and stops on them: they hold it open. Then oil from the rock comes along the crack,
// through the pores between the grains, towards the well (to the left). prep_proppant.py made the layers.
const C8 = {};
const T8 = { closeA: .55, closeB: 2.45, oilA: 4.0, oilB: 5.9, D0: 30 };
INIT_HOOKS.push(() => {
  if (!G.prop) return;
  const R = rng(818);
  C8.g = G.prop.grains.map(g => ({ ...g, jx: (R() - .5) * 6, rot: (R() - .5) * .04, ph: R() * TAU, f: .6 + .8 * R() }));
  const yAt = (arr, x) => { const j = clamp(x / 4, 0, arr.length - 1), i = Math.floor(j), w = j - i; return arr[i] + (arr[Math.min(i + 1, arr.length - 1)] - arr[i]) * w; };
  C8.mvY = x => yAt(G.prop.mv, x); C8.env = x => yAt(G.prop.env, x);
  C8.ok = true;
  TL.prop = { close: SC.prop[0] + T8.closeA, seat: SC.prop[0] + T8.closeB, oil: SC.prop[0] + T8.oilA };
});
// how far the upper wall still is above where it comes to rest (picture px): quick at first, slowing as the grains
// take the load
function open8(t) { const k = clamp((t - T8.closeA) / (T8.closeB - T8.closeA)); return T8.D0 * (1 - Math.pow(smooth(k), .6)); }
// the oil's front, coming from the right; ragged, as it finds its way pore by pore
const front8 = (t, y) => lerp(1640, -90, S5((t - T8.oilA) / (T8.oilB - T8.oilA))) + 22 * Math.sin(y * .071 + 1.7) + 14 * Math.sin(y * .19 + .4) + 8 * Math.sin(y * .43 + t * 2.3);
function oilClip8(c, t) {
  c.beginPath(); c.moveTo(1700, 300);
  for (let y = 300; y <= 730; y += 5) c.lineTo(front8(t, y), y);
  c.lineTo(1700, 730); c.closePath(); c.clip();
}

// ---------- the camera ----------
const CAM8 = { base: [768, 515, 1.3], moves: [[-0.6, 3.0, -14, 10, 1.42 / 1.3], [3.4, 7.0, -60, -2, 1.47 / 1.42]] };
const cam8 = t => camMoves(CAM8.base, CAM8.moves, t, 1536, 1024);

function drawProp8(c, t) {
  c.fillStyle = '#060504'; c.fillRect(-400, -300, 2336, 1624);
  const D = open8(t), u = D / T8.D0, oil = t > T8.oilA;
  pic(c, 'prop');                                     // the lower wall and its grains, the pores (water)
  if (oil) {
    c.save(); oilClip8(c, t); c.drawImage(A.prop_oil, 0, 0, 1536, 1024);
    // the oil moving in the pores, towards the well
    PAT.caustic.setTransform(new DOMMatrix([.42, 0, 0, .42, -120 * t, 18 * Math.sin(t * .7)]));
    c.globalCompositeOperation = 'screen'; c.globalAlpha = .10 * clamp((t - T8.oilA) / .6); c.fillStyle = PAT.caustic; c.fillRect(0, 330, 1536, 380);
    c.restore();
  }
  // the loose grains: drifting a little in the water while the crack is open, pressed into place as it closes
  for (const g of C8.g) {
    const [x0, y0, x1, y1] = g.box, w = x1 - x0, h = y1 - y0;
    const dx = g.jx * u + .7 * u * Math.sin(t * 1.3 * g.f + g.ph), dy = -D * g.w + .5 * u * Math.cos(t * 1.1 * g.f + g.ph), rot = g.rot * u;
    c.save(); c.translate(g.c[0] + dx, g.c[1] + dy); c.rotate(rot);
    c.drawImage(A.prop_grains, g.ax, 0, w * 2, h * 2, x0 - g.c[0], y0 - g.c[1], w, h);
    c.restore();
  }
  // the upper wall, and the grains bearing on it
  c.drawImage(A.prop_wall, 0, -D, 1536, A.prop_wall.height / 2);
  if (oil) { c.save(); oilClip8(c, t); c.drawImage(A.prop_wall_oil, 0, 0, 1536, A.prop_wall_oil.height / 2); c.restore(); }
}
function scene_prop(c, t) {
  clear(c, '#060504');
  if (!C8.ok) return;
  camBlurDraw(c, cam8, t, x => drawProp8(x, t));
}
function labels_prop(c, t, T) {
  if (!C8.ok) return;
  const t0 = SC.prop[0], g20 = C8.g.find(g => g.id === 20) || C8.g[0];
  labels(c, T, [
    [t0 + 2.6, t0 + 4.4, g20.c[0] - 10, g20.c[1] + 20, -60, 230, 'Proppant'],
    [t0 + 4.8, t0 + 6.5, 1265, 511, -60, 220, 'Oil, to the well']]);
  // the width the grains hold
  const a = win(T, t0 + 2.6, t0 + 4.4, .35);
  if (a > 0) {
    const x = 1330, [sx, sy0] = toScreen(x, 356), [, sy1] = toScreen(x, C8.env(x) - 5);
    c.save(); c.globalAlpha = a; c.strokeStyle = 'rgba(255,255,255,.92)'; c.fillStyle = 'rgba(255,255,255,.92)'; c.lineWidth = 2.2;
    c.beginPath(); c.moveTo(sx, sy0 + 10); c.lineTo(sx, sy1 - 10); c.stroke();
    for (const [y, d] of [[sy0, 1], [sy1, -1]]) {
      c.beginPath(); c.moveTo(sx, y); c.lineTo(sx - 7, y + 14 * d); c.lineTo(sx + 7, y + 14 * d); c.closePath(); c.fill();
      c.beginPath(); c.moveTo(sx - 14, y); c.lineTo(sx + 14, y); c.stroke();
    }
    const s = '≈ 0.7 mm'; c.font = font(27, 700); const tw = c.measureText(s).width, bx = sx - 22 - tw - 30, by = (sy0 + sy1) / 2 - 25;
    c.fillStyle = 'rgba(12,28,56,.92)'; c.beginPath(); c.roundRect(bx, by, tw + 30, 50, 10); c.fill(); c.strokeStyle = 'rgba(205,220,240,.85)'; c.lineWidth = 2; c.stroke();
    c.fillStyle = '#fff'; c.textBaseline = 'middle'; c.fillText(s, bx + 15, by + 26);
    c.restore();
  }
}
