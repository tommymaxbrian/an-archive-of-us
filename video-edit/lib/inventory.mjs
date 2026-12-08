// Опись роликов: по каждому — яркость, движение, насыщенность посекундно + лист кадров с автоуровнем.
// node lib/inventory.mjs <sourceDir> <outDir> [step=0.5] file1 file2 ...
import { ff, probe, pool } from './ff.mjs';
import { mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { join, basename } from 'node:path';

const [srcDir, outDir, stepArg, ...files] = process.argv.slice(2);
const step = Number(stepArg) || 0.5;
mkdirSync(outDir, { recursive: true });
const font = 'C\\:/Windows/Fonts/arial.ttf';
const report = [];

await pool(files, 3, async (f) => {
  const src = join(srcDir, f), name = basename(f, '.mp4').replace(/[ ()]/g, '_');
  const p = await probe(src);
  // статистика: 10 к/с, маленький кадр
  const statFile = join(outDir, name + '.stats.txt');
  await ff(['-y', '-i', src, '-vf', `fps=10,scale=160:-2,signalstats,metadata=print:file='${statFile.replace(/\\/g, '/').replace(':', '\\:')}'`, '-f', 'null', '-']);
  const txt = readFileSync(statFile, 'utf8');
  const rows = []; let cur = null;
  for (const line of txt.split('\n')) {
    const m = line.match(/pts_time:([\d.]+)/); if (m) { cur = { t: +m[1] }; rows.push(cur); continue; }
    const k = line.match(/lavfi\.signalstats\.(YAVG|YDIF|SATAVG|YHIGH)=([\d.]+)/); if (k && cur) cur[k[1]] = +k[2];
  }
  const sec = [];
  for (let s = 0; s < p.dur; s += 1) {
    const r = rows.filter(x => x.t >= s && x.t < s + 1); if (!r.length) continue;
    const avg = (k) => r.reduce((a, x) => a + (x[k] || 0), 0) / r.length;
    sec.push({ s, y: avg('YAVG'), d: avg('YDIF'), sat: avg('SATAVG'), hi: avg('YHIGH') });
  }
  report.push({ f, w: p.w, h: p.h, dur: p.dur, sec });
  // лист кадров
  const n = Math.min(60, Math.floor(p.dur / step));
  const st = p.dur / n > step ? p.dur / n : step;
  const vert = p.h > p.w, tw = vert ? 180 : 320, th = vert ? 320 : 180, cols = vert ? 10 : 6;
  const rowsN = Math.ceil(n / cols);
  await ff(['-y', '-i', src, '-vf',
    `fps=1/${st.toFixed(3)},normalize=blackpt=black:whitept=white:smoothing=0:strength=0.8,scale=${tw}:${th},drawtext=fontfile='${font}':text='%{pts\\:hms}':fontcolor=yellow:fontsize=20:x=4:y=4:box=1:boxcolor=black@0.6,tile=${cols}x${rowsN}`,
    '-frames:v', '1', '-q:v', '4', join(outDir, name + '.jpg')]);
  rmSync(statFile, { force: true });
});

report.sort((a, b) => a.f.localeCompare(b.f));
writeFileSync(join(outDir, 'stats.json'), JSON.stringify(report, null, 1));
let md = '';
for (const r of report) {
  md += `\n## ${r.f} ${r.w}x${r.h} ${r.dur.toFixed(1)}s\nс | ярк | движ | насыщ\n`;
  for (const s of r.sec) md += `${s.s} | ${s.y.toFixed(0)} | ${s.d.toFixed(1)} | ${s.sat.toFixed(0)}\n`;
}
writeFileSync(join(outDir, 'stats.md'), md);
console.log('ok', report.length);
