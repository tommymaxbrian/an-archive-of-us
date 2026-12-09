/**
 * DIA NOCHE — модель бара (одна сцена без загрузок), восстановлена по плану автора
 * (content/3d/dia noche/Скриншот 07-12-2026 193217.jpg) и подписанным фото фасада и зала.
 *
 * Координаты в метрах, вид сверху (как на плане): x — вправо (восток), z — вниз (юг).
 *   Зал x 0..13, z 0..10, потолок 3 м.
 *   Север-запад: служебные помещения (закрыты, «PRIVADO»), под ними кладовка и туалет «занято».
 *   Стойка — длинная, вдоль зала (x 7.9..8.5, z 0..5.2), бармен — с западной стороны, гости — с восточной.
 *   Запад: туалет (x 0..3.6, z 5..7.2, дверь на юг), кикер и дартс, диван у южной стены.
 *   Восток: вход «с пластинок» (z 2.2..3.4) с автоматами по бокам, диджей у стены, диваны на севере и юге.
 *   Юг: вход с террасы (x 5.4..6.8), терраса со столиками (юго-восток), за углом — улица с пластинками.
 *
 * Геометрия — в духе GTA III / VC: скруглённые края, гладкие цилиндры, тела вращения;
 * всё неподвижное склеивается по материалам в несколько больших сеток (быстро рисуется).
 * Возвращает: стены и мебель для столкновений, точки взаимодействия, хрупкие вещи, анимацию.
 */
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeBufferGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { blobShadow } from './people.ts';
import * as X from './tex.ts';

export interface Col {
	x0: number;
	z0: number;
	x1: number;
	z1: number;
	/** стена — сквозь неё нельзя взаимодействовать */
	wall?: boolean;
}
export interface Spot {
	id: string;
	p: T.Vector3;
	r: number;
	obj?: T.Object3D;
}
export interface Breakable {
	id: string;
	x: number;
	z: number;
	r: number;
	obj: T.Object3D;
}

/** Ключевые точки бара — для движка (люди, квесты) и тестов */
export const PLACES = {
	start: { x: 6.1, z: 13.3 },
	terraceDoor: { x: 6.1, z: 10 },
	vinylDoor: { x: 13, z: 2.8 },
	toiletDoor: { x: 2.9, z: 7.2 },
	toiletIn: { x: 1.6, z: 6.2 },
	counterFront: { x: 9.0, z: 2.6 },
	lighter: { x: 13.32, z: 11.78 },
	cornerTable: { x: 12.6, z: 11.6 },
	fallenVinyl: { x: 13.85, z: 1.25 },
	hook: { x: 13.03, z: 1.0 },
	mystery: { x: 11.0, z: 1.55 },
	lucasSpot: { x: 12.0, z: 2.75 },
	lucasEnter: { x: 15.2, z: 2.8 }
};

