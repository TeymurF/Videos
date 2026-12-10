// Scene 4: the refinery (src/assets/refinery.webp) - a wide shot; smoke keeps coming out of the two stacks.
// Scene 5: the furnace (src/assets/furnace.webp, measured by tools/prep_furnace.py). The crude comes in at the upper
// left, runs through the tubes (the convection bank at the top, then the radiant coil over the burners) and leaves
// at the lower right, ~370 C and partly vapour, for the column. The flames move (their part of the picture is redrawn
// through a moving warp that is still at its edges, so nothing tears), the firebox's light flickers with them, and
// the oil's flow shows as moving light along the tubes, colder (dark red) at the inlet, hot (yellow) at the outlet.
const RF = { W: 1672, H: 941, STACKS: [[172, 322, -.25], [417, 392, -.45]] };   // stack tops; the plume's lean

function drawRefinery(g, T, cam) {
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  setCam(g, cam); drawExt(g, A.refinery, RF.W, RF.H);
  // smoke: puffs leave the stack top, rise, lean with the wind, grow and thin out
  const R1 = rng(55);
  for (const [sx, sy, lean] of RF.STACKS) {
    for (let i = 0; i < 26; i++) {
      const per = 3.2 + R1() * 1.2, ph = R1(), u = (T / per + ph) % 1, wob = R1() * TAU;
      const rise = 150 * u, x = sx + lean * rise + 10 * Math.sin(u * 5 + wob) * u, y = sy - rise;
      const r = 7 + 34 * u, a = .16 * Math.sin(PI * Math.min(1, u * 1.6)) * (1 - u);
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      const warm = 1 - u;   // lit from below by the plant's lights
      gr.addColorStop(0, `rgba(${Math.round(lerp(175, 236, warm))},${Math.round(lerp(180, 210, warm))},${Math.round(lerp(200, 190, warm))},${a})`);
      gr.addColorStop(1, 'rgba(200,200,210,0)');
      g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
  }
  g.setTransform(1, 0, 0, 1, 0, 0);
}

// ---------- the furnace ----------
const FU = FURN;
let FLW = null;   // a small canvas the flames are warped in
const fuFlick = (T, k = 0) => .5 + .25 * Math.sin(T * 9.1 + k * 1.7) + .15 * Math.sin(T * 23.3 + k * 2.9) + .1 * Math.sin(T * 41.7 + k);
// the oil's temperature along the way (0 at the inlet .. 1 at the outlet) as a colour: dark red to bright yellow
function heatCol(h, a) { return `rgba(${Math.round(lerp(150, 255, h))},${Math.round(lerp(40, 215, h * h))},${Math.round(lerp(10, 120, h * h * h))},${a})`; }

function drawFurnace(g, T, cam) {
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  setCam(g, cam); drawExt(g, A.furnace, FU.W, FU.H);
  // the flames: each one's box (still at its edges: the burner below, the tube above, the wall at the sides)
  const X0 = 34, Y0 = 674, Y1 = FU.BASE, HH = Y1 - Y0, [fc, fg] = FLW;
  FU.BURN.forEach((cx, i) => {
    fg.setTransform(1, 0, 0, 1, 0, 0); fg.clearRect(0, 0, fc.width, fc.height);
    const ph = i * 2.1;
    for (let y = Y0; y < Y1; y++) {
      const h = (Y1 - y) / HH, env = Math.sin(PI * h);   // 0 at the base and at the top of the box
      const dx = env * (3.2 * Math.sin(T * 7.3 + y * .11 + ph) + 1.6 * Math.sin(T * 13.1 - y * .23 + ph * 1.7));
      const sy = clamp(y + env * 4.5 * Math.sin(T * 5.7 + ph * .9) + env * 2 * Math.sin(T * 11.9 + ph), Y0, Y1 - 1);
      const r = y - Y0;
      // the row: left part (cx-X0 .. cx) to (cx-X0 .. cx+dx), right part (cx .. cx+X0) to (cx+dx .. cx+X0)
      fg.drawImage(A.furnace, cx - X0, sy, X0, 1, 0, r, X0 + dx, 1);
      fg.drawImage(A.furnace, cx, sy, X0, 1, X0 + dx, r, X0 - dx, 1);
    }
    g.drawImage(fc, 0, 0, 2 * X0, HH, cx - X0, Y0, 2 * X0, HH);
    // each flame's light breathes
    g.save(); g.globalCompositeOperation = 'lighter';
    const f = fuFlick(T, i), gr = g.createRadialGradient(cx, 722, 0, cx, 722, 46);
    gr.addColorStop(0, `rgba(255,190,80,${.06 + .1 * f})`); gr.addColorStop(1, 'rgba(255,120,30,0)');
    g.fillStyle = gr; g.fillRect(cx - 46, 676, 92, 92);
    g.restore();
  });
  // the firebox's light flickers with the flames
  g.save(); g.globalCompositeOperation = 'lighter';
  g.fillStyle = `rgba(255,120,40,${.025 + .035 * fuFlick(T * .7, 9)})`; g.fillRect(578, 440, 492, 320);
  g.restore();
  furnaceFlow(g, T);
  g.setTransform(1, 0, 0, 1, 0, 0);
}

// the flow: soft blobs of light carried along a polyline at v px/s (glowing through the steel, like heat moving with
// the oil), coloured by how far along the whole way they are: dark red at the inlet, yellow at the outlet
let GLOWS = null;
function glowSprites() {
  GLOWS = Array.from({ length: 9 }, (_, k) => {
    const [c, g] = canvas(64, 64), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, heatCol(k / 8, 1)); gr.addColorStop(.45, heatCol(k / 8, .45)); gr.addColorStop(1, heatCol(k / 8, 0));
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return c;
  });
}
function flowGlow(g, P, T, v, rl, rw, h0, h1, a, gap) {
  const L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const tot = L[L.length - 1]; let i = 1;
  for (let s = ((T * v) % gap + gap) % gap; s < tot; s += gap) {
    while (i < P.length - 1 && L[i] < s) i++;
    const k = (s - L[i - 1]) / (L[i] - L[i - 1] || 1), x = lerp(P[i - 1][0], P[i][0], k), y = lerp(P[i - 1][1], P[i][1], k);
    const h = lerp(h0, h1, s / tot), an = Math.atan2(P[i][1] - P[i - 1][1], P[i][0] - P[i - 1][0]);
    g.save(); g.translate(x, y); g.rotate(an); g.globalAlpha = a * smooth(s / 30) * smooth((tot - s) / 30 + (h1 > .99 ? 1 : 0));
    g.drawImage(GLOWS[Math.round(h * 8)], -rl, -rw, 2 * rl, 2 * rw); g.restore();
  }
}
function furnaceFlow(g, T) {
  g.save(); g.globalCompositeOperation = 'lighter';
  // in: the feed pipe; then the convection bank (its tubes run in parallel, left to right); the radiant coil; out
  flowGlow(g, FU.INLET, T, 80, 22, 14, 0, .05, .32, 46);
  FU.CONV.forEach((y, k) => flowGlow(g, [[FU.CONV_X[0], y], [FU.CONV_X[1], y]], T + k * .17, 80, 12, 5, .08, .3, .45, 34));
  const P = FU.PATH, iOut = P.findIndex(p => p[0] > 1090);
  flowGlow(g, P.slice(0, iOut + 1), T, 80, 13, 7, .3, .95, .5, 32);
  flowGlow(g, P.slice(iOut), T, 80, 26, 17, .95, 1, .42, 50);
  g.restore();
}

async function initRefinery() {
  await Promise.all([load('refinery', 'assets/refinery.webp'), load('furnace', 'assets/furnace.webp')]);
  FLW = canvas(80, 100); glowSprites();
}
