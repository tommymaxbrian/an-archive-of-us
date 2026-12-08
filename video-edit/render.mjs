// Монтажный движок клипа (v2).
// Запуск:  node video-edit/render.mjs video-edit/edl/cut-02.json [--fast] [--only 5-12] [--no-final]
// EDL — JSON-сценарий: куски с длиной в долях такта, луки, эффекты, текст, управление треком.
// Исходники только читаются. Промежуточное — video-edit/work/<имя>/, готовое — video-edit/out/<имя>/.
import { readFileSync, writeFileSync, mkdirSync, existsSync, statSync, rmSync } from 'node:fs';
import { join, resolve, dirname, isAbsolute } from 'node:path';
import { ff, probe, pool } from './lib/ff.mjs';
import { LOOKS, LEVEL, exposure } from './lib/looks.mjs';
import { fxSteps } from './lib/fx.mjs';
import { textSteps } from './lib/text.mjs';
import { renderBeat } from './lib/beat.mjs';
import { mosh } from './lib/mosh.mjs';

const ROOT = dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const args = process.argv.slice(2);
const edlPath = resolve(args.find((a) => a.endsWith('.json')) || join(ROOT, 'edl/cut-02.json'));
const FAST = args.includes('--fast');
const onlyArg = args.includes('--only') ? args[args.indexOf('--only') + 1] : null;
const EDL = JSON.parse(readFileSync(edlPath, 'utf8'));

const W = EDL.size?.[0] ?? 1080, H = EDL.size?.[1] ?? 1920, FPS = EDL.fps ?? 30, BPM = EDL.bpm ?? 143;
const BEAT = 60 / BPM; // секунд в доле
const BEATF = FPS * BEAT; // кадров в доле (дробное — кадры считаются от общей позиции, без накопления ошибки)
const SRC = resolve(dirname(edlPath), EDL.sourceDir);
const WORK = join(ROOT, 'work', EDL.name);
const OUT = join(ROOT, 'out', EDL.name);
mkdirSync(join(WORK, 'seg'), { recursive: true });
mkdirSync(OUT, { recursive: true });

const beatsOf = (len) => (typeof len === 'string' && len.endsWith('f') ? parseInt(len) / BEATF : +len);

// ---------- разворачиваем EDL: like/id, times, ramp; позиции в долях ----------
const byId = {};
const flat = [];
for (const raw of EDL.segments) {
  if (raw.section) continue;
  const base = raw.like ? { ...byId[raw.like], id: undefined, music: undefined } : {};
  const s = { ...base, ...raw };
  if (raw.like && !raw.text) s.text = undefined;
  if (s.id) byId[s.id] = s;
  for (let k = 0; k < (s.times ?? 1); k++) {
    const m = k === 0 ? s.music : undefined;
    if (s.ramp) {
      // разгон/торможение: два куска с разной скоростью, исходник непрерывен
      const [s1, s2, frac] = s.ramp;
      const L = beatsOf(s.len), l1 = L * frac;
      flat.push({ ...s, music: m, ramp: undefined, len: l1, speed: s1 });
      flat.push({ ...s, music: undefined, ramp: undefined, len: L - l1, speed: s2, in: (s.in ?? 0) + l1 * BEAT * s1, text: undefined, fx: (s.fx || []).filter((f) => !String(f).startsWith('flashin')) });
    } else flat.push({ ...s, music: m });
  }
}
const segs = [];
let pos = 0;
for (const s of flat) {
  const L = beatsOf(s.len);
  const f0 = Math.round(pos * BEATF), f1 = Math.round((pos + L) * BEATF);
  segs.push({ ...s, beats: L, startBeat: pos, start: f0, N: f1 - f0, idx: segs.length, seed: (EDL.seed ?? 1) * 1000 + segs.length });
  pos += L;
}
const TOTALB = pos;
const TOTAL = Math.round(pos * BEATF);
console.log(`EDL ${EDL.name}: ${segs.length} кусков, ${TOTAL} кадров = ${(TOTAL / FPS).toFixed(2)} с (${TOTALB.toFixed(1)} долей при ${BPM} BPM)`);

