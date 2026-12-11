/**
 * jarvito — ЯДРО. Следит за архивом (находки, достижения, кассеты, места, экраны, тропинки),
 * решает, что и когда сказать, сам предлагает дела и иногда начинает разговор.
 * В архиве ничего не меняет сам: только слушает ui и archiveHooks; действия — по её выбору в сообщении.
 * Запуск — startJarvito() из ArchiveApp (после loadProgress), возвращает функцию остановки.
 */
import { untrack } from 'svelte';
import { achievements, artifactTapes, artifacts, drives, icons, places, roomIcon, stories } from '#lib/archive/data.ts';
import { answer, archiveHooks, hasFlag, isTapeArt, openIcon, reopenPending, ui } from '#lib/archive/state.svelte.ts';
import { deck } from '#lib/archive/tapes.svelte.ts';
import { STAGES, intro, reactions, restReply, suggests, topics, type Line } from './data.ts';
import { fits, loadMemory, markSaid, mem, pick, saveMemory, setStage, stageIndex, wasSaid } from './memory.svelte.ts';
import { talkEffects } from './talk.svelte.ts';
import { clock, enqueue, hasQueued, jv, pump, resetQueue, type MsgChoice } from './say.svelte.ts';

/* ---------- условия need: art:<id>, ach:<id>, ans:<тема>=<ответ>, quiz>=N, quiz<N, visit:<ключ>>=N ---------- */
function need(n: string): boolean {
	const [k, v = ''] = n.split(/:(.*)/s);
	if (k === 'art') return ui.arts.includes(v);
	if (k === 'ach') return ui.achs.includes(v);
	if (k === 'ans') {
		const [id, ans] = v.split('=');
		return mem.answers[id] === ans;
	}
	if (n.startsWith('quiz>=')) return mem.quiz.best >= +n.slice(6);
	if (n.startsWith('quiz<')) return mem.quiz.best >= 0 && mem.quiz.best < +n.slice(5);
	if (k === 'visit') {
		const m = v.match(/^(.*)>=(\d+)$/);
		return !!m && (mem.visits[m[1]] ?? 0) >= +m[2];
	}
	return false;
}

/** Сказать одну реплику из списка (once — ключ одноразовости; about — к какому событию, подпись в чате) */
function say(list: Line[] | undefined, prio: number, vars?: Record<string, string | number>, once?: string, repeat = false, about?: string) {
	if (once && wasSaid(once)) return;
	const t = pick(list, need, repeat);
	if (t) enqueue(t, prio, { once, vars, about });
	else if (once) markSaid(once);
}

/** Подпись события для чата: «видео: indiana», «место: spook» — чтобы было видно, на что он реагирует */
function aboutOf(e: string): string | undefined {
	const [k, id = ''] = e.split(/:(.*)/s);
	const placeName = (x: string) => places.find((p) => p.id === x)?.name ?? x.replace(/-/g, ' ');
	if (k === 'cut') return id.startsWith('car_') ? 'поездка: ' + (drives.find((d) => 'car_' + d.id === id)?.title ?? id.slice(4)) : 'видео: ' + placeName(id);
	if (k === 'place') return 'место: ' + placeName(id);
	if (k === 'story') return 'история: ' + (stories[id]?.title ?? id);
	if (k === 'game') return 'игра: ' + id.split(':')[0].replace(/-/g, ' ');
	if (k === 'mode') return { map: 'карта', club: 'клуб', console: 'приставка', room: 'комната', final: 'финал' }[id] ?? id;
	if (k === 'drive') return 'поездки';
	if (k === 'room') return 'комната';
	return undefined;
}

/* ---------- знакомство растёт от событий ---------- */
function bond(n: number) {
	mem.bond += n;
	const s = stageIndex({ arts: ui.arts.length, achs: ui.achs.length, deep: ui.achs.includes('trickster') || ui.flags.length >= 25 });
	setStage(s);
	// на каждый новый этап — важная фраза (только по одному этапу за раз, без перескоков)
	while (mem.stageShown < s) {
		mem.stageShown++;
		say(reactions.stage[STAGES[mem.stageShown]], 1, undefined, 'stage:' + mem.stageShown);
	}
	saveMemory();
}

const visit = (key: string) => {
	mem.visits[key] = (mem.visits[key] ?? 0) + 1;
	mem.recent = [...mem.recent.filter((r) => r !== key), key].slice(-8);
	return mem.visits[key];
};
/** Название места/истории для реплики «опять {what}» */
function what(key: string): string {
	const [k, id] = key.split(/:(.*)/s);
	if (k === 'story') return stories[id]?.title ?? id;
	if (k === 'place') return id.replace(/-/g, ' ');
	return id;
}
function revisit(key: string, count: number) {
	// замечаем на 3-й и 6-й заход, а не каждый раз
	if (count === 3 || count === 6) say(reactions.revisit, 4, { count, what: what(key) }, 'rv:' + key + ':' + count, true);
}

