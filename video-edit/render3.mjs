// Монтажный движок клипа v3 — горизонтальный кадр, композиции для вертикальных роликов, переходы, типографика v3.
// Запуск:  node video-edit/render3.mjs video-edit/edl/cut-03.json [--fast] [--only 5-12] [--sheet]
// Предыдущий движок (render.mjs) не тронут: версия 02 собирается как раньше.
// Исходники только читаются. Промежуточное — video-edit/work/<имя>/, готовое — video-edit/out/<имя>/.
import { readFileSync, writeFileSync, mkdirSync, existsSync, statSync } from 'node:fs';
import { join, resolve, dirname, isAbsolute, basename } from 'node:path';
import { ff, probe, pool, FFMPEG } from './lib/ff.mjs';
import { LOOKS, LEVEL } from './lib/looks.mjs';
import { fxSteps } from './lib/fx.mjs';
import { fx3Steps, FX3 } from './lib/fx3.mjs';
import { textSteps } from './lib/text.mjs';
import { type3Steps } from './lib/type3.mjs';
import { TX } from './lib/tx.mjs';
import { mosh } from './lib/mosh.mjs';
import { spawnSync } from 'node:child_process';

const ROOT = dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const args = process.argv.slice(2);
const edlPath = resolve(args.find((a) => a.endsWith('.json')));
const FAST = args.includes('--fast');
const onlyArg = args.includes('--only') ? args[args.indexOf('--only') + 1] : null;
const EDL = JSON.parse(readFileSync(edlPath, 'utf8'));

const W = EDL.size?.[0] ?? 1920, H = EDL.size?.[1] ?? 1080, FPS = EDL.fps ?? 30, BPM = EDL.bpm ?? 143;
const BEAT = 60 / BPM;
const BEATF = FPS * BEAT;
const SRC = resolve(dirname(edlPath), EDL.sourceDir);
const WORK = join(ROOT, 'work', EDL.name);
const OUT = join(ROOT, 'out', EDL.name);
mkdirSync(join(WORK, 'seg'), { recursive: true });
mkdirSync(join(WORK, 'sub'), { recursive: true });
mkdirSync(OUT, { recursive: true });

// дополнительные луки v3 (добавляются к общим)
Object.assign(LOOKS, {
  // ночной клуб: глубокий чёрный, сочные неоны, лица читаются
  club: 'eq=contrast=1.22:saturation=1.35,curves=all=0/0 0.08/0.03 0.35/0.36 0.8/0.86 1/1',
  // чистый, почти без обработки (контраст для «сырых» моментов)
  clean: 'eq=contrast=1.12:saturation=1.1,curves=all=0/0 0.06/0.03 1/1',
  // выжженная вспышка фотоаппарата
  flashcam: 'eq=contrast=1.6:brightness=0.08:saturation=0.75,curves=all=0/0 0.1/0.02 0.45/0.7 1/1',
  // кислотный дуотон для плашек-фонов
  duored: 'hue=s=0,eq=contrast=1.5,curves=all=0/0 0.2/0.05 1/1,colorize=hue=0:saturation=0.95:lightness=0:mix=0.8',
  duocyan: 'hue=s=0,eq=contrast=1.5,curves=all=0/0 0.2/0.05 1/1,colorize=hue=185:saturation=0.9:lightness=0:mix=0.75',
  // холодное ч/б с лёгкой синевой (референс-пин 1)
  mono: 'hue=s=0,eq=contrast=1.35:brightness=0.02,curves=all=0/0.04 0.5/0.5 1/0.96,colorbalance=bs=0.05:bm=0.03',
});

const beatsOf = (len) => (typeof len === 'string' && len.endsWith('f') ? parseInt(len) / BEATF : +len);

// ---------- разворачиваем EDL ----------
const flat = [];
for (const raw of EDL.segments) {
  if (raw.section) continue;
  const s = { ...raw };
  if (s.ramp) {
    const [s1, s2, frac] = s.ramp;
    const L = beatsOf(s.len), l1 = L * frac;
    flat.push({ ...s, ramp: undefined, len: l1, speed: s1, rampPart: 1 });
    flat.push({ ...s, music: undefined, tx: undefined, ramp: undefined, len: L - l1, speed: s2, in: (s.in ?? 0) + l1 * BEAT * s1, text: undefined, type3: undefined, rampPart: 2 });
  } else flat.push(s);
}
const segs = [];
let pos = 0;
for (const s of flat) {
  const L = beatsOf(s.len);
  const f0 = Math.round(pos * BEATF), f1 = Math.round((pos + L) * BEATF);
  segs.push({ ...s, beats: L, startBeat: pos, start: f0, N: f1 - f0, idx: segs.length, seed: (EDL.seed ?? 3) * 1000 + segs.length });
  pos += L;
}
const TOTALB = pos;
const TOTAL = Math.round(pos * BEATF);
console.log(`EDL ${EDL.name}: ${segs.length} кусков, ${TOTAL} кадров = ${(TOTAL / FPS).toFixed(2)} с (${TOTALB.toFixed(1)} долей при ${BPM} BPM)`);

