// Scene 1: the pumpjack (src/assets/pumpjack.webp, taken apart by tools/prep_pumpjack.py) at work.
//
// A four-bar linkage, solved every frame: the crank (counterweights and wrist pin) turns about the gearbox's
// output shaft O at a steady rate; the pitman (a rigid bar, length L) joins the wrist pin P to the equalizer's
// pin Q under the beam; Q is on a circle about the saddle bearing S, so Q is where the circle about S (radius a)
// meets the circle about P (radius L). The beam turns about S by the angle Q has turned. The horsehead's face is
// an arc about S, so the bridle leaves it at the same tangent point at any beam angle and the polished rod hangs
// plumb; the rod moves RH times the beam's angle. The far pitman and crank are the near ones' twins on the far side
// of the gearbox (the shaft and the equalizer go through, so they move as one).
const PJ_IW = PJ.W, PJ_IH = PJ.H;
const PJ_A = Math.hypot(PJ.Q0[0] - PJ.S[0], PJ.Q0[1] - PJ.S[1]);
const PJ_L = Math.hypot(PJ.Q0[0] - PJ.P0[0], PJ.Q0[1] - PJ.P0[1]);
const PJ_PHI0 = Math.atan2(PJ.P0[1] - PJ.O[1], PJ.P0[0] - PJ.O[0]);
const PJ_SPM = 13;                                       // strokes a minute
const PJ_OM = TAU * PJ_SPM / 60;                          // clockwise on screen (with y down: the angle grows)
const PJ_PH = 1.9;                                        // where in the stroke the film starts
const PJ_TH_ATT = -.69;                                   // the bridle's top end on the horsehead (angle about S)

function pjState(T) {
  const phi = PJ_PHI0 + PJ_PH + PJ_OM * T;
  const P = [PJ.O[0] + PJ.RC * Math.cos(phi), PJ.O[1] + PJ.RC * Math.sin(phi)];
  // Q: circle (S, a) meets circle (P, L); the meeting point on the picture's side
  const dx = P[0] - PJ.S[0], dy = P[1] - PJ.S[1], d = Math.hypot(dx, dy), ex = dx / d, ey = dy / d;
  const xd = (PJ_A * PJ_A - PJ_L * PJ_L + d * d) / (2 * d), h = Math.sqrt(Math.max(0, PJ_A * PJ_A - xd * xd));
  const c1 = [PJ.S[0] + xd * ex - h * ey, PJ.S[1] + xd * ey + h * ex], c2 = [PJ.S[0] + xd * ex + h * ey, PJ.S[1] + xd * ey - h * ex];
  const Q = Math.hypot(c1[0] - PJ.Q0[0], c1[1] - PJ.Q0[1]) < Math.hypot(c2[0] - PJ.Q0[0], c2[1] - PJ.Q0[1]) ? c1 : c2;
  let al = Math.atan2(Q[1] - PJ.S[1], Q[0] - PJ.S[0]) - Math.atan2(PJ.Q0[1] - PJ.S[1], PJ.Q0[0] - PJ.S[0]);
  al -= TAU * Math.round(al / TAU);
  const rot = (p, a) => { const c = Math.cos(a), s = Math.sin(a), x = p[0] - PJ.S[0], y = p[1] - PJ.S[1]; return [PJ.S[0] + c * x - s * y, PJ.S[1] + s * x + c * y]; };
  const QF = rot(PJ.QF0, al), PF = [P[0] + PJ.D_BOT[0], P[1] + PJ.D_BOT[1]];
  return { phi, cr: phi - PJ_PHI0, P, Q, al, QF, PF, dy: PJ.RH * al };
}

// a sprite cut from the picture: box [x0, y0, w, h] in picture px (the image is 2x)
function pjSprite(g, im, box) { g.drawImage(im, box[0], box[1], box[2], box[3]); }
// a strip (along a bar's axis) drawn from point a towards point b, k times its own length; rows past sMax left out
function pjStrip(g, im, S, a, b, k, sMax = 1e9) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), tx = (b[0] - a[0]) / L, ty = (b[1] - a[1]) / L, nx = -ty, ny = tx;
  const m = g.getTransform();
  g.transform(nx * k, ny * k, tx * k, ty * k, a[0], a[1]);
  const s1 = Math.min(S.s0 + S.h / 2, sMax), rows = Math.round((s1 - S.s0) * 2);
  g.drawImage(im, 0, 0, im.width, rows, -S.hw, S.s0, 2 * S.hw, rows / 2);
  g.setTransform(m);
}
function pjAbout(g, c, a, f) { const m = g.getTransform(); g.translate(c[0], c[1]); g.rotate(a); g.translate(-c[0], -c[1]); f(); g.setTransform(m); }

