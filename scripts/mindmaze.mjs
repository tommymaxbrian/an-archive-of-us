/**
 * МУЗЫКА ИГРЫ THE MIND MAZE. Запускается сама перед `npm run dev`, `build` и `check`.
 *
 * Папка-источник content/loki/: аудиофайлы, номер в начале имени = номер акта (01 … 04).
 * Скрипт кладёт веб-копии в static/media/mind-maze/01.m4a … (FLAC/WAV сжимаются в AAC 192 кбит/с —
 * scripts/web-audio.mjs) и пишет список src/lib/games/mind-maze/music.generated.json — его читает игра.
 * Публикация (решение автора 2026-12-08): веб-копии и список — в git, папка content/loki — нет.
 * Нет папки (сборка на GitHub) — ничего не трогаем, игра берёт копии из git.
 */
import fs from 'node:fs';
import path from 'node:path';
import { sources, webCopy } from './web-audio.mjs';

const root = path.resolve(import.meta.dirname, '..');
const SRC = process.env.MM_SRC ?? path.join(root, 'content/loki');
const OUT = path.join(root, 'static/media/mind-maze');
const MANIFEST = path.join(root, 'src/lib/games/mind-maze/music.generated.json');
const AUDIO = new Set(['.mp3', '.m4a', '.aac', '.ogg', '.opus', '.flac', '.wav', '.webm']);
const log = (...a) => console.log('[mind-maze]', ...a);
const collator = new Intl.Collator('ru', { numeric: true, sensitivity: 'base' });

if (!fs.existsSync(SRC)) {
	log('папки-источника нет — оставляю опубликованную музыку как есть:', path.relative(root, SRC));
	process.exit(0);
}
const journal = sources(OUT);
const files = fs.existsSync(SRC)
	? fs
			.readdirSync(SRC, { withFileTypes: true })
			.filter((f) => f.isFile() && AUDIO.has(path.extname(f.name).toLowerCase()))
			.map((f) => f.name)
			.sort(collator.compare)
	: [];
if (!files.length) log('музыки нет — игра будет без неё:', path.relative(root, SRC));

const keep = new Set();
const tracks = files.slice(0, 4).map((f, i) => {
	const from = path.join(SRC, f);
	const out = webCopy(from, OUT, String(i + 1).padStart(2, '0'), journal, log);
	keep.add(out);
	// название без номера и приписок сайтов-нарезалок
	const title = path
		.parse(f)
		.name.replace(/\s*\((?:[^()]*\.(?:net|com|ru|org|io))\)\s*/gi, ' ')
		.replace(/^\s*(?:\d{1,3}[\s\-–—._)]+){1,2}/, '')
		.trim();
	return { id: `mind-maze-${i + 1}`, title, src: `media/mind-maze/${out}` };
});
if (files.length > 4) log('лишние файлы пропущены (нужно 4):', files.slice(4).join(', '));
keep.add('.sources.json');
if (fs.existsSync(OUT)) for (const f of fs.readdirSync(OUT)) if (!keep.has(f)) fs.rmSync(path.join(OUT, f));
for (const k of Object.keys(journal.map)) if (!keep.has(k)) delete journal.map[k];
journal.save();

const json = JSON.stringify({ $comment: 'Создаётся автоматически скриптом scripts/mindmaze.mjs — не редактировать.', tracks }, null, '\t') + '\n';
fs.mkdirSync(path.dirname(MANIFEST), { recursive: true });
if (!fs.existsSync(MANIFEST) || fs.readFileSync(MANIFEST, 'utf8') !== json) fs.writeFileSync(MANIFEST, json);
log(`готово: ${tracks.length} трек(а)`);
