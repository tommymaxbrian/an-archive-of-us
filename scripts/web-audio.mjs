/**
 * Веб-копия аудио для сайта: тяжёлые форматы без сжатия (FLAC, WAV) перекодируются в AAC 192 кбит/с (.m4a),
 * остальное копируется как есть. Исходник не меняется. Нужен ffmpeg (если его нет — копия как есть).
 * Какие исходники уже скопированы — в <папка>/.sources.json (размер|время файла), чтобы не перекодировать заново.
 * Используют scripts/tapes.mjs (кассеты радио) и scripts/mindmaze.mjs (музыка THE MIND MAZE).
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const LOSSLESS = new Set(['.flac', '.wav']);
let ffmpeg = null;
function hasFfmpeg() {
	if (ffmpeg === null) {
		try {
			execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' });
			ffmpeg = true;
		} catch {
			ffmpeg = false;
		}
	}
	return ffmpeg;
}

/** Журнал «какой исходник лежит в каком файле» для папки OUT */
export function sources(OUT) {
	const file = path.join(OUT, '.sources.json');
	let map = {};
	try {
		map = JSON.parse(fs.readFileSync(file, 'utf8'));
	} catch {
		/* ещё нет */
	}
	return {
		map,
		save() {
			fs.mkdirSync(OUT, { recursive: true });
			const json = JSON.stringify(map, null, '\t') + '\n';
			if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== json) fs.writeFileSync(file, json);
		}
	};
}

/**
 * Положить веб-копию `from` в OUT под именем `<base>.<расширение>`; вернуть имя файла.
 * rel — путь внутри OUT (например, «retro/01»), log — куда писать.
 */
export function webCopy(from, OUT, rel, journal, log = console.log) {
	const ext = path.extname(from).toLowerCase();
	const st = fs.statSync(from);
	const key = `${st.size}|${Math.round(st.mtimeMs)}`;
	if (LOSSLESS.has(ext) && hasFfmpeg()) {
		const outRel = rel + '.m4a';
		const to = path.join(OUT, outRel);
		if (journal.map[outRel] === key && fs.existsSync(to)) return outRel;
		fs.mkdirSync(path.dirname(to), { recursive: true });
		try {
			log(`сжимаю для сайта: ${path.basename(from)} → ${outRel}`);
			execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', from, '-vn', '-map_metadata', '-1', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', to], { stdio: 'ignore' });
			journal.map[outRel] = key;
			return outRel;
		} catch {
			// не получилось (битый файл и т. п.) — кладём как есть
			fs.rmSync(to, { force: true });
			log(`не удалось сжать, копирую как есть: ${path.basename(from)}`);
		}
	}
	const outRel = rel + ext;
	const to = path.join(OUT, outRel);
	if (journal.map[outRel] === key && fs.existsSync(to)) return outRel;
	fs.mkdirSync(path.dirname(to), { recursive: true });
	fs.copyFileSync(from, to);
	journal.map[outRel] = key;
	return outRel;
}
