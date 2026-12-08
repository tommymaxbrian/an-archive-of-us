/**
 * THE MIND MAZE — карты актов и их отрисовка тайлами 16×16.
 * Лабиринты задаются «прорубанием» прямоугольников пола в сплошной стене (легко править координаты),
 * всё остальное (надписи, мысли, лампы, точки сцен) — списками ниже. Координаты — в тайлах.
 * Стена, под которой пол, рисуется «фасадом» (кирпич), остальная стена — тёмный верх, как в классических RPG.
 */

export const TILE = 16;

export interface Palette {
	void: string;
	top: string;
	edge: string;
	face: string;
	faceHi: string;
	faceLo: string;
	mortar: string;
	floor: string;
	floor2: string;
	dot: string;
	ink: string;
}

/** ACT 01 — холодный серо-синий, ACT 02 — тёплый зелёно-золотой, ACT 03 — фиолетовый с золотом */
export const PAL: Record<'p1' | 'p2' | 'p3', Palette> = {
	p1: { void: '#05050a', top: '#0b0b13', edge: '#272741', face: '#262840', faceHi: '#363a5e', faceLo: '#181a2a', mortar: '#13141f', floor: '#14152a', floor2: '#191a31', dot: '#25274a', ink: '#9089c8' },
	p2: { void: '#070905', top: '#0e120b', edge: '#3c4526', face: '#3b4a2a', faceHi: '#5a6e3c', faceLo: '#28331d', mortar: '#1b2213', floor: '#2d2a1c', floor2: '#343020', dot: '#4a442c', ink: '#e6c463' },
	p3: { void: '#04030a', top: '#08061a', edge: '#2e2356', face: '#2a1f4f', faceHi: '#413079', faceLo: '#1a1334', mortar: '#120d26', floor: '#100d22', floor2: '#15112c', dot: '#231c48', ink: '#e8b23a' }
};

export interface Rect {
	x: number;
	y: number;
	w: number;
	h: number;
}
export interface Wall {
	x: number;
	y: number;
	key: string;
}
export interface GameMap {
	w: number;
	h: number;
	/** 1 — стена (непроходимо) */
	solid: Uint8Array;
	/** препятствия на полу, через которые можно перепрыгнуть (ПРОБЕЛ): 0 нет, 1 трещина, 2 лужа, 3 ящик, 4 камень, 5 цепочка слов (ACEDIA) */
	haz: Uint8Array;
	kind: 'maze' | 'meadow';
}
export type Haz = [x: number, y: number, kind: 1 | 2 | 3 | 4 | 5];

const r = (x: number, y: number, w: number, h: number): Rect => ({ x, y, w, h });

/** Прорубить пол (rects), вернуть колонны-стены (pillars), разложить препятствия (haz) */
function carve(w: number, h: number, rects: Rect[], pillars: [number, number][] = [], haz: Haz[] = []): GameMap {
	const solid = new Uint8Array(w * h).fill(1);
	for (const q of rects) for (let y = q.y; y < q.y + q.h; y++) for (let x = q.x; x < q.x + q.w; x++) if (x >= 0 && y >= 0 && x < w && y < h) solid[y * w + x] = 0;
	for (const [x, y] of pillars) solid[y * w + x] = 1;
	const hz = new Uint8Array(w * h);
	for (const [x, y, k] of haz) if (!solid[y * w + x]) hz[y * w + x] = k;
	return { w, h, solid, haz: hz, kind: 'maze' };
}
/** трещина / лужа поперёк коридора шириной 2: горизонтального (по x) или вертикального (по y) */
const acrossH = (x: number, y: number, k: 1 | 2 = 1): Haz[] => [
	[x, y, k],
	[x, y + 1, k]
];
const acrossV = (x: number, y: number, k: 1 | 2 = 1): Haz[] => [
	[x, y, k],
	[x + 1, y, k]
];
/** цепочки слов в погоне: [x, y, поперёк горизонтального (h) или вертикального (v) коридора] */
type Chain = [x: number, y: number, d: 'h' | 'v'];
const chainHaz = (list: Chain[]): Haz[] =>
	list.flatMap(([x, y, d]): Haz[] =>
		d === 'h'
			? [
					[x, y, 5],
					[x, y + 1, 5]
				]
			: [
					[x, y, 5],
					[x + 1, y, 5]
				]
	);
const C_CHAINS: Chain[] = [
	[40, 72, 'h'],
	[47, 72, 'h'],
	[70, 72, 'h'],
	[78, 72, 'h'],
	[8, 45, 'v'],
	[8, 40, 'v'],
	[81, 12, 'h']
];

export const isSolid = (m: GameMap, tx: number, ty: number) => tx < 0 || ty < 0 || tx >= m.w || ty >= m.h || m.solid[ty * m.w + tx] === 1;
export const hazAt = (m: GameMap, tx: number, ty: number) => (tx < 0 || ty < 0 || tx >= m.w || ty >= m.h ? 0 : m.haz[ty * m.w + tx]);