// ---------- граф фильтров ----------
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

const rotDims = (w, h, rot) => (Math.abs(rot) === 90 ? [h, w] : [w, h]);

/**
 * Кадрирование под W×H.
 *  auto   — вертикальный исходник: cover (почти без обрезки); горизонтальный: blur
 *  cover  — заполнить кадр (обрезка по краям), zoom/punch/shake/pulse
 *  blur   — кадр целиком по ширине поверх размытой увеличенной копии (без обрезки)
 *  bands  — три полосы одного кадра (средняя — негатив или tripleMid)
 *  none   — просто масштаб
 */
function framing(s, sw, sh) {
  let mode = s.frame ?? 'auto';
  if (mode === 'auto') mode = sw / sh > W / H * 1.25 ? 'blur' : 'cover';
  if (mode === 'none') return [`scale=${W}:${H}`];
  const t0 = (s.start / FPS).toFixed(4);
  const beat = BEAT.toFixed(5);
  if (mode === 'blur') {
    return [
      (inL, uid) => {
        const cs = Math.max(W / sw, H / sh);
        const fz = s.zoom ?? 1;
        const fw = Math.round((W * fz) / 2) * 2, fh = Math.round((sh * (fw / sw)) / 2) * 2;
        const pulse = s.pulse ? `+${s.pulse}*exp(-14*mod(t+${t0}\\,${beat}))` : '';
        const fg = pulse
          ? `scale=w='trunc(${fw}*(1${pulse})/2)*2':h='trunc(${fh}*(1${pulse})/2)*2':eval=frame`
          : `scale=${fw}:${fh}`;
        const g = `[${inL}]split[${uid}a][${uid}b];[${uid}a]scale=${Math.ceil((sw * cs) / 2) * 2}:${Math.ceil((sh * cs) / 2) * 2},crop=${W}:${H},gblur=sigma=40,eq=brightness=-0.18:saturation=1.3[${uid}bg];[${uid}b]${fg}[${uid}fg];[${uid}bg][${uid}fg]overlay=(W-w)/2:(H-h)*${s.y ?? 0.5}:eval=frame[${uid}o];`;
        return { graph: g, out: `${uid}o` };
      },
    ];
  }
  if (mode === 'bands') {
    return [
      (inL, uid) => {
        const bh = Math.round(H / 3 / 2) * 2;
        const cs = Math.max(W / sw, bh / sh);
        const sc = (y) => `scale=${Math.ceil((sw * cs) / 2) * 2}:${Math.ceil((sh * cs) / 2) * 2},crop=${W}:${bh}:(iw-ow)*${s.x ?? 0.5}:(ih-oh)*${y}`;
        const g = `[${inL}]split=3[${uid}a][${uid}b][${uid}c];[${uid}a]${sc(0.3)}[${uid}A];[${uid}b]${sc(0.5)},${s.tripleMid ?? 'negate'}[${uid}B];[${uid}c]${sc(0.7)},hflip[${uid}C];[${uid}A][${uid}B][${uid}C]vstack=3,scale=${W}:${H}[${uid}o];`;
        return { graph: g, out: `${uid}o` };
      },
    ];
  }
  // cover
  const steps = [];
  const cs = Math.max(W / sw, H / sh);
  const z0 = s.punch ? s.punch[0] : s.zoom ?? 1;
  const z1 = s.punch ? s.punch[1] : z0;
  const sh_ = s.shake ?? 0;
  const bsh = s.bshake ?? 0; // тряска на долю
  const amp = Math.max(sh_, bsh);
  const margin = 1 + (2.4 * amp) / Math.min(W, H);
  let Z = s.punchAt !== undefined ? `if(lt(n\\,${s.punchAt})\\,${z0}\\,${z1})` : z0 === z1 ? `${z0}` : `(${z0}+(${z1 - z0})*min(n/${s.N}\\,1))`;
  Z = `(${Z})*${margin.toFixed(4)}`;
  if (s.pulse) Z = `(${Z}+${s.pulse}*exp(-14*mod(t+${t0}\\,${beat})))`;
  const animated = /[nt]/.test(Z.replace(/exp/g, ''));
  const cw = (sw * cs).toFixed(3), ch = (sh * cs).toFixed(3);
  if (animated) steps.push(`scale=w='trunc(${cw}*${Z}/2)*2':h='trunc(${ch}*${Z}/2)*2':eval=frame`);
  else steps.push(`scale=${Math.ceil((sw * cs * eval(Z)) / 2) * 2}:${Math.ceil((sh * cs * eval(Z)) / 2) * 2}`);
  const X = s.x ?? 0.5, Y = s.y ?? 0.5;
  const env = bsh ? `*exp(-10*mod(t+${t0}\\,${beat}))` : '';
  const shx = amp ? `+${amp}*(sin(n*1.31+${s.seed % 7})+0.6*sin(n*3.7))${env}` : '';
  const shy = amp ? `+${amp}*(sin(n*1.13+${s.seed % 5})+0.5*sin(n*2.9))${env}` : '';
  steps.push(`crop=${W}:${H}:'clip((iw-ow)*${X}${shx}\\,0\\,iw-ow)':'clip((ih-oh)*${Y}${shy}\\,0\\,ih-oh)'`);
  return steps;
}