export function buildWorld(scene: T.Scene) {
	const cols: Col[] = [];
	const spots: Spot[] = [];
	const breakables: Breakable[] = [];
	const anim: ((t: number, dt: number) => void)[] = [];

	/* ---------- материалы (UV считаются по мировым метрам — рисунок не растягивается) ---------- */
	const lam = (c: string | number, map?: T.Texture, tile?: [number, number]) => {
		const m = new T.MeshLambertMaterial({ color: c, map: map ?? null });
		m.userData.tile = tile;
		return m;
	};
	const glow = (c: string | number) => new T.MeshBasicMaterial({ color: c });
	const M = {
		wall: lam('#ffffff', X.wallIn(), [2, 3]),
		wallDark: lam('#2c2a33'),
		floor: lam('#ffffff', X.floorWood(), [1.6, 1.6]),
		ceil: lam('#ffffff', X.ceilingTiles(), [0.6, 0.6]),
		pave: lam('#ffffff', X.paving(), [1, 1]),
		asph: lam('#ffffff', X.asphalt(), [2, 2]),
		facade: lam('#ffffff', X.facade(), [2, 3]),
		grey: lam('#4a4850'),
		upper: lam('#ffffff', X.upperFloors(0.4), [2.6, 3]),
		upper2: lam('#c9d0e8', X.upperFloors(0.5), [2.6, 3]),
		tiles: lam('#ffffff', X.tiles(), [0.8, 0.8]),
		dark: lam('#232127'),
		wood: lam('#5a3a26'),
		woodL: lam('#a0724a'),
		woodT: lam('#b98455'),
		metal: new T.MeshPhongMaterial({ color: '#9a9ca4', shininess: 60, specular: '#555' }),
		chrome: new T.MeshPhongMaterial({ color: '#c8ccd4', shininess: 90, specular: '#888' }),
		black: lam('#121214'),
		counter: lam('#2a1416'),
		counterTop: new T.MeshPhongMaterial({ color: '#4a2a20', shininess: 40, specular: '#3a2a2a' }),
		lav: lam('#8a84b8'),
		sofa: lam('#3d3b5a'),
		sofaRed: lam('#8a1a24'),
		orange: lam('#e8742a'),
		panel: lam('#ee6a1c'),
		beige: lam('#e4d7b8'),
		red: lam('#b01822'),
		green: lam('#2f5a2a'),
		leaf: lam('#3f7a34'),
		white: new T.MeshPhongMaterial({ color: '#eceae4', shininess: 50 }),
		glass: new T.MeshPhongMaterial({ color: '#8aa8c8', transparent: true, opacity: 0.3, depthWrite: false, shininess: 90, side: T.DoubleSide }),
		window: new T.MeshPhongMaterial({ color: '#1a2438', transparent: true, opacity: 0.55, shininess: 100, specular: '#8090b0' }),
		beer: new T.MeshLambertMaterial({ color: '#e8b04a', transparent: true, opacity: 0.88 }),
		foam: lam('#f2ead8'),
		redLed: glow('#ff2030'),
		cyanLed: glow('#40e8ff'),
		pinkLed: glow('#ff3ea5'),
		bulb: glow('#ffd79a')
	};

	/** Пересчитать UV геометрии в мировых координатах (по направлению нормали) */
	function worldUVGeo(g: T.BufferGeometry, tile: [number, number]) {
		const pos = g.getAttribute('position') as T.BufferAttribute;
		const nor = g.getAttribute('normal') as T.BufferAttribute;
		const uv = g.getAttribute('uv') as T.BufferAttribute;
		if (!uv) return;
		for (let k = 0; k < pos.count; k++) {
			const nx = Math.abs(nor.getX(k));
			const ny = Math.abs(nor.getY(k));
			const x = pos.getX(k);
			const y = pos.getY(k);
			const z = pos.getZ(k);
			if (ny > 0.5) uv.setXY(k, x / tile[0], z / tile[1]);
			else if (nx > 0.5) uv.setXY(k, z / tile[0], y / tile[1]);
			else uv.setXY(k, x / tile[0], y / tile[1]);
		}
		uv.needsUpdate = true;
	}

	/* ---------- «склейка» неподвижных вещей по материалам ---------- */
	const batch = new Map<T.Material, T.BufferGeometry[]>();
	const mtx = new T.Matrix4();
	const qq = new T.Quaternion();
	const ee = new T.Euler();
	/** Положить геометрию в мир (x,y,z — центр, ry/rx/rz — поворот) — она склеится с остальными такого же материала */
	function S(geo: T.BufferGeometry, m: T.Material, x: number, y: number, z: number, ry = 0, rx = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
		ee.set(rx, ry, rz);
		qq.setFromEuler(ee);
		mtx.compose(new T.Vector3(x, y, z), qq, new T.Vector3(sx, sy, sz));
		let g = geo.index ? geo.toNonIndexed() : geo.clone();
		geo.dispose();
		g.applyMatrix4(mtx);
		// у всех склеиваемых одинаковый набор атрибутов
		for (const a of Object.keys(g.attributes)) if (a !== 'position' && a !== 'normal' && a !== 'uv') g.deleteAttribute(a);
		if (!g.getAttribute('uv')) g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array((g.getAttribute('position') as T.BufferAttribute).count * 2), 2));
		const tile = m.userData.tile as [number, number] | undefined;
		if (tile) worldUVGeo(g, tile);
		const list = batch.get(m) ?? [];
		list.push(g);
		batch.set(m, list);
		return g;
	}
	/** Скруглённая коробка по углам (склеивается); col — добавить в столкновения */
	function RB(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, m: T.Material, col: false | 'solid' | 'wall' = false, r = 0.025) {
		const w = x1 - x0;
		const h = y1 - y0;
		const d = z1 - z0;
		const rr = Math.min(r, w / 2.05, h / 2.05, d / 2.05);
		S(rr > 0.004 ? new RoundedBoxGeometry(w, h, d, 2, rr) : new T.BoxGeometry(w, h, d), m, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
		if (col) cols.push({ x0, z0, x1, z1, wall: col === 'wall' });
	}
	/** Плоская коробка (стены, пол) — по углам; разные материалы по граням: [+x, -x, +y, -y, +z, -z] */
	function B(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, m: T.Material | T.Material[], col: false | 'solid' | 'wall' = false) {
		const w = x1 - x0;
		const h = y1 - y0;
		const d = z1 - z0;
		if (Array.isArray(m)) {
			// каждую грань — отдельной плоскостью в свою «склейку»
			const cx = (x0 + x1) / 2;
			const cy = (y0 + y1) / 2;
			const cz = (z0 + z1) / 2;
			S(new T.PlaneGeometry(d, h), m[0], x1, cy, cz, Math.PI / 2);
			S(new T.PlaneGeometry(d, h), m[1], x0, cy, cz, -Math.PI / 2);
			S(new T.PlaneGeometry(w, d), m[2], cx, y1, cz, 0, -Math.PI / 2);
			S(new T.PlaneGeometry(w, d), m[3], cx, y0, cz, 0, Math.PI / 2);
			S(new T.PlaneGeometry(w, h), m[4], cx, cy, z1);
			S(new T.PlaneGeometry(w, h), m[5], cx, cy, z0, Math.PI);
		} else S(new T.BoxGeometry(w, h, d), m, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
		if (col) cols.push({ x0, z0, x1, z1, wall: col === 'wall' });
	}
	/** Отдельный (не склеенный) объект — то, что прячется, двигается или анимируется */
	function solo(geo: T.BufferGeometry, m: T.Material | T.Material[], x: number, y: number, z: number, ry = 0, rx = 0, rz = 0) {
		const o = new T.Mesh(geo, m);
		o.position.set(x, y, z);
		o.rotation.set(rx, ry, rz);
		scene.add(o);
		return o;
	}
	const col = (x0: number, z0: number, x1: number, z1: number, wall = false) => cols.push({ x0, z0, x1, z1, wall });
	const cyl = (rt: number, rb: number, h: number, seg = 16, open = false) => new T.CylinderGeometry(rt, rb, h, seg, 1, open);
	const shadow = (x: number, z: number, rx: number, rz = rx, a = 0.45) => {
		const s = blobShadow(rx, rz, a);
		s.position.set(x, 0.012, z);
		scene.add(s);
	};

	/* ---------- мебель и предметы ---------- */

	/** Стол: скруглённая столешница + ножка-колонна с крестовиной (или четыре ножки) */
	function table(x: number, z: number, w: number, d: number, top: T.Material, h = 0.74, round = false, legs: 'pedestal' | 'four' = 'pedestal') {
		if (round) S(cyl(w / 2, w / 2, 0.04, 24), top, x, h - 0.02, z);
		else RB(x - w / 2, h - 0.04, z - d / 2, x + w / 2, h, z + d / 2, top, false, 0.015);
		if (legs === 'pedestal') {
			S(cyl(0.035, 0.04, h - 0.06, 10), M.black, x, (h - 0.06) / 2 + 0.03, z);
			S(cyl(0.22, 0.24, 0.03, 16), M.black, x, 0.015, z);
		} else
			for (const [a, b] of [
				[-1, -1],
				[1, -1],
				[-1, 1],
				[1, 1]
			])
				S(cyl(0.022, 0.018, h - 0.04, 8), M.wood, x + a * (w / 2 - 0.05), (h - 0.04) / 2, z + b * (d / 2 - 0.05));
		col(x - w / 2, z - d / 2, x + w / 2, z + d / 2);
		shadow(x, z, w * 0.62, d * 0.62, 0.35);
	}

	/** Складной деревянный стул террасы (как на фото): спинка из реек, оранжевая подушка */
	function terraceChair(x: number, z: number, ry: number) {
		const g = new T.Group();
		const part = (geo: T.BufferGeometry, m: T.Material, px: number, py: number, pz: number, rx = 0, rz = 0) => {
			const o = new T.Mesh(geo, m);
			o.position.set(px, py, pz);
			o.rotation.set(rx, 0, rz);
			g.add(o);
		};
		part(new RoundedBoxGeometry(0.42, 0.04, 0.4, 2, 0.015), M.woodL, 0, 0.45, 0);
		part(new RoundedBoxGeometry(0.4, 0.05, 0.38, 2, 0.022), M.orange, 0, 0.495, 0.01);
		// ножки крест-накрест сбоку
		for (const s of [-1, 1]) {
			part(cyl(0.016, 0.016, 0.62, 6), M.woodL, s * 0.2, 0.3, 0, 0.55);
			part(cyl(0.016, 0.016, 0.62, 6), M.woodL, s * 0.2, 0.3, 0, -0.55);
			part(cyl(0.016, 0.016, 0.5, 6), M.woodL, s * 0.2, 0.72, -0.2, -0.12);
		}
		for (const y of [0.66, 0.78, 0.9]) part(new RoundedBoxGeometry(0.42, 0.06, 0.02, 1, 0.008), M.woodL, 0, y, -0.215, -0.12);
		g.position.set(x, 0, z);
		g.rotation.y = ry;
		g.updateMatrixWorld(true);
		// в склейку
		g.traverse((o) => {
			if (!(o as T.Mesh).isMesh) return;
			const m = o as T.Mesh;
			const geo = m.geometry.clone().applyMatrix4(m.matrixWorld);
			S(geo, m.material as T.Material, 0, 0, 0);
			m.geometry.dispose();
		});
		col(x - 0.2, z - 0.2, x + 0.2, z + 0.2);
	}

	/** Барный стул: круглое сиденье с мягким краем, хромированная стойка, подножка-кольцо */
	function stool(x: number, z: number, h = 0.76) {
		S(
			new T.LatheGeometry(
				[
					[0, 0],
					[0.17, 0],
					[0.19, 0.03],
					[0.185, 0.07],
					[0, 0.075]
				].map(([a, b]) => new T.Vector2(a, b)),
				20
			),
			M.black,
			x,
			h - 0.07,
			z
		);
		S(cyl(0.025, 0.025, h - 0.07, 10), M.chrome, x, (h - 0.07) / 2, z);
		const ring = new T.TorusGeometry(0.15, 0.012, 6, 20);
		ring.rotateX(Math.PI / 2);
		S(ring, M.chrome, x, 0.3, z);
		S(cyl(0.2, 0.22, 0.025, 18), M.chrome, x, 0.013, z);
		shadow(x, z, 0.24, 0.24, 0.35);
	}

	/** Диван: основание, мягкие подушки сиденья и спинки, подлокотники. axis — вдоль x или z, face — куда смотрит сидящий */
	function sofa(x0: number, z0: number, x1: number, z1: number, face: '+x' | '-x' | '+z' | '-z', m: T.Material) {
		RB(x0, 0, z0, x1, 0.25, z1, M.black, 'solid', 0.02);
		const alongX = face === '+z' || face === '-z';
		const len = alongX ? x1 - x0 : z1 - z0;
		const depth = alongX ? z1 - z0 : x1 - x0;
		const n = Math.max(1, Math.round(len / 0.75));
		const cw = len / n;
		for (let i = 0; i < n; i++) {
			const a = (alongX ? x0 : z0) + i * cw;
			if (alongX) {
				const back = face === '+z' ? z0 : z1 - 0.2;
				RB(a + 0.02, 0.25, z0 + (face === '+z' ? 0.18 : 0.02), a + cw - 0.02, 0.43, z1 - (face === '+z' ? 0.02 : 0.18), m, false, 0.06);
				RB(a + 0.03, 0.35, back, a + cw - 0.03, 0.85, back + 0.2, m, false, 0.07);
			} else {
				const back = face === '+x' ? x0 : x1 - 0.2;
				RB(x0 + (face === '+x' ? 0.18 : 0.02), 0.25, a + 0.02, x1 - (face === '+x' ? 0.02 : 0.18), 0.43, a + cw - 0.02, m, false, 0.06);
				RB(back, 0.35, a + 0.03, back + 0.2, 0.85, a + cw - 0.03, m, false, 0.07);
			}
		}
		shadow((x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) * 0.6, (z1 - z0) * 0.7, 0.35);
		void depth;
	}

	/** Бутылка — тело вращения (плечики, горлышко) */
	const bottleGeo = (h: number, r: number) =>
		new T.LatheGeometry(
			[
				[0, 0],
				[r, 0],
				[r, h * 0.58],
				[r * 0.85, h * 0.68],
				[r * 0.38, h * 0.78],
				[r * 0.33, h * 0.97],
				[r * 0.38, h],
				[0, h]
			].map(([a, b]) => new T.Vector2(a, b)),
			12
		);
	/** Стакан с пивом (отдельный объект — его можно забрать) */
	function beerGlass(x: number, y: number, z: number, full = 0.75) {
		const g = new T.Group();
		g.add(new T.Mesh(cyl(0.036, 0.029, 0.13, 14, true), M.glass));
		const liq = new T.Mesh(cyl(0.033, 0.027, 0.13 * full - 0.01, 14), M.beer);
		liq.position.y = -0.065 + (0.13 * full) / 2;
		g.add(liq);
		const fo = new T.Mesh(cyl(0.034, 0.033, 0.015, 14), M.foam);
		fo.position.y = -0.065 + 0.13 * full;
		g.add(fo);
		g.position.set(x, y + 0.065, z);
		scene.add(g);
		return g;
	}
	/** Горшок с растением: керамика (тело вращения) и куст из сфер */
	function plant(x: number, z: number, s = 1) {
		S(
			new T.LatheGeometry(
				[
					[0, 0],
					[0.16, 0],
					[0.22, 0.38],
					[0.24, 0.42],
					[0, 0.42]
				].map(([a, b]) => new T.Vector2(a * s, b * s)),
				16
			),
			M.wood,
			x,
			0,
			z
		);
		for (let i = 0; i < 5; i++) {
			const a = (i / 5) * Math.PI * 2;
			S(new T.IcosahedronGeometry(0.2 * s, 1), M.leaf, x + Math.cos(a) * 0.12 * s, (0.6 + (i % 2) * 0.18) * s, z + Math.sin(a) * 0.12 * s);
		}
		col(x - 0.22 * s, z - 0.22 * s, x + 0.22 * s, z + 0.22 * s);
	}

	/* ---------- пол, потолок, земля ---------- */
	B(0, -0.1, 0, 13, 0, 10, M.floor);
	S(new T.PlaneGeometry(13, 10), M.ceil, 6.5, 3, 5, 0, Math.PI / 2);
	B(0, 0, 5.0, 3.6, 0.006, 7.2, M.tiles); // пол туалета — плитка
	B(-8, -0.1, 10.2, 16, -0.01, 14.8, M.pave); // терраса и тротуар
	B(13.2, -0.1, -12, 16, -0.01, 10.2, M.pave); // тротуар у пластинок
	B(-30, -0.25, 14.8, 50, -0.1, 21.5, M.asph); // улицы
	B(16, -0.25, -40, 23, -0.1, 14.8, M.asph);
	B(-30, -0.12, 21.5, 50, 0.02, 24, M.pave); // тротуары напротив
	B(23, -0.12, -40, 25, 0.02, 21.5, M.pave);
	RB(-8, -0.1, 14.6, 16.1, 0.1, 14.85, M.beige, false, 0.03); // бордюры
	RB(15.85, -0.1, -12, 16.1, 0.1, 14.85, M.beige, false, 0.03);
	const zebra = lam('#ffffff', X.crosswalk(), [2, 1]);
	B(17, -0.1, 15.4, 22.2, -0.08, 20.8, zebra);
	B(10.6, -0.1, 15.2, 15.6, -0.08, 21.2, lam('#ffffff', X.crosswalk(), [1, 2]));

	/* ---------- наружные стены зала ---------- */
	const H = 3;
	const inOut = (outer: T.Material) => [outer, M.wall, M.dark, M.dark, outer, M.wall];
	// север (за ним — соседний дом)
	B(-0.2, 0, -0.2, 13.2, H, 0, [M.wall, M.wall, M.dark, M.dark, M.wall, M.facade], 'wall');
	// запад
	B(-0.2, 0, 0, 0, H, 10, [M.wall, M.facade, M.dark, M.dark, M.wall, M.wall], 'wall');
	// юг: дверь с террасы x 5.4..6.8, окно x 9.0..12.2
	const southMat = [M.facade, M.facade, M.dark, M.dark, M.facade, M.wall];
	B(-0.2, 0, 10, 5.4, H, 10.2, southMat, 'wall');
	B(5.4, 2.3, 10, 6.8, H, 10.2, southMat);
	col(5.38, 10, 5.42, 10.2, true);
	B(6.8, 0, 10, 9.0, H, 10.2, southMat, 'wall');
	B(9.0, 0, 10, 12.2, 1.05, 10.2, southMat, 'wall');
	B(9.0, 2.4, 10, 12.2, H, 10.2, southMat);
	B(12.2, 0, 10, 13.2, H, 10.2, southMat, 'wall');
	S(new T.PlaneGeometry(3.2, 1.35), M.window, 10.6, 1.72, 10.1);
	// восток: вход с пластинок z 2.2..3.4, окно над уличной полочкой z 6.6..8.8
	const eastMat = inOut(M.facade);
	B(13, 0, -0.2, 13.2, H, 2.2, eastMat, 'wall');
	B(13, 2.35, 2.2, 13.2, H, 3.4, eastMat);
	B(13, 0, 3.4, 13.2, H, 6.6, eastMat, 'wall');
	B(13, 0, 6.6, 13.2, 1.05, 8.8, eastMat, 'wall');
	B(13, 2.3, 6.6, 13.2, H, 8.8, eastMat);
	B(13, 0, 8.8, 13.2, H, 10.2, eastMat, 'wall');
	S(new T.PlaneGeometry(2.2, 1.25), M.window, 13.1, 1.68, 7.7, Math.PI / 2);
	// рамы окон и дверей (тёмный металл, как на фото)
	for (const x of [9.0, 10.6, 12.2]) RB(x - 0.04, 1.05, 10.02, x + 0.04, 2.4, 10.18, M.grey);
	RB(9.0, 1.0, 10.02, 12.2, 1.06, 10.3, M.grey); // подоконник
	for (const z of [6.6, 7.7, 8.8]) RB(13.02, 1.05, z - 0.04, 13.18, 2.3, z + 0.04, M.grey);
	// цоколь и серые панели фасада вокруг окна и двери
	B(13.2, 0, 3.6, 13.24, 2.6, 9.0, M.grey);
	// панель фасада — по обе стороны проёма (раньше перекрывала дверь и та выглядела стеной)
	B(13.2, 0, -0.2, 13.24, 2.6, 2.2, M.grey);
	B(13.2, 2.35, 2.2, 13.24, 2.6, 3.4, M.grey);
	// дверная коробка: косяки и порог — видно, что это вход
	RB(12.96, 0, 2.12, 13.28, 2.4, 2.22, M.grey);
	RB(12.96, 0, 3.38, 13.28, 2.4, 3.48, M.grey);
	RB(12.96, 2.32, 2.12, 13.28, 2.42, 3.48, M.grey);
	RB(12.96, 0, 2.2, 13.3, 0.025, 3.4, M.grey);
	// дверь с пластинок: открытая створка, сверху — оранжевая занавеска-лапша
	solo(new RoundedBoxGeometry(0.05, 2.3, 1.1, 2, 0.02), [M.grey, M.grey, M.grey, M.grey, M.grey, M.grey], 13.25 + 0.55, 1.15, 3.42, Math.PI / 2 + 0.25);
	const fringe = new T.MeshLambertMaterial({ color: '#d84a1a', transparent: true, opacity: 0.85, side: T.DoubleSide });
	for (let i = 0; i < 14; i++) S(new T.PlaneGeometry(0.06, 0.32), fringe, 13.05, 2.18, 2.25 + i * 0.083, Math.PI / 2);
	// дверь с террасы: открытая стеклянная створка
	solo(new RoundedBoxGeometry(1.0, 2.25, 0.05, 2, 0.02), [M.grey, M.grey, M.grey, M.grey, M.window, M.window], 6.85, 1.13, 10.65, Math.PI / 2 - 0.3);

	// красные подтёки под потолком — фирменная деталь зала
	const dr = new T.MeshBasicMaterial({ map: X.drips(), transparent: true, alphaTest: 0.5, side: T.DoubleSide });
	const dripStrip = (w: number, x: number, z: number, ry: number) => {
		const g = new T.PlaneGeometry(w, 0.5);
		const uv = g.getAttribute('uv') as T.BufferAttribute;
		for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) > 0 ? w / 2.2 : 0);
		solo(g, dr, x, H - 0.27, z, ry);
	};
	dripStrip(6.3, 9.85, 0.02, 0);
	dripStrip(5, 0.02, 7.5, Math.PI / 2);
	dripStrip(13, 6.5, 9.98, Math.PI);
	dripStrip(10, 12.98, 5, -Math.PI / 2);

	/* ---------- служебные помещения, кладовка, туалет «занято» (северо-запад) ---------- */
	// служебка x 0..6.6, z 0..3 — закрытый объём
	B(0, 0, 0, 6.6, H, 3.0, [M.wallDark, M.wall, M.dark, M.dark, M.wall, M.wall], 'wall');
	// кладовка x 0..4.2, z 3..5 и туалет «занято» x 4.2..6.6, z 3..5.2
	B(0, 0, 3.0, 4.2, H, 5.0, [M.wall, M.wall, M.dark, M.dark, M.wall, M.wall], 'wall');
	B(4.2, 0, 3.0, 6.6, H, 5.2, [M.wallDark, M.wall, M.dark, M.dark, M.wall, M.wall], 'wall');
	// двери: «PRIVADO» (за стойкой) и туалет «занято»
	const doorM = lam('#3a3440');
	RB(6.62, 0, 0.5, 6.68, 2.1, 1.35, doorM);
	S(new T.PlaneGeometry(0.4, 0.15), new T.MeshLambertMaterial({ map: X.signTex('PRIVADO', '#d01828') }), 6.69, 1.7, 0.92, Math.PI / 2);
	spots.push({ id: 'staff', p: new T.Vector3(6.68, 1.2, 0.92), r: 0.45 });
	RB(4.95, 0, 5.2, 5.8, 2.1, 5.26, doorM);
	S(new T.PlaneGeometry(0.3, 0.3), new T.MeshLambertMaterial({ map: X.signTex('WC', '#2a6ad0') }), 5.37, 1.65, 5.27);
	S(cyl(0.02, 0.02, 0.12, 8), M.chrome, 5.68, 1.0, 5.3, 0, 0, Math.PI / 2);
	spots.push({ id: 'busy', p: new T.Vector3(5.37, 1.2, 5.27), r: 0.45 });

	/* ---------- стойка вдоль зала и бар бармена ---------- */
	// корпус стойки (тёмно-красный, с красной подсветкой снизу) и полированная столешница со скруглённым краем
	RB(7.9, 0, 0, 8.5, 1.04, 5.2, M.counter, 'solid', 0.02);
	RB(7.82, 1.04, -0.02, 8.62, 1.1, 5.28, M.counterTop, false, 0.025);
	S(new T.PlaneGeometry(5.2, 0.04), M.redLed, 8.505, 0.12, 2.6, Math.PI / 2);
	S(new T.PlaneGeometry(5.2, 0.03), M.redLed, 8.505, 0.98, 2.6, Math.PI / 2);
	// подножка из хромированной трубы
	const rail = cyl(0.022, 0.022, 5.0, 10);
	rail.rotateX(Math.PI / 2);
	S(rail, M.chrome, 8.62, 0.22, 2.6);
	// калитка в конце стойки (бармен выходит в зал только здесь)
	RB(6.6, 0, 5.2, 7.9, 1.0, 5.28, M.counter, 'solid', 0.015);
	// задняя стена бара: полки с бутылками в красной подсветке
	const bt = new T.MeshLambertMaterial({ map: X.bottles(), emissive: '#3a0508' });
	B(6.6, 0.95, 0.2, 6.95, 2.65, 2.9, [bt, M.dark, M.dark, M.dark, M.dark, M.dark]);
	for (const y of [0.95, 1.8, 2.62]) S(new T.PlaneGeometry(2.7, 0.03), M.redLed, 6.96, y, 1.55, Math.PI / 2);
	// живые бутылки на нижней полке
	const bCols = ['#2a6a2a', '#7a2a14', '#d8c890', '#2a3a7a', '#c0c8c0', '#6a1a2a', '#d4a03a'];
	for (let i = 0; i < 14; i++) {
		const z = 0.35 + i * 0.18;
		const h = 0.26 + (i % 3) * 0.05;
		S(bottleGeo(h, 0.035), lam(bCols[i % bCols.length]), 6.82, 0.95, z);
	}
	// барный холодильник и кофемашина под окном туалета
	RB(6.62, 0, 3.4, 7.1, 0.9, 4.9, M.metal, false, 0.02);
	RB(6.62, 0.9, 3.6, 7.0, 1.25, 4.0, M.black, false, 0.03);
	// краны и стаканы на стойке
	for (const z of [2.2, 2.42, 2.64]) {
		S(cyl(0.022, 0.022, 0.34, 10), M.chrome, 8.12, 1.27, z);
		S(new RoundedBoxGeometry(0.03, 0.12, 0.05, 1, 0.01), M.black, 8.12, 1.48, z);
	}
	for (const z of [0.7, 3.9]) S(bottleGeo(0.3, 0.038), lam('#2a6a2a'), 8.2, 1.1, z);
	const counterCups: [number, number][] = [
		[8.35, 1.3],
		[8.3, 4.6]
	];
	counterCups.forEach(([x, z]) => beerGlass(x, 1.1, z, 0.3));
	// картина с грибами — рядом с дверью туалета «занято», лицом в зал
	S(new T.PlaneGeometry(0.6, 0.6), new T.MeshLambertMaterial({ map: X.shroomTex() }), 6.15, 1.75, 5.205);
	// точки «заказать у стойки» — по всей длине
	for (const z of [0.8, 2.0, 3.2, 4.4]) spots.push({ id: 'counter', p: new T.Vector3(8.2, 1.1, z), r: 0.62 });
	// барные стулья с гостевой стороны
	for (const z of [0.8, 1.7, 2.6, 3.5, 4.4]) stool(8.92, z);

	/* ---------- туалет (запад: x 0..3.6, z 5..7.2, дверь на юг x 2.5..3.3) ---------- */
	const tw = [M.tiles, M.wall, M.dark, M.dark, M.wall, M.tiles];
	B(3.6, 0, 5.0, 3.72, H, 7.32, [M.wall, M.tiles, M.dark, M.dark, M.wall, M.wall], 'wall');
	B(0, 0, 7.2, 2.5, H, 7.32, tw, 'wall');
	B(3.3, 0, 7.2, 3.72, H, 7.32, tw, 'wall');
	B(2.5, 2.2, 7.2, 3.3, H, 7.32, tw);
	// открытая дверь туалета
	solo(new RoundedBoxGeometry(0.8, 2.15, 0.04, 2, 0.015), doorM, 3.28, 1.08, 7.72, Math.PI / 2 - 0.1);
	// унитаз — гладкий (бачок, чаша, сиденье)
	RB(0.15, 0.4, 5.06, 0.75, 0.85, 5.26, M.white, false, 0.04);
	S(
		new T.LatheGeometry(
			[
				[0, 0],
				[0.13, 0],
				[0.17, 0.25],
				[0.2, 0.4],
				[0.17, 0.42],
				[0, 0.42]
			].map(([a, b]) => new T.Vector2(a, b)),
			18
		),
		M.white,
		0.45,
		0,
		5.55,
		0,
		0,
		0,
		1,
		1,
		1.3
	);
	col(0.2, 5.0, 0.7, 5.85);
	// раковина, зеркало, мигающая лампа
	S(new T.SphereGeometry(0.24, 18, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), M.white, 2.0, 0.92, 5.3, 0, 0, 0, 1, 0.55, 0.9);
	RB(1.74, 0.86, 5.02, 2.26, 0.92, 5.5, M.white, 'solid', 0.02);
	S(cyl(0.012, 0.012, 0.14, 8), M.chrome, 2.0, 1.0, 5.1);
	S(new T.PlaneGeometry(0.55, 0.7), M.window, 2.0, 1.6, 5.01);
	const tLamp = new T.MeshBasicMaterial({ color: '#e8f0ff' });
	solo(cyl(0.18, 0.18, 0.04, 16), tLamp, 1.6, 2.97, 6.1);
	const tLight = new T.PointLight('#dfe8ff', 0.9, 4.5);
	tLight.position.set(1.6, 2.6, 6.1);
	scene.add(tLight);
	anim.push((t) => {
		const on = !(Math.sin(t * 13) > 0.6 || Math.sin(t * 2.3) > 0.9);
		tLamp.color.setScalar(on ? 0.95 : 0.25);
		tLight.intensity = on ? 0.9 : 0.15;
	});
	const tGlass = beerGlass(2.2, 0.92, 5.42, 0.4);
	spots.push({ id: 'toiletGlass', p: new T.Vector3(2.2, 1.0, 5.42), r: 0.22, obj: tGlass });
	S(new T.PlaneGeometry(0.3, 0.3), new T.MeshLambertMaterial({ map: X.signTex('WC', '#2a6ad0') }), 2.9, 2.45, 7.335);

	/* ---------- кикер, дартс, неоновая спираль, диван (юго-запад) ---------- */
	// кикер: корпус со скруглёнными краями, подсветка поля, ручки-штанги, ножки
	RB(1.25, 0.62, 8.2, 2.75, 0.92, 8.95, M.black, 'solid', 0.04);
	S(new T.PlaneGeometry(1.36, 0.62), M.cyanLed, 2.0, 0.925, 8.575, 0, -Math.PI / 2);
	for (let i = 0; i < 8; i++) {
		const x = 1.38 + i * 0.175;
		const rod = cyl(0.01, 0.01, 1.05, 6);
		rod.rotateX(Math.PI / 2);
		S(rod, M.chrome, x, 0.97, 8.575);
		S(cyl(0.025, 0.025, 0.08, 8), M.black, x, 0.97, i % 2 ? 9.09 : 8.06, 0, Math.PI / 2);
		// фигурки игроков
		for (const z of [8.38, 8.575, 8.77]) S(new RoundedBoxGeometry(0.03, 0.09, 0.05, 1, 0.01), i % 2 ? M.redLed : M.white, x, 0.93, z);
	}
	for (const [x, z] of [
		[1.32, 8.27],
		[2.68, 8.27],
		[1.32, 8.88],
		[2.68, 8.88]
	])
		S(cyl(0.04, 0.035, 0.62, 10), M.black, x, 0.31, z);
	spots.push({ id: 'foosball', p: new T.Vector3(2.0, 0.95, 8.575), r: 0.6 });
	shadow(2.0, 8.575, 0.95, 0.55, 0.4);
	// бочки под кикером
	for (const x of [1.7, 2.3]) S(cyl(0.2, 0.2, 0.5, 18), M.metal, x, 0.25, 8.575);
	const kegBottle = solo(bottleGeo(0.28, 0.035), lam('#2a7a3a'), 2.0, 0.92, 8.3);
	breakables.push({ id: 'kegBottle', x: 2.0, z: 8.575, r: 0.95, obj: kegBottle });
	// дартс на западной стене
	S(new T.CircleGeometry(0.23, 24), new T.MeshLambertMaterial({ map: X.dartsTex() }), 0.02, 1.72, 7.95, Math.PI / 2);
	spots.push({ id: 'darts', p: new T.Vector3(0.05, 1.72, 7.95), r: 0.35 });
	// неоновая спираль-светильник над кикером (как на фото)
	const spiral = solo(new T.TorusKnotGeometry(0.16, 0.012, 80, 6, 3, 5), M.pinkLed, 2.0, 2.4, 8.575);
	S(cyl(0.006, 0.006, 0.45, 4), M.black, 2.0, 2.78, 8.575);
	anim.push((t, dt) => (spiral.rotation.y += dt * 0.6));
	const neon = new T.PointLight('#ff40b0', 1.4, 5);
	neon.position.set(2.0, 2.2, 8.575);
	scene.add(neon);
	// красный стул у кикера и диван вдоль южной стены
	sofa(0.25, 9.4, 3.9, 10, '-z', M.sofaRed);
	// картина над диваном
	S(new T.PlaneGeometry(0.7, 0.9), new T.MeshLambertMaterial({ map: X.shroomTex() }), 0.02, 1.9, 6.5 + 2.4, Math.PI / 2);

	/* ---------- вход с пластинок: автоматы, телевизор, диван (северо-восток) ---------- */
	// аркадный автомат: корпус, наклонный экран, панель с кнопками, светящаяся «шапка»
	const arcade = (z: number, scr: string) => {
		RB(12.35, 0, z - 0.34, 12.95, 1.75, z + 0.34, M.dark, 'solid', 0.03);
		const sm = new T.MeshBasicMaterial({ color: scr });
		solo(new T.PlaneGeometry(0.55, 0.42), sm, 12.34, 1.3, z, -Math.PI / 2, 0, 0).rotation.set(0, -Math.PI / 2, 0);
		RB(12.15, 0.92, z - 0.3, 12.4, 0.98, z + 0.3, M.black, false, 0.02);
		for (const k of [-0.12, 0, 0.12]) S(cyl(0.02, 0.02, 0.03, 8), M.redLed, 12.27, 0.99, z + k);
		S(new T.PlaneGeometry(0.6, 0.18), M.cyanLed, 12.34, 1.66, z, -Math.PI / 2);
		anim.push((t) => sm.color.setHSL((t * 0.15 + z) % 1, 0.8, 0.5));
		const l = new T.PointLight(scr, 0.6, 3);
		l.position.set(12.0, 1.4, z);
		scene.add(l);
	};
	arcade(1.55, '#7a5cff');
	spots.push({ id: 'arcade', p: new T.Vector3(12.34, 1.25, 1.55), r: 0.45 });
	// электронный дартс справа от двери (фиолетовая подсветка, как на фото)
	RB(12.5, 0, 3.6, 12.95, 2.0, 4.25, M.dark, 'solid', 0.03);
	S(new T.CircleGeometry(0.2, 24), new T.MeshLambertMaterial({ map: X.dartsTex(), emissive: '#301040' }), 12.49, 1.55, 3.925, -Math.PI / 2);
	S(new T.PlaneGeometry(0.62, 0.12), M.pinkLed, 12.49, 1.9, 3.925, -Math.PI / 2);
	// телевизор на северной стене
	const tv = X.screenTex();
	RB(10.45, 1.75, 0.02, 11.95, 2.6, 0.1, M.black, false, 0.02);
	S(new T.PlaneGeometry(1.36, 0.74), new T.MeshBasicMaterial({ map: tv.t }), 11.2, 2.175, 0.105);
	let tvT = 0;
	anim.push((t, dt) => {
		tvT += dt;
		if (tvT > 0.08) {
			tvT = 0;
			tv.draw(t);
		}
	});
	// диван у северной стены и круглый столик со стаканом-загадкой
	sofa(9.6, 0.02, 12.3, 0.85, '+z', M.sofa);
	table(11.0, 1.55, 0.6, 0.6, M.woodT, 0.5, true);
	const mystery = beerGlass(11.05, 0.5, 1.5, 0.8);
	spots.push({ id: 'mystery', p: new T.Vector3(11.05, 0.58, 1.5), r: 0.22, obj: mystery });

	/* ---------- диджей у восточной стены ---------- */
	RB(11.35, 0, 4.4, 11.95, 1.0, 6.4, M.black, 'solid', 0.03);
	S(new T.PlaneGeometry(1.9, 0.05), M.pinkLed, 11.345, 0.9, 5.4, -Math.PI / 2);
	const decks: T.Mesh[] = [];
	for (const z of [4.85, 5.95]) {
		RB(11.4, 1.0, z - 0.25, 11.9, 1.05, z + 0.25, M.dark, false, 0.01);
		decks.push(solo(cyl(0.16, 0.16, 0.015, 24), new T.MeshLambertMaterial({ map: X.vinylTex('#ff3ea5') }), 11.65, 1.06, z));
	}
	RB(11.45, 1.0, 5.2, 11.85, 1.1, 5.6, M.dark, false, 0.015);
	for (let i = 0; i < 6; i++) S(cyl(0.012, 0.012, 0.02, 8), i % 2 ? M.cyanLed : M.pinkLed, 11.55 + (i % 3) * 0.1, 1.11, 5.3 + Math.floor(i / 3) * 0.2);
	anim.push((t, dt) => decks.forEach((d) => (d.rotation.y += dt * 3.5)));
	spots.push({ id: 'jukebox', p: new T.Vector3(11.65, 1.08, 5.4), r: 0.45 });
	// колонки по бокам
	for (const z of [4.0, 6.8]) {
		RB(12.5, 0, z - 0.25, 12.95, 1.2, z + 0.25, M.black, 'solid', 0.03);
		for (const y of [0.4, 0.9]) S(new T.CircleGeometry(y > 0.5 ? 0.09 : 0.15, 16), M.grey, 12.49, y, z, -Math.PI / 2);
	}
	const djLight = new T.PointLight('#ff30c0', 1.8, 8);
	djLight.position.set(11.4, 2.5, 5.4);
	scene.add(djLight);

	/* ---------- угловой диван (юго-восток), столики, лампа ---------- */
	sofa(8.7, 9.35, 12.95, 10, '-z', M.sofa);
	sofa(12.35, 7.3, 12.98, 9.35, '-x', M.sofa);
	table(10.0, 8.65, 0.7, 0.7, M.woodT, 0.62, true);
	table(11.6, 8.35, 0.7, 0.7, M.woodT, 0.62, true);
	const mashaGlass = beerGlass(10.15, 0.62, 8.55, 0.6);
	breakables.push({ id: 'mashaGlass', x: 10.0, z: 8.65, r: 0.85, obj: mashaGlass });
	beerGlass(11.75, 0.62, 8.2, 0.5);
	const pend = new T.PointLight('#ffb070', 1.2, 6);
	pend.position.set(10.8, 2.2, 8.4);
	scene.add(pend);
	S(cyl(0.006, 0.006, 0.6, 4), M.black, 10.8, 2.7, 8.4);
	S(
		new T.LatheGeometry(
			[
				[0.03, 0.18],
				[0.06, 0.16],
				[0.2, 0.02],
				[0.21, 0]
			].map(([a, b]) => new T.Vector2(a, b)),
			18
		),
		lam('#c24a1a'),
		10.8,
		2.22,
		8.4
	);
	solo(new T.SphereGeometry(0.06, 10, 8), M.bulb, 10.8, 2.24, 8.4);

	/* ---------- винил в зале, диско-шар ---------- */
	const labels = ['#ff3ea5', '#e4ff3a', '#3ef0ff', '#ff8a2a', '#7b5cff', '#e8e2d0'];
	const vinylMats = labels.map((l) => new T.MeshLambertMaterial({ map: X.vinylTex(l), transparent: true, alphaTest: 0.5 }));
	/** Пластинка на стене (диск чуть выпуклый) */
	const disc = (x: number, y: number, z: number, ry: number, i: number, string = true) => {
		const d = solo(new T.CircleGeometry(0.16, 24), vinylMats[i % vinylMats.length], x, y, z, ry);
		if (string) S(cyl(0.003, 0.003, H - y - 0.16, 4), M.black, x, (H + y + 0.16) / 2, z);
		return d;
	};
	[4.6, 5.4, 6.2].forEach((z, i) => disc(12.97, 2.1 + (i % 2) * 0.2, z + 2.6, -Math.PI / 2, i));
	[5.0, 5.8, 7.6, 8.4].forEach((x, i) => disc(x, 2.05 + (i % 2) * 0.25, 9.97, Math.PI, i + 2));
	const ball = solo(new T.IcosahedronGeometry(0.2, 2), new T.MeshPhongMaterial({ color: '#d8d8e8', emissive: '#30304a', flatShading: true, shininess: 100 }), 9.8, 2.7, 6.5);
	S(cyl(0.004, 0.004, 0.12, 4), M.black, 9.8, 2.94, 6.5);
	anim.push((t, dt) => (ball.rotation.y += dt * 0.8));

	/* ---------- терраса (юг и юго-восток): столики, стулья, дерево, кадки ---------- */
	const tables: [number, number][] = [
		[7.9, 11.7],
		[10.2, 12.4],
		[12.6, 11.6],
		[9.2, 13.7]
	];
	for (const [x, z] of tables) {
		table(x, z, 0.7, 0.7, M.woodL, 0.74, false, 'four');
		terraceChair(x - 0.62, z, Math.PI / 2);
		terraceChair(x + 0.62, z, -Math.PI / 2);
		terraceChair(x, z + 0.62, Math.PI);
	}
	// грязные стаканы на столах — их надо собрать
	const glassPos: [number, number][] = [
		[7.75, 11.55],
		[10.35, 12.25],
		[12.45, 11.75],
		[9.05, 13.85]
	];
	glassPos.forEach(([x, z], i) => {
		const g = beerGlass(x, 0.74, z, 0.25);
		spots.push({ id: 'glass' + (i + 1), p: new T.Vector3(x, 0.81, z), r: 0.24, obj: g });
	});
	// жига Артурчика: под стулом у крайнего столика (у угла, ближе к улице с пластинками)
	const lighter = new T.Group();
	lighter.add(new T.Mesh(new RoundedBoxGeometry(0.035, 0.075, 0.016, 2, 0.006), new T.MeshLambertMaterial({ color: '#ff3a2a', emissive: '#401008' })));
	const cap = new T.Mesh(new RoundedBoxGeometry(0.036, 0.018, 0.017, 1, 0.004), M.chrome);
	cap.position.y = 0.045;
	lighter.add(cap);
	lighter.position.set(PLACES.lighter.x, 0.012, PLACES.lighter.z);
	lighter.rotation.set(Math.PI / 2, 0, 0.6);
	scene.add(lighter);
	spots.push({ id: 'lighter', p: new T.Vector3(PLACES.lighter.x, 0.04, PLACES.lighter.z), r: 0.22, obj: lighter });
	// пепельница-стойка у двери, дерево и кадки
	S(cyl(0.03, 0.03, 0.9, 8), M.metal, 4.85, 0.45, 10.7);
	S(cyl(0.12, 0.1, 0.1, 14), M.metal, 4.85, 0.95, 10.7);
	col(4.75, 10.6, 4.95, 10.8);
	// дерево на террасе (как на фото): ствол и пышная крона
	S(cyl(0.12, 0.16, 3.2, 10), M.wood, 3.2, 1.6, 12.8);
	for (const [dx, dy, dz, r] of [
		[0, 3.6, 0, 1.2],
		[0.8, 3.3, 0.4, 0.9],
		[-0.7, 3.4, -0.3, 0.95],
		[0.2, 4.2, -0.5, 0.8],
		[-0.3, 3.1, 0.7, 0.8]
	])
		S(new T.IcosahedronGeometry(r, 2), M.leaf, 3.2 + dx, dy, 12.8 + dz);
	RB(2.7, -0.05, 12.3, 3.7, 0.05, 13.3, M.dark);
	col(3.0, 12.6, 3.4, 13.0);
	plant(5.0, 11.3, 0.9);
	plant(13.6, 10.6, 1);
	plant(0.6, 10.8, 1.1);
	// меловая доска у двери
	const chalk = new T.MeshLambertMaterial({ map: X.chalkTex() });
	const board = solo(new RoundedBoxGeometry(0.55, 0.8, 0.05, 2, 0.015), [M.wood, M.wood, M.wood, M.wood, chalk, chalk], 4.5, 0.45, 10.5, 0.2, -0.15);
	void board;
	col(4.2, 10.4, 4.8, 10.65);
	// вывеска над входом с террасы
	const logo = new T.MeshLambertMaterial({ map: X.logoTex(), emissive: '#2a2a2a' });
	S(new T.PlaneGeometry(0.62, 0.78), logo, 7.6, 1.95, 10.21);

	/* ---------- тротуар у входа с пластинками (восток) ---------- */
	// оранжевые панели с пластинками справа от двери (z 0.55..2.05) — одной пластинки не хватает
	RB(13.2, 0.25, 0.55, 13.28, 1.3, 2.05, M.panel, false, 0.01);
	RB(13.2, 1.35, 0.55, 13.28, 2.35, 2.05, M.panel, false, 0.01);
	const discOut = (y: number, z: number, i: number) => disc(13.29, y, z, Math.PI / 2, i, false);
	discOut(1.85, 0.95, 0);
	discOut(1.85, 1.65, 1);
	discOut(0.8, 1.65, 2);
	// пустое место, куда вернуть упавшую пластинку + призрак-подсказка
	const hookDisc = discOut(0.8, 0.95, 3);
	hookDisc.visible = false;
	const ghost = solo(new T.CircleGeometry(0.17, 24), new T.MeshBasicMaterial({ color: '#e4ff3a', transparent: true, opacity: 0.3, depthWrite: false }), 13.295, 0.8, 0.95, Math.PI / 2);
	spots.push({ id: 'hook', p: new T.Vector3(13.3, 0.8, 0.95), r: 0.3, obj: hookDisc });
	const fallen = solo(new T.CylinderGeometry(0.16, 0.16, 0.012, 24), [M.black, vinylMats[3], M.black], PLACES.fallenVinyl.x, 0.012, PLACES.fallenVinyl.z, 0, 0, 0.05);
	spots.push({ id: 'vinyl', p: new T.Vector3(PLACES.fallenVinyl.x, 0.04, PLACES.fallenVinyl.z), r: 0.3, obj: fallen });
	// вывеска DIA.NOCHE.MUSICA между окном и дверью, диско-шар над дверью
	S(new T.PlaneGeometry(0.62, 0.78), logo, 13.25, 1.95, 4.1, Math.PI / 2);
	const ball2 = solo(new T.IcosahedronGeometry(0.17, 2), new T.MeshPhongMaterial({ color: '#e0e0f0', emissive: '#40284a', flatShading: true, shininess: 100 }), 13.6, 2.75, 2.8);
	anim.push((t, dt) => (ball2.rotation.y += dt * 1.1));
	const doorLight = new T.PointLight('#ff40a0', 0.8, 6);
	doorLight.position.set(13.8, 2.4, 2.8);
	scene.add(doorLight);
	// уличная полочка под окном и два барных стула (z 6.6..8.8)
	RB(13.2, 1.02, 6.4, 13.5, 1.07, 9.0, M.dark, false, 0.015);
	for (const x of [6.9, 7.7, 8.5]) S(cyl(0.012, 0.012, 0.15, 6), M.black, 13.45, 0.95, x);
	col(13.2, 6.4, 13.5, 9.0);
	for (const z of [7.1, 8.3]) stool(13.85, z);
	const ledgeBottle = solo(bottleGeo(0.28, 0.035), lam('#7a3a14'), 13.35, 1.07, 7.6);
	breakables.push({ id: 'ledgeBottle', x: 13.35, z: 7.6, r: 0.55, obj: ledgeBottle });
	// соседняя витрина с рольставнем и мопед на севере тротуара
	B(13.0, 0, -6, 13.2, H, -0.2, [lam('#ffffff', X.shutterTex(), [1, 3]), M.facade, M.dark, M.dark, M.facade, M.facade], 'wall');
	B(13.0, 0, -12, 13.2, H, -6, eastMat, 'wall');
	const moped = new T.Group();
	const red = new T.MeshPhongMaterial({ color: '#c8302a', shininess: 50 });
	const mp = (g: T.BufferGeometry, m: T.Material, x: number, y: number, z: number, rx = 0, rz = 0) => {
		const o = new T.Mesh(g, m);
		o.position.set(x, y, z);
		o.rotation.set(rx, 0, rz);
		moped.add(o);
	};
	mp(new RoundedBoxGeometry(0.34, 0.4, 1.0, 3, 0.12), red, 0, 0.55, 0);
	mp(new RoundedBoxGeometry(0.3, 0.12, 0.55, 2, 0.05), M.black, 0, 0.82, -0.2);
	for (const z of [-0.5, 0.52]) {
		const w = new T.TorusGeometry(0.17, 0.06, 8, 18);
		w.rotateY(Math.PI / 2);
		mp(w, M.black, 0, 0.23, z);
	}
	mp(cyl(0.02, 0.02, 0.6, 6), M.chrome, 0, 0.95, 0.5);
	moped.position.set(14.6, 0, -7.2);
	scene.add(moped);
	col(14.35, -7.85, 14.85, -6.55);
	shadow(14.6, -7.2, 0.35, 0.75);
	// велосипед у фонаря на углу
	const bike = new T.Group();
	for (const z of [-0.5, 0.5]) {
		const w = new T.Mesh(new T.TorusGeometry(0.33, 0.02, 6, 24), M.black);
		w.position.set(0, 0.35, z);
		w.rotation.y = Math.PI / 2;
		bike.add(w);
	}
	for (const [y, z, rx, l] of [
		[0.55, 0, Math.PI / 2, 0.8],
		[0.62, 0.25, 0.4, 0.5],
		[0.6, -0.25, -0.5, 0.5]
	]) {
		const b = new T.Mesh(cyl(0.015, 0.015, l, 6), M.chrome);
		b.position.set(0, y, z);
		b.rotation.x = rx;
		bike.add(b);
	}
	bike.position.set(14.9, 0, 12.6);
	bike.rotation.y = 0.3;
	scene.add(bike);
	col(14.7, 12.0, 15.1, 13.2);

	/* ---------- фасады над баром и соседние здания ---------- */
	S(new T.PlaneGeometry(21.4, 7), M.upper, 2.6, 6.5, 10.21);
	S(new T.PlaneGeometry(22.4, 7), M.upper, 13.21, 6.5, -1.0, Math.PI / 2);
	// карниз над первым этажом (как на фото — выступающая плита)
	RB(-8, 3.0, 10.0, 13.7, 3.35, 10.75, M.beige, false, 0.04);
	RB(13.0, 3.0, -12, 13.75, 3.35, 10.75, M.beige, false, 0.04);
	B(-8, 0, 10, -0.2, 3, 10.2, M.facade); // сосед слева на террасе
	// балконы
	for (let x = -6; x < 13; x += 3.2) {
		RB(x, 3.75, 10.2, x + 1.6, 3.83, 10.75, M.dark, false, 0.02);
		for (let k = 0; k <= 8; k++) S(cyl(0.008, 0.008, 0.8, 4), M.black, x + k * 0.2, 4.2, 10.72);
		RB(x, 4.58, 10.7, x + 1.6, 4.62, 10.76, M.black);
	}
	for (let z = -10; z < 9; z += 3.2) {
		RB(13.2, 3.75, z, 13.75, 3.83, z + 1.6, M.dark, false, 0.02);
		RB(13.7, 4.58, z, 13.76, 4.62, z + 1.6, M.black);
	}
	// дома через улицу
	const block = (x0: number, z0: number, x1: number, z1: number, h: number, m: T.Material) => B(x0, 0, z0, x1, h, z1, [m, m, M.dark, M.dark, m, m]);
	block(-30, 24, 23, 34, 13, M.upper2);
	block(25, -40, 35, 21.5, 15, M.upper);
	block(25, 24, 35, 34, 11, M.upper2);
	block(-30, -40, 13, -12, 12, M.upper);
	block(-30, -12, -8.2, 10.2, 12, M.upper2);
	// белая машина у тротуара на улице с пластинками (как на фото) — скруглённый кузов
	const car = new T.Group();
	const paint = new T.MeshPhongMaterial({ color: '#e8eaee', shininess: 80, specular: '#999' });
	const cp = (g: T.BufferGeometry, m: T.Material, x: number, y: number, z: number, ry = 0) => {
		const o = new T.Mesh(g, m);
		o.position.set(x, y, z);
		o.rotation.y = ry;
		car.add(o);
	};
	cp(new RoundedBoxGeometry(1.75, 0.62, 4.1, 3, 0.2), paint, 0, 0.62, 0);
	cp(new RoundedBoxGeometry(1.55, 0.55, 2.1, 3, 0.22), paint, 0, 1.1, 0.15);
	cp(new RoundedBoxGeometry(1.57, 0.4, 2.0, 2, 0.15), M.window, 0, 1.13, 0.15);
	for (const [a, b] of [
		[-0.82, -1.35],
		[0.82, -1.35],
		[-0.82, 1.35],
		[0.82, 1.35]
	]) {
		const w = new T.CylinderGeometry(0.32, 0.32, 0.22, 18);
		w.rotateZ(Math.PI / 2);
		cp(w, M.black, a, 0.32, b);
	}
	for (const x of [-0.6, 0.6]) cp(new T.CircleGeometry(0.1, 12), M.bulb, x, 0.68, -2.06, Math.PI);
	car.position.set(16.95, 0, 4.0);
	scene.add(car);
	shadow(16.95, 4.0, 1.1, 2.3, 0.5);
	// фонари: на углу (кованый, как на фото) и вдоль улиц
	const lamp = (x: number, z: number) => {
		S(cyl(0.06, 0.1, 4.2, 10), M.black, x, 2.1, z);
		S(cyl(0.12, 0.14, 0.4, 10), M.black, x, 0.2, z);
		S(
			new T.LatheGeometry(
				[
					[0.05, 0],
					[0.16, 0.12],
					[0.17, 0.4],
					[0.1, 0.48],
					[0.02, 0.55]
				].map(([a, b]) => new T.Vector2(a, b)),
				12
			),
			M.black,
			x,
			4.2,
			z
		);
		solo(cyl(0.13, 0.12, 0.3, 12), M.bulb, x, 4.47, z);
		const l = new T.PointLight('#ffa050', 1.05, 13);
		l.position.set(x, 4.0, z);
		scene.add(l);
		col(x - 0.12, z - 0.12, x + 0.12, z + 0.12);
	};
	lamp(15.3, 14.2);
	lamp(3.0, 14.4);
	lamp(15.4, -5.0);

	/* ---------- невидимые границы (бордюры) ---------- */
	col(-8, 14.6, 16.2, 15.2);
	col(15.85, -12, 16.4, 15.2);
	col(13, -12.1, 16.4, -11.8);
	col(-8.2, 10.2, -7.9, 14.9);

	/* ---------- свет ---------- */
	scene.add(new T.AmbientLight('#4a3d66', 0.62));
	scene.add(new T.HemisphereLight('#7a80c0', '#2a1418', 0.42));
	const barLight = new T.PointLight('#ff2a3a', 2.0, 9);
	barLight.position.set(7.4, 2.4, 1.6);
	scene.add(barLight);
	const barLight2 = new T.PointLight('#ff6a4a', 1.0, 6);
	barLight2.position.set(8.8, 2.5, 3.8);
	scene.add(barLight2);
	const foos = new T.PointLight('#40e0ff', 0.8, 3.5);
	foos.position.set(2.0, 1.3, 8.575);
	scene.add(foos);
	const hall = new T.PointLight('#c8a0ff', 0.55, 9);
	hall.position.set(6.0, 2.7, 7.0);
	scene.add(hall);
	anim.push((t) => {
		djLight.color.setHSL(0.86 + Math.sin(t * 0.7) * 0.06, 1, 0.55);
		barLight.intensity = 1.95 + Math.sin(t * 9) * 0.05;
	});

	/* ---------- склейка ---------- */
	for (const [m, list] of batch) {
		const g = mergeBufferGeometries(list, false);
		list.forEach((x) => x.dispose());
		if (!g) continue;
		g.computeBoundingSphere();
		const o = new T.Mesh(g, m);
		o.matrixAutoUpdate = false;
		scene.add(o);
	}
	batch.clear();

	return {
		cols,
		spots,
		breakables,
		ghost,
		hookDisc,
		update: (t: number, dt: number) => anim.forEach((f) => f(t, dt))
	};
}

/** Зона, где стоит игрок */
export function areaAt(x: number, z: number): 'inside' | 'terrace' | 'street' | 'toilet' {
	if (x > 0 && x < 3.6 && z > 5.0 && z < 7.2) return 'toilet';
	if (x > 0 && x < 13 && z > 0 && z < 10) return 'inside';
	if (z >= 10 && x < 13.2) return 'terrace';
	return 'street';
}