/* ---------------- ACT 01–02: КОРИДОР БЕСПОКОЙСТВА ----------------
 * 12 небольших комнат, связанных короткими коридорами: развилки, тупики, петля (R2 → R3 → R5 → R6 ← R4 ← R2),
 * комнаты-двойники с изменёнными деталями (R10 — повтор приёмной R1, R12 — повтор R9).
 * Главная дверь — строго в последней комнате R11; попасть в R11 можно только через приёмную-двойник R10
 * (там после попытки открыть дверь уже стоит Локи).
 * Интерактивные предметы (things), таблички (signs) и декор (deco) — списками ниже; тексты — texts.json → act1.
 */
const M_ROOMS = {
	r1: r(2, 30, 9, 7), // приёмная (старт)
	r2: r(15, 28, 11, 9), // зал правил (стенд с правилами), развилка на три стороны
	r3: r(15, 16, 10, 8), // чёрное зеркало
	r4: r(30, 29, 10, 8), // комната наблюдения (мониторы, камера)
	r5: r(29, 14, 12, 9), // архив незавершённых мыслей
	r6: r(45, 22, 11, 9), // комната неправильных дверей
	r7: r(60, 21, 10, 8), // комната, которая замечает
	r8: r(59, 7, 10, 8), // терминал MIND OS
	r9: r(17, 41, 10, 6), // тупик с часами
	r10: r(43, 5, 9, 8), // «знакомое помещение» — двойник приёмной
	r11: r(25, 2, 12, 8), // последняя комната: главная дверь
	r12: r(61, 34, 9, 6) // пустая украшенная комната (тупик), двойник R9
};
export type DecoKind = 'paint' | 'paintRoom' | 'clock' | 'hour' | 'cal' | 'handle' | 'pdoor' | 'tiny' | 'stairs' | 'shadow' | 'plant' | 'chair' | 'word' | 'cursor' | 'notif' | 'load' | 'unfin' | 'persp';
/** декор: на стене (y — ряд фасада) или на полу (дробные координаты — центр); v — вариант */
export interface Deco {
	x: number;
	y: number;
	k: DecoKind;
	v?: number | string;
}
/** табличка на стене: key — текст из texts.json → act1.signs */
export interface Sign {
	x: number;
	y: number;
	key: string;
}
export type ThingKind = 'mirror' | 'crt' | 'cam' | 'shelf' | 'sheet' | 'wdoor' | 'fdoor' | 'term' | 'rules' | 'plaque';
/** интерактивный предмет; на стене — клетка фасада, на полу — центр (дробные координаты) */
export interface Thing {
	id: string;
	k: ThingKind;
	x: number;
	y: number;
	/** номер (монитор, лист, папка) или ключ двери */
	v?: number | string;
}
const R = M_ROOMS;
export const MAZE = {
	map: () =>
		carve(
			72,
			48,
			[
				r(11, 33, 4, 2), // R1 — R2
				r(19, 24, 2, 4), // R2 — R3
				r(21, 37, 2, 4), // R2 — R9 (тупик)
				r(26, 31, 4, 2), // R2 — R4
				r(25, 19, 4, 2), // R3 — R5
				r(36, 11, 2, 3), // короткий тупик из архива
				r(41, 17, 7, 2), // R5 — R6: коридор с изломом
				r(46, 19, 2, 3),
				r(40, 33, 8, 2), // R4 — R6 (замыкает петлю)
				r(46, 31, 2, 2),
				r(56, 25, 4, 2), // R6 — R7
				r(63, 15, 2, 6), // R7 — R8
				r(65, 29, 2, 5), // R7 — R12 (тупик)
				r(52, 9, 7, 2), // R8 — R10
				r(37, 8, 6, 2), // R10 — R11
				...Object.values(M_ROOMS)
			],
			[],
			[
				...acrossH(12, 33), // первая трещина — учимся прыгать
				...acrossH(27, 31, 2), // лужа
				...acrossV(21, 38),
				...acrossH(26, 19),
				[43, 17, 3],
				[45, 18, 3], // ящики змейкой
				...acrossH(42, 33, 2),
				...acrossH(55, 9)
			]
		),
	start: { x: 4.5, y: 33.8 },
	/** главная дверь — два тайла фасада над последней комнатой */
	door: { x: 30, y: 1 },
	room: R.r11,
	/** приёмная-двойник: здесь появляется Локи */
	meet: R.r10,
	rooms: M_ROOMS,
	things: [
		{ id: 'rules', k: 'rules', x: 17.5, y: 30.4 },
		{ id: 'mirror', k: 'mirror', x: 19, y: 15 },
		{ id: 'mirror', k: 'mirror', x: 20, y: 15 },
		{ id: 'crt0', k: 'crt', x: 32, y: 28, v: 0 },
		{ id: 'crt1', k: 'crt', x: 34, y: 28, v: 1 },
		{ id: 'crt2', k: 'crt', x: 36, y: 28, v: 2 },
		{ id: 'cam', k: 'cam', x: 39, y: 28 },
		{ id: 'shelf0', k: 'shelf', x: 30, y: 13, v: 0 },
		{ id: 'shelf1', k: 'shelf', x: 32, y: 13, v: 1 },
		{ id: 'sheet0', k: 'sheet', x: 31.5, y: 18, v: 0 },
		{ id: 'sheet1', k: 'sheet', x: 34.5, y: 20.6, v: 1 },
		{ id: 'sheet2', k: 'sheet', x: 38, y: 16.8, v: 2 },
		{ id: 'sheet3', k: 'sheet', x: 39.2, y: 21.2, v: 3 },
		{ id: 'past', k: 'wdoor', x: 48, y: 21, v: 'past' },
		{ id: 'future', k: 'wdoor', x: 50, y: 21, v: 'future' },
		{ id: 'whatif', k: 'wdoor', x: 52, y: 21, v: 'whatif' },
		{ id: 'alt', k: 'wdoor', x: 54, y: 21, v: 'alt' },
		{ id: 'prev', k: 'fdoor', x: 49.5, y: 27.6, v: 'prev' },
		{ id: 'start', k: 'fdoor', x: 53.5, y: 28.6, v: 'start' },
		{ id: 'term', k: 'term', x: 66, y: 10.4 },
		{ id: 'plaque', k: 'plaque', x: 48, y: 4 }
	] as Thing[],
	/** куда ведут неправильные двери: same — в ту же комнату (детали меняются), иначе — в другую комнату */
	wdoors: {
		past: 'same',
		future: 'same',
		whatif: 'same',
		alt: { x: 61.2, y: 26.4 },
		prev: { x: 20.5, y: 34.6 },
		start: { x: 4.5, y: 33.8 }
	} as Record<string, 'same' | { x: number; y: number }>,
	/** точки, куда выходишь из «той же» комнаты (по кругу) */
	sameSpots: [
		{ x: 47, y: 24.6 },
		{ x: 53, y: 30.4 },
		{ x: 46.6, y: 29.6 }
	],
	signs: [
		{ x: 4, y: 29, key: 's1' },
		{ x: 16, y: 27, key: 's2' },
		{ x: 23, y: 27, key: 's3' },
		{ x: 44, y: 4, key: 's4' },
		{ x: 16, y: 15, key: 's5' },
		{ x: 20, y: 40, key: 's6' },
		{ x: 66, y: 6, key: 's8' },
		{ x: 39, y: 13, key: 's9' },
		{ x: 36, y: 10, key: 's10' },
		{ x: 30, y: 28, key: 's13' },
		{ x: 61, y: 33, key: 's14' },
		{ x: 27, y: 1, key: 's15' }
	] as Sign[],
	/** табличка, которая появляется в комнате дверей после второго «возвращения» */
	r6sign: { x: 55, y: 21, key: 's7' } as Sign,
	/** табличка в комнате, которая замечает: текст меняется с каждым приходом */
	r7sign: { x: 68, y: 20, keys: ['s11', 's12', 's7', 's6'] },
	deco: [
		// R1 приёмная
		{ x: 3, y: 29, k: 'handle' },
		{ x: 7, y: 29, k: 'paint', v: 0 },
		{ x: 9, y: 29, k: 'clock', v: 'ok' },
		{ x: 9.6, y: 31.4, k: 'plant' },
		{ x: 5, y: 35.6, k: 'word', v: 'а вдруг...' },
		// R2 зал правил
		{ x: 15, y: 27, k: 'handle' },
		{ x: 17, y: 27, k: 'cal' },
		{ x: 21, y: 27, k: 'paint', v: 1 },
		{ x: 22, y: 27, k: 'paint', v: 1 },
		{ x: 25, y: 27, k: 'pdoor' },
		{ x: 23.6, y: 35.4, k: 'word', v: 'надо было...' },
		// R9 тупик с часами
		{ x: 17, y: 40, k: 'clock', v: 'ok' },
		{ x: 18, y: 40, k: 'clock', v: 'none' },
		{ x: 19, y: 40, k: 'clock', v: 'back' },
		{ x: 23, y: 40, k: 'stairs' },
		{ x: 25, y: 40, k: 'cal' },
		{ x: 26, y: 40, k: 'clock', v: 'ok' },
		{ x: 24.5, y: 44.6, k: 'hour' },
		{ x: 19.5, y: 44.4, k: 'shadow' },
		// R3 зеркало
		{ x: 17, y: 15, k: 'tiny' },
		{ x: 23, y: 15, k: 'pdoor' },
		{ x: 22.5, y: 21.2, k: 'shadow' },
		{ x: 16.4, y: 22.2, k: 'word', v: 'я же помню...' },
		// R5 архив
		{ x: 34, y: 13, k: 'unfin' },
		{ x: 37, y: 10, k: 'tiny' },
		{ x: 35.4, y: 15.6, k: 'word', v: 'надо было...' },
		// R4 наблюдение
		{ x: 38, y: 28, k: 'load' },
		// R6 двери
		{ x: 45, y: 21, k: 'paint', v: 2 },
		{ x: 51.2, y: 24.6, k: 'chair' },
		// R7 замечает
		{ x: 61, y: 20, k: 'paint', v: 3 },
		{ x: 66, y: 20, k: 'clock', v: 'r7' },
		// R12 пустая украшенная
		{ x: 62, y: 33, k: 'paint', v: 1 },
		{ x: 63, y: 33, k: 'paint', v: 1 },
		{ x: 64, y: 33, k: 'paint', v: 1 },
		{ x: 68, y: 33, k: 'paintRoom' },
		{ x: 69, y: 33, k: 'stairs' },
		{ x: 62.4, y: 36, k: 'plant' },
		{ x: 64.4, y: 36, k: 'plant' },
		{ x: 68.4, y: 36, k: 'plant' },
		{ x: 66, y: 38.4, k: 'word', v: 'но если...' },
		// R8 терминал
		{ x: 60, y: 6, k: 'cursor' },
		{ x: 62, y: 6, k: 'notif' },
		{ x: 64, y: 6, k: 'load' },
		// R10 «знакомое помещение»: как приёмная, но картина перевёрнута, часы идут назад, цветок переехал
		{ x: 46, y: 4, k: 'paint', v: 'flip' },
		{ x: 50, y: 4, k: 'clock', v: 'back' },
		{ x: 50.4, y: 11.6, k: 'plant' },
		{ x: 43, y: 4, k: 'handle' },
		// R11 последняя
		{ x: 34, y: 1, k: 'persp' },
		{ x: 25, y: 1, k: 'handle' }
	] as Deco[],
	/** комнаты, где приходят мысли героини (каждая — один раз, не чаще раза в 20 с) */
	thoughts: [R.r2, R.r3, R.r5, R.r4, R.r6, R.r7, R.r9, R.r12, R.r8],
	/** ACT 02: Локи читает копию правил в R10; встреча, путь к двери */
	loki: { x: 48.5, y: 6.6 },
	hero: { x: 46.4, y: 9.4 },
	lokiSign: { x: 48.5, y: 6.6 },
	lokiPath: [
		{ x: 44.5, y: 9.5 },
		{ x: 36, y: 9.5 },
		{ x: 33.3, y: 3 }
	],
	heroPath: [
		{ x: 44, y: 9.5 },
		{ x: 31, y: 9.5 },
		{ x: 31, y: 3 }
	],
	lokiAside: { x: 34.6, y: 4.6 }
};

