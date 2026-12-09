/**
 * jarvito — ОЧЕРЕДЬ СООБЩЕНИЙ. Одновременно на экране только одно сообщение.
 * Приоритет (меньше — важнее): 0 — ответ на её выбор, 1 — важное (этап знакомства), 2 — достижение/артефакт,
 * 3 — событие в архиве, 4 — предложение, 5 — просто разговор.
 * Сообщение показывается, только когда «свободно» (рабочий стол, без игры, видео, сцены) — иначе ждёт.
 * Несрочные (4–5) устаревают, если долго ждали. Обычное сообщение само сворачивается, с вариантами — ждёт ответа.
 * Два режима: фоновый чат (справа внизу, сам сворачивается) и важный диалог (big: по центру, фон приглушён;
 * по умолчанию — всё, где нужен ответ). Важный без вариантов закрывается кнопкой «дальше».
 */
import { fmt, type Choice } from './data.ts';
import { keyOf, logLine, markSaid, mem, saveMemory, wasSaid } from './memory.svelte.ts';

export interface MsgChoice extends Choice {
	/** что сделать после выбора (открыть кассету, тест…) */
	run?: () => void;
}
export interface Msg {
	id: number;
	text: string;
	prio: number;
	choices?: MsgChoice[];
	/** когда поставлено в очередь */
	at: number;
	/** ключ одноразовости: после показа больше не повторится */
	once?: string;
	/** важное: не устаревает */
	keep?: boolean;
	/** важный диалог: окно по центру в стиле терминала (иначе — фоновый чат справа внизу) */
	big?: boolean;
	/** уже показывалось (вернулось в очередь) — в историю второй раз не пишем */
	seen?: boolean;
}

/** Состояние для интерфейса: текущее сообщение, раскрыто ли, окна */
export const jv = $state({
	cur: null as Msg | null,
	/** сообщение раскрыто (иначе — свёрнутая строчка) */
	open: false,
	/** выбор сделан (кнопки прячутся) */
	answered: false,
	/** окно истории */
	log: false,
	/** окно теста */
	quiz: false,
	/** экран знакомства (терминал) */
	boot: false,
	/** сколько непоказанных в очереди */
	waiting: 0
});

let queue: Msg[] = [];
let seq = 1;
let closeTimer: ReturnType<typeof setTimeout> | null = null;
/** когда последнее сообщение было показано и когда свернулось */
export const clock = { shownAt: 0, closedAt: 0 };

const STALE = 3 * 60_000; // несрочное ждёт максимум 3 минуты

export function enqueue(text: string | null, prio: number, opt: { choices?: MsgChoice[]; once?: string; keep?: boolean; big?: boolean; vars?: Record<string, string | number> } = {}) {
	if (!text) return;
	if (opt.once && (wasSaid(opt.once) || queue.some((m) => m.once === opt.once))) return;
	const t = fmt(text, { name: mem.name, ...opt.vars });
	if (queue.some((m) => m.text === t)) return;
	queue.push({ id: seq++, text: t, prio, choices: opt.choices, at: Date.now(), once: opt.once, keep: opt.keep || prio <= 2, big: opt.big ?? !!opt.choices });
	queue.sort((a, b) => a.prio - b.prio || a.at - b.at);
	jv.waiting = queue.length;
}

/** Есть ли в очереди что-то не ниже этого приоритета */
export const hasQueued = (maxPrio = 5) => queue.some((m) => m.prio <= maxPrio);

/** Показать следующее, если можно. free — свободен ли экран (решает ядро) */
export function pump(free: boolean) {
	const now = Date.now();
	queue = queue.filter((m) => m.keep || now - m.at < STALE);
	jv.waiting = queue.length;
	if (!free || !queue.length) return;
	// текущее с вариантами ждёт ответа; раскрытое — пока не свернётся; между сообщениями — пауза
	const c = jv.cur;
	let back: Msg | null = null;
	if (c?.choices && !jv.answered) {
		// важное (0–2) может вытеснить неотвеченный вопрос — тот вернётся в очередь и покажется потом
		// (или фоновый вопрос из чата — он подождёт; важный диалог по центру не вытесняется)
		if (!(queue[0].prio <= 2 && (c.prio >= 3 || !c.big))) return;
		back = { ...c, at: Date.now(), keep: true }; // вернётся в очередь после того, кто его вытеснил
	} else if (jv.open && !(queue[0].big && !c?.big)) return; // важный диалог не ждёт, пока свернётся фоновая реплика
	const gap = queue[0].prio === 0 || (queue[0].big && jv.open) ? 400 : 2500;
	if (now - clock.closedAt < gap) return;
	queue.sort((a, b) => a.prio - b.prio || a.at - b.at);
	show(queue.shift()!);
	if (back) queue.push(back);
	jv.waiting = queue.length;
}

function show(m: Msg) {
	const first = !m.seen;
	m.seen = true; // до записи в jv: $state делает копию объекта
	if (closeTimer) clearTimeout(closeTimer);
	jv.cur = m;
	jv.open = true;
	jv.answered = false;
	clock.shownAt = Date.now();
	if (m.once) markSaid(m.once);
	markSaid(keyOf(m.text));
	if (first) logLine('j', m.text);
	saveMemory();
	if (!m.choices && !m.big) closeTimer = setTimeout(collapse, Math.min(16_000, Math.max(7000, m.text.length * 70)));
}

/** Свернуть текущее (остаётся строчкой и в истории) */
export function collapse() {
	if (closeTimer) clearTimeout(closeTimer);
	closeTimer = null;
	if (jv.open) clock.closedAt = Date.now();
	jv.open = false;
}
/** Развернуть свёрнутое снова */
export function expand() {
	if (!jv.cur) return;
	jv.open = true;
	if (closeTimer) clearTimeout(closeTimer);
	if (!jv.cur.choices || jv.answered) closeTimer = setTimeout(collapse, 12_000);
}

/** Она выбрала вариант ответа */
export function choose(i: number) {
	const m = jv.cur;
	const c = m?.choices?.[i];
	if (!m || !c || jv.answered) return;
	jv.answered = true;
	logLine('u', c.label.toLowerCase());
	if (c.reply) enqueue(c.reply, 0);
	collapse();
	clock.closedAt = 0; // ответ можно показать сразу
	c.run?.();
	saveMemory();
}

/** Очистить всё (при выходе из архива) */
export function resetQueue() {
	if (closeTimer) clearTimeout(closeTimer);
	closeTimer = null;
	queue = [];
	jv.cur = null;
	jv.open = false;
	jv.waiting = 0;
}
