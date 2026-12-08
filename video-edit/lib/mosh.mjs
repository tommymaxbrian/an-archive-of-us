// Настоящий датамош (как во второй половине референса): два куска кодируются в MPEG-4 Part 2,
// ключевой I-кадр на стыке вырезается, и векторы движения второго куска «тащат» пиксели первого.
// bloom — сколько раз повторить первый P-кадр после стыка (картинка «расплывается» сильнее).
import { readFileSync, writeFileSync, rmSync } from 'node:fs';
import { ff } from './ff.mjs';

/** Делит элементарный поток MPEG-4 на заголовок и VOP-кадры (старт-код 00 00 01 B6). */
function splitVops(buf) {
  const starts = [];
  for (let i = 0; i + 3 < buf.length; i++) {
    if (buf[i] === 0 && buf[i + 1] === 0 && buf[i + 2] === 1 && buf[i + 3] === 0xb6) starts.push(i);
  }
  const header = buf.subarray(0, starts[0]);
  const vops = starts.map((s, k) => {
    const data = buf.subarray(s, k + 1 < starts.length ? starts[k + 1] : buf.length);
    return { data, type: data[4] >> 6 }; // 0 = I, 1 = P, 2 = B
  });
  return { header, vops };
}

export async function mosh(fa, fb, out, { fps, split, bloom, N, enc, q = 3 }) {
  const raw = out.replace('.mp4', '.m4v');
  // склеиваем A+B и кодируем без B-кадров, с принудительным ключевым кадром ровно на стыке
  await ff([
    '-i', fa, '-i', fb,
    '-filter_complex', '[0:v][1:v]concat=n=2:v=1[v]', '-map', '[v]',
    '-c:v', 'mpeg4', '-q:v', String(q), '-bf', '0', '-g', '9999', '-sc_threshold', '1000000000',
    '-force_key_frames', (split / fps).toFixed(4), '-f', 'm4v', raw,
  ]);
  const { header, vops } = splitVops(readFileSync(raw));
  const outV = [];
  for (let i = 0; i < vops.length; i++) {
    if (i > 0 && vops[i].type === 0) {
      // вырезанный I-кадр заменяем следующим P-кадром (+ bloom его повторов)
      const next = vops[i + 1];
      if (next) for (let b = 0; b <= bloom; b++) outV.push(next.data);
      i++; // этот P уже добавлен
      continue;
    }
    outV.push(vops[i].data);
  }
  const moshed = out.replace('.mp4', '_mosh.m4v');
  writeFileSync(moshed, Buffer.concat([header, ...outV]));
  // декодируем обратно; ошибки предсказания — это и есть эффект
  await ff(['-err_detect', 'ignore_err', '-r', String(fps), '-i', moshed, '-vf', `fps=${fps},tpad=stop_mode=clone:stop_duration=5,format=yuv420p`, '-frames:v', String(N), ...enc, out]);
  rmSync(raw);
  rmSync(moshed);
}
