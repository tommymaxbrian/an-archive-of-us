/**
 * СБОРЩИК КАССЕТ. Запускается сам перед `npm run dev`, `build` и `check`.
 *
 * Каждая папка в content/radio/playlist/ — одна кассета:
 *   название кассеты = название папки, треки = аудиофайлы в ней (по алфавиту, с учётом чисел).
 * Скрипт:
 *   1) находит папки и треки, пропускает пустые папки и неподдерживаемые файлы (пишет об этом);
 *   2) копирует треки в static/media/tapes/<кассета>/01.flac … (простые латинские имена для адресов);
 *   3) пишет список src/lib/archive/tapes.generated.json — его читает радио.
 * Какие папки подключены — content/radio/cassettes.json (поле "only"). Код менять не нужно.
 *
 * Пути можно подменить переменными окружения (так делает автотест):
 *   TAPES_SRC, TAPES_CONFIG, TAPES_OUT, TAPES_MANIFEST
 */
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const SRC = process.env.TAPES_SRC ?? path.join(root, 'content/radio/playlist');
const CONFIG = process.env.TAPES_CONFIG ?? path.join(root, 'content/radio/cassettes.json');
const OUT = process.env.TAPES_OUT ?? path.join(root, 'static/media/tapes');
const MANIFEST = process.env.TAPES_MANIFEST ?? path.join(root, 'src/lib/archive/tapes.generated.json');
const URL_PREFIX = 'media/tapes';

// форматы, которые играют современные браузеры
const AUDIO = new Set(['.mp3', '.m4a', '.aac', '.ogg', '.oga', '.opus', '.flac', '.wav', '.webm']);

const log = (...a) => console.log('[tapes]', ...a);
const collator = new Intl.Collator('ru', { numeric: true, sensitivity: 'base' });

function readConfig() {
	try {
		return JSON.parse(fs.readFileSync(CONFIG, 'utf8'));
	} catch {
		return {};
	}
}

/** «2k17 russian party» → «2k17-russian-party»; кириллица и пр. → tape-<n> */
function slugify(name, used) {
	let s = name
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '');
	if (s.replace(/-/g, '').length < 2) s = 'tape';
	let out = s;
	for (let i = 2; used.has(out); i++) out = `${s}-${i}`;
	used.add(out);
	return out;
}

/** Название трека из имени файла: без расширения, номера в начале и приписок сайтов-скачивалок */
export function titleFromFile(file) {
	let t = path.parse(file).name;
	t = t.replace(/\s*\((?:[^()]*\.(?:net|com|ru|org|io))\)\s*/gi, ' ');
	t = t.replace(/^\s*\d{1,3}(?:[\s\-–—._)]+)(?=\S)/, '');
	t = t
		.replace(/_/g, ' ')
		.replace(/\s+/g, ' ')
		.replace(/\s+([.,!?)])/g, '$1')
		.replace(/\(\s+/g, '(')
		.trim();
	return t || path.parse(file).name;
}

function sameFile(a, b) {
	try {
		const sa = fs.statSync(a), sb = fs.statSync(b);
		return sa.size === sb.size && Math.abs(sa.mtimeMs - sb.mtimeMs) < 2000;
	} catch {
		return false;
	}
}

function main() {
	const cfg = readConfig();
	const only = Array.isArray(cfg.only) && cfg.only.length ? new Set(cfg.only) : null;
	const tapes = [];
	const keep = new Set(); // файлы в OUT, которые нужны

	const folders = fs.existsSync(SRC)
		? fs
				.readdirSync(SRC, { withFileTypes: true })
				.filter((d) => d.isDirectory() && !d.name.startsWith('.'))
				.map((d) => d.name)
				.sort(collator.compare)
		: [];
	if (!folders.length) log('папок с кассетами нет:', path.relative(root, SRC) || SRC);

	const used = new Set();
	for (const name of folders) {
		if (only && !only.has(name)) continue;
		const dir = path.join(SRC, name);
		const files = fs
			.readdirSync(dir, { withFileTypes: true })
			.filter((f) => f.isFile() && !f.name.startsWith('.'))
			.map((f) => f.name)
			.sort(collator.compare);
		const audio = files.filter((f) => AUDIO.has(path.extname(f).toLowerCase()));
		for (const f of files) if (!audio.includes(f)) log(`«${name}»: пропущен файл не-аудио — ${f}`);
		if (!audio.length) {
			log(`«${name}»: пустая кассета — пропущена`);
			continue;
		}
		const id = slugify(name, used);
		fs.mkdirSync(path.join(OUT, id), { recursive: true });
		const tracks = audio.map((f, i) => {
			const out = `${String(i + 1).padStart(2, '0')}${path.extname(f).toLowerCase()}`;
			const from = path.join(dir, f), to = path.join(OUT, id, out);
			if (!sameFile(from, to)) {
				fs.copyFileSync(from, to);
				const st = fs.statSync(from);
				fs.utimesSync(to, st.atime, st.mtime);
			}
			keep.add(path.join(id, out));
			return { title: titleFromFile(f), src: `${URL_PREFIX}/${id}/${out}` };
		});
		tapes.push({ id, name, tracks });
		log(`«${name}»: ${tracks.length} трек(ов)`);
	}

	// убираем из static/media/tapes то, чего больше нет в папках
	if (fs.existsSync(OUT)) {
		for (const d of fs.readdirSync(OUT, { withFileTypes: true })) {
			const p = path.join(OUT, d.name);
			if (d.isDirectory()) {
				for (const f of fs.readdirSync(p)) if (!keep.has(path.join(d.name, f))) fs.rmSync(path.join(p, f));
				if (!fs.readdirSync(p).length) fs.rmdirSync(p);
			}
		}
	}

	const json = JSON.stringify({ $comment: 'Создаётся автоматически скриптом scripts/tapes.mjs — не редактировать.', tapes }, null, '\t') + '\n';
	fs.mkdirSync(path.dirname(MANIFEST), { recursive: true });
	if (!fs.existsSync(MANIFEST) || fs.readFileSync(MANIFEST, 'utf8') !== json) fs.writeFileSync(MANIFEST, json);
	log(`готово: ${tapes.length} кассет(а)`);
}

main();