/* ---------- события архива (grant, restart) ---------- */
function onEvent(e: string) {
	if (e === 'restart') {
		say(reactions.events.restart, 3, undefined, undefined, true);
		mem.knownArts = [];
		mem.knownAchs = [];
		mem.knownHeard = [];
		mem.knownUsed = [];
		return;
	}
	const [kind] = e.split(':');
	if (kind === 'place' || kind === 'story') {
		const n = visit(e);
		if (n === 1) {
			say(reactions.events[e], 3, undefined, 'ev:' + e, false, aboutOf(e));
			bond(kind === 'story' ? 3 : 1);
		} else revisit(e, n);
		return;
	}
	if (reactions.events[e]) say(reactions.events[e], 3, undefined, 'ev:' + e, false, aboutOf(e));
}

/* ---------- находки: сравниваем с тем, что jarvito уже видел ---------- */
function diff(cur: string[], known: string[] | null, on: (id: string) => void): string[] {
	const snap = [...cur];
	if (known === null) return snap; // первый раз — просто запоминаем, без реакций на старое
	for (const id of snap) if (!known.includes(id)) on(id);
	return snap;
}
function onArt(id: string) {
	const list = reactions.artifacts[id] ?? reactions.artifacts._default;
	say(list, 2, { what: (artifacts[id] ?? id).toLowerCase() }, 'art:' + id, !reactions.artifacts[id], (isTapeArt(id) ? 'кассета: ' : 'находка: ') + (artifacts[id] ?? id).toLowerCase());
	bond(3);
}
function onAch(id: string) {
	say(reactions.achievements[id] ?? reactions.achievements._default, 2, undefined, 'ach:' + id, !reactions.achievements[id], 'ачивка: ' + (achievements[id]?.title ?? id).toLowerCase());
	bond(5);
}
function onHeard(name: string) {
	say(reactions.tapes[name] ?? reactions.tapes._default, 3, undefined, 'tape:' + name, !reactions.tapes[name], 'кассета: ' + name);
	bond(1);
}
function onPath(id: string) {
	say(reactions.events['path:' + id], 3, undefined, 'ev:path:' + id);
	bond(2);
}

/* ---------- предложения: только если условие правда выполнено ---------- */
interface Offer {
	what?: string;
	run: () => void;
}
const SUGGEST: Record<string, () => Offer | null> = {
	tapeNew: () => {
		const art = Object.keys(artifactTapes).find((k) => ui.arts.includes(k) && !ui.heard.includes(artifactTapes[k]));
		if (!art) return null;
		const name = artifactTapes[art];
		// если радио пустое — вставляем (радио само берёт новую кассету первой); иначе подсказываем
		return { what: name, run: () => (deck.tapeId ? enqueue('она в радио справа, на полочке tapes. с меткой new. жми.', 0) : (ui.playing = true)) };
	},
	artUnread: () => {
		const id = ui.arts.find((a) => !isTapeArt(a) && !ui.read.includes(a) && artifacts[a]);
		return id ? { what: artifacts[id].toLowerCase(), run: () => (ui.art = id) } : null;
	},
	map: () => (ui.unlocked.includes('map') && !mem.visits['mode:map'] && !ui.flags.some((f) => f.startsWith('cut:') || f.startsWith('place:')) ? { run: () => openIcon('map') } : null),
	// тест на айтишника — не при входе, а когда она уже нашла карту (D-036)
	quiz: () => (mem.quiz.tries === 0 && ui.unlocked.includes('map') ? { run: () => (jv.quiz = true) } : null),
	rest: () => (sessionMin() >= 50 && !restOffered ? ((restOffered = true), { run: () => enqueue(restReply, 0) }) : null)
};
let restOffered = false;

function offer(): boolean {
	const now = Date.now();
	const keys = Object.keys(SUGGEST).filter((k) => {
		const o = mem.offers[k];
		return !o || (o.no < 3 && now - o.at > 20 * 60_000);
	});
	for (const k of keys.sort(() => Math.random() - 0.5)) {
		const o = SUGGEST[k]();
		const s = suggests[k];
		if (!o || !s) continue;
		mem.offers[k] = { at: now, no: mem.offers[k]?.no ?? 0 };
		const choices: MsgChoice[] = [
			{ label: s.go, run: () => (bond(1), o.run()) },
			{ label: s.later, reply: s.gone, run: () => (mem.offers[k].no++, saveMemory()) }
		];
		enqueue(s.t, 4, { choices, vars: { what: o.what ?? '' } });
		return true;
	}
	return false;
}

