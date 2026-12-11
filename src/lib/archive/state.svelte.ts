/**
 * СОСТОЯНИЕ АРХИВА (макет v0.4) — один «мозг» для всего сайта:
 * какой экран открыт, что найдено, какие вопросы ждут ответа.
 * Прогресс (найденное, ответы, тема, FX…) сохраняется в localStorage,
 * вопрос без ответа (pending) тоже — выбор не теряется даже после перезагрузки.
 */
import { wipeIfPending } from '#lib/storage/wipe.ts';
import { browser } from '$app/env';
import {
	achievements,
	achievementTriggers,
	cuts,
	hasCut,
	drives,
	gameFolders,
	panoramas,
	again,
	artifacts,
	artifactTapes,
	artifactTriggers,
	fill,
	finale,
	folders,
	icons,
	npcs,
	paths,
	stories,
	texts,
	type StoryChoice,
	type ThemeId
} from './data.ts';

export type Mode = 'boot' | 'desk' | 'story' | 'map' | 'club' | 'console' | 'final' | 'room' | 'ring' | 'start' | 'cut' | 'glitch' | 'prank' | 'trip';
export type GameId = 'heist' | 'neon' | 'fight';

interface PendingChoice {
	label: string;
	act: string;
}
interface Pending {
	q: string;
	choices: PendingChoice[];
}
interface Dialogue {
	id: string;
	i: number;
	phase: 'lines' | 'choices' | 'reply';
	reply: string;
}

function fresh() {
	return {
		mode: 'boot' as Mode,
		// новый сценарий (D-036): сначала на столе только файл «начало», остальное открывает сюжет
		unlocked: ['start'],
		seenIcons: [] as string[],
		arts: [] as string[],
		/** полученные достижения (content/archive/achievements.json) — отдельно от артефактов */
		achs: [] as string[],
		folders: [] as string[],
		used: [] as string[],
		pending: null as Pending | null,
		history: [] as { text: string; sys?: boolean }[],
		win: null as 'archive' | 'thoughts' | null,
		folder: 'yacht',
		lb: null as { f: string; i: number } | null,
		st: null as { id: string; i: number; end: boolean } | null,
		drunk: 0,
		pins: [] as string[],
		theme: 'dark' as ThemeId,
		fx: true,
		playing: false,
		station: 0,
		place: 0,
		panoFlash: 0,
		hud: { speed: 0, dist: 0, road: true, arrived: false },
		near: null as string | null,
		dlg: null as Dialogue | null,
		talked: [] as string[],
		clubDone: false,
		clubFrom: 'desk' as 'desk' | 'map',
		game: null as GameId | null,
		f: { hp1: 100, hp2: 100, log: 'ROUND 1 — FIGHT', anim: 0, who: 0 },
		giftSent: false,
		asked: false,
		/** окно поверх панорамы комнаты: телевизор (мультики) или приставка (мини-игры) */
		roomApp: '' as '' | 'tv' | 'ps',
		/** только что найденные артефакты — короткое уведомление с иконкой поверх любого экрана */
		found: [] as string[],
		/** открытые (прочитанные) артефакты — у остальных на полке метка NEW */
		read: [] as string[],
		/** кассеты (имя папки), которые уже вставляли в радио — у новых метка NEW */
		heard: [] as string[],
		/** артефакт, открытый на полке для просмотра */
		art: null as string | null,
		/** флаги сюжета (docs/NARRATIVE-MAP.md): что пройдено до конца — ролик досмотрен, игра выиграна, глава открыта */
		flags: [] as string[],
		/** открытая видеонарезка (content/archive/game.json → cuts) и откуда её открыли */
		cut: null as { id: string; from: 'desk' | 'map' } | null,
		/** серии телевизора в комнате, которые уже посмотрела (все → папка gang bang) */
		tvSeen: [] as string[],
		/** поездка с Алиной: маршрут (game.json → drives) */
		trip: null as string | null,
		/** окно «получено» по центру (например, радио — сюжет выдаёт его, как предмет). Не сохраняется */
		got: null as string | null
	};
}

export const ui = $state(fresh());

/* ---------- сохранение прогресса ---------- */
// v2 — новый сценарий игры (D-036): старый прогресс макета (v1) не подхватывается, игра начинается с начала
const KEY = 'aaou:archive:v2';
const SAVED = ['unlocked', 'seenIcons', 'arts', 'achs', 'folders', 'used', 'pending', 'history', 'pins', 'talked', 'clubDone', 'theme', 'fx', 'station', 'asked', 'giftSent', 'read', 'heard', 'flags', 'tvSeen'] as const;

