/**
 * jarvito — ОЧЕРЕДЬ СООБЩЕНИЙ. Одновременно на экране только одно сообщение.
 * Приоритет (меньше — важнее): 0 — ответ на её выбор, 1 — важное (этап знакомства), 2 — достижение/артефакт,
 * 3 — событие в архиве, 4 — предложение, 5 — просто разговор.
 * Сообщение показывается, только когда «свободно» (рабочий стол, без игры, видео, сцены) — иначе ждёт.
 * Несрочные (4–5) устаревают, если долго ждали. Обычное сообщение само сворачивается, с вариантами — ждёт ответа.
 * Два режима: фоновый чат (справа внизу, сам сворачивается) и важный диалог (big: по центру, фон приглушён;
 * по умолчанию — всё, где нужен ответ). Важный без вариантов закрывается кнопкой «дальше».
 * Правила автора (2026-12-10): говорит в одном месте за раз — пока реплика в чате не прочитана, окно по центру ждёт;
 * между репликами есть время «потыкать»; на её ответ без готовой реплики он коротко отвечает сам;
 * about — к какому событию реплика (видно в чате), hl — что подсветить на экране, anywhere — можно показать и на карте.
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
	/** к чему реплика: «ачивка: тостада», «кассета: retro» — подпись в чате */
	about?: string;
	/** CSS-селектор того, о чём он говорит: подсвечивается рамкой, пока реплика открыта */
	hl?: string;
	/** можно показать не только на рабочем столе, но и на карте */
	anywhere?: boolean;
	/** сколько мс реплика ждёт показа, потом пропадает (короткие ответы «ок») */
	ttl?: number;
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
	waiting: 0,
	/** последняя реплика фонового чата (её видно в чате, пока по центру идёт важный диалог) */
	chat: null as Msg | null
});

let queue: Msg[] = [];
let seq = 1;
let closeTimer: ReturnType<typeof setTimeout> | null = null;
/** когда последнее сообщение было показано и когда свернулось */
export const clock = { shownAt: 0, closedAt: 0 };

const STALE = 3 * 60_000; // несрочное ждёт максимум 3 минуты
/** сколько реплика чата должна провисеть, прежде чем её сменит другая (успеть прочитать) */
export const readMs = (m: Msg) => Math.min(14_000, Math.max(5000, m.text.length * 60));

export interface EnqueueOpt {
	choices?: MsgChoice[];
	once?: string;
	keep?: boolean;
	big?: boolean;
	vars?: Record<string, string | number>;
	about?: string;
	hl?: string;
	anywhere?: boolean;
	ttl?: number;
}
export function enqueue(text: string | null, prio: number, opt: EnqueueOpt = {}) {
	if (!text) return;
	if (opt.once && (wasSaid(opt.once) || queue.some((m) => m.once === opt.once))) return;
	const t = fmt(text, { name: mem.name, ...opt.vars });
	if (queue.some((m) => m.text === t) || (jv.cur?.text === t && jv.open)) return;
	queue.push({ id: seq++, text: t, prio, choices: opt.choices, at: Date.now(), once: opt.once, keep: opt.keep || prio <= 2, big: opt.big ?? !!opt.choices, about: opt.about, hl: opt.hl, anywhere: opt.anywhere, ttl: opt.ttl });
	queue.sort((a, b) => a.prio - b.prio || a.at - b.at);
	jv.waiting = queue.length;
}

/** Есть ли в очереди что-то не ниже этого приоритета */
export const hasQueued = (maxPrio = 5) => queue.some((m) => m.prio <= maxPrio);