const srcPath = (s) => (isAbsolute(s.src) ? s.src : join(SRC, s.src));
const probes = {};
const P = (p) => (probes[p] ??= probe(p));

async function renderClip(s, out, { plain = false } = {}) {
  const sp = srcPath(s);
  const info = P(sp);
  const rot = s.rot ?? 0;
  const [sw, sh] = rotDims(info.w, info.h, rot);
  const speed = s.speed ?? 1;
  const srcLen = s.freeze ? 0.2 : (s.N / FPS) * speed + 0.4;
  const steps = [];
  if (rot === 90) steps.push('transpose=1');
  if (rot === -90) steps.push('transpose=2');
  if (rot === 180) steps.push('hflip,vflip');
  if (s.reverse) steps.push('reverse');
  steps.push(`setpts=(PTS-STARTPTS)/${speed}`);
  if (s.stutter) steps.push(`fps=${s.stutter}`);
  steps.push(`fps=${FPS}`);
  if (s.freeze) steps.push('trim=end_frame=1', 'loop=loop=-1:size=1', `setpts=N/${FPS}/TB`);
  if (s.hold !== undefined) steps.push(`trim=end_frame=${s.hold}`, `setpts=N/${FPS}/TB`);
  steps.push('tpad=stop_mode=clone:stop_duration=30');
  if (!plain && s.level !== false) steps.push(LEVEL);
  steps.push(...framing(s, sw, sh));
  if (!plain) {
    steps.push(exposure(s.exp));
    if (s.look) {
      if (!LOOKS[s.look]) throw new Error('Неизвестный лук: ' + s.look);
      steps.push(LOOKS[s.look]);
    }
    const ctx = { W, H, fps: FPS, N: s.N, seed: s.seed, workDir: WORK, t0: s.start / FPS, beat: BEAT };
    steps.push(...fxSteps(s.fx, ctx), ...textSteps(s.text, ctx));
  }
  steps.push('format=yuv420p', 'setsar=1');
  const { graph, out: o } = compile(steps, '0:v', `s${s.idx}`);
  await ff(['-ss', String(s.in ?? 0), '-t', srcLen.toFixed(3), '-i', sp, '-filter_complex', graph.replace(/;$/, ''), '-map', `[${o}]`, '-frames:v', String(s.N), '-r', String(FPS), '-an', ...enc(), out]);
}

