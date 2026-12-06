// ---------- A. the rig at sunset, then down the riser to the BOP ----------
const CAM_A = [[0, 512, 286, 1.92], [3.8, 512, 300, 2.0], [8.7, 515, 1262, 2.05], [9.5, 515, 1318, 2.5], [10.7, 515, 1432, 5.2]];
const FISH = (() => { const R = rng(31), a = []; for (let i = 0; i < 40; i++) a.push([R() * 170, R() * 80 - 40, .7 + .5 * R(), R() * TAU]); return a; })();
const THRUST = [366, 452, 596, 688];
function seaRegion(key, sea, scale, extraHoles = []) {
  const b = sea.box;
  return region(key, b, scale, [[[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]]], [sea.rig, sea.boat || sea.ves].concat(extraHoles), 1.5);
}
function surfaceAndSea(c, t, srcKey, extraHoles, amp = 1) {
  const sea = G.calm.sea, S = srcOf(srcKey, [0, 150, 1024, 440]);
  const b = seaRegion('sea_' + srcKey, sea, 2, extraHoles);
  runShader(b, seaShader(S, t, { hy: sea.hy, by: sea.by, per: 2.4, v: 8, amp })); drawRegion(c, b);
}
function vesselBob(c, t) {   // the supply vessel rides the swell: a slow heave and roll about its waterline
  const g = G.calm.vessel, hv = .55 * Math.sin(t * 1.15) + .25 * Math.sin(t * 2.3 + 1), roll = .0035 * Math.sin(t * .9 + .5);
  c.save(); c.translate(756, 388); c.rotate(roll); c.translate(-756, -388 + hv); place(c, 'vessel', g); c.restore();
  // foam along the hull, moving aft along the waterline
  const WL = [[852, 341], [807, 366], [763, 388], [702, 401], [660, 396]], L = lenOf(WL), tot = L[L.length - 1];
  for (let i = 0; i < 60; i++) {
    const R = rng(i + 820), q = ((t * (.16 + .12 * R()) + R()) % 1), p = pat(WL, L, q * tot);
    c.globalAlpha = .5 * Math.sin(Math.PI * q) * (.5 + .5 * R()); c.fillStyle = '#eef6ff';
    c.beginPath(); c.ellipse(p[0] + (R() - .5) * 3, p[1] + 1 + 3 * R() + hv, 1.4 + 2.2 * R(), .7, p[2], 0, TAU); c.fill();
  }
  c.globalAlpha = 1;
}
function underwaterLight(c, t) {
  // moving caustics just under the surface and slowly breathing sun rays
  let l = layerBegin(c);
  PAT.caustic.setTransform(new DOMMatrix([.22, 0, 0, .1, -t * 9, 410 + t * 3])); l.fillStyle = PAT.caustic; l.fillRect(0, 410, 1024, 220);
  PAT.caustic.setTransform(new DOMMatrix([.16, 0, 0, .08, t * 7 + 90, 410 - t * 2])); l.fillRect(0, 410, 1024, 220);
  l.globalCompositeOperation = 'destination-in'; const gd = l.createLinearGradient(0, 410, 0, 640); gd.addColorStop(0, 'rgba(0,0,0,.55)'); gd.addColorStop(1, 'rgba(0,0,0,0)'); l.fillStyle = gd; l.fillRect(0, 410, 1024, 230);
  layerEnd(c, .2, 'screen');
  l = layerBegin(c);
  for (let i = 0; i < 8; i++) { const R = rng(i + 400), x = 10 + 260 * R(), w = 10 + 26 * R(), a = .045 + .05 * Math.sin(t * (.6 + .5 * R()) + i * 2);
    const g = l.createLinearGradient(0, 410, 0, 900); g.addColorStop(0, `rgba(190,255,235,${a})`); g.addColorStop(1, 'rgba(190,255,235,0)'); l.fillStyle = g;
    l.beginPath(); l.moveTo(x, 410); l.lineTo(x + w, 410); l.lineTo(x + w + 150, 900); l.lineTo(x + 130, 900); l.closePath(); l.fill(); }
  layerEnd(c, 1, 'screen');
}
function fish(c, t) {
  const sx = 30 + t * 8;
  for (const [ox, oy, k, ph] of FISH) {
    const x = sx + ox + 5 * Math.sin(t * .8 + ph), y = 488 + oy + 3 * Math.sin(t * 1.1 + ph * 2), wag = Math.sin(t * 9 + ph) * .35;
    c.save(); c.translate(x, y); c.rotate(.12 * Math.sin(t * .8 + ph)); c.scale(k * 1.5, k * 1.5); c.fillStyle = 'rgba(28,52,58,.8)';
    c.beginPath(); c.ellipse(0, 0, 5, 1.6, 0, 0, TAU); c.fill(); c.beginPath(); c.moveTo(-4.5, 0); c.lineTo(-8, -2 + wag * 2); c.lineTo(-8, 2 + wag * 2); c.closePath(); c.fill();
    c.fillStyle = 'rgba(210,240,235,.4)'; c.fillRect(-2, -1.3, 5, .6); c.restore();
  }
}
function thrusters(c, t) {   // dynamic positioning: the thrusters push bubbles and swirl just under the hull
  for (const tx of THRUST) for (let i = 0; i < 22; i++) {
    const R = rng(tx * 7 + i), q = ((t * (.9 + .6 * R()) + R()) % 1), x = tx + (R() - .5) * 10 + (R() - .5) * 30 * q, y = 412 + 40 * q;
    c.globalAlpha = (1 - q) * .7; c.strokeStyle = '#eafcff'; c.lineWidth = .5; c.beginPath(); c.arc(x, y, .6 + 1.5 * R() * (1 - q * .4), 0, TAU); c.stroke();
  }
  c.globalAlpha = 1;
}
function deepSnow(c, t, y0 = 440) {
  for (let i = 0; i < 420; i++) { const R = rng(i + 7000), x = R() * 1024, yb = y0 + R() * (1536 - y0), y = yb + ((t * (3 + 4 * R())) % 40), a = clamp((y - y0 - 20) / 400) * (.25 + .45 * R()); if (a <= .02) continue; c.globalAlpha = a; c.fillStyle = '#cfe6ff'; c.beginPath(); c.arc(x + Math.sin(t * .5 + i) * 2, y, .5 + .8 * R(), 0, TAU); c.fill(); }
  c.globalAlpha = 1;
}
function rovCalm(c, t) {
  const g = G.calm.rov, b = Math.sin(t * 1.3) * 1.1, bx = Math.sin(t * .7 + 1) * .8;
  place(c, 'rov_calm', g, bx, b);
  for (const [x, y] of [[670, 1218], [705, 1218], [687, 1236]]) glow(c, x + bx, y + b, 9, 'rgba(220,240,255,1)', .45 + .15 * Math.sin(t * 9 + x));
}
function sceneCalm(c, t, cm) {
  clear(c, '#06121c'); applyCam(c, cm);
  pic(c, 'calm');
  const top = cm.cy - H / 2 / cm.s;
  if (top < 440) {
    surfaceAndSea(c, t, 'calm');
    vesselBob(c, t);
    // sun glitter twinkling on the swell, a breathing halo round the sun
    for (let i = 0; i < 60; i++) { const R = rng(i + 70), p = R(), y = 182 + 215 * p * p, x = 128 + (R() - .5) * (30 + 150 * p), f = Math.max(0, Math.sin(t * (3 + 5 * R()) + i * 1.7)); glow(c, x, y, 1.2 + 2.6 * p, 'rgba(255,226,170,1)', f * f * .8); }
    glow(c, 128, 160, 46, 'rgba(255,200,120,1)', .16 + .04 * Math.sin(t * 1.7));
    // aviation lights on the derrick and the cranes
    glow(c, 507, 18, 6, 'rgba(255,40,30,1)', Math.sin(t * 4) > 0 ? .95 : .12); glow(c, 386, 22, 5, 'rgba(255,40,30,1)', Math.sin(t * 4 + 1.5) > 0 ? .9 : .12);
    glow(c, 662, 118, 5, 'rgba(255,40,30,1)', Math.sin(t * 4 + 2.6) > 0 ? .9 : .12);
    underwaterLight(c, t); thrusters(c, t); fish(c, t);
  }
  deepSnow(c, t);
  rovCalm(c, t);
}
function titleA(c, T) {
  const a = win(T, .5, 4.1, .6); if (a <= 0) return;
  c.save(); c.globalAlpha = a; c.textAlign = 'center';
  const g = c.createLinearGradient(0, 600, 0, 1000); g.addColorStop(0, 'rgba(4,10,20,0)'); g.addColorStop(.5, 'rgba(4,10,20,.62)'); g.addColorStop(1, 'rgba(4,10,20,0)'); c.fillStyle = g; c.fillRect(0, 600, W, 400);
  c.fillStyle = '#ffb703'; c.font = font(30, 700); c.fillText('GULF OF MEXICO  ·  20 APRIL 2010', W / 2, 735);
  c.fillStyle = '#fff'; c.font = font(92, 700); c.fillText('Deepwater Horizon', W / 2, 835);
  c.fillStyle = '#d8e2f0'; c.font = font(34, 500); c.fillText('How the Macondo blowout happened', W / 2, 895);
  c.restore();
}