/** Ссылка «вся игра пройдена» (просьба автора 2026-12-11): адрес с ?all — открывает всё (без перезагрузки: иначе
 *  сохранение при уходе со страницы записало бы пустой прогресс поверх). Прогресс на этом устройстве заменяется
 *  пройденным (настройки и имя для jarvito остаются). Вызывается до запуска jarvito — он прочитает intro: true. */
function unlockAllFromLink(): boolean {
	if (new URLSearchParams(location.search).get('all') === null) return false;
	const beats = ['folders', 'radio', 'map', 'first', 'second', 'trips', 'drives', 'chill', 'balcony', 'nostalgia', 'glitch', 'tv', 'gift'];
	const flags = [...new Set([...finale, ...beats.map((b) => 'beat:' + b), 'prank:done', 'radio', 'reveal:bar', 'reveal:club', 'reveal:trip', 'balcony:open', 'room:found', 'first:chill', 'first:bar', 'first:club', 'alina', 'folders:seen', ...drives.map((d) => 'cut:car_' + d.id)])];
	const open = Object.keys(folders).filter((k) => !folders[k].legacy);
	const arts = Object.keys(artifacts);
	const achs = Object.keys(achievements);
	const done = { unlocked: ['start', 'map', 'ring'], seenIcons: ['start', 'map', 'ring', 'radio', 'balcony', 'room'], arts, achs, folders: open, read: [...arts, ...achs.map((a) => 'ach:' + a)], flags, tvSeen: [] };
	Object.assign(ui, done);
	localStorage.setItem(KEY, JSON.stringify(done));
	try {
		const jv = JSON.parse(localStorage.getItem('aaou:jarvito:v2') ?? '{}');
		localStorage.setItem('aaou:jarvito:v2', JSON.stringify({ ...jv, intro: true }));
	} catch {
		localStorage.setItem('aaou:jarvito:v2', JSON.stringify({ intro: true }));
	}
	history.replaceState(history.state, '', location.pathname);
	return true;
}

export function loadProgress() {
	if (!browser) return;
	wipeIfPending(); // после RESTART — с чистого листа (и память jarvito, и мини-игры)
	if (unlockAllFromLink()) return;
	try {
		const raw = localStorage.getItem(KEY);
		if (raw) Object.assign(ui, pick(JSON.parse(raw)));
		// THE MIND MAZE v1 давала свой рисунок «THE JOKER»; в v2 подарок — готовый артефакт sticker (JOKER CONTROLLER)
		const j = ui.arts.indexOf('joker');
		if (j >= 0) ui.arts.splice(j, 1, ...(ui.arts.includes('sticker') ? [] : ['sticker']));
		// предметы, убранные из архива (2026-12-08): в старых сохранениях их больше не показываем
		ui.arts = ui.arts.filter((a) => a in artifacts);
	} catch {
		/* повреждённое сохранение — начинаем с чистого листа */
	}
}
export function saveProgress() {
	if (!browser) return;
	try {
		// читаем только сохраняемые поля — иначе $effect срабатывал бы на каждое обновление спидометра
		const out: Record<string, unknown> = {};
		for (const k of SAVED) out[k] = $state.snapshot(ui[k]);
		localStorage.setItem(KEY, JSON.stringify(out));
	} catch {
		/* хранилище недоступно — прогресс просто не запомнится */
	}
}
function pick(o: Record<string, unknown>) {
	const out: Record<string, unknown> = {};
	for (const k of SAVED) if (k in o) out[k] = o[k];
	return out;
}

/* ---------- таймеры (мысли появляются с задержкой) ---------- */
let timers: ReturnType<typeof setTimeout>[] = [];
function later(fn: () => void, ms: number) {
	timers.push(setTimeout(fn, ms));
}
export function clearTimers() {
	timers.forEach(clearTimeout);
	timers = [];
}

/* ---------- мысли, вопросы, системные сообщения ---------- */
/** Сказать что-то в архиве. Говорит всегда jarvito (одна система сообщений): без вариантов — фоновый чат,
 *  с вариантами — важный диалог по центру. Вопрос без ответа (pending) переживает перезагрузку. */
export function think(text: string, ms = 0, choices?: PendingChoice[]) {
	later(() => {
		ui.history.push({ text });
		if (choices) ui.pending = { q: text, choices };
		archiveHooks.say(text, choices);
	}, ms);
}
function sys(text: string) {
	ui.history.push({ text: '› ' + text, sys: true });
}
function unlockIcon(id: string) {
	if (!ui.unlocked.includes(id)) ui.unlocked.push(id);
}
const add = (list: string[], v: string) => !list.includes(v) && list.push(v);