async function renderGen(s, out) {
  const d = (s.N / FPS + 0.5).toFixed(3);
  let src;
  if (s.type === 'black') src = `color=c=black:s=${W}x${H}:r=${FPS}:d=${d}`;
  else if (s.type === 'white') src = `color=c=${s.color ?? '0xF4F1E8'}:s=${W}x${H}:r=${FPS}:d=${d}`;
  else if (s.type === 'color') src = `color=c=${s.color}:s=${W}x${H}:r=${FPS}:d=${d}`;
  else if (s.type === 'noise') src = `color=c=gray:s=${W / 4}x${H / 4}:r=${FPS}:d=${d},noise=alls=100:allf=t,hue=s=0,scale=${W}:${H}:flags=neighbor,eq=contrast=1.6`;
  else if (s.type === 'bars') src = `smptebars=s=${W}x${H}:r=${FPS}:d=${d}`;
  else throw new Error('Неизвестный тип куска: ' + s.type);
  const ctx = { W, H, fps: FPS, N: s.N, seed: s.seed, workDir: WORK, t0: s.start / FPS, beat: BEAT };
  const steps = [s.look ? LOOKS[s.look] : null, ...fxSteps(s.fx, ctx), ...textSteps(s.text, ctx), 'format=yuv420p', 'setsar=1'];
  const { graph, out: o } = compile(steps, '0:v', `g${s.idx}`);
  await ff(['-f', 'lavfi', '-i', src, '-filter_complex', graph.replace(/;$/, ''), '-map', `[${o}]`, '-frames:v', String(s.N), '-r', String(FPS), ...enc(), out]);
}

const enc = () => ['-c:v', 'libx264', '-preset', FAST ? 'ultrafast' : 'veryfast', '-crf', FAST ? '18' : '13', '-pix_fmt', 'yuv420p', '-g', String(FPS)];

async function renderSeg(s) {
  const out = join(WORK, 'seg', `v${String(s.idx).padStart(3, '0')}.mp4`);
  const key = JSON.stringify({ s: { ...s, idx: 0, music: 0 }, W, H, FPS, BPM, FAST, v: 2 });
  const keyFile = out + '.key';
  if (existsSync(out) && existsSync(keyFile) && readFileSync(keyFile, 'utf8') === key) return out;
  if (s.type === 'mosh') {
    const a = { ...s.a, N: s.split, idx: `${s.idx}a`, seed: s.seed, start: s.start };
    const nb = s.N - s.split - (s.bloom ?? 0) + 1;
    const b = { ...s.b, N: nb, idx: `${s.idx}b`, seed: s.seed + 1, start: s.start + s.split };
    const fa = join(WORK, 'seg', `m${s.idx}a.mp4`), fb = join(WORK, 'seg', `m${s.idx}b.mp4`);
    await renderClip({ ...a, look: undefined }, fa, { plain: false });
    await renderClip({ ...b, look: undefined }, fb, { plain: false });
    const moshed = join(WORK, 'seg', `m${s.idx}.mp4`);
    await mosh(fa, fb, moshed, { fps: FPS, split: s.split, bloom: s.bloom ?? 0, N: s.N, enc: enc(), q: s.moshQ ?? 3 });
    await renderClip({ ...s, src: moshed, in: 0, frame: 'none', rot: 0, speed: 1, reverse: false, level: false }, out);
  } else if (s.type && s.type !== 'clip') await renderGen(s, out);
  else await renderClip(s, out);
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
  // замедленное — всегда без звука (правка автора: слышно замедление)
  const useAudio = s.audio && (!s.type || s.type === 'clip') && !s.freeze && speed >= 1 && !s.reverse && P(srcPath(s)).hasAudio;
  if (!useAudio) {
    await ff(['-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo', '-t', dur, '-c:a', 'pcm_s16le', out]);
    return out;
  }
  const fi = s.fadeIn ?? 0.01, fo = s.fadeOut ?? 0.03;
  const af = [speed !== 1 ? atempo(speed) : null, `volume=${s.audio}`, `afade=t=in:d=${fi}`, 'apad', `atrim=end=${dur}`, `afade=t=out:st=${Math.max(0, +dur - fo).toFixed(3)}:d=${fo}`].filter(Boolean);
  await ff(['-ss', String(s.in ?? 0), '-t', ((s.N / FPS) * speed + 0.3).toFixed(3), '-i', srcPath(s), '-af', af.join(','), '-ar', '48000', '-ac', '2', '-c:a', 'pcm_s16le', out]);
  return out;
}

