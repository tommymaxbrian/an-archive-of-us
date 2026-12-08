// Сценарий версии 03 (горизонталь 16:9). Генерирует edl/cut-03.json и проверяет длины секций.
// Запуск: node video-edit/edl/cut-03.mjs   → затем node video-edit/render3.mjs video-edit/edl/cut-03.json
// Логика трека (143 BPM, доля = 0,42 с; «доля трека N» = 0,01 + N·0,4196 с):
//   живой звук клуба → трек с доли 56 (0:23, разгон перед дропом 0:27) → лор 1 → припев (0:37–1:07)
//   → часть с синтами (1:07–1:34) → лор 2 → «your world's on fire» + разгон (1:34–2:04) → лор 3
//   → разгон и последний припев (2:04–2:27) с затуханием.
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const HERE = dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const BEAT = 60 / 143;
const F = (n) => `IMG_${n}.mp4`;

// подложки (неон, свет сцены) — отдельные отрезки, по порядку, без повторов
const pools = [
  { src: F(4470), t: 84.0, end: 126, looks: ['duoblue', 'duopink', 'duocyan', 'duopink'] },
  { src: F(4521), t: 6.0, end: 15.0, looks: ['hot', 'electric', 'duopink'] },
];
let pk = 0, lk = 0, pn = 0;
// подложка — через раз и только для планов от 2 долей: остальное — растяжка краёв самого клипа (разнообразие фона)
function plate(beats, look) {
  if (beats < 2 || pn++ % 2) return undefined;
  for (let k = 0; k < pools.length; k++) {
    const p = pools[(pk + k) % pools.length];
    const need = beats * BEAT + 0.45; // + запас на хвост перехода
    if (p.t + need <= p.end) {
      pk = (pk + k + 1) % pools.length;
      const r = { src: p.src, in: +p.t.toFixed(2), look: look ?? p.looks[lk++ % p.looks.length] };
      p.t += need;
      return r;
    }
  }
  return undefined; // подложки кончились — остаётся растяжка краёв самого клипа
}

// кадр: c(номер, начало, доли, параметры). Вертикальные по умолчанию — canvas с подложкой.
const c = (n, t, len, o = {}) => ({ src: n === '4481' ? 'IMG_4481 (2).mp4' : F(n), in: t, len, look: 'club', ...o });
const cv = (n, t, len, x, o = {}) => c(n, t, len, { frame: 'canvas', x, plate: o.noPlate ? undefined : plate(len, o.plateLook), ...o, noPlate: undefined, plateLook: undefined });
const T = (t, o) => ({ t, ...o });

const sections = [];
const sec = (name, beats, segs) => sections.push({ name, beats, segs });

// ── 0. Открытие: живой звук клуба (без трека) ──
sec('open', 10, [
  { ...cv(4460, 1.2, 5, 0.5, { look: 'mono', fx: ['lag'], audio: 1, fadeIn: 0.4, noPlate: true }),
    type3: [T('▶ PLAY', { font: 'lucon', size: 46, color: 'white', x: 70, y: 60, toB: 3, anim: 'flick' })] },
  c(4506, 0.4, 5, { look: 'clean', audio: 1, tx: { k: 'signal', f: 6 } }),
]);

// ── 1. Трек: разгон перед дропом ──
sec('lead', 8, [
  { ...cv(4457, 0.2, 4, 0.5, { look: 'flash', music: 'start:56', tx: { k: 'flash', f: 5 } }),
    type3: [T('BARCELONA', { font: 'impact', size: 380, color: 'acid', rgb: 9, anim: 'pop', y: 0.5 })] },
  { ...c(4465, 0.0, 4, { look: 'red', fx: ['bslice:2:120'] }),
    type3: [T('BARCELONA', { font: 'gothic', size: 300, color: 'magenta', hollow: true, outline: 7, toB: 2, anim: 'flick' })] },
]);

// ── 2. Дроп ──
sec('drop', 24, [
  c(4506, 18.4, 3, { pulse: 0.06, fx: ['brgb:16'], tx: { k: 'zoom', f: 6 } }),
  cv(4512, 14.6, 2, 0.3, { fx: ['bloom', 'bflashrev:1.6:1'] }),
  cv(4505, 10.6, 3, 0.7, { fx: ['bloom:60', 'bslice:2:120'] }),
  c(4470, 66.8, 2, { frame: 'fill', y: 0.4, zoom: 1.1, look: 'hot' }),
  cv(4453, 0.9, 3, 0.42, { fx: ['brgb:12'], tx: { k: 'rgb', f: 5 } }),
  c(4511, 8.3, 2, { look: 'hot', fx: ['bloom', 'bflashrev:1.5:1'] }),
  c(4458, 1.0, 2, { frame: 'fill', y: 0.3, zoom: 1.15, look: 'hot', fx: ['rgb:6'] }),
  cv(4470, 31.2, 2, 0.25),
  c(4506, 5.5, 3, { fx: ['bslice:3:180'] }),
  { type: 'split', len: 2, look: 'club', tx: { k: 'tear', f: 6 }, panels: [{ src: F(4512), in: 28.1 }, { src: F(4470), in: 28.9 }, { src: F(4505), in: 13.6 }] },
]);

