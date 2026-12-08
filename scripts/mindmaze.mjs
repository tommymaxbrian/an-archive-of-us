/**
 * МУЗЫКА ИГРЫ THE MIND MAZE. Запускается сама перед `npm run dev`, `build` и `check`.
 *
 * Папка-источник content/loki/: аудиофайлы, номер в начале имени = номер акта (01 … 04).
 * Скрипт копирует их БЕЗ ИЗМЕНЕНИЙ в static/media/mind-maze/01.flac … и пишет список
 * src/lib/games/mind-maze/music.generated.json — его читает игра.
 * Нет папки или файлов — пишет пустой список: игра работает, просто без музыки.
 * Не публикуется (как радио): папки в .gitignore.
 */
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const SRC = process.env.MM_SRC ?? path.join(root, 'content/loki');
const OUT = path.join(root, 'static/media/mind-maze');
const MANIFEST = path.join(root, 'src/lib/games/mind-maze/music.generated.json');
const AUDIO = new Set(['.mp3', '.m4a', '.aac', '.ogg', '.opus', '.flac', '.wav', '.webm']);
const log = (...a) => console.log('[mind-maze]', ...a);
const collator = new Intl.Collator('ru', { numeric: true, sensitivity: 'base' });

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
	const out = `${String(i + 1).padStart(2, '0')}${path.extname(f).toLowerCase()}`;
	const from = path.join(SRC, f);
	const to = path.join(OUT, out);
	fs.mkdirSync(OUT, { recursive: true });
	const a = fs.statSync(from);
	const same = fs.existsSync(to) && fs.statSync(to).size === a.size && Math.abs(fs.statSync(to).mtimeMs - a.mtimeMs) < 2000;
	if (!same) {
		fs.copyFileSync(from, to);
		fs.utimesSync(to, a.atime, a.mtime);
	}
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
if (fs.existsSync(OUT)) for (const f of fs.readdirSync(OUT)) if (!keep.has(f)) fs.rmSync(path.join(OUT, f));

const json = JSON.stringify({ $comment: 'Создаётся автоматически скриптом scripts/mindmaze.mjs — не редактировать.', tracks }, null, '\t') + '\n';
fs.mkdirSync(path.dirname(MANIFEST), { recursive: true });
if (!fs.existsSync(MANIFEST) || fs.readFileSync(MANIFEST, 'utf8') !== json) fs.writeFileSync(MANIFEST, json);
log(`готово: ${tracks.length} трек(а)`);
