/**
 * ПОЕЗДКИ С АЛИНОЙ (D-036, просьба автора 2026-12-09): 3D-дорога на тёмной киа.
 * Графика — по референсам автора: криминальные 3D-игры начала 2000-х (дневная дымка, гладкое «вершинное» освещение,
 * текстуры фасадов с окнами и витринами, тротуары с бордюрами, прохожие, машины в потоке, деревья купами).
 * Всё нарисовано кодом (текстуры — на canvas), без чужих моделей, логотипов и ассетов.
 * Три маршрута (canvas.dataset.route):
 *   barcelona — город: многополосная улица, кварталы домов с балконами и магазинами, маркизы, флаги, фонари, пальмы,
 *               прохожие, встречка и припаркованные машины; в конце — собор со шпилями;
 *   hiking    — внутренняя Валенсия: холмы и известняковые скалы, сосны, серпантин с отбойниками, стоянка у тропы;
 *   lake      — степь, апельсиновые рощи рядами, тростник, вода и мостки.
 * Управление: W/S или стрелки — газ/тормоз, A/D — руль, R — на дорогу; с экрана — h.ctl (кнопки и автопилот: «рулит Алина»).
 * Наружу — события на canvas: road:map (линия дороги для мини-карты), road:hud (скорость, сколько осталось, где машина), road:arrived.
 */
