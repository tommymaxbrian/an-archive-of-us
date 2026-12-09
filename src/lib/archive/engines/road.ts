/**
 * ПОЕЗДКИ С АЛИНОЙ (D-036, просьба автора 2026-12-09): 3D-дорога на тёмной киа в духе низкополигональных
 * криминальных игр начала 2000-х — крупные плоские грани, «хрустящие» текстуры без сглаживания, туман у горизонта,
 * закатное небо, зелёные дорожные указатели, маркер-столб в точке назначения. Всё нарисовано кодом, без чужих ассетов.
 * Три маршрута (canvas.dataset.route):
 *   barcelona — трасса и город: многополосная дорога, пастельные дома, пальмы, фонари, встречные машины, шпили в конце;
 *   hiking    — внутренняя Валенсия: сухие холмы, известняковые скалы, сосны-пинии, серпантин с отбойниками, стоянка у тропы;
 *   lake      — степь, апельсиновые рощи, тростник, озеро-водохранилище с мостками.
 * Управление: W/S или стрелки — газ/тормоз, A/D — руль, R — на дорогу; с экрана — h.ctl (кнопки и автопилот: «рулит Алина»).
 * Наружу — события на canvas: road:map (линия дороги для мини-карты), road:hud (скорость, сколько осталось, где машина), road:arrived.
 */
import * as T from 'three';
import { type EngineHandle, disposeScene, keys, loop, r3 } from './helpers.ts';

type Route = 'barcelona' | 'hiking' | 'lake';
interface Look {
	top: number;
	horizon: number;
	sun: number;
	sunDir: [number, number, number];
	fogNear: number;
	fogFar: number;
	hemiSky: number;
	hemiGround: number;
	light: number;
}
const LOOKS: Record<Route, Look> = {
	// закат «как в Майами 80-х»: фиолетовый верх, персиковый горизонт
	barcelona: { top: 0x2b1f5c, horizon: 0xff9a6b, sun: 0xffd28a, sunDir: [-0.6, 0.18, -1], fogNear: 220, fogFar: 1100, hemiSky: 0xffc7a8, hemiGround: 0x5a4a6a, light: 0.95 },
	// жаркий день в горах: выгоревшее небо, пыльный горизонт
	hiking: { top: 0x4f8fd8, horizon: 0xf0dcb0, sun: 0xfff1c8, sunDir: [0.4, 0.7, -0.5], fogNear: 300, fogFar: 1500, hemiSky: 0xfff2d8, hemiGround: 0x7a6440, light: 0.9 },
	// золотой час у воды
	lake: { top: 0x5f98d4, horizon: 0xffc98a, sun: 0xffe0a0, sunDir: [0.7, 0.25, -0.8], fogNear: 260, fogFar: 1300, hemiSky: 0xffe8c8, hemiGround: 0x6a5a3a, light: 0.95 }
};

/** Маршруты: точки дороги (x, z); высоту даёт рельеф */
const PATHS: Record<Route, [number, number][]> = {
	barcelona: [[0, 1300], [10, 1100], [-30, 900], [-10, 700], [60, 520], [80, 340], [40, 160], [40, -20], [120, -160], [140, -320], [140, -500], [60, -640], [-60, -700], [-160, -820], [-160, -980], [-150, -1150]],
	hiking: [[-900, 900], [-700, 820], [-520, 860], [-360, 760], [-240, 600], [-260, 440], [-140, 320], [20, 360], [140, 260], [100, 110], [-20, 40], [40, -80], [200, -60], [300, -170], [200, -280], [60, -300], [80, -420], [240, -440], [330, -540]],
	lake: [[-1000, 300], [-820, 240], [-640, 300], [-460, 220], [-300, 120], [-160, 160], [0, 80], [120, -40], [180, -200], [140, -360], [220, -500], [360, -560], [470, -520]]
};