/** Показать следующее, если можно. free — свободен ли рабочий стол; anywhere — можно ли показать реплику с anywhere (карта) */
export function pump(free: boolean, anywhere = false) {
	const now = Date.now();
	queue = queue.filter((m) => (m.ttl ? now - m.at < m.ttl : true) && (m.keep || now - m.at < STALE));
	jv.waiting = queue.length;
	if (!queue.length) return;
	queue.sort((a, b) => a.prio - b.prio || a.at - b.at);
	// на рабочем столе — первая в очереди; на карте — только та, что помечена anywhere
	const next = free ? queue[0] : anywhere ? queue.find((m) => m.anywhere) : undefined;
	if (!next) return;
	// текущее с вариантами ждёт ответа; раскрытое — пока не свернётся; между сообщениями — пауза
	const c = jv.cur;
	let back: Msg | null = null;
	if (c?.choices && !jv.answered) {
		// важное (0–2) может вытеснить неотвеченный вопрос — тот вернётся в очередь и покажется потом
		// (или фоновый вопрос из чата — он подождёт; важный диалог по центру не вытесняется)
		if (!(next.prio <= 2 && (c.prio >= 3 || !c.big))) return;
		back = { ...c, at: Date.now(), keep: true }; // вернётся в очередь после того, кто его вытеснил
	} else if (jv.open && c) {
		// говорит в одном месте за раз: реплику в чате не перебиваем, пока её не успели прочитать (просьба автора 2026-12-10);
		// дальше важный диалог её мягко сворачивает. Открытое окно по центру ждёт «дальше»
		if (c.big || !next.big || now - clock.shownAt < readMs(c)) return;
		collapse();
		clock.closedAt = now - 10_000;
	}
	// пауза между репликами — время «потыкать» самой: ответ на её выбор — сразу, реакция на событие — быстро, болтовня — реже
	const gap = next.prio === 0 ? 400 : next.prio <= 3 ? 1800 : 6000;
	if (now - clock.closedAt < gap) return;
	queue.splice(queue.indexOf(next), 1);
	show(next);
	if (back) queue.push(back);
	jv.waiting = queue.length;
}

function show(m: Msg) {
	const first = !m.seen;
	m.seen = true; // до записи в jv: $state делает копию объекта
	if (closeTimer) clearTimeout(closeTimer);
	jv.cur = m;
	if (!m.big) jv.chat = m;
	jv.open = true;
	jv.answered = false;
	clock.shownAt = Date.now();
	if (m.once) markSaid(m.once);
	markSaid(keyOf(m.text));
	if (first) logLine('j', m.text);
	saveMemory();
	// чат печатает медленно (~35 мс на букву) — сворачиваем, когда допечатал и было время прочитать
	if (!m.choices && !m.big) closeTimer = setTimeout(collapse, Math.min(26_000, Math.max(9000, m.text.length * 95)));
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
	if (!jv.cur.choices || jv.answered) closeTimer = setTimeout(collapse, 15_000);
}

/** Она выбрала вариант ответа */
export function choose(i: number) {
	const m = jv.cur;
	const c = m?.choices?.[i];
	if (!m || !c || jv.answered) return;
	jv.answered = true;
	logLine('u', c.label.toLowerCase());
	// на ответ — всегда реакция: своя реплика или короткое «принял» (просьба автора: не молчать после ответа).
	// Ответ на вопрос по центру — там же, по центру, с «дальше» (2026-12-11: «я ответила и всё» — реплика пряталась в чат)
	if (c.reply) enqueue(c.reply, 0, { anywhere: true, big: !!m.big });
	// (если выбор сам что-то открывает — карту, видео, — ответом служит само действие)
	else if (!c.run) enqueue(ACKS[Math.floor(Math.random() * ACKS.length)], 0, { ttl: 6000, big: !!m.big });
	collapse();
	clock.closedAt = 0; // ответ можно показать сразу
	c.run?.();
	saveMemory();
}

/** Короткие ответы, если у варианта нет своей реплики */
const ACKS = ['ок. принял.', 'понял тебя.', 'записал.', 'ага. так и думал.', 'договорились.', 'погнали.'];

/** Очистить всё (при выходе из архива) */
export function resetQueue() {
	if (closeTimer) clearTimeout(closeTimer);
	closeTimer = null;
	queue = [];
	jv.cur = null;
	jv.chat = null;
	jv.open = false;
	jv.waiting = 0;
}