// ---------- D. the same rig at night: gas on deck, then the explosion and the fire ----------
const T_GAS = 47.0, T_BOOM = 49.8;
const CAM_D = [[46.2, 512, 298, 1.86], [49.8, 512, 284, 1.96]];
const CAM_F = [[49.8, 520, 293, 1.9], [54.7, 528, 263, 2.12]];
let PUFF = null;
function makePuff() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.45, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return cv;
}
function puff(c, x, y, r, a) { if (a <= .005) return; c.globalAlpha = a; c.drawImage(PUFF, x - r, y - r, 2 * r, 2 * r); }
function sceneNight(c, t) {
  clear(c, '#05091a'); applyCam(c, camAt(CAM_D, t));
  pic(c, 'calm_night');
  surfaceAndSea(c, t, 'calm_night', [G.calm.ves_poly], .8);
  // below the sea surface the picture is a cut-away of the water (the day scene dives into it); at night it is just dark sea
  const gy = c.createLinearGradient(0, 352, 0, 466); gy.addColorStop(0, 'rgba(4,7,15,0)'); gy.addColorStop(.45, 'rgba(4,7,15,.38)'); gy.addColorStop(.75, 'rgba(4,7,15,.8)'); gy.addColorStop(1, 'rgba(4,7,15,.95)');
  c.fillStyle = gy; c.fillRect(-700, 352, 2424, 118); c.fillStyle = 'rgba(4,7,15,.95)'; c.fillRect(-700, 470, 2424, 1400);
  // the general alarm: red beacons flashing on the rig
  const al = lin(t, T_GAS + .9, .3);
  for (const [x, y] of [[340, 262], [430, 300], [560, 240], [640, 300], [700, 250], [505, 150]]) glow(c, x, y, 10, 'rgba(255,60,40,1)', al * (Math.sin(t * 12 + x) > 0 ? .9 : .15));
  const k = t - T_GAS; if (k < 0) return;
  // mud and gas blasting out of the top of the derrick and raining back down
  c.save();
  for (let i = 0; i < 420; i++) {
    const R = rng(i + 3100), tb = R() * 2.8, age = k - tb; if (age < 0 || age > 2.2) continue;
    const ang = -Math.PI / 2 + (R() - .5) * 1.2, sp = 110 + 110 * R(), vx = Math.cos(ang) * sp, vy = Math.sin(ang) * sp + 360 * age;
    const x = 507 + vx * age, y = 16 + Math.sin(ang) * sp * age + 180 * age * age, v = Math.hypot(vx, vy), l = 2 + 4 * R();
    if (y > 395) continue;   // it has come down on the deck or into the sea
    if (R() < .75) { c.globalAlpha = .8 * (1 - age / 2.2); c.strokeStyle = R() < .5 ? '#6a4524' : '#c88a44'; c.lineWidth = 1 + .8 * R(); c.beginPath(); c.moveTo(x - vx / v * l, y - vy / v * l); c.lineTo(x, y); c.stroke(); }
    else puff(c, x, y, 6 + 18 * age, .16 * (1 - age / 2.2));
  }
  // the gas cloud rolling out over the deck and down onto the sea
  // (a gas cloud is nearly invisible: only a thin vapour shows where the deck lights catch it)
  for (let i = 0; i < 110; i++) {
    const R = rng(i + 5200), tb = R() * 2.6, age = k - tb; if (age < 0) continue;
    const dir = (R() - .5) * Math.PI * 1.15, sp = 40 + 60 * R(), x = 510 + Math.sin(dir) * sp * age * 1.6, y = 205 + Math.cos(dir) * 12 * age + 22 * age + 6 * Math.sin(age * 2 + i);
    puff(c, x, y, 12 + 22 * age + 8 * R(), Math.min(.035, age * .1) * (1 - lin(age, 2.6, 1)));
  }
  c.restore(); c.globalAlpha = 1;
}
const FLICK = t => { ns(t * 23 + 3, 7.5); const a = SH; ns(t * 61 + 40, 21.5); return .65 * a + .35 * SH; };
function fireShaders(c, t) {
  const f = G.fire;
  // flames: rising fast, churning, flickering in brightness
  let S = srcOf('fire', [300, 0, 730, 320]);
  let b = region('flame', [320, 0, 712, 310], 2, f.flame, [], 2.2);
  runShader(b, flowShader(S, t, .6, (x, y) => { ns(x * .06 + t * 1.5, y * .06 + t * 3.2); VX = (SX * 260) + 4; VY = -(34 + 30 * SH); ns(x * .02 - t * 2.3, y * .02 + t * 1.1); GAIN = .9 + .22 * SH; }, .05)); drawRegion(c, b);
  // smoke: slower, drifting up and to the right
  S = srcOf('fire', [290, 0, 1024, 270]);
  b = region('smoke', [296, 0, 1024, 262], 1.5, f.smoke, [], 3);
  runShader(b, flowShader(S, t, 2.6, (x, y) => { ns(x * .03 + t * .4, y * .03 - t * .5); VX = 8 + SX * 300; VY = -(10 + 8 * SH); GAIN = 1; }, .02)); drawRegion(c, b);
  // the gas-and-mud plume over the crown: spray flying outward from the top of the derrick
  S = srcOf('fire', [440, 0, 590, 110]);
  b = region('plume', [446, 0, 580, 100], 2, f.plume, [], 2);
  runShader(b, flowShader(S, t, .45, (x, y) => { const dx = x - 512, dy = y - 94, d = Math.hypot(dx, dy) + 1; VX = dx / d * 85; VY = dy / d * 85 - 10; GAIN = 1; }, .06)); drawRegion(c, b);
  // falling water from the fire monitors, steaming on the hot steel
  S = srcOf('fire', [690, 280, 830, 440]);
  b = region('mist', [694, 286, 812, 428], 1.5, f.mist, [], 4);
  runShader(b, flowShader(S, t, 1.1, (x, y) => { ns(x * .05, y * .05 + t); VX = -6 + SX * 120; VY = 22 + 10 * SH; GAIN = 1; }, .04)); drawRegion(c, b);
}
function waterJets(c, t) {   // the fire-fighting monitors: a solid stream breaking up into spray along its arc
  for (let j = 0; j < 2; j++) {
    const p = G.fire.arcs[j], L = lenOf(p), tot = L[L.length - 1];
    c.save(); c.lineCap = 'round';
    for (let s = 0; s < 24; s++) {
      const u = (s + .5) / 24, q0 = pat(p, L, tot * s / 24), q1 = pat(p, L, tot * (s + 1) / 24);
      c.strokeStyle = `rgba(232,240,250,${.34 * (1 - .75 * u)})`; c.lineWidth = 1.6 + 4.5 * u * u;
      c.beginPath(); c.moveTo(q0[0], q0[1]); c.lineTo(q1[0], q1[1]); c.stroke();
    }
    for (let i = 0; i < 260; i++) {
      const R = rng(j * 900 + i), sp = 170 * (1 + .15 * R()), d = (t * sp + R() * tot) % tot, q = pat(p, L, d), u = d / tot;
      const off = 16 * u * u * (R() - .5) * 2, nx = -Math.sin(q[2]), ny = Math.cos(q[2]), len = 2.5 + 4 * (1 - u);
      const x = q[0] + nx * off, y = q[1] + ny * off + 5 * u * u * R();
      c.globalAlpha = (.6 - .35 * u) * (.4 + .6 * R()); c.strokeStyle = '#f4f8ff'; c.lineWidth = .8;
      c.beginPath(); c.moveTo(x - Math.cos(q[2]) * len, y - Math.sin(q[2]) * len); c.lineTo(x, y); c.stroke();
    }
    c.restore();
  }
}
function lifeboats(c, t) {
  const k = t - T_BOOM;
  G.fire.boats.forEach((b, i) => {
    const dx = b.v * (k + 1.5), dy = .5 * Math.sin(t * 1.6 + i * 2), g = b.sprite;
    place(c, 'lifeboat' + i, g, dx, dy);
    glow(c, b.light[0] + dx, b.light[1] + dy - 1, 6, 'rgba(255,240,200,1)', .75 + .2 * Math.sin(t * 7 + i));
    // spray at the bow
    const bow = b.v > 0 ? g.x + g.w : g.x, by = g.y + g.h * .7;
    for (let n = 0; n < 10; n++) { const R = rng(i * 40 + n), q = ((t * 1.7 + R()) % 1); c.globalAlpha = .6 * (1 - q); c.fillStyle = '#f2f4f8'; c.fillRect(bow + dx + Math.sign(b.v) * (2 + 6 * q * R()), by + dy - 3 * q * R(), 1.2, 1.2); }
    c.globalAlpha = 1;
  });
}
function embers(c, t) {
  for (let i = 0; i < 160; i++) {
    const R = rng(i + 6100), per = 2 + 2 * R(), q = ((t / per + R()) % 1), x0 = 470 + 220 * R(), y0 = 250 - 120 * R();
    const x = x0 + 60 * q + 14 * Math.sin(t * 2 + i), y = y0 - 230 * q;
    c.globalAlpha = .9 * Math.sin(Math.PI * q); c.fillStyle = R() < .5 ? '#ffd27a' : '#ff8a3a'; c.fillRect(x, y, 1.3, 1.3);
  }
  c.globalAlpha = 1;
}
function sceneFire(c, t) {
  const k = t - T_BOOM, sh = 6 * Math.exp(-k * 2.2);
  clear(c, '#06070d'); applyCam(c, camAt(CAM_F, t), sh, t);
  pic(c, 'fire');
  const fl = FLICK(t);
  // the sea: rocking, the fire's reflection shimmering on it
  const sea = G.fire.sea, S = srcOf('fire', [0, 340, 1024, 540]);
  const b = region('fsea', sea.box, 1.6, [[[sea.box[0], sea.box[1]], [sea.box[2], sea.box[1]], [sea.box[2], sea.box[3]], [sea.box[0], sea.box[3]]]], [sea.rig, sea.ves], 1.5);
  runShader(b, seaShader(S, t, { hy: sea.hy, by: sea.by, per: 2.0, v: 6, amp: .9 })); drawRegion(c, b);
  fireShaders(c, t);
  place(c, 'fire_struct', G.fire.struct);
  waterJets(c, t); lifeboats(c, t); embers(c, t);
  // the fire lights everything around it, unsteadily
  c.save(); c.globalCompositeOperation = 'lighter';
  glow(c, 600, 150, 330, 'rgba(255,120,40,1)', .10 + .10 * fl);
  glow(c, 520, 470, 380, 'rgba(255,110,30,1)', .05 + .06 * fl);
  c.restore();
}
function flashFX(c, t) {   // the ignition: a blinding flash that fades as the fireball takes over
  const k = t - T_BOOM; if (k < -.12 || k > 1.4) return;
  const a = k < 0 ? (k + .12) / .12 : Math.exp(-k * 3.2);
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'screen';
  const g = c.createRadialGradient(W * .52, H * .3, 0, W * .52, H * .3, W * .8); g.addColorStop(0, `rgba(255,250,235,${a})`); g.addColorStop(.4, `rgba(255,190,110,${a * .85})`); g.addColorStop(1, `rgba(255,120,40,${a * .5})`);
  c.fillStyle = g; c.fillRect(0, 0, W, H); c.restore();
}