export function run(el: HTMLCanvasElement, h: EngineHandle) {
	const route = ((el.dataset.route as Route) in PATHS ? el.dataset.route : 'barcelona') as Route;
	const L = LOOKS[route];
	const { r, fit } = r3(T, el, h, 0.5);
	const k = keys(el, h);
	const ctl = (h.ctl ??= {});
	const scene = new T.Scene();
	h.cl.push(() => disposeScene(scene));
	scene.fog = new T.Fog(L.horizon, L.fogNear, L.fogFar);
	scene.background = new T.Color(L.horizon);
	const cam = new T.PerspectiveCamera(60, 1, 0.5, 4000);
	scene.add(new T.HemisphereLight(L.hemiSky, L.hemiGround, L.light));
	const sunL = new T.DirectionalLight(L.sun, 0.8);
	sunL.position.set(L.sunDir[0] * 500, L.sunDir[1] * 500 + 100, L.sunDir[2] * 500);
	scene.add(sunL);
	const M = (c: number) => new T.MeshLambertMaterial({ color: c, flatShading: true });

	/* ---------- текстуры кодом: маленькие, без сглаживания — «хруст» старых игр ---------- */
	const tex = (w: number, hh: number, draw: (c: CanvasRenderingContext2D) => void, rep = true) => {
		const cv = document.createElement('canvas');
		cv.width = w;
		cv.height = hh;
		draw(cv.getContext('2d')!);
		const t = new T.CanvasTexture(cv);
		t.magFilter = T.NearestFilter;
		t.minFilter = T.NearestMipmapNearestFilter;
		if (rep) t.wrapS = t.wrapT = T.RepeatWrapping;
		t.encoding = T.sRGBEncoding;
		return t;
	};
	const noise = (c: CanvasRenderingContext2D, w: number, hh: number, base: string, n: number, a: number) => {
		c.fillStyle = base;
		c.fillRect(0, 0, w, hh);
		for (let i = 0; i < n; i++) {
			c.fillStyle = Math.random() < 0.5 ? `rgba(0,0,0,${a})` : `rgba(255,255,255,${a * 0.7})`;
			c.fillRect((Math.random() * w) | 0, (Math.random() * hh) | 0, 2, 2);
		}
	};
	const city = route === 'barcelona';
	const RW = city ? 8 : route === 'hiking' ? 5 : 4.6;
	const asphalt = tex(64, 128, (c) => {
		noise(c, 64, 128, city ? '#3d3c42' : '#4a4743', 900, 0.12);
		c.fillStyle = '#e8e2d0';
		c.fillRect(1, 0, 2, 128);
		c.fillRect(61, 0, 2, 128);
		if (city) {
			c.fillStyle = '#e8e2d0';
			for (const x of [20, 43]) for (let y = 0; y < 128; y += 32) c.fillRect(x, y, 2, 16);
		} else {
			c.fillStyle = '#f2c94c';
			for (let y = 0; y < 128; y += 32) c.fillRect(31, y, 2, 18);
		}
	});
	const ground = tex(64, 64, (c) => noise(c, 64, 64, '#ffffff', 700, 0.16));

	/* ---------- дорога ---------- */
	const P = PATHS[route];
	const curve = new T.CatmullRomCurve3(P.map((p) => new T.Vector3(p[0], 0, p[1])));
	const NS = 1400;
	const pts = curve.getSpacedPoints(NS);
	const total = curve.getLength();
	const tang = pts.map((_, i) => curve.getTangentAt(i / NS));

	/* ---------- рельеф по маршруту ---------- */
	const end = pts[NS];
	const st = pts[0];
	const lakeC = route === 'lake' ? new T.Vector3(end.x + 260, 0, end.z - 120) : null;
	const base = (x: number, z: number): number => {
		if (route === 'barcelona')
			// почти ровно: прибрежная равнина; вдали — холмы Колльсеролы
			return 3 * Math.sin(x * 0.004 + 1) * Math.cos(z * 0.005) + 60 * Math.max(0, Math.abs(x) - 500) / 500;
		if (route === 'hiking') {
			// сухие складчатые холмы + большая гора в конце маршрута, на которую ведёт серпантин
			const hill = 42 * Math.sin(x * 0.0035 + 1) * Math.cos(z * 0.003) + 22 * Math.sin(x * 0.009 + z * 0.006) + 9 * Math.sin(x * 0.023) * Math.sin(z * 0.019);
			const peak = 210 * Math.exp(-((x - 260) ** 2 + (z + 420) ** 2) / (2 * 380 * 380));
			const ridge = 140 * Math.exp(-((x + 200) ** 2) / (2 * 120 * 120)) * (z < 200 ? 1 : 0.3);
			return hill + peak + ridge;
		}
		// степь у озера: пологие волны и чаша водохранилища
		const roll = 16 * Math.sin(x * 0.004) * Math.cos(z * 0.0045 + 1) + 7 * Math.sin(x * 0.012 + z * 0.01);
		const bowl = lakeC ? -46 * Math.exp(-((x - lakeC.x) ** 2 + (z - lakeC.z) ** 2) / (2 * 230 * 230)) : 0;
		const hills = 90 * Math.exp(-((x - 700) ** 2 + (z + 900) ** 2) / (2 * 300 * 300));
		return roll + bowl + hills;
	};
	// высоты дороги: рельеф, сглаженный вдоль пути (без резких горбов)
	let ys = pts.map((p) => base(p.x, p.z));
	for (let it = 0; it < 8; it++)
		ys = ys.map((_, i) => {
			let s = 0;
			let c = 0;
			for (let j = -9; j <= 9; j++) {
				s += ys[Math.min(NS, Math.max(0, i + j))];
				c++;
			}
			return s / c;
		});
	// у озера дорога не уходит под воду
	const WATER = -14;
	pts.forEach((p, i) => (p.y = Math.max(ys[i], route === 'lake' ? WATER + 3 : -999) + 0.3));

	let minX = 1e9,
		maxX = -1e9,
		minZ = 1e9,
		maxZ = -1e9;
	for (const p of pts) {
		minX = Math.min(minX, p.x);
		maxX = Math.max(maxX, p.x);
		minZ = Math.min(minZ, p.z);
		maxZ = Math.max(maxZ, p.z);
	}
	const S = Math.max(maxX - minX, maxZ - minZ) + 1400;
	const CX = (minX + maxX) / 2;
	const CZ = (minZ + maxZ) / 2;
	const N = 190;

	/** ближайшая точка дороги (грубо, потом точно) */
	const nearIdx = (x: number, z: number, from = 0, to = NS, step = 8) => {
		let bd = 1e12;
		let bi = from;
		for (let j = from; j <= to; j += step) {
			const d = (pts[j].x - x) ** 2 + (pts[j].z - z) ** 2;
			if (d < bd) {
				bd = d;
				bi = j;
			}
		}
		for (let j = Math.max(0, bi - step); j <= Math.min(NS, bi + step); j++) {
			const d = (pts[j].x - x) ** 2 + (pts[j].z - z) ** 2;
			if (d < bd) {
				bd = d;
				bi = j;
			}
		}
		return { i: bi, d: Math.sqrt(bd) };
	};

	const geo = new T.PlaneGeometry(S, S, N, N);
	geo.rotateX(-Math.PI / 2);
	geo.translate(CX, 0, CZ);
	const pos = geo.attributes.position as T.BufferAttribute;
	const HF = new Float32Array(pos.count);
	const col = new Float32Array(pos.count * 3);
	const C = (hex: number) => new T.Color(hex);
	const pal =
		route === 'barcelona'
			? { a: C(0xb8a27a), b: C(0x9a9a7a), c: C(0x8c8579), d: C(0xa89f8c) }
			: route === 'hiking'
				? { a: C(0x9e9358), b: C(0x5f6e36), c: C(0xb9a588), d: C(0xcdbf9c) }
				: { a: C(0xaea26a), b: C(0x74863f), c: C(0x9a8a62), d: C(0x6f8a4a) };
	const tmp = new T.Color();
	for (let i = 0; i < pos.count; i++) {
		const x = pos.getX(i);
		const z = pos.getZ(i);
		let y = base(x, z);
		const n = nearIdx(x, z);
		const bd = n.d;
		// рельеф прижимается к дороге (обочина, насыпь)
		const kk0 = bd < RW + 3 ? 1 : bd < RW + 40 ? 1 - (bd - RW - 3) / 37 : 0;
		const ks = kk0 * kk0 * (3 - 2 * kk0);
		y = y * (1 - ks) + (pts[n.i].y - 0.45) * ks;
		pos.setY(i, y);
		HF[i] = y;
		// цвет: трава / сухая земля / камень / городская площадка — по высоте, «пятнам» и близости к дороге
		const spot = Math.sin(x * 0.03) * Math.cos(z * 0.027) + Math.sin(x * 0.011 + z * 0.013);
		tmp.copy(spot > 0.4 ? pal.b : pal.a);
		if (route === 'hiking' && y > 120) tmp.copy(pal.d);
		if (route === 'lake' && lakeC && Math.hypot(x - lakeC.x, z - lakeC.z) < 330) tmp.copy(pal.d);
		if (city && bd < 120) tmp.copy(pal.c);
		if (ks > 0.6) tmp.copy(pal.c);
		const j = (Math.random() - 0.5) * 0.06;
		col[i * 3] = tmp.r + j;
		col[i * 3 + 1] = tmp.g + j;
		col[i * 3 + 2] = tmp.b + j;
	}
	geo.setAttribute('color', new T.BufferAttribute(col, 3));
	// UV для «зерна» земли
	const uv = geo.attributes.uv as T.BufferAttribute;
	for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 60, uv.getY(i) * 60);
	geo.computeVertexNormals();
	// склоны — скалы: темнее и «каменнее»
	const nor = geo.attributes.normal as T.BufferAttribute;
	for (let i = 0; i < nor.count; i++) {
		const ny = nor.getY(i);
		if (ny < 0.8 && !city) {
			const q = Math.min(1, (0.8 - ny) * 3);
			const rock = route === 'hiking' ? C(0xc2ae90) : C(0xa59478);
			col[i * 3] = col[i * 3] * (1 - q) + rock.r * q;
			col[i * 3 + 1] = col[i * 3 + 1] * (1 - q) + rock.g * q;
			col[i * 3 + 2] = col[i * 3 + 2] * (1 - q) + rock.b * q;
		}
	}
	scene.add(new T.Mesh(geo, new T.MeshLambertMaterial({ vertexColors: true, flatShading: true, map: ground })));

	const hf = (x: number, z: number) => {
		let fx = ((x - CX + S / 2) / S) * N;
		let fz = ((z - CZ + S / 2) / S) * N;
		fx = Math.max(0, Math.min(N - 0.001, fx));
		fz = Math.max(0, Math.min(N - 0.001, fz));
		const ix = fx | 0;
		const iz = fz | 0;
		const tx = fx - ix;
		const tz = fz - iz;
		const W1 = N + 1;
		const a = HF[iz * W1 + ix];
		const b = HF[iz * W1 + ix + 1];
		const c = HF[(iz + 1) * W1 + ix];
		const d = HF[(iz + 1) * W1 + ix + 1];
		return (a * (1 - tx) + b * tx) * (1 - tz) + (c * (1 - tx) + d * tx) * tz;
	};

	/** лента вдоль дороги (асфальт, тротуар, обочина) */
	const ribbon = (w0: number, w1: number, yo: number, mat: T.Material, uvLen = 0) => {
		const v: number[] = [];
		const u: number[] = [];
		const idx: number[] = [];
		let n = 0;
		for (let i = 0; i <= NS; i += 2) {
			const tg = tang[i];
			const nx = -tg.z;
			const nz = tg.x;
			const p = pts[i];
			v.push(p.x + nx * w0, p.y + yo, p.z + nz * w0, p.x + nx * w1, p.y + yo, p.z + nz * w1);
			const vv = uvLen ? ((i / NS) * total) / uvLen : 0;
			u.push(0, vv, 1, vv);
			if (n > 0) {
				const a = (n - 1) * 2;
				idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
			}
			n++;
		}
		const g = new T.BufferGeometry();
		g.setAttribute('position', new T.Float32BufferAttribute(v, 3));
		g.setAttribute('uv', new T.Float32BufferAttribute(u, 2));
		g.setIndex(idx);
		g.computeVertexNormals();
		const m = new T.Mesh(g, mat);
		scene.add(m);
		return m;
	};
	const roadMat = new T.MeshLambertMaterial({ map: asphalt, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
	ribbon(-RW, RW, -0.22, roadMat, city ? 14 : 10);
	if (city) {
		const walk = new T.MeshLambertMaterial({ color: 0xb8b0a0, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
		ribbon(RW, RW + 4, -0.05, walk);
		ribbon(-RW - 4, -RW, -0.05, walk);
	} else {
		const dirt = new T.MeshLambertMaterial({ color: route === 'hiking' ? 0xb49c74 : 0xbba67a, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
		ribbon(RW, RW + 2.2, -0.3, dirt);
		ribbon(-RW - 2.2, -RW, -0.3, dirt);
	}
	const roadD = (x: number, z: number) => nearIdx(x, z, 0, NS, 10).d;

	/* ---------- окружение: инстансы (тысячи объектов — одна отрисовка) ---------- */
	const inst = (g: T.BufferGeometry, m: T.Material, list: { x: number; z: number; s?: number; r?: number; y?: number; sy?: number; c?: number }[]) => {
		if (!list.length) return;
		const im = new T.InstancedMesh(g, m, list.length);
		const o = new T.Object3D();
		list.forEach((p, i) => {
			o.position.set(p.x, p.y ?? hf(p.x, p.z), p.z);
			o.rotation.set(0, p.r ?? Math.random() * 6.28, 0);
			o.scale.set(p.s ?? 1, (p.sy ?? 1) * (p.s ?? 1), p.s ?? 1);
			o.updateMatrix();
			im.setMatrixAt(i, o.matrix);
			if (p.c !== undefined) im.setColorAt(i, new T.Color(p.c));
		});
		scene.add(im);
	};
	const rnd = (a: number, b: number) => a + Math.random() * (b - a);
	/** случайные точки вокруг дороги, не на ней */
	const around = (n: number, minD: number, maxD: number, keep?: (x: number, z: number) => boolean) => {
		const out: { x: number; z: number; s: number }[] = [];
		let guard = 0;
		while (out.length < n && guard++ < n * 20) {
			const i = (Math.random() * NS) | 0;
			const side = Math.random() < 0.5 ? -1 : 1;
			const d = rnd(minD, maxD) * side;
			const x = pts[i].x - tang[i].z * d;
			const z = pts[i].z + tang[i].x * d;
			if (roadD(x, z) < Math.min(minD, RW + 6)) continue;
			if (keep && !keep(x, z)) continue;
			out.push({ x, z, s: rnd(0.75, 1.35) });
		}
		return out;
	};
	const sideAt = (i: number, d: number) => ({ x: pts[i].x - tang[i].z * d, z: pts[i].z + tang[i].x * d });

	// пиния / сосна: рыжий ствол и плоская «зонтичная» крона
	const pineTrunk = new T.CylinderGeometry(0.35, 0.55, 7, 5).translate(0, 3.5, 0);
	const pineCrown = new T.IcosahedronGeometry(4.2, 0).scale(1, 0.48, 1).translate(0, 8, 0);
	const palmTrunk = new T.CylinderGeometry(0.35, 0.6, 11, 5).translate(0, 5.5, 0);
	const palmCrown = new T.ConeGeometry(4.5, 2.2, 7, 1, true).translate(0, 11, 0);
	const bush = new T.IcosahedronGeometry(1.5, 0).scale(1, 0.7, 1).translate(0, 0.7, 0);
	const rock = new T.DodecahedronGeometry(3, 0).scale(1, 0.65, 1);
	const MT = (c: number) => new T.MeshLambertMaterial({ color: c, flatShading: true, side: T.DoubleSide });
	const onLand = (x: number, z: number) => !lakeC || hf(x, z) > WATER + 1.5;

	if (route !== 'barcelona') {
		const trees = around(route === 'hiking' ? 1300 : 420, 10, 300, onLand);
		inst(pineTrunk, MT(0x8a5a3a), trees);
		inst(pineCrown, MT(route === 'hiking' ? 0x3f5a2c : 0x4a6a32), trees);
		inst(bush, MT(0x5c6a30), around(route === 'hiking' ? 1400 : 800, 7, 260, onLand));
		inst(rock, MT(0xb5a284), around(route === 'hiking' ? 240 : 80, 14, 420, onLand));
	}
	if (route === 'lake') {
		// апельсиновые рощи: ровные ряды круглых деревьев с оранжевыми точками
		const grove: { x: number; z: number; s: number; r: number }[] = [];
		const dots: { x: number; z: number; s: number; r: number; y: number }[] = [];
		for (let i = 60; i < NS * 0.5; i += 90) {
			for (const side of [-1, 1])
				for (let a = 0; a < 6; a++)
					for (let b = 0; b < 4; b++) {
						const p = sideAt(i + a * 6, side * (RW + 16 + b * 9));
						if (roadD(p.x, p.z) < RW + 8) continue;
						grove.push({ x: p.x, z: p.z, s: 1, r: 0 });
						dots.push({ x: p.x, z: p.z, s: 1, r: Math.random() * 6, y: hf(p.x, p.z) + 2.6 });
					}
		}
		inst(new T.SphereGeometry(2.3, 6, 4).translate(0, 2.4, 0), MT(0x2f5a2a), grove);
		inst(new T.IcosahedronGeometry(2.45, 0).scale(1, 0.4, 1), new T.MeshLambertMaterial({ color: 0xff8a1e, flatShading: true, transparent: true, opacity: 0.85 }), dots);
		// озеро: вода, тростник по берегу, мостки
		if (lakeC) {
			const water = new T.Mesh(new T.CircleGeometry(520, 40), new T.MeshLambertMaterial({ color: 0x3f8fb0, transparent: true, opacity: 0.9, emissive: 0x0d2a3a }));
			water.rotation.x = -Math.PI / 2;
			water.position.set(lakeC.x, WATER, lakeC.z);
			scene.add(water);
			h.cl.push(() => water.geometry.dispose());
			const reeds: { x: number; z: number; s: number; sy: number }[] = [];
			for (let i = 0; i < 900; i++) {
				const a = Math.random() * 6.28;
				const rr = rnd(140, 360);
				const x = lakeC.x + Math.cos(a) * rr;
				const z = lakeC.z + Math.sin(a) * rr;
				const y = hf(x, z);
				if (y < WATER - 1 || y > WATER + 4) continue;
				reeds.push({ x, z, s: rnd(0.8, 1.3), sy: rnd(1, 1.8) });
			}
			inst(new T.ConeGeometry(0.35, 3, 3).translate(0, 1.5, 0), MT(0x8c9a4a), reeds);
		}
	}
	if (route === 'barcelona') {
		// дома: пастельные коробки с окнами (текстура окон умножается на цвет дома), выше к центру города
		const win = tex(32, 64, (c) => {
			c.fillStyle = '#ffffff';
			c.fillRect(0, 0, 32, 64);
			for (let y = 3; y < 64; y += 8)
				for (let x = 3; x < 32; x += 8) {
					c.fillStyle = Math.random() < 0.25 ? '#ffe9a8' : '#3a4250';
					c.fillRect(x, y, 4, 5);
				}
		});
		const box = new T.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
		const blds: { x: number; z: number; s: number; sy: number; r: number; c: number; y: number }[] = [];
		const colors = [0xf2b5c4, 0x9fd8d0, 0xf4e3b5, 0xf7c59f, 0xcfc3e8, 0xe8e2d4, 0xb5d6f2];
		for (let i = 0; i < NS; i += 9) {
			const urban = i / NS; // ближе к концу — плотнее и выше
			if (urban < 0.18 && Math.random() < 0.7) continue;
			for (const side of [-1, 1]) {
				if (Math.random() < 0.15) continue;
				const d = side * (RW + 10 + rnd(0, 14));
				const p = sideAt(i, d);
				if (roadD(p.x, p.z) < RW + 6) continue;
				const w = rnd(12, 24);
				const hh = rnd(10, 22) + urban * rnd(10, 60);
				const yaw = Math.atan2(tang[i].x, tang[i].z);
				blds.push({ x: p.x, z: p.z, s: w, sy: hh / w, r: yaw, c: colors[(Math.random() * colors.length) | 0], y: hf(p.x, p.z) - 0.5 });
			}
		}
		const bm = new T.MeshLambertMaterial({ map: win, flatShading: true });
		inst(box, bm, blds);
		// пальмы и фонари вдоль тротуара
		const palms: { x: number; z: number; s: number }[] = [];
		const lamps: { x: number; z: number; s: number; r: number }[] = [];
		for (let i = 4; i < NS; i += 14)
			for (const side of [-1, 1]) {
				const p = sideAt(i, side * (RW + 2.5));
				if ((i / 14) % 2) palms.push({ ...p, s: rnd(0.9, 1.2) });
				else lamps.push({ ...p, s: 1, r: Math.atan2(tang[i].x, tang[i].z) + (side > 0 ? Math.PI / 2 : -Math.PI / 2) });
			}
		inst(palmTrunk, MT(0x9a7a52), palms);
		inst(palmCrown, MT(0x4f8a3a), palms);
		const lampG = new T.BoxGeometry(0.3, 8, 0.3).translate(0, 4, 0);
		inst(lampG, MT(0x2a2a30), lamps);
		inst(new T.BoxGeometry(0.9, 0.35, 0.6).translate(0, 8, 0), new T.MeshBasicMaterial({ color: 0xffe7a0 }), lamps);
		// холмы-силуэты вокруг города
		inst(rock, MT(0x8a7f74), around(60, 400, 700));
	}

	// дальние горы по кругу (силуэты в тумане)
	const ring: { x: number; z: number; s: number; sy: number; c: number; y: number }[] = [];
	for (let i = 0; i < 40; i++) {
		const a = (i / 40) * Math.PI * 2;
		const rr = S * 0.55 + rnd(0, 200);
		ring.push({ x: CX + Math.cos(a) * rr, z: CZ + Math.sin(a) * rr, s: rnd(220, 380), sy: rnd(0.22, 0.45), c: route === 'barcelona' ? 0x8a6f8f : 0x8f98a4, y: -20 });
	}
	inst(new T.ConeGeometry(1, 1, 9, 2).translate(0, 0.5, 0), new T.MeshLambertMaterial({ flatShading: true, fog: true }), ring);

	// отбойники на серпантине и столбики на загородных дорогах
	if (!city) {
		const posts: { x: number; z: number; s: number; r: number; y: number }[] = [];
		for (let i = 0; i < NS; i += route === 'hiking' ? 4 : 10)
			for (const side of [-1, 1]) {
				const p = sideAt(i, side * (RW + 0.6));
				posts.push({ ...p, s: 1, r: 0, y: pts[i].y - 0.2 });
			}
		inst(new T.BoxGeometry(0.22, 1, 0.22).translate(0, 0.5, 0), MT(route === 'hiking' ? 0xc8c8c8 : 0xf2f2f2), posts);
		if (route === 'hiking') {
			const rail = new T.MeshLambertMaterial({ color: 0xb0b4b8, side: T.DoubleSide });
			for (const side of [-1, 1]) {
				const v: number[] = [];
				const idx: number[] = [];
				let n = 0;
				for (let i = 0; i <= NS; i += 2) {
					const p = sideAt(i, side * (RW + 0.6));
					const y = pts[i].y;
					v.push(p.x, y + 0.55, p.z, p.x, y + 0.95, p.z);
					if (n > 0) {
						const a = (n - 1) * 2;
						idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
					}
					n++;
				}
				const g = new T.BufferGeometry();
				g.setAttribute('position', new T.Float32BufferAttribute(v, 3));
				g.setIndex(idx);
				g.computeVertexNormals();
				scene.add(new T.Mesh(g, rail));
			}
		}
	}

	/* ---------- указатели: зелёные трассовые щиты с надписями ---------- */
	const SIGNS: Record<Route, string[]> = {
		barcelona: ['BARCELONA 340', 'TARRAGONA', 'BARCELONA 12', 'CENTRE CIUTAT'],
		hiking: ['PELIGRO CURVAS', 'SENDERO 4 km', 'PARQUE NATURAL', 'MIRADOR'],
		lake: ['ALBUFERA', 'EMBALSE 6 km', 'NARANJOS', 'LAGO →']
	};
	SIGNS[route].forEach((txt, n) => {
		const i = Math.floor(((n + 1) / (SIGNS[route].length + 1)) * NS);
		const t = tex(
			128,
			48,
			(c) => {
				c.fillStyle = route === 'hiking' && n === 0 ? '#e8c020' : '#1f6b3a';
				c.fillRect(0, 0, 128, 48);
				c.strokeStyle = '#ffffff';
				c.lineWidth = 2;
				c.strokeRect(3, 3, 122, 42);
				c.fillStyle = route === 'hiking' && n === 0 ? '#111111' : '#ffffff';
				c.font = 'bold 15px Arial';
				c.textAlign = 'center';
				c.textBaseline = 'middle';
				c.fillText(txt, 64, 25);
			},
			false
		);
		const g = new T.Group();
		const board = new T.Mesh(new T.PlaneGeometry(8, 3), new T.MeshBasicMaterial({ map: t, side: T.DoubleSide }));
		board.position.y = 5.6;
		const pole = new T.Mesh(new T.BoxGeometry(0.25, 5, 0.25), M(0x6a6a70));
		pole.position.y = 2.5;
		g.add(board, pole);
		const p = sideAt(i, RW + 4);
		g.position.set(p.x, hf(p.x, p.z), p.z);
		g.rotation.y = Math.atan2(tang[i].x, tang[i].z) + Math.PI;
		scene.add(g);
	});

	/* ---------- небо: купол с градиентом и солнце ---------- */
	const skyG = new T.SphereGeometry(3200, 24, 12);
	const skyP = skyG.attributes.position as T.BufferAttribute;
	const sc = new Float32Array(skyP.count * 3);
	const top = C(L.top);
	const hor = C(L.horizon);
	for (let i = 0; i < skyP.count; i++) {
		const y = skyP.getY(i) / 3200;
		const q = Math.min(1, Math.max(0, y * 2.2));
		tmp.copy(hor).lerp(top, q);
		sc[i * 3] = tmp.r;
		sc[i * 3 + 1] = tmp.g;
		sc[i * 3 + 2] = tmp.b;
	}
	skyG.setAttribute('color', new T.BufferAttribute(sc, 3));
	const sky = new T.Mesh(skyG, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide, fog: false, depthWrite: false }));
	scene.add(sky);
	const sunM = new T.Mesh(new T.CircleGeometry(140, 20), new T.MeshBasicMaterial({ color: L.sun, fog: false }));
	const sd = new T.Vector3(...L.sunDir).normalize();
	sunM.position.copy(sd.clone().multiplyScalar(2900));
	sunM.lookAt(0, 0, 0);
	scene.add(sunM);

	/* ---------- точка назначения: ориентир и светящийся столб-маркер ---------- */
	const goal = new T.Group();
	const tg0 = tang[NS];
	const yaw0 = Math.atan2(tg0.x, tg0.z);
	if (route === 'barcelona') {
		// узнаваемый силуэт «собора с шпилями» — свой низкополигональный рисунок
		const stone = M(0xd8c3a0);
		const nave = new T.Mesh(new T.BoxGeometry(30, 22, 40), stone);
		nave.position.y = 11;
		goal.add(nave);
		for (const [sx, sz, hh] of [[-11, 16, 70], [-4, 16, 80], [4, 16, 80], [11, 16, 70], [0, -6, 110]]) {
			const tw = new T.Mesh(new T.CylinderGeometry(2.6, 3.6, hh, 6), stone);
			tw.position.set(sx, hh / 2, sz);
			const cp = new T.Mesh(new T.ConeGeometry(3, 10, 6), M(0xe8d9b8));
			cp.position.set(sx, hh + 5, sz);
			goal.add(tw, cp);
		}
	} else if (route === 'hiking') {
		// стоянка у тропы: деревянный указатель и пара машин
		const wood = M(0x7a5232);
		const post = new T.Mesh(new T.BoxGeometry(0.5, 4, 0.5), wood);
		post.position.y = 2;
		const arm = new T.Mesh(new T.BoxGeometry(4, 0.7, 0.2), M(0xa8743c));
		arm.position.set(1.6, 3.4, 0);
		goal.add(post, arm);
		for (const [cx2, c2] of [[-10, 0x8a1e1e], [-16, 0xe0e0e0]] as const) {
			const pc = new T.Mesh(new T.BoxGeometry(2.1, 1.4, 4.3), M(c2));
			pc.position.set(cx2, 0.9, 8);
			goal.add(pc);
		}
	} else {
		// мостки на воду
		const plank = M(0x8a6a44);
		const deck = new T.Mesh(new T.BoxGeometry(3.2, 0.3, 26), plank);
		deck.position.set(0, 0.6, 18);
		goal.add(deck);
		for (let i = 0; i < 6; i++)
			for (const sx of [-1.4, 1.4]) {
				const pl = new T.Mesh(new T.BoxGeometry(0.3, 3, 0.3), plank);
				pl.position.set(sx, -0.6, 8 + i * 4.5);
				goal.add(pl);
			}
	}
	goal.position.set(end.x + tg0.x * 28, hf(end.x + tg0.x * 28, end.z + tg0.z * 28) - 0.3, end.z + tg0.z * 28);
	goal.rotation.y = yaw0;
	scene.add(goal);
	const marker = new T.Mesh(new T.CylinderGeometry(4, 4, 14, 16, 1, true), new T.MeshBasicMaterial({ color: 0xffd23a, transparent: true, opacity: 0.45, side: T.DoubleSide, depthWrite: false, fog: false }));
	marker.position.set(end.x, end.y + 7, end.z);
	scene.add(marker);

	/* ---------- машина: тёмная киа-хэтчбек ---------- */
	const car = new T.Group();
	const paint = new T.MeshPhongMaterial({ color: 0x1e2128, shininess: 70, specular: 0x8a92a0, flatShading: true });
	const glass = new T.MeshPhongMaterial({ color: 0x0b0f16, shininess: 120, specular: 0xbcd6ff, flatShading: true });
	const lower = new T.Mesh(new T.BoxGeometry(2.0, 0.7, 4.3), paint);
	lower.position.y = 0.75;
	const hood = new T.Mesh(new T.BoxGeometry(1.9, 0.28, 1.3), paint);
	hood.position.set(0, 1.18, 1.35);
	hood.rotation.x = 0.12;
	const cabin = new T.Mesh(new T.BoxGeometry(1.8, 0.75, 2.4), glass);
	cabin.position.set(0, 1.45, -0.35);
	const roof = new T.Mesh(new T.BoxGeometry(1.75, 0.12, 2.0), paint);
	roof.position.set(0, 1.86, -0.45);
	// «нос тигра» — узкая решётка, фары, красные фонари
	const grille = new T.Mesh(new T.BoxGeometry(0.8, 0.22, 0.06), new T.MeshBasicMaterial({ color: 0x0a0a0a }));
	grille.position.set(0, 0.95, 2.16);
	const hlM = new T.MeshBasicMaterial({ color: 0xfff6d6 });
	const tlM = new T.MeshBasicMaterial({ color: 0xd8202a });
	const hl1 = new T.Mesh(new T.BoxGeometry(0.45, 0.16, 0.06), hlM);
	hl1.position.set(0.66, 1.0, 2.16);
	const hl2 = hl1.clone();
	hl2.position.x = -0.66;
	const tl1 = new T.Mesh(new T.BoxGeometry(0.4, 0.2, 0.06), tlM);
	tl1.position.set(0.7, 1.0, -2.16);
	const tl2 = tl1.clone();
	tl2.position.x = -0.7;
	const plate = new T.Mesh(new T.BoxGeometry(0.55, 0.14, 0.05), new T.MeshBasicMaterial({ color: 0xf2f2f2 }));
	plate.position.set(0, 0.68, -2.18);
	car.add(lower, hood, cabin, roof, grille, hl1, hl2, tl1, tl2, plate);
	const wheels: { piv: T.Group; wm: T.Mesh; front: boolean }[] = [];
	for (const [wx, wz] of [[0.98, 1.35], [-0.98, 1.35], [0.98, -1.35], [-0.98, -1.35]]) {
		const piv = new T.Group();
		piv.position.set(wx, 0.42, wz);
		const wg = new T.CylinderGeometry(0.42, 0.42, 0.32, 8);
		wg.rotateZ(Math.PI / 2);
		const wm = new T.Mesh(wg, M(0x111111));
		const rim = new T.Mesh(new T.CylinderGeometry(0.24, 0.24, 0.34, 6).rotateZ(Math.PI / 2), M(0xa8adb4));
		wm.add(rim);
		piv.add(wm);
		car.add(piv);
		wheels.push({ piv, wm, front: wz > 0 });
	}
	car.rotation.order = 'YXZ';
	scene.add(car);

	/* ---------- встречные машины (город) ---------- */
	const traffic: { m: T.Mesh; t: number; v: number }[] = [];
	if (city) {
		const cols = [0xe8e2d4, 0x2f6fb0, 0xc0392b, 0xf2c14e, 0x3a3a3a, 0x7ab08a];
		for (let i = 0; i < 14; i++) {
			const m = new T.Mesh(new T.BoxGeometry(2.1, 1.5, 4.4), M(cols[i % cols.length]));
			scene.add(m);
			traffic.push({ m, t: Math.random(), v: rnd(0.012, 0.02) });
		}
	}

	/* ---------- физика ---------- */
	let idx = 6;
	let x = 0;
	let z = 0;
	let hd = 0;
	let v = 0;
	let arrived = false;
	let hudT = 0;
	let wideT = 0;
	const resetCar = () => {
		const t0 = tang[idx];
		x = pts[idx].x - t0.z * (RW * 0.45);
		z = pts[idx].z + t0.x * (RW * 0.45);
		hd = Math.atan2(t0.x, t0.z);
		v = 0;
	};
	resetCar();
	h.reset = resetCar;
	h.onKey = (c) => {
		if (c === 'KeyR') resetCar();
	};
	const fire = (name: string, detail: unknown) => el.dispatchEvent(new CustomEvent(name, { detail, bubbles: true }));
	// линия дороги для мини-карты
	fire('road:map', { pts: pts.filter((_, i) => i % 10 === 0).map((p) => [p.x, p.z]), end: [end.x, end.z] });
	cam.position.set(x - Math.sin(hd) * 10, hf(x, z) + 5, z - Math.cos(hd) * 10);

	loop(h, (dt, time) => {
		fit(cam);
		wideT += dt;
		const near = wideT > 0.5 ? ((wideT = 0), nearIdx(x, z, 0, NS, 6)) : nearIdx(x, z, Math.max(0, idx - 40), Math.min(NS, idx + 40), 2);
		idx = near.i;
		const onRoad = near.d < RW + (city ? 4 : 2);
		let thr = k.KeyW || k.ArrowUp || ctl.gas ? 1 : 0;
		const brk = k.KeyS || k.ArrowDown || ctl.brk ? 1 : 0;
		let st = (k.KeyA || k.ArrowLeft || ctl.l ? 1 : 0) - (k.KeyD || k.ArrowRight || ctl.r ? 1 : 0);
		// автопилот: рулит Алина — держит правую полосу и смотрит на точку впереди
		if (ctl.auto && !arrived) {
			const ai = Math.min(NS, idx + 14);
			const tx = pts[ai].x - tang[ai].z * (RW * 0.45);
			const tz = pts[ai].z + tang[ai].x * (RW * 0.45);
			let want = Math.atan2(tx - x, tz - z) - hd;
			want = Math.atan2(Math.sin(want), Math.cos(want));
			st = Math.max(-1, Math.min(1, want * 2.4));
			const curv = Math.abs(Math.atan2(Math.sin(Math.atan2(tang[Math.min(NS, idx + 40)].x, tang[Math.min(NS, idx + 40)].z) - hd), Math.cos(Math.atan2(tang[Math.min(NS, idx + 40)].x, tang[Math.min(NS, idx + 40)].z) - hd)));
			thr = v < (curv > 0.5 ? 14 : curv > 0.25 ? 20 : 27) ? 1 : 0;
		}
		const maxV = onRoad ? 36 : 12;
		if (thr) v += (v < maxV ? 12 : 0) * dt;
		if (v > maxV) v -= (v - maxV) * 2.2 * dt;
		if (brk) {
			if (v > 0.5) v -= 26 * dt;
			else v = Math.max(-7, v - 7 * dt);
		}
		if (ctl.auto && !thr && v > 0) v -= 6 * dt;
		v *= 1 - (onRoad ? 0.2 : 0.9) * dt;
		const fx = Math.sin(hd);
		const fz = Math.cos(hd);
		const grade = (hf(x + fx * 2, z + fz * 2) - hf(x - fx * 2, z - fz * 2)) / 4;
		v -= 9.8 * grade * dt * 0.8;
		hd += st * 1.7 * Math.min(1, Math.abs(v) / 7) * (1 - Math.min(0.55, Math.abs(v) / 75)) * (v < 0 ? -1 : 1) * dt;
		x += Math.sin(hd) * v * dt;
		z += Math.cos(hd) * v * dt;
		x = Math.max(CX - S / 2 + 20, Math.min(CX + S / 2 - 20, x));
		z = Math.max(CZ - S / 2 + 20, Math.min(CZ + S / 2 - 20, z));
		// по асфальту — высота дороги (ровно), вне — рельеф
		const y = onRoad ? Math.max(hf(x, z), pts[idx].y - 0.25) : hf(x, z);
		const rx = Math.cos(hd);
		const rz = -Math.sin(hd);
		car.position.set(x, y, z);
		car.rotation.y = hd;
		car.rotation.x = -Math.atan(grade);
		car.rotation.z = onRoad ? 0 : Math.atan((hf(x + rx * 1.1, z + rz * 1.1) - hf(x - rx * 1.1, z - rz * 1.1)) / 2.2);
		wheels.forEach((w) => {
			w.wm.rotation.x += (v * dt) / 0.42;
			if (w.front) w.piv.rotation.y = st * 0.4;
		});
		// камера: сзади-сверху, чуть отстаёт на поворотах; на скорости — шире угол
		// в портрете (телефон) камера дальше и выше — машина не закрывает дорогу
		const far = cam.aspect < 1 ? 1.7 : 1;
		const want = new T.Vector3(x - fx * 9.5 * far, y + 3.6 * far, z - fz * 9.5 * far);
		cam.position.lerp(want, 1 - Math.exp(-dt * 3.5));
		cam.position.y = Math.max(cam.position.y, hf(cam.position.x, cam.position.z) + 1.5);
		cam.fov = 58 + Math.min(14, Math.abs(v) * 0.35);
		cam.updateProjectionMatrix();
		cam.lookAt(x + fx * 6, y + 1.4, z + fz * 6);
		sky.position.copy(cam.position);
		// маркер пульсирует
		(marker.material as T.MeshBasicMaterial).opacity = 0.3 + 0.2 * Math.sin(time * 4);
		marker.rotation.y += dt;
		// встречка
		for (const c of traffic) {
			c.t -= c.v * dt * (40 / total) * 25;
			if (c.t < 0) c.t += 1;
			const i = Math.floor(c.t * NS);
			const p = sideAt(i, -RW * 0.5);
			c.m.position.set(p.x, pts[i].y + 0.75, p.z);
			c.m.rotation.y = Math.atan2(tang[i].x, tang[i].z);
		}
		r.render(scene, cam);
		const dist = Math.hypot(x - end.x, z - end.z);
		const left = Math.max(dist, ((NS - idx) / NS) * total);
		if (!arrived && dist < 18) {
			arrived = true;
			fire('road:arrived', {});
		}
		hudT += dt;
		if (hudT > 0.12) {
			hudT = 0;
			fire('road:hud', { speed: Math.round(Math.abs(v) * 3.6), left: Math.round(left), total: Math.round(total), x, z, hd, road: onRoad, arrived });
		}
	});
}
