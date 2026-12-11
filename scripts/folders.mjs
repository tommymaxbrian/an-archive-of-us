// Папки-источники для папок архива (просьба автора 2026-12-10): content/media/<id>/ → static/media/folders/<id>/.
// id = ключ папки из content/archive/folders.json с "media": true (yacht, indiana, fatalist…). Новый файл в папке → появится в архиве после перезапуска/сборки.
// Фото (HEIC/JPG/PNG/WEBP) → JPG до 1600px; видео (MOV/MP4) → MP4 (H.264, короткая сторона 540px) + кадр-обложка.
// Копии «(2)» и битые файлы пропускаются. Уже сжатое не пересжимается (сравнение времени изменения).
// Без ffmpeg — ничего не делает и оставляет прежний список (сайт работает на том, что уже лежит в static/).
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const ROOT = path.resolve(import.meta.dirname, '..');
const SRC = path.join(ROOT, 'content/media');
const OUT = path.join(ROOT, 'static/media/folders');
const LIST = path.join(ROOT, 'src/lib/archive/folders.generated.json');
// только папки с media: true (автор сама решает, чьи материалы показать и опубликовать)
const all = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/archive/folders.json'), 'utf8')).folders;
const ids = Object.keys(all).filter((k) => all[k].media);

const PHOTO = /\.(heic|jpe?g|png|webp)$/i;
const VIDEO = /\.(mov|mp4|m4v)$/i;
const ff = (args) => spawnSync('ffmpeg', ['-v', 'error', '-y', ...args], { stdio: ['ignore', 'ignore', 'pipe'] });
const hasFF = spawnSync('ffmpeg', ['-version']).status === 0;
const fresh = (src, out) => fs.existsSync(out) && fs.statSync(out).mtimeMs >= fs.statSync(src).mtimeMs;

const old = fs.existsSync(LIST) ? JSON.parse(fs.readFileSync(LIST, 'utf8')) : {};
const list = {};
const skipped = [];
for (const id of ids) {
	// dir — имя папки на компьютере, если оно не совпадает с ключом ("la ruta", "gang bang", "lesbian")
	const dir = path.join(SRC, all[id].dir ?? id);
	// исходников нет (сборка на GitHub — content/media не в git) — оставляем то, что уже собрано на этом компьютере
	if (!hasFF || !fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) {
		if (old[id]) list[id] = old[id];
		continue;
	}
	const files = fs
		.readdirSync(dir)
		// clip.* — ролик-видеоряд (играет в начале / на карте), в галерею папки не идёт
		.filter((f) => !/\(\d+\)/.test(f) && !/^clip\./i.test(f) && (PHOTO.test(f) || VIDEO.test(f)))
		.sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
	fs.mkdirSync(path.join(OUT, id), { recursive: true });
	const items = [];
	for (const f of files) {
		const src = path.join(dir, f);
		const base = path.parse(f).name.replace(/[^\w-]+/g, '_');
		if (PHOTO.test(f)) {
			const out = path.join(OUT, id, base + '.jpg');
			// HEIC с iPhone — сетка плиток: берём собранную картинку (группу), иначе первый поток
			if (!fresh(src, out)) {
				let r = ff(['-i', src, '-filter_complex', "[0:g:0]scale='min(1600,iw)':-2[o]", '-map', '[o]', '-frames:v', '1', '-q:v', '4', out]);
				if (r.status !== 0) r = ff(['-i', src, '-vf', "scale='min(1600,iw)':-2", '-frames:v', '1', '-q:v', '4', out]);
				if (r.status !== 0) {
					skipped.push(id + '/' + f);
					fs.rmSync(out, { force: true });
					continue;
				}
			}
			items.push({ type: 'photo', src: `media/folders/${id}/${base}.jpg` });
		} else {
			const out = path.join(OUT, id, base + '.mp4');
			const poster = path.join(OUT, id, base + '.poster.jpg');
			if (!fresh(src, out)) {
				const r = ff(['-i', src, '-vf', "scale='if(gt(iw,ih),-2,540)':'if(gt(iw,ih),540,-2)',fps=30", '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '28', '-maxrate', '1500k', '-bufsize', '3000k', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '96k', '-ac', '2', '-movflags', '+faststart', out]);
				if (r.status !== 0) {
					skipped.push(id + '/' + f);
					fs.rmSync(out, { force: true });
					continue;
				}
			}
			if (!fresh(out, poster)) ff(['-ss', '0.5', '-i', out, '-frames:v', '1', '-vf', "scale='min(960,iw)':-2", '-q:v', '5', poster]);
			items.push({ type: 'video', src: `media/folders/${id}/${base}.mp4`, poster: `media/folders/${id}/${base}.poster.jpg` });
		}
	}
	if (items.length) list[id] = items;
}
const text = JSON.stringify(list, null, '\t') + '\n';
if (!fs.existsSync(LIST) || fs.readFileSync(LIST, 'utf8') !== text) fs.writeFileSync(LIST, text);
const n = Object.values(list).reduce((a, b) => a + b.length, 0);
console.log(`folders: ${Object.keys(list).length} папок, ${n} файлов${skipped.length ? '; пропущены (битые/не читаются): ' + skipped.join(', ') : ''}${hasFF ? '' : ' (ffmpeg не найден — список прежний)'}`);
