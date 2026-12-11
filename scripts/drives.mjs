// Звук поездок с Алиной (просьба автора 2026-12-11): content/media/alina/ — видео из машины, их звук играет фоном в поездке.
// Файл, имя которого начинается с начала id поездки (barc → barcelona), идёт в эту поездку; остальные — по порядку
// в поездки без своего файла (game.json → drives). Видео не публикуется — только звуковая дорожка (AAC, выровненная громкость)
// → static/media/drives/<id>.m4a + src/lib/archive/drives.generated.json. Новый файл в папке → подхватится при сборке.
// Без ffmpeg — ничего не делает и оставляет прежний список.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const ROOT = path.resolve(import.meta.dirname, '..');
const SRC = path.join(ROOT, 'content/media/alina');
const OUT = path.join(ROOT, 'static/media/drives');
const LIST = path.join(ROOT, 'src/lib/archive/drives.generated.json');
const drives = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/archive/game.json'), 'utf8')).drives.map((d) => d.id);

const MEDIA = /\.(mov|mp4|m4v|m4a|mp3|wav)$/i;
const hasFF = spawnSync('ffmpeg', ['-version']).status === 0;
const fresh = (src, out) => fs.existsSync(out) && fs.statSync(out).mtimeMs >= fs.statSync(src).mtimeMs;
const old = fs.existsSync(LIST) ? JSON.parse(fs.readFileSync(LIST, 'utf8')) : {};

const files = fs.existsSync(SRC)
	? fs.readdirSync(SRC).filter((f) => MEDIA.test(f) && !/\(\d+\)/.test(f)).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))
	: [];
// 1) по имени файла, 2) остальные — по порядку в свободные поездки
const pick = {};
const rest = [];
for (const f of files) {
	const n = f.toLowerCase();
	const d = drives.find((id) => !pick[id] && (n.startsWith(id.slice(0, 4)) || n.includes(id)));
	if (d) pick[d] = f;
	else rest.push(f);
}
for (const id of drives) if (!pick[id] && rest.length) pick[id] = rest.shift();

const list = {};
const skipped = [];
// без ffmpeg или без исходников (сборка на GitHub — content/media не в git) — прежний список
if (!hasFF || !fs.existsSync(SRC)) Object.assign(list, old);
else {
	fs.mkdirSync(OUT, { recursive: true });
	for (const [id, f] of Object.entries(pick)) {
		const src = path.join(SRC, f);
		const out = path.join(OUT, id + '.m4a');
		if (!fresh(src, out)) {
			// первая звуковая дорожка (у iPhone их бывает две), громкость выровнена, без картинки
			const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', src, '-map', '0:a:0', '-vn', '-af', 'loudnorm=I=-18:TP=-2:LRA=11', '-c:a', 'aac', '-b:a', '128k', '-ac', '2', '-movflags', '+faststart', out], { stdio: ['ignore', 'ignore', 'pipe'] });
			if (r.status !== 0) {
				skipped.push(f);
				fs.rmSync(out, { force: true });
				continue;
			}
		}
		list[id] = { src: `media/drives/${id}.m4a`, from: f };
	}
}
const text = JSON.stringify(list, null, '\t') + '\n';
if (!fs.existsSync(LIST) || fs.readFileSync(LIST, 'utf8') !== text) fs.writeFileSync(LIST, text);
console.log(`drives: звук для ${Object.keys(list).length} поездок (${Object.entries(list).map(([k, v]) => k + ' ← ' + v.from).join(', ') || 'нет файлов'})${skipped.length ? '; пропущены: ' + skipped.join(', ') : ''}${hasFF ? '' : ' (ffmpeg не найден — список прежний)'}`);
