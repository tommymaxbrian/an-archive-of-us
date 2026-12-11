/**
 * РЕЖИССЁР СЮЖЕТА (ТЗ «Interactive Archive — full game structure», D-036; схема — docs/NARRATIVE-MAP.md).
 * Раз в секунду смотрит на флаги (ui.flags) и, когда архив «свободен» (рабочий стол, ничего не открыто,
 * jarvito не занят важным), запускает следующий шаг: важный диалог jarvito и/или открытие нового
 * (радио, карта, точки карты, балкон, сбой, комната, файл «подарок»). Каждый шаг — один раз (флаг beat:<id>).
 * Тексты — content/jarvito/story.json, точки и награды — content/archive/game.json.
 * Сам ничего не рисует: экраны читают флаги (hasFlag) и ui.
 */
import storyJson from '#content/jarvito/story.json';
import { finale, gamePlaces, places } from './data.ts';
import { grant, hasFlag, openCut, setFlag, ui } from './state.svelte.ts';
import { enqueue, hasQueued, jv } from '#lib/jarvito/say.svelte.ts';
import { talkGate } from '#lib/jarvito/talk.svelte.ts';

interface Line {
	t: string;
	choices?: { label: string; reply: string }[];
	/** что подсветить на экране, пока он объясняет (CSS-селектор) */
	hl?: string;
}
const T = storyJson as unknown as Record<string, Line> & { alina: string[]; glitch: string[]; error: { title: string; lines: string[]; button: string }; prank: { user: string; root: string; steps: { cmd: string; out?: string[]; files?: number; wait?: number; root?: boolean; note?: [string, string] }[]; files: { dirs: string[]; ext: string[] }; mac: { title: string; text: string; button: string }; after: string }; got: Record<string, { head: string; title: string; text: string; button: string }>; left: { t: string; labels: Record<string, string> } };
export const storyTexts = T;

/** Сюжетные реплики — важнее всего, кроме ответа на её выбор (0): так он не тянет, когда дальше по сюжету ждём его */
const STORY = 0.5;
/** Важный диалог jarvito (по центру, как терминал). handlers[i] — что сделать после ответа i; anywhere — можно на карте */
function ask(key: string, handlers: (() => void)[] = [], anywhere = false) {
	const l = T[key];
	enqueue(l.t, STORY, {
		big: true,
		keep: true,
		hl: l.hl,
		anywhere,
		choices: l.choices?.map((c, i) => ({ label: c.label, reply: c.reply || undefined, run: () => handlers[i]?.() }))
	});
}

/* ---------- что пройдено ---------- */
/** Точка карты пройдена: её событие уже случилось (нарезка досмотрена, игра пройдена, награда получена) */
export const placeDone = (id: string) => !!gamePlaces[id] && hasFlag(gamePlaces[id].event);
const kindDone = (kind: string) => places.filter((p) => p.kind === kind && (p.id !== 'volga' || hasFlag('beat:volga')));
const doneCount = (kind: string) => kindDone(kind).filter((p) => placeDone(p.id)).length;
/** Сколько точек карты уже пройдено */
export const placesDone = () => places.filter((p) => placeDone(p.id)).length;
/** Точка видна на карте: открыт её тип (бары / клубы / трипы) и выполнено условие (волга — после диа ноче) */
export function placeVisible(id: string): boolean {
	const p = places.find((q) => q.id === id);
	if (!p || !hasFlag('reveal:' + p.kind)) return false;
	const need = gamePlaces[id]?.needs;
	return !need || hasFlag(need);
}
/** Всё пройдено — можно открывать «подарок» */
export const allDone = () => finale.every(hasFlag);

/* ---------- шаги сюжета ---------- */
interface Beat {
	id: string;
	/** условие (флаги) */
	when: () => boolean;
	run: () => void;
	/** пауза после предыдущего шага, мс */
	gap?: number;
	/** флаг beat:<id> ставит сам шаг (например, если ответ «позже» — шаг повторится) */
	manual?: boolean;
	/** где можно начинать: рабочий стол (по умолчанию) или карта */
	where?: 'desk' | 'map';
}
let lastBeat = 0;
let chillLater = 0;

