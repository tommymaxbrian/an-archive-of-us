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

interface Line {
	t: string;
	choices?: { label: string; reply: string }[];
}
const T = storyJson as unknown as Record<string, Line> & { alina: string[]; glitch: string[]; error: { title: string; lines: string[]; button: string }; prank: { code: string[]; lines: string[]; mac: { title: string; text: string; button: string }; after: string } };
export const storyTexts = T;

/** Важный диалог jarvito (по центру, как терминал). handlers[i] — что сделать после ответа i */
function ask(key: string, handlers: (() => void)[] = []) {
	const l = T[key];
	enqueue(l.t, 1, {
		big: true,
		keep: true,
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
}
let lastBeat = 0;
let chillLater = 0;
/** открыть карту после выбора занятия (она ответила «открывай») */
let openMapAfter = false;

const BEATS: Beat[] = [
	{ id: 'folders', when: () => hasFlag('start:done'), run: () => ask('folders'), gap: 1500 },
	{
		id: 'radio',
		when: () => hasFlag('beat:folders'),
		run: () => {
			setFlag('radio');
			ask('radio');
		},
		gap: 9000
	},
	{
		id: 'map',
		when: () => hasFlag('beat:radio'),
		run: () => {
			if (!ui.unlocked.includes('map')) ui.unlocked.push('map');
			ask('map', [() => (openMapAfter = true)]);
		},
		gap: 20000
	},
	{
		id: 'first',
		when: () => hasFlag('beat:map'),
		run: () =>
			ask('first', [
				() => pickFirst('bar'),
				() => pickFirst('club'),
				() => {
					setFlag('first:chill');
					setTimeout(() => openCut('chill'), 2500); // сразу ветка чилла: вайб-видео → пруд → балкон → Локи → комната
				}
			]),
		gap: 1200
	},
	{
		id: 'second',
		when: () => (hasFlag('first:bar') && doneCount('bar') >= 2) || (hasFlag('first:club') && doneCount('club') >= 2),
		run: () => {
			const other = hasFlag('first:bar') ? 'club' : 'bar';
			setFlag('reveal:' + other);
			ask('second_' + other);
		},
		gap: 6000
	},
	{
		id: 'trips',
		when: () => hasFlag('reveal:bar') && hasFlag('reveal:club'),
		run: () => {
			setFlag('reveal:trip');
			ask('trips');
		},
		gap: 8000
	},
	{ id: 'volga', when: () => hasFlag('game:dia-noche'), run: () => ask('volga', [() => (ui.mode = 'map')]), gap: 2500 },
	{ id: 'drives', when: () => hasFlag('drive:all'), run: () => ask('drives'), gap: 3000 },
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
		gap: 4000
	},
	{ id: 'nostalgia', when: () => hasFlag('balcony:done'), run: () => ask('nostalgia'), gap: 2500 },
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
		gap: 3000
	},
	{ id: 'tv', when: () => hasFlag('tv:all'), run: () => ask('tv'), gap: 2500 },
	{
		id: 'gift',
		when: allDone,
		run: () => {
			if (!ui.unlocked.includes('ring')) ui.unlocked.push('ring');
			ask('gift', [() => (ui.mode = 'final')]);
		},
		gap: 5000
	},
	// розыгрыш: один раз, когда она уже освоилась (3+ точки), в случайный спокойный момент
	{ id: 'prank', when: () => placesDone() >= 3 && !hasFlag('beat:nostalgia') && Math.random() < 0.015, run: () => (ui.mode = 'prank'), gap: 30000 }
];

function pickFirst(kind: 'bar' | 'club') {
	setFlag('first:' + kind);
	setFlag('reveal:' + kind);
	if (openMapAfter) setTimeout(() => (ui.mode = 'map'), 2200);
}
export function openRoom() {
	Object.assign(ui, { mode: 'room', roomApp: '' });
	grant('room:open');
}

/** Можно ли сейчас начинать шаг: рабочий стол, ничего не открыто, jarvito не занят важным */
function free(): boolean {
	if (ui.mode !== 'desk' || ui.lb || ui.art || jv.boot || jv.quiz || jv.log) return false;
	if (jv.cur && jv.open && (jv.cur.big || (jv.cur.choices && !jv.answered))) return false;
	return !hasQueued(1) && !(typeof document !== 'undefined' && document.hidden);
}

function tick() {
	if (!free()) return;
	const now = Date.now();
	for (const b of BEATS) {
		if (hasFlag('beat:' + b.id) || !b.when()) continue;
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
	const t = setInterval(tick, 1000);
	return () => clearInterval(t);
}
