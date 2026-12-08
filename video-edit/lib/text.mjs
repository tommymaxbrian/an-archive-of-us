// Типографика: флаерная, грязная, разными гарнитурами. Только локальные шрифты Windows
// (рендер личного видео; в сам сайт эти шрифты не попадают).
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { fpath } from './ff.mjs';

const WF = 'C:/Windows/Fonts/';
export const FONTS = {
  impact: 'impact.ttf', // тяжёлый узкий гротеск
  black: 'ariblk.ttf', // брутальный жирный
  narrow: 'ARIALNB.TTF', // узкий жирный
  narrow2: 'LiberationSansNarrow-Bold.ttf',
  cond: 'DejaVuSansCondensed-Bold.ttf',
  heavy: 'SourceSansPro-Black.ttf',
  mono: 'consolab.ttf', // моноширинный
  lucon: 'lucon.ttf', // моно «терминал»
  courier: 'courbd.ttf',
  serifi: 'timesbi.ttf', // жирный курсив с засечками (как в референсе)
  georgia: 'georgiaz.ttf',
  script: 'MTCORSVA.TTF', // каллиграфия
  ink: 'Inkfree.ttf', // рукопись
  gothic: 'GOTHICB.TTF', // геометрия «баухаус»
  franklin: 'framd.ttf',
  bahn: 'bahnschrift.ttf',
  sym: 'seguisym.ttf', // ▶ ■ ● ◀◀
};
const fontPath = (k) => fpath(WF + (FONTS[k] || FONTS.impact));

function textFile(workDir, text) {
  const dir = join(workDir, 'txt');
  mkdirSync(dir, { recursive: true });
  const p = join(dir, createHash('md5').update(text).digest('hex').slice(0, 12) + '.txt');
  writeFileSync(p, text, 'utf8');
  return fpath(p);
}

const pos = (v, axis) => {
  const free = axis === 'x' ? '(w-text_w)' : '(h-text_h)';
  if (v === undefined || v === 'c') return `${free}/2`;
  if (typeof v === 'number' && v >= 0 && v <= 1) return `${free}*${v}`;
  return String(v);
};

/**
 * Строит drawtext-фильтры для одного текстового элемента.
 * Возвращает { direct: [фильтры прямо на видео] } или { layer: {...} } для повёрнутого/пиксельного текста.
 */
// Готовые стили. cap — субтитр-мем (Impact, белый с чёрной обводкой); word — слово на весь кадр.
const STYLES = {
  cap: { font: 'impact', size: 82, color: 'white', outline: 8, outlineColor: 'black', x: 'c', y: 0.8, spacing: 10 },
  word: { font: 'impact', size: 300, color: 'white', x: 'c', y: 'c' },
  tag: { font: 'lucon', size: 44, color: 'white', box: 'black@0.75', boxPad: 10, x: 60, y: 120 },
};

/** Перенос по словам: не длиннее maxChars в строке. */
function wrap(text, maxChars) {
  const lines = [];
  for (const para of String(text).split('\n')) {
    let line = '';
    for (const w of para.split(' ')) {
      if (line && (line + ' ' + w).length > maxChars) { lines.push(line); line = w; }
      else line = line ? line + ' ' + w : w;
    }
    lines.push(line);
  }
  return lines.join('\n');
}