/* ---------------- ACT 03: погоня от ACEDIA ----------------
 * Змейка из коридоров с комнатами, 7 коротких отрезков, у каждого своё событие:
 *  1) старт (трещины) → 2) цепочки слов поперёк коридора — перепрыгнуть (ПРОБЕЛ) → 3) навязчивые окна:
 *  закрываются, если пробежать по светящимся меткам → 4) сгусток мыслей перекрыл коридор: рассеивается,
 *  если пробежать через три огонька в комнате с лампами → 5) вторая волна окон и цепочки слов →
 *  6) развилка: таблички «ВЫХОД / НЕ ВЫХОД» меняются местами, Локи подсказывает идти туда, где теплее (север) →
 *  7) «Видишь свет?» — и последний отрезок к свету.
 * Лампы в комнатах Q2 и Q6 — тихие места: туман там почти стоит, помехи уходят.
 */
const C_ROOMS = {
	q0: r(2, 67, 12, 10), // откуда бежим (за спиной — открытая дверь)
	q1: r(24, 66, 12, 10),
	q2: r(52, 67, 12, 9), // лампы — передышка
	q3: r(84, 66, 14, 10), // колонны
	c1: r(108, 66, 14, 10),
	c2: r(108, 47, 14, 10),
	q5: r(84, 50, 12, 9),
	q6: r(56, 50, 12, 9), // лампы — передышка
	q7: r(28, 48, 14, 12), // много выходов
	c3: r(3, 50, 11, 9),
	c4: r(3, 31, 11, 9),
	q8: r(26, 32, 10, 9),
	fork: r(58, 30, 18, 12), // развилка
	q9: r(84, 8, 12, 10), // свет впереди
	exit: r(112, 4, 10, 16)
};
export const CHASE = {
	map: () =>
		carve(
			124,
			80,
			[
				r(14, 72, 102, 2), // L1
				r(115, 54, 2, 20), // V1
				r(8, 54, 108, 2), // L2
				r(8, 36, 2, 20), // V2
				r(10, 36, 48, 2), // L3
				r(64, 14, 2, 16), // налево: V3 на север
				r(64, 12, 50, 2), // L4 к свету
				r(76, 38, 32, 2), // направо: длинный крюк…
				r(106, 20, 2, 20),
				r(72, 20, 36, 2),
				r(72, 14, 2, 7), // …и обратно к L4
				r(34, 60, 2, 3), // тупичок из q7
				...Object.values(C_ROOMS)
			],
			[
				[88, 69],
				[93, 69],
				[88, 70],
				[93, 70],
				[61, 33],
				[70, 33],
				[61, 38],
				[70, 38]
			],
			[
				...acrossH(18, 72),
				...chainHaz(C_CHAINS),
				...acrossH(103, 72),
				...acrossV(115, 63),
				...acrossH(100, 54),
				[74, 54, 3],
				[76, 55, 3],
				...acrossH(22, 54),
				...acrossH(20, 36),
				[44, 36, 4],
				[44, 37, 4],
				...acrossH(52, 36, 2),
				...acrossH(53, 36, 2),
				...acrossV(64, 22),
				...acrossH(70, 12),
				...acrossH(104, 12),
				// направо — гадко: лужи и ящики на каждом шагу
				...acrossH(82, 38, 2),
				...acrossH(83, 38, 2),
				...acrossH(92, 38, 2),
				...acrossH(93, 38, 2),
				[98, 38, 3],
				[100, 39, 3],
				...acrossV(106, 30),
				...acrossH(90, 20, 2),
				...acrossH(91, 20, 2),
				[80, 20, 3],
				[80, 21, 3]
			]
		),
	rooms: C_ROOMS,
	/** откуда выползает туман (открытая дверь за спиной) */
	origin: { x: 6, y: 76 },
	start: { x: 7.5, y: 71.6 },
	lokiStart: { x: 9.6, y: 72.2 },
	lamps: [
		{ x: 54, y: 66 },
		{ x: 61, y: 66 },
		{ x: 58, y: 49 },
		{ x: 65, y: 49 },
		{ x: 30, y: 65 },
		{ x: 90, y: 65 },
		{ x: 100, y: 53 },
		{ x: 84, y: 49 },
		{ x: 34, y: 47 },
		{ x: 6, y: 49 },
		{ x: 6, y: 30 },
		{ x: 30, y: 31 },
		{ x: 66, y: 29 },
		{ x: 86, y: 7 },
		{ x: 94, y: 7 },
		{ x: 104, y: 11 }
	],
	/** тихие места: туман почти стоит, помехи уходят */
	safe: [C_ROOMS.q2, C_ROOMS.q6],
	/** подписи цепочек слов */
	chains: C_CHAINS,
	zoneWords: r(36, 71, 4, 4),
	/** навязчивые окна: где появляются и метки, которые их закрывают */
	pop1: C_ROOMS.q3,
	marks1: [
		{ x: 91, y: 72.8 },
		{ x: 110.5, y: 70.6 },
		{ x: 115.5, y: 62 }
	],
	pop2: C_ROOMS.q7,
	marks2: [
		{ x: 31, y: 55.4 },
		{ x: 12, y: 55.4 },
		{ x: 8.5, y: 48 }
	],
	/** сгусток мыслей перекрывает коридор L2; огоньки, которые его рассеивают — в комнате с лампами */
	clot: r(48, 54, 2, 2),
	clotPts: [
		{ x: 57.4, y: 51.6 },
		{ x: 66.4, y: 51.6 },
		{ x: 61.6, y: 58.2 }
	],
	clotZone: C_ROOMS.q6,
	/** развилка: таблички, которые меняются местами; тёплый свет — на севере */
	zoneFork: C_ROOMS.fork,
	postUp: { x: 62.6, y: 31.4 },
	postRight: { x: 74.4, y: 37.6 },
	warm: { x: 64.5, y: 29.6 },
	zoneClose: r(40, 54, 8, 2),
	zoneLight: r(76, 8, 20, 10),
	lokiFork: { x: 65, y: 32.2 },
	lokiLight: { x: 100.5, y: 13.4 },
	/** конец коридора — свет; дальше x — выход на поляну */
	exitX: 117,
	light: { x: 117, y: 12 }
};

