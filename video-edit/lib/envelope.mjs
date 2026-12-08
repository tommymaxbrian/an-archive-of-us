// Огибающая громкости (дБ) с шагом 50 мс: node lib/envelope.mjs <файл> <начало> <конец>
import { FFMPEG } from './ff.mjs';
import { spawn } from 'node:child_process';

const [file, a, b] = process.argv.slice(2);
const SR = 16000, win = SR / 20;
const af = process.argv[5] || 'anull';
const p = spawn(FFMPEG, ['-v', 'error', '-ss', a, '-to', b, '-i', file, '-af', af, '-ac', '1', '-ar', String(SR), '-f', 's16le', '-']);
const chunks = []; p.stdout.on('data', (c) => chunks.push(c));
p.on('close', () => {
  const buf = Buffer.concat(chunks); const n = buf.length / 2;
  let line = '';
  for (let i = 0, k = 0; i + win <= n; i += win, k++) {
    let s = 0; for (let j = i; j < i + win; j++) { const v = buf.readInt16LE(j * 2) / 32768; s += v * v; }
    const db = 10 * Math.log10(s / win + 1e-12);
    const t = (Number(a) + k * 0.05).toFixed(2);
    line += `${t} ${db.toFixed(0).padStart(4)} ${'#'.repeat(Math.max(0, Math.round((db + 60) / 2)))}\n`;
  }
  console.log(line);
});
