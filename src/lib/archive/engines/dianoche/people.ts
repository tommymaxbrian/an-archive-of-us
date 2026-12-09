/**
 * DIA NOCHE — люди в духе GTA III / Vice City / San Andreas: низкополигональные, но округлые.
 * Голова — деформированная сфера (скулы, сужение к подбородку, нос, уши); лицо — фото друга,
 * натянутое на переднюю часть головы. Торс — тело вращения (плечи, грудь, талия), руки и ноги —
 * сужающиеся цилиндры со сферами в суставах (плечо, локоть, колено) — без «кубиков».
 * Под каждым человеком — мягкая круглая тень, как в играх тех лет.
 * Позы: stand, talk, drink, sit, sitTalk, walk, dance, smoke, wasted, foos, dj, tend, relaxed, arcade.
 */
import * as T from 'three';
import { type FaceMarks, plainFace, photoFace } from './tex.ts';

export type Pose = 'stand' | 'talk' | 'drink' | 'sit' | 'sitTalk' | 'walk' | 'dance' | 'smoke' | 'wasted' | 'foos' | 'dj' | 'tend' | 'relaxed' | 'arcade' | 'kneel';

export interface Look {
	skin: string;
	hair: string;
	top: string;
	pants: string;
	shoes?: string;
	/** short — коротко, slick — зачёс, long — длинные, bob — каре, bun — пучок, cap — кепка назад, bald — почти лысый, curly — кудри */
	style: 'short' | 'slick' | 'long' | 'bob' | 'bun' | 'cap' | 'bald' | 'curly';
	/** фото лица: путь и вырез [x, y, w, h] в долях картинки */
	/** фото лица и точки глаз/рта на нём (доли картинки) */
	photo?: { src: string } & FaceMarks;
	female?: boolean;
	jacket?: string;
	glassesOnHead?: boolean;
	headphones?: boolean;
	apron?: string;
	/** рост, ширина плеч, живот (1 — обычный) */
	h?: number;
	w?: number;
	belly?: number;
	beard?: boolean;
	sleeves?: 'long' | 'short';
}

export interface Person {
	g: T.Group;
	body: T.Group;
	head: T.Group;
	armL: T.Group;
	armR: T.Group;
	foreL: T.Group;
	foreR: T.Group;
	legL: T.Group;
	legR: T.Group;
	shinL: T.Group;
	shinR: T.Group;
	pose: Pose;
	/** высота сиденья, если сидит */
	seat: number;
	ph: number;
	/** куда повернуть голову (мировые координаты), null — прямо */
	lookAt: T.Vector3 | null;
	ember?: T.Mesh;
	glass?: T.Object3D;
	update: (dt: number, t: number) => void;
}

/* ---------- общие ресурсы ---------- */

const matCache = new Map<string, T.MeshLambertMaterial>();
/** Матовый материал по цвету (общий для всех людей — меньше материалов, меньше переключений) */
const mat = (c: string) => {
	let m = matCache.get(c);
	if (!m) {
		m = new T.MeshLambertMaterial({ color: c });
		matCache.set(c, m);
	}
	return m;
};

let shadowTex: T.Texture | null = null;
/** Мягкая круглая тень (одна текстура на всех) */
export function blobShadow(rx: number, rz = rx, a = 0.55) {
	if (!shadowTex) {
		const cv = document.createElement('canvas');
		cv.width = cv.height = 64;
		const c = cv.getContext('2d')!;
		const gr = c.createRadialGradient(32, 32, 2, 32, 32, 31);
		gr.addColorStop(0, 'rgba(0,0,0,1)');
		gr.addColorStop(0.55, 'rgba(0,0,0,.6)');
		gr.addColorStop(1, 'rgba(0,0,0,0)');
		c.fillStyle = gr;
		c.fillRect(0, 0, 64, 64);
		shadowTex = new T.CanvasTexture(cv);
	}
	const m = new T.Mesh(new T.PlaneGeometry(rx * 2, rz * 2), new T.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: a, depthWrite: false }));
	m.rotation.x = -Math.PI / 2;
	m.position.y = 0.012;
	m.renderOrder = 1;
	return m;
}