// ---------- граф ----------
function compile(steps, inLabel, uidBase) {
  let graph = '', cur = inLabel, lin = [], k = 0;
  const flush = () => {
    if (!lin.length) return;
    const L = `${uidBase}l${k++}`;
    graph += `[${cur}]${lin.join(',')}[${L}];`;
    cur = L;
    lin = [];
  };
  for (const st of steps) {
    if (!st) continue;
    if (typeof st === 'string') lin.push(st);
    else {
      flush();
      const r = st(cur, `${uidBase}f${k++}`);
      graph += r.graph;
      cur = r.out;
    }
  }
  flush();
  return { graph, out: cur };
}

const srcPath = (s) => (isAbsolute(s.src) ? s.src : join(SRC, s.src));
const probes = {};
const PR = (p) => (probes[p] ??= probe(p));
const even = (v) => Math.max(2, Math.round(v / 2) * 2);

// ---------- автоэкспозиция тёмных кадров ----------
const expCacheFile = join(WORK, 'autoexp.json');
const expCache = existsSync(expCacheFile) ? JSON.parse(readFileSync(expCacheFile, 'utf8')) : {};
function measureY(sp, t, d) {
  const key = `${basename(sp)}@${(+t).toFixed(2)}+${d.toFixed(2)}`;
  if (expCache[key] !== undefined) return expCache[key];
  const r = spawnSync(FFMPEG, ['-v', 'info', '-ss', String(t), '-t', d.toFixed(2), '-i', sp, '-vf', `fps=6,scale=160:-2,${LEVEL},signalstats,metadata=print`, '-an', '-f', 'null', '-'], { encoding: 'utf8' });
  const ys = [...(r.stderr || '').matchAll(/YAVG=([\d.]+)/g)].map((m) => +m[1]);
  const y = ys.length ? ys.reduce((a, b) => a + b, 0) / ys.length : 80;
  expCache[key] = y;
  writeFileSync(expCacheFile, JSON.stringify(expCache, null, 1));
  return y;
}
// гамма, чтобы средняя яркость (после автоуровня) поднялась к ~70 из 255; не выше 2.1
function autoGamma(s, sp, dur) {
  if (s.exp !== undefined) return s.exp;
  if (s.autoexp === false) return 1;
  const y = measureY(sp, s.in ?? 0, Math.max(0.3, dur));
  s._y = y;
  const target = s.target ?? 85;
  if (y >= target) return 1;
  return Math.min(2.5, Math.pow(target / Math.max(y, 6), 0.6));
}

/**
 * Кадрирование под w×h (горизонтальный холст).
 *  cover  — заполнить кадр (горизонтальные ролики; zoom, x, y, punch, pulse, shake)
 *  fill   — вертикальный ролик обрезан до горизонтали: крупный план (y — какая часть кадра, zoom)
 *  canvas — вертикальный ролик целиком (или чуть крупнее), сбоку/по центру; поля — «растянутые» края
 *           самого ролика (цвет продолжается), текстура, плюс неоновая подложка (plate) из клубного ролика;
 *           края мягко растворены неровной маской
 *  none   — просто масштаб
 */
