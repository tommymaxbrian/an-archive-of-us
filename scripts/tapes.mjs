/**
 * СБОРЩИК КАССЕТ. Запускается сам перед `npm run dev`, `build` и `check`.
 *
 * Каждая папка в content/radio/playlist/ — одна кассета:
 *   название кассеты = название папки, треки = аудиофайлы в ней (по алфавиту, с учётом чисел).
 * Скрипт:
 *   1) находит папки и треки, пропускает пустые папки и неподдерживаемые файлы (пишет об этом);
 *   2) кладёт веб-копии треков в static/media/tapes/<кассета>/01.m4a … (простые латинские имена для адресов;
 *      FLAC/WAV сжимаются в AAC 192 кбит/с — scripts/web-audio.mjs, иначе сайт не влезает в лимит GitHub Pages);
 *   3) пишет список src/lib/archive/tapes.generated.json — его читает радио.
 * Какие папки подключены — content/radio/cassettes.json (поле "only"). Код менять не нужно.
 *
 * Публикация (решение автора 2026-12-08): веб-копии и список лежат в git, а сами папки-источники — нет.
 * Поэтому если папки content/radio/playlist нет (сборка на GitHub), скрипт ничего не трогает — сайт берёт копии из git.
 *
 * Пути можно подменить переменными окружения (так делает автотест):
 *   TAPES_SRC, TAPES_CONFIG, TAPES_OUT, TAPES_MANIFEST; TAPES_NO_MEASURE=1 — не измерять громкость.
 *
 * Громкость: каждый трек измеряется (scripts/loudness.mjs, результат кэшируется в playlist/.loudness.json),
 * громкие треки приглушаются до общего уровня (cassettes.json → loudnessTarget, LUFS). Тихие не усиливаются:
 * браузерный плеер не умеет громче 100%.
 */
import fs from 'node:fs';
import path from 'node:path';
import { measure } from './loudness.mjs';
import { sources, webCopy } from './web-audio.mjs';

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
	// номер трека, в т. ч. «диск-трек»: «03 », «1-03 - », «11-02 », «202. »
	t = t.replace(/^\s*(?:\d{1,3}[\s\-–—._)]+){1,2}(?=\S)/, '');
	// декоративные значки в начале: «☆ Lay All…»
	t = t.replace(/^[\s☆★♪♫♥♡•·*]+/, '');
	t = t
		.replace(/_/g, ' ')
		.replace(/\s+/g, ' ')
		.replace(/\s+([.,!?)])/g, '$1')
		.replace(/\(\s+/g, '(')
		.trim();
	return t || path.parse(file).name;
}

async function main() {
	const cfg = readConfig();
	const only = Array.isArray(cfg.only) && cfg.only.length ? new Set(cfg.only) : null;
	const tapes = [];
	const keep = new Set(); // файлы в OUT, которые нужны
	if (!fs.existsSync(SRC)) {
		log('папки-источника нет — оставляю опубликованные кассеты как есть:', path.relative(root, SRC) || SRC);
		return;
	}
	const journal = sources(OUT);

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
			const from = path.join(dir, f);
			const rel = webCopy(from, OUT, `${id}/${String(i + 1).padStart(2, '0')}`, journal, log);
			keep.add(path.join(...rel.split('/')));
			return { title: titleFromFile(f), src: `${URL_PREFIX}/${rel}`, file: from };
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
	for (const k of Object.keys(journal.map)) if (!keep.has(path.join(...k.split('/')))) delete journal.map[k];
	journal.save();

	// выравнивание громкости
	const target = typeof cfg.loudnessTarget === 'number' ? cfg.loudnessTarget : -14;
	const cacheFile = path.join(SRC, '.loudness.json');
	let cache = {};
	try {
		cache = JSON.parse(fs.readFileSync(cacheFile, 'utf8'));
	} catch {
		/* кэша ещё нет */
	}
	const keyOf = (file) => {
		const st = fs.statSync(file);
		return `${path.relative(SRC, file).replaceAll('\\', '/')}|${st.size}|${Math.round(st.mtimeMs)}`;
	};
	const all = tapes.flatMap((t) => t.tracks);
	const todo = process.env.TAPES_NO_MEASURE ? [] : all.filter((t) => !(keyOf(t.file) in cache)).map((t) => t.file);
	if (todo.length) {
		log(`измеряю громкость: ${todo.length} трек(ов)…`);
		const res = await measure(todo);
		for (const [file, r] of Object.entries(res)) if (r) cache[keyOf(file)] = r;
		// в кэше оставляем только существующие файлы
		const live = new Set(all.map((t) => keyOf(t.file)));
		for (const k of Object.keys(cache)) if (!live.has(k)) delete cache[k];
		fs.writeFileSync(cacheFile, JSON.stringify(cache, null, '\t') + '\n');
	}
	for (const t of all) {
		const m = cache[keyOf(t.file)];
		if (m) {
			t.lufs = Math.round(m.lufs * 10) / 10;
			t.gain = Math.round(Math.min(1, 10 ** ((target - m.lufs) / 20)) * 1000) / 1000;
		} else if (!process.env.TAPES_NO_MEASURE) log(`громкость не измерена (будет как есть): ${path.relative(SRC, t.file)}`);
		delete t.file;
	}

	const json = JSON.stringify({ $comment: 'Создаётся автоматически скриптом scripts/tapes.mjs — не редактировать.', tapes }, null, '\t') + '\n';
	fs.mkdirSync(path.dirname(MANIFEST), { recursive: true });
	if (!fs.existsSync(MANIFEST) || fs.readFileSync(MANIFEST, 'utf8') !== json) fs.writeFileSync(MANIFEST, json);
	log(`готово: ${tapes.length} кассет(а)`);
}

// запускать только при прямом вызове (node scripts/tapes.mjs), а не при импорте из тестов
if (path.resolve(process.argv[1] ?? '') === import.meta.filename) await main();
