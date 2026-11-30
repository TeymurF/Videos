// Test frames: node snap.mjs <outdir> <t1> <t2> ...
import { createRequire } from 'module'; const { chromium } = createRequire(import.meta.url)('playwright');
import path from 'path'; import fs from 'fs';
const [out, ...ts] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
p.on('pageerror', e => console.log('PAGEERR', e.message));
await p.route('http://sep.local/**', r => r.fulfill({ path: path.join('src', decodeURIComponent(new URL(r.request().url()).pathname)) }));
await p.goto('http://sep.local/index.html'); await p.waitForFunction('window.READY', null, { timeout: 60000 });
for (const a of ts) { const url = await p.evaluate(T => { renderFrame(T); return document.getElementById('cv').toDataURL('image/jpeg', .9); }, +a); fs.writeFileSync(path.join(out, a + '.jpg'), Buffer.from(url.split(',')[1], 'base64')); }
await b.close();
