/**
 * DIA NOCHE — модель бара (одна сцена без загрузок): зал, стойка, туалет, терраса на углу,
 * два входа (с террасы и со стороны пластинок), улицы вокруг. Восстановлено по фото из Google Карт.
 *
 * Координаты в метрах: зал x 0..13, z 0..9 (север — z=0, стойка у северной стены).
 * Терраса — юг (z 9..14.6), тротуар с пластинками и вторым входом — восток (x 13..15.8).
 * Возвращает: стены и мебель для столкновений, точки взаимодействия, хрупкие вещи, анимацию.
 */
import * as T from 'three';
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
	const flat = (c: string | number) => new T.MeshLambertMaterial({ color: c, flatShading: true });
	const glow = (c: string | number) => new T.MeshBasicMaterial({ color: c });
	const M = {
		wall: lam('#ffffff', X.wallIn(), [2, 3]),
		floor: lam('#ffffff', X.floorWood(), [1.6, 1.6]),
		ceil: lam('#ffffff', X.ceilingTiles(), [0.6, 0.6]),
		pave: lam('#ffffff', X.paving(), [1, 1]),
		asph: lam('#ffffff', X.asphalt(), [2, 2]),
		facade: lam('#ffffff', X.facade(), [2, 3]),
		upper: lam('#ffffff', X.upperFloors(0.4), [2.6, 3]),
		upper2: lam('#c9d0e8', X.upperFloors(0.5), [2.6, 3]),
		tiles: lam('#ffffff', X.tiles(), [0.8, 0.8]),
		dark: flat('#232127'),
		wood: flat('#5a3a26'),
		woodL: flat('#9a7048'),
		metal: flat('#8c8f96'),
		black: flat('#101012'),
		counter: flat('#2a1416'),
		counterTop: flat('#4a2a20'),
		lav: flat('#8a84b8'),
		bench: flat('#3d3b52'),
		orange: flat('#e8742a'),
		beige: flat('#e4d7b8'),
		red: flat('#b01822'),
		green: flat('#2f5a2a'),
		white: flat('#e8e6e0'),
		glass: new T.MeshLambertMaterial({ color: '#7a98b8', transparent: true, opacity: 0.28, depthWrite: false }),
		drink: new T.MeshLambertMaterial({ color: '#e8b04a', transparent: true, opacity: 0.85 }),
		redLed: glow('#ff2030'),
		cyanLed: glow('#40e8ff'),
		pinkLed: glow('#ff3ea5'),
		bulb: glow('#ffd79a')
	};

	/** Пересчитать UV по мировым координатам (по направлению нормали грани) */
	function worldUV(mesh: T.Mesh) {
		const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
		const g = mesh.geometry as T.BufferGeometry;
		const pos = g.getAttribute('position') as T.BufferAttribute;
		const nor = g.getAttribute('normal') as T.BufferAttribute;
		const uv = g.getAttribute('uv') as T.BufferAttribute;
		const groups = g.groups.length ? g.groups : [{ start: 0, count: g.index ? g.index.count : pos.count, materialIndex: 0 }];
		const idx = g.index;
		mesh.updateMatrixWorld();
		const nm = new T.Matrix3().getNormalMatrix(mesh.matrixWorld);
		const v = new T.Vector3();
		const n = new T.Vector3();
		for (const gr of groups) {
			const mat = Array.isArray(mesh.material) ? mats[gr.materialIndex ?? 0] : mesh.material;
			const tile = mat?.userData?.tile as [number, number] | undefined;
			if (!tile) continue;
			for (let i = gr.start; i < gr.start + gr.count; i++) {
				const k = idx ? idx.getX(i) : i;
				v.fromBufferAttribute(pos, k).applyMatrix4(mesh.matrixWorld);
				n.fromBufferAttribute(nor, k).applyMatrix3(nm);
				const nx = Math.abs(n.x);
				const ny = Math.abs(n.y);
				if (ny > 0.5) uv.setXY(k, v.x / tile[0], v.z / tile[1]);
				else if (nx > 0.5) uv.setXY(k, v.z / tile[0], v.y / tile[1]);
				else uv.setXY(k, v.x / tile[0], v.y / tile[1]);
			}
		}
		uv.needsUpdate = true;
	}

	/** Коробка по углам (x0..x1, y0..y1, z0..z1); col — добавить в столкновения */
	function B(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, m: T.Material | T.Material[], col: false | 'solid' | 'wall' = false) {
		const o = new T.Mesh(new T.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), m);
		o.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
		scene.add(o);
		worldUV(o);
		if (col) cols.push({ x0, z0, x1, z1, wall: col === 'wall' });
		return o;
	}
	/** Плоскость: смотрит в сторону n ('+x', '-x', '+z', '-z', 'up', 'down') */
	function P(w: number, h: number, m: T.Material, x: number, y: number, z: number, n: string) {
		const o = new T.Mesh(new T.PlaneGeometry(w, h), m);
		o.position.set(x, y, z);
		const r = { '+x': [0, Math.PI / 2, 0], '-x': [0, -Math.PI / 2, 0], '+z': [0, 0, 0], '-z': [0, Math.PI, 0], up: [-Math.PI / 2, 0, 0], down: [Math.PI / 2, 0, 0] }[n]!;
		o.rotation.set(r[0], r[1], r[2]);
		scene.add(o);
		worldUV(o);
		return o;
	}
	/** Деталь внутри группы (position/rotation у three нельзя присвоить целиком — только set) */
	function put(parent: T.Object3D, geo: T.BufferGeometry, m: T.Material, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) {
		const o = new T.Mesh(geo, m);
		o.position.set(x, y, z);
		o.rotation.set(rx, ry, rz);
		parent.add(o);
		return o;
	}
	const col = (x0: number, z0: number, x1: number, z1: number, wall = false) => cols.push({ x0, z0, x1, z1, wall });

	/* ---------- пол, потолок, земля ---------- */
	B(0, -0.1, 0, 13, 0, 9, M.floor);
	P(13, 9, M.ceil, 6.5, 3, 4.5, 'down');
	B(0, 0, 0, 2.6, 0.006, 3, M.tiles); // пол туалета — плитка
	B(-6, -0.1, 9, 16, -0.01, 14.9, M.pave); // терраса
	B(13, -0.1, -8.5, 16, -0.01, 9, M.pave); // тротуар у пластинок
	B(-30, -0.25, 14.9, 50, -0.1, 21.5, M.asph); // улицы
	B(16, -0.25, -40, 23, -0.1, 14.9, M.asph);
	B(-30, -0.12, 21.5, 50, 0.02, 24, M.pave); // тротуары напротив
	B(23, -0.12, -40, 25, 0.02, 21.5, M.pave);
	B(-6, -0.1, 14.6, 16.1, 0.1, 14.9, M.beige); // бордюры
	B(15.8, -0.1, -8.5, 16.1, 0.1, 14.9, M.beige);
	const zebra = lam('#ffffff', X.crosswalk(), [2, 1]);
	B(17, -0.1, 15.4, 22.2, -0.08, 20.8, zebra);

	/* ---------- стены зала ---------- */
	const H = 3;
	const wallBoth = [M.wall, M.wall, M.dark, M.dark, M.wall, M.wall];
	// фасадные стены: [+x, -x, +y, -y, +z, -z]
	const southMat = [M.facade, M.facade, M.dark, M.dark, M.facade, M.wall];
	const eastMat = [M.facade, M.wall, M.dark, M.dark, M.facade, M.facade];
	B(-0.1, 0, -0.2, 13.1, H, 0, wallBoth, 'wall'); // север (за стойкой)
	B(-0.2, 0, 0, 0, H, 9, wallBoth, 'wall'); // запад
	// юг: вход с террасы x 7.6..8.8, окна x 9.6..12.4
	B(-0.2, 0, 9, 7.6, H, 9.2, southMat, 'wall');
	B(7.6, 2.3, 9, 8.8, H, 9.2, southMat);
	col(7.6, 9, 7.62, 9.2, true);
	B(8.8, 0, 9, 9.6, H, 9.2, southMat, 'wall');
	B(9.6, 0, 9, 12.4, 0.9, 9.2, southMat, 'wall');
	B(9.6, 2.4, 9, 12.4, H, 9.2, southMat);
	B(12.4, 0, 9, 13.2, H, 9.2, southMat, 'wall');
	P(2.8, 1.5, M.glass, 11, 1.65, 9.1, '+z');
	// восток: вход у пластинок z 2.0..3.2, окна z 5..8
	B(13, 0, -0.2, 13.2, H, 2.0, eastMat, 'wall');
	B(13, 2.3, 2.0, 13.2, H, 3.2, eastMat);
	B(13, 0, 3.2, 13.2, H, 5.0, eastMat, 'wall');
	B(13, 0, 5.0, 13.2, 0.9, 8.0, eastMat, 'wall');
	B(13, 2.4, 5.0, 13.2, H, 8.0, eastMat);
	B(13, 0, 8.0, 13.2, H, 9.2, eastMat, 'wall');
	P(3, 1.5, M.glass, 13.1, 1.65, 6.5, '+x');
	// рамы окон
	for (const x of [9.6, 11, 12.4]) B(x - 0.04, 0.9, 9.05, x + 0.04, 2.4, 9.15, M.black);
	for (const z of [5, 6.5, 8]) B(13.05, 0.9, z - 0.04, 13.15, 2.4, z + 0.04, M.black);
	// открытые створки дверей (тёмное стекло в раме)
	B(8.75, 0, 9.2, 8.8, 2.25, 10.25, [M.black, M.black, M.black, M.black, M.glass, M.glass]);
	B(13.2, 0, 3.15, 14.25, 2.25, 3.2, [M.glass, M.glass, M.black, M.black, M.black, M.black]);
	// красные подтёки под потолком — фирменная деталь зала
	const dr = new T.MeshBasicMaterial({ map: X.drips(), transparent: true, alphaTest: 0.5, side: T.DoubleSide });
	const dripStrip = (w: number, x: number, z: number, n: string) => {
		const p = P(w, 0.5, dr, x, H - 0.27, z, n);
		(p.material as T.MeshBasicMaterial).map!.repeat.set(1, 1);
		const g = p.geometry as T.BufferGeometry;
		const uv = g.getAttribute('uv') as T.BufferAttribute;
		for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) > 0 ? w / 2.2 : 0);
		uv.needsUpdate = true;
	};
	dripStrip(13, 6.5, 0.02, '+z');
	dripStrip(9, 0.02, 4.5, '+x');
	dripStrip(13, 6.5, 8.98, '-z');
	dripStrip(9, 12.98, 4.5, '-x');

	/* ---------- туалет (северо-западный угол, дверь на восток z 1.6..2.6) ---------- */
	const toiletWall = [M.wall, M.tiles, M.dark, M.dark, M.wall, M.tiles];
	B(0, 0, 3, 2.7, H, 3.12, toiletWall, 'wall');
	B(2.6, 0, 0, 2.72, H, 1.6, toiletWall, 'wall');
	B(2.6, 0, 2.6, 2.72, H, 3.12, toiletWall, 'wall');
	B(2.6, 2.2, 1.6, 2.72, H, 2.6, toiletWall);
	B(0.01, 0, 0.01, 0.05, 2.2, 2.95, M.tiles);
	B(0.05, 0, 0.01, 2.59, 2.2, 0.05, M.tiles);
	// унитаз, раковина, зеркало, мигающая лампа
	B(0.15, 0, 0.15, 0.6, 0.42, 0.7, M.white, 'solid');
	B(0.15, 0.42, 0.06, 0.6, 0.85, 0.22, M.white);
	B(1.75, 0.78, 0.06, 2.35, 0.9, 0.5, M.white, 'solid');
	B(1.8, 1.25, 0.06, 2.3, 1.85, 0.08, lam('#9fb4c4'));
	const tLamp = new T.MeshBasicMaterial({ color: '#e8f0ff' });
	B(0.9, 2.95, 1.2, 1.6, 3, 1.6, tLamp);
	anim.push((t) => tLamp.color.setScalar(Math.sin(t * 13) > 0.6 || Math.sin(t * 2.3) > 0.9 ? 0.25 : 0.95));
	const tGlass = B(1.9, 0.9, 0.28, 2.0, 1.04, 0.38, M.drink);
	spots.push({ id: 'toiletGlass', p: new T.Vector3(1.95, 0.97, 0.33), r: 0.25, obj: tGlass });

	/* ---------- барная стойка ---------- */
	B(3.6, 0, 1.4, 9.4, 1.05, 2.0, [M.counter, M.counter, M.counter, M.counter, M.counter, M.counter], 'solid');
	B(3.55, 1.05, 1.35, 9.45, 1.11, 2.1, M.counterTop);
	B(3.6, 0, 0, 3.8, 1.05, 1.4, M.counter, 'solid');
	B(9.2, 0, 0, 9.4, 1.05, 1.4, M.counter, 'solid');
	B(3.6, 0.12, 2.0, 9.4, 0.16, 2.02, M.redLed); // красная лента внизу стойки
	// полки с бутылками в красной подсветке
	const bt = new T.MeshLambertMaterial({ map: X.bottles(), emissive: '#3a0508' });
	B(3.8, 1.0, 0, 7.8, 2.6, 0.32, [M.dark, M.dark, M.dark, M.dark, bt, M.dark]);
	for (const y of [1.0, 1.82]) B(3.8, y, 0.3, 7.8, y + 0.03, 0.34, M.redLed);
	// картина с грибами и краны
	P(0.8, 0.8, new T.MeshLambertMaterial({ map: X.shroomTex() }), 8.5, 1.9, 0.03, '+z');
	for (const x of [5.6, 5.85, 6.1]) B(x, 1.11, 1.6, x + 0.08, 1.45, 1.68, M.metal);
	for (const x of [4.2, 7.0, 8.6]) B(x, 1.11, 1.55, x + 0.08, 1.24, 1.63, M.glass);
	spots.push({ id: 'counter', p: new T.Vector3(6.5, 1.1, 1.75), r: 1.0 });
	// барные стулья
	for (const x of [4.3, 5.3, 6.3, 7.3, 8.3]) {
		B(x - 0.03, 0, 2.37, x + 0.03, 0.72, 2.43, M.metal);
		const s = new T.Mesh(new T.CylinderGeometry(0.19, 0.19, 0.06, 8), M.black);
		s.position.set(x, 0.74, 2.4);
		scene.add(s);
	}

	/* ---------- диджей, телевизор, драпировка, кресло, автомат (западная часть) ---------- */
	B(0.85, 0, 5.6, 1.45, 1.0, 7.4, M.black, 'solid');
	const decks: T.Mesh[] = [];
	for (const z of [6.0, 7.0]) {
		const d = new T.Mesh(new T.CylinderGeometry(0.18, 0.18, 0.02, 12), lam('#1a1a1a', X.vinylTex('#ff3ea5')));
		d.position.set(1.15, 1.02, z);
		scene.add(d);
		decks.push(d);
	}
	anim.push((t, dt) => decks.forEach((d) => (d.rotation.y += dt * 3.5)));
	B(1.05, 1.0, 6.35, 1.3, 1.08, 6.65, M.pinkLed);
	spots.push({ id: 'jukebox', p: new T.Vector3(1.15, 1.05, 6.5), r: 0.45 });
	for (const z of [5.1, 7.9]) B(0.05, 1.9, z - 0.22, 0.5, 2.6, z + 0.22, M.black);
	const tv = X.screenTex();
	P(1.3, 0.75, new T.MeshBasicMaterial({ map: tv.t }), 0.04, 2.2, 6.5, '+x');
	let tvT = 0;
	anim.push((t, dt) => {
		tvT += dt;
		if (tvT > 0.08) {
			tvT = 0;
			tv.draw(t);
		}
	});
	const st = new T.MeshLambertMaterial({ map: X.stripes(), side: T.DoubleSide });
	st.map!.repeat.set(10, 1);
	for (let i = 0; i < 4; i++) {
		const p = new T.Mesh(new T.PlaneGeometry(3.4, 1.0, 6, 1), st);
		const g = p.geometry as T.BufferGeometry;
		const pos = g.getAttribute('position') as T.BufferAttribute;
		for (let k = 0; k < pos.count; k++) pos.setZ(k, -Math.sin(((pos.getX(k) + 1.7) / 3.4) * Math.PI) * 0.25);
		p.position.set(1.7, 2.88, 5.0 + i * 1.0);
		p.rotation.x = -Math.PI / 2 + (i % 2 ? 0.08 : -0.08);
		scene.add(p);
	}
	// красное кресло
	B(0.2, 0, 3.5, 0.95, 0.45, 4.3, M.red, 'solid');
	B(0.2, 0.45, 3.5, 0.4, 1.15, 4.3, M.red);
	B(0.2, 0.45, 3.5, 0.95, 0.75, 3.62, M.red);
	B(0.2, 0.45, 4.18, 0.95, 0.75, 4.3, M.red);
	// игровой автомат
	B(0.15, 0, 8.15, 0.75, 1.75, 8.75, M.dark, 'solid');
	const slotScr = new T.MeshBasicMaterial({ color: '#ff9a2a' });
	B(0.75, 1.0, 8.25, 0.77, 1.5, 8.65, slotScr);
	anim.push((t) => slotScr.color.setHSL((t * 0.2) % 1, 0.9, 0.55));
	spots.push({ id: 'slot', p: new T.Vector3(0.6, 1.2, 8.45), r: 0.5 });

	/* ---------- кикер с подсветкой и бочки ---------- */
	B(4.0, 0, 5.7, 5.4, 0.9, 6.4, M.black, 'solid');
	B(4.05, 0.9, 5.75, 5.35, 0.93, 6.35, M.cyanLed);
	for (let i = 0; i < 6; i++) B(4.15 + i * 0.22, 0.95, 5.55, 4.17 + i * 0.22, 0.97, 6.55, M.metal);
	spots.push({ id: 'foosball', p: new T.Vector3(4.7, 0.95, 6.05), r: 0.65 });
	for (const [x, z] of [
		[3.0, 7.7],
		[3.35, 8.35],
		[3.95, 8.4]
	]) {
		const k = new T.Mesh(new T.CylinderGeometry(0.24, 0.24, 0.6, 8), M.metal);
		k.position.set(x, 0.3, z);
		scene.add(k);
		col(x - 0.24, z - 0.24, x + 0.24, z + 0.24);
	}
	const lighter = B(3.5, 0.0, 7.2, 3.6, 0.03, 7.25, glow('#ff3a2a'));
	spots.push({ id: 'lighter', p: new T.Vector3(3.55, 0.05, 7.22), r: 0.3, obj: lighter });
	const kegBottle = B(2.96, 0.6, 7.66, 3.04, 0.9, 7.74, lam('#2a7a3a'));
	breakables.push({ id: 'kegBottle', x: 3.0, z: 7.7, r: 0.7, obj: kegBottle });

	/* ---------- уголок у окон (юго-восток): скамьи, столы, лампа ---------- */
	B(12.45, 0, 4.6, 12.95, 0.45, 8.95, M.bench, 'solid');
	B(12.8, 0.45, 4.6, 12.95, 1.0, 8.95, M.bench);
	B(9.6, 0, 8.45, 12.95, 0.45, 8.95, M.bench, 'solid');
	const table = (x: number, z: number, m = M.woodL, s = 0.4) => {
		B(x - s, 0.7, z - s, x + s, 0.75, z + s, m, 'solid');
		B(x - 0.04, 0, z - 0.04, x + 0.04, 0.7, z + 0.04, M.black);
	};
	const chair = (x: number, z: number, rot: number, m: T.Material, back = m) => {
		const g = new T.Group();
		put(g, new T.BoxGeometry(0.42, 0.06, 0.42), m, 0, 0.45, 0);
		put(g, new T.BoxGeometry(0.42, 0.5, 0.05), back, 0, 0.72, -0.19);
		for (const [a, b] of [
			[-0.18, -0.18],
			[0.18, -0.18],
			[-0.18, 0.18],
			[0.18, 0.18]
		])
			put(g, new T.BoxGeometry(0.04, 0.45, 0.04), M.black, a, 0.22, b);
		g.position.set(x, 0, z);
		g.rotation.y = rot;
		scene.add(g);
		return g;
	};
	table(11.6, 7.7, M.dark);
	table(11.7, 5.6, M.dark);
	table(9.4, 6.3, M.dark);
	chair(10.8, 7.7, Math.PI / 2, M.lav);
	chair(10.9, 5.6, Math.PI / 2, M.lav);
	chair(8.7, 6.3, Math.PI / 2, M.lav);
	chair(10.1, 6.3, -Math.PI / 2, M.lav);
	const mashaGlass = B(11.4, 0.75, 7.5, 11.48, 0.88, 7.58, M.drink);
	breakables.push({ id: 'mashaGlass', x: 11.6, z: 7.7, r: 0.85, obj: mashaGlass });
	const pend = new T.PointLight('#ffb070', 1.3, 7);
	pend.position.set(11.6, 2.3, 7.0);
	scene.add(pend);
	B(11.58, 2.4, 6.98, 11.62, 3, 7.02, M.black);
	const bulb = new T.Mesh(new T.SphereGeometry(0.1, 6, 4), M.bulb);
	bulb.position.set(11.6, 2.35, 7.0);
	scene.add(bulb);

	/* ---------- винил в зале, диско-шар ---------- */
	const labels = ['#ff3ea5', '#e4ff3a', '#3ef0ff', '#ff8a2a', '#7b5cff', '#e8e2d0'];
	const vinylMats = labels.map((l) => new T.MeshLambertMaterial({ map: X.vinylTex(l) }));
	const disc = (x: number, y: number, z: number, n: string, i: number, string = true) => {
		const d = P(0.32, 0.32, vinylMats[i % vinylMats.length], x, y, z, n);
		(d.material as T.Material).transparent = true;
		(d.material as T.MeshLambertMaterial).alphaTest = 0.5;
		if (string) {
			const s = new T.Mesh(new T.BoxGeometry(0.006, H - y - 0.16, 0.006), M.black);
			s.position.set(x, (H + y + 0.16) / 2, z);
			scene.add(s);
		}
		return d;
	};
	[3.6, 4.1, 4.6].forEach((z, i) => disc(0.03, 2.05 + (i % 2) * 0.25, z, '+x', i));
	[1.2, 2.0, 2.8, 3.6, 4.4, 5.2].forEach((x, i) => disc(x, 2.0 + (i % 2) * 0.3, 8.96, '-z', i + 2));
	const ball = new T.Mesh(new T.IcosahedronGeometry(0.2, 1), new T.MeshLambertMaterial({ color: '#d8d8e8', emissive: '#30304a', flatShading: true }));
	ball.position.set(6.5, 2.7, 5.0);
	scene.add(ball);
	anim.push((t, dt) => (ball.rotation.y += dt * 0.8));

	/* ---------- терраса (юг): столы, стулья с оранжевыми подушками, зонты, гирлянда ---------- */
	const terraceTable = (x: number, z: number) => {
		table(x, z, M.woodL, 0.38);
		const seats: [number, number, number][] = [
			[x - 0.65, z, Math.PI / 2],
			[x + 0.65, z, -Math.PI / 2],
			[x, z + 0.65, Math.PI]
		];
		for (const [a, b, r] of seats) {
			const c = chair(a, b, r, M.woodL);
			put(c, new T.BoxGeometry(0.4, 0.05, 0.4), M.orange, 0, 0.5, 0);
		}
	};
	const tables: [number, number][] = [
		[1.0, 11.8],
		[4.2, 12.6],
		[10.6, 12.4],
		[14.3, 11.4]
	];
	tables.forEach(([x, z]) => terraceTable(x, z));
	const umbrella = (x: number, z: number) => {
		B(x - 0.04, 0, z - 0.04, x + 0.04, 2.5, z + 0.04, M.woodL);
		const u = new T.Mesh(new T.ConeGeometry(1.7, 0.55, 8, 1, true), new T.MeshLambertMaterial({ color: '#e8dcc0', side: T.DoubleSide, flatShading: true }));
		u.position.set(x, 2.6, z);
		scene.add(u);
		for (let i = 0; i < 8; i++) {
			const a = (i / 8) * Math.PI * 2;
			const b = new T.Mesh(new T.SphereGeometry(0.05, 4, 3), M.bulb);
			b.position.set(x + Math.cos(a) * 1.55, 2.32, z + Math.sin(a) * 1.55);
			scene.add(b);
		}
	};
	umbrella(2.6, 12.2);
	umbrella(12.2, 12.0);
	// грязные стаканы на столах террасы — их можно собрать
	const glassPos: [number, number][] = [
		[1.25, 11.6],
		[4.0, 12.8],
		[10.8, 12.2],
		[14.1, 11.6]
	];
	glassPos.forEach(([x, z], i) => {
		const g = B(x - 0.04, 0.75, z - 0.04, x + 0.04, 0.88, z + 0.04, M.glass);
		const foam = B(x - 0.035, 0.76, z - 0.035, x + 0.035, 0.8, z + 0.035, lam('#d8c09a'));
		g.add(foam);
		foam.position.sub(g.position);
		spots.push({ id: 'glass' + (i + 1), p: new T.Vector3(x, 0.82, z), r: 0.28, obj: g });
	});
	// пепельница-стойка у Ярика и кадки с растениями по краям
	B(6.15, 0, 13.85, 6.25, 0.9, 13.95, M.metal);
	for (const z of [10.2, 12.0, 13.8]) {
		B(-2.9, 0, z - 0.4, -2.3, 0.5, z + 0.4, M.wood, 'solid');
		const bush = new T.Mesh(new T.IcosahedronGeometry(0.45, 0), M.green);
		bush.position.set(-2.6, 0.85, z);
		scene.add(bush);
	}
	col(-3.2, 9.2, -2.9, 14.9); // край террасы с запада

	/* ---------- тротуар у второго входа (восток): пластинки, полочка, диско-шар, вывеска ---------- */
	B(13.2, 1.02, -3.4, 13.45, 1.07, -0.9, M.wood);
	for (const z of [-2.8, -1.6]) {
		B(13.72, 0, z - 0.03, 13.78, 0.72, z + 0.03, M.metal);
		const s = new T.Mesh(new T.CylinderGeometry(0.18, 0.18, 0.05, 8), M.black);
		s.position.set(13.75, 0.74, z);
		scene.add(s);
	}
	const ledgeBottle = B(13.28, 1.07, -2.25, 13.36, 1.35, -2.17, lam('#7a3a14'));
	breakables.push({ id: 'ledgeBottle', x: 13.32, z: -2.2, r: 0.55, obj: ledgeBottle });
	// навес над тротуаром, на нём висят пластинки
	B(13.2, 2.9, -6, 14.0, 2.96, 4.6, M.dark);
	[
		[-5.2, 1.9],
		[-4.4, 2.3],
		[-3.9, 1.95],
		[-0.2, 2.2],
		[1.6, 2.15],
		[4.6, 2.05]
	].forEach(([z, y], i) => disc(13.24, y, z, '+x', i));
	// пустой гвоздь, куда вернуть упавшую пластинку + призрак-подсказка
	const hookDisc = disc(13.24, 1.9, 0.8, '+x', 3);
	hookDisc.visible = false;
	const ghost = P(0.34, 0.34, new T.MeshBasicMaterial({ color: '#e4ff3a', transparent: true, opacity: 0.25, depthWrite: false }), 13.23, 1.9, 0.8, '+x');
	spots.push({ id: 'hook', p: new T.Vector3(13.25, 1.9, 0.8), r: 0.35, obj: hookDisc });
	const fallen = new T.Mesh(new T.CylinderGeometry(0.16, 0.16, 0.012, 12), [M.black, vinylMats[3], M.black]);
	fallen.position.set(14.4, 0.01, 0.9);
	fallen.rotation.z = 0.06;
	scene.add(fallen);
	spots.push({ id: 'vinyl', p: new T.Vector3(14.4, 0.05, 0.9), r: 0.35, obj: fallen });
	// диско-шар над входом, вывеска, меловая доска
	const ball2 = new T.Mesh(new T.IcosahedronGeometry(0.17, 1), new T.MeshLambertMaterial({ color: '#e0e0f0', emissive: '#40284a', flatShading: true }));
	ball2.position.set(13.55, 2.7, 2.6);
	scene.add(ball2);
	anim.push((t, dt) => (ball2.rotation.y += dt * 1.1));
	const logo = new T.MeshLambertMaterial({ map: X.logoTex(), emissive: '#2a2a2a' });
	P(0.62, 0.78, logo, 13.22, 1.95, 4.1, '+x');
	P(0.62, 0.78, logo, 9.95, 1.95, 9.22, '+z');
	const ch = new T.MeshLambertMaterial({ map: X.chalkTex() });
	const board = new T.Mesh(new T.BoxGeometry(0.06, 0.8, 0.55), [ch, ch, M.wood, M.wood, M.wood, M.wood]);
	board.position.set(14.35, 0.45, 3.9);
	board.rotation.z = -0.15;
	scene.add(board);
	col(14.25, 3.6, 14.5, 4.2);
	// северный конец тротуара — мопед и ограждение
	B(13.2, 0, -8.2, 15.8, 0.9, -8.0, M.metal, 'solid');
	const moped = new T.Group();
	put(moped, new T.BoxGeometry(0.35, 0.45, 1.2), flat('#c8302a'), 0, 0.5, 0);
	put(moped, new T.BoxGeometry(0.3, 0.12, 0.55), M.black, 0, 0.8, -0.2);
	for (const z of [-0.45, 0.5]) put(moped, new T.CylinderGeometry(0.2, 0.2, 0.1, 8), M.black, 0, 0.2, z, 0, 0, Math.PI / 2);
	moped.position.set(14.6, 0, -7.2);
	scene.add(moped);
	col(14.35, -7.85, 14.85, -6.55);

	/* ---------- фасады над баром и соседние здания ---------- */
	const upperSouth = P(19.4, 7, M.upper, 3.6, 6.5, 9.21, '+z');
	const upperEast = P(17.4, 7, M.upper, 13.21, 6.5, 0.4, '+x');
	void upperSouth;
	void upperEast;
	B(-6.2, 0, 9, -0.2, 3, 9.2, M.facade); // сосед слева на террасе
	B(13, 0, -8.5, 13.2, 3, -0.2, M.facade, 'wall'); // сосед на улице с пластинками
	// балконы
	for (let x = -4; x < 13; x += 3.2) B(x, 3.4, 9.2, x + 1.6, 3.48, 9.7, M.dark);
	for (let z = -7; z < 9; z += 3.2) B(13.2, 3.4, z, 13.7, 3.48, z + 1.6, M.dark);
	// дома через улицу
	const block = (x0: number, z0: number, x1: number, z1: number, h: number, m: T.Material) => B(x0, 0, z0, x1, h, z1, [m, m, M.dark, M.dark, m, m]);
	block(-30, 24, 23, 34, 13, M.upper2);
	block(25, -40, 35, 21.5, 15, M.upper);
	block(25, 24, 35, 34, 11, M.upper2);
	block(-30, -40, 13, -8.5, 12, M.upper);
	block(-30, -8.5, -6.2, 9.2, 12, M.upper2);
	// припаркованная машина — немного GTA
	const car = new T.Group();
	const paint = flat('#2a8a8a');
	put(car, new T.BoxGeometry(4.0, 0.6, 1.7), paint, 0, 0.55, 0);
	put(car, new T.BoxGeometry(2.0, 0.5, 1.5), lam('#1a2a3a'), -0.2, 1.1, 0);
	for (const [a, b] of [
		[-1.3, -0.85],
		[1.3, -0.85],
		[-1.3, 0.85],
		[1.3, 0.85]
	])
		put(car, new T.CylinderGeometry(0.33, 0.33, 0.22, 8), M.black, a, 0.33, b, Math.PI / 2, 0, 0);
	car.position.set(7, 0, 16.0);
	scene.add(car);
	// фонари
	const lamp = (x: number, z: number) => {
		B(x - 0.06, 0, z - 0.06, x + 0.06, 4.2, z + 0.06, M.black);
		const h = new T.Mesh(new T.BoxGeometry(0.4, 0.15, 0.3), M.bulb);
		h.position.set(x, 4.2, z);
		scene.add(h);
		const l = new T.PointLight('#ffa050', 1.05, 13);
		l.position.set(x, 3.9, z);
		scene.add(l);
	};
	lamp(6.5, 14.75);
	lamp(15.95, -2.5);

	/* ---------- невидимые границы (бордюры) ---------- */
	col(-6, 14.6, 16.2, 15.2);
	col(15.8, -8.5, 16.4, 15.2);
	col(13, -8.6, 16.4, -8.2);

	/* ---------- свет ---------- */
	scene.add(new T.AmbientLight('#43355e', 0.7));
	scene.add(new T.HemisphereLight('#6a70b0', '#2a1418', 0.4));
	const bar = new T.PointLight('#ff2a3a', 2.2, 10);
	bar.position.set(6.2, 2.3, 0.9);
	scene.add(bar);
	const dj = new T.PointLight('#ff30c0', 1.8, 8);
	dj.position.set(2.0, 2.5, 6.4);
	scene.add(dj);
	const foos = new T.PointLight('#40e0ff', 0.9, 4);
	foos.position.set(4.7, 1.3, 6.05);
	scene.add(foos);
	const door = new T.PointLight('#ff40a0', 0.8, 6);
	door.position.set(13.8, 2.4, 2.6);
	scene.add(door);
	anim.push((t) => {
		dj.color.setHSL(0.86 + Math.sin(t * 0.7) * 0.06, 1, 0.55);
		bar.intensity = 2.1 + Math.sin(t * 9) * 0.05;
	});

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
	if (x < 2.65 && z < 3.05 && x > 0) return 'toilet';
	if (x > 0 && x < 13 && z > 0 && z < 9) return 'inside';
	if (z >= 9) return 'terrace';
	return 'street';
}
