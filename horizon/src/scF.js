// ---------- F. the slick from the air; G. the capping stack; H. the closing card ----------
const T_F = 61.8, T_G = 69.0, T_CAP0 = 69.2, T_LAND = 72.2, T_VALVE = 72.9, T_H = 76.0;
const CAM_SL = [[61.5, 830, 470, 1.16], [69.3, 905, 445, 1.27]];
// the static ships stay out of the wave shading (the moving boats are sprites drawn on top)
const SHIPS = [[540, 236, 800, 372], [856, 230, 1014, 358], [86, 342, 152, 372], [180, 348, 232, 384], [40, 600, 152, 698], [474, 712, 606, 770], [1446, 526, 1552, 586], [1520, 508, 1592, 544]]
  .map(([a, b, c, d]) => [[a, b], [c, b], [c, d], [a, d]]);
// wind ripples and swell seen from the air: a moving light/dark pattern (smaller and slower toward the horizon)
function waveShade(t) {
  return (x, y) => {
    const q = .25 + y / 941, f = 1 / q;
    ns(x * .08 * f + t * .7, y * .15 * f - t * 2.2); let v = SH;
    ns(x * .045 * f - t * .5 + 50, y * .085 * f - t * 1.4 + 20); v = (v + SH) * .5 - .5;
    const a = Math.min(1, Math.abs(v) * 3.2) * (.12 + .22 * clamp(y / 941));
    OR = OG = OB = v > 0 ? 255 : 0; OA = a;
  };
}
function sceneSlick(c, t, cm) {
  clear(c, '#0a1a2c'); applyCam(c, cm || camAt(CAM_SL, t));
  pic(c, 'slick');
  const g = G.slick;
  const wv = region('swave', [0, 0, 1672, 941], .75, [[[0, 0], [1672, 0], [1672, 941], [0, 941]]], SHIPS.concat(g.burn), 6);
  runShader(wv, waveShade(t)); drawRegion(c, wv, 1, 'soft-light');
  // the smoke column from the in-situ burn: billowing up and leaning downwind
  let S = srcOf('slick', [1290, 0, 1672, 290]);
  let b = region('ssmoke', [1300, 0, 1672, 274], 1.3, g.smoke, [], 3);
  runShader(b, flowShader(S, t, 2.8, (x, y) => { ns(x * .03 + t * .3, y * .03 - t * .4); VX = 9 + 8 * SH + SX * 260; VY = -13 - 6 * SH + SY * 120; GAIN = 1; }, .02)); drawRegion(c, b);
  // the burn itself and the flares on the two ships: flames flickering upward
  S = srcOf('slick', [740, 220, 1420, 300]);
  const fl = (x, y) => { ns(x * .15 + t * 2, y * .15 + t * 5); VX = SX * 300 + 3; VY = -(22 + 16 * SH); ns(x * .05, t * 9); GAIN = .88 + .25 * SH; };
  b = region('sburn', [1288, 220, 1414, 272], 2, g.burn, [], 2); runShader(b, flowShader(S, t, .5, fl, .08)); drawRegion(c, b);
  b = region('sflare0', [758, 242, 794, 300], 2, [g.flares[0]], [], 2); runShader(b, flowShader(S, t, .45, fl, .08)); drawRegion(c, b);
  b = region('sflare1', [978, 236, 1010, 294], 2, [g.flares[1]], [], 2); runShader(b, flowShader(S, t, .45, fl, .08)); drawRegion(c, b);
  // boats under way, their wakes with them
  g.boats.forEach((bt, i) => { const d = bt.v * (t - T_F + 1); place(c, 'sboat' + i, bt.sprite, bt.dir[0] * d, bt.dir[1] * d); });
  // sun glitter on the open water
  for (let i = 0; i < 140; i++) { const R = rng(i + 9100), x = 950 + 722 * R(), y = 640 + 300 * R(), f = Math.max(0, Math.sin(t * (2.5 + 4 * R()) + i * 1.3)); glow(c, x, y, 1 + 2.2 * R(), 'rgba(255,250,235,1)', f * f * f * .9); }
  glow(c, 1352, 250, 60, 'rgba(255,140,40,1)', .12 + .08 * FLICK(t));
}
const fmtDate = d => { const x = new Date(Date.UTC(2010, 3, 20 + d)); return `${x.getUTCDate()} ${['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'][x.getUTCMonth()]} 2010`; };
function slickInset(c, T) {
  const a = win(T, 62.3, 69.0, .4); if (a <= 0) return;
  const dF = 1 + 86 * smooth((T - 63.4) / 4.4), day = Math.max(1, Math.round(dF)), bbl = 4.0 * (dF - 1) / 86;   // the flow was steady: barrels go with the days
  const x = 1350, y = 96;
  c.save(); c.globalAlpha = a; panel(c, x, y, 500, 250, 1);
  c.fillStyle = '#cfd8e6'; c.font = font(23, 700); c.fillText('DAYS FLOWING', x + 26, y + 44);
  c.fillStyle = '#fff'; c.font = font(52, 700); c.fillText(String(day), x + 26, y + 102);
  c.fillStyle = '#9fb0c8'; c.font = font(23, 600); c.textAlign = 'right'; c.fillText(fmtDate(day - 1), x + 474, y + 100); c.textAlign = 'left';
  c.fillStyle = '#cfd8e6'; c.font = font(23, 700); c.fillText('OIL INTO THE GULF', x + 26, y + 158);
  c.fillStyle = '#ffb703'; c.font = font(40, 700); c.fillText(`${bbl.toFixed(1)} million barrels`, x + 26, y + 212);
  c.restore();
}

