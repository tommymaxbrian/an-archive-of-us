// Поиск ffmpeg/ffprobe и запуск команд. FFmpeg ставится через winget (Gyan.FFmpeg.Essentials),
// но PATH в уже открытых оболочках может его не видеть — поэтому ищем и в папке winget.
import { spawn, execFileSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import os from 'node:os';

function findBin(name) {
  if (process.env.FFMPEG_DIR) return join(process.env.FFMPEG_DIR, name + '.exe');
  // сначала папка winget: вывод `where` приходит в OEM-кодировке и портит кириллицу в пути
  const pk = join(os.homedir(), 'AppData/Local/Microsoft/WinGet/Packages');
  if (existsSync(pk)) {
    for (const d of readdirSync(pk).filter((d) => d.startsWith('Gyan.FFmpeg'))) {
      for (const sub of readdirSync(join(pk, d))) {
        const p = join(pk, d, sub, 'bin', name + '.exe');
        if (existsSync(p)) return p;
      }
    }
  }
  return name; // надеемся на PATH
}

export const FFMPEG = findBin('ffmpeg');
export const FFPROBE = findBin('ffprobe');

/** Запуск ffmpeg с массивом аргументов (без оболочки — пробелы в путях безопасны). */
export function ff(args, { quiet = true } = {}) {
  return new Promise((res, rej) => {
    const p = spawn(FFMPEG, ['-hide_banner', '-y', '-loglevel', quiet ? 'error' : 'info', ...args], { stdio: ['ignore', 'ignore', 'pipe'] });
    let err = '';
    p.stderr.on('data', (d) => (err += d));
    p.on('close', (code) => {
      const msg = err.split(/\r?\n/).filter((l) => l && !l.startsWith('Fontconfig')).join('\n');
      code === 0 ? res(msg) : rej(new Error(`ffmpeg exit ${code}\n${msg}\nARGS: ${args.join(' ')}`));
    });
  });
}

export function probe(file) {
  const out = execFileSync(FFPROBE, ['-v', 'error', '-show_entries', 'format=duration:stream=codec_type,width,height,r_frame_rate', '-of', 'json', file], { encoding: 'utf8' });
  const j = JSON.parse(out);
  const v = j.streams.find((s) => s.codec_type === 'video');
  return { dur: +j.format.duration, w: v?.width, h: v?.height, hasAudio: j.streams.some((s) => s.codec_type === 'audio') };
}

/** Путь для параметров фильтров ffmpeg: прямые слэши и экранированное двоеточие диска. */
export const fpath = (p) => p.replace(/\\/g, '/').replace(/^([A-Za-z]):/, '$1\\:');

/** Параллельное выполнение задач с ограничением. */
export async function pool(items, n, fn) {
  const out = new Array(items.length);
  let i = 0;
  await Promise.all(Array.from({ length: n }, async () => {
    while (i < items.length) { const k = i++; out[k] = await fn(items[k], k); }
  }));
  return out;
}