function framing(s, sw, sh, w, h, plateLabel) {
  let mode = s.frame ?? (sw >= sh ? 'cover' : 'canvas');
  if (mode === 'none') return [`scale=${w}:${h}`];
  const t0 = (s.start / FPS).toFixed(4), beat = BEAT.toFixed(5);
  if (mode === 'canvas') {
    return [
      (inL, uid) => {
        const ps = s.panel ?? 1; // масштаб панели относительно высоты
        const ph = even(h * ps), pw = even((sw * ph) / sh);
        const px = Math.round((w - pw) * (s.x ?? 0.5));
        const yoff = `(ih-${h})*${s.y ?? 0.5}`;
        const lw = Math.max(2, px), rw = Math.max(2, w - px - pw);
        const fe = s.feather ?? 80;
        const pulse = s.pulse ? `*(1+${s.pulse}*exp(-14*mod(t+${t0}\\,${beat})))` : '';
        let g = `[${inL}]scale=${pw}:${ph},crop=${pw}:${h}:0:'${yoff}',split=3[${uid}f][${uid}l][${uid}r];`;
        g += `[${uid}l]crop=8:${h}:3:0,scale=${lw}:${h}:flags=bilinear,gblur=sigma=2:sigmaV=0.1[${uid}L];`;
        g += `[${uid}r]crop=8:${h}:${pw - 11}:0,scale=${rw}:${h}:flags=bilinear,gblur=sigma=2:sigmaV=0.1[${uid}R];`;
        g += `color=c=black:s=${w}x${h}:r=${FPS}[${uid}k];[${uid}k][${uid}L]overlay=0:0:shortest=1[${uid}k2];[${uid}k2][${uid}R]overlay=${px + pw}:0[${uid}s];`;
        // текстура полей: тёмнее, насыщеннее, зерно, бегущие полосы
        g += `[${uid}s]eq=brightness=${s.edgeBright ?? -0.24}:saturation=1.45:contrast=1.2,noise=alls=14:allf=t[${uid}s2];`;
        let bg = `${uid}s2`;
        if (plateLabel) {
          g += `[${bg}][${plateLabel}]blend=all_mode=screen:all_opacity=${s.plateOp ?? 0.7}[${uid}bp];`;
          bg = `${uid}bp`;
        }
        // неровная мягкая маска краёв панели
        const mask = `255*clip(min(X\\,W-1-X)/${fe}+0.28*sin(Y/19+T*4)*sin(Y/61+${s.seed % 5})\\,0\\,1)`;
        g += `[${uid}f]format=yuva444p,geq=lum='p(X\\,Y)':cb='cb(X\\,Y)':cr='cr(X\\,Y)':a='${mask}'[${uid}F];`;
        if (pulse) g += `[${uid}F]scale=w='trunc(${pw}${pulse}/2)*2':h='trunc(${h}${pulse}/2)*2':eval=frame[${uid}F2];[${bg}][${uid}F2]overlay=x='${px}+(${pw}-w)/2':y='(${h}-h)/2':eval=frame[${uid}o];`;
        else g += `[${bg}][${uid}F]overlay=${px}:0[${uid}o];`;
        return { graph: g, out: `${uid}o` };
      },
    ];
  }
  // cover / fill
  const steps = [];
  const cs = Math.max(w / sw, h / sh);
  const z0 = s.punch ? s.punch[0] : s.zoom ?? 1;
  const z1 = s.punch ? s.punch[1] : z0;
  const amp = Math.max(s.shake ?? 0, s.bshake ?? 0);
  const margin = 1 + (2.4 * amp) / Math.min(w, h);
  let Z = s.punchAt !== undefined ? `if(lt(n\\,${s.punchAt})\\,${z0}\\,${z1})` : z0 === z1 ? `${z0}` : `(${z0}+(${z1 - z0})*min(n/${s.N}\\,1))`;
  Z = `(${Z})*${margin.toFixed(4)}`;
  if (s.pulse) Z = `(${Z}+${s.pulse}*exp(-14*mod(t+${t0}\\,${beat})))`;
  const animated = /[nt]/.test(Z.replace(/exp/g, ''));
  const cw = (sw * cs).toFixed(3), ch = (sh * cs).toFixed(3);
  if (animated) steps.push(`scale=w='trunc(${cw}*${Z}/2)*2':h='trunc(${ch}*${Z}/2)*2':eval=frame`);
  else steps.push(`scale=${Math.ceil((sw * cs * eval(Z)) / 2) * 2}:${Math.ceil((sh * cs * eval(Z)) / 2) * 2}`);
  if (s.sharpen || (mode === 'fill' && sw < sh)) steps.push('unsharp=5:5:0.6');
  const X = s.x ?? 0.5, Y = s.y ?? (mode === 'fill' ? 0.35 : 0.5);
  const env = s.bshake ? `*exp(-10*mod(t+${t0}\\,${beat}))` : '';
  const shx = amp ? `+${amp}*(sin(n*1.31+${s.seed % 7})+0.6*sin(n*3.7))${env}` : '';
  const shy = amp ? `+${amp}*(sin(n*1.13+${s.seed % 5})+0.5*sin(n*2.9))${env}` : '';
  steps.push(`crop=${w}:${h}:'clip((iw-ow)*${X}${shx}\\,0\\,iw-ow)':'clip((ih-oh)*${Y}${shy}\\,0\\,ih-oh)'`);
  return steps;
}

function splitFx(list) {
  const a = [], b = [];
  for (const f of list || []) (FX3.has(String(f).split(':')[0]) ? b : a).push(f);
  return [a, b];
}

/** Подкадр (подложка, вставка, панель): рендер в файл нужного размера, с кэшем. */
async function renderSub(spec, w, h, N, start, tag) {
  const out = join(WORK, 'sub', `${tag}.mp4`);
  const key = JSON.stringify({ spec, w, h, N, start, FAST, v: 3 });
  if (existsSync(out) && existsSync(out + '.key') && readFileSync(out + '.key', 'utf8') === key) return out;
  await renderClip({ frame: 'cover', ...spec, N, start, idx: tag, seed: 7 + N }, out, { w, h });
  writeFileSync(out + '.key', key);
  return out;
}