// ── 3. Лор 1: «Чё ты меня бухую накуренную снимаешь?» (трек стоп) ──
sec('lore1', 8, [cv(4459, 9.75, 8, 0.5, { look: 'clean', audio: 1, music: 'stop', fadeIn: 0.05, fadeOut: 0.2, noPlate: true })]);

// ── 4. Припев 1 ──
sec('chorus1', 72, [
  { ...cv(4505, 5.0, 2, 0.3, { music: 'resume', tx: { k: 'flash', f: 4 } }), type3: [T('БУХУЮ', { font: 'black', size: 300, color: 'red', rgb: 10, anim: 'pop' })] },
  { ...cv(4459, 3.4, 2, 0.7), type3: [T('НАКУРЕННУЮ', { font: 'impact', size: 270, colors: ['yellow', 'magenta'], cycle: 6, rot: -5 })] },
  c(4506, 22.0, 4, { pulse: 0.05, fx: ['bslice:2:140'], ramp: [1.5, 0.75, 0.5] }),
  cv(4470, 6.5, 2, 0.5, { look: 'hot' }),
  c(4511, 12.0, 4, { look: 'hot', fx: ['mirror', 'brgb:10', 'bflashrev:1.6:1'] }),
  cv(4512, 1.2, 2, 0.62, { fx: ['bflashrev:1.8:1'] }),
  cv(4453, 3.0, 2, 0.35, { look: 'flashcam', fx: ['brgb:12'] }),
  c(4470, 62.4, 2, { frame: 'fill', y: 0.35, zoom: 1.1, look: 'hot' }),
  c(4506, 9.0, 4, { fx: ['echo:6:0.45'] }),
  cv(4459, 14.8, 2, 0.5),
  { ...cv(4512, 7.0, 1, 0.5, { look: 'hot' }), type3: [T('AN', { font: 'serifi', size: 560, color: 'magenta' })] },
  { ...cv(4470, 35.6, 1, 0.5, { look: 'electric' }), type3: [T('ARCHIVE', { font: 'gothic', size: 330, color: 'cyan' })] },
  { ...cv(4505, 1.0, 1, 0.5), type3: [T('OF', { font: 'script', size: 600, color: 'yellow' })] },
  { ...c(4458, 1.9, 1, { frame: 'fill', y: 0.3, look: 'hot' }), type3: [T('US', { font: 'black', size: 680, color: 'acid' })] },
  c(4511, 13.75, 4, { fx: ['bloom'], tx: { k: 'tear', f: 6 } }),
  cv(4470, 17.8, 2, 0.3),
  cv(4504, 2.9, 2, 0.7, { look: 'flashcam', fx: ['bflashrev:1.4:2'] }),
  c(4506, 24.0, 4, { pulse: 0.06, fx: ['brgb:14'] }),
  { type: 'mosh', len: 4, split: 40, bloom: 14, a: { src: F(4470), in: 46.8, look: 'electric', frame: 'canvas', x: 0.4 }, b: { src: F(4512), in: 10.2, look: 'club', frame: 'canvas', x: 0.6 } },
  cv(4505, 18.2, 2, 0.45),
  cv(4459, 0.0, 2, 0.5, { look: 'electric' }),
  c(4511, 15.45, 3, { look: 'hot', fx: ['bflashrev:1.5:1'] }),
  c(4470, 64.6, 1, { frame: 'fill', y: 0.4, look: 'hot' }),
  cv(4453, 5.6, 4, 0.55, { fx: ['echo:4:0.35'] }),
  c(4521, 0.5, 4, { look: 'hot', fx: ['brgb:12', 'bloom'] }),
  c(4506, 25.7, 4, { tx: { k: 'slice', f: 8 } }),
  cv(4512, 33.9, 2, 0.4),
  cv(4470, 69.9, 4, 0.6, { look: 'flashcam', fx: ['ghost:3'] }),
]);

