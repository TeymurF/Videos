// ---------- B. the bottom of the well: weak cement, the negative test, seawater in, then the influx ----------
const T_DISP = 23.4, T_KICK = 26.6;
const CAM_B = [[10.6, 506, 250, 2.3], [11.9, 506, 352, 1.55], [14.2, 498, 560, 1.36], [16.6, 505, 900, 1.3], [18.7, 505, 930, 1.3],
  [19.9, 505, 430, 1.38], [25.6, 505, 400, 1.38], [26.8, 505, 1080, 1.42], [29.2, 505, 1140, 1.45], [32.2, 505, 1140, 1.45], [33.9, 505, 420, 1.42]];
const COL = [459, 554], IFACE = 517, FC_TOP = 1037;
const front = t => IFACE * ease((t - T_DISP) / 3.0);                       // the seawater front coming down
const rise = t => { const k = Math.max(0, t - (T_KICK + 2.0)); return 9 * k + 2.2 * k * k; };   // the well flowing: the column moves up
const LPATHS = [[[425, 860], [424, 950], [423, 1050], [424, 1150], [427, 1250], [440, 1318], [470, 1356], [503, 1364]],
  [[415, 905], [414, 1000], [417, 1100], [420, 1200], [430, 1300], [455, 1348], [490, 1368]]];
const RPATHS = [[[640, 850], [628, 900], [615, 960], [604, 1010], [590, 1060], [580, 1110], [575, 1170], [572, 1240], [568, 1300], [548, 1350], [512, 1364]],
  [[600, 860], [596, 930], [590, 1000], [582, 1080], [577, 1160], [572, 1240], [566, 1300], [540, 1352], [508, 1368]]];
