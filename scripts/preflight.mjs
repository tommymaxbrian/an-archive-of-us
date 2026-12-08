/**
 * ПРОВЕРКА ПЕРЕД ПУБЛИКАЦИЕЙ: npm run preflight
 * Печатает понятный отчёт: что подключено, что пока заглушка/демо, что станет публичным, какие вопросы открыты.
 * Ничего не меняет. Запускать перед каждой отправкой на GitHub (вместе с npm run check и npm test).
 */
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

const root = path.resolve(import.meta.dirname, '..');
const rel = (p) => path.relative(root, p).replaceAll('\\', '/');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const exists = (p) => fs.existsSync(path.join(root, p));
const AUDIO = new Set(['.mp3', '.m4a', '.aac', '.ogg', '.oga', '.opus', '.flac', '.wav', '.webm']);

const out = [];
let warns = 0;
const h = (t) => out.push('', `== ${t} ==`);
const ok = (t) => out.push(`  ✓ ${t}`);
const warn = (t) => {
	warns++;
	out.push(`  ! ${t}`);
};
const info = (t) => out.push(`    ${t}`);

function git(cmd) {
	try {
		return execSync(`git ${cmd}`, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
	} catch {
		return '';
	}
}

// 1. Папки-источники
h('Папки-источники (подключаются автоматически)');
const sources = exists('content/sources.json') ? JSON.parse(read('content/sources.json')).sources : [];
for (const s of sources) {
	if (!exists(s.path)) {
		warn(`${s.path} — папки нет (${s.what})`);
		continue;
	}
	const files = fs.readdirSync(path.join(root, s.path), { recursive: true }).filter((f) => fs.statSync(path.join(root, s.path, String(f))).isFile());
	ok(`${s.path} — ${files.length} файл(ов): ${s.what}${s.public === false ? ' [НЕ публикуется]' : s.public === 'copy' ? ' [публикуется веб-копия, папка — нет]' : ''}`);
}

// 2. Музыка радио
h('Радио: кассеты');
const PL = 'content/radio/playlist';
if (exists(PL)) {
	const cfg = exists('content/radio/cassettes.json') ? JSON.parse(read('content/radio/cassettes.json')) : {};
	const only = Array.isArray(cfg.only) && cfg.only.length ? cfg.only : null;
	const manifest = exists('src/lib/archive/tapes.generated.json') ? JSON.parse(read('src/lib/archive/tapes.generated.json')).tapes : [];
	const names = new Set(manifest.map((t) => t.name));
	for (const d of fs.readdirSync(path.join(root, PL), { withFileTypes: true }).filter((d) => d.isDirectory())) {
		const files = fs.readdirSync(path.join(root, PL, d.name));
		const audio = files.filter((f) => AUDIO.has(path.extname(f).toLowerCase()));
		const other = files.filter((f) => !audio.includes(f));
		if (!audio.length) warn(`«${d.name}» — пустая, на радио её нет`);
		else if (only && !only.includes(d.name)) warn(`«${d.name}» — ${audio.length} трек(ов), но НЕ подключена (список only в cassettes.json)`);
		else if (!names.has(d.name)) warn(`«${d.name}» — не попала в сборку: запустите npm run tapes`);
		else ok(`«${d.name}» — ${audio.length} трек(ов)`);
		const bad = audio.filter((f) => /videoplayback|^track\s*\d*\.|untitled|^audio\s*\d*\./i.test(f));
		if (bad.length) warn(`«${d.name}»: непонятные названия, на радио так и покажутся — ${bad.join(', ')}`);
		const m4a = audio.filter((f) => /\.(m4a|aac)$/i.test(f));
		if (m4a.length) info(`«${d.name}»: ${m4a.length} файл(ов) m4a — играют в Chrome/Edge/Safari; в автотестах не проверяются`);
		if (other.length) info(`«${d.name}»: пропущены не-аудио файлы — ${other.join(', ')}`);
	}
	if (git('check-ignore static/media/tapes')) warn('веб-копии кассет (static/media/tapes) в .gitignore — на сайте в интернете радио покажет «NO TAPES»');
	else ok('кассеты публикуются веб-копиями (static/media/tapes, D-031); сами папки — только на компьютере');
} else warn(`${PL} — папки нет, радио пустое`);

// 3. Заглушки в текстах
h('Тексты-заглушки [в квадратных скобках]');
const contentFiles = fs
	.readdirSync(path.join(root, 'content'), { recursive: true })
	.map(String)
	.filter((f) => f.endsWith('.json') && !f.includes('playlist'));
let total = 0;
for (const f of contentFiles) {
	const txt = read(path.join('content', f));
	const found = [...txt.matchAll(/"(?!\$comment)[^"]*?"\s*:\s*"([^"]*\[[^\]"]{2,}\][^"]*)"|"(\[[^\]"]{2,}\][^"]*)"/g)].map((m) => m[1] ?? m[2]);
	if (found.length) {
		total += found.length;
		warn(`content/${f.replaceAll('\\', '/')} — ${found.length} шт., например: ${found.slice(0, 2).join(' | ').slice(0, 110)}`);
	}
}
if (!total) ok('заглушек нет');

