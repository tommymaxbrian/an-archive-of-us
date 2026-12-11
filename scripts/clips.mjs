// Видеонарезки мест на карте (просьба автора 2026-12-11): content/media/clips/<место>/ — готовый смонтированный ролик
// (имя папки = id нарезки из content/archive/game.json → cuts: barcelona, fatalist, indiana, marina…).
// Ролик → static/media/videos/clips/<место>.mp4 (H.264, короткая сторона 720px, звук AAC) + обложка,
// список — src/lib/archive/clips.generated.json. Новый ролик в папке → подхватится при сборке. Если роликов в папке
// несколько — идут подряд по имени (parts). Чилл (2026-12-11) — из content/media/chill/: два видео подряд, потом пруд.
// Битые / недокопированные файлы пропускаются (пишутся в отчёт). Без ffmpeg — ничего не делает и оставляет прежний список.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const ROOT = path.resolve(import.meta.dirname, '..');
const SRC = path.join(ROOT, 'content/media/clips');
const OUT = path.join(ROOT, 'static/media/videos/clips');
const LIST = path.join(ROOT, 'src/lib/archive/clips.generated.json');
const VIDEO = /\.(mov|mp4|m4v)$/i;
const hasFF = spawnSync('ffmpeg', ['-version']).status === 0;
const fresh = (src, out) => fs.existsSync(out) && fs.statSync(out).mtimeMs >= fs.statSync(src).mtimeMs;
const ff = (args) => spawnSync('ffmpeg', ['-v', 'error', '-y', ...args], { stdio: ['ignore', 'ignore', 'pipe'] });
const old = fs.existsSync(LIST) ? JSON.parse(fs.readFileSync(LIST, 'utf8')) : {};

const list = {};
const skipped = [];
// место → папка с роликами: content/media/clips/<место>/ и отдельные папки-источники
const where = {};
if (fs.existsSync(SRC)) for (const d of fs.readdirSync(SRC)) if (fs.statSync(path.join(SRC, d)).isDirectory()) where[d] = path.join(SRC, d);
// [папка, какие файлы] — чилл: все видео подряд; начало: только clip.* из папки яхты (видео первого эпизода «начала»)
const EXTRA = { chill: ['content/media/chill', VIDEO], 'start-yacht': ['content/media/yacht', /^clip\.(mov|mp4|m4v)$/i] };
const only = {};
for (const [id, [d, re]] of Object.entries(EXTRA))
	if (fs.existsSync(path.join(ROOT, d))) {
		where[id] = path.join(ROOT, d);
		only[id] = re;
	}
// без ffmpeg или без исходников (сборка на GitHub — content/media не в git) — прежний список, собранный на этом компьютере
if (!hasFF || !fs.existsSync(path.join(ROOT, 'content/media'))) Object.assign(list, old);
else
	for (const id of Object.keys(where).sort()) {
		const files = fs
			.readdirSync(where[id])
			.filter((x) => VIDEO.test(x) && (only[id] ?? VIDEO).test(x) && !/\(\d+\)/.test(x))
			.sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
		const key = id.replace(/[^\w-]+/g, '_');
		const parts = [];
		for (const [i, f] of files.entries()) {
			const src = path.join(where[id], f);
			const name = files.length > 1 ? key + '-' + (i + 1) : key;
			fs.mkdirSync(OUT, { recursive: true });
			const out = path.join(OUT, name + '.mp4');
			const poster = path.join(OUT, name + '.poster.jpg');
			if (!fresh(src, out)) {
				const r = ff(['-i', src, '-map', '0:v:0', '-map', '0:a:0?', '-vf', "scale='if(gt(iw,ih),-2,720)':'if(gt(iw,ih),720,-2)',fps=30", '-c:v', 'libx264', '-preset', 'medium', '-crf', '26', '-maxrate', '2000k', '-bufsize', '4000k', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '128k', '-ac', '2', '-movflags', '+faststart', out]);
				if (r.status !== 0) {
					skipped.push(id + '/' + f);
					fs.rmSync(out, { force: true });
					continue;
				}
			}
			if (!fresh(out, poster)) ff(['-ss', '1', '-i', out, '-frames:v', '1', '-q:v', '5', poster]);
			parts.push({ src: `media/videos/clips/${name}.mp4`, poster: `media/videos/clips/${name}.poster.jpg`, from: f });
		}
		if (parts.length) list[id] = { ...parts[0], parts };
	}
const text = JSON.stringify(list, null, '\t') + '\n';
if (!fs.existsSync(LIST) || fs.readFileSync(LIST, 'utf8') !== text) fs.writeFileSync(LIST, text);
console.log(`clips: ${Object.keys(list).join(', ') || 'нет роликов'}${skipped.length ? '; пропущены: ' + skipped.join(', ') : ''}${hasFF ? '' : ' (ffmpeg не найден — список прежний)'}`);