function mesh(geo: T.BufferGeometry, m: T.Material | T.Material[], x = 0, y = 0, z = 0) {
	const o = new T.Mesh(geo, m);
	o.position.set(x, y, z);
	return o;
}

/** Группа-шарнир: всё, что в неё положено, вращается вокруг точки (x, y, z) */
function joint(parent: T.Object3D, x: number, y: number, z: number) {
	const j = new T.Group();
	j.position.set(x, y, z);
	parent.add(j);
	return j;
}

/** Сужающийся цилиндр, верх — в точке шарнира, свисает вниз на len */
function limb(rTop: number, rBot: number, len: number, seg = 10) {
	const g = new T.CylinderGeometry(rTop, rBot, len, seg, 2);
	g.translate(0, -len / 2, 0);
	return g;
}

const sphere = (r: number, sx = 1, sy = 1, sz = 1, w = 12, h = 8) => {
	const g = new T.SphereGeometry(r, w, h);
	g.scale(sx, sy, sz);
	return g;
};

/** Торс/таз — тело вращения по профилю [радиус, высота], сплюснутое спереди-назад */
function lathe(profile: [number, number][], depth: number, seg = 14, phiStart = 0, phiLen = Math.PI * 2) {
	const g = new T.LatheGeometry(
		profile.map(([r, y]) => new T.Vector2(r, y)),
		seg,
		phiStart,
		phiLen
	);
	g.scale(1, 1, depth);
	return g;
}

/* ---------- голова ---------- */

const HR = 0.118;
/** Форма головы: скулы шире, к подбородку сужается, нос и подбородок вперёд (u — точка единичной сферы) */
function shapeHead(u: T.Vector3, out: T.Vector3) {
	let { x, y, z } = u;
	const below = Math.max(0, -y);
	// челюсть: уже и чуть вперёд к подбородку
	x *= 1 - 0.3 * below * below;
	z *= 1 - 0.12 * below;
	if (z > 0) z += 0.08 * below * below;
	// затылок чуть выпуклее, лоб площе
	if (z < 0 && y > -0.2) z *= 1.06;
	if (z > 0 && y > 0.25) z *= 0.94;
	// нос: мягкий бугорок по центру лица
	if (z > 0.6) {
		const n = Math.exp(-((x * x) / 0.012 + ((y + 0.12) * (y + 0.12)) / 0.05));
		z += n * 0.2;
	}
	out.set(x * HR * 0.88, y * HR * 1.12, z * HR * 0.98);
	return out;
}

/** Голова из сферы: две части — кожа и лицо (с UV под фото) */
function makeHead(skinMat: T.Material, faceMat: T.Material) {
	const base = new T.SphereGeometry(1, 22, 16).toNonIndexed();
	const pos = base.getAttribute('position') as T.BufferAttribute;
	const face: number[] = [];
	const faceUv: number[] = [];
	const rest: number[] = [];
	const u = new T.Vector3();
	const o = new T.Vector3();
	for (let i = 0; i < pos.count; i += 3) {
		// центр треугольника на единичной сфере
		let cx = 0;
		let cy = 0;
		let cz = 0;
		for (let k = 0; k < 3; k++) {
			cx += pos.getX(i + k);
			cy += pos.getY(i + k);
			cz += pos.getZ(i + k);
		}
		const isFace = cz / 3 > 0.3 && cy / 3 < 0.62 && cy / 3 > -0.98;
		for (let k = 0; k < 3; k++) {
			u.fromBufferAttribute(pos, i + k);
			shapeHead(u, o);
			(isFace ? face : rest).push(o.x, o.y, o.z);
			if (isFace) faceUv.push(0.5 + u.x / 1.7, 0.5 + (u.y + 0.12) / 1.85);
		}
	}
	const mk = (arr: number[], uv?: number[]) => {
		const g = new T.BufferGeometry();
		g.setAttribute('position', new T.Float32BufferAttribute(arr, 3));
		if (uv) g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
		g.computeVertexNormals();
		return g;
	};
	// нормали считаем по общей сетке, чтобы шов «лицо/кожа» не был виден
	const all = mk([...face, ...rest]);
	const n = all.getAttribute('normal') as T.BufferAttribute;
	const gFace = mk(face, faceUv);
	const gRest = mk(rest);
	smoothNormals(gFace, gRest, all, n);
	all.dispose();
	const head = new T.Group();
	head.add(new T.Mesh(gFace, faceMat), new T.Mesh(gRest, skinMat));
	// уши
	for (const s of [-1, 1]) {
		const ear = mesh(sphere(0.028, 0.45, 1, 0.8, 8, 6), skinMat, s * HR * 0.86, -0.01, -0.005);
		ear.rotation.y = s * 0.25;
		head.add(ear);
	}
	return head;
}