/* ---------- слушатели событий архива ---------- */
/** Сюда подписывается jarvito (#lib/jarvito/core.svelte.ts): он только слушает и ничего в архиве не меняет */
export const archiveHooks: { event: (e: string) => void; say: (text: string, choices?: PendingChoice[]) => void } = { event: () => {}, say: () => {} };

/* ---------- флаги сюжета ---------- */
export const hasFlag = (f: string) => ui.flags.includes(f);
/** Отметить шаг сюжета пройденным (один раз); jarvito слышит событие flag:<имя> */
export function setFlag(f: string) {
	if (hasFlag(f)) return;
	ui.flags.push(f);
	archiveHooks.event('flag:' + f);
}

/* ---------- артефакты за события (content/archive/artifacts.json → triggers) ---------- */
/** Событие случилось (place:<id>, room:<метка>, story:<id>, drive:<куда>) — выдать его артефакты, если они ещё не найдены */
export function grant(event: string) {
	// каждое событие — ещё и флаг сюжета: «досмотрела», «выиграла», «побывала» (флаги переживают перезагрузку)
	setFlag(event);
	archiveHooks.event(event);
	// папки за событие (content/archive/game.json → folders): появляются слева, с уведомлением
	for (const f of gameFolders[event] ?? []) {
		if (ui.folders.includes(f)) continue;
		ui.folders.push(f);
		sys('NEW FOLDER: ' + folders[f].name);
		notice('folder:' + f);
	}
	// достижения — своя коллекция; в уведомлении — с пометкой ach:
	for (const a of achievementTriggers[event] ?? []) {
		if (ui.achs.includes(a)) continue;
		ui.achs.push(a);
		sys('ACHIEVEMENT UNLOCKED: ' + achievements[a].title);
		notice('ach:' + a);
	}
	for (const a of artifactTriggers[event] ?? []) {
		if (ui.arts.includes(a)) continue;
		ui.arts.push(a);
		sys('ARTIFACT FOUND: ' + artifacts[a]);
		notice(a);
	}
}
/** Плашка находки (артефакт, ach:<id>, folder:<id>): несколько наград — аккуратной стопкой, каждая на ~5 с */
function notice(key: string) {
	ui.found.push(key);
	setTimeout(() => {
		const i = ui.found.indexOf(key);
		if (i >= 0) ui.found.splice(i, 1);
	}, 5200);
}
/** Кассета-находка (не лежит на полке, живёт под радио) */
export const isTapeArt = (id: string) => id in artifactTapes;
/** Кассета (имя папки) найдена, но ещё ни разу не вставлена — метка NEW */
export function tapeNew(name: string): boolean {
	return !ui.heard.includes(name) && Object.keys(artifactTapes).some((k) => artifactTapes[k] === name && ui.arts.includes(k));
}
/** Кассету вставили в радио */
export function markHeard(name: string) {
	add(ui.heard, name);
}
/** Открыть артефакт на полке: рассмотреть и прочитать (метка NEW пропадает) */
export function openArt(id: string) {
	ui.art = id;
	add(ui.read, id);
}
/** Кассета (имя папки) ещё закрыта: у неё есть артефакт, и он не найден */
export function tapeLocked(name: string): boolean {
	const art = Object.keys(artifactTapes).find((k) => artifactTapes[k] === name);
	return !!art && !ui.arts.includes(art);
}

/* ---------- истории ---------- */
export function play(id: string) {
	// панорама с заданным местом (пруд) — сразу нужный вид
	const pl = stories[id]?.slides.find((s) => s.place)?.place;
	if (pl) ui.place = Math.max(0, panoramas.findIndex((p) => p.label === pl));
	Object.assign(ui, { mode: 'story', st: { id, i: 0, end: false }, drunk: 0, win: null, hud: { speed: 0, dist: 0, road: true, arrived: false } });
}
export function finishStory() {
	const st = ui.st;
	if (!st) return;
	const r = stories[st.id].reward ?? {};
	st.end = true;
	if (r.art) {
		add(ui.arts, r.art);
		sys('ARTIFACT FOUND: ' + artifacts[r.art]);
	}
	if (r.folder) {
		add(ui.folders, r.folder);
		sys('NEW FOLDER: ' + folders[r.folder].name);
	}
	grant('story:' + st.id);
	// поездки с Алиной: после всех трёх — общие награды (папка, трусы, кассета retro)
	if (drives.every((d) => hasFlag('story:car_' + d.id))) grant('drive:all');
}
export function advance() {
	const st = ui.st;
	if (!st) return;
	if (st.i + 1 >= stories[st.id].slides.length) finishStory();
	else st.i++;
}
export function storyChoose(c: StoryChoice) {
	if (c.drink) {
		ui.drunk++;
		if (ui.drunk < 3) think(texts.thoughts.drunk[ui.drunk - 1], 0);
		return;
	}
	if (c.say) think(c.say, 300);
	if (c.play) ui.playing = true;
	advance();
}
export function sleepOff() {
	ui.drunk = 0;
	finishStory();
}
export function toArchive() {
	const st = ui.st;
	const toMap = ui.mode === 'story' && !!st && st.id.startsWith('v_');
	Object.assign(ui, { mode: toMap ? 'map' : 'desk', st: null, game: null, drunk: 0, roomApp: '' });
}

