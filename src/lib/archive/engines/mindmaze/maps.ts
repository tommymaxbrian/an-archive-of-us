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
	/** препятствия на полу, через которые можно перепрыгнуть (ПРОБЕЛ): 0 нет, 1 трещина, 2 лужа, 3 ящик, 4 камень */
	haz: Uint8Array;
	kind: 'maze' | 'meadow';
}
export type Haz = [x: number, y: number, kind: 1 | 2 | 3 | 4];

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

export const isSolid = (m: GameMap, tx: number, ty: number) => tx < 0 || ty < 0 || tx >= m.w || ty >= m.h || m.solid[ty * m.w + tx] === 1;
export const hazAt = (m: GameMap, tx: number, ty: number) => (tx < 0 || ty < 0 || tx >= m.w || ty >= m.h ? 0 : m.haz[ty * m.w + tx]);

/* ---------------- ACT 01–02: лабиринт разума — спираль ----------------
 * Путь закручивается от края к центру тремя витками (A → B → C), в центре — последняя комната с главной дверью.
 * На витках — комнаты на пути, пустые тупики, комнаты-двойники, колонны; препятствия учат прыгать.
 * Кратчайший путь ≈ 600 клеток ≈ 2,5 мин обычной ходьбы (замер — tests/site.spec.ts / docs/TASKS.md).
 */
const M_ROOMS = {
	r1: r(20, 60, 10, 9), // пустая комната
	r2: r(44, 60, 10, 9), // двойник первой — «ты здесь уже была»
	r3: r(64, 58, 14, 12), // зал с колоннами
	r4: r(80, 40, 8, 8), // тупик справа
	r5: r(82, 2, 10, 9), // угловая
	r6: r(40, 2, 14, 10), // комната с табличкой правил
	r7: r(60, 11, 12, 4), // низкая пустая галерея (тупик)
	r8: r(14, 2, 12, 10), // двойник комнаты с табличкой, но без таблички
	r9: r(8, 24, 6, 10), // узкий тупик слева
	r10: r(2, 38, 8, 7), // ниша на левом витке
	r11: r(30, 50, 10, 8), // «повтор»
	r12: r(69, 30, 8, 8), // тупик на втором витке
	r13: r(38, 13, 12, 8), // комната с тремя выходами (один — в никуда)
	r15: r(42, 44, 10, 7), // ещё один двойник
	final: r(28, 30, 22, 12) // последняя комната: главная дверь и Локи
};
export const MAZE = {
	map: () =>
		carve(
			96,
			72,
			[
				r(3, 64, 88, 2), // виток A: низ (старт слева)
				r(89, 6, 2, 60), // A: справа вверх
				r(5, 6, 86, 2), // A: верх, налево
				r(5, 6, 2, 50), // A: слева вниз
				r(5, 54, 74, 2), // виток B: низ, направо
				r(77, 16, 2, 40), // B: вверх
				r(15, 16, 64, 2), // B: верх, налево
				r(15, 16, 2, 30), // B: вниз
				r(15, 44, 52, 2), // виток C: направо
				r(65, 26, 2, 20), // C: вверх
				r(25, 26, 42, 2), // C: налево
				r(30, 28, 2, 2), // вход в последнюю комнату
				r(88, 43, 1, 2), // дверной проём в тупик r4
				r(66, 8, 2, 3), // проход к галерее r7
				r(7, 28, 1, 2), // проём в тупик r9
				r(43, 21, 2, 3), // коридор в никуда из r13
				...Object.values(M_ROOMS)
			],
			// колонны в зале r3 (вне прохода)
			[
				[67, 60],
				[74, 60],
				[67, 61],
				[74, 61],
				[67, 67],
				[74, 67],
				[67, 68],
				[74, 68]
			],
			[
				...acrossH(12, 64), // первая трещина — учимся прыгать
				[58, 64, 3],
				[60, 65, 3], // ящики «змейкой»: обойти или перепрыгнуть
				...acrossH(84, 64),
				...acrossV(89, 48, 2),
				...acrossV(89, 49, 2), // лужа
				...acrossH(34, 6),
				[64, 6, 4],
				[64, 7, 4], // завал из камней
				...acrossV(5, 18),
				...acrossV(5, 50, 2),
				[50, 54, 3],
				[52, 55, 3],
				...acrossH(66, 54),
				...acrossV(77, 46),
				...acrossH(60, 16, 2),
				...acrossH(61, 16, 2),
				...acrossH(28, 16),
				[15, 30, 3],
				[16, 33, 3],
				...acrossH(24, 44),
				[58, 44, 4],
				[58, 45, 4],
				...acrossV(65, 36),
				...acrossH(55, 26, 2),
				...acrossH(56, 26, 2)
			]
		),
	start: { x: 4.5, y: 65 },
	sign: { x: 46, y: 3 },
	/** копия правил у главной двери — её читает Локи */
	plaque: { x: 42, y: 29 },
	/** главная дверь — два тайла стены над последней комнатой */
	door: { x: 38, y: 29 },
	room: M_ROOMS.final,
	rooms: M_ROOMS,
	walls: [
		{ x: 8, y: 63, key: 'exit' },
		{ x: 60, y: 53, key: 'back' },
		{ x: 19, y: 1, key: 'empty' },
		{ x: 48, y: 59, key: 'again' },
		{ x: 34, y: 49, key: 'again2' },
		{ x: 46, y: 43, key: 'again3' }
	] as Wall[],
	/** комнаты, где приходят мысли (каждая — один раз; мысли идут по порядку и не чаще раза в 20 с) */
	thoughts: [M_ROOMS.r1, M_ROOMS.r2, M_ROOMS.r5, M_ROOMS.r9, M_ROOMS.r11, M_ROOMS.r12, M_ROOMS.r13, M_ROOMS.r15, M_ROOMS.r7, M_ROOMS.r4],
	/** точки сцен ACT 02 (стопы персонажей, в тайлах) */
	loki: { x: 42.5, y: 31.3 },
	hero: { x: 39.5, y: 35.6 },
	lokiSign: { x: 43.6, y: 31.4 },
	lokiPath: [
		{ x: 40.5, y: 33 },
		{ x: 36.6, y: 33 },
		{ x: 36.6, y: 31.5 }
	],
	heroPath: [
		{ x: 39, y: 34.2 },
		{ x: 39, y: 32.4 }
	],
	lokiAside: { x: 36.2, y: 33.2 }
};

/* ---------------- ACT 03: погоня ----------------
 * Змейка из четырёх длинных коридоров с комнатами: L1 (низ, направо) → L2 (налево) → L3 (направо) → развилка F.
 * Налево (на север) — короткий путь к свету; направо — длинный мерзкий крюк (Локи предупреждает).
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
				[40, 72, 3],
				[42, 73, 3],
				...acrossH(46, 72, 2),
				...acrossH(47, 72, 2),
				...acrossH(70, 72),
				[78, 72, 3],
				[78, 73, 3],
				...acrossH(103, 72),
				...acrossV(115, 63),
				...acrossH(100, 54),
				[74, 54, 3],
				[76, 55, 3],
				...acrossH(48, 54, 2),
				...acrossH(49, 54, 2),
				...acrossH(22, 54),
				...acrossV(8, 45),
				...acrossH(20, 36),
				[44, 36, 4],
				[44, 37, 4],
				...acrossH(52, 36, 2),
				...acrossH(53, 36, 2),
				...acrossV(64, 22),
				...acrossH(70, 12),
				[80, 12, 3],
				[82, 13, 3],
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
	zoneLeft: C_ROOMS.fork,
	zoneClose: r(40, 54, 12, 2),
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