const BEATS: Beat[] = [
	{ id: 'folders', when: () => hasFlag('start:done'), run: () => ask('folders'), gap: 1500 },
	{
		// радио «выдаётся»: окно по центру «получено» (Got.svelte), после него jarvito сразу объясняет, как им пользоваться
		id: 'radio',
		when: () => hasFlag('beat:folders'),
		run: () => {
			setFlag('radio');
			ui.got = 'radio';
		},
		gap: 15000
	},
	{
		// про карту — когда она посмотрела папки и закрыла окно (просьба автора 2026-12-11);
		// не открывала их совсем — через 4 минуты всё равно расскажет
		id: 'map',
		when: () => hasFlag('beat:radio') && !ui.got && (hasFlag('folders:seen') ? ui.win !== 'archive' : Date.now() - lastBeat > 240_000),
		run: () => {
			if (!ui.unlocked.includes('map')) ui.unlocked.push('map');
			ask('map', [() => setTimeout(() => (ui.mode = 'map'), 600)]);
		},
		gap: 3000
	},
	{
		// «чем займёмся» — когда она уже открыла карту (просьба автора 2026-12-10), а не на рабочем столе
		id: 'first',
		where: 'map',
		when: () => hasFlag('beat:map') && ui.mode === 'map',
		run: () =>
			ask('first', [
				() => pickFirst('bar'),
				() => pickFirst('club'),
				() => {
					setFlag('first:chill');
					setTimeout(() => openCut('chill'), 2500); // сразу ветка чилла: вайб-видео → пруд → балкон → Локи → комната
				}
			], true),
		gap: 1500
	},
	{
		id: 'second',
		when: () => (hasFlag('first:bar') && doneCount('bar') >= 2) || (hasFlag('first:club') && doneCount('club') >= 2),
		run: () => {
			const other = hasFlag('first:bar') ? 'club' : 'bar';
			setFlag('reveal:' + other);
			ask('second_' + other);
		},
		gap: 4000
	},
	{
		id: 'trips',
		when: () => hasFlag('reveal:bar') && hasFlag('reveal:club'),
		run: () => {
			setFlag('reveal:trip');
			ask('trips');
		},
		gap: 5000
	},
	{ id: 'volga', when: () => hasFlag('game:dia-noche'), run: () => ask('volga', [() => (ui.mode = 'map')]), gap: 1500 },
	{ id: 'drives', when: () => hasFlag('drive:all'), run: () => ask('drives'), gap: 1500 },
	{
		id: 'chill',
		manual: true,
		when: () =>
			!hasFlag('first:chill') &&
			Date.now() > chillLater &&
			hasFlag('drive:all') &&
			kindDone('bar').every((p) => placeDone(p.id)) &&
			kindDone('club').every((p) => placeDone(p.id)),
		run: () =>
			ask('chill', [
				() => {
					setFlag('beat:chill');
					setTimeout(() => openCut('chill'), 1500);
				},
				() => (chillLater = Date.now() + 5 * 60_000)
			]),
		gap: 6000
	},
	{
		id: 'balcony',
		when: () => hasFlag('story:pond'),
		run: () => {
			setFlag('balcony:open');
			ask('balcony');
		},
		gap: 2500
	},
	{ id: 'nostalgia', when: () => hasFlag('balcony:done'), run: () => ask('nostalgia'), gap: 1500 },
	// сбой начинается, когда она закрыла ностальгическую реплику
	{ id: 'glitch', when: () => hasFlag('beat:nostalgia') && !jv.open, run: () => (ui.mode = 'glitch'), gap: 1800 },
	{
		id: 'afterLoki',
		when: () => hasFlag('game:mind-maze') || ui.achs.includes('trickster'),
		run: () => {
			setFlag('room:found');
			// ветка «зачиллиться» шла первой — после неё продолжаем карту целиком
			if (hasFlag('first:chill')) ['reveal:bar', 'reveal:club'].forEach(setFlag);
			ask('afterLoki', [() => openRoom()]);
		},
		// после Локи он встречает сразу, как она вернулась в архив
		gap: 600
	},
	{ id: 'tv', when: () => hasFlag('tv:all'), run: () => ask('tv'), gap: 1500 },
	{
		id: 'gift',
		when: allDone,
		run: () => {
			if (!ui.unlocked.includes('ring')) ui.unlocked.push('ring');
			ask('gift', [() => (ui.mode = 'final')]);
		},
		gap: 2500
	},
];

function pickFirst(kind: 'bar' | 'club') {
	setFlag('first:' + kind);
	setFlag('reveal:' + kind);
}
/** Радио получено (она закрыла окно «получено») — jarvito сразу объясняет, как им пользоваться */
export function radioTaken() {
	ui.got = null;
	ask('radio');
}
export function openRoom() {
	Object.assign(ui, { mode: 'room', roomApp: '' });
	grant('room:open');
}

/** Можно ли сейчас начинать шаг: нужный экран (стол или карта), ничего не открыто, jarvito не занят важным */
function free(where: 'desk' | 'map' = 'desk'): boolean {
	if (ui.mode !== where || ui.lb || ui.art || ui.got || jv.boot || jv.quiz || jv.log) return false;
	if (jv.cur && jv.open && (jv.cur.big || (jv.cur.choices && !jv.answered))) return false;
	return !hasQueued(STORY) && !(typeof document !== 'undefined' && document.hidden);
}
/** Следующий шаг сюжета уже готов (условие выполнено) — тогда jarvito не задаёт «как тебе», а сразу ведёт дальше */
function ready(): Beat | undefined {
	return BEATS.find((b) => !hasFlag('beat:' + b.id) && (b.where ?? 'desk') === 'desk' && b.when());
}

/** Подсказка «что осталось до подарка»: сюжет дальше ждёт только её — jarvito не молчит (просьба автора 2026-12-10) */
let lastLeft = 0;
function nudge(now: number) {
	if (!hasFlag('beat:afterLoki') || allDone() || !free()) return;
	if (now - lastBeat < 90_000 || now - lastLeft < 5 * 60_000) return;
	const left = finale.filter((f) => !hasFlag(f)).map((f) => '· ' + (T.left.labels[f] ?? f));
	if (!left.length || left.length > 6) return;
	lastLeft = now;
	enqueue(T.left.t, 3, { big: true, vars: { list: left.join('\n') } });
}

function tick() {
	const now = Date.now();
	nudge(now);
	for (const b of BEATS) {
		if (hasFlag('beat:' + b.id) || !b.when()) continue;
		if (!free(b.where)) return;
		if (now - lastBeat < (b.gap ?? 3000)) return;
		lastBeat = now;
		if (!b.manual) setFlag('beat:' + b.id);
		b.run();
		return;
	}
}

/** Запуск режиссёра (ArchiveApp, после загрузки прогресса). Вернёт остановку */
export function startStory(): () => void {
	// автотесты выключают режиссёра (tests/fixtures.ts), чтобы важные диалоги не закрывали экраны
	try {
		if (localStorage.getItem('aaou:story:off')) return () => {};
	} catch {
		/* хранилище недоступно — работаем как обычно */
	}
	lastBeat = Date.now() - 4000;
	talkGate.storyWaiting = () => !!ready();
	const t = setInterval(tick, 1000);
	return () => {
		clearInterval(t);
		talkGate.storyWaiting = () => false;
	};
}