/* ---------------- ACT 04: поляна после лабиринта ---------------- */
export const MEADOW = {
	map: (): GameMap => {
		const w = 30;
		const h = 22;
		const solid = new Uint8Array(w * h);
		for (let y = 0; y < h; y++)
			for (let x = 0; x < w; x++) {
				const edge = y <= 5 || y >= h - 1 || x >= w - 1 || (x <= 1 && !(y >= 12 && y <= 13));
				solid[y * w + x] = edge ? 1 : 0;
			}
		for (const t of MEADOW.trees) solid[t.y * w + t.x] = 1;
		return { w, h, solid, haz: new Uint8Array(w * h), kind: 'meadow' };
	},
	start: { x: 0.6, y: 13.7 },
	arch: { x: 0, y: 12 },
	trees: [
		{ x: 5, y: 7 },
		{ x: 3, y: 18 },
		{ x: 9, y: 19 },
		{ x: 23, y: 7 },
		{ x: 27, y: 12 },
		{ x: 24, y: 18 },
		{ x: 18, y: 19 },
		{ x: 12, y: 17 },
		{ x: 27, y: 16 }
	],
	loki: { x: 16.6, y: 7.2 },
	hero: { x: 14.6, y: 7.4 },
	lokiOut: { x: 3.2, y: 13.6 }
};