import * as T from 'three';
import { mergeBufferGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { type EngineHandle, disposeScene, keys, loop, r3 } from './helpers.ts';
import { audio } from '#lib/audio/audio.svelte.ts';

type Route = 'barcelona' | 'hiking' | 'lake';
interface Look {
	top: number;
	horizon: number;
	fog: number;
	sun: number;
	sunDir: [number, number, number];
	fogNear: number;
	fogFar: number;
	hemiSky: number;
	hemiGround: number;
}
// день с лёгкой дымкой, как в референсах: голубое небо, серо-голубой горизонт
const LOOKS: Record<Route, Look> = {
	barcelona: { top: 0x5fb4ee, horizon: 0xcfe0ea, fog: 0xc4d3dc, sun: 0xfff2dc, sunDir: [0.5, 0.75, -0.45], fogNear: 120, fogFar: 760, hemiSky: 0xdbe8f2, hemiGround: 0x6a6258 },
	hiking: { top: 0x4f9fe4, horizon: 0xe2e4dc, fog: 0xd6dad2, sun: 0xfff4dc, sunDir: [0.4, 0.8, -0.5], fogNear: 200, fogFar: 1300, hemiSky: 0xe6eef4, hemiGround: 0x6e5e40 },
	lake: { top: 0x5aa8e8, horizon: 0xf0e2c8, fog: 0xe6dcc6, sun: 0xffe6b8, sunDir: [0.7, 0.45, -0.8], fogNear: 200, fogFar: 1200, hemiSky: 0xf2e8d8, hemiGround: 0x6a5a3a }
};

/** Маршруты: точки дороги (x, z); высоту даёт рельеф */
const PATHS: Record<Route, [number, number][]> = {
	barcelona: [[0, 1300], [10, 1100], [-30, 900], [-10, 700], [60, 520], [80, 340], [40, 160], [40, -20], [120, -160], [140, -320], [140, -500], [60, -640], [-60, -700], [-160, -820], [-160, -980], [-150, -1150]],
	hiking: [[-900, 900], [-700, 820], [-520, 860], [-360, 760], [-240, 600], [-260, 440], [-140, 320], [20, 360], [140, 260], [100, 110], [-20, 40], [40, -80], [200, -60], [300, -170], [200, -280], [60, -300], [80, -420], [240, -440], [330, -540]],
	lake: [[-1000, 300], [-820, 240], [-640, 300], [-460, 220], [-300, 120], [-160, 160], [0, 80], [120, -40], [180, -200], [140, -360], [220, -500], [360, -560], [470, -520]]
};

type G = T.BufferGeometry;

export function run(el: HTMLCanvasElement, h: EngineHandle) {
	const route = ((el.dataset.route as Route) in PATHS ? el.dataset.route : 'barcelona') as Route;
	const L = LOOKS[route];
	const city = route === 'barcelona';
	// чёткая картинка (не пиксели): до 1.5 плотности экрана
	const { r, fit } = r3(T, el, h, Math.min(1.5, window.devicePixelRatio || 1));
	const aniso = Math.min(8, r.capabilities.getMaxAnisotropy());
	const k = keys(el, h);
	const ctl = (h.ctl ??= {});
	const scene = new T.Scene();
	h.cl.push(() => disposeScene(scene));
	scene.fog = new T.Fog(L.fog, L.fogNear, L.fogFar);
	scene.background = new T.Color(L.horizon);
	const cam = new T.PerspectiveCamera(60, 1, 0.4, 3600);
	scene.add(new T.HemisphereLight(L.hemiSky, L.hemiGround, 0.75));
	scene.add(new T.AmbientLight(0xffffff, 0.12));
	const sunL = new T.DirectionalLight(L.sun, 0.95);
	sunL.position.set(L.sunDir[0], L.sunDir[1], L.sunDir[2]).multiplyScalar(500);
	scene.add(sunL);
	const rnd = (a: number, b: number) => a + Math.random() * (b - a);
	const pick = <X>(a: X[]) => a[(Math.random() * a.length) | 0];

	/* ================= ТЕКСТУРЫ (canvas) ================= */
	const tex = (w: number, hh: number, draw: (c: CanvasRenderingContext2D) => void, rep = true) => {
		const cv = document.createElement('canvas');
		cv.width = w;
		cv.height = hh;
		draw(cv.getContext('2d')!);
		const t = new T.CanvasTexture(cv);
		if (rep) t.wrapS = t.wrapT = T.RepeatWrapping;
		t.anisotropy = aniso;
		t.encoding = T.sRGBEncoding;
		return t;
	};
	/** зерно: мелкие точки светлее/темнее */
	const grain = (c: CanvasRenderingContext2D, w: number, hh: number, n: number, a: number, s = 1) => {
		for (let i = 0; i < n; i++) {
			c.fillStyle = Math.random() < 0.5 ? `rgba(0,0,0,${a * Math.random()})` : `rgba(255,255,255,${a * 0.8 * Math.random()})`;
			c.fillRect(Math.random() * w, Math.random() * hh, s, s);
		}
	};
	/** пятна: крупные мягкие разводы (грязь, выгоревшая краска) */
	const blotch = (c: CanvasRenderingContext2D, w: number, hh: number, n: number, col: string) => {
		for (let i = 0; i < n; i++) {
			const x = Math.random() * w;
			const y = Math.random() * hh;
			const rr = rnd(w * 0.05, w * 0.25);
			const g = c.createRadialGradient(x, y, 0, x, y, rr);
			g.addColorStop(0, col);
			g.addColorStop(1, 'rgba(0,0,0,0)');
			c.fillStyle = g;
			c.fillRect(x - rr, y - rr, rr * 2, rr * 2);
		}
	};

	// асфальт: следы шин, трещины, заплатки, разметка
	const RW = city ? 9 : route === 'hiking' ? 5 : 4.8;
	const asphalt = tex(256, 512, (c) => {
		c.fillStyle = city ? '#5c5d61' : '#64625c';
		c.fillRect(0, 0, 256, 512);
		blotch(c, 256, 512, 30, 'rgba(30,30,34,0.18)');
		blotch(c, 256, 512, 16, 'rgba(160,160,160,0.10)');
		grain(c, 256, 512, 9000, 0.35);
		// колеи — темнее
		c.fillStyle = 'rgba(20,20,22,0.13)';
		for (const x of city ? [28, 80, 160, 212] : [40, 92, 150, 200]) c.fillRect(x, 0, 18, 512);
		// заплатки и трещины
		for (let i = 0; i < 4; i++) {
			c.fillStyle = `rgba(40,40,44,${rnd(0.15, 0.3)})`;
			c.fillRect(rnd(20, 200), rnd(0, 480), rnd(20, 50), rnd(20, 70));
		}
		c.strokeStyle = 'rgba(20,20,20,0.5)';
		c.lineWidth = 1;
		for (let i = 0; i < 10; i++) {
			let x = rnd(10, 246);
			let y = rnd(0, 512);
			c.beginPath();
			c.moveTo(x, y);
			for (let j = 0; j < 6; j++) c.lineTo((x += rnd(-8, 8)), (y += rnd(4, 14)));
			c.stroke();
		}
		// разметка: сплошные по краям, прерывистые полосы, двойная в центре (город)
		const paint = (x: number, y: number, w: number, hh: number) => {
			c.fillStyle = 'rgba(236,232,220,0.92)';
			c.fillRect(x, y, w, hh);
			c.fillStyle = 'rgba(0,0,0,0.12)';
			for (let i = 0; i < hh; i += 3) c.fillRect(x + Math.random() * w, y + i, 1, 1);
		};
		paint(5, 0, 4, 512);
		paint(247, 0, 4, 512);
		if (city) {
			for (const x of [62, 190]) for (let y = 0; y < 512; y += 128) paint(x, y, 4, 64);
			paint(123, 0, 3, 512);
			paint(130, 0, 3, 512);
		} else for (let y = 0; y < 512; y += 128) paint(126, y, 4, 70);
	});
	asphalt.repeat.set(1, 1);

	// тротуар: плитка, швы, пятна
	const walkTex = tex(256, 256, (c) => {
		c.fillStyle = '#aea89c';
		c.fillRect(0, 0, 256, 256);
		blotch(c, 256, 256, 14, 'rgba(70,60,50,0.12)');
		grain(c, 256, 256, 5000, 0.25);
		c.strokeStyle = 'rgba(60,56,50,0.45)';
		c.lineWidth = 2;
		for (let i = 0; i <= 256; i += 64) {
			c.beginPath();
			c.moveTo(i, 0);
			c.lineTo(i, 256);
			c.moveTo(0, i);
			c.lineTo(256, i);
			c.stroke();
		}
	});
	const curbTex = tex(64, 16, (c) => {
		c.fillStyle = '#c9c4ba';
		c.fillRect(0, 0, 64, 16);
		grain(c, 64, 16, 400, 0.3);
		c.fillStyle = 'rgba(0,0,0,0.25)';
		c.fillRect(0, 13, 64, 3);
	});
	// земля: мягкие пятна для травы/сухой земли (умножается на цвет вершин)
	const groundTex = tex(256, 256, (c) => {
		c.fillStyle = '#d8d8d8';
		c.fillRect(0, 0, 256, 256);
		blotch(c, 256, 256, 40, 'rgba(255,255,255,0.35)');
		blotch(c, 256, 256, 40, 'rgba(0,0,0,0.18)');
		grain(c, 256, 256, 14000, 0.4);
		c.strokeStyle = 'rgba(40,50,20,0.25)';
		for (let i = 0; i < 500; i++) {
			const x = Math.random() * 256;
			const y = Math.random() * 256;
			c.beginPath();
			c.moveTo(x, y);
			c.lineTo(x + rnd(-2, 2), y - rnd(2, 5));
			c.stroke();
		}
	});
	// листва и кора
	const leafTex = tex(128, 128, (c) => {
		c.fillStyle = '#7a7a7a';
		c.fillRect(0, 0, 128, 128);
		for (let i = 0; i < 900; i++) {
			const v = (Math.random() * 120 + 100) | 0;
			c.fillStyle = `rgb(${v},${v},${v})`;
			c.beginPath();
			c.ellipse(Math.random() * 128, Math.random() * 128, rnd(1.5, 4), rnd(1, 2.5), Math.random() * 3, 0, 6.3);
			c.fill();
		}
	});
	const barkTex = tex(32, 64, (c) => {
		c.fillStyle = '#8a8a8a';
		c.fillRect(0, 0, 32, 64);
		c.strokeStyle = 'rgba(0,0,0,0.35)';
		for (let i = 0; i < 14; i++) {
			c.beginPath();
			const x = Math.random() * 32;
			c.moveTo(x, 0);
			c.lineTo(x + rnd(-3, 3), 64);
			c.stroke();
		}
		grain(c, 32, 64, 300, 0.3);
	});
	const rockTex = tex(128, 128, (c) => {
		c.fillStyle = '#b0a898';
		c.fillRect(0, 0, 128, 128);
		blotch(c, 128, 128, 20, 'rgba(60,50,40,0.25)');
		blotch(c, 128, 128, 10, 'rgba(255,250,240,0.2)');
		grain(c, 128, 128, 3000, 0.4);
		c.strokeStyle = 'rgba(40,30,20,0.35)';
		for (let i = 0; i < 12; i++) {
			c.beginPath();
			c.moveTo(Math.random() * 128, Math.random() * 128);
			c.lineTo(Math.random() * 128, Math.random() * 128);
			c.stroke();
		}
	});

	/* ================= ДОРОГА ================= */
	const P = PATHS[route];
	const curve = new T.CatmullRomCurve3(P.map((p) => new T.Vector3(p[0], 0, p[1])));
	const NS = 1400;
	const pts = curve.getSpacedPoints(NS);
	const total = curve.getLength();
	const tang = pts.map((_, i) => curve.getTangentAt(i / NS));
	const end = pts[NS];
	const lakeC = route === 'lake' ? new T.Vector3(end.x + 260, 0, end.z - 120) : null;
	const base = (x: number, z: number): number => {
		if (city)
			// почти ровно: прибрежная равнина; по краям — холмы
			return 2 * Math.sin(x * 0.004 + 1) * Math.cos(z * 0.005) + (60 * Math.max(0, Math.abs(x) - 500)) / 500;
		if (route === 'hiking') {
			// складчатые холмы + гора в конце маршрута, на которую ведёт серпантин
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
	// высоты дороги: рельеф, сглаженный вдоль пути
	let ys = pts.map((p) => base(p.x, p.z));
	for (let it = 0; it < 8; it++)
		ys = ys.map((_, i) => {
			let s = 0;
			for (let j = -9; j <= 9; j++) s += ys[Math.min(NS, Math.max(0, i + j))];
			return s / 19;
		});
	const WATER = -14;
	pts.forEach((p, i) => (p.y = Math.max(ys[i], route === 'lake' ? WATER + 3 : -999) + 0.3));
	/** точка сбоку от дороги: d > 0 — справа по ходу */
	const sideAt = (i: number, d: number) => ({ x: pts[i].x - tang[i].z * d, z: pts[i].z + tang[i].x * d });
	const yawAt = (i: number) => Math.atan2(tang[i].x, tang[i].z);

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
	const N = 220;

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

	/* ================= РЕЛЬЕФ ================= */
	const WALK = city ? 5 : 0; // ширина тротуара
	const geo = new T.PlaneGeometry(S, S, N, N);
	geo.rotateX(-Math.PI / 2);
	geo.translate(CX, 0, CZ);
	const pos = geo.attributes.position as T.BufferAttribute;
	const HF = new Float32Array(pos.count);
	const col = new Float32Array(pos.count * 3);
	const C = (hex: number) => new T.Color(hex);
	const pal =
		route === 'barcelona'
			? { a: C(0x8e8a6a), b: C(0x6f7a4a), road: C(0x9a968c) }
			: route === 'hiking'
				? { a: C(0x8a8a58), b: C(0x4e6a30), road: C(0xb3a486) }
				: { a: C(0xb0a46c), b: C(0x6e8840), road: C(0xb0a07c) };
	const tmp = new T.Color();
	for (let i = 0; i < pos.count; i++) {
		const x = pos.getX(i);
		const z = pos.getZ(i);
		let y = base(x, z);
		const n = nearIdx(x, z);
		const bd = n.d;
		const flat = RW + WALK + (city ? 30 : 3);
		const kk0 = bd < flat ? 1 : bd < flat + 40 ? 1 - (bd - flat) / 40 : 0;
		const ks = kk0 * kk0 * (3 - 2 * kk0);
		y = y * (1 - ks) + (pts[n.i].y - (city ? (bd < RW + 1 ? 0.5 : 0.08) : 0.45)) * ks;
		pos.setY(i, y);
		HF[i] = y;
		const spot = Math.sin(x * 0.021) * Math.cos(z * 0.019) + 0.6 * Math.sin(x * 0.007 + z * 0.011);
		tmp.copy(pal.a).lerp(pal.b, Math.min(1, Math.max(0, spot * 0.5 + 0.5)));
		if (route === 'hiking' && y > 130) tmp.lerp(C(0xc8baa0), 0.6);
		if (lakeC && Math.hypot(x - lakeC.x, z - lakeC.z) < 330) tmp.lerp(C(0x5e7a3a), 0.5);
		if (ks > 0.7) tmp.lerp(pal.road, city ? 0.8 : 0.5);
		col[i * 3] = tmp.r;
		col[i * 3 + 1] = tmp.g;
		col[i * 3 + 2] = tmp.b;
	}
	geo.setAttribute('color', new T.BufferAttribute(col, 3));
	const uv = geo.attributes.uv as T.BufferAttribute;
	for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (S / 14), uv.getY(i) * (S / 14));
	geo.computeVertexNormals();
	// склоны — скалы
	const nor = geo.attributes.normal as T.BufferAttribute;
	const rockC = route === 'hiking' ? C(0xc4b394) : C(0xa89880);
	for (let i = 0; i < nor.count; i++) {
		const ny = nor.getY(i);
		if (ny < 0.82 && !city) {
			const q = Math.min(1, (0.82 - ny) * 3);
			col[i * 3] += (rockC.r - col[i * 3]) * q;
			col[i * 3 + 1] += (rockC.g - col[i * 3 + 1]) * q;
			col[i * 3 + 2] += (rockC.b - col[i * 3 + 2]) * q;
		}
	}
	scene.add(new T.Mesh(geo, new T.MeshLambertMaterial({ vertexColors: true, map: groundTex })));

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

	/** полоса вдоль дороги: для каждой точки — две вершины (смещение d, высота y); uLen — метров на повтор текстуры вдоль */
	const band = (a: [number, number], b: [number, number], mat: T.Material, uLen = 0, uAcross = 1) => {
		const v: number[] = [];
		const u: number[] = [];
		const idx: number[] = [];
		let n = 0;
		for (let i = 0; i <= NS; i += 2) {
			const p1 = sideAt(i, a[0]);
			const p2 = sideAt(i, b[0]);
			v.push(p1.x, pts[i].y + a[1], p1.z, p2.x, pts[i].y + b[1], p2.z);
			const vv = uLen ? ((i / NS) * total) / uLen : 0;
			u.push(0, vv, uAcross, vv);
			if (n > 0) {
				const q = (n - 1) * 2;
				idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2);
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
	const offset = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };
	band([-RW, -0.2], [RW, -0.2], new T.MeshLambertMaterial({ map: asphalt, side: T.DoubleSide, ...offset }), RW * 4);
	if (city) {
		// бордюр (вертикальная грань) и тротуар на 18 см выше проезжей части
		const curbM = new T.MeshLambertMaterial({ map: curbTex, side: T.DoubleSide });
		const walkM = new T.MeshLambertMaterial({ map: walkTex, side: T.DoubleSide, ...offset });
		for (const s of [1, -1]) {
			band([s * RW, -0.2], [s * RW, 0.0], curbM, 2);
			band([s * RW, 0.0], [s * (RW + WALK), 0.0], walkM, 4, WALK / 4);
		}
	} else {
		const dirt = new T.MeshLambertMaterial({ color: route === 'hiking' ? 0xa8946e : 0xb09c76, map: groundTex, side: T.DoubleSide, ...offset });
		band([RW, -0.22], [RW + 2.4, -0.4], dirt, 6);
		band([-RW - 2.4, -0.4], [-RW, -0.22], dirt, 6);
	}
	const roadD = (x: number, z: number) => nearIdx(x, z, 0, NS, 10).d;

	/* ================= ГЕОМЕТРИЯ-ЗАГОТОВКИ ================= */
	/** сливает геометрии с готовыми матрицами в одну (одна отрисовка на материал) */
	const mergeAdd = (list: G[], mat: T.Material) => {
		if (!list.length) return null;
		const g = mergeBufferGeometries(list, false);
		list.forEach((x) => x.dispose());
		if (!g) return null;
		const m = new T.Mesh(g, mat);
		scene.add(m);
		return m;
	};
	const placed = (g: G, x: number, y: number, z: number, yaw = 0, s = 1, sy = 1) => {
		const m = new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), yaw), new T.Vector3(s, s * sy, s));
		return g.clone().applyMatrix4(m);
	};
	const inst = (g: G, mat: T.Material, list: { x: number; z: number; y?: number; s?: number; sy?: number; r?: number; c?: number }[]) => {
		if (!list.length) return null;
		const im = new T.InstancedMesh(g, mat, list.length);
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
		return im;
	};
	const around = (n: number, minD: number, maxD: number, keep?: (x: number, z: number) => boolean) => {
		const out: { x: number; z: number; s: number }[] = [];
		let guard = 0;
		while (out.length < n && guard++ < n * 20) {
			const i = (Math.random() * NS) | 0;
			const d = rnd(minD, maxD) * (Math.random() < 0.5 ? -1 : 1);
			const p = sideAt(i, d);
			if (roadD(p.x, p.z) < Math.min(minD, RW + 6)) continue;
			if (keep && !keep(p.x, p.z)) continue;
			out.push({ ...p, s: rnd(0.75, 1.3) });
		}
		return out;
	};
	const onLand = (x: number, z: number) => !lakeC || hf(x, z) > WATER + 1.5;

	// деревья: ствол + крона из нескольких «купов» (как в референсах)
	const crownG = (spread: number, flatY: number, n: number) => {
		const parts: G[] = [];
		for (let i = 0; i < n; i++) {
			const g = new T.IcosahedronGeometry(rnd(1.8, 2.6), 1);
			g.scale(1, flatY, 1);
			g.translate(rnd(-spread, spread), rnd(-0.6, 0.8), rnd(-spread, spread));
			parts.push(g);
		}
		const m = mergeBufferGeometries(parts, false)!;
		parts.forEach((p) => p.dispose());
		return m;
	};
	const leafM = (c: number) => new T.MeshLambertMaterial({ color: c, map: leafTex });
	const barkM = new T.MeshLambertMaterial({ color: 0x8a6a4a, map: barkTex });
	const treeTrunk = new T.CylinderGeometry(0.28, 0.45, 6, 7).translate(0, 3, 0);
	const broadCrown = crownG(1.6, 0.85, 6).translate(0, 7, 0);
	const pineTrunk = new T.CylinderGeometry(0.3, 0.5, 6, 7).translate(0, 3, 0);
	const pineCrown = crownG(2.0, 0.7, 10).translate(0, 6.6, 0);
	const bushG = crownG(0.8, 0.7, 3).scale(0.6, 0.6, 0.6).translate(0, 0.9, 0);
	const rockG = new T.DodecahedronGeometry(3, 1).scale(1, 0.6, 1);
	const rp = rockG.attributes.position as T.BufferAttribute;
	for (let i = 0; i < rp.count; i++) rp.setXYZ(i, rp.getX(i) * rnd(0.85, 1.15), rp.getY(i) * rnd(0.85, 1.15), rp.getZ(i) * rnd(0.85, 1.15));
	rockG.computeVertexNormals();
	// пальма: изогнутый ствол из сегментов + перистые листья (плоскости с прозрачной текстурой)
	const frondTex = tex(
		64,
		256,
		(c) => {
			c.clearRect(0, 0, 64, 256);
			c.strokeStyle = '#ffffff';
			c.lineWidth = 3;
			c.beginPath();
			c.moveTo(32, 0);
			c.lineTo(32, 256);
			c.stroke();
			c.lineWidth = 2;
			for (let y = 8; y < 250; y += 6) {
				const w = 30 * Math.sin((y / 256) * Math.PI);
				c.beginPath();
				c.moveTo(32, y);
				c.lineTo(32 - w, y + 14);
				c.moveTo(32, y);
				c.lineTo(32 + w, y + 14);
				c.stroke();
			}
		},
		false
	);
	const palmTrunkG = (() => {
		const parts: G[] = [];
		for (let i = 0; i < 6; i++) {
			const g = new T.CylinderGeometry(0.32 - i * 0.02, 0.4 - i * 0.02, 2.1, 7);
			g.translate(i * i * 0.05, 1 + i * 2, 0);
			parts.push(g);
		}
		const m = mergeBufferGeometries(parts, false)!;
		parts.forEach((p) => p.dispose());
		return m;
	})();
	const palmFrondG = (() => {
		const parts: G[] = [];
		for (let i = 0; i < 9; i++) {
			const g = new T.PlaneGeometry(1.6, 5.5, 1, 4);
			const gp = g.attributes.position as T.BufferAttribute;
			// лист свисает дугой
			for (let j = 0; j < gp.count; j++) {
				const yy = gp.getY(j) + 2.75;
				gp.setZ(j, -0.06 * yy * yy);
				gp.setY(j, yy);
			}
			g.rotateX(-Math.PI / 2.6);
			g.rotateY((i / 9) * Math.PI * 2);
			g.translate(1.25, 12, 0);
			parts.push(g);
		}
		const m = mergeBufferGeometries(parts, false)!;
		parts.forEach((p) => p.dispose());
		m.computeVertexNormals();
		return m;
	})();
	const frondM = new T.MeshLambertMaterial({ color: 0x5b8a3a, map: frondTex, alphaTest: 0.4, transparent: false, side: T.DoubleSide });
	const palmM = new T.MeshLambertMaterial({ color: 0x9a8264, map: barkTex });

	/* ================= МАШИНА (общая модель) ================= */
	/** профиль хэтчбека сбоку (z — вдоль, y — вверх), выдавленный в ширину со скруглёнными кромками */
	const profile = new T.Shape();
	[
		[-2.12, 0.32],
		[-2.2, 0.62],
		[-2.17, 0.98],
		[-2.05, 1.06],
		[-1.72, 1.47],
		[0.2, 1.5],
		[1.02, 1.08],
		[2.0, 0.93],
		[2.2, 0.72],
		[2.16, 0.32]
	].forEach(([zz, yy], i) => (i ? profile.lineTo(zz, yy) : profile.moveTo(zz, yy)));
	const BW = 1.62;
	const bodyG = new T.ExtrudeGeometry(profile, { depth: BW, bevelEnabled: true, bevelThickness: 0.1, bevelSize: 0.07, bevelSegments: 3, curveSegments: 4 });
	bodyG.rotateY(-Math.PI / 2).translate(BW / 2, 0, 0);
	const glassShape = new T.Shape();
	[
		[-2.17, 1.03],
		[-1.8, 1.53],
		[0.24, 1.545],
		[1.13, 1.07]
	].forEach(([zz, yy], i) => (i ? glassShape.lineTo(zz, yy) : glassShape.moveTo(zz, yy)));
	const glassG = new T.ExtrudeGeometry(glassShape, { depth: BW + 0.22, bevelEnabled: false });
	glassG.rotateY(-Math.PI / 2).translate((BW + 0.22) / 2, 0, 0);
	const box = (w: number, hh: number, d: number, x: number, y: number, z: number) => new T.BoxGeometry(w, hh, d).translate(x, y, z);
	const merge = (list: G[]) => {
		const m = mergeBufferGeometries(list, false)!;
		list.forEach((p) => p.dispose());
		return m;
	};
	// стойки кузова поверх стёкол, решётка, бамперы, зеркала
	const trimG = merge([
		box(BW + 0.24, 0.42, 0.12, 0, 1.27, -0.55),
		box(BW + 0.24, 0.05, 3.9, 0, 1.07, -0.5),
		box(0.12, 0.08, 0.22, BW / 2 + 0.16, 1.12, 0.85),
		box(0.12, 0.08, 0.22, -BW / 2 - 0.16, 1.12, 0.85)
	]);
	const darkG = merge([
		box(0.9, 0.18, 0.05, 0, 0.82, 2.3), // решётка «нос тигра»
		box(BW + 0.2, 0.16, 0.1, 0, 0.42, 2.27),
		box(BW + 0.2, 0.16, 0.1, 0, 0.42, -2.27),
		box(0.2, 0.14, 0.22, BW / 2 + 0.12, 1.12, 0.85),
		box(0.2, 0.14, 0.22, -BW / 2 - 0.12, 1.12, 0.85)
	]);
	const chromeG = merge([
		new T.CylinderGeometry(0.06, 0.06, 0.25, 8).rotateX(Math.PI / 2).translate(0.45, 0.36, -2.3),
		new T.CylinderGeometry(0.06, 0.06, 0.25, 8).rotateX(Math.PI / 2).translate(-0.45, 0.36, -2.3)
	]);
	const headG = merge([box(0.44, 0.15, 0.06, 0.6, 0.86, 2.29), box(0.44, 0.15, 0.06, -0.6, 0.86, 2.29)]);
	const tailG = merge([box(0.22, 0.36, 0.06, 0.74, 0.92, -2.3), box(0.22, 0.36, 0.06, -0.74, 0.92, -2.3), box(0.6, 0.06, 0.05, 0, 1.0, -2.3)]);
	const plateG = box(0.52, 0.13, 0.03, 0, 0.62, -2.31);
	const tireG = new T.CylinderGeometry(0.34, 0.34, 0.24, 18).rotateZ(Math.PI / 2);
	const rimG = merge([new T.CylinderGeometry(0.22, 0.22, 0.25, 12).rotateZ(Math.PI / 2), ...[0, 1, 2, 3, 4].map((i) => box(0.26, 0.05, 0.36, 0, 0, 0).rotateX((i / 5) * Math.PI))]);
	const WHEELS: [number, number][] = [
		[0.86, 1.36],
		[-0.86, 1.36],
		[0.86, -1.36],
		[-0.86, -1.36]
	];
	const glassM = new T.MeshPhongMaterial({ color: 0x0e141c, specular: 0x9ab4d8, shininess: 110 });
	const darkM = new T.MeshLambertMaterial({ color: 0x0c0c0e });
	const chromeM = new T.MeshPhongMaterial({ color: 0xb8bcc4, specular: 0xffffff, shininess: 90 });
	const headM = new T.MeshBasicMaterial({ color: 0xfff6dc });
	const tailM = new T.MeshBasicMaterial({ color: 0xc81a22 });
	const plateM = new T.MeshBasicMaterial({ color: 0xeeeeee });
	const tireM = new T.MeshLambertMaterial({ color: 0x141414 });
	const rimM = new T.MeshPhongMaterial({ color: 0x9da2aa, specular: 0xffffff, shininess: 60 });
	// мягкая тень-пятно под машиной
	const shadowTex = tex(
		64,
		64,
		(c) => {
			const g = c.createRadialGradient(32, 32, 4, 32, 32, 32);
			g.addColorStop(0, 'rgba(0,0,0,0.6)');
			g.addColorStop(1, 'rgba(0,0,0,0)');
			c.fillStyle = g;
			c.fillRect(0, 0, 64, 64);
		},
		false
	);
	const shadowG = new T.PlaneGeometry(2.6, 5.2).rotateX(-Math.PI / 2).translate(0, 0.04, 0);
	const shadowM = new T.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false });
	const paintM = (c: number) => new T.MeshPhongMaterial({ color: c, specular: 0x8a8f98, shininess: 80 });
	/** собрать машину; wheels — отдельные узлы (крутятся только у своей) */
	const makeCar = (paint: T.Material) => {
		const g = new T.Group();
		g.add(new T.Mesh(bodyG, paint), new T.Mesh(trimG, paint), new T.Mesh(glassG, glassM), new T.Mesh(darkG, darkM), new T.Mesh(chromeG, chromeM));
		g.add(new T.Mesh(headG, headM), new T.Mesh(tailG, tailM), new T.Mesh(plateG, plateM), new T.Mesh(shadowG, shadowM));
		const wheels: { piv: T.Group; wm: T.Group; front: boolean }[] = [];
		for (const [wx, wz] of WHEELS) {
			const piv = new T.Group();
			piv.position.set(wx, 0.34, wz);
			const wm = new T.Group();
			wm.add(new T.Mesh(tireG, tireM), new T.Mesh(rimG, rimM));
			piv.add(wm);
			g.add(piv);
			wheels.push({ piv, wm, front: wz > 0 });
		}
		return { g, wheels };
	};

	/* ================= ГОРОД ================= */
	// hit — сколько секунд машина ещё «в аварии» (стоит, крутится, отлетает на kx/kz); ox/oz — сдвиг от полосы
	const traffic: { g: T.Group; t: number; v: number; lane: number; dir: number; hit: number; kx: number; kz: number; ox: number; oz: number; spin: number }[] = [];
	// прохожий: x/z — где он сейчас (для столкновений); fly — его сбили: летит, падает, лежит, потом встаёт где-то ещё
	const peds: { t: number; side: number; off: number; v: number; ph: number; x: number; z: number; fly: null | { x: number; y: number; z: number; vx: number; vy: number; vz: number; ry: number; r: number; t: number; down: boolean } }[] = [];
	// припаркованные машины — в них тоже можно врезаться
	const parked: { x: number; z: number }[] = [];
	let pedBody: T.InstancedMesh | null = null;
	let pedRest: T.InstancedMesh | null = null;
	if (city) {
		// фасады: 12 м в ширину × 13 м (4 этажа) — окна с рамами, балконы, подтёки; повторяются по размеру дома
		const facade = (wall: string, glassTone: string, balcony: boolean) =>
			tex(256, 512, (c) => {
				c.fillStyle = wall;
				c.fillRect(0, 0, 256, 512);
				blotch(c, 256, 512, 18, 'rgba(0,0,0,0.10)');
				blotch(c, 256, 512, 10, 'rgba(255,255,255,0.08)');
				grain(c, 256, 512, 6000, 0.22);
				for (let f = 0; f < 4; f++) {
					const y0 = f * 128;
					// карниз этажа
					c.fillStyle = 'rgba(0,0,0,0.18)';
					c.fillRect(0, y0 + 124, 256, 4);
					c.fillStyle = 'rgba(255,255,255,0.15)';
					c.fillRect(0, y0 + 120, 256, 3);
					for (let wdx = 0; wdx < 3; wdx++) {
						const x0 = 20 + wdx * 82;
						// рама, стекло с отражением неба, иногда открытые ставни
						c.fillStyle = 'rgba(40,34,30,0.9)';
						c.fillRect(x0 - 3, y0 + 22, 50, 80);
						const g = c.createLinearGradient(x0, y0 + 25, x0 + 44, y0 + 99);
						g.addColorStop(0, glassTone);
						g.addColorStop(0.5, '#2a3442');
						g.addColorStop(1, '#6c7c90');
						c.fillStyle = g;
						c.fillRect(x0, y0 + 25, 44, 74);
						if (Math.random() < 0.35) {
							c.fillStyle = Math.random() < 0.5 ? '#3f6a4a' : '#7a5a3a';
							c.fillRect(x0 - 12, y0 + 22, 10, 80);
							c.fillRect(x0 + 46, y0 + 22, 10, 80);
						}
						c.fillStyle = 'rgba(230,230,230,0.6)';
						c.fillRect(x0 + 21, y0 + 25, 2, 74);
						// подоконник и подтёк
						c.fillStyle = 'rgba(255,255,255,0.35)';
						c.fillRect(x0 - 6, y0 + 102, 56, 4);
						c.fillStyle = 'rgba(0,0,0,0.12)';
						c.fillRect(x0 + rnd(4, 40), y0 + 106, 3, rnd(8, 20));
						// балкон с решёткой
						if (balcony) {
							c.fillStyle = 'rgba(0,0,0,0.3)';
							c.fillRect(x0 - 8, y0 + 100, 60, 6);
							c.strokeStyle = 'rgba(20,20,20,0.85)';
							c.lineWidth = 1.5;
							c.strokeRect(x0 - 8, y0 + 78, 60, 24);
							for (let b = x0 - 8; b < x0 + 52; b += 5) {
								c.beginPath();
								c.moveTo(b, y0 + 78);
								c.lineTo(b, y0 + 102);
								c.stroke();
							}
						}
					}
				}
			});
		const shopWords = ['FARMACIA', 'BAR', 'PANADERÍA', 'TABACOS', 'CAFÉ', 'HORCHATERÍA', 'FRUTERÍA', 'PELUQUERÍA', 'ESTANCO', 'LOTERÍA'];
		const shopTex = () =>
			tex(512, 192, (c) => {
				c.fillStyle = '#4a4640';
				c.fillRect(0, 0, 512, 192);
				grain(c, 512, 192, 3000, 0.2);
				for (let s = 0; s < 2; s++) {
					const x0 = s * 256;
					const sign = pick(['#1f5a3a', '#7a1f22', '#1f3a6a', '#c8a030', '#2a2a2a']);
					c.fillStyle = sign;
					c.fillRect(x0 + 8, 8, 240, 36);
					c.fillStyle = '#f4efe0';
					c.font = 'bold 22px Arial';
					c.textAlign = 'center';
					c.textBaseline = 'middle';
					c.fillText(pick(shopWords), x0 + 128, 27);
					// витрина и дверь
					const g = c.createLinearGradient(0, 56, 0, 190);
					g.addColorStop(0, '#8aa0b4');
					g.addColorStop(0.4, '#1e2630');
					g.addColorStop(1, '#3a4450');
					c.fillStyle = g;
					c.fillRect(x0 + 14, 56, 150, 128);
					c.fillStyle = '#1a1612';
					c.fillRect(x0 + 180, 60, 60, 132);
					c.fillStyle = 'rgba(255,230,160,0.35)';
					c.fillRect(x0 + 186, 66, 48, 70);
					c.strokeStyle = '#2a2622';
					c.lineWidth = 4;
					c.strokeRect(x0 + 14, 56, 150, 128);
				}
			});
		const walls = ['#d9c7a4', '#c98f70', '#e6dcc4', '#a9a49a', '#d7b2a6', '#c7b48a', '#e0cfa8', '#b8a08a'];
		const facM = walls.map((w, i) => new T.MeshLambertMaterial({ map: facade(w, pick(['#9fb6cc', '#b4c4d0', '#8ea4b8']), i % 2 === 0) }));
		const shopM = [shopTex(), shopTex(), shopTex()].map((t) => new T.MeshLambertMaterial({ map: t }));
		const corniceM = new T.MeshLambertMaterial({ color: 0xd8d0c0 });
		const roofM = new T.MeshLambertMaterial({ color: 0x8a7a6a });
		/** коробка с UV по размеру: текстура tw×th метров повторяется, крыша — однотонная (в слияние отдельно) */
		const sizedBox = (w: number, hh: number, d: number, tw: number, th: number) => {
			const g = new T.BoxGeometry(w, hh, d);
			const u = g.attributes.uv as T.BufferAttribute;
			for (let f = 0; f < 6; f++) {
				const fw = f < 2 ? d : w;
				for (let j = 0; j < 4; j++) {
					const q = f * 4 + j;
					if (f === 2 || f === 3) u.setXY(q, 0.01, 0.01);
					else u.setXY(q, u.getX(q) * (fw / tw), u.getY(q) * (hh / th));
				}
			}
			return g;
		};
		const facLists: G[][] = facM.map(() => []);
		const shopLists: G[][] = shopM.map(() => []);
		const corn: G[] = [];
		const roofs: G[] = [];
		const awnings: G[] = [];
		const flags: { x: number; y: number; z: number; yaw: number; kind: number }[] = [];
		// кварталы вдоль улицы: дома стык в стык, перекрёстки — разрывы
		for (const side of [1, -1]) {
			let i = 30;
			while (i < NS - 40) {
				if (Math.random() < 0.08) {
					i += 22; // перекрёсток / просвет
					continue;
				}
				const w = rnd(14, 24);
				const step = Math.max(6, Math.round((w / total) * NS));
				const mid = Math.min(NS, i + (step >> 1));
				const d = rnd(14, 22);
				const back = RW + WALK + 0.5 + d / 2;
				const p = sideAt(mid, side * back);
				const yaw = yawAt(mid);
				const urban = 0.4 + 0.6 * (mid / NS);
				const floors = Math.round(rnd(2, 4) + urban * rnd(1, 6));
				const y0 = pts[mid].y - 0.3;
				const hh = floors * 3.25;
				const k2 = (Math.random() * facM.length) | 0;
				const sh = (Math.random() * shopM.length) | 0;
				const ground = sizedBox(d, 4.6, w, 12, 4.6);
				shopLists[sh].push(placed(ground, p.x, y0 + 2.3, p.z, yaw));
				ground.dispose();
				const up = sizedBox(d, hh, w, 12, 13);
				facLists[k2].push(placed(up, p.x, y0 + 4.6 + hh / 2, p.z, yaw));
				up.dispose();
				// карниз и плоская крыша с парапетом
				const cb = new T.BoxGeometry(d + 0.8, 0.6, w + 0.8);
				corn.push(placed(cb, p.x, y0 + 4.6 + hh + 0.3, p.z, yaw));
				cb.dispose();
				const cb2 = new T.BoxGeometry(d + 0.4, 0.35, w + 0.4);
				corn.push(placed(cb2, p.x, y0 + 4.7, p.z, yaw));
				cb2.dispose();
				const rf = new T.BoxGeometry(d * 0.4, 2.2, w * 0.35);
				roofs.push(placed(rf, p.x + rnd(-2, 2), y0 + 4.6 + hh + 1.4, p.z + rnd(-2, 2), yaw));
				rf.dispose();
				// маркиза над магазином: со стороны улицы
				if (Math.random() < 0.6) {
					const aw = new T.BoxGeometry(1.8, 0.12, w * 0.7).rotateZ(side * 0.35);
					const ap = sideAt(mid, side * (RW + WALK + 0.5 - 0.9));
					awnings.push(placed(aw, ap.x, y0 + 3.9, ap.z, yaw));
					aw.dispose();
				}
				if (Math.random() < 0.12) {
					const fp = sideAt(mid, side * (RW + WALK + 0.2));
					flags.push({ x: fp.x, y: y0 + 4.6 + Math.min(hh, 9) * 0.8, z: fp.z, yaw, kind: Math.random() < 0.5 ? 0 : 1 });
				}
				i += step;
			}
		}
		facLists.forEach((l, j) => mergeAdd(l, facM[j]));
		shopLists.forEach((l, j) => mergeAdd(l, shopM[j]));
		mergeAdd(corn, corniceM);
		mergeAdd(roofs, roofM);
		mergeAdd(awnings, new T.MeshLambertMaterial({ color: 0x2f6a4a, side: T.DoubleSide }));
		// флаги на кронштейнах: валенсийский (жёлто-красные полосы с синей каймой) и испанский
		const flagTex = [
			tex(
				96,
				64,
				(c) => {
					for (let s = 0; s < 9; s++) {
						c.fillStyle = s % 2 ? '#c8102e' : '#f6c800';
						c.fillRect(0, (s * 64) / 9, 96, 64 / 9 + 1);
					}
					c.fillStyle = '#1f4aa0';
					c.fillRect(0, 0, 18, 64);
				},
				false
			),
			tex(
				96,
				64,
				(c) => {
					c.fillStyle = '#c8102e';
					c.fillRect(0, 0, 96, 64);
					c.fillStyle = '#f6c800';
					c.fillRect(0, 16, 96, 32);
				},
				false
			)
		];
		const flagMs = flagTex.map((t) => new T.MeshLambertMaterial({ map: t, side: T.DoubleSide }));
		const poleG = new T.CylinderGeometry(0.05, 0.05, 3.2, 6).rotateZ(Math.PI / 2.6);
		const poleM = new T.MeshLambertMaterial({ color: 0xdddddd });
		for (const f of flags) {
			const g = new T.Group();
			const pole = new T.Mesh(poleG, poleM);
			pole.position.set(0, 0.6, 0);
			const fl = new T.Mesh(new T.PlaneGeometry(1.6, 1.07, 4, 1), flagMs[f.kind]);
			fl.position.set(0, 0.6, 0);
			fl.rotation.y = Math.PI / 2;
			g.add(pole, fl);
			g.position.set(f.x, f.y, f.z);
			g.rotation.y = f.yaw;
			scene.add(g);
		}
		// фонари (столб + консоль + плафон), пальмы и деревья вдоль тротуара
		const lampG = merge([
			new T.CylinderGeometry(0.09, 0.14, 8, 8).translate(0, 4, 0),
			new T.CylinderGeometry(0.05, 0.05, 2.2, 6).rotateZ(Math.PI / 2).translate(-1.1, 7.9, 0),
			new T.CylinderGeometry(0.18, 0.32, 0.35, 8).translate(-2.1, 7.8, 0)
		]);
		const lamps: { x: number; z: number; r: number; y: number }[] = [];
		const palms: { x: number; z: number; s: number; y: number; r: number }[] = [];
		const trees: { x: number; z: number; s: number; y: number }[] = [];
		for (let i = 6; i < NS; i += 9)
			for (const side of [1, -1]) {
				const p = sideAt(i, side * (RW + 0.8));
				const y = pts[i].y;
				if ((i / 9) % 3 === 0) lamps.push({ ...p, y, r: yawAt(i) + (side > 0 ? -Math.PI / 2 : Math.PI / 2) });
				else if ((i / 9) % 3 === 1) {
					const q = sideAt(i, side * (RW + 2.2));
					if (i / NS > 0.35) palms.push({ ...q, y, s: rnd(0.85, 1.1), r: Math.random() * 6 });
					else trees.push({ ...q, y, s: rnd(0.7, 0.95) });
				}
			}
		inst(lampG, new T.MeshLambertMaterial({ color: 0x3a3e44 }), lamps);
		inst(palmTrunkG, palmM, palms);
		inst(palmFrondG, frondM, palms);
		inst(treeTrunk, barkM, trees);
		inst(broadCrown, leafM(0x4e7a3a), trees);
		// пригород в начале: кусты и деревья на пустырях
		const subTrees = around(140, 40, 200);
		inst(treeTrunk, barkM, subTrees);
		inst(broadCrown, leafM(0x557a3c), subTrees);
		inst(rockG, new T.MeshLambertMaterial({ color: 0x9a907e, map: rockTex }), around(40, 300, 700));

		// прохожие: тело (цвет одежды) + ноги/голова (общий цвет), идут по тротуарам
		const bodyPartG = merge([box(0.5, 0.62, 0.3, 0, 1.25, 0), box(0.14, 0.58, 0.16, 0.33, 1.22, 0), box(0.14, 0.58, 0.16, -0.33, 1.22, 0)]);
		const restG = merge([box(0.2, 0.9, 0.22, 0.13, 0.48, 0), box(0.2, 0.9, 0.22, -0.13, 0.48, 0), new T.SphereGeometry(0.15, 10, 8).translate(0, 1.73, 0)]);
		// у ног — тёмные брюки, у головы — кожа: цвет вершин
		const rc = new Float32Array((restG.attributes.position as T.BufferAttribute).count * 3);
		for (let i = 0; i < rc.length / 3; i++) {
			const yy = (restG.attributes.position as T.BufferAttribute).getY(i);
			const c2 = yy > 1.5 ? C(0xd8a888) : C(0x2a2c34);
			rc[i * 3] = c2.r;
			rc[i * 3 + 1] = c2.g;
			rc[i * 3 + 2] = c2.b;
		}
		restG.setAttribute('color', new T.BufferAttribute(rc, 3));
		const PN = 70;
		pedBody = new T.InstancedMesh(bodyPartG, new T.MeshLambertMaterial({ color: 0xffffff }), PN);
		pedRest = new T.InstancedMesh(restG, new T.MeshLambertMaterial({ vertexColors: true }), PN);
		const shirts = [0xe8e4da, 0x2f4a6a, 0x7a2a2a, 0x3a5a3a, 0xc8a050, 0x1c1c1c, 0x8a8ab0, 0xd87a5a];
		for (let i = 0; i < PN; i++) {
			peds.push({ t: Math.random(), side: Math.random() < 0.5 ? 1 : -1, off: rnd(1.2, WALK - 0.8), v: rnd(1, 1.6) * (Math.random() < 0.5 ? 1 : -1), ph: Math.random() * 6, x: 0, z: 0, fly: null });
			pedBody.setColorAt(i, new T.Color(pick(shirts)));
		}
		scene.add(pedBody, pedRest);

		// встречка и попутные машины + припаркованные у тротуара
		const carCols = [0xe8e2d4, 0x2f5f9a, 0x9a1f1f, 0xd8b84a, 0x3a3a3a, 0x6a8a7a, 0xb8b8bc, 0x5a3a2a];
		for (let i = 0; i < 18; i++) {
			const { g } = makeCar(paintM(pick(carCols)));
			scene.add(g);
			const dir = i % 2 ? 1 : -1;
			traffic.push({ g, t: Math.random(), v: rnd(9, 15), lane: dir > 0 ? rnd(2.2, 6.5) : -rnd(2.2, 6.5), dir, hit: 0, kx: 0, kz: 0, ox: 0, oz: 0, spin: 0 });
		}
		for (let i = 0; i < 26; i++) {
			const { g } = makeCar(paintM(pick(carCols)));
			const j = 20 + ((Math.random() * (NS - 60)) | 0);
			const side = Math.random() < 0.5 ? 1 : -1;
			const p = sideAt(j, side * (RW - 1.3));
			g.position.set(p.x, pts[j].y - 0.2, p.z);
			g.rotation.y = yawAt(j) + (side > 0 ? 0 : Math.PI);
			scene.add(g);
			parked.push({ x: p.x, z: p.z });
		}
	} else {
		/* ================= ЗА ГОРОДОМ ================= */
		const hiking = route === 'hiking';
		const trees = around(hiking ? 1100 : 380, 10, 300, onLand);
		inst(pineTrunk, barkM, trees);
		inst(pineCrown, leafM(hiking ? 0x35522a : 0x4a6a34), trees);
		inst(bushG, leafM(0x5e6c34), around(hiking ? 1300 : 800, 6, 240, onLand));
		inst(rockG, new T.MeshLambertMaterial({ color: 0xc0b298, map: rockTex }), around(hiking ? 260 : 80, 12, 380, onLand));
		// отбойник (стальная лента) и столбики
		const posts: { x: number; z: number; y: number; r: number }[] = [];
		for (let i = 0; i < NS; i += hiking ? 4 : 10)
			for (const side of [1, -1]) {
				const p = sideAt(i, side * (RW + 0.7));
				posts.push({ ...p, y: pts[i].y - 0.25, r: yawAt(i) });
			}
		inst(box(0.14, 1, 0.14, 0, 0.5, 0), new T.MeshLambertMaterial({ color: hiking ? 0x9aa0a6 : 0xf0f0f0 }), posts);
		if (hiking) {
			const railTex = tex(16, 32, (c) => {
				const g = c.createLinearGradient(0, 0, 0, 32);
				g.addColorStop(0, '#d8dce0');
				g.addColorStop(0.5, '#8a9096');
				g.addColorStop(1, '#c4c8cc');
				c.fillStyle = g;
				c.fillRect(0, 0, 16, 32);
			});
			const railM = new T.MeshPhongMaterial({ map: railTex, specular: 0x888888, shininess: 40, side: T.DoubleSide });
			for (const side of [1, -1]) band([side * (RW + 0.62), 0.5], [side * (RW + 0.62), 0.85], railM, 4);
		}
		if (route === 'lake') {
			// апельсиновые рощи рядами
			const grove: { x: number; z: number; s: number; r: number }[] = [];
			for (let i = 60; i < NS * 0.5; i += 90)
				for (const side of [-1, 1])
					for (let a = 0; a < 7; a++)
						for (let b = 0; b < 4; b++) {
							const p = sideAt(i + a * 5, side * (RW + 14 + b * 8));
							if (roadD(p.x, p.z) < RW + 8) continue;
							grove.push({ ...p, s: rnd(0.85, 1), r: Math.random() * 6 });
						}
			const orangeCrown = crownG(0.9, 0.9, 4).translate(0, 2.6, 0);
			inst(new T.CylinderGeometry(0.15, 0.22, 1.6, 6).translate(0, 0.8, 0), barkM, grove);
			inst(orangeCrown, leafM(0x2f5a2a), grove);
			const dots = merge(
				Array.from({ length: 14 }, () => {
					const a = Math.random() * 6.28;
					const e = rnd(-0.5, 0.9);
					return new T.SphereGeometry(0.16, 6, 4).translate(Math.cos(a) * 2.1 * Math.cos(e), 2.6 + Math.sin(e) * 1.6, Math.sin(a) * 2.1 * Math.cos(e));
				})
			);
			inst(dots, new T.MeshLambertMaterial({ color: 0xff8a1e }), grove);
			if (lakeC) {
				const water = new T.Mesh(new T.CircleGeometry(520, 64), new T.MeshPhongMaterial({ color: 0x3f7f9c, specular: 0xffffff, shininess: 90, transparent: true, opacity: 0.92 }));
				water.rotation.x = -Math.PI / 2;
				water.position.set(lakeC.x, WATER, lakeC.z);
				scene.add(water);
				const reeds: { x: number; z: number; s: number; sy: number }[] = [];
				for (let i = 0; i < 1400; i++) {
					const a = Math.random() * 6.28;
					const rr = rnd(140, 360);
					const x = lakeC.x + Math.cos(a) * rr;
					const z = lakeC.z + Math.sin(a) * rr;
					const y = hf(x, z);
					if (y < WATER - 1 || y > WATER + 4) continue;
					reeds.push({ x, z, s: rnd(0.8, 1.3), sy: rnd(1, 1.8) });
				}
				inst(merge([0, 1, 2].map((j) => new T.ConeGeometry(0.12, 3, 4).translate(j * 0.3 - 0.3, 1.5, (j % 2) * 0.2))), new T.MeshLambertMaterial({ color: 0x8c9a4a }), reeds);
			}
		}
		// редкие встречные машины
		for (let i = 0; i < 5; i++) {
			const { g } = makeCar(paintM(pick([0xe8e2d4, 0x9a1f1f, 0x2f5f9a, 0xb8b8bc])));
			scene.add(g);
			traffic.push({ g, t: Math.random(), v: rnd(14, 20), lane: -RW * 0.5, dir: -1, hit: 0, kx: 0, kz: 0, ox: 0, oz: 0, spin: 0 });
		}
	}

	// дальние горы по кругу (силуэты в дымке)
	const ring: { x: number; z: number; s: number; sy: number; y: number; r: number }[] = [];
	for (let i = 0; i < 44; i++) {
		const a = (i / 44) * Math.PI * 2;
		const rr = S * 0.55 + rnd(0, 200);
		ring.push({ x: CX + Math.cos(a) * rr, z: CZ + Math.sin(a) * rr, s: rnd(220, 380), sy: rnd(0.22, 0.45), y: -20, r: Math.random() * 6 });
	}
	inst(new T.IcosahedronGeometry(1, 1).scale(1, 1, 1).translate(0, 0.3, 0), new T.MeshLambertMaterial({ color: 0x8f98a4 }), ring);

	/* ================= УКАЗАТЕЛИ ================= */
	const SIGNS: Record<Route, string[]> = {
		barcelona: ['BARCELONA 340', 'TARRAGONA', 'BARCELONA 12', 'CENTRE CIUTAT'],
		hiking: ['PELIGRO CURVAS', 'SENDERO 4 km', 'PARQUE NATURAL', 'MIRADOR'],
		lake: ['ALBUFERA', 'EMBALSE 6 km', 'NARANJOS', 'LAGO →']
	};
	SIGNS[route].forEach((txt, n) => {
		const i = Math.floor(((n + 1) / (SIGNS[route].length + 1)) * NS);
		const warn = route === 'hiking' && n === 0;
		const t = tex(
			256,
			96,
			(c) => {
				c.fillStyle = warn ? '#e8c020' : city ? '#1f4a8a' : '#1f6b3a';
				c.fillRect(0, 0, 256, 96);
				c.strokeStyle = '#ffffff';
				c.lineWidth = 4;
				c.strokeRect(6, 6, 244, 84);
				c.fillStyle = warn ? '#111111' : '#ffffff';
				c.font = 'bold 30px Arial';
				c.textAlign = 'center';
				c.textBaseline = 'middle';
				c.fillText(txt, 128, 50);
			},
			false
		);
		const g = new T.Group();
		const board = new T.Mesh(new T.PlaneGeometry(8, 3), new T.MeshBasicMaterial({ map: t, side: T.DoubleSide }));
		board.position.y = 6;
		const pole = new T.Mesh(new T.CylinderGeometry(0.12, 0.12, 6, 8), new T.MeshLambertMaterial({ color: 0x7a7e84 }));
		pole.position.y = 3;
		g.add(board, pole);
		const p = sideAt(i, RW + WALK + 2.5);
		g.position.set(p.x, hf(p.x, p.z), p.z);
		g.rotation.y = yawAt(i) + Math.PI;
		scene.add(g);
	});

	/* ================= НЕБО ================= */
	const skyG = new T.SphereGeometry(3000, 32, 16);
	const skyP = skyG.attributes.position as T.BufferAttribute;
	const sc = new Float32Array(skyP.count * 3);
	const topC = C(L.top);
	const horC = C(L.horizon);
	for (let i = 0; i < skyP.count; i++) {
		const q = Math.min(1, Math.max(0, (skyP.getY(i) / 3000) * 2.4));
		tmp.copy(horC).lerp(topC, Math.pow(q, 0.7));
		sc[i * 3] = tmp.r;
		sc[i * 3 + 1] = tmp.g;
		sc[i * 3 + 2] = tmp.b;
	}
	skyG.setAttribute('color', new T.BufferAttribute(sc, 3));
	const sky = new T.Mesh(skyG, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide, fog: false, depthWrite: false }));
	scene.add(sky);
	// облака: мягкие спрайты высоко над землёй
	const cloudTex = tex(
		128,
		64,
		(c) => {
			for (let i = 0; i < 14; i++) {
				const x = rnd(24, 104);
				const y = rnd(24, 44);
				const rr = rnd(12, 24);
				const g = c.createRadialGradient(x, y, 0, x, y, rr);
				g.addColorStop(0, 'rgba(255,255,255,0.8)');
				g.addColorStop(1, 'rgba(255,255,255,0)');
				c.fillStyle = g;
				c.fillRect(0, 0, 128, 64);
			}
		},
		false
	);
	const clouds = new T.Group();
	for (let i = 0; i < 26; i++) {
		const sp = new T.Sprite(new T.SpriteMaterial({ map: cloudTex, fog: false, depthWrite: false, opacity: rnd(0.5, 0.85) }));
		const a = Math.random() * 6.28;
		const rr = rnd(500, 1800);
		sp.position.set(Math.cos(a) * rr, rnd(260, 520), Math.sin(a) * rr);
		sp.scale.set(rnd(260, 520), rnd(90, 160), 1);
		clouds.add(sp);
	}
	scene.add(clouds);
	const sunM = new T.Mesh(new T.CircleGeometry(90, 24), new T.MeshBasicMaterial({ color: 0xfffbe8, fog: false }));
	const sd = new T.Vector3(...L.sunDir).normalize();
	sunM.position.copy(sd.clone().multiplyScalar(2800));
	sunM.lookAt(0, 0, 0);
	scene.add(sunM);

	/* ================= ЦЕЛЬ ================= */
	const goal = new T.Group();
	const tg0 = tang[NS];
	const stone = new T.MeshLambertMaterial({ color: 0xd8c3a0, map: rockTex });
	if (city) {
		// «собор со шпилями» — свой низкополигональный рисунок
		const nave = new T.Mesh(new T.BoxGeometry(30, 22, 40), stone);
		nave.position.y = 11;
		goal.add(nave);
		for (const [sx, sz, hh] of [
			[-11, 16, 70],
			[-4, 16, 80],
			[4, 16, 80],
			[11, 16, 70],
			[0, -6, 110]
		]) {
			const tw = new T.Mesh(new T.CylinderGeometry(2.4, 3.6, hh, 10), stone);
			tw.position.set(sx, hh / 2, sz);
			const cp = new T.Mesh(new T.ConeGeometry(3, 12, 10), new T.MeshLambertMaterial({ color: 0xe8d9b8 }));
			cp.position.set(sx, hh + 6, sz);
			goal.add(tw, cp);
		}
	} else if (route === 'hiking') {
		const wood = new T.MeshLambertMaterial({ color: 0x7a5232, map: barkTex });
		const post = new T.Mesh(new T.BoxGeometry(0.5, 4, 0.5), wood);
		post.position.y = 2;
		const arm = new T.Mesh(new T.BoxGeometry(4, 0.7, 0.2), wood);
		arm.position.set(1.6, 3.4, 0);
		goal.add(post, arm);
		for (const [cx2, c2] of [
			[-10, 0x8a1e1e],
			[-16, 0xe0e0e0]
		] as const) {
			const { g } = makeCar(paintM(c2));
			g.position.set(cx2, 0, 8);
			goal.add(g);
		}
	} else {
		const plank = new T.MeshLambertMaterial({ color: 0x8a6a44, map: barkTex });
		const deck = new T.Mesh(new T.BoxGeometry(3.2, 0.3, 26), plank);
		deck.position.set(0, 0.6, 18);
		goal.add(deck);
		for (let i = 0; i < 6; i++)
			for (const sx of [-1.4, 1.4]) {
				const pl = new T.Mesh(new T.CylinderGeometry(0.15, 0.15, 3, 6), plank);
				pl.position.set(sx, -0.6, 8 + i * 4.5);
				goal.add(pl);
			}
	}
	goal.position.set(end.x + tg0.x * 28, hf(end.x + tg0.x * 28, end.z + tg0.z * 28) - 0.3, end.z + tg0.z * 28);
	goal.rotation.y = Math.atan2(tg0.x, tg0.z);
	scene.add(goal);
	// маркер цели: жёлтый светящийся столб
	const marker = new T.Mesh(new T.CylinderGeometry(3.5, 3.5, 16, 24, 1, true), new T.MeshBasicMaterial({ color: 0xffd23a, transparent: true, opacity: 0.45, side: T.DoubleSide, depthWrite: false, fog: false }));
	marker.position.set(end.x, end.y + 8, end.z);
	scene.add(marker);

	/* ================= СВОЯ МАШИНА: тёмная киа ================= */
	const mine = makeCar(paintM(0x15181e));
	const car = mine.g;
	const wheels = mine.wheels;
	car.rotation.order = 'YXZ';
	scene.add(car);

	/* ================= ФИЗИКА ================= */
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
		const lane = city ? RW * 0.62 : RW * 0.45;
		x = pts[idx].x - t0.z * lane;
		z = pts[idx].z + t0.x * lane;
		hd = Math.atan2(t0.x, t0.z);
		v = 0;
	};
	resetCar();
	h.reset = resetCar;
	h.onKey = (c) => {
		if (c === 'KeyR') resetCar();
	};
	const fire = (name: string, detail: unknown) => el.dispatchEvent(new CustomEvent(name, { detail, bubbles: true }));
	fire('road:map', { pts: pts.filter((_, i) => i % 10 === 0).map((p) => [p.x, p.z]), end: [end.x, end.z] });
	cam.position.set(x - Math.sin(hd) * 10, hf(x, z) + 5, z - Math.cos(hd) * 10);
	const o3 = new T.Object3D();
	const want = new T.Vector3();
	// аварии (просьба автора 2026-12-11: «как в GTA»): тряска камеры, звук, событие для интерфейса (надпись, реплика Алины)
	let shake = 0;
	let bumpT = 0;
	const crash = (kind: 'car' | 'ped', speed: number) => {
		if (bumpT > 0 && kind === 'car') return;
		bumpT = 0.6;
		shake = Math.min(1.2, 0.3 + speed / 30);
		void audio.sfx(kind === 'car' ? 'crash' : 'deny');
		fire('road:hit', { kind });
	};

	loop(h, (dt, time) => {
		fit(cam);
		wideT += dt;
		const near = wideT > 0.5 ? ((wideT = 0), nearIdx(x, z, 0, NS, 6)) : nearIdx(x, z, Math.max(0, idx - 40), Math.min(NS, idx + 40), 2);
		idx = near.i;
		const onRoad = near.d < RW + (city ? WALK : 2);
		let thr = k.KeyW || k.ArrowUp || ctl.gas ? 1 : 0;
		const brk = k.KeyS || k.ArrowDown || ctl.brk ? 1 : 0;
		let st = (k.KeyA || k.ArrowLeft || ctl.l ? 1 : 0) - (k.KeyD || k.ArrowRight || ctl.r ? 1 : 0);
		// автопилот: рулит Алина — держит правую полосу и смотрит на точку впереди
		if (ctl.auto && !arrived) {
			const ai = Math.min(NS, idx + 14);
			const lane = city ? RW * 0.62 : RW * 0.45;
			const tx = pts[ai].x - tang[ai].z * lane;
			const tz = pts[ai].z + tang[ai].x * lane;
			let a = Math.atan2(tx - x, tz - z) - hd;
			a = Math.atan2(Math.sin(a), Math.cos(a));
			st = Math.max(-1, Math.min(1, a * 2.4));
			const far = tang[Math.min(NS, idx + 40)];
			const cv = Math.abs(Math.atan2(Math.sin(Math.atan2(far.x, far.z) - hd), Math.cos(Math.atan2(far.x, far.z) - hd)));
			thr = v < (cv > 0.5 ? 14 : cv > 0.25 ? 20 : 27) ? 1 : 0;
			// у точки назначения Алина сбрасывает скорость заранее
			const toEnd = Math.hypot(x - end.x, z - end.z);
			if (toEnd < 80) thr = v < Math.max(3, toEnd * 0.3) ? 1 : 0;
		}
		// приехали — машина сама тормозит и стоит на месте (просьба автора 2026-12-10), газ больше не работает
		if (arrived) {
			thr = 0;
			st = 0;
			v = v > 0 ? Math.max(0, v - 18 * dt) : Math.min(0, v + 18 * dt);
		}
		const maxV = onRoad ? 36 : 12;
		if (thr) v += (v < maxV ? 12 : 0) * dt;
		if (v > maxV) v -= (v - maxV) * 2.2 * dt;
		if (brk && !arrived) {
			if (v > 0.5) v -= 26 * dt;
			else v = Math.max(-7, v - 7 * dt);
		}
		if (ctl.auto && !thr && v > 0) v -= 6 * dt;
		v *= 1 - (onRoad ? 0.2 : 0.9) * dt;
		const fx = Math.sin(hd);
		const fz = Math.cos(hd);
		const grade = (hf(x + fx * 2, z + fz * 2) - hf(x - fx * 2, z - fz * 2)) / 4;
		if (!arrived) v -= 9.8 * grade * dt * 0.8; // на месте не скатывается
		hd += st * 1.7 * Math.min(1, Math.abs(v) / 7) * (1 - Math.min(0.55, Math.abs(v) / 75)) * (v < 0 ? -1 : 1) * dt;
		x += Math.sin(hd) * v * dt;
		z += Math.cos(hd) * v * dt;
		x = Math.max(CX - S / 2 + 20, Math.min(CX + S / 2 - 20, x));
		z = Math.max(CZ - S / 2 + 20, Math.min(CZ + S / 2 - 20, z));
		const y = onRoad ? Math.max(hf(x, z), pts[idx].y - 0.2) : hf(x, z);
		const rx = Math.cos(hd);
		const rz = -Math.sin(hd);
		car.position.set(x, y, z);
		car.rotation.y = hd;
		car.rotation.x = -Math.atan(grade);
		car.rotation.z = onRoad ? 0 : Math.atan((hf(x + rx * 1.1, z + rz * 1.1) - hf(x - rx * 1.1, z - rz * 1.1)) / 2.2);
		wheels.forEach((w) => {
			w.wm.rotation.x += (v * dt) / 0.34;
			if (w.front) w.piv.rotation.y = st * 0.4;
		});
		// камера сзади-сверху; в портрете (телефон) дальше и выше
		const farK = cam.aspect < 1 ? 1.7 : 1;
		want.set(x - fx * 8.5 * farK, y + 3.1 * farK, z - fz * 8.5 * farK);
		cam.position.lerp(want, 1 - Math.exp(-dt * 3.5));
		cam.position.y = Math.max(cam.position.y, hf(cam.position.x, cam.position.z) + 1.5);
		cam.fov = 58 + Math.min(14, Math.abs(v) * 0.35);
		cam.updateProjectionMatrix();
		cam.lookAt(x + fx * 6, y + 1.3, z + fz * 6);
		sky.position.copy(cam.position);
		clouds.position.set(cam.position.x, 0, cam.position.z);
		(marker.material as T.MeshBasicMaterial).opacity = 0.3 + 0.2 * Math.sin(time * 4);
		// поток машин по своим полосам; после аварии машина отлетает, крутится, стоит пару секунд и плавно возвращается в полосу
		for (const c of traffic) {
			if (c.hit > 0) {
				c.hit -= dt;
				c.ox += c.kx * dt;
				c.oz += c.kz * dt;
				const d = Math.exp(-dt * 2.5);
				c.kx *= d;
				c.kz *= d;
				c.spin *= d;
				c.g.rotation.y += c.spin * dt;
			} else {
				c.t += (c.dir * c.v * dt) / total;
				if (c.t < 0) c.t += 1;
				if (c.t > 1) c.t -= 1;
				const back = Math.exp(-dt * 0.9);
				c.ox *= back;
				c.oz *= back;
			}
			const i = Math.floor(c.t * NS);
			const p = sideAt(i, c.lane);
			c.g.position.set(p.x + c.ox, pts[i].y - 0.2, p.z + c.oz);
			if (c.hit <= 0) c.g.rotation.y = yawAt(i) + (c.dir > 0 ? 0 : Math.PI);
			// столкновение со своей машиной
			const dx = c.g.position.x - x;
			const dz = c.g.position.z - z;
			const dd = Math.hypot(dx, dz);
			if (dd < 3 && dd > 0.01) {
				const nx = dx / dd;
				const nz = dz / dd;
				// раздвинуть, чтобы не застрять друг в друге
				x -= nx * (3 - dd) * 0.6;
				z -= nz * (3 - dd) * 0.6;
				c.ox += nx * (3 - dd) * 0.4;
				c.oz += nz * (3 - dd) * 0.4;
				if (c.hit <= 0 && Math.abs(v) + c.v * 0.3 > 4) {
					const pow = Math.min(1.6, (Math.abs(v) + 4) / 18);
					c.hit = 2.6;
					c.kx = nx * 9 * pow + Math.sin(hd) * Math.abs(v) * 0.4;
					c.kz = nz * 9 * pow + Math.cos(hd) * Math.abs(v) * 0.4;
					c.spin = (Math.random() < 0.5 ? -1 : 1) * (3 + Math.abs(v) * 0.15);
					crash('car', Math.abs(v));
					v = -v * 0.25;
				}
			}
		}
		// припаркованные: упёрлась — отскок
		for (const p of parked) {
			const dd = Math.hypot(p.x - x, p.z - z);
			if (dd < 2.6 && dd > 0.01) {
				x -= ((p.x - x) / dd) * (2.6 - dd);
				z -= ((p.z - z) / dd) * (2.6 - dd);
				if (Math.abs(v) > 4 && bumpT <= 0) crash('car', Math.abs(v));
				if (Math.abs(v) > 1) v = -v * 0.3;
			}
		}
		bumpT = Math.max(0, bumpT - dt);
		shake = Math.max(0, shake - dt * 2.5);
		if (shake > 0) cam.position.add(want.set((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake * 0.6, (Math.random() - 0.5) * shake));
		// прохожие
		if (pedBody && pedRest) {
			peds.forEach((p, i) => {
				const f = p.fly;
				if (f) {
					// сбит: летит по дуге, кувыркаясь, падает и лежит; через 6 с встаёт где-то далеко впереди
					f.t += dt;
					if (!f.down) {
						f.vy -= 18 * dt;
						f.x += f.vx * dt;
						f.y += f.vy * dt;
						f.z += f.vz * dt;
						f.r += 9 * dt;
						const gy = hf(f.x, f.z);
						if (f.y <= gy + 0.15 && f.vy < 0) {
							f.down = true;
							f.y = gy + 0.15;
						}
					}
					o3.position.set(f.x, f.y, f.z);
					if (f.down) o3.rotation.set(-Math.PI / 2, f.ry, 0);
					else o3.rotation.set(f.r, f.ry, f.r * 0.4);
					if (f.t > 6) {
						p.fly = null;
						p.t = (idx / NS + 0.25 + Math.random() * 0.5) % 1;
					}
				} else {
					p.t += (p.v * dt) / total;
					if (p.t < 0) p.t += 1;
					if (p.t > 1) p.t -= 1;
					const j = Math.floor(p.t * NS);
					const q = sideAt(j, p.side * (RW + p.off));
					p.x = q.x;
					p.z = q.z;
					o3.position.set(q.x, pts[j].y + Math.abs(Math.sin(time * 6 + p.ph)) * 0.05, q.z);
					o3.rotation.set(0, yawAt(j) + (p.v > 0 ? 0 : Math.PI), Math.sin(time * 6 + p.ph) * 0.04);
					// сбила (как в GTA): отлетает по ходу машины и вверх
					if (Math.abs(v) > 3 && Math.hypot(q.x - x, q.z - z) < 1.6) {
						const s = Math.abs(v);
						p.fly = { x: q.x, y: pts[j].y, z: q.z, vx: Math.sin(hd) * s * 0.7 + (q.x - x) * 2, vy: 4 + s * 0.18, vz: Math.cos(hd) * s * 0.7 + (q.z - z) * 2, ry: Math.random() * 6, r: 0, t: 0, down: false };
						crash('ped', s);
						v *= 0.85;
					}
				}
				o3.updateMatrix();
				pedBody!.setMatrixAt(i, o3.matrix);
				pedRest!.setMatrixAt(i, o3.matrix);
			});
			pedBody.instanceMatrix.needsUpdate = true;
			pedRest.instanceMatrix.needsUpdate = true;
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