async function renderClip(s, out, { w = W, h = H } = {}) {
  const sp = srcPath(s);
  const info = PR(sp);
  const rot = s.rot ?? 0;
  const [sw, sh] = Math.abs(rot) === 90 ? [info.h, info.w] : [info.w, info.h];
  const speed = s.speed ?? 1;
  const dur = s.freeze ? 0.2 : (s.N / FPS) * speed;
  const srcLen = dur + 0.4;
  const inputs = [['-ss', String(s.in ?? 0), '-t', srcLen.toFixed(3), '-i', sp]];
  // подложка для canvas
  let plateLabel = null;
  const pre = [];
  const isCanvas = (s.frame ?? (sw >= sh ? 'cover' : 'canvas')) === 'canvas';
  if (isCanvas && s.plate) {
    const pf = await renderSub({ look: 'club', ...s.plate, fx: [...(s.plate.fx || [])] }, w, h, s.N, s.start, `pl${s.idx}`);
    inputs.push(['-i', pf]);
    pre.push(`[${inputs.length - 1}:v]gblur=sigma=${s.plate.blur ?? 12},eq=brightness=${s.plate.bright ?? -0.3}:saturation=1.35:contrast=1.2,setpts=PTS-STARTPTS[plate];`);
    plateLabel = 'plate';
  }
  const steps = [];
  if (rot === 90) steps.push('transpose=1');
  if (rot === -90) steps.push('transpose=2');
  if (rot === 180) steps.push('hflip,vflip');
  if (s.hflip) steps.push('hflip');
  if (s.reverse) steps.push('reverse');
  steps.push(`setpts=(PTS-STARTPTS)/${speed}`);
  if (s.stutter) steps.push(`fps=${s.stutter}`);
  steps.push(`fps=${FPS}`);
  if (s.freeze) steps.push('trim=end_frame=1', 'loop=loop=-1:size=1', `setpts=N/${FPS}/TB`);
  if (s.hold !== undefined) steps.push(`trim=end_frame=${s.hold}`, `setpts=N/${FPS}/TB`);
  steps.push('tpad=stop_mode=clone:stop_duration=30');
  if (s.level !== false) steps.push(LEVEL);
  const g = autoGamma(s, sp, dur);
  if (g > 1.01) steps.push(`eq=gamma=${g.toFixed(3)}`);
  if (g > 1.45 && !s.noDenoise) steps.push('hqdn3d=3:3:5:5');
  s._gamma = g;
  steps.push(...framing(s, sw, sh, w, h, plateLabel));
  if (s.look) {
    if (!LOOKS[s.look]) throw new Error('Неизвестный лук: ' + s.look);
    steps.push(LOOKS[s.look]);
  }
  // лук давит тени; у тёмных исходников поднимаем их обратно, чтобы кадр не стал чёрным прямоугольником
  if (s._y !== undefined && s._y < 40 && s.lift !== false) steps.push(s._y < 28 ? 'curves=all=0/0.03 0.12/0.2 0.4/0.55 1/1' : 'curves=all=0/0.02 0.15/0.2 0.5/0.6 1/1');
  const ctx = { W: w, H: h, fps: FPS, N: s.N, seed: s.seed, workDir: WORK, t0: s.start / FPS, beat: BEAT };
  const [fxA, fxB] = splitFx(s.fx);
  steps.push(...fxSteps(fxA, ctx), ...fx3Steps(fxB, ctx));
  // двойная экспозиция другим роликом
  if (s.dbl) {
    const df = await renderSub(s.dbl, w, h, s.N, s.start, `db${s.idx}`);
    inputs.push(['-i', df]);
    const di = inputs.length - 1;
    steps.push((inL, uid) => ({ graph: `[${di}:v]setpts=PTS-STARTPTS[${uid}d];[${inL}][${uid}d]blend=all_mode=${s.dbl.mode ?? 'screen'}:all_opacity=${s.dbl.op ?? 0.5}[${uid}o];`, out: `${uid}o` }));
  }
  // вставки: маленький крупный план / деталь
  for (const [k, ins] of (s.insets || []).entries()) {
    const iw = even(ins.w), ih = even(ins.h);
    const f = await renderSub(ins, iw, ih, s.N, s.start, `in${s.idx}_${k}`);
    inputs.push(['-i', f]);
    const ii = inputs.length - 1;
    const bx = ins.border ?? 4, bc = ins.borderColor ?? '0xC6FF00';
    const ix = typeof ins.x === 'number' && ins.x <= 1 ? Math.round((w - iw) * ins.x) : ins.x;
    const iy = typeof ins.y === 'number' && ins.y <= 1 ? Math.round((h - ih) * ins.y) : ins.y;
    const from = ins.fromB !== undefined ? Math.round(ins.fromB * BEATF) : 0;
    steps.push((inL, uid) => ({
      graph: `[${ii}:v]setpts=PTS-STARTPTS+${(from / FPS).toFixed(3)}/TB,drawbox=x=0:y=0:w=iw:h=ih:c=${bc}:t=${bx}[${uid}i];[${inL}][${uid}i]overlay=${ix}:${iy}:eof_action=pass:enable='gte(n\\,${from})'[${uid}o];`,
      out: `${uid}o`,
    }));
  }
  steps.push(...textSteps(s.text, ctx), ...type3Steps(s.type3, ctx));
  steps.push('format=yuv420p', 'setsar=1');
  const { graph, out: o } = compile(steps, '0:v', `s${String(s.idx).replace(/\W/g, '')}`);
  await ff([...inputs.flat(), '-filter_complex', (pre.join('') + graph).replace(/;$/, ''), '-map', `[${o}]`, '-frames:v', String(s.N), '-r', String(FPS), '-an', ...enc(), out]);
}