/** Сгладить нормали по совпадающим вершинам двух частей одной сетки */
function smoothNormals(a: T.BufferGeometry, b: T.BufferGeometry, all: T.BufferGeometry, n: T.BufferAttribute) {
	const key = (x: number, y: number, z: number) => `${x.toFixed(4)},${y.toFixed(4)},${z.toFixed(4)}`;
	const acc = new Map<string, T.Vector3>();
	const p = all.getAttribute('position') as T.BufferAttribute;
	for (let i = 0; i < p.count; i++) {
		const k = key(p.getX(i), p.getY(i), p.getZ(i));
		const v = acc.get(k) ?? new T.Vector3();
		v.x += n.getX(i);
		v.y += n.getY(i);
		v.z += n.getZ(i);
		acc.set(k, v);
	}
	for (const g of [a, b]) {
		const gp = g.getAttribute('position') as T.BufferAttribute;
		const gn = g.getAttribute('normal') as T.BufferAttribute;
		for (let i = 0; i < gp.count; i++) {
			const v = acc.get(key(gp.getX(i), gp.getY(i), gp.getZ(i)));
			if (!v) continue;
			const l = v.length() || 1;
			gn.setXYZ(i, v.x / l, v.y / l, v.z / l);
		}
		gn.needsUpdate = true;
	}
}