/** Событие темы случилось недавно (последние шаги игры) — значит, разговор «к месту» */
function recent(on: string): boolean {
	const [k, id] = on.split(/:(.*)/s);
	if (k === 'art') return ui.arts.slice(-3).includes(id);
	if (k === 'ach') return ui.achs.slice(-3).includes(id);
	return hasFlag(on) && ui.flags.lastIndexOf(on) >= ui.flags.length - 8;
}
/** Сам заводит разговор — только о том, что только что было: место, поездка, находка (просьба автора 2026-12-11:
 *  «меньше болтать не по делу»). Темы без привязки к событию больше не звучат */
function chat(): boolean {
	const left = topics.map((t, i) => ({ t, i })).filter(({ t, i }) => !!t.on && !wasSaid('topic:' + i) && recent(t.on) && fits(t, need));
	if (!left.length) return false;
	// самое свежее событие — первым
	const at = (on: string) => ui.flags.lastIndexOf(on) + ui.arts.lastIndexOf(on.slice(4)) + ui.achs.lastIndexOf(on.slice(4));
	left.sort((a, b) => at(b.t.on!) - at(a.t.on!));
	const { t, i } = left[0];
	const choices: MsgChoice[] | undefined = t.choices?.map((c) => ({
		label: c.label,
		reply: c.reply,
		run: () => {
			mem.answers['topic:' + i] = c.label;
			bond(2);
		}
	}));
	enqueue(t.t, 5, { once: 'topic:' + i, choices });
	return true;
}

/* ---------- когда «свободно» говорить ---------- */
/** Рабочий стол, без открытой сцены, видео/фото, предмета, теста, знакомства, вкладка видна */
export function free(): boolean {
	return ui.mode === 'desk' && !ui.lb && !ui.art && !ui.got && !ui.roomApp && !jv.quiz && !jv.boot && !jv.log && !(typeof document !== 'undefined' && document.hidden);
}
/** На карте можно показать то, что помечено anywhere (вопрос «чем займёмся», ответы на выбор) */
function freeMap(): boolean {
	return ui.mode === 'map' && !ui.lb && !ui.art && !ui.got && !jv.quiz && !jv.boot && !jv.log && !(typeof document !== 'undefined' && document.hidden);
}

let started = 0;
let lastAct = Date.now();
let lastInit = 0;
let idleSaid = false;
const sessionMin = () => (Date.now() - started) / 60_000;

/** Раз в несколько секунд: показать очередь, и иногда — самому что-то сказать */
function tick() {
	const f = free();
	pump(f, freeMap());
	const now = Date.now();
	if (!f || !mem.intro || jv.cur?.choices && !jv.answered) return;
	// долго ничего не происходит
	if (!idleSaid && now - lastAct > 4 * 60_000) {
		idleSaid = true;
		say(reactions.idle, 5, undefined, undefined, true);
		return;
	}
	// инициатива: раз в ~6 мин, не раньше минуты после начала, когда помолчал три (2026-12-11: «меньше болтать не по делу»)
	if (mem.quiet || hasQueued(5) || jv.open) return;
	// один раз объяснить два режима: фоновый чат и важный диалог по центру
	if (!wasSaid('modes') && now - started > 60_000) {
		enqueue(intro.modes, 1, { once: 'modes', big: true });
		return;
	}
	if (now - started < 60_000 || now - lastInit < 360_000 || now - Math.max(clock.shownAt, clock.closedAt) < 180_000) return;
	if (now - lastAct > 3 * 60_000) return; // её нет за компьютером — не болтаем в пустоту
	lastInit = now;
	// сначала — разговор к только что случившемуся; предложения (кассета, предмет на полке) — реже
	if (chat() || (Math.random() < 0.5 && offer())) return;
}

/** Имя введено (терминал). Знакомство ещё идёт: если страница перезагрузится, терминал продолжит с этого места */
export function setName(name: string) {
	mem.name = name.trim().slice(0, 24);
	saveMemory();
}
/** Знакомство пройдено — дальше jarvito живёт в сообщениях под радио */
export function finishIntro() {
	mem.intro = true;
	mem.sessions = Math.max(1, mem.sessions);
	// про два режима (низ справа / центр) он рассказал прямо в знакомстве — отдельно больше не повторяет
	markSaid('modes');
	saveMemory();
}