async function renderGen(s, out) {
  const d = (s.N / FPS + 0.5).toFixed(3);
  let src;
  if (s.type === 'black') src = `color=c=black:s=${W}x${H}:r=${FPS}:d=${d}`;
  else if (s.type === 'white') src = `color=c=${s.color ?? '0xF4F1E8'}:s=${W}x${H}:r=${FPS}:d=${d}`;
  else if (s.type === 'color') src = `color=c=${s.color}:s=${W}x${H}:r=${FPS}:d=${d}`;
  else if (s.type === 'noise') src = `color=c=gray:s=${W / 4}x${H / 4}:r=${FPS}:d=${d},noise=alls=100:allf=t,hue=s=0,scale=${W}:${H}:flags=neighbor,eq=contrast=1.6`;
  else throw new Error('Неизвестный тип куска: ' + s.type);
  const ctx = { W, H, fps: FPS, N: s.N, seed: s.seed, workDir: WORK, t0: s.start / FPS, beat: BEAT };
  const [fxA, fxB] = splitFx(s.fx);
  const steps = [s.look ? LOOKS[s.look] : null, ...fxSteps(fxA, ctx), ...fx3Steps(fxB, ctx), ...textSteps(s.text, ctx), ...type3Steps(s.type3, ctx), 'format=yuv420p', 'setsar=1'];
  const { graph, out: o } = compile(steps, '0:v', `g${s.idx}`);
  await ff(['-f', 'lavfi', '-i', src, '-filter_complex', graph.replace(/;$/, ''), '-map', `[${o}]`, '-frames:v', String(s.N), '-r', String(FPS), ...enc(), out]);
}

/** Несколько вертикальных панелей разных роликов рядом (split). */
async function renderSplit(s, out) {
  const n = s.panels.length;
  const gap = s.gap ?? 6;
  const pw = even((W - gap * (n - 1)) / n);
  const files = [];
  for (const [k, p] of s.panels.entries()) files.push(await renderSub({ frame: 'cover', ...p }, pw, H, s.N, s.start, `sp${s.idx}_${k}`));
  let g = `color=c=${s.gapColor ?? '0xC6FF00'}:s=${W}x${H}:r=${FPS}[bg0];`;
  let cur = 'bg0';
  files.forEach((_, k) => {
    const delay = (p) => (p.fromB ? Math.round(p.fromB * BEATF) : 0);
    const dl = delay(s.panels[k]);
    g += `[${k}:v]setpts=PTS-STARTPTS[p${k}];[${cur}][p${k}]overlay=${k * (pw + gap)}:0:enable='gte(n\\,${dl})'[c${k}];`;
    cur = `c${k}`;
  });
  const ctx = { W, H, fps: FPS, N: s.N, seed: s.seed, workDir: WORK, t0: s.start / FPS, beat: BEAT };
  const [fxA, fxB] = splitFx(s.fx);
  const steps = [s.look ? LOOKS[s.look] : null, ...fxSteps(fxA, ctx), ...fx3Steps(fxB, ctx), ...textSteps(s.text, ctx), ...type3Steps(s.type3, ctx), 'format=yuv420p', 'setsar=1'];
  const c = compile(steps, cur, 'S');
  await ff([...files.flatMap((f) => ['-i', f]), '-filter_complex', (g + c.graph).replace(/;$/, ''), '-map', `[${c.out}]`, '-frames:v', String(s.N), '-r', String(FPS), ...enc(), out]);
}

const enc = () => ['-c:v', 'libx264', '-preset', FAST ? 'ultrafast' : 'veryfast', '-crf', FAST ? '17' : '12', '-pix_fmt', 'yuv420p', '-g', String(FPS)];

// продолжение плана A после его конца (для перехода): тот же ролик дальше по времени
function tailSpec(A, n) {
  const adv = (x) => (x.freeze ? 0 : (A.N / FPS) * (x.speed ?? A.speed ?? 1));
  const sh = (x) => (x && x.src ? { ...x, in: (x.in ?? 0) + adv(x) } : x);
  if (A.type === 'mosh') return { ...A.b, type: undefined, in: (A.b.in ?? 0) + (A.N - A.split) / FPS, N: n, idx: `${A.idx}t`, start: A.start + A.N, seed: A.seed, look: A.look, text: undefined, type3: undefined };
  const t = { ...A, N: n, idx: `${A.idx}t`, start: A.start + A.N, text: undefined, type3: undefined, tx: undefined, music: undefined };
  if (A.src) t.in = (A.in ?? 0) + adv(A);
  if (A.plate) t.plate = sh(A.plate);
  if (A.dbl) t.dbl = sh(A.dbl);
  if (A.insets) t.insets = A.insets.map(sh);
  if (A.panels) t.panels = A.panels.map(sh);
  return t;
}

async function renderBody(s, out) {
  if (s.type === 'mosh') {
    const a = { ...s.a, N: s.split, idx: `${s.idx}a`, seed: s.seed, start: s.start };
    const nb = s.N - s.split - (s.bloom ?? 0) + 1;
    const b = { ...s.b, N: nb, idx: `${s.idx}b`, seed: s.seed + 1, start: s.start + s.split };
    const fa = join(WORK, 'seg', `m${s.idx}a.mp4`), fb = join(WORK, 'seg', `m${s.idx}b.mp4`);
    await renderClip({ ...a, look: s.a.look }, fa);
    await renderClip({ ...b, look: s.b.look }, fb);
    const moshed = join(WORK, 'seg', `m${s.idx}.mp4`);
    await mosh(fa, fb, moshed, { fps: FPS, split: s.split, bloom: s.bloom ?? 0, N: s.N, enc: enc(), q: s.moshQ ?? 3 });
    await renderClip({ ...s, src: moshed, in: 0, frame: 'none', rot: 0, speed: 1, reverse: false, level: false, autoexp: false, plate: undefined }, out);
  } else if (s.type === 'split') await renderSplit(s, out);
  else if (s.type && s.type !== 'clip') await renderGen(s, out);
  else await renderClip(s, out);
}