// ── 5. Часть с синтами: длиннее, гипнотичнее ──
sec('synth', 64, [
  cv(4460, 5.0, 6, 0.3, { look: 'mono', fx: ['lag'], speed: 0.7 }),
  cv(4470, 78.0, 4, 0.7, { look: 'warm', fx: ['lag:90', 'bloom'], tx: { k: 'rgb', f: 6 } }),
  cv(4466, 15.8, 6, 0.5, { look: 'red' }),
  c(4468, 53.0, 6, { rot: 90, look: 'red', fx: ['echo:5:0.4'], tx: { k: 'slice', f: 8 } }),
  cv('4481', 24.0, 4, 0.5, { look: 'flash' }),
  cv(4470, 37.9, 4, 0.4, { fx: ['phosphor'], noPlate: true, tx: { k: 'signal', f: 6 } }),
  cv(4495, 0.2, 4, 0.6, { look: 'warm', fx: ['ghost:3'] }),
  cv(4460, 6.95, 6, 0.62, { look: 'duopink', speed: 0.8, fx: ['bloom', 'bflashrev:1.2:2'], tx: { k: 'zoom', f: 6 } }),
  cv(4505, 23.0, 4, 0.3, { fx: ['lag'] }),
  cv(4470, 24.5, 4, 0.7, { look: 'warm' }),
  cv(4459, 29.5, 4, 0.5, { fx: ['rainbow:14'] }),
  cv(4468, 17.0, 4, 0.35, { look: 'red' }),
  c(4511, 19.4, 4, { look: 'hot', fx: ['rainbow:10', 'bflashrev:1.5:1'], tx: { k: 'tear', f: 6 } }),
  c(4506, 29.2, 4, { look: 'clean' }),
]);

// ── 6. Лор 2: «Блядь, вы долбоёбы, вы долбоёбы, вы долбоёбы» (до «в смысле…») ──
sec('lore2', 7, [cv(4475, 24.7, 7, 0.5, { look: 'clean', audio: 1.3, music: 'stop', fadeIn: 0.05, fadeOut: 0.08, noPlate: true })]);

// ── 7. «Your world's on fire» + разгон ──
sec('fire', 72, [
  { ...c(4506, 10.8, 2, { music: 'resume', tx: { k: 'flash', f: 4 } }), type3: [T('ДОЛБОЁБЫ', { font: 'black', size: 280, color: 'red', rgb: 12, anim: 'pop' })] },
  { ...cv(4470, 51.2, 2, 0.3, { look: 'hot' }), type3: [T('ДОЛБОЁБЫ', { font: 'impact', size: 330, color: 'acid', hollow: true, outline: 9, rot: 4 })] },
  { ...cv(4505, 8.0, 2, 0.7), type3: [T('ДОЛБОЁБЫ', { font: 'gothic', size: 300, colors: ['yellow', 'blue'], cycle: 6, x: -60, y: 0.15 })] },
  c(4511, 0.0, 4, { look: 'hot', fx: ['bslice:3:160'] }),
  cv(4453, 4.3, 3, 0.5, { look: 'flashcam', fx: ['brgb:12'] }),
  cv(4512, 26.2, 2, 0.35, { fx: ['bflashrev:1.2:1'] }),
  cv(4470, 53.5, 3, 0.65),
  cv(4458, 3.6, 2, 0.5),
  c(4521, 3.0, 4, { look: 'hot', fx: ['bloom'], tx: { k: 'zoom', f: 6 } }),
  cv(4459, 17.0, 4, 0.4),
  c(4506, 14.0, 4, { fx: ['echo:5:0.4'], ramp: [1.4, 0.8, 0.5] }),
  cv(4470, 72.5, 2, 0.6, { look: 'hot' }),
  cv(4505, 12.6, 2, 0.4, { fx: ['bloom'] }),
  cv(4512, 29.4, 2, 0.5, { look: 'hot' }),
  cv(4468, 36.0, 4, 0.5, { look: 'warm' }),
  cv(4466, 0.0, 4, 0.5, { look: 'hot', tx: { k: 'rgb', f: 5 } }),
  cv(4470, 8.8, 4, 0.45, { look: 'hot' }),
  { type: 'mosh', len: 4, split: 40, bloom: 12, a: { src: F(4511), in: 21.0, look: 'hot' }, b: { src: F(4506), in: 16.0, look: 'club' } },
  // разгон: по доле, потом по полдоли
  c(4470, 75.0, 1, { frame: 'fill', y: 0.4, look: 'hot' }),
  cv(4512, 30.7, 1, 0.5),
  cv(4505, 19.9, 1, 0.5),
  c(4511, 23.0, 1, { look: 'hot' }),
  cv(4470, 80.0, 1, 0.5),
  cv(4459, 21.5, 1, 0.5),
  c(4506, 17.4, 1),
  cv(4512, 35.2, 1, 0.5),
  cv(4504, 7.9, 2, 0.5, { look: 'red', fx: ['bflashrev:1.4:1'] }),
  cv(4520, 3.3, 1, 0.5, { look: 'hot' }),
  cv(4470, 82.5, 1, 0.5),
  c(4511, 10.0, 0.5, { look: 'hot' }),
  c(4506, 19.8, 0.5),
  cv(4505, 2.0, 0.5, 0.5, { noPlate: true }),
  cv(4470, 40.1, 0.5, 0.5, { noPlate: true }),
  cv(4512, 5.6, 0.5, 0.5, { noPlate: true }),
  cv(4459, 23.4, 0.5, 0.5, { noPlate: true }),
  cv(4468, 38.5, 0.5, 0.5, { noPlate: true, look: 'red' }),
  c(4511, 16.8, 0.5, { look: 'hot' }),
  cv(4496, 0.0, 2, 0.5, { look: 'flashcam', noPlate: true, fx: ['shards:5'] }),
]);