function drawtexts(raw, ctx, scale = 1) {
  const it = { ...(STYLES[raw.style] || {}), ...raw };
  // ширина буквы Impact ≈ 0.5 кегля: сколько символов влезает в 88% ширины кадра
  if (it.style === 'cap' || it.wrap) it.t = wrap(it.t, Math.floor((ctx.W * 0.88) / ((it.size ?? 80) * 0.5)));
  const N = ctx.N;
  const from = it.from ?? 0;
  const to = it.to ?? N;
  let en = `between(n\\,${from}\\,${to - 1})`;
  if (it.anim === 'flicker') en += `*lt(mod(n+${ctx.seed % 3}\\,3)\\,2)`;
  if (it.anim === 'blink') en += `*lt(mod(n\\,8)\\,4)`;
  if (it.anim === 'strobe') en += `*lt(mod(n\\,2)\\,1)`;
  const size = Math.round((it.size ?? 80) * scale);
  const color = it.hollow ? 'black@0' : it.color ?? 'white';
  const base = [
    `fontfile='${fontPath(it.font)}'`,
    `fontsize=${size}`,
    `fontcolor=${color}`,
    it.outline || it.hollow ? `borderw=${Math.max(1, Math.round((it.outline ?? 3) * scale))}:bordercolor=${it.outlineColor ?? it.color ?? 'white'}` : null,
    it.box ? `box=1:boxcolor=${it.box}:boxborderw=${Math.round((it.boxPad ?? 8) * scale)}` : null,
    it.shadow ? `shadowx=${Math.round(4 * scale)}:shadowy=${Math.round(4 * scale)}:shadowcolor=${it.shadow}` : null,
    it.spacing ? `line_spacing=${Math.round(it.spacing * scale)}` : null,
    it.x === 'c' || it.x === undefined || it.x === 0.5 ? 'text_align=C' : null, // строки по центру друг под другом
  ].filter(Boolean);
  const jit = it.anim === 'jitter' ? `+rand(-${Math.round(6 * scale)}\\,${Math.round(6 * scale)})` : '';
  const x = typeof it.x === 'number' && (it.x > 1 || it.x < 0) ? String(Math.round(it.x * scale)) : pos(it.x, 'x');
  const y = typeof it.y === 'number' && (it.y > 1 || it.y < 0) ? String(Math.round(it.y * scale)) : pos(it.y, 'y');

  if (it.anim === 'words') {
    // субтитр по словам: слово за словом, как в современных монтажах
    // разбиваем по пробелам и переносам, сохраняя переносы строк уже свёрстанного текста
    const tokens = String(it.t).split(/(?<=[ \n])/);
    const rate = it.rate ?? 8;
    const out = [];
    for (let i = 1; i <= tokens.length; i++) {
      const a = from + (i - 1) * rate;
      const b = i === tokens.length ? to - 1 : from + i * rate - 1;
      if (a > to - 1) break;
      out.push(`drawtext=${[...base, `textfile='${textFile(ctx.workDir, tokens.slice(0, i).join('').trimEnd())}'`, `x=${x}`, `y=${y}`, `enable='between(n\\,${a}\\,${b})'`].join(':')}`);
    }
    return out;
  }
  if (it.anim === 'type') {
    // печатная машинка: по символу за `rate` кадров, мигающий курсор
    const rate = it.rate ?? 2;
    const out = [];
    const txt = String(it.t);
    for (let i = 1; i <= txt.length; i++) {
      const a = from + (i - 1) * rate;
      const b = i === txt.length ? to - 1 : from + i * rate - 1;
      if (a > to - 1) break;
      const cursor = i < txt.length ? '_' : '';
      out.push(`drawtext=${[...base, `textfile='${textFile(ctx.workDir, txt.slice(0, i) + cursor)}'`, `x=${x}${jit}`, `y=${y}`, `enable='between(n\\,${a}\\,${b})'`].join(':')}`);
    }
    return out;
  }
  return [`drawtext=${[...base, `textfile='${textFile(ctx.workDir, String(it.t))}'`, `x=${x}${jit}`, `y=${y}`, `enable='${en}'`].join(':')}`];
}

/** Шаги графа для всех текстов куска (формат как в fx.mjs). */
export function textSteps(list, ctx) {
  const steps = [];
  for (const raw of list || []) {
    const it = { ...(STYLES[raw.style] || {}), ...raw };
    if (!it.rot && !it.pixel) {
      steps.push(...drawtexts(it, ctx));
      continue;
    }
    // Слой: прозрачный холст → текст → (пикселизация) → поворот → наложение
    steps.push((inL, uid) => {
      const px = it.pixel || 1;
      const w = Math.round(ctx.W / px), h = Math.round(ctx.H / px);
      const dts = drawtexts(it, { ...ctx }, 1 / px).join(',');
      let g = `color=c=black@0:s=${w}x${h}:r=${ctx.fps}:d=${(ctx.N / ctx.fps).toFixed(3)},format=rgba,${dts}`;
      if (px > 1) g += `,scale=${ctx.W}:${ctx.H}:flags=neighbor`;
      if (it.rot) g += `,rotate=${((it.rot * Math.PI) / 180).toFixed(4)}:c=none:ow=iw:oh=ih`;
      g += `[${uid}L];[${inL}][${uid}L]overlay=0:0:shortest=0:eof_action=pass[${uid}o];`;
      return { graph: g, out: `${uid}o` };
    });
  }
  return steps;
}