async function renderSeg(s) {
  const out = join(WORK, 'seg', `v${String(s.idx).padStart(3, '0')}.mp4`);
  const prev = s.tx ? segs[s.idx - 1] : null;
  const key = JSON.stringify({ s: { ...s, idx: 0, music: 0 }, prev: prev ? { ...prev, idx: 0, music: 0 } : null, W, H, FPS, BPM, FAST, v: 3 });
  const keyFile = out + '.key';
  if (existsSync(out) && existsSync(keyFile) && readFileSync(keyFile, 'utf8') === key) return out;
  if (!s.tx) await renderBody(s, out);
  else {
    // переход: хвост A (n кадров) + начало B → xfade, затем остаток B
    const n = Math.min(s.tx.f ?? 8, s.N - 1);
    const body = join(WORK, 'seg', `b${s.idx}.mp4`), tail = join(WORK, 'seg', `t${s.idx}.mp4`);
    await renderBody(s, body);
    await renderBody(tailSpec(prev, n), tail);
    const expr = TX[s.tx.k](s.tx);
    if (!expr) throw new Error('Неизвестный переход: ' + s.tx.k);
    const d = (n / FPS).toFixed(4);
    const g = `[0:v]settb=1/${FPS},setpts=N,format=gbrp[a];[1:v]settb=1/${FPS},setpts=N,format=gbrp,split[b1][b2];[b1]trim=end_frame=${n},setpts=N[bh];[b2]trim=start_frame=${n},setpts=N[br];[a][bh]xfade=transition=custom:duration=${d}:offset=0:expr='${expr}'[x];[x][br]concat=n=2:v=1:a=0,format=yuv420p,setsar=1[o]`;
    await ff(['-i', tail, '-i', body, '-filter_complex', g, '-map', '[o]', '-frames:v', String(s.N), '-r', String(FPS), ...enc(), out]);
  }
  writeFileSync(keyFile, key);
  return out;
}

// ---------- живой звук кусков ----------
function atempo(speed) {
  const f = [];
  let s = speed;
  while (s > 2) { f.push('atempo=2'); s /= 2; }
  while (s < 0.5) { f.push('atempo=0.5'); s /= 0.5; }
  f.push(`atempo=${s.toFixed(4)}`);
  return f.join(',');
}
async function renderSegAudio(s) {
  const out = join(WORK, 'seg', `a${String(s.idx).padStart(3, '0')}.wav`);
  const dur = (s.N / FPS).toFixed(4);
  const speed = s.speed ?? 1;
  const useAudio = s.audio && s.src && (!s.type || s.type === 'clip') && !s.freeze && speed >= 1 && !s.reverse && PR(srcPath(s)).hasAudio;
  if (!useAudio) {
    await ff(['-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo', '-t', dur, '-c:a', 'pcm_s16le', out]);
    return out;
  }
  const fi = s.fadeIn ?? 0.04, fo = s.fadeOut ?? 0.12;
  const ain = s.audioIn ?? s.in ?? 0;
  const af = [speed !== 1 ? atempo(speed) : null, `volume=${s.audio}`, `afade=t=in:d=${fi}`, 'apad', `atrim=end=${dur}`, `afade=t=out:st=${Math.max(0, +dur - fo).toFixed(3)}:d=${fo}`].filter(Boolean);
  await ff(['-ss', String(ain), '-t', ((s.N / FPS) * speed + 0.3).toFixed(3), '-i', srcPath(s), '-af', af.join(','), '-ar', '48000', '-ac', '2', '-c:a', 'pcm_s16le', out]);
  return out;
}

function musicChunks() {
  const chunks = [];
  let playing = false, trackPos = 0, chunkStart = 0;
  const close = (endBeat) => { if (playing && endBeat > chunkStart) chunks.push({ out: chunkStart, track: trackPos, len: endBeat - chunkStart }); };
  for (const s of segs) {
    if (!s.music) continue;
    const [cmd, arg] = String(s.music).split(':');
    const at = s.startBeat;
    if (playing) { close(at); trackPos += at - chunkStart; }
    if (cmd === 'start' || cmd === 'jump') { trackPos = +arg; playing = true; }
    else if (cmd === 'stop') playing = false;
    else if (cmd === 'resume') playing = true;
    chunkStart = at;
  }
  close(TOTALB);
  return chunks;
}

