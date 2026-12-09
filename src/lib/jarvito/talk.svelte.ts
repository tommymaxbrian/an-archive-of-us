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
	enqueue(e.t, 2, { once: 'ex:' + key, big: true, keep: true });
}

/** Вопрос при возвращении: сначала то, что ещё не спрашивал, потом по кругу */
function onReturn(from: string) {
	if (mem.quiet || !mem.intro) return;
	// только вопросы своего этапа знакомства: скептик в начале, потеплевший потом
	const key = from in RETURNS ? from : 'other';
	const all = RETURNS[key].map((q, i) => ({ q, k: `ret:${key}:${i}` })).filter((x) => fits(x.q, () => true));
	if (!all.length) return;
	const fresh = all.filter((x) => !wasSaid(x.k));
	const pool = fresh.length ? fresh : all.map((x) => ({ q: x.q, k: '' }));
	const { q, k } = pool[Math.floor(Math.random() * pool.length)];
	if (k) markSaid(k);
	enqueue(q.t, 2, { big: true, keep: true, choices: q.choices?.map((c) => ({ label: c.label, reply: c.reply, run: c.go ? () => go(c.go!) : undefined })) ?? [{ label: 'ага' }] });
}

function go(where: 'map' | 'folders') {
	if (where === 'map' && ui.unlocked.includes('map')) setTimeout(() => (ui.mode = 'map'), 1200);
	if (where === 'folders' && ui.folders.length) Object.assign(ui, { win: 'archive', folder: ui.folders[0] });
}

/** Запуск (из startJarvito, внутри $effect.root) */
export function talkEffects() {
	let prev = ui.mode as string;
	let timer: ReturnType<typeof setTimeout> | undefined;
	$effect(() => {
		const m = ui.mode;
		untrack(() => {
			const from = prev;
			prev = m;
			// вернулась на стол (не из заставки и не сразу после «начала» — там говорит сюжет)
			if (m !== 'desk' || from === 'desk' || from === 'boot' || from === 'start') return;
			clearTimeout(timer);
			timer = setTimeout(() => {
				if (ui.mode === 'desk') onReturn(from);
			}, 1400);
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
