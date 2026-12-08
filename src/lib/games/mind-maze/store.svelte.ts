/**
 * THE MIND MAZE — общее состояние между интерфейсом (MindMaze.svelte) и движком (engines/mindmaze/).
 * Движок вписывает свои функции в bridge, кнопки интерфейса их вызывают.
 * Сохранение игры (до какого акта дошла, пройдена ли) — отдельный ключ localStorage;
 * награды в сам архив: подарки Локи (кассета → радио, зелёный джойстик JOKER CONTROLLER → полка) — событие
 * game:mind-maze:gifts, когда они появляются в финальном окне; достижение TRICKSTER — game:mind-maze сразу после.
 */
import { browser } from '$app/env';
import { grant, loadProgress, saveProgress } from '#lib/archive/state.svelte.ts';

/** reveal — финальное окно артефактов и достижения (появляются по очереди), done — оно же с кнопками */
export type Screen = 'title' | 'play' | 'pause' | 'reveal' | 'done' | 'awards';

const KEY = 'aaou:mindmaze:v1';

interface Save {
	/** до какого акта дошла (1..4) — с него можно продолжить */
	act: number;
	/** игра пройдена: достижение TRICKSTER и подарки получены */
	done: boolean;
}

function load(): Save {
	try {
		const s = JSON.parse(localStorage.getItem(KEY) ?? '{}');
		return { act: Math.min(4, Math.max(1, Number(s.act) || 1)), done: !!s.done };
	} catch {
		return { act: 1, done: false };
	}
}

export const mm = $state({
	screen: 'title' as Screen,
	save: browser ? load() : { act: 1, done: false },
	/** текущая реплика — для экранного диктора (визуально она в окне диалога на холсте) */
	line: '',
	/** подсказка управления в начале игры */
	hint: false,
	/** движок загрузился и готов к старту */
	ready: false,
	/** финал: сколько уже показано (1 — кассета, 2 — джойстик, 3 — достижение, 4 — всё и кнопки) */
	reveal: 0
});

function store() {
	try {
		localStorage.setItem(KEY, JSON.stringify(mm.save));
	} catch {
		/* хранилище недоступно — прогресс просто не запомнится */
	}
}

/** Дошла до акта n — с него можно будет продолжить */
export function checkpoint(n: number) {
	if (n > mm.save.act) mm.save.act = n;
	store();
}

/** Выдать событие архива и сохранить (повторное прохождение ничего не дублирует — grant() это проверяет) */
function award(event: string) {
	// на отдельной странице /mind-maze/ архив не загружен — подгружаем прогресс, чтобы не затереть его
	if (location.pathname.includes('mind-maze')) loadProgress();
	grant(event);
	saveProgress();
}
/** Локи вручил подарки: кассета trickster in da haus и зелёный джойстик (content/archive/artifacts.json) */
export function gifts() {
	award('game:mind-maze:gifts');
}
/** Игра пройдена: достижение TRICKSTER (content/archive/achievements.json) */
export function finish() {
	mm.save.done = true;
	store();
	award('game:mind-maze');
}

/** Виртуальные кнопки (телефон) и вызовы движка */
export const bridge = {
	vk: { up: false, down: false, left: false, right: false },
	/** начать с акта n (1 — с начала) */
	start: (_act: number) => {},
	/** кнопка «действие» (E / Enter / касание) */
	action: () => {},
	/** прыжок (ПРОБЕЛ / кнопка на телефоне) */
	jump: () => {},
	pause: () => {},
	resume: () => {},
	/** показать экран наград */
	awards: () => {},
	/** вернуть фокус холсту (чтобы клавиши снова работали) */
	focus: () => {},
	/** остановить всё (выход) */
	stop: () => {}
};