/** Причёска: шапка волос (часть сферы чуть больше головы) + детали по стилю */
function addHair(head: T.Group, L: Look) {
	const hm = mat(L.hair);
	const R = HR * 1.03;
	/** часть сферы: phi — по кругу (0 — слева, π/2 — спереди), theta — от макушки вниз */
	const shell = (phiS: number, phiL: number, thS: number, thL: number, r = R, m: T.Material = hm) => {
		const g = new T.SphereGeometry(r, 18, 10, phiS, phiL, thS, thL);
		g.scale(0.89, 1.12, 1.0);
		const o = new T.Mesh(g, m);
		o.material = m;
		(o.material as T.Material).side = T.DoubleSide;
		head.add(o);
		return o;
	};
	const back = Math.PI; // phiStart для задней половины
	switch (L.style) {
		case 'bald':
			shell(0, Math.PI * 2, 0, 0.9, HR * 1.01);
			break;
		case 'short':
			shell(0, Math.PI * 2, 0, 1.05);
			shell(back - 0.5, Math.PI + 1.0, 0.9, 0.85);
			break;
		case 'curly':
			shell(0, Math.PI * 2, 0, 1.15, HR * 1.12);
			shell(back - 0.4, Math.PI + 0.8, 0.9, 1.0, HR * 1.12);
			for (let i = 0; i < 7; i++) {
				const a = (i / 7) * Math.PI * 2;
				head.add(mesh(sphere(0.04, 1, 0.8, 1, 8, 6), hm, Math.cos(a) * 0.085, 0.12, Math.sin(a) * 0.08));
			}
			break;
		case 'slick':
			shell(0, Math.PI * 2, 0, 1.1);
			shell(back - 0.5, Math.PI + 1.0, 0.9, 0.9);
			// зачёс вверх-назад над лбом
			head.add(mesh(sphere(0.07, 1.25, 0.55, 1.1, 12, 8), hm, 0, 0.12, 0.045));
			break;
		case 'long': {
			shell(0, Math.PI * 2, 0, 1.12);
			// бока и затылок; лицо открыто примерно на ±70° (иначе волосы закрывают щёки «капюшоном»)
			shell(back - 0.35, Math.PI + 0.7, 0.8, 1.35);
			// волосы до лопаток: открытая «труба» сзади и пряди по бокам лица
			// открыто спереди (θ=0 — лицо): волосы только по бокам и сзади
			const curtain = new T.CylinderGeometry(0.118, 0.135, 0.36, 16, 2, true, Math.PI * 0.36, Math.PI * 1.28);
			const c = mesh(curtain, hm, 0, -0.16, -0.02);
			c.scale.set(0.95, 1, 0.9);
			(c.material as T.Material).side = T.DoubleSide;
			head.add(c);
			break;
		}
		case 'bob':
			// макушка до линии лба; боковые пряди и затылок — до подбородка, лицо открыто
			shell(0, Math.PI * 2, 0, 0.95);
			shell(back - 0.35, Math.PI + 0.7, 0.7, 1.35, HR * 1.06);
			break;
		case 'bun':
			shell(0, Math.PI * 2, 0, 1.1);
			shell(back - 0.5, Math.PI + 1.0, 0.9, 0.8);
			head.add(mesh(sphere(0.05, 1, 0.9, 1), hm, 0, 0.1, -0.12));
			break;
		case 'cap': {
			const cm = mat('#121214');
			shell(back - 0.4, Math.PI + 0.8, 0.9, 0.7);
			shell(0, Math.PI * 2, 0, 1.2, HR * 1.1, cm);
			// козырёк назад
			const brim = mesh(new T.CylinderGeometry(0.085, 0.085, 0.012, 14, 1, false, Math.PI * 0.55, Math.PI * 0.9), cm, 0, 0.055, -0.1);
			brim.rotation.x = -0.12;
			head.add(brim);
			break;
		}
	}
	if (L.beard) {
		const g = new T.SphereGeometry(HR * 1.0, 16, 8, Math.PI * 0.15, Math.PI * 0.7, Math.PI * 0.6, Math.PI * 0.32);
		g.scale(0.84, 1.1, 1.0);
		head.add(mesh(g, mat(L.hair)));
	}
	if (L.glassesOnHead) {
		const gl = mesh(new T.TorusGeometry(0.105, 0.008, 5, 16, Math.PI), mat('#0a0a0a'), 0, 0.1, 0.01);
		gl.rotation.set(-1.25, 0, 0);
		head.add(gl);
	}
	if (L.headphones) {
		const hp = mat('#242428');
		const band = mesh(new T.TorusGeometry(0.125, 0.012, 6, 18, Math.PI), hp, 0, 0.0, 0);
		head.add(band);
		for (const s of [-1, 1]) {
			const cup = mesh(new T.CylinderGeometry(0.045, 0.045, 0.035, 12), hp, s * 0.115, -0.01, 0);
			cup.rotation.z = Math.PI / 2;
			head.add(cup);
		}
	}
}

/* ---------- человек целиком ---------- */