// 4. Картинки-заглушки макета
h('Картинки-заглушки макета (media/mockup/)');
let mock = 0;
for (const f of contentFiles) {
	const n = (read(path.join('content', f)).match(/media\/mockup\//g) ?? []).length;
	if (n) {
		mock += n;
		warn(`content/${f.replaceAll('\\', '/')} — ${n} ссылок на фото из макета (заменить своими фото?)`);
	}
}
if (!mock) ok('все картинки свои');

// 5. Что пока имитация / демо
h('Пока имитация или демо');
for (const [file, re, label] of [
	['src/lib/archive/components/Final.svelte', /ничего не отправляется|имитац/i, 'Финал: кнопка подарка ничего не отправляет (D-015, Q-009)'],
	['content/easter-eggs/eggs.json', /"eggs"\s*:\s*\[\s*\]/, 'Пасхалок пока нет (движок готов)'],
	['content/archive/folders.json', /video/i, 'Папки архива: видео-заглушки (проверить, есть ли свои видео)']
]) {
	if (exists(file) && re.test(read(file))) warn(label);
}
for (const p of ['content/panorama']) if (exists(p)) info(`${p} — личные материалы лежат, но в сайт не подключены (Q-010)`);

// 6. Что станет публичным при отправке
h('Что станет публичным при отправке на GitHub');
const ahead = git('log --oneline origin/main..HEAD');
info(ahead ? `неотправленных коммитов: ${ahead.split('\n').length}` : 'неотправленных коммитов нет');
const newMedia = git('diff --name-only origin/main HEAD -- static/media')
	.split('\n')
	.filter(Boolean);
if (newMedia.length) warn(`новые/изменённые медиа станут публичными (${newMedia.length}): ${newMedia.slice(0, 6).join(', ')}${newMedia.length > 6 ? ' …' : ''}`);
else ok('новых медиа в отправке нет');
const untracked = git('ls-files --others --exclude-standard content static src')
	.split('\n')
	.filter(Boolean);
if (untracked.length) warn(`файлы, которые не сохранены в git (не попадут на сайт): ${untracked.slice(0, 6).join(', ')}${untracked.length > 6 ? ' …' : ''}`);
const big = [];
for (const f of git('ls-files static').split('\n').filter(Boolean)) {
	try {
		if (fs.statSync(path.join(root, f)).size > 50 * 1024 * 1024) big.push(f);
	} catch {
		/* файл удалён */
	}
}
if (big.length) warn(`файлы больше 50 МБ (GitHub отклонит > 100 МБ): ${big.join(', ')}`);

// 7. Открытые вопросы
h('Открытые вопросы автора (docs/DECISIONS.md)');
const qs = read('docs/DECISIONS.md')
	.split('\n')
	.filter((l) => /^\| Q-\d+/.test(l))
	.map((l) => l.split('|').map((c) => c.trim()))
	.map((c) => `${c[1]} — ${c[2].replace(/\*\*/g, '').slice(0, 90)}`);
for (const q of qs) info(q);

out.push('', `Итого замечаний: ${warns}. Перед отправкой также: npm run check и npm test.`);
console.log(out.join('\n'));
