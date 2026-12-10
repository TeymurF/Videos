// Scene 2: what crude oil is made of. The flask picture (src/assets/flask.webp); the camera dives into the oil and
// we see the molecules: hydrocarbons, chains of carbon (coloured by the fraction they belong to) with hydrogen (white),
// from tiny ones (gas) to long ones (residue). Ball-and-stick, with real geometry: C-C 1.54 A, C-H 1.09 A, tetrahedral
// angles, chains folded by random dihedral angles (anti or gauche). They drift and tumble slowly.
const FL = { W: 1672, H: 941, C: [831, 563], R: 321 };
// colours for the carbon atoms (the residue's own colour is too dark to see on dark oil: a lit version of it)
const MOLCOL = { gas: [143, 211, 255], gasoline: [246, 238, 196], kerosene: [244, 218, 128], diesel: [234, 172, 66], lube: [222, 130, 52], fuel: [196, 92, 62], residue: [150, 124, 116] };
const fracOfN = n => n <= 4 ? 'gas' : n <= 10 ? 'gasoline' : n <= 14 ? 'kerosene' : n <= 20 ? 'diesel' : n <= 35 ? 'lube' : n <= 50 ? 'fuel' : 'residue';

// ---------- 3D maths ----------
const v3 = (x, y, z) => [x, y, z];
const vadd = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], vsub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const vmul = (a, k) => [a[0] * k, a[1] * k, a[2] * k], vdot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const vcross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const vnorm = a => vmul(a, 1 / (Math.hypot(a[0], a[1], a[2]) || 1));
function perp(v) { const a = Math.abs(v[0]) < .9 ? [1, 0, 0] : [0, 1, 0], e1 = vnorm(vcross(v, a)); return [e1, vcross(v, e1)]; }
function rotM(axis, an) {   // rotation matrix about a unit axis
  const [x, y, z] = axis, c = Math.cos(an), s = Math.sin(an), t = 1 - c;
  return [t * x * x + c, t * x * y - s * z, t * x * z + s * y, t * x * y + s * z, t * y * y + c, t * y * z - s * x, t * x * z - s * y, t * y * z + s * x, t * z * z + c];
}
const mapply = (m, p) => [m[0] * p[0] + m[1] * p[1] + m[2] * p[2], m[3] * p[0] + m[4] * p[1] + m[5] * p[2], m[6] * p[0] + m[7] * p[1] + m[8] * p[2]];

// ---------- building a molecule ----------
const CC = 1.54, CH = 1.09, TET = Math.acos(-1 / 3);   // 109.47 deg
// next atom from the last three (b, c, d: the new one makes angle TET at c and the given dihedral b-c-d)
function place(a, b, c, dih) {
  const bc = vnorm(vsub(c, b)), n = vnorm(vcross(vsub(b, a), bc)), m = vcross(n, bc);
  const d2 = [-CC * Math.cos(TET), CC * Math.sin(TET) * Math.cos(dih), CC * Math.sin(TET) * Math.sin(dih)];
  return vadd(c, vadd(vmul(bc, d2[0]), vadd(vmul(m, d2[1]), vmul(n, d2[2]))));
}
function molecule(n, R1, opt = {}) {
  const C = [], nb = [];   // carbon positions, neighbour lists
  const add = (p, j) => { C.push(p); nb.push([]); if (j >= 0) { nb[j].push(C.length - 1); nb[C.length - 1].push(j); } return C.length - 1; };
  // the backbone
  const gauche = opt.gauche ?? .3, main = Math.max(1, n - (opt.branches || 0));
  add([0, 0, 0], -1);
  if (main > 1) add([CC, 0, 0], 0);
  if (main > 2) add([CC - CC * Math.cos(TET), CC * Math.sin(TET), 0], 1);
  for (let i = 3; i < main; i++) {
    const r = R1(), dih = r < gauche / 2 ? PI / 3 : r < gauche ? -PI / 3 : PI;
    add(place(C[i - 3], C[i - 2], C[i - 1], dih + (R1() - .5) * .25), i - 1);
  }
  // methyl branches on inner carbons
  for (let b = 0; b < (opt.branches || 0); b++) {
    let j, tries = 0; do { j = 1 + Math.floor(R1() * Math.max(1, main - 2)); } while (nb[j].length > 2 && ++tries < 20);
    if (nb[j].length > 2) continue;
    const fr = freeDirs(C, nb, j);
    add(vadd(C[j], vmul(fr[Math.floor(R1() * fr.length)], CC)), j);
  }
  // hydrogens fill each carbon's free tetrahedral directions
  const H = [];
  C.forEach((p, j) => freeDirs(C, nb, j, R1).forEach(d => H.push([vadd(p, vmul(d, CH)), j])));
  // centre it
  const all = C.concat(H.map(h => h[0])), cen = vmul(all.reduce((s, p) => vadd(s, p), [0, 0, 0]), 1 / all.length);
  const Cc = C.map(p => vsub(p, cen)), Hc = H.map(([p, j]) => [vsub(p, cen), j]);
  const bonds = []; nb.forEach((l, i) => l.forEach(j => { if (j > i) bonds.push([i, j]); }));
  let rad = 0; Cc.concat(Hc.map(h => h[0])).forEach(p => { rad = Math.max(rad, Math.hypot(...p)); });
  return { n: C.length, C: Cc, H: Hc, bonds, rad, f: fracOfN(C.length) };
}
// the directions still free at carbon j (4 minus its carbon neighbours)
function freeDirs(C, nb, j, R1) {
  const N = nb[j].map(k => vnorm(vsub(C[k], C[j])));
  if (N.length === 0) { const s = 1 / Math.sqrt(3); return [[s, s, s], [s, -s, -s], [-s, s, -s], [-s, -s, s]]; }
  if (N.length === 1) {
    const v = N[0], [e1, e2] = perp(v), out = [], f0 = R1 ? R1() * TAU : 0;
    for (let k = 0; k < 3; k++) { const f = f0 + k * TAU / 3; out.push(vadd(vmul(v, -1 / 3), vmul(vadd(vmul(e1, Math.cos(f)), vmul(e2, Math.sin(f))), Math.sin(TET)))); }
    return out;
  }
  if (N.length === 2) {
    const u = vnorm(vmul(vadd(N[0], N[1]), -1)), w = vnorm(vcross(N[0], N[1])), a = TET / 2;
    return [vadd(vmul(u, Math.cos(a)), vmul(w, Math.sin(a))), vadd(vmul(u, Math.cos(a)), vmul(w, -Math.sin(a)))];
  }
  if (N.length === 3) return [vnorm(vmul(vadd(vadd(N[0], N[1]), N[2]), -1))];
  return [];
}