// ── 8. Лор 3: «Какая-то дурная компания… — Самая лучшая компания» ──
sec('lore3', 20, [cv(4467, 41.2, 20, 0.5, { look: 'clean', target: 110, audio: 1.1, music: 'stop', fadeIn: 0.05, fadeOut: 0.25, noPlate: true })]);

// ── 9. Разгон и последний припев, затухание ──
sec('final', 56, [
  { ...cv(4505, 24.8, 2, 0.4, { music: 'resume', tx: { k: 'flash', f: 4 } }), type3: [T('САМАЯ', { font: 'impact', size: 380, color: 'acid', rgb: 10, anim: 'pop' })] },
  { ...cv(4512, 15.8, 2, 0.6), type3: [T('ЛУЧШАЯ', { font: 'serifi', size: 340, color: 'magenta', rgb: 8 })] },
  { ...c(4506, 27.4, 4, {}), type3: [T('КОМПАНИЯ', { font: 'black', size: 250, colors: ['yellow', 'red', 'acid'], cycle: 6, rot: -4 })] },
  cv(4470, 26.7, 2, 0.3),
  c(4511, 4.5, 4, { look: 'flashcam', fx: ['bloom', 'bslice:2:140'] }),
  cv(4453, 7.4, 2, 0.6, { look: 'flashcam' }),
  cv(4459, 5.7, 2, 0.4),
  c(4506, 2.6, 4, { pulse: 0.06, fx: ['brgb:14'], tx: { k: 'tear', f: 6 } }),
  cv(4512, 11.4, 2, 0.5, { look: 'hot' }),
  cv(4470, 13.3, 2, 0.5),
  { type: 'split', len: 4, look: 'club', tx: { k: 'zoom', f: 6 }, panels: [{ src: F(4505), in: 6.0 }, { src: F(4459), in: 7.0 }, { src: F(4512), in: 2.4 }] },
  c(4511, 6.3, 2, { look: 'hot' }),
  cv(4459, 31.3, 2, 0.5, { look: 'hot' }),
  c(4506, 7.2, 2, { fx: ['echo:4:0.4'] }),
  // затухание: длинные планы, шлейфы
  cv(4505, 26.0, 4, 0.4, { fx: ['lag'], tx: { k: 'slice', f: 8 } }),
  cv(4470, 20.0, 4, 0.6, { look: 'warm', fx: ['ghost:3'] }),
  c(4511, 1.8, 4, { look: 'warm', fx: ['ghost:3'] }),
  cv(4466, 2.0, 4, 0.5, { look: 'warm', fx: ['lag:90'] }),
  { ...cv(4459, 26.0, 4, 0.5, { look: 'warm', fx: ['lag'] }), type3: [T('САМАЯ ЛУЧШАЯ КОМПАНИЯ', { font: 'impact', size: 120, color: 'white', rgb: 4, fromB: 1 })] },
]);

sec('end', 3, [
  { type: 'noise', len: 0.5 },
  { type: 'black', len: 2.5, type3: [T('NO SIGNAL', { font: 'lucon', size: 40, color: 'white', fromB: 0.5, toB: 2, anim: 'flick' })] },
]);

// проверка длин и сборка
const segments = [];
let total = 0;
for (const s of sections) {
  const sum = s.segs.reduce((a, x) => a + x.len, 0);
  if (Math.abs(sum - s.beats) > 1e-6) throw new Error(`Секция ${s.name}: ${sum} долей вместо ${s.beats}`);
  segments.push({ section: s.name }, ...s.segs);
  total += sum;
}
const edl = {
  name: 'cut-03',
  sourceDir: '../../content/barcelona',
  size: [1920, 1080],
  fps: 30,
  bpm: 143,
  seed: 3,
  music: { file: '../../content/barcelona/109-the_prodigy-worlds_on_fire.mp3', phase: 0.01, gain: 0.85, fadeOutBeats: 16 },
  globalGrain: 4,
  segments,
};
writeFileSync(join(HERE, 'cut-03.json'), JSON.stringify(edl, null, 1));
console.log(`cut-03: ${segments.filter((x) => !x.section).length} кусков, ${total} долей = ${(total * BEAT).toFixed(1)} с`);