/** Результат теста (quiz.ts вызывает) — учитываем в знакомстве */
export function quizDone(score: number) {
	mem.quiz.tries++;
	mem.quiz.last = score;
	if (score > mem.quiz.best) mem.quiz.best = score;
	if (mem.quiz.tries === 1) bond(3);
	saveMemory();
}

/** Запуск: память, слежка за архивом, таймер. Вернёт функцию остановки */
export function startJarvito(): () => void {
	loadMemory();
	started = Date.now();
	lastAct = started;
	idleSaid = false;
	restOffered = false;
	jv.boot = !mem.intro;
	setStage(stageIndex({ arts: ui.arts.length, achs: ui.achs.length, deep: ui.achs.includes('trickster') || ui.flags.length >= 25 }));

	// вернулась после перерыва
	const away = mem.lastSeen ? (started - mem.lastSeen) / 3_600_000 : 0;
	if (mem.intro && away >= 3) {
		mem.sessions++;
		say(reactions.return, 3, { hours: Math.round(away) }, undefined, true);
		bond(3);
	}
	mem.lastSeen = started;

	// grant() часто вызывают изнутри $effect экранов (карта): без untrack память jarvito стала бы
	// зависимостью этого эффекта, и запись в неё зациклила бы его
	archiveHooks.event = (e) => untrack(() => onEvent(e));
	// всё, что архив хочет сказать (бывшие «мысли» сверху), говорит jarvito. Старый вопрос «куда дальше» (тропинки)
	// и всё, где нужен ответ, — по центру (просьба автора: вопрос = всегда в центре)
	archiveHooks.say = (text, choices) =>
		untrack(() => enqueue(text.toLowerCase(), choices ? 1 : 3, { choices: choices?.map((c) => ({ label: c.label, run: () => answer(c) })), keep: !!choices, big: !!choices }));
	// вопрос остался без ответа до перезагрузки — задать снова
	if (mem.intro) reopenPending();
	let stopTalk = () => {};
	const stopFx = $effect.root(() => {
		// больше общения: вопрос при каждом возвращении на стол, разовые объяснения (talk.svelte.ts)
		stopTalk = talkEffects();
		$effect(() => {
			const a = [...ui.arts];
			untrack(() => (mem.knownArts = diff(a, mem.knownArts, onArt)));
		});
		$effect(() => {
			const a = [...ui.achs];
			untrack(() => (mem.knownAchs = diff(a, mem.knownAchs, onAch)));
		});
		$effect(() => {
			const a = [...ui.heard];
			untrack(() => (mem.knownHeard = diff(a, mem.knownHeard, onHeard)));
		});
		$effect(() => {
			const a = [...ui.used];
			untrack(() => (mem.knownUsed = diff(a, mem.knownUsed, onPath)));
		});
		// первый заход на экран (карта, клуб, приставка, комната, финал)
		$effect(() => {
			const m = ui.mode;
			untrack(() => {
				if (m === 'desk' || m === 'boot' || m === 'story' || m === 'ring') return;
				if (visit('mode:' + m) === 1) say(reactions.events['mode:' + m], 3, undefined, 'ev:mode:' + m);
			});
		});
		// просмотр фото/видео в папках: отмечаем, какие папки смотрела
		$effect(() => {
			const f = ui.lb?.f;
			if (!f) return;
			untrack(() => {
				visit('folder:' + f);
				// первый просмотр вообще и «залипла» (10-й просмотр) — скажет, когда она закроет фото
				const n = visit('view:all');
				if (n === 1) say(reactions.events['view:first'], 3, undefined, 'ev:view:first');
				if (n === 10) say(reactions.events['view:many'], 4, undefined, 'ev:view:many');
			});
		});
	});

	const act = () => (lastAct = Date.now());
	const hide = () => {
		mem.lastSeen = Date.now();
		saveMemory();
	};
	window.addEventListener('pointerdown', act, { passive: true });
	window.addEventListener('keydown', act);
	window.addEventListener('pagehide', hide);
	document.addEventListener('visibilitychange', hide);
	const t = setInterval(() => {
		tick();
		mem.lastSeen = Date.now();
	}, 1000);
	const save = setInterval(saveMemory, 30_000);

	return () => {
		archiveHooks.event = () => {};
		archiveHooks.say = () => {};
		stopFx();
		stopTalk();
		clearInterval(t);
		clearInterval(save);
		window.removeEventListener('pointerdown', act);
		window.removeEventListener('keydown', act);
		window.removeEventListener('pagehide', hide);
		document.removeEventListener('visibilitychange', hide);
		hide();
		resetQueue();
	};
}