/* ---------------- отрисовка ---------------- */
function hash(x: number, y: number, s = 0) {
	let n = (x * 374761393 + y * 668265263 + s * 2147483647) | 0;
	n = Math.imul(n ^ (n >>> 13), 1274126177);
	return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}
export { hash };

/** Препятствие на клетке пола: 1 трещина-провал, 2 лужа, 3 ящик, 4 камень */
function drawHaz(g: CanvasRenderingContext2D, k: number, X: number, Y: number, tx: number, ty: number, p: Palette) {
	if (k === 1) {
		// провал: рваные края, внутри темно, верхняя кромка — светлее (видна глубина)
		for (let y = 2; y < 14; y++) {
			const l = 1 + Math.floor(hash(tx, ty * 16 + y, 3) * 3);
			const r2 = 15 - Math.floor(hash(tx, ty * 16 + y, 4) * 3);
			g.fillStyle = y < 4 ? p.edge : y < 6 ? p.faceLo : '#010103';
			g.fillRect(X + l, Y + y, r2 - l, 1);
		}
		g.fillStyle = p.ink;
		g.globalAlpha = 0.35;
		g.fillRect(X + 4 + Math.floor(hash(tx, ty, 5) * 7), Y + 9, 2, 1);
		g.globalAlpha = 1;
	} else if (k === 2) {
		// лужа: тёмная вода с бликом
		for (let y = 2; y < 14; y++) {
			const half = Math.round(7 * Math.sqrt(1 - ((y - 8) / 6.5) ** 2));
			g.fillStyle = y < 5 ? '#1d2a4a' : '#0b1124';
			g.fillRect(X + 8 - half, Y + y, half * 2, 1);
		}
		g.fillStyle = '#5e7fb8';
		g.fillRect(X + 4, Y + 5, 4, 1);
		g.fillRect(X + 10, Y + 9, 2, 1);
	} else if (k === 3) {
		// ящик
		g.fillStyle = 'rgba(0,0,0,.35)';
		g.fillRect(X + 2, Y + 13, 13, 2);
		g.fillStyle = '#1a120b';
		g.fillRect(X + 1, Y + 1, 14, 13);
		g.fillStyle = '#7a5531';
		g.fillRect(X + 2, Y + 2, 12, 11);
		g.fillStyle = '#9a6d3e';
		g.fillRect(X + 2, Y + 2, 12, 3);
		g.fillStyle = '#4f361e';
		g.fillRect(X + 2, Y + 7, 12, 1);
		g.fillRect(X + 4, Y + 5, 1, 8);
		g.fillRect(X + 11, Y + 5, 1, 8);
	} else if (k === 5) {
		// цепочка слов ACEDIA: светящиеся обрывки букв поперёк прохода
		g.fillStyle = 'rgba(20,10,40,.55)';
		g.fillRect(X, Y + 3, 16, 10);
		for (let i = 0; i < 3; i++) {
			const lx = X + 1 + i * 5;
			g.fillStyle = hash(tx + i, ty, 6) > 0.5 ? '#b49bff' : '#7b5cff';
			g.fillRect(lx, Y + 5, 3, 1);
			g.fillRect(lx + (hash(tx, ty + i, 7) > 0.5 ? 0 : 2), Y + 6, 1, 4);
			g.fillRect(lx, Y + 10, 3, 1);
			if (hash(tx, i, 8) > 0.4) g.fillRect(lx + 1, Y + 8, 2, 1);
		}
		g.fillStyle = '#e8e4ff';
		g.fillRect(X + 2 + Math.floor(hash(tx, ty, 9) * 10), Y + 4, 1, 1);
	} else if (k === 4) {
		// камень
		g.fillStyle = 'rgba(0,0,0,.35)';
		g.fillRect(X + 2, Y + 12, 12, 3);
		g.fillStyle = '#20212b';
		g.fillRect(X + 2, Y + 4, 12, 9);
		g.fillRect(X + 4, Y + 2, 8, 2);
		g.fillStyle = '#5a5e72';
		g.fillRect(X + 3, Y + 4, 10, 8);
		g.fillRect(X + 5, Y + 3, 6, 1);
		g.fillStyle = '#7c8199';
		g.fillRect(X + 5, Y + 4, 4, 2);
	}
}