// ---------- the scene's molecules: [carbons, branches, gauche, x, y (screen), depth (A)] at T_REF ----------
const MOLS_DEF = [
  [3, 0, 0, 500, 500, 100],      // propane (labelled)
  [35, 0, .1, 1300, 520, 200],   // a long one (labelled)
  [1, 0, 0, 1080, 230, 130], [2, 0, 0, 250, 800, 140], [4, 1, 0, 1620, 900, 150],
  [6, 0, .1, 760, 260, 170], [8, 3, .1, 1760, 300, 160], [7, 0, .15, 240, 250, 180], [9, 0, .15, 930, 880, 150], [5, 0, .1, 1230, 940, 185],
  [12, 0, .15, 690, 690, 175], [14, 1, .15, 90, 560, 195], [16, 0, .2, 1860, 640, 205],
  [18, 0, .2, 520, 1010, 215], [20, 0, .2, 1650, 160, 225],
  [24, 0, .25, 960, 470, 300], [28, 1, .25, 180, 90, 270], [40, 1, .25, 1760, 1020, 260], [56, 2, .3, 60, 1060, 330],
];
const MF = 3000, T_REF = 12.0;   // focal length (px); the layout above is where they are at T_REF
const molDive = T => 16 * S5((T - 9.6) / 3.2) + 1.5 * (T - 9.6);   // we move forward into the oil (A)
let MOLS = null, BOKEH = null;
function buildMols() {
  const R1 = rng(4242);
  MOLS = MOLS_DEF.map(([n, br, ga, x, y, z], i) => {
    const m = molecule(n, R1, { branches: br, gauche: ga });
    const ax = vnorm([R1() - .5, R1() - .5, R1() - .5]);
    return Object.assign(m, { x, y, zr: z, z0: z + molDive(T_REF), ax, w: (.16 + R1() * .2) * (R1() < .5 ? -1 : 1) * (n > 20 ? .55 : 1), a0: R1() * TAU, ph: R1() * TAU, id: i });
  });
  // out-of-focus specks deep in the oil
  BOKEH = Array.from({ length: 34 }, () => ({ x: R1() * W, y: R1() * H, r: 18 + R1() * 60, a: .04 + R1() * .07, ph: R1() * TAU }));
}
// sphere sprites (lit from the upper left), one per colour
const SPH = {};
function sphere(key, col) {
  if (SPH[key]) return SPH[key];
  const [c, g] = canvas(96, 96), gr = g.createRadialGradient(34, 32, 3, 48, 48, 47);
  gr.addColorStop(0, `rgb(${col.map(v => Math.min(255, v * 1.25 + 40)).join(',')})`);
  gr.addColorStop(.35, `rgb(${col.join(',')})`);
  gr.addColorStop(.85, `rgb(${col.map(v => v * .38).join(',')})`);
  gr.addColorStop(1, `rgb(${col.map(v => v * .22).join(',')})`);
  g.fillStyle = gr; g.beginPath(); g.arc(48, 48, 47, 0, TAU); g.fill();
  return (SPH[key] = c);
}