let PJ_RODC = null;
function drawPumpjack(g, T, cam) {
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.filter = 'none';
  setCam(g, cam);
  drawExt(g, A.pj_plate, PJ_IW, PJ_IH);
  const st = pjState(T);
  // the far side (behind the gearbox): pitman, then the crank over its lower end
  const LF = Math.hypot(st.PF[0] - st.QF[0], st.PF[1] - st.QF[1]);
  pjStrip(g, A.pj_pitf, PJ.PITF, st.QF, st.PF, 1, LF + 12);
  pjAbout(g, st.PF.map((v, i) => v - st.P[i] + PJ.O[i]), st.cr, () => { g.translate(PJ.D_BOT[0], PJ.D_BOT[1]); pjSprite(g, A.pj_crankf, PJ.CRK); });
  pjSprite(g, A.pj_gbx, PJ.GBX);
  // the near crank
  pjAbout(g, PJ.O, st.cr, () => pjSprite(g, A.pj_crank, PJ.CRK));
  // the bridle: two cables from the horsehead's face (the near one behind its side plate) down to the clamp
  const yc = PJ.Y_CLAMP + st.dy;
  g.lineCap = 'butt';
  PJ.CAB.forEach((x, i) => {
    const r = x - PJ.S[0];
    g.strokeStyle = i ? '#1d1b1c' : '#262325'; g.lineWidth = i ? 2.3 : 2.1;
    g.beginPath(); g.arc(PJ.S[0], PJ.S[1], r, PJ_TH_ATT + st.al, 0); g.lineTo(x, yc + 2); g.stroke();
    g.strokeStyle = 'rgba(255,214,170,.22)'; g.lineWidth = .7;      // the sunlit edge
    g.beginPath(); g.arc(PJ.S[0], PJ.S[1], r + .8, PJ_TH_ATT + st.al, 0); g.lineTo(x + .8, yc + 2); g.stroke();
  });
  // the beam
  pjAbout(g, PJ.S, st.al, () => pjSprite(g, A.pj_beam, PJ.BEAM));
  // the near pitman: from the equalizer's pin to the wrist pin (the strip's two pins land on them)
  pjStrip(g, A.pj_pit, PJ.PIT, st.Q, st.P, Math.hypot(st.P[0] - st.Q[0], st.P[1] - st.Q[1]) / PJ.PIT.L);
  // the polished rod: below the carrier bar it slides into the stuffing box
  const yb = 470 + st.dy;
  if (yb < PJ.Y_SB) g.drawImage(PJ_RODC, PJ.ROD_X0, yb, PJ.ROD_PROF.length, PJ.Y_SB - yb);
  g.save(); g.translate(0, st.dy); pjSprite(g, A.pj_rod, PJ.ROD); g.restore();
  // the fence in front of the crank's sweep
  g.drawImage(A.pj_fence, PJ.FENCE[0], PJ.FENCE[1], PJ.FENCE[2] - PJ.FENCE[0], PJ.FENCE[3] - PJ.FENCE[1]);
  g.setTransform(1, 0, 0, 1, 0, 0);
}

async function initPumpjack() {
  await Promise.all(['plate2x', 'beam', 'pit', 'pitf', 'crank', 'crankf', 'rod', 'gbx', 'fence'].map(k => load('pj_' + k.replace('2x', ''), 'assets/pj_' + k + '.png')));
  // the polished rod across: one row, one pixel per column of the picture
  const n = PJ.ROD_PROF.length, [c, x] = canvas(n, 1), im = x.createImageData(n, 1);
  PJ.ROD_PROF.forEach((p, i) => { im.data[i * 4] = p[0]; im.data[i * 4 + 1] = p[1]; im.data[i * 4 + 2] = p[2]; im.data[i * 4 + 3] = 255 * clamp(p[3] * 1.15); });
  x.putImageData(im, 0, 0); PJ_RODC = c;
}
