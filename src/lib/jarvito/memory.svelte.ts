/**
 * jarvito — ПАМЯТЬ. Всё, что он помнит между заходами: имя, этап знакомства, что уже говорил,
 * ответы, тест, где она бывала. Хранится только в этом браузере (localStorage, ключ aaou:jarvito:v2).
 * RESTART архива память jarvito НЕ стирает — он это замечает и комментирует.
 */
import { wipeIfPending } from '#lib/storage/wipe.ts';
import { browser } from '$app/env';
import { STAGES, lineText, type Line, type Stage } from './data.ts';

// v2 — новая игра (D-036): jarvito знакомится заново, старая память макета не подхватывается
export const KEY = 'aaou:jarvito:v2';
const LOG_MAX = 150;
const SAID_MAX = 800;

export interface LogEntry {
	/** j — jarvito, u — она */
	who: 'j' | 'u';
	t: string;
	at: number;
}

function fresh() {
	return {
		/** имя, которое она ввела в терминале */
		name: '',
		/** знакомство в терминале пройдено */
		intro: false,
		/** «очки знакомства» — растут от реальных событий архива */
		bond: 0,
		/** последний этап, о котором jarvito уже сказал (индекс в STAGES) */
		stageShown: 0,
		/** уже прозвучавшие одноразовые реплики и реакции (ключи) */
		said: [] as string[],
		/** история сообщений (для окна «история») */
		log: [] as LogEntry[],
		/** её ответы на вопросы jarvito: id темы → выбранный вариант */
		answers: {} as Record<string, string>,
		/** тест на айтишника: лучший результат (-1 — не проходила) и число попыток */
		quiz: { best: -1, last: -1, tries: 0 },
		/** что уже было в архиве, когда jarvito последний раз смотрел (null — ещё не смотрел) */
		knownArts: null as string[] | null,
		knownAchs: null as string[] | null,
		knownHeard: null as string[] | null,
		knownUsed: null as string[] | null,
		/** сколько раз была в месте / истории / экране: place:x, story:x, mode:x */
		visits: {} as Record<string, number>,
		/** предложения: ключ → { когда последний раз, сколько раз отказалась } */
		offers: {} as Record<string, { at: number; no: number }>,
		/** последние места/истории (новые в конце) */
		recent: [] as string[],
		/** когда был последний раз (для «вернулась после перерыва») */
		lastSeen: 0,
		/** сколько заходов было */
		sessions: 0,
		/** «потише»: не начинать разговоры самому (реакции остаются) */
		quiet: false
	};
}
export type Memory = ReturnType<typeof fresh>;

export const mem = $state(fresh());

export function loadMemory() {
	if (!browser) return;
	wipeIfPending(); // после RESTART — с чистого листа
	try {
		const raw = localStorage.getItem(KEY);
		if (raw) {
			const saved = JSON.parse(raw) as Partial<Memory>;
			const base = fresh();
			for (const k of Object.keys(base) as (keyof Memory)[]) if (k in saved) (mem as Record<string, unknown>)[k] = saved[k];
		}
	} catch {
		/* повреждённая память — jarvito просто знакомится заново */
	}
}
export function saveMemory() {
	if (!browser) return;
	try {
		localStorage.setItem(KEY, JSON.stringify($state.snapshot(mem)));
	} catch {
		/* хранилище недоступно — память не сохранится */
	}
}

/* ---------- одноразовые реплики ---------- */
export const wasSaid = (key: string) => mem.said.includes(key);
export function markSaid(key: string) {
	if (mem.said.includes(key)) return;
	mem.said.push(key);
	if (mem.said.length > SAID_MAX) mem.said.splice(0, mem.said.length - SAID_MAX);
}

/* ---------- история ---------- */
export function logLine(who: 'j' | 'u', t: string) {
	mem.log.push({ who, t, at: Date.now() });
	if (mem.log.length > LOG_MAX) mem.log.splice(0, mem.log.length - LOG_MAX);
}

/* ---------- этапы знакомства ---------- */
/** Пороги очков для этапов familiar, accomplice, close, late_stage */
const BOND = [0, 10, 28, 50, 80];

/**
 * Текущий этап. Кроме очков нужны настоящие события архива:
 * close — хотя бы 4 находки или достижение; late_stage — пройден клуб, Локи или все тропинки.
 */
export function stageIndex(arch: { arts: number; achs: number; deep: boolean }): number {
	let s = 0;
	for (let i = 1; i < BOND.length; i++) if (mem.bond >= BOND[i]) s = i;
	if (s >= 3 && arch.arts < 4 && arch.achs < 1) s = 2;
	if (s >= 4 && !arch.deep) s = 3;
	return s;
}
let curStage = $state(0);
/** Этап, посчитанный ядром последний раз (ядро обновляет его через setStage) */
export const stage = (): number => curStage;
export const setStage = (i: number) => (curStage = i);
export const stageName = (): Stage => STAGES[curStage];

/* ---------- выбор реплики ---------- */
const idx = (s?: Stage) => (s ? STAGES.indexOf(s) : -1);
/** Условие need: art:<id>, ach:<id>, ans:<тема>=<ответ>, quiz>=N, quiz<N */
export type NeedCheck = (need: string) => boolean;

export function fits(l: Line | { t: string; min?: Stage; max?: Stage; need?: string }, need: NeedCheck): boolean {
	if (typeof l === 'string') return true;
	if (l.min && curStage < idx(l.min)) return false;
	if (l.max && curStage > idx(l.max)) return false;
	if (l.need && !need(l.need)) return false;
	return true;
}

/** Короткий ключ реплики для защиты от повторов */
export function keyOf(text: string): string {
	let h = 0;
	for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) | 0;
	return 'l:' + (h >>> 0).toString(36);
}

/**
 * Выбрать реплику из списка: подходящую по этапу, ещё не звучавшую.
 * Если все подходящие уже звучали — repeat: true разрешает повтор (для «ты тут?» и т. п.), иначе null.
 */
export function pick(list: Line[] | undefined, need: NeedCheck, repeat = false): string | null {
	if (!list?.length) return null;
	const ok = list.filter((l) => fits(l, need));
	const fresh = ok.filter((l) => !wasSaid(keyOf(lineText(l))));
	const pool = fresh.length ? fresh : repeat ? ok : [];
	if (!pool.length) return null;
	// чем позже этап, тем охотнее берём реплики «своего» этапа (у них задан min)
	const own = pool.filter((l) => typeof l !== 'string' && l.min && idx(l.min) === curStage);
	const from = own.length && Math.random() < 0.6 ? own : pool;
	const t = lineText(from[Math.floor(Math.random() * from.length)]);
	markSaid(keyOf(t));
	return t;
}