export function makePerson(L: Look, faceUrl?: (p: string) => string): Person {
	const g = new T.Group();
	const body = new T.Group();
	g.add(body);
	const H = L.h ?? 1;
	const W = (L.w ?? 1) * (L.female ? 0.9 : 1);
	const belly = L.belly ?? 1;
	body.scale.set(1, H, 1);
	// у друзей с фото кожа своя (подстраивается под цвет щёк на фото), у остальных — общая по цвету
	const skin = L.photo ? new T.MeshLambertMaterial({ color: L.skin }) : mat(L.skin);
	const topM = mat(L.top);
	const outer = mat(L.jacket ?? L.top);
	const pantsM = mat(L.pants);
	const shoes = mat(L.shoes ?? '#151515');

	// тень под ногами — в группе человека, не качается вместе с телом
	g.add(blobShadow(0.36, 0.3));

	// таз (брюки)
	const hip = 0.16 * W * (L.female ? 1.08 : 1);
	body.add(
		mesh(
			lathe(
				[
					[0, 0.76],
					[hip * 0.8, 0.77],
					[hip, 0.84],
					[hip * 1.02, 0.94],
					[hip * 0.95, 1.0],
					[0, 1.0]
				],
				0.66
			),
			pantsM
		)
	);

	// торс: плечи → грудь → талия; живот — шире в талии
	const sh = 0.205 * W;
	const waist = (L.female ? 0.135 : 0.15) * W * belly;
	const torsoProfile: [number, number][] = [
		[0, 0.94],
		[hip * 0.98, 0.95],
		[waist * 1.02, 1.06],
		[waist * (belly > 1.1 ? 1.08 : 1), 1.14],
		[sh * 0.86, 1.3],
		[sh * 0.97, 1.4],
		[sh, 1.45],
		[sh * 0.72, 1.515],
		[0.06, 1.545],
		[0, 1.55]
	];
	body.add(mesh(lathe(torsoProfile, 0.62 * (belly > 1.1 ? 1.12 : 1)), outer));
	// футболка под расстёгнутой курткой — полоса спереди по тому же профилю
	if (L.jacket)
		body.add(
			mesh(
				lathe(
					torsoProfile.map(([r, y]) => [r * 1.025, y] as [number, number]).slice(1, -2),
					0.62 * 1.04,
					6,
					-0.32,
					0.64
				),
				topM
			)
		);
	if (L.apron)
		body.add(
			mesh(
				lathe(
					[
						[hip * 1.08, 0.5],
						[hip * 1.1, 0.8],
						[hip * 1.06, 0.98],
						[waist * 1.08, 1.08]
					],
					0.7,
					8,
					-0.85,
					1.7
				),
				mat(L.apron)
			)
		);
	// шея
	body.add(mesh(new T.CylinderGeometry(0.048, 0.055, 0.1, 10), skin, 0, 1.57, 0.005));

	// ноги: бедро → колено → голень → стопа
	const mkLeg = (x: number) => {
		const hj = joint(body, x, 0.86, 0);
		hj.add(mesh(limb(0.085 * W, 0.066, 0.43), pantsM));
		const knee = joint(hj, 0, -0.42, 0);
		knee.add(mesh(sphere(0.066, 1, 1, 1, 10, 6), pantsM));
		knee.add(mesh(limb(0.064, 0.05, 0.4), pantsM));
		knee.add(mesh(sphere(0.06, 0.95, 0.55, 1.75, 10, 6), shoes, 0, -0.41, 0.045));
		return [hj, knee] as const;
	};
	const [legL, shinL] = mkLeg(-0.088 * W);
	const [legR, shinR] = mkLeg(0.088 * W);

	// руки: плечо → локоть → предплечье → ладонь
	const sleeve = L.sleeves ?? (L.jacket ? 'long' : 'short');
	const mkArm = (s: number) => {
		const shJ = joint(body, s * (sh - 0.03), 1.45, 0);
		shJ.add(mesh(sphere(0.068 * W, 1, 1, 0.95, 10, 8), outer));
		shJ.add(mesh(limb(0.06 * W, 0.047, 0.29), sleeve === 'short' && !L.jacket ? outer : outer));
		const elbow = joint(shJ, 0, -0.29, 0);
		const foreM = sleeve === 'long' ? outer : skin;
		elbow.add(mesh(sphere(0.047, 1, 1, 1, 8, 6), foreM));
		elbow.add(mesh(limb(0.046, 0.036, 0.25), foreM));
		// ладонь: приплюснутый эллипсоид + большой палец
		const hand = mesh(sphere(0.034, 0.95, 1.6, 0.62, 10, 6), skin, 0, -0.3, 0.005);
		elbow.add(hand);
		elbow.add(mesh(sphere(0.014, 1, 2, 1, 6, 4), skin, -s * 0.025, -0.285, 0.02));
		return [shJ, elbow] as const;
	};
	const [armL, foreL] = mkArm(-1);
	const [armR, foreR] = mkArm(1);

	// голова
	const head = joint(body, 0, 1.62, 0);
	const faceTex =
		L.photo && faceUrl
			? photoFace(faceUrl(L.photo.src), L.photo, L.skin, (c) => (skin as T.MeshLambertMaterial).color.set(c))
			: plainFace(L.skin, L.hair, !!L.beard);
	const faceMat = new T.MeshLambertMaterial({ map: faceTex });
	const skull = makeHead(skin, faceMat);
	skull.position.y = 0.11;
	head.add(skull);
	const hairG = new T.Group();
	hairG.position.y = 0.11;
	head.add(hairG);
	addHair(hairG, L);

	const p: Person = {
		g,
		body,
		head,
		armL,
		armR,
		foreL,
		foreR,
		legL,
		legR,
		shinL,
		shinR,
		pose: 'stand',
		seat: 0.46,
		ph: Math.random() * 10,
		lookAt: null,
		update: () => {}
	};

	const tmp = new T.Vector3();
	p.update = (dt, t) => {
		const ph = t + p.ph;
		let bodyY = 0;
		let lean = 0;
		let roll = 0;
		let twist = 0;
		let lA = 0.05,
			rA = -0.05,
			lAz = 0.1,
			rAz = -0.1,
			lE = -0.15,
			rE = -0.15,
			lL = 0,
			rL = 0,
			lS = 0,
			rS = 0;
		let headTilt = 0;
		let headRoll = 0;
		// у каждого свой ритм жестов
		const slow = Math.sin(ph * 0.5);
		switch (p.pose) {
			case 'stand':
				lA = Math.sin(ph * 0.8) * 0.04;
				rA = -lA;
				bodyY = Math.sin(ph * 1.6) * 0.006;
				headRoll = slow * 0.04;
				break;
			case 'talk': {
				// жестикулирует то одной, то другой рукой
				const g1 = Math.max(0, Math.sin(ph * 0.9)) ** 2;
				const g2 = Math.max(0, Math.sin(ph * 0.9 + 2.2)) ** 2;
				rA = -0.5 * g1 + Math.sin(ph * 5) * 0.1 * g1;
				rE = -1.1 * g1 - 0.15;
				lA = -0.4 * g2;
				lE = -0.9 * g2 - 0.15;
				headTilt = Math.sin(ph * 1.7) * 0.06;
				headRoll = Math.sin(ph * 0.6) * 0.08;
				twist = Math.sin(ph * 0.4) * 0.1;
				break;
			}
			case 'drink': {
				// время от времени — глоток
				const sip = Math.max(0, Math.sin(ph * 0.45)) ** 6;
				lA = -0.35 - sip * 0.7;
				lE = -1.3 - sip * 0.55;
				lAz = 0.15;
				headTilt = -sip * 0.3;
				rA = Math.sin(ph * 0.8) * 0.04;
				break;
			}
			case 'sit':
			case 'sitTalk':
				lL = rL = -1.5;
				lS = rS = 1.5;
				bodyY = p.seat - 0.86 + 0.02;
				lA = rA = -0.35;
				lE = rE = -0.6;
				lAz = 0.05;
				rAz = -0.05;
				if (p.pose === 'sitTalk') {
					const g1 = Math.max(0, Math.sin(ph * 0.8)) ** 2;
					rA = -0.45 - g1 * 0.4;
					rE = -0.8 - g1 * 0.5;
					headRoll = Math.sin(ph * 0.6) * 0.08;
					twist = Math.sin(ph * 0.35) * 0.12;
				} else rE = -0.6 + Math.sin(ph * 0.7) * 0.1;
				break;
			case 'walk': {
				const s = Math.sin(ph * 7);
				lL = s * 0.45;
				rL = -s * 0.45;
				lS = Math.max(0, -s) * 0.55;
				rS = Math.max(0, s) * 0.55;
				lA = -s * 0.4;
				rA = s * 0.4;
				lE = rE = -0.3;
				bodyY = Math.abs(Math.cos(ph * 7)) * 0.03;
				twist = s * 0.06;
				break;
			}
			case 'dance': {
				const s = Math.sin(ph * 6);
				bodyY = Math.abs(s) * 0.06 - 0.04;
				lA = -2.0 + Math.sin(ph * 3) * 0.5;
				rA = -1.0 + Math.cos(ph * 3) * 0.9;
				lE = -0.9;
				rE = -0.7 + Math.sin(ph * 6) * 0.4;
				lAz = 0.35;
				rAz = -0.5;
				roll = Math.sin(ph * 3) * 0.14;
				twist = Math.sin(ph * 3) * 0.2;
				lS = rS = 0.25;
				lL = rL = -0.12;
				headTilt = Math.sin(ph * 6) * 0.2;
				break;
			}
			case 'smoke': {
				const up = Math.max(0, Math.sin(ph * 0.6)) ** 3;
				rA = -0.35 - up * 0.75;
				rE = -1.0 - up * 1.0;
				rAz = -0.15 - up * 0.2;
				lA = 0.1;
				lE = -1.4;
				lAz = 0.45;
				bodyY = Math.sin(ph * 1.2) * 0.005;
				headTilt = -up * 0.12;
				break;
			}
			case 'relaxed':
				roll = Math.sin(ph * 0.5) * 0.06;
				lean = -0.08;
				headTilt = 0.18 + Math.sin(ph * 0.7) * 0.1;
				headRoll = Math.sin(ph * 0.4) * 0.15;
				lA = 0.15;
				rA = 0.1;
				lAz = 0.25;
				rAz = -0.25;
				lE = rE = -0.1;
				break;
			case 'wasted':
				roll = Math.sin(ph * 1.3) * 0.18 + Math.sin(ph * 0.47) * 0.1;
				lean = 0.14 + Math.sin(ph * 0.9) * 0.08;
				headTilt = 0.35 + Math.sin(ph * 1.7) * 0.2;
				headRoll = Math.sin(ph * 1.1) * 0.25;
				lAz = 0.5 + Math.sin(ph * 2) * 0.2;
				rAz = -0.55;
				lA = -0.3;
				lE = -0.2;
				rE = -0.05;
				lL = Math.sin(ph * 3) * 0.2;
				rL = -lL;
				break;
			case 'foos': {
				lA = rA = -1.0;
				lE = rE = -0.45;
				lAz = 0.12;
				rAz = -0.12;
				lean = 0.25;
				const tw = Math.sin(ph * 9) * 0.22;
				lA += tw;
				rA -= tw;
				bodyY = -0.04;
				lL = -0.2;
				lS = 0.25;
				twist = Math.sin(ph * 4.5) * 0.08;
				break;
			}
			case 'arcade':
				lA = rA = -0.7;
				lE = rE = -0.8;
				rA += Math.sin(ph * 11) * 0.06;
				lA += Math.sin(ph * 7) * 0.05;
				lean = 0.1;
				headTilt = 0.05;
				break;
			case 'dj':
				lA = -1.2;
				lE = -2.0;
				lAz = 0.5;
				rA = -0.8 + Math.sin(ph * 4) * 0.12;
				rE = -0.7;
				headTilt = Math.abs(Math.sin(ph * 4)) * 0.2;
				bodyY = Math.abs(Math.sin(ph * 4)) * 0.02;
				break;
			case 'kneel':
				// на коленях, наклонилась вперёд, руками держится за край
				lL = rL = 0;
				lS = rS = 1.5;
				bodyY = -0.42;
				lean = 0.55 + Math.sin(ph * 0.9) * 0.05;
				lA = rA = -1.0;
				lE = rE = -0.35;
				lAz = 0.25;
				rAz = -0.25;
				headTilt = 0.35 + Math.sin(ph * 1.3) * 0.08;
				break;
			case 'tend':
				lA = -0.6 + Math.sin(ph * 2) * 0.12;
				rA = -0.6 - Math.sin(ph * 2) * 0.12;
				lE = rE = -0.9;
				lean = 0.1;
				break;
		}
		body.position.y = bodyY;
		body.rotation.set(lean, twist, roll);
		armL.rotation.set(lA, 0, lAz);
		armR.rotation.set(rA, 0, rAz);
		foreL.rotation.x = lE;
		foreR.rotation.x = rE;
		legL.rotation.x = lL;
		legR.rotation.x = rL;
		shinL.rotation.x = lS;
		shinR.rotation.x = rS;
		// голова поворачивается к игроку (не больше ~70°)
		let yaw = 0;
		if (p.lookAt) {
			head.getWorldPosition(tmp);
			const dx = p.lookAt.x - tmp.x;
			const dz = p.lookAt.z - tmp.z;
			yaw = Math.atan2(dx, dz) - g.rotation.y - twist;
			yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw));
			yaw = Math.max(-1.2, Math.min(1.2, yaw));
		}
		head.rotation.order = 'YXZ';
		head.rotation.y += (yaw - head.rotation.y) * Math.min(1, dt * 5);
		head.rotation.x = headTilt;
		head.rotation.z = headRoll;
		if (p.ember) (p.ember.material as T.MeshBasicMaterial).color.setHSL(0.05, 1, 0.4 + Math.max(0, Math.sin(ph * 0.6)) * 0.3);
	};
	return p;
}

