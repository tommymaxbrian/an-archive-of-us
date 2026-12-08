/**
 * ГОТОВЫЕ СТРАНИЦЫ ИЗ ДРУГИХ ПРОЕКТОВ — подключение при сборке, «точь-в-точь».
 * Каждая страница лежит в личной папке (не в git), копируется как есть (1:1, ничего не меняя)
 * в static/media/<куда>/. Флаги «есть / нет» — в src/lib/archive/embeds.generated.json.
 * Публикация (решение автора 2026-12-08): копии в static/media/ и флаги — в git. Нет папки-источника
 * (сборка на GitHub) — копия из git остаётся и показывается; нет ни папки, ни копии — кнопка не появится.
 *
 *  room — панорама комнаты 360° (komnata_360), иконка на столе
 *  ring — 3D-презентация кольца «tausend seelen», открывается кнопкой подарка в финале
 */
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const EMBEDS = {
	room: { src: 'content/panorama/komnata-360/web', out: 'static/media/room-360' },
	ring: { src: 'content/ring/tausend-seelen/web', out: 'static/media/tausend-seelen' }
};
const FLAG = path.join(root, 'src/lib/archive/embeds.generated.json');

/** Скопировать только изменившиеся файлы, лишние в OUT убрать; вернуть число файлов */
function sync(SRC, OUT) {
	const want = new Set();
	const walk = (dir) => {
		for (const d of fs.readdirSync(dir, { withFileTypes: true })) {
			const from = path.join(dir, d.name);
			if (d.isDirectory()) walk(from);
			else {
				const rel = path.relative(SRC, from);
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
	return want.size;
}

const flags = {};
for (const [id, e] of Object.entries(EMBEDS)) {
	const SRC = path.join(root, e.src);
	const OUT = path.join(root, e.out);
	if (fs.existsSync(path.join(SRC, 'index.html'))) {
		flags[id] = true;
		console.log(`[embeds] ${id}: подключено ${sync(SRC, OUT)} файл(ов) → ${e.out}`);
	} else {
		flags[id] = fs.existsSync(path.join(OUT, 'index.html'));
		console.log(`[embeds] ${id}: папки ${e.src} нет — ${flags[id] ? 'беру опубликованную копию' : 'не показывается'}`);
	}
}

const json = JSON.stringify({ $comment: 'Создаётся автоматически scripts/embeds.mjs — не редактировать.', ...flags }, null, '\t') + '\n';
if (!fs.existsSync(FLAG) || fs.readFileSync(FLAG, 'utf8') !== json) fs.writeFileSync(FLAG, json);