// ---------- трек: куски по сетке ("music" у куска: start:<доля трека> | stop | resume | jump:<доля трека>) ----------
function musicChunks() {
  const chunks = [];
  let playing = false, trackPos = 0, chunkStart = 0;
  const close = (endBeat) => {
    if (playing && endBeat > chunkStart) chunks.push({ out: chunkStart, track: trackPos, len: endBeat - chunkStart });
  };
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

async function main() {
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
  let music = null;
  const chunks = [];
  if (EDL.music?.file) {
    // собираем дорожку трека из кусков по сетке: [трек с доли X, длина L] → в позицию клипа
    const tf = resolve(dirname(edlPath), EDL.music.file);
    const phase = EDL.music.phase ?? 0;
    chunks.push(...musicChunks());
    // по порядку: тишина до куска → кусок трека → … ; всё в сэмплах 48 кГц, без накопления ошибки
    music = join(WORK, 'music.wav');
    const SR = 48000;
    const pieces = [];
    let cur = 0; // сэмпл
    const sil = async (n, k) => {
      const f = join(WORK, 'seg', `ms${k}.wav`);
      await ff(['-f', 'lavfi', '-i', `anullsrc=r=${SR}:cl=stereo`, '-af', `atrim=end_sample=${n}`, '-c:a', 'pcm_s16le', f]);
      pieces.push(f);
    };
    for (let i = 0; i < chunks.length; i++) {
      const c = chunks[i];
      const s0 = Math.round(c.out * BEAT * SR), s1 = Math.round((c.out + c.len) * BEAT * SR);
      if (s0 > cur) await sil(s0 - cur, `g${i}`);
      const a = Math.round((phase + c.track * BEAT) * SR), n = s1 - s0, d = n / SR;
      const f = join(WORK, 'seg', `mc${i}.wav`);
      await ff(['-i', tf, '-af', `aresample=${SR},atrim=start_sample=${a}:end_sample=${a + n},asetpts=PTS-STARTPTS,afade=t=in:d=0.006,afade=t=out:st=${(d - 0.012).toFixed(4)}:d=0.012,apad,atrim=end_sample=${n}`, '-ac', '2', '-c:a', 'pcm_s16le', f]);
      pieces.push(f);
      cur = s1;
    }
    const totalS = Math.round(dur * SR);
    if (totalS > cur) await sil(totalS - cur, 'end');
    if (pieces.length) {
      const ml = join(WORK, 'music.txt');
      writeFileSync(ml, pieces.map((f) => `file '${f.replace(/\\/g, '/')}'`).join('\n'));
      await ff(['-f', 'concat', '-safe', '0', '-i', ml, '-c', 'copy', music]);
    } else music = null;
  } else if (EDL.placeholderBeat) {
    music = join(WORK, 'placeholder_beat.wav');
    await renderBeat(music, { bpm: BPM, durSec: dur + 0.5, sections: EDL.placeholderBeat });
  }
  if (music) {
    await ff([
      '-i', music, '-i', dieg,
      '-filter_complex',
      `[0:a]volume=${EDL.music?.gain ?? 0.95}[m];[1:a]asplit[d1][d2];[m][d1]sidechaincompress=threshold=0.04:ratio=4:attack=5:release=300[md];[md][d2]amix=inputs=2:normalize=0,alimiter=limit=0.97[a]`,
      '-map', '[a]', '-t', dur.toFixed(4), '-c:a', 'pcm_s16le', mixed,
    ]);
  } else writeFileSync(mixed, readFileSync(dieg));

  // общий слой: лёгкое зерно, надписи камеры, (строки развёртки), виньетка; HQ + превью
  const ctx = { W, H, fps: FPS, N: TOTAL, seed: EDL.seed ?? 1, workDir: WORK, t0: 0, beat: BEAT };
  const fr = (b) => Math.round(beatsOf(b) * BEATF);
  const osd = (EDL.osd || []).map((o) => ({
    ...o,
    from: fr(o.from),
    to: fr(o.to),
    t: String(o.t).replace('{COUNTER}', '%{eif:floor((t+' + (o.counterStart ?? 0) + ')/3600):d}:%{eif:mod(floor((t+' + (o.counterStart ?? 0) + ')/60),60):d:2}:%{eif:mod(floor(t+' + (o.counterStart ?? 0) + '),60):d:2}'),
  }));
  const gsteps = [EDL.globalGrain ? `noise=c0s=${EDL.globalGrain}:c0f=t+u` : null, ...textSteps(osd, ctx)];
  if (EDL.scanlines) gsteps.push(`drawgrid=w=iw:h=4:t=1:c=black@${EDL.scanlines}`);
  if (EDL.vignette !== false) gsteps.push('vignette=PI/6');
  gsteps.push('setsar=1');
  const { graph, out: o } = compile(gsteps, '0:v', 'G');
  const PV = EDL.preview ?? [W / 2, H / 2];
  const fg = `${graph}[${o}]split[hq][p0];[p0]scale=${PV[0]}:${PV[1]}:flags=area,setsar=1[pv]`;
  const fHQ = join(OUT, `${EDL.name}_HQ_${W}x${H}.mp4`), fPV = join(OUT, `${EDL.name}_preview_${PV[0]}x${PV[1]}.mp4`);
  await ff([
    '-i', vcat, '-i', mixed, '-filter_complex', fg,
    '-map', '[hq]', '-map', '1:a', '-c:v', 'libx264', '-preset', FAST ? 'veryfast' : 'slow', '-crf', '17', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', '-t', dur.toFixed(4), fHQ,
    '-map', '[pv]', '-map', '1:a', '-c:v', 'libx264', '-preset', 'medium', '-crf', '25', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', '-t', dur.toFixed(4), fPV,
  ]);

  const tc = (f) => `${Math.floor(f / FPS / 60)}:${String(Math.floor((f / FPS) % 60)).padStart(2, '0')}.${String(f % FPS).padStart(2, '0')}`;
  const rows = segs.map((s) => {
    const src = s.type === 'mosh' ? `MOSH ${s.a.src}@${s.a.in}s → ${s.b.src}@${s.b.in}s` : s.type && s.type !== 'clip' ? s.type.toUpperCase() : `${s.src} @ ${(+(s.in ?? 0)).toFixed(2)}s`;
    return `| ${s.idx} | ${tc(s.start)} | ${s.beats.toFixed(2)} | ${src} | ${[s.speed && s.speed !== 1 ? `x${s.speed}` : '', s.reverse ? 'rev' : '', s.freeze ? 'freeze' : '', s.stutter ? `stutter ${s.stutter}` : '', s.audio ? 'звук' : '', s.music ? `трек: ${s.music}` : ''].filter(Boolean).join(' ')} | ${s.look ?? ''} | ${(s.fx || []).join(' ')} | ${(s.text || []).map((t) => t.t.replace(/\n/g, ' ')).join(' / ')} |`;
  });
  const mrows = chunks.map((c) => `- в клипе с ${(c.out * BEAT).toFixed(2)} с: трек ${(c.track * BEAT + (EDL.music?.phase ?? 0)).toFixed(2)}–${((c.track + c.len) * BEAT + (EDL.music?.phase ?? 0)).toFixed(2)} с (${c.len} долей)`);
  writeFileSync(join(OUT, 'clips-used.md'), `# ${EDL.name}: использованные фрагменты\n\nВремя в клипе — м:сс.кадр (${FPS} к/с). Длина — в долях такта (${BPM} BPM).\n\n## Трек\n${mrows.join('\n') || '—'}\n\n## Куски\n| # | в клипе | долей | исходник @ начало | особое | лук | эффекты | текст |\n|---|---|---|---|---|---|---|---|\n${rows.join('\n')}\n`);
  console.log(`Готово за ${((Date.now() - t0) / 1000).toFixed(0)} с:\n  ${fHQ} (${(statSync(fHQ).size / 1e6).toFixed(1)} МБ)\n  ${fPV} (${(statSync(fPV).size / 1e6).toFixed(1)} МБ)`);
}

main().catch((e) => { console.error(e.message); process.exit(1); });