const UPPATH = [[506, 1366], [506, 1340], [503, 1300], [508, 1262], [502, 1226], [506, 1204], [497, 1176], [516, 1150], [506, 1126], [497, 1100], [516, 1074], [506, 1046], [506, 1000], [506, -40]];
const FULL = [...LPATHS, ...RPATHS].map(p => p.concat(UPPATH.slice(1)));
function fluidColumn(c, t) {
  const fr = t < T_KICK ? front(t) : IFACE - rise(t), up = rise(t), x0 = COL[0], w = COL[1] - COL[0];
  c.save(); c.beginPath(); c.rect(x0, 0, w, FC_TOP); c.clip();
  // mud everywhere below the front (scrolling up with the flow once the well is flowing)
  PAT.mud.setTransform(new DOMMatrix([.5, 0, 0, .5, x0, -up])); c.fillStyle = PAT.mud; c.fillRect(x0, Math.max(0, fr - 2), w, FC_TOP - fr + 2);
  // seawater above it: pumped down while it comes in, carried up later
  if (fr > 1) {
    const off = t < T_KICK ? (t - T_DISP) * 40 : -up + 3 * 40;
    PAT.sw.setTransform(new DOMMatrix([.5, 0, 0, .5, x0, off])); c.fillStyle = PAT.sw; c.fillRect(x0, 0, w, fr);
    // the front: a churned band of mixed mud and water, a bright meniscus line
    const g = c.createLinearGradient(0, fr - 10, 0, fr + 4); g.addColorStop(0, 'rgba(120,110,90,0)'); g.addColorStop(.7, 'rgba(150,130,100,.55)'); g.addColorStop(1, 'rgba(120,90,50,0)');
    c.fillStyle = g; c.fillRect(x0, fr - 10, w, 14);
    c.strokeStyle = 'rgba(235,245,255,.75)'; c.lineWidth = 1.2; c.beginPath();
    for (let x = x0; x <= x0 + w; x += 2) { const y = fr - 1.5 + 1.6 * Math.sin(x * .21 + t * 5) + 3 * Math.pow(Math.abs(x - x0 - w / 2) / (w / 2), 3); x === x0 ? c.moveTo(x, y) : c.lineTo(x, y); }
    c.stroke();
  }
  c.restore();
}
function annulusFlow(c, t) {   // once the influx starts, the mud in the open channel is dragged down toward the shoe
  const k = lin(t, T_KICK + .3, 1); if (k <= 0) return;
  c.save(); c.beginPath(); c.rect(411, 850, 30, 470); c.clip();
  PAT.ann.setTransform(new DOMMatrix([.5, 0, 0, .5, 411, (t - T_KICK) * 120])); c.fillStyle = PAT.ann; c.globalAlpha = .55 * k; c.fillRect(411, 850, 30, 470);
  c.restore();
}
function flap(c, i, ang) {
  const f = G.well.flaps[i], [hx, hy] = f.hinge;
  c.save(); c.translate(hx, hy); c.rotate(ang); c.translate(-hx, -hy); place(c, 'flap' + i, f.sprite); c.restore();
}
function floatValves(c, t) {
  const k = lin(t, T_KICK + 2.4, .6);   // the flow reaches the float collar
  for (let i = 0; i < 2; i++) {
    const ang = -k * (.13 + .05 * Math.sin(t * 13 + i * 2) + .03 * Math.sin(t * 31 + i));   // lifted, chattering, never seated
    flap(c, i, ang);
  }
}
function bubble(c, x, y, r, a) { c.globalAlpha = a; c.strokeStyle = 'rgba(235,248,255,.95)'; c.lineWidth = .7; c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke(); c.fillStyle = 'rgba(200,230,255,.25)'; c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(x - r * .35, y - r * .35, r * .3, 0, TAU); c.fill(); }
function droplet(c, x, y, r, a) { c.globalAlpha = a; c.fillStyle = '#3b2108'; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.fillStyle = 'rgba(255,190,90,.8)'; c.beginPath(); c.arc(x - r * .3, y - r * .35, r * .3, 0, TAU); c.fill(); }
function influx(c, t) {
  if (t < T_KICK) return;
  const k0 = lin(t, T_KICK, .8);
  // oil and gas leaving the sand pores, converging on the borehole
  for (let i = 0; i < 260; i++) {
    const R = rng(1000 + i), left = R() < .5, y = 860 + 250 * R(), per = 1.4 + 1.4 * R(), q = ((t - T_KICK) / per + R()) % 1;
    const xe = left ? 410 : 632, x0 = left ? 30 + 330 * R() : 1000 - 320 * R(), e = q * q * .6 + q * .4, x = lerp(x0, xe, e), gas = R() < .55;
    const a = k0 * Math.min(1, q * 5, (1 - q) * 8); if (a <= .02) continue;
    if (gas) { c.globalAlpha = a * .85; c.strokeStyle = '#f2fbff'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(x - (left ? 5 : -5), y); c.lineTo(x, y); c.stroke(); }
    else droplet(c, x, y + Math.sin(q * 9 + i), 1.3, a * .9);
  }
  // each parcel: down the channel or a crack to the shoe, in under it, up through the shoe track and the float valves, up the casing
  // (each enters the annulus somewhere along the sand, so the first ones reach the shoe quickly)
  const SP = [190, 150, 150];
  for (let i = 0; i < 520; i++) {
    const R = rng(5000 + i), path = FULL[i % 4], L = lenOf(path), tot = L[L.length - 1], ts = T_KICK + .1 + 7.5 * R(), age = t - ts; if (age < 0) continue;
    const dA = L[(i % 4 < 2 ? LPATHS[i % 2] : RPATHS[i % 2]).length - 1], dB = dA + 330, d0 = R() * Math.min(240, dA - 80);
    const t1 = (dA - d0) / SP[0], t2 = t1 + (dB - dA) / SP[1];
    const d = age < t1 ? d0 + SP[0] * age : age < t2 ? dA + SP[1] * (age - t1) : dB + SP[2] * (age - t2) + 30 * (age - t2) ** 2;
    if (d >= tot) continue;
    const p = pat(path, L, d), inCase = d > dB, gas = R() < .6;
    let x = p[0], y = p[1] - (inCase ? 0 : 0);
    if (inCase) { const s = clamp((FC_TOP - y) / 260); x = 506 + (R() - .5) * 76 * s + Math.sin(age * 3 + i) * 2.5 * s; }
    else x += (R() - .5) * (d > dA ? 8 : 10);
    const big = inCase ? 1 + (FC_TOP - y) / 700 : 1;
    if (gas) bubble(c, x, y, Math.min(6, (1.2 + 1.2 * R()) * big), .9);
    else droplet(c, x, y, (1 + .8 * R()) * Math.min(1.6, big), .9);
  }
  c.globalAlpha = 1;
}
function negTest(c, T) {
  const a = win(T, 19.4, 25.9, .4); if (a <= 0) return;
  const x = 1350, y = 96, p = 1400 * smooth((T - 19.9) / 1.4);
  c.save(); c.globalAlpha = a; panel(c, x, y, 500, 318, 1);
  c.fillStyle = '#cfd8e6'; c.font = font(23, 700); c.fillText('NEGATIVE PRESSURE TEST', x + 26, y + 44);
  c.fillStyle = '#cfd8e6'; c.font = font(25, 600); c.fillText('Drill pipe', x + 26, y + 98); c.fillText('Kill line', x + 26, y + 160);
  c.textAlign = 'right'; c.font = font(46, 700); c.fillStyle = '#ff6a5a'; c.fillText(`${Math.round(p).toLocaleString('en-US')} psi`, x + 474, y + 104);
  c.fillStyle = '#9fe870'; c.fillText('0 psi', x + 474, y + 166); c.textAlign = 'left';
  c.fillStyle = '#9fb0c8'; c.font = font(21, 500); c.fillText('A sealed well reads 0 on both', x + 26, y + 208);
  const s = lin(T, 22.4, .25);
  if (s > 0) {
    c.save(); c.translate(x + 250, y + 262); c.rotate(-.05); const k = 1 + .5 * (1 - s); c.scale(k, k); c.globalAlpha = a * s;
    c.strokeStyle = '#ff5a4a'; c.lineWidth = 4; c.beginPath(); c.roundRect(-190, -30, 380, 60, 8); c.stroke();
    c.fillStyle = '#ff5a4a'; c.font = font(32, 700); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('ACCEPTED AS A PASS', 0, 2); c.restore();
  }
  c.restore();
}
function kickInset(c, T) {
  const a = win(T, 30.8, 33.9, .4); if (a <= 0) return;
  const x = 1350, y = 96;
  c.save(); c.globalAlpha = a; panel(c, x, y, 500, 176, 1);
  c.fillStyle = '#cfd8e6'; c.font = font(23, 700); c.fillText('ON THE RIG', x + 26, y + 44);
  c.fillStyle = '#ff6a5a'; c.font = font(31, 700); c.fillText('Flow out > flow in', x + 26, y + 96);
  c.fillStyle = '#fff'; c.font = font(25, 600); c.fillText('missed for about 50 minutes', x + 26, y + 142);
  c.restore();
}
const LABELS_B = [
  [11.9, 18.8, 506, 300, 330, -70, 'Production casing'],
  [12.8, 18.8, 456, 385, -330, -50, 'Centralizers: 6 used, 21 advised', 1],
  [13.9, 18.8, 426, 650, -330, 20, 'Mud channel, no cement', 1],
  [14.9, 18.8, 600, 600, 330, 10, 'Foamed cement: voids, cracks', 1],
  [16.2, 18.8, 760, 990, 250, 30, 'Oil and gas sand'],
  [24.7, 26.0, 506, 90, -330, 30, 'Seawater replaces heavy mud'],
  [27.3, 30.3, 412, 1000, -330, -50, 'Oil and gas get past the cement', 1],
  [29.7, 32.3, 506, 1110, 330, -10, 'Float valves do not seal', 1],
  [32.9, 33.8, 506, 440, -330, -40, 'Rising toward the BOP'],
];
function sceneWell(c, t, cm) {
  clear(c, '#0b0b0d'); applyCam(c, cm || camAt(CAM_B, t));
  c.drawImage(A.well_l, -300, 0, 300, 1536); c.drawImage(A.well_r, 1024, 0, 300, 1536); pic(c, 'well');
  fluidColumn(c, t); annulusFlow(c, t); floatValves(c, t);
  influx(c, t);
}