/** «Запечь» карту лабиринта в картинку (пол, фасады, верх стен, тени) */
export function renderMaze(m: GameMap, p: Palette): HTMLCanvasElement {
	const c = document.createElement('canvas');
	c.width = m.w * TILE;
	c.height = m.h * TILE;
	const g = c.getContext('2d')!;
	g.fillStyle = p.void;
	g.fillRect(0, 0, c.width, c.height);
	const S = (x: number, y: number) => isSolid(m, x, y);
	for (let ty = 0; ty < m.h; ty++)
		for (let tx = 0; tx < m.w; tx++) {
			const X = tx * TILE;
			const Y = ty * TILE;
			if (!S(tx, ty)) {
				g.fillStyle = p.floor;
				g.fillRect(X, Y, TILE, TILE);
				// плитка пола: крупная шахматка + редкие точки
				if ((tx + ty) % 2 === 0) {
					g.fillStyle = p.floor2;
					g.fillRect(X + 1, Y + 1, TILE - 2, TILE - 2);
				}
				if (hash(tx, ty) > 0.7) {
					g.fillStyle = p.dot;
					g.fillRect(X + 3 + Math.floor(hash(tx, ty, 1) * 9), Y + 3 + Math.floor(hash(tx, ty, 2) * 9), 2, 1);
				}
				// тень от стены сверху
				if (S(tx, ty - 1)) {
					g.fillStyle = 'rgba(0,0,0,.35)';
					g.fillRect(X, Y, TILE, 3);
				}
				const hz = hazAt(m, tx, ty);
				if (hz) drawHaz(g, hz, X, Y, tx, ty, p);
			} else if (!S(tx, ty + 1)) {
				// фасад стены: кирпич
				g.fillStyle = p.face;
				g.fillRect(X, Y, TILE, TILE);
				g.fillStyle = p.mortar;
				for (let row = 0; row < 4; row++) {
					g.fillRect(X, Y + row * 4 + 3, TILE, 1);
					const off = row % 2 ? 4 : 0;
					g.fillRect(X + ((off + 0) % TILE), Y + row * 4, 1, 3);
					g.fillRect(X + ((off + 8) % TILE), Y + row * 4, 1, 3);
				}
				g.fillStyle = p.faceHi;
				g.fillRect(X, Y, TILE, 1);
				g.fillStyle = p.faceLo;
				g.fillRect(X, Y + TILE - 2, TILE, 2);
			} else {
				g.fillStyle = p.top;
				g.fillRect(X, Y, TILE, TILE);
				// кромка стены вдоль прохода
				g.fillStyle = p.edge;
				const open = (x: number, y: number) => !S(x, y) || (S(x, y) && !S(x, y + 1));
				if (open(tx, ty + 1)) g.fillRect(X, Y + TILE - 1, TILE, 1);
				if (open(tx - 1, ty)) g.fillRect(X, Y, 1, TILE);
				if (open(tx + 1, ty)) g.fillRect(X + TILE - 1, Y, 1, TILE);
				if (open(tx, ty - 1) && !S(tx, ty - 1)) g.fillRect(X, Y, TILE, 1);
			}
		}
	return c;
}

