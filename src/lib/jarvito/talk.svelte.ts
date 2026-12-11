/**
 * jarvito БОЛТАЕТ БОЛЬШЕ (просьба автора 2026-12-09): характер и объяснения.
 * 1) Каждый раз, когда она возвращается на рабочий стол (с карты, из видео, истории, комнаты…), —
 *    вопрос по центру с вариантами ответа (content/jarvito/returns.json).
 * 2) Один раз объясняет, как устроено то, что только что появилось: полка, достижения, папки, кассеты
 *    (content/jarvito/explain.json). Карту и комнату он объясняет в окошке сбоку (MapJarvito / RoomJarvito).
 * Сюжетные шаги (story.svelte.ts) важнее: у них приоритет 1, у этих — 2.
 */
import { untrack } from 'svelte';
import returnsJson from '#content/jarvito/returns.json';
import explainJson from '#content/jarvito/explain.json';
import { isTapeArt, ui } from '#lib/archive/state.svelte.ts';
import { fits, markSaid, mem, wasSaid } from './memory.svelte.ts';
import type { Stage } from './data.ts';
import { enqueue } from './say.svelte.ts';

interface Q {
	t: string;
	/** что подсветить на экране, пока он это объясняет (CSS-селектор) */
	hl?: string;
	min?: Stage;
	max?: Stage;
	choices?: { label: string; reply?: string; go?: 'map' | 'folders' }[];
}
const RETURNS = returnsJson as unknown as Record<string, Q[]>;
const EXPLAIN = explainJson as unknown as Record<string, Q>;

/** Объяснить один раз (ключ из explain.json) */
export function explain(key: string) {
	const e = EXPLAIN[key];
	if (!e || wasSaid('ex:' + key) || mem.quiet) return;
	enqueue(e.t, 2, { once: 'ex:' + key, big: true, keep: true, hl: e.hl });
}

let lastAsk = 0;
/** сюжет хочет что-то сказать — вопрос «как тебе» не вклиниваем (story.svelte.ts ставит) */
export const talkGate = { storyWaiting: () => false };

/** Вопрос при возвращении: только то, что ещё не спрашивал (без повторов по кругу), не чаще раза в 3 минуты */
function onReturn(from: string, finished: boolean) {
	if (mem.quiet || !mem.intro || talkGate.storyWaiting()) return;
	if (Date.now() - lastAsk < 6 * 60_000) return;
	// спрашивает, только когда что-то правда случилось (досмотрела, прошла, нашла) — не на каждое возвращение
	// (2026-12-11: «меньше болтать не по делу»); «досмотрела до конца?» — только если правда досмотрела
	if (!finished) return;
	// только вопросы своего этапа знакомства: скептик в начале, потеплевший потом
	const key = from in RETURNS ? from : 'other';
	const all = RETURNS[key].map((q, i) => ({ q, k: `ret:${key}:${i}` })).filter((x) => fits(x.q, () => true));
	if (!all.length) return;
	const pool = all.filter((x) => !wasSaid(x.k) && !wasSaid('rq:' + x.q.t.slice(0, 40)));
	if (!pool.length) return;
	const { q, k } = pool[Math.floor(Math.random() * pool.length)];
	markSaid(k);
	markSaid('rq:' + q.t.slice(0, 40)); // один и тот же вопрос из разных разделов — тоже один раз
	lastAsk = Date.now();
	// приоритет ниже реакций на события: сначала — про то, что только что случилось
	enqueue(q.t, 4, { big: true, choices: q.choices?.map((c) => ({ label: c.label, reply: c.reply, run: c.go ? () => go(c.go!) : undefined })) ?? [{ label: 'ага' }] });
}

function go(where: 'map' | 'folders') {
	if (where === 'map' && ui.unlocked.includes('map')) setTimeout(() => (ui.mode = 'map'), 1200);
	if (where === 'folders' && ui.folders.length) Object.assign(ui, { win: 'archive', folder: ui.folders[0] });
}

/** Запуск (из startJarvito, внутри $effect.root) */
export function talkEffects() {
	let prev = ui.mode as string;
	let timer: ReturnType<typeof setTimeout> | undefined;
	// сколько было флагов, когда ушла со стола: прибавились — значит, что-то досмотрела / прошла
	let flagsAtLeave = ui.flags.length;
	$effect(() => {
		const m = ui.mode;
		untrack(() => {
			const from = prev;
			prev = m;
			if (from === 'desk' && m !== 'desk') flagsAtLeave = ui.flags.length;
			// вернулась на стол (не из заставки и не сразу после «начала» — там говорит сюжет)
			if (m !== 'desk' || from === 'desk' || from === 'boot' || from === 'start') return;
			const finished = ui.flags.length > flagsAtLeave;
			clearTimeout(timer);
			timer = setTimeout(() => {
				if (ui.mode === 'desk') onReturn(from, finished);
			}, 2500);
		});
	});
	// первая находка на полке, первое достижение, первая кассета под радио, первая открытая папка
	$effect(() => {
		const arts = ui.arts.length;
		const achs = ui.achs.length;
		const tape = ui.arts.some((a) => isTapeArt(a));
		const real = ui.arts.some((a) => !isTapeArt(a));
		const folder = ui.win === 'archive';
		untrack(() => {
			if (arts && real) explain('shelf');
			if (achs) explain('ach');
			if (tape) explain('tape');
			if (folder) explain('folder');
		});
	});
	return () => clearTimeout(timer);
}