// where a molecule is at film time T (screen px), its scale (px per A) and rotation
function molPose(m, T) {
  const t = T - 9.6, z = m.z0 - molDive(T), k = m.zr / z;
  const x = W / 2 + (m.x - W / 2) * k + 9 * Math.sin(t * .5 + m.ph), y = H / 2 + (m.y - H / 2) * k + 7 * Math.cos(t * .43 + m.ph * 1.3);
  return { x, y, s: MF / z, M: rotM(m.ax, m.a0 + m.w * t), z };
}
// the screen position of one of a molecule's carbon atoms (for the labels' pointers)
function molAt(i, T, j = 0) { const m = MOLS[i], p = molPose(m, T), q = mapply(p.M, m.C[j]); return [p.x + q[0] * p.s, p.y + q[1] * p.s, p.s]; }
// the carbon that is lowest (dir 1) or highest (-1) on screen at T_REF
function molEnd(i, dir) { let b = 0, by = -1e9; MOLS[i].C.forEach((_, j) => { const y = molAt(i, T_REF, j)[1] * dir; if (y > by) { by = y; b = j; } }); return b; }

function drawMolecules(g, T, alpha) {
  if (alpha <= 0) return;
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
  // the oil, close up: dark amber, lit from behind
  g.globalAlpha = alpha;
  const bg = g.createRadialGradient(W * .55, H * .42, 50, W / 2, H / 2, W * .75);
  bg.addColorStop(0, '#3a2009'); bg.addColorStop(.5, '#1d0f05'); bg.addColorStop(1, '#090402');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'lighter';
  for (const b of BOKEH) {
    const x = b.x + 14 * Math.sin(T * .2 + b.ph) + (b.x - W / 2) * .03 * (T - 9.6), y = b.y + 10 * Math.cos(T * .17 + b.ph) + (b.y - H / 2) * .03 * (T - 9.6);
    const gr = g.createRadialGradient(x, y, 0, x, y, b.r); gr.addColorStop(0, `rgba(255,170,70,${b.a})`); gr.addColorStop(.7, `rgba(255,150,50,${b.a * .6})`); gr.addColorStop(1, 'rgba(255,140,40,0)');
    g.fillStyle = gr; g.fillRect(x - b.r, y - b.r, 2 * b.r, 2 * b.r);
  }
  g.globalCompositeOperation = 'source-over';
  const poses = MOLS.map(m => [m, molPose(m, T)]).filter(([, p]) => p.z > 20).sort((a, b) => b[1].z - a[1].z);
  for (const [m, p] of poses) {
    // farther = dimmer (the oil is dark): fog by depth
    const fog = clamp(1 - (p.z - 120) / 260, .3, 1), col = MOLCOL[m.f];
    const items = [];
    const P = m.C.map(q => mapply(p.M, q)), PH = m.H.map(([q, j]) => [mapply(p.M, q), j]);
    const scr = q => [p.x + q[0] * p.s, p.y + q[1] * p.s, q[2]];
    m.bonds.forEach(([i, j]) => items.push([(P[i][2] + P[j][2]) / 2, 'b', scr(P[i]), scr(P[j])]));
    PH.forEach(([q, j]) => items.push([(q[2] + P[j][2]) / 2 - .01, 'b', scr(P[j]), scr(q)]));
    P.forEach(q => items.push([q[2], 'C', scr(q)]));
    PH.forEach(([q]) => items.push([q[2], 'H', scr(q)]));
    items.sort((a, b) => b[0] - a[0]);   // far first (+z is away)
    const sC = sphere('C' + m.f, col), sH = sphere('H', [228, 230, 236]), rC = .7 * p.s, rH = .38 * p.s, bw = Math.max(1, .24 * p.s);
    g.globalAlpha = alpha * fog;
    for (const it of items) {
      const dz = clamp(1 - it[0] * .05, .7, 1.15);   // a little depth shading inside the molecule
      if (it[1] === 'b') {
        g.strokeStyle = `rgb(${Math.round(150 * dz)},${Math.round(146 * dz)},${Math.round(140 * dz)})`; g.lineWidth = bw; g.lineCap = 'round';
        g.beginPath(); g.moveTo(it[2][0], it[2][1]); g.lineTo(it[3][0], it[3][1]); g.stroke();
      } else {
        const r = it[1] === 'C' ? rC : rH; g.drawImage(it[1] === 'C' ? sC : sH, it[2][0] - r, it[2][1] - r, 2 * r, 2 * r);
      }
    }
  }
  g.restore();
}

// ---------- the scene ----------
function drawFlask(g, T, cam) {
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  setCam(g, cam); drawExt(g, A.flask, FL.W, FL.H);
  g.setTransform(1, 0, 0, 1, 0, 0);
  drawMolecules(g, T, smooth((T - 9.95) / .7) * (1 - smooth((T - 13.7) / .6)));
}
async function initMolecules() { await load('flask', 'assets/flask.webp'); buildMols(); }