/* ---------- видеонарезки (точки карты, чилл, поездки) ---------- */
export function openCut(id: string, from: 'desk' | 'map' = 'desk') {
	Object.assign(ui, { mode: 'cut', cut: { id, from }, win: null });
	// видео нет — заглушку не показываем: сразу то, что было бы после просмотра (награда, следующая сцена)
	if (!hasCut(id)) endCut();
}
/** Нарезка досмотрена до конца: на рабочий стол (центр игры) и там — награды. next — сразу следующая сцена */
export function endCut() {
	const c = ui.cut;
	if (!c) return;
	const def = cuts[c.id];
	Object.assign(ui, { mode: 'desk', cut: null });
	if (def?.next?.startsWith('story:')) play(def.next.slice(6));
	// событие нарезки места — cut:<место>; у поездок — cut:car_<маршрут>
	grant('cut:' + c.id);
	// поездки с Алиной: после всех трёх — общие награды (папка «лесбище», трусы, кассета retro)
	if (c.id.startsWith('car_') && drives.every((d) => hasFlag('cut:car_' + d.id))) grant('drive:all');
}
/** Поездка с Алиной: 3D-дорога (CarTrip) → видео поездки → рабочий стол */
export function openTrip(id: string) {
	Object.assign(ui, { mode: 'trip', trip: id, win: null });
}
/** Закрыть нарезку, не досмотрев: награды нет */
export function leaveCut() {
	const c = ui.cut;
	Object.assign(ui, { mode: c?.from === 'map' ? 'map' : 'desk', cut: null });
}
export function openReward() {
	const folder = ui.st ? stories[ui.st.id].reward.folder : undefined;
	toArchive();
	Object.assign(ui, { mode: 'desk', win: 'archive', folder: folder ?? ui.folder });
}

/* ---------- тропинки ---------- */
function askPath(ms: number) {
	const left = paths.filter((p) => !ui.used.includes(p.id));
	if (!left.length) {
		think(texts.thoughts.againQuestion, ms, again.map((o) => ({ label: o.label, act: 'again' })));
		return;
	}
	think(ui.used.length ? texts.thoughts.nextQuestion : texts.thoughts.firstQuestion, ms, left.map((p) => ({ label: p.label, act: p.id })));
}
export function answer(o: PendingChoice) {
	ui.pending = null;
	if (o.act === 'again') {
		think(texts.thoughts.againAnswer, 600);
		later(() => {
			unlockIcon('ring');
			sys('NEW: final.tape');
		}, 2000);
		return;
	}
	const p = paths.find((x) => x.id === o.act);
	if (!p) return;
	ui.used.push(p.id);
	p.icons.forEach((i) => {
		unlockIcon(i);
		sys('NEW ON DESKTOP: ' + icons[i].label);
	});
	think(p.say, 900);
	later(() => askPath(0), 7000);
}
/** Вопрос без ответа (после перезагрузки) — jarvito задаёт его снова */
export function reopenPending() {
	if (ui.pending) archiveHooks.say(ui.pending.q, ui.pending.choices);
}

/* ---------- рабочий стол ---------- */
const TAPES: Record<string, string> = { tape_port: 'port', tape_quiet: 'quiet', tape_ride: 'ride', tape_bday: 'bday' };
export function openIcon(id: string) {
	add(ui.seenIcons, id);
	if (id === 'start') ui.mode = 'start';
	else if (id === 'archive') Object.assign(ui, { win: 'archive', folder: ui.folders[0] ?? 'port' });
	else if (id === 'thoughts') ui.win = 'thoughts';
	else if (id === 'console') Object.assign(ui, { mode: 'console', game: null });
	else if (id === 'map') ui.mode = 'map';
	else if (id === 'club') openClub('desk');
	else if (id === 'ring') ui.mode = 'final';
	else if (id === 'room') Object.assign(ui, { mode: 'room', roomApp: '' }); // панорама комнаты 360°
	else if (TAPES[id]) play(TAPES[id]);
}
export function openFolder(id: string) {
	Object.assign(ui, { mode: 'desk', win: 'archive', folder: id });
	setFlag('folders:seen'); // сюжет: про карту jarvito рассказывает, когда она посмотрела папки
}
export function lockedIconThought() {
	think(texts.thoughts.notYetIcon, 0);
}

