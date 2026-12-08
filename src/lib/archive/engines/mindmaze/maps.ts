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
	kind: 'maze' | 'meadow';
}

const r = (x: number, y: number, w: number, h: number): Rect => ({ x, y, w, h });

function carve(w: number, h: number, rects: Rect[]): GameMap {
	const solid = new Uint8Array(w * h).fill(1);
	for (const q of rects) for (let y = q.y; y < q.y + q.h; y++) for (let x = q.x; x < q.x + q.w; x++) if (x >= 0 && y >= 0 && x < w && y < h) solid[y * w + x] = 0;
	return { w, h, solid, kind: 'maze' };
}

export const isSolid = (m: GameMap, tx: number, ty: number) => tx < 0 || ty < 0 || tx >= m.w || ty >= m.h || m.solid[ty * m.w + tx] === 1;

/* ---------------- ACT 01–02: лабиринт разума ---------------- */
export const MAZE = {
	map: () =>
		carve(48, 32, [
			r(2, 20, 30, 2), // длинный стартовый коридор
			r(12, 9, 2, 11), // наверх — к комнате-двойнику
			r(8, 5, 10, 4), // пустая комната, похожая на комнату с табличкой
			r(20, 22, 2, 5), // вниз
			r(20, 26, 22, 2), // повторяющийся коридор — тупик
			r(30, 13, 2, 7), // к комнате с табличкой
			r(24, 13, 2, 7), // вторая дорога туда же (круг)
			r(24, 8, 12, 5), // комната с табличкой
			r(36, 10, 4, 2), // проход к залу
			r(40, 3, 4, 9) // длинный зал к главной двери
		]),
	start: { x: 3.5, y: 21 },
	sign: { x: 30, y: 8 },
	/** главная дверь — два тайла стены над залом */
	door: { x: 41, y: 2 },
	room: r(24, 8, 12, 5),
	walls: [
		{ x: 6, y: 19, key: 'exit' },
		{ x: 16, y: 19, key: 'back' },
		{ x: 12, y: 4, key: 'empty' },
		{ x: 25, y: 25, key: 'again' },
		{ x: 31, y: 25, key: 'again2' },
		{ x: 37, y: 25, key: 'again3' }
	] as Wall[],
	/** места, где приходят мысли (каждое — один раз; мысли идут по порядку) */
	thoughts: [r(7, 20, 1, 2), r(16, 20, 1, 2), r(12, 13, 2, 1), r(10, 5, 6, 4), r(27, 26, 1, 2), r(39, 26, 1, 2), r(24, 16, 2, 1), r(30, 16, 2, 1), r(26, 9, 8, 3), r(36, 10, 1, 2), r(40, 7, 4, 1)],
	/** точки сцен ACT 02 (стопы персонажей, в тайлах) */
	loki: { x: 30.5, y: 10.6 },
	hero: { x: 30.5, y: 12.7 },
	lokiSign: { x: 32.3, y: 9.6 },
	lokiPath: [
		{ x: 33.5, y: 10.9 },
		{ x: 37.5, y: 10.9 },
		{ x: 42.9, y: 10.9 },
		{ x: 42.9, y: 4.5 }
	],
	heroPath: [
		{ x: 32, y: 11.6 },
		{ x: 37.5, y: 11.6 },
		{ x: 41, y: 11.6 },
		{ x: 41, y: 6.2 }
	]
};

/* ---------------- ACT 03: погоня ---------------- */
export const CHASE = {
	map: () =>
		carve(72, 48, [
			r(4, 40, 3, 7),
			r(4, 38, 26, 3),
			r(27, 28, 3, 11),
			r(10, 28, 18, 3),
			r(10, 18, 3, 11),
			r(10, 18, 30, 3), // к развилке
			r(37, 8, 3, 11), // НАЛЕВО (на север) — короткий путь
			r(37, 8, 20, 3),
			r(37, 21, 3, 8), // направо (на юг) — длинный и мерзкий крюк
			r(37, 26, 20, 3),
			r(54, 9, 3, 20),
			r(56, 8, 16, 3) // последний коридор к свету
		]),
	/** откуда выползает туман (открытая дверь за спиной) */
	origin: { x: 5, y: 46 },
	start: { x: 5.5, y: 41.6 },
	lokiStart: { x: 7, y: 42.2 },
	lamps: [
		{ x: 8, y: 37 },
		{ x: 16, y: 37 },
		{ x: 24, y: 37 },
		{ x: 14, y: 27 },
		{ x: 22, y: 27 },
		{ x: 16, y: 17 },
		{ x: 26, y: 17 },
		{ x: 34, y: 17 },
		{ x: 44, y: 7 },
		{ x: 50, y: 7 },
		{ x: 60, y: 7 },
		{ x: 66, y: 7 }
	],
	zoneLeft: r(30, 18, 6, 3),
	zoneClose: r(10, 21, 3, 4),
	zoneLight: r(51, 8, 6, 8),
	lokiFork: { x: 38.5, y: 13.2 },
	lokiLight: { x: 63.5, y: 9.4 },
	exitX: 69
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
		return { w, h, solid, kind: 'meadow' };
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
