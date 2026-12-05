// Narration for the BOP film (Kokoro-82M, voice am_michael): one clip per line, written to out/narration/
// and their start times + durations to out/narration.json. Run: node narrate.mjs [--speed 1.05]
import { KokoroTTS } from 'kokoro-js';
import fs from 'fs';
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; };
const SPEED = +arg('speed', 1.05), SR = 24000, DIR = 'out/narration';
export const LINES = [
  [0.8, 'Far offshore, a drillship holds its position over the well, and a riser runs fifteen hundred metres down to the seabed.'],
  [9.2, 'On the seabed sits the blowout preventer: a stack of valves that can seal the well in seconds.'],
  [15.7, 'While drilling, the weight of the mud holds back the pressure in the rock.'],
  [20.15, "But if the gas pressure is higher, gas flows into the well. That's a kick."],
  [25.2, 'The mud tanks start to gain. The crew stops the pumps and spaces out the pipe.'],
  [32.0, 'One command, and the accumulators fire the preventers.'],
  [35.6, 'The annular closes around the pipe, then the pipe rams lock shut.'],
  [42.0, 'The gas is bled off through the choke line, while heavy mud is pumped in to kill the well.'],
  [48.2, 'If all else fails, the blind shear rams cut the pipe and seal the well.'],
  [54.0, 'The blowout preventer: the last barrier between the reservoir and the surface.'],
];
fs.mkdirSync(DIR, { recursive: true });
const tts = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', { dtype: 'fp32', device: 'cpu' });
const trim = a => { const th = .004; let i = 0, j = a.length - 1; while (i < j && Math.abs(a[i]) < th) i++; while (j > i && Math.abs(a[j]) < th) j--; return a.slice(Math.max(0, i - 600), Math.min(a.length, j + 1200)); };
const wav = (file, a) => { const b = Buffer.alloc(44 + a.length * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + a.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(a.length * 2, 40); for (let i = 0; i < a.length; i++) b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, a[i])) * 32767), 44 + i * 2); fs.writeFileSync(file, b); };
const out = [];
for (let k = 0; k < LINES.length; k++) {
  const [at, text] = LINES[k], parts = [];
  for (const sent of text.match(/[^.!?:]+[.!?:]+|[^.!?:]+$/g).map(x => x.trim()).filter(Boolean)) { const a = await tts.generate(sent, { voice: 'am_michael', speed: SPEED }); parts.push(trim(a.audio), new Float32Array(Math.round(SR * .2))); }
  parts.pop();
  const all = new Float32Array(parts.reduce((n, p) => n + p.length, 0)); let o = 0; for (const p of parts) { all.set(p, o); o += p.length; }
  const file = `${DIR}/line_${k}.wav`; wav(file, all);
  out.push({ at, dur: all.length / SR, file, text });
  const next = LINES[k + 1]?.[0] ?? 60;
  console.log(k, at.toFixed(1), (all.length / SR).toFixed(2) + ' s', at + all.length / SR > next - .2 ? '  <-- OVERLAPS next (' + next + ')' : '');
}
fs.writeFileSync('out/narration.json', JSON.stringify(out, null, 1));
