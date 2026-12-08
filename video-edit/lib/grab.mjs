// Лист кадров для просмотра: node lib/grab.mjs <видео> <выход.jpg> <cols> t1 t2 ... (секунды; "f123" — номер кадра)
import { ff, probe } from './ff.mjs';
import { mkdirSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';

const [video, out, colsArg, ...times] = process.argv.slice(2);
const cols = Number(colsArg) || 4;
const tmp = join(dirname(out), '_grab_' + process.pid);
mkdirSync(tmp, { recursive: true });
const font = 'C\\:/Windows/Fonts/arial.ttf';
const fps = 30;
const r = await probe(video);
const tw = r.w >= r.h ? 480 : 270, th = r.w >= r.h ? Math.round(480 * r.h / r.w) : 480;
let i = 0;
for (const t of times) {
  const sec = t.startsWith('f') ? null : Number(t);
  const label = t.replace(':', '-');
  const vf = `scale=${tw}:${th},drawtext=fontfile='${font}':text='${label}':fontcolor=yellow:fontsize=22:x=6:y=6:box=1:boxcolor=black@0.6`;
  const args = sec === null
    ? ['-i', video, '-vf', `select=eq(n\\,${t.slice(1)}),` + vf, '-frames:v', '1']
    : ['-ss', String(sec), '-i', video, '-vf', vf, '-frames:v', '1'];
  await ff(['-y', ...args, join(tmp, `g${String(i++).padStart(3, '0')}.png`)]);
}
const rows = Math.ceil(i / cols);
await ff(['-y', '-i', join(tmp, 'g%03d.png'), '-vf', `tile=${cols}x${rows}:color=black`, '-frames:v', '1', '-q:v', '3', out]);
rmSync(tmp, { recursive: true, force: true });
console.log(out, fps && '');
