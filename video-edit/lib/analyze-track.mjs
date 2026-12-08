// Анализ трека: фаза бита при известном BPM + энергия по тактам (4 полосы) для поиска частей (интро/куплет/припев/брейк).
import { spawn } from 'node:child_process';
import { FFMPEG } from './ff.mjs';
const [,, file, bpmArg] = process.argv;
const BPM = +bpmArg, SR = 11025;
const pcm = await new Promise((res, rej) => {
  const p = spawn(FFMPEG, ['-v', 'error', '-i', file, '-ac', '1', '-ar', String(SR), '-f', 's16le', '-']);
  const ch = []; p.stdout.on('data', (d) => ch.push(d)); p.on('close', () => res(Buffer.concat(ch))); p.on('error', rej);
});
const x = new Int16Array(pcm.buffer, pcm.byteOffset, pcm.length / 2);
const hop = 110; // ~10 мс
const n = Math.floor(x.length / hop);
// огибающая: энергия низа (бочка) через простой фильтр и общая
const low = new Float32Array(n), all = new Float32Array(n);
let lp = 0;
for (let i = 0; i < n; i++) {
  let el = 0, ea = 0;
  for (let k = 0; k < hop; k++) { const v = x[i * hop + k] / 32768; lp += 0.03 * (v - lp); el += lp * lp; ea += v * v; }
  low[i] = Math.sqrt(el / hop); all[i] = Math.sqrt(ea / hop);
}
const flux = new Float32Array(n);
for (let i = 1; i < n; i++) flux[i] = Math.max(0, low[i] - low[i - 1]);
const fr = SR / hop, beat = 60 / BPM;
// лучшая фаза
let best = 0, bestS = -1;
for (let ph = 0; ph < beat; ph += 0.002) {
  let s = 0;
  for (let t = ph; t < n / fr; t += beat) s += flux[Math.round(t * fr)] || 0;
  if (s > bestS) { bestS = s; best = ph; }
}
console.log('BPM', BPM, 'phase(s)', best.toFixed(3));
// энергия по тактам (4 доли)
const bar = beat * 4;
const rows = [];
for (let b = 0; best + (b + 1) * bar <= n / fr; b++) {
  const a = Math.round((best + b * bar) * fr), e = Math.round((best + (b + 1) * bar) * fr);
  let sl = 0, sa = 0, kick = 0;
  for (let i = a; i < e; i++) { sl += low[i]; sa += all[i]; }
  for (let q = 0; q < 4; q++) kick += flux[Math.round((best + b * bar + q * beat) * fr)] || 0;
  rows.push([b, (best + b * bar).toFixed(2), (sa / (e - a) * 100).toFixed(1), (sl / (e - a) * 100).toFixed(1), (kick * 100).toFixed(1)]);
}
console.log('bar | start s | rms | low | kick');
for (const r of rows) console.log(r.join(' | '), '#'.repeat(Math.round(+r[2] / 2)));