// ---------- G. capping stack ----------
const CAM_G = [[68.7, 515, 500, 1.16], [72.4, 515, 520, 1.24], [76.4, 515, 470, 1.32]];
const capDy = t => -430 * (1 - ease((t - T_CAP0) / (T_LAND - T_CAP0)));
const rovDx = t => -190 * (1 - ease((t - 69.8) / 2.6));
const wheelAng = t => TAU * 3.5 * ease((t - T_VALVE) / 2.2);
let PUFF_OIL = null, PUFF_LIT = null;
function makeOilPuffs() {
  const mk = (c0, c1) => { const cv = document.createElement('canvas'); cv.width = cv.height = 96; const g = cv.getContext('2d'); const gr = g.createRadialGradient(48, 48, 0, 48, 48, 48); gr.addColorStop(0, c0); gr.addColorStop(.55, c1); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 96, 96); return cv; };
  PUFF_OIL = mk('rgba(52,34,18,1)', 'rgba(64,42,22,.6)'); PUFF_LIT = mk('rgba(150,112,70,1)', 'rgba(120,88,52,.45)');
}
function puffImg(c, img, x, y, r, a) { if (a <= .005) return; c.globalAlpha = a; c.drawImage(img, x - r, y - r, 2 * r, 2 * r); }
// a buoyant oil-and-gas plume: blobs leave the source fast, slow down, spread and rise, churning as they go.
// e(tb) is the strength at the moment a blob left the source.
function plume(c, t, sx, sy, vx0, vy0, rate, e, seed, tStart) {
  const n = Math.floor((t - tStart) * rate);
  for (let i = Math.max(0, n - Math.floor(rate * 4.2)); i <= n; i++) {
    const R = rng(seed + i * 7), tb = tStart + (i + R()) / rate, age = t - tb; if (age < 0 || age > 4.2) continue;
    const eb = e(tb); if (eb <= .02) continue;
    const k = 1 - Math.exp(-age * 2.2), sp = .6 + .5 * R();
    const x = sx + (vx0 * sp + (R() - .5) * 40) * k / 2.2 + 26 * Math.sin(age * 1.7 + i) * k + (R() - .5) * 20 * age;
    const y = sy + vy0 * sp * k / 2.2 - 34 * age * age * .5 - 22 * age;
    const r = (7 + 26 * Math.sqrt(age) + 10 * R()) * Math.sqrt(eb);
    const a = Math.min(1, age * 6) * (1 - age / 4.2) * eb;
    puffImg(c, R() < .3 ? PUFF_LIT : PUFF_OIL, x, y, r, a * .55);
  }
  c.globalAlpha = 1;
}
// oil and gas jetting out of an open outlet that points down: a narrow dark stream that slows, spreads, and is
// turned back up by its buoyancy (it is lighter than the water)
function ventJet(c, t, sx, sy, e, seed, tStart) {
  const rate = 80, life = 3.4, n = Math.floor((t - tStart) * rate);
  for (let i = Math.max(0, n - Math.floor(rate * life)); i <= n; i++) {
    const R = rng(seed + i * 13), tb = tStart + (i + R()) / rate, age = t - tb; if (age < 0 || age > life) continue;
    const eb = e(tb); if (eb <= .02) continue;
    const v0 = (200 + 70 * R()) * Math.sqrt(eb), k = (1 - Math.exp(-age * 2.6)) / 2.6;
    const x = sx + (R() - .5) * 3 + (R() - .5) * 70 * k + 16 * Math.sin(age * 2.3 + i) * k * 2.6;
    const y = sy + v0 * k - 18 * age * age;
    const r = 2.2 + 20 * Math.sqrt(age) * (.6 + .5 * R());
    const a = Math.min(1, .45 + age * 12) * Math.pow(1 - age / life, 1.3) * eb * (.5 + .3 * R());
    puffImg(c, R() < .22 ? PUFF_LIT : PUFF_OIL, x, y, r, a);
  }
  c.globalAlpha = 1;
}
function handwheel(c, cx, cy, a, b, ang) {
  c.save(); c.lineCap = 'round';
  for (let k = 0; k < 3; k++) {
    const ph = ang + k * TAU / 3, ex = cx + (a - 2.5) * Math.cos(ph), ey = cy + (b - 1.2) * Math.sin(ph) + .8;
    c.strokeStyle = 'rgba(40,44,50,.9)'; c.lineWidth = 2.2; c.beginPath(); c.moveTo(cx, cy + 1); c.lineTo(ex, ey); c.stroke();
    c.strokeStyle = Math.sin(ph) > 0 ? 'rgba(225,230,236,.95)' : 'rgba(170,176,184,.9)'; c.lineWidth = 1.1; c.beginPath(); c.moveTo(cx, cy + 1); c.lineTo(ex, ey); c.stroke();
  }
  c.fillStyle = '#c9ced4'; c.beginPath(); c.ellipse(cx, cy + 1, 3.2, 1.6, 0, 0, TAU); c.fill(); c.restore();
}
function sceneCap(c, t, cm) {
  clear(c, '#071422'); applyCam(c, cm || camAt(CAM_G, t));
  sideFills(c, 'cap', 1024, 1536); pic(c, 'cap');
  const g = G.cap, dy = capDy(t), [fx, fy] = g.flange;
  // the right ROV hovering, watching
  const rb = Math.sin(t * 1.2) * 1.4, rbx = Math.sin(t * .6 + 2) * 1.2;
  place(c, 'rov_capR', g.rovR, rbx, rb);
  for (const [x, y] of [[790, 188], [822, 185], [845, 210]]) glow(c, x + rbx, y + rb, 16, 'rgba(225,240,255,1)', .45 + .12 * Math.sin(t * 8 + x));
  // oil and gas out of the open flange until the cap closes over it, then out of the cap's open outlets
  const capture = tb => 1 - smooth((capDy(tb) + 90) / 85);
  plume(c, t, fx, fy - 4, 0, -260, 34, capture, 100, T_G - 4.5);
  const outE = tb => tb < T_LAND ? 0 : lin(tb, T_LAND, .4) * (1 - smooth((tb - T_VALVE - .2) / 2.0));
  // (the left outlet is the one the ROV's arm holds, connected: the oil vents through the right one until the valves shut)
  { const [ox, oy] = g.outlets[1]; ventJet(c, t, ox, oy + 3, outE, 300 + ox, T_LAND - .2); }
  // the cap on its lift wire
  c.strokeStyle = 'rgba(150,160,170,.85)'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(g.eye[0], g.eye[1] + dy); c.lineTo(g.eye[0], -1200); c.stroke();
  place(c, 'cap_stack', g.cap, 0, dy);
  const wa = wheelAng(t);
  g.wheels.forEach(([cx, cy, a, b], i) => handwheel(c, cx, cy + dy, a, b, wa * (i ? -1 : 1) + i));
  // touchdown: silt and oil squeezed out at the connector
  const td = t - T_LAND; if (td > 0 && td < 2) for (let i = 0; i < 26; i++) { const R = rng(i + 4400), s = i % 2 ? 1 : -1, x = fx + s * (40 + 70 * td * (.5 + R())), y = fy - 6 - 10 * td * R(); puffImg(c, PUFF_LIT, x, y, 6 + 14 * td, .35 * (1 - td / 2)); }
  c.globalAlpha = 1;
  // the left ROV flies in to the stack
  const lx = rovDx(t), lb = Math.sin(t * 1.4 + 1) * 1.2;
  c.globalCompositeOperation = 'lighter'; place(c, 'rov_capL_beam', g.rovLbeam, lx, lb); c.globalCompositeOperation = 'source-over';   // its lights
  place(c, 'rov_capL', g.rovL, lx, lb);
  for (const [x, y] of [[226, 359], [255, 359]]) glow(c, x + lx, y + lb, 18, 'rgba(225,240,255,1)', .5 + .12 * Math.sin(t * 7 + x));
  c.globalAlpha = 1;
}
function capInset(c, T) {
  const a = win(T, 74.3, 76.2, .4); if (a <= 0) return;
  const x = 1350, y = 600;   // in the open water right of the stack (the ROV is up in the corner)
  c.save(); c.globalAlpha = a; panel(c, x, y, 500, 140, 1);
  c.fillStyle = '#9fe870'; c.font = font(23, 700); c.fillText('19 SEPTEMBER 2010', x + 26, y + 46);
  c.fillStyle = '#fff'; c.font = font(27, 600); c.fillText('A relief well seals it for good', x + 26, y + 98);
  c.restore();
}
// ---------- H. closing card ----------
function sceneEnd(c, t) {
  clear(c, '#05080d'); applyCam(c, { cx: 860 + (t - T_H) * 4, cy: 470, s: 1.2 + (t - T_H) * .006 });
  c.filter = 'blur(3px)'; pic(c, 'slick'); c.filter = 'none';
  c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = 'rgba(4,8,14,.74)'; c.fillRect(0, 0, W, H);
  const a = lin(t, T_H + .2, .5);
  const items = [['Cement', 77.75], ['Pressure test', 78.4], ['Well monitoring', 79.3], ['Blowout preventer', 80.45]];
  c.save(); c.globalAlpha = a; c.textAlign = 'center';
  c.fillStyle = '#ffb703'; c.font = font(30, 700); c.fillText('DEEPWATER HORIZON  ·  MACONDO', W / 2, 250);
  c.fillStyle = '#fff'; c.font = font(76, 700); c.fillText('Every barrier failed', W / 2, 340);
  c.textAlign = 'left';
  items.forEach(([s, t0], i) => {
    const b = lin(t, t0, .3); if (b <= 0) return;
    const y = 450 + i * 78, x = W / 2 - 230;
    c.globalAlpha = a * b; c.fillStyle = '#ff5a4a'; c.font = font(46, 700); c.fillText('✕', x, y + 2 + (1 - b) * 10);
    c.fillStyle = '#fff'; c.font = font(44, 600); c.fillText(s, x + 70, y + (1 - b) * 10);
  });
  const e = lin(t, 81.9, .5); c.globalAlpha = a * e; c.textAlign = 'center';
  c.fillStyle = '#d8e2f0'; c.font = font(34, 600); c.fillText('11 lives lost  ·  87 days  ·  about 4 million barrels', W / 2, 820);
  c.restore();
}
