// Типографика v3: цветная, мигающая, огромная, с разъездом RGB, обрезанная краем кадра.
// Принцип из референса (The Armed): слово держится, а на каждой склейке меняет шрифт и цвет.
// Вспышки текста — не чаще 2–3 раз в секунду (без опасного стробоскопа).
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { fpath } from './ff.mjs';
import { FONTS } from './text.mjs';

const WF = 'C:/Windows/Fonts/';
const fontPath = (k) => fpath(WF + (FONTS[k] || k || FONTS.impact));
// палитра версии 03
export const PAL = { red: '0xFF2A2A', acid: '0xC6FF00', blue: '0x2B5BFF', magenta: '0xFF2BD6', yellow: '0xFFE600', white: '0xFFFFFF', cyan: '0x3EF0FF', black: '0x000000' };
const col = (c) => (PAL[c] ?? (String(c).startsWith('#') ? '0x' + c.slice(1) : c));

function textFile(workDir, text) {
  const dir = join(workDir, 'txt');
  mkdirSync(dir, { recursive: true });
  const p = join(dir, createHash('md5').update(text).digest('hex').slice(0, 12) + '.txt');
  writeFileSync(p, text, 'utf8');
  return fpath(p);
}

const P = (v, free) => {
  if (v === undefined || v === 'c') return `(${free})/2`;
  if (typeof v === 'number' && v >= 0 && v <= 1) return `(${free})*${v}`;
  return String(v); // пиксели или выражение
};

function one(it, ctx) {
  const fps = ctx.fps;
  const from = it.fromB !== undefined ? Math.round(it.fromB * ctx.beat * fps) : it.from ?? 0;
  const to = it.toB !== undefined ? Math.round(it.toB * ctx.beat * fps) : it.to ?? ctx.N;
  const F = (from / fps).toFixed(3);
  const S = it.size ?? 300;
  let size = String(S);
  if (it.anim === 'pop') size = `'${S}*(1+0.35*max(0\\,1-(t-${F})*7))'`;
  if (it.anim === 'shrink') size = `'${S}*(1.6-0.6*min(1\\,(t-${F})*2))'`;
  let x = P(it.x, 'w-text_w'), y = P(it.y, 'h-text_h');
  if (it.slide) {
    // slide: [x0, x1] в долях ширины (может быть <0 и >1) за весь показ
    const [a, b] = it.slide, d = ((to - from) / fps).toFixed(3);
    x = `w*(${a}+(${b - a})*min(1\\,(t-${F})/${d}))`;
  }
  if (it.slideY) {
    const [a, b] = it.slideY, d = ((to - from) / fps).toFixed(3);
    y = `h*(${a}+(${b - a})*min(1\\,(t-${F})/${d}))`;
  }
  let en = `between(n\\,${from}\\,${to - 1})`;
  if (it.anim === 'flick') en += `*if(lt(n-${from}\\,8)\\,lt(mod(n-${from}\\,4)\\,2)\\,1)`; // мерцание только в начале
  if (it.anim === 'beat') en += `*lt(mod(t+${ctx.t0.toFixed(4)}\\,${ctx.beat.toFixed(5)})\\,${(ctx.beat * 0.6).toFixed(4)})`; // горит 60% доли
  const txt = it.stack ? Array(it.stack).fill(it.t).join('\n') : String(it.t);
  const tf = textFile(ctx.workDir, txt);
  const common = (c, dx = 0, dy = 0, alpha = 1) => [
    `fontfile='${fontPath(it.font)}'`,
    `textfile='${tf}'`,
    `fontsize=${size}`,
    it.hollow ? 'fontcolor=black@0' : `fontcolor=${col(c)}@${alpha}`,
    it.outline || it.hollow ? `borderw=${it.outline ?? 6}:bordercolor=${col(it.outlineColor ?? c)}` : null,
    it.box ? `box=1:boxcolor=${col(it.box)}:boxborderw=${it.boxPad ?? 14}` : null,
    `line_spacing=${it.spacing ?? -Math.round(S * 0.12)}`,
    it.x === undefined || it.x === 'c' ? 'text_align=C' : null,
    `x=${dx ? `${x}+${dx}` : x}`,
    `y=${dy ? `${y}+${dy}` : y}`,
  ].filter(Boolean);
  const out = [];
  const colors = it.colors ?? [it.color ?? 'white'];
  const cyc = Math.max(3, it.cycle ?? 4);
  if (it.rgb) {
    // хроматический разъезд текста: голубая и розовая тени со сдвигом
    const o = it.rgb;
    out.push(`drawtext=${[...common('cyan', -o, 0, 0.9), `enable='${en}'`].join(':')}`);
    out.push(`drawtext=${[...common('magenta', o, Math.round(o / 3), 0.9), `enable='${en}'`].join(':')}`);
  }
  colors.forEach((c, i) => {
    const e = colors.length > 1 ? `${en}*eq(mod(floor((n-${from})/${cyc})\\,${colors.length})\\,${i})` : en;
    out.push(`drawtext=${[...common(c, 0, 0, it.alpha ?? 1), `enable='${e}'`].join(':')}`);
  });
  return out;
}

export function type3Steps(list, ctx) {
  const steps = [];
  for (const it of list || []) {
    if (!it.rot) { steps.push(...one(it, ctx)); continue; }
    steps.push((inL, uid) => {
      const dts = one(it, ctx).join(',');
      const g = `color=c=black@0:s=${ctx.W}x${ctx.H}:r=${ctx.fps}:d=${(ctx.N / ctx.fps + 0.1).toFixed(3)},format=rgba,${dts},rotate=${((it.rot * Math.PI) / 180).toFixed(4)}:c=none:ow=iw:oh=ih[${uid}L];[${inL}][${uid}L]overlay=0:0:shortest=0:eof_action=pass[${uid}o];`;
      return { graph: g, out: `${uid}o` };
    });
  }
  return steps;
}