/* ---------- карта ---------- */
export function openPin(id: string) {
	if (id === 'club' && !ui.unlocked.includes('club')) {
		think(texts.thoughts.notYetPin, 0);
		return;
	}
	add(ui.pins, id);
	if (id === 'club') openClub('map');
	else play(id);
}

/* ---------- клуб ---------- */
export function openClub(from: 'desk' | 'map') {
	Object.assign(ui, { mode: 'club', clubFrom: from, dlg: null, near: null });
}
export function clubExit() {
	Object.assign(ui, { mode: ui.clubFrom === 'map' ? 'map' : 'desk', dlg: null, near: null });
}
export function openDlg(id: string) {
	ui.dlg = { id, i: 0, phase: 'lines', reply: '' };
}
export function advDlg() {
	const d = ui.dlg;
	if (!d) return;
	const n = npcs[d.id];
	if (d.phase === 'lines') {
		if (d.i + 1 < n.lines.length) {
			d.i++;
			return;
		}
		if (n.choices) {
			d.phase = 'choices';
			return;
		}
	}
	closeDlg();
}
export function dlgReply(reply: string) {
	if (ui.dlg) Object.assign(ui.dlg, { phase: 'reply', reply });
}
function closeDlg() {
	const d = ui.dlg;
	if (!d) return;
	if (npcs[d.id].friend) add(ui.talked, d.id);
	ui.dlg = null;
	if (!ui.clubDone && ['f1', 'f2', 'f3'].every((f) => ui.talked.includes(f))) {
		ui.clubDone = true;
		add(ui.folders, 'club');
		sys('NEW FOLDER: 06_THE_CLUB');
	}
}
/** Клавиша E в клубе */
export function clubKey(nearId: string | null) {
	if (ui.dlg) {
		if (ui.dlg.phase !== 'choices') advDlg();
	} else if (nearId) openDlg(nearId);
}

/* ---------- приставка: файтинг ---------- */
export function fight(move: 'punch' | 'kick' | 'block') {
	const f = ui.f;
	if (f.hp1 <= 0 || f.hp2 <= 0) {
		ui.f = { hp1: 100, hp2: 100, log: 'ROUND 1 — FIGHT', anim: 0, who: 0 };
		return;
	}
	let dmg = 0;
	let log = '';
	if (move === 'punch') {
		dmg = 8 + Math.floor(Math.random() * 7);
		log = 'PUNCH! -' + dmg;
	}
	if (move === 'kick') {
		dmg = Math.random() < 0.4 ? 0 : 16;
		log = dmg ? 'KICK! -16' : 'KICK MISSED';
	}
	const hp2 = Math.max(0, f.hp2 - dmg);
	let taken = hp2 > 0 ? 6 + Math.floor(Math.random() * 9) : 0;
	if (move === 'block') {
		taken = Math.floor(taken / 3);
		log = 'BLOCK';
	}
	const hp1 = Math.max(0, f.hp1 - taken);
	if (hp2 <= 0) log = 'K.O.! YOU WIN';
	else if (hp1 <= 0) log = 'YOU LOST · PRESS ANY MOVE';
	else log += '  ·  ' + texts.console.rival + ' HITS -' + taken;
	ui.f = { hp1, hp2, log, anim: f.anim + 1, who: dmg ? 2 : 1 };
}
export function pickGame(id: GameId) {
	ui.game = id;
	ui.f = { hp1: 100, hp2: 100, log: 'ROUND 1 — FIGHT', anim: 0, who: 0 };
}

/* ---------- панорамы ---------- */
export function setPlace(i: number) {
	if (i === ui.place) return;
	ui.panoFlash = 1;
	later(() => (ui.place = i), 260);
	later(() => (ui.panoFlash = 0), 420);
}

/* ---------- верхняя полоска ---------- */
export function restart() {
	clearTimers();
	Object.assign(ui, fresh());
	saveProgress();
	archiveHooks.event('restart');
}

/* ---------- счётчики ---------- */
export function progress() {
	const total = Object.keys(icons).length + 7;
	const found = ui.unlocked.length + ui.arts.length;
	return { found, total, pct: Math.round((found / total) * 100), bar: Math.round((found / total) * 96) };
}
