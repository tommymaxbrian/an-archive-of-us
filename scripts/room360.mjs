/**
 * ПАНОРАМА КОМНАТЫ 360° (komnata_360) — подключение при сборке.
 * Источник: content/panorama/komnata-360/web/ (личная папка, не в git).
 * Копирует её как есть (1:1, ничего не меняя) в static/media/room-360/ (тоже не в git)
 * и пишет флаг src/lib/archive/room360.generated.json — есть панорама или нет.
 * Нет папки (например, при сборке на GitHub) — иконки на столе просто не будет.
 */
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const SRC = path.join(root, 'content/panorama/komnata-360/web');
const OUT = path.join(root, 'static/media/room-360');
const FLAG = path.join(root, 'src/lib/archive/room360.generated.json');

const available = fs.existsSync(path.join(SRC, 'index.html'));

if (available) {
	// копируем только изменившиеся файлы, лишнее убираем
	const want = new Set();
	const walk = (dir) => {
		for (const d of fs.readdirSync(dir, { withFileTypes: true })) {
			const from = path.join(dir, d.name);
			const rel = path.relative(SRC, from);
			if (d.isDirectory()) walk(from);
			else {
				want.add(rel);
				const to = path.join(OUT, rel);
				const a = fs.statSync(from);
				const b = fs.existsSync(to) ? fs.statSync(to) : null;
				if (!b || b.size !== a.size || b.mtimeMs < a.mtimeMs) {
					fs.mkdirSync(path.dirname(to), { recursive: true });
					fs.copyFileSync(from, to);
				}
			}
		}
	};
	walk(SRC);
	const clean = (dir) => {
		for (const d of fs.readdirSync(dir, { withFileTypes: true })) {
			const p = path.join(dir, d.name);
			if (d.isDirectory()) {
				clean(p);
				if (!fs.readdirSync(p).length) fs.rmdirSync(p);
			} else if (!want.has(path.relative(OUT, p))) fs.rmSync(p);
		}
	};
	clean(OUT);
	console.log(`[room360] панорама подключена: ${want.size} файл(ов)`);
} else {
	if (fs.existsSync(OUT)) fs.rmSync(OUT, { recursive: true, force: true });
	console.log('[room360] папки content/panorama/komnata-360/web нет — иконка панорамы скрыта');
}

const json = JSON.stringify({ $comment: 'Создаётся автоматически scripts/room360.mjs — не редактировать.', available }, null, '\t') + '\n';
if (!fs.existsSync(FLAG) || fs.readFileSync(FLAG, 'utf8') !== json) fs.writeFileSync(FLAG, json);