// ---------- журнал источников и проверка повторов ----------
function usageLog() {
  const uses = [];
  const tc = (f) => `${Math.floor(f / FPS / 60)}:${String(Math.floor((f / FPS) % 60)).padStart(2, '0')}.${String(f % FPS).padStart(2, '0')}`;
  const add = (x, s, role) => {
    if (!x || !x.src) return;
    const sp = x.speed ?? s.speed ?? 1;
    const a = x.in ?? 0;
    let b = x.freeze || s.freeze ? a + 1 / FPS : a + (s.N / FPS) * sp;
    if (x.hold !== undefined) b = a + x.hold / FPS;
    uses.push({ src: x.src, a, b, seg: s.idx, role, at: tc(s.start), atEnd: tc(s.start + s.N) });
  };
  for (const s of segs) {
    if (s.type === 'mosh') { add({ ...s.a, freeze: false }, { ...s, N: s.split }, 'датамош A'); add(s.b, { ...s, N: s.N - s.split }, 'датамош B'); continue; }
    add(s, s, s.rampPart === 2 ? 'основной (продолжение рампы)' : 'основной');
    if (s.plate) add(s.plate, s, 'подложка');
    if (s.dbl) add(s.dbl, s, 'двойная экспозиция');
    for (const i of s.insets || []) add(i, s, 'вставка');
    for (const p of s.panels || []) add(p, s, 'панель');
    if (s.tx) { const A = segs[s.idx - 1]; const t = tailSpec(A, Math.min(s.tx.f ?? 8, s.N - 1)); if (t.src) add(t, { ...s, N: t.N, speed: t.speed }, `хвост #${A.idx} в переходе`); }
  }
  // повторы: один файл, пересечение отрезков > 0.08 с (продолжения рамп и хвосты переходов — не повтор)
  const warn = [];
  const by = {};
  for (const u of uses) (by[u.src] ??= []).push(u);
  for (const [src, list] of Object.entries(by)) {
    list.sort((x, y) => x.a - y.a);
    for (let i = 0; i < list.length; i++)
      for (let j = i + 1; j < list.length; j++) {
        const x = list[i], y = list[j];
        const ov = Math.min(x.b, y.b) - Math.max(x.a, y.a);
        const cont = (y.role.startsWith('хвост') && y.role.includes(`#${x.seg} `)) || (x.role.startsWith('хвост') && x.role.includes(`#${y.seg} `)) || (Math.abs(x.seg - y.seg) === 1 && (x.role.includes('рамп') || y.role.includes('рамп')));
        if (ov > 0.08 && !cont) warn.push(`${src}: #${x.seg} (${x.a.toFixed(2)}–${x.b.toFixed(2)}) и #${y.seg} (${y.a.toFixed(2)}–${y.b.toFixed(2)}) пересекаются на ${ov.toFixed(2)} с`);
      }
  }
  return { uses, warn, by };
}