const MP = { sky1: '#6fa8dc', sky2: '#f7c98b', sky3: '#f39a6b', sun: '#fff1b8', grass: '#5d9a49', grass2: '#69a852', grass3: '#4d8a3e', rim: '#3d6e33', stone: '#5b5f74', stone2: '#474a5c', stoneHi: '#767b93', dark: '#0d0b18' };

/** Поляна: небо с закатом за обрывом, трава с цветами, каменная стена с аркой слева */
export function renderMeadow(m: GameMap): HTMLCanvasElement {
	const c = document.createElement('canvas');
	c.width = m.w * TILE;
	c.height = m.h * TILE;
	const g = c.getContext('2d')!;
	// небо (ряды 0..5) — полосами, без плавного градиента: пиксельно
	const skyH = 6 * TILE;
	const bands = ['#5f97cf', '#79acd9', '#9cc0dc', '#c9cfc7', '#f2d39a', '#f7b880', '#f39a6b'];
	bands.forEach((col, i) => {
		g.fillStyle = col;
		g.fillRect(0, Math.floor((i * skyH) / bands.length), c.width, Math.ceil(skyH / bands.length) + 1);
	});
	// солнце у горизонта
	const sx = 19 * TILE;
	const sy = skyH - 10;
	g.fillStyle = '#ffe2a0';
	for (let dy = -18; dy <= 0; dy++) {
		const half = Math.floor(Math.sqrt(18 * 18 - dy * dy));
		g.fillRect(sx - half, sy + dy, half * 2, 1);
	}
	g.fillStyle = MP.sun;
	for (let dy = -13; dy <= 0; dy++) {
		const half = Math.floor(Math.sqrt(13 * 13 - dy * dy));
		g.fillRect(sx - half, sy + dy, half * 2, 1);
	}
	// облака
	g.fillStyle = 'rgba(255,255,255,.75)';
	for (const [cx, cy, cw] of [
		[40, 18, 46],
		[150, 30, 30],
		[250, 12, 54],
		[380, 26, 40]
	]) {
		g.fillRect(cx, cy, cw, 4);
		g.fillRect(cx + 6, cy - 3, cw - 14, 3);
	}
	// дальние холмы
	g.fillStyle = '#7f8fae';
	for (let x = 0; x < c.width; x++) {
		const hh = 6 + Math.round(4 * Math.sin(x / 23) + 3 * Math.sin(x / 9 + 1));
		g.fillRect(x, skyH - hh, 1, hh);
	}
	// трава
	for (let ty = 6; ty < m.h; ty++)
		for (let tx = 0; tx < m.w; tx++) {
			const X = tx * TILE;
			const Y = ty * TILE;
			g.fillStyle = (tx + ty) % 2 ? MP.grass : MP.grass2;
			g.fillRect(X, Y, TILE, TILE);
			for (let i = 0; i < 3; i++) {
				g.fillStyle = MP.grass3;
				g.fillRect(X + Math.floor(hash(tx, ty, i) * 14), Y + Math.floor(hash(tx, ty, i + 9) * 14), 1, 2);
			}
			const f = hash(tx, ty, 7);
			if (f > 0.8 && ty > 6) {
				g.fillStyle = ['#ffd84a', '#ffffff', '#ff9ec4', '#b9a2ff'][Math.floor(hash(tx, ty, 8) * 4)];
				const fx = X + 4 + Math.floor(hash(tx, ty, 3) * 8);
				const fy = Y + 4 + Math.floor(hash(tx, ty, 4) * 8);
				g.fillRect(fx, fy, 2, 2);
				g.fillStyle = '#e8a33a';
				g.fillRect(fx, fy, 1, 1);
			}
		}
	// кромка обрыва
	g.fillStyle = MP.rim;
	g.fillRect(0, 6 * TILE, c.width, 3);
	g.fillStyle = '#86c06a';
	g.fillRect(0, 6 * TILE + 3, c.width, 1);
	// каменная стена слева с аркой, кусты снизу, деревья справа
	for (let ty = 6; ty < m.h; ty++)
		for (let tx = 0; tx <= 1; tx++) {
			const X = tx * TILE;
			const Y = ty * TILE;
			const arch = ty >= 12 && ty <= 13;
			g.fillStyle = arch ? MP.dark : (tx + ty) % 2 ? MP.stone : MP.stone2;
			g.fillRect(X, Y, TILE, TILE);
			if (!arch) {
				g.fillStyle = MP.stoneHi;
				g.fillRect(X, Y, TILE, 1);
				g.fillRect(X, Y + 8, 7, 1);
			}
		}
	g.fillStyle = MP.stoneHi;
	g.fillRect(0, 12 * TILE - 2, 2 * TILE, 2);
	for (let tx = 0; tx < m.w; tx++) {
		g.fillStyle = '#3f7a35';
		g.fillRect(tx * TILE, (m.h - 1) * TILE, TILE, TILE);
		g.fillStyle = '#356a2c';
		g.fillRect(tx * TILE + 2, (m.h - 1) * TILE + 2, 12, 5);
	}
	for (let ty = 6; ty < m.h; ty++) {
		g.fillStyle = '#3f7a35';
		g.fillRect((m.w - 1) * TILE, ty * TILE, TILE, TILE);
	}
	return c;
}

/** Дерево поляны (крона + ствол), рисуется по глубине вместе с персонажами */
export function drawTree(g: CanvasRenderingContext2D, x: number, y: number) {
	g.fillStyle = '#5b3a24';
	g.fillRect(x + 6, y - 6, 4, 8);
	g.fillStyle = '#245a2a';
	g.fillRect(x - 3, y - 26, 22, 18);
	g.fillRect(x + 1, y - 30, 14, 26);
	g.fillStyle = '#2f7334';
	g.fillRect(x - 1, y - 26, 16, 12);
	g.fillRect(x + 3, y - 29, 9, 4);
	g.fillStyle = '#4c9a46';
	g.fillRect(x + 2, y - 25, 5, 3);
	g.fillStyle = '#0d1a10';
	g.fillRect(x - 3, y - 9, 22, 1);
}