/** Горящая сигарета в руке */
export function addCigarette(p: Person) {
	const cig = mesh(new T.CylinderGeometry(0.006, 0.006, 0.08, 6), new T.MeshBasicMaterial({ color: '#eeeeee' }), 0.02, -0.31, 0.05);
	cig.rotation.x = Math.PI / 2;
	const ember = mesh(new T.SphereGeometry(0.009, 6, 4), new T.MeshBasicMaterial({ color: '#ff5a10' }), 0.02, -0.31, 0.09);
	p.foreR.add(cig, ember);
	p.ember = ember;
}

/** Стакан в левой руке (круглый, с напитком) */
export function addGlass(p: Person, color = '#e8a02a') {
	const gl = new T.Group();
	gl.add(mesh(new T.CylinderGeometry(0.032, 0.027, 0.1, 12, 1, true), new T.MeshLambertMaterial({ color: '#cfe0f0', transparent: true, opacity: 0.35, side: T.DoubleSide, depthWrite: false })));
	gl.add(mesh(new T.CylinderGeometry(0.029, 0.025, 0.07, 12), new T.MeshLambertMaterial({ color, transparent: true, opacity: 0.85 }), 0, -0.012, 0));
	gl.position.set(0, -0.31, 0.05);
	p.foreL.add(gl);
	p.glass = gl;
}

/** Бутылка пива в руке */
export function addBottle(p: Person, color = '#3a6a2a') {
	const b = new T.Group();
	const m = new T.MeshLambertMaterial({ color });
	b.add(mesh(new T.CylinderGeometry(0.027, 0.027, 0.13, 10), m));
	b.add(mesh(new T.CylinderGeometry(0.01, 0.024, 0.07, 10), m, 0, 0.1, 0));
	b.position.set(0, -0.31, 0.05);
	p.foreL.add(b);
	p.glass = b;
}