async function main() {
  const log = usageLog();
  if (log.warn.length) { console.log('ПОВТОРЫ ИСТОЧНИКОВ:\n  ' + log.warn.join('\n  ')); if (!args.includes('--allow-repeats')) process.exit(2); }
  if (args.includes('--check')) { console.log('Проверка повторов: ок'); return; }
  let list = segs;
  if (onlyArg) {
    const [a, b] = onlyArg.split('-').map(Number);
    list = segs.filter((s) => s.idx >= a && s.idx <= (b ?? a));
  }
  const t0 = Date.now();
  let done = 0;
  const vids = await pool(list, FAST ? 5 : 3, async (s) => {
    const f = await renderSeg(s).catch((e) => { throw new Error(`Кусок #${s.idx} (${s.src ?? s.type}): ${e.message}`); });
    if (++done % 10 === 0) console.log(`  ${done}/${list.length} кусков`);
    return f;
  });
  if (list !== segs) { console.log('Отрендерены куски', onlyArg); return; }
  const auds = await pool(segs, 6, renderSegAudio);
  console.log(`Куски готовы за ${((Date.now() - t0) / 1000).toFixed(0)} с`);

  const vlist = join(WORK, 'video.txt'), alist = join(WORK, 'audio.txt');
  writeFileSync(vlist, vids.map((f) => `file '${f.replace(/\\/g, '/')}'`).join('\n'));
  writeFileSync(alist, auds.map((f) => `file '${f.replace(/\\/g, '/')}'`).join('\n'));
  const vcat = join(WORK, 'video_concat.mp4'), dieg = join(WORK, 'diegetic.wav');
  await ff(['-f', 'concat', '-safe', '0', '-i', vlist, '-c', 'copy', vcat]);
  await ff(['-f', 'concat', '-safe', '0', '-i', alist, '-c', 'copy', dieg]);

  const dur = TOTAL / FPS;
  const mixed = join(WORK, 'mix.wav');
  const chunks = musicChunks();
  const tf = resolve(dirname(edlPath), EDL.music.file);
  const phase = EDL.music.phase ?? 0;
  const SR = 48000;
  const pieces = [];
  let cur = 0;
  const sil = async (n, k) => {
    const f = join(WORK, 'seg', `ms${k}.wav`);
    await ff(['-f', 'lavfi', '-i', `anullsrc=r=${SR}:cl=stereo`, '-af', `atrim=end_sample=${n}`, '-c:a', 'pcm_s16le', f]);
    pieces.push(f);
  };
  const fadeB = EDL.music.fadeOutBeats ?? 0;
  for (let i = 0; i < chunks.length; i++) {
    const c = chunks[i];
    const s0 = Math.round(c.out * BEAT * SR), s1 = Math.round((c.out + c.len) * BEAT * SR);
    if (s0 > cur) await sil(s0 - cur, `g${i}`);
    const a = Math.round((phase + c.track * BEAT) * SR), n = s1 - s0, d = n / SR;
    const last = i === chunks.length - 1 && fadeB;
    const fo = last ? Math.min(d - 0.05, fadeB * BEAT) : 0.05; // остановка: короткое чистое затухание; финал — долгое
    const f = join(WORK, 'seg', `mc${i}.wav`);
    await ff(['-i', tf, '-af', `aresample=${SR},atrim=start_sample=${a}:end_sample=${a + n},asetpts=PTS-STARTPTS,afade=t=in:d=0.006,afade=t=out:st=${(d - fo).toFixed(4)}:d=${fo.toFixed(4)}${last ? ':curve=qsin' : ''},apad,atrim=end_sample=${n}`, '-ac', '2', '-c:a', 'pcm_s16le', f]);
    pieces.push(f);
    cur = s1;
  }
  const totalS = Math.round(dur * SR);
  if (totalS > cur) await sil(totalS - cur, 'end');
  const music = join(WORK, 'music.wav');
  const ml = join(WORK, 'music.txt');
  writeFileSync(ml, pieces.map((f) => `file '${f.replace(/\\/g, '/')}'`).join('\n'));
  await ff(['-f', 'concat', '-safe', '0', '-i', ml, '-c', 'copy', music]);
  // сведение: живой звук приглушает трек (сайдчейн), общий лимитер с запасом −1 дБ
  await ff([
    '-i', music, '-i', dieg,
    '-filter_complex',
    `[0:a]volume=${EDL.music.gain ?? 0.85}[m];[1:a]asplit[d1][d2];[m][d1]sidechaincompress=threshold=0.04:ratio=4:attack=5:release=300[md];[md][d2]amix=inputs=2:normalize=0,alimiter=limit=0.8:level=false[a]`,
    '-map', '[a]', '-t', dur.toFixed(4), '-c:a', 'pcm_s16le', mixed,
  ]);

  // общий слой: лёгкое зерно, мягкая виньетка
  const gsteps = [EDL.globalGrain ? `noise=c0s=${EDL.globalGrain}:c0f=t+u` : null, EDL.vignette === false ? null : 'vignette=PI/7', 'setsar=1'];
  const { graph, out: o } = compile(gsteps, '0:v', 'G');
  const PV = EDL.preview ?? [W / 2, H / 2];
  const fg = `${graph}[${o}]split[hq][p0];[p0]scale=${PV[0]}:${PV[1]}:flags=area,setsar=1[pv]`;
  const fHQ = join(OUT, `${EDL.name}_HQ_${W}x${H}.mp4`), fPV = join(OUT, `${EDL.name}_preview_${PV[0]}x${PV[1]}.mp4`);
  await ff([
    '-i', vcat, '-i', mixed, '-filter_complex', fg,
    '-map', '[hq]', '-map', '1:a', '-c:v', 'libx264', '-preset', FAST ? 'veryfast' : 'slow', '-crf', '16', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '320k', '-movflags', '+faststart', '-t', dur.toFixed(4), fHQ,
    '-map', '[pv]', '-map', '1:a', '-c:v', 'libx264', '-preset', 'medium', '-crf', '23', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', '-t', dur.toFixed(4), fPV,
  ]);

  // журнал источников
  const tcs = (sec) => `${Math.floor(sec / 60)}:${(sec % 60).toFixed(2).padStart(5, '0')}`;
  const rows = log.uses.map((u) => `| ${u.src} | ${tcs(u.a)} | ${tcs(u.b)} | ${u.at}–${u.atEnd} | #${u.seg} | ${u.role} |`);
  const mrows = chunks.map((c) => `- в клипе ${(c.out * BEAT).toFixed(2)}–${((c.out + c.len) * BEAT).toFixed(2)} с: трек ${(c.track * BEAT + phase).toFixed(2)}–${((c.track + c.len) * BEAT + phase).toFixed(2)} с (${c.len} долей)`);
  const files = Object.entries(log.by).map(([f, l]) => `- ${f}: ${l.length} фрагм.`).join('\n');
  writeFileSync(join(OUT, 'source-usage.md'), `# ${EDL.name}: журнал источников\n\nКаждый фрагмент исходника: начало и конец в исходном ролике, где стоит в клипе (м:сс.кадр, ${FPS} к/с), номер куска и роль.\nАвтоматическая проверка пересечений отрезков: ${log.warn.length ? 'ЕСТЬ ПОВТОРЫ:\n' + log.warn.join('\n') : 'повторов нет'}.\n\n## Трек\n${mrows.join('\n')}\n\n## Сколько фрагментов из каждого ролика\n${files}\n\n## Все фрагменты\n| исходник | начало | конец | в клипе | кусок | роль |\n|---|---|---|---|---|---|\n${rows.join('\n')}\n`);
  console.log(`Готово за ${((Date.now() - t0) / 1000).toFixed(0)} с:\n  ${fHQ} (${(statSync(fHQ).size / 1e6).toFixed(1)} МБ)\n  ${fPV} (${(statSync(fPV).size / 1e6).toFixed(1)} МБ)`);
}

main().catch((e) => { console.error(e.message); process.exit(1); });
