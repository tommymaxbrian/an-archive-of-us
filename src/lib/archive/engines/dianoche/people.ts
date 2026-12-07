/**
 * DIA NOCHE — люди в стиле PS2: угловатые фигуры из коробок, лицо — текстура на передней грани головы.
 * Позы: stand, sit, walk, dance, smoke, wasted, foos, dj, tend (бармен), relaxed.
 */
import * as T from 'three';
import { plainFace, photoFace } from './tex.ts';

export type Pose = 'stand' | 'sit' | 'walk' | 'dance' | 'smoke' | 'wasted' | 'foos' | 'dj' | 'tend' | 'relaxed';

export interface Look {
	skin: string;
	hair: string;
	top: string;
	pants: string;
	shoes?: string;
	/** short — коротко, slick — зачёс, long — длинные, bob — каре, bun — пучок, cap — кепка назад */
	style: 'short' | 'slick' | 'long' | 'bob' | 'bun' | 'cap';
	/** фото лица: путь и вырез [x, y, w, h] в долях картинки */
	photo?: { src: string; crop: [number, number, number, number] };
	female?: boolean;
	jacket?: string;
	glassesOnHead?: boolean;
	headphones?: boolean;
	apron?: string;
}

export interface Person {
	g: T.Group;
	body: T.Group;
	head: T.Group;
	armL: T.Group;
	armR: T.Group;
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
	glass?: T.Mesh;
	update: (dt: number, t: number) => void;
}

const lam = (c: string | number) => new T.MeshLambertMaterial({ color: c, flatShading: true });

function box(w: number, h: number, d: number, m: T.Material | T.Material[], x = 0, y = 0, z = 0) {
	const o = new T.Mesh(new T.BoxGeometry(w, h, d), m);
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

export function makePerson(L: Look, faceUrl?: (p: string) => string): Person {
	const g = new T.Group();
	const body = new T.Group();
	g.add(body);
	const skin = lam(L.skin);
	const top = lam(L.top);
	const pants = lam(L.pants);
	const shoes = lam(L.shoes ?? '#151515');
	const hair = lam(L.hair);
	const sw = L.female ? 0.9 : 1; // ширина плеч

	// ноги: бедро и голень — два шарнира, чтобы садиться
	const mkLeg = (x: number) => {
		const hip = joint(body, x, 0.86, 0);
		hip.add(box(0.14, 0.44, 0.16, pants, 0, -0.22, 0));
		const knee = joint(hip, 0, -0.43, 0);
		knee.add(box(0.12, 0.42, 0.14, pants, 0, -0.21, 0));
		knee.add(box(0.13, 0.07, 0.24, shoes, 0, -0.42, 0.04));
		return [hip, knee] as const;
	};
	const [legL, shinL] = mkLeg(-0.09);
	const [legR, shinR] = mkLeg(0.09);

	// таз и торс (усечённая четырёхгранная «пирамида» — плечи шире талии)
	body.add(box(0.32 * sw, 0.16, 0.2, pants, 0, 0.9, 0));
	const torsoG = new T.CylinderGeometry(0.23 * sw, 0.17, 0.56, 4, 1);
	torsoG.rotateY(Math.PI / 4);
	torsoG.scale(1, 1, 0.62);
	const torso = new T.Mesh(torsoG, lam(L.jacket ?? L.top));
	torso.position.y = 1.24;
	body.add(torso);
	if (L.jacket) body.add(box(0.12, 0.5, 0.02, top, 0, 1.24, 0.11)); // футболка под курткой
	if (L.apron) body.add(box(0.3, 0.55, 0.02, lam(L.apron), 0, 0.98, 0.12));
	if (L.female) body.add(box(0.26, 0.1, 0.06, lam(L.jacket ?? L.top), 0, 1.3, 0.1));
	body.add(box(0.08, 0.06, 0.08, skin, 0, 1.55, 0)); // шея

	// руки: от плеча; ладонь — кубик кожи
	const mkArm = (x: number) => {
		const sh = joint(body, x, 1.47, 0);
		sh.add(box(0.1, 0.33, 0.11, lam(L.jacket ?? L.top), 0, -0.16, 0));
		sh.add(box(0.09, 0.3, 0.1, L.jacket ? lam(L.jacket) : skin, 0, -0.46, 0));
		sh.add(box(0.08, 0.09, 0.09, skin, 0, -0.65, 0));
		return sh;
	};
	const armL = mkArm(-0.25 * sw);
	const armR = mkArm(0.25 * sw);

	// голова: передняя грань (+z) — лицо
	const head = joint(body, 0, 1.6, 0);
	const faceTex = L.photo && faceUrl ? photoFace(faceUrl(L.photo.src), L.photo.crop, L.skin) : plainFace(L.skin, L.hair);
	const faceMat = new T.MeshLambertMaterial({ map: faceTex });
	// порядок граней коробки: +x, -x, +y, -y, +z, -z
	head.add(box(0.2, 0.25, 0.22, [skin, skin, hair, skin, faceMat, hair], 0, 0.13, 0));
	// причёски — несколько коробок
	const H = (w: number, h: number, d: number, x: number, y: number, z: number) => head.add(box(w, h, d, hair, x, y, z));
	switch (L.style) {
		case 'short':
			H(0.22, 0.06, 0.24, 0, 0.27, 0);
			break;
		case 'slick':
			H(0.22, 0.09, 0.26, 0, 0.28, -0.01);
			H(0.2, 0.05, 0.06, 0, 0.3, 0.1);
			H(0.22, 0.14, 0.04, 0, 0.18, -0.12);
			break;
		case 'long':
			H(0.23, 0.07, 0.25, 0, 0.27, 0);
			H(0.25, 0.4, 0.06, 0, 0.08, -0.12);
			H(0.04, 0.3, 0.14, -0.115, 0.1, 0.03);
			H(0.04, 0.3, 0.14, 0.115, 0.1, 0.03);
			H(0.08, 0.1, 0.02, -0.05, 0.22, 0.115);
			break;
		case 'bob':
			H(0.24, 0.07, 0.25, 0, 0.27, 0);
			H(0.25, 0.24, 0.06, 0, 0.12, -0.12);
			H(0.045, 0.22, 0.16, -0.12, 0.12, 0.02);
			H(0.045, 0.22, 0.16, 0.12, 0.12, 0.02);
			break;
		case 'bun':
			H(0.22, 0.06, 0.24, 0, 0.27, 0);
			H(0.1, 0.1, 0.1, 0, 0.3, -0.12);
			break;
		case 'cap': {
			const cap = lam('#121214');
			head.add(box(0.23, 0.08, 0.25, cap, 0, 0.28, 0));
			head.add(box(0.2, 0.025, 0.12, cap, 0, 0.25, -0.17)); // козырёк назад
			break;
		}
	}
	if (L.glassesOnHead) head.add(box(0.22, 0.03, 0.05, lam('#0a0a0a'), 0, 0.29, 0.08));
	if (L.headphones) {
		const hp = lam('#222');
		head.add(box(0.26, 0.03, 0.05, hp, 0, 0.3, 0));
		head.add(box(0.04, 0.09, 0.09, hp, -0.12, 0.14, 0));
		head.add(box(0.04, 0.09, 0.09, hp, 0.12, 0.14, 0));
	}

	const p: Person = {
		g,
		body,
		head,
		armL,
		armR,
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
		let lA = 0.05,
			rA = -0.05,
			lAz = 0.08,
			rAz = -0.08,
			lL = 0,
			rL = 0,
			lS = 0,
			rS = 0;
		let headTilt = 0;
		switch (p.pose) {
			case 'stand':
				lA = Math.sin(ph * 0.8) * 0.04;
				rA = -lA;
				bodyY = Math.sin(ph * 1.6) * 0.006;
				break;
			case 'sit':
				lL = rL = -1.45;
				lS = rS = 1.45;
				bodyY = p.seat - 0.86 + 0.02;
				lA = rA = -0.5;
				lAz = 0.05;
				rAz = -0.05;
				rA = -0.5 + Math.sin(ph * 0.7) * 0.1;
				break;
			case 'walk': {
				const s = Math.sin(ph * 7);
				lL = s * 0.45;
				rL = -s * 0.45;
				lS = Math.max(0, -s) * 0.5;
				rS = Math.max(0, s) * 0.5;
				lA = -s * 0.4;
				rA = s * 0.4;
				bodyY = Math.abs(Math.cos(ph * 7)) * 0.03;
				break;
			}
			case 'dance': {
				const s = Math.sin(ph * 6);
				bodyY = Math.abs(s) * 0.07 - 0.04;
				lA = -2.4 + Math.sin(ph * 3) * 0.6;
				rA = -1.2 + Math.cos(ph * 3) * 1.1;
				lAz = 0.4;
				rAz = -0.6;
				roll = Math.sin(ph * 3) * 0.18;
				lS = rS = 0.25;
				lL = rL = -0.12;
				headTilt = Math.sin(ph * 6) * 0.25;
				break;
			}
			case 'smoke': {
				const up = Math.max(0, Math.sin(ph * 0.6)) ** 3;
				rA = -2.1 * up - 0.1;
				rAz = -0.35 * up - 0.05;
				lA = 0.05;
				bodyY = Math.sin(ph * 1.2) * 0.005;
				break;
			}
			case 'relaxed':
				roll = Math.sin(ph * 0.5) * 0.06;
				lean = -0.08;
				headTilt = 0.2 + Math.sin(ph * 0.7) * 0.1;
				lA = 0.15;
				rA = 0.1;
				lAz = 0.25;
				rAz = -0.25;
				break;
			case 'wasted':
				roll = Math.sin(ph * 1.3) * 0.18 + Math.sin(ph * 0.47) * 0.1;
				lean = 0.14 + Math.sin(ph * 0.9) * 0.08;
				headTilt = 0.35 + Math.sin(ph * 1.7) * 0.2;
				lAz = 0.5 + Math.sin(ph * 2) * 0.2;
				rAz = -0.55;
				lA = -0.3;
				lL = Math.sin(ph * 3) * 0.2;
				rL = -lL;
				break;
			case 'foos': {
				lA = rA = -1.3;
				lAz = 0.15;
				rAz = -0.15;
				lean = 0.25;
				const twist = Math.sin(ph * 9) * 0.25;
				lA += twist;
				rA -= twist;
				bodyY = -0.04;
				lL = -0.2;
				lS = 0.25;
				break;
			}
			case 'dj':
				lA = -2.5;
				lAz = 0.6;
				rA = -1.1 + Math.sin(ph * 4) * 0.15;
				headTilt = Math.abs(Math.sin(ph * 4)) * 0.22;
				bodyY = Math.abs(Math.sin(ph * 4)) * 0.02;
				break;
			case 'tend':
				lA = -0.9 + Math.sin(ph * 2) * 0.15;
				rA = -0.9 - Math.sin(ph * 2) * 0.15;
				lean = 0.12;
				break;
		}
		body.position.y = bodyY;
		body.rotation.x = lean;
		body.rotation.z = roll;
		armL.rotation.set(lA, 0, lAz);
		armR.rotation.set(rA, 0, rAz);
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
			yaw = Math.atan2(dx, dz) - g.rotation.y;
			yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw));
			yaw = Math.max(-1.2, Math.min(1.2, yaw));
		}
		head.rotation.y += (yaw - head.rotation.y) * Math.min(1, dt * 5);
		head.rotation.x = headTilt;
		if (p.ember) (p.ember.material as T.MeshBasicMaterial).color.setHSL(0.05, 1, 0.4 + Math.max(0, Math.sin(ph * 0.6)) * 0.3);
	};
	return p;
}

/** Горящая сигарета в руке (для Ярика) */
export function addCigarette(p: Person) {
	const cig = box(0.015, 0.015, 0.09, new T.MeshBasicMaterial({ color: '#eeeeee' }), 0.02, -0.7, 0.05);
	const ember = box(0.02, 0.02, 0.02, new T.MeshBasicMaterial({ color: '#ff5a10' }), 0.02, -0.7, 0.1);
	p.armR.add(cig, ember);
	p.ember = ember;
}

/** Стакан в руке */
export function addGlass(p: Person, color = '#e8a02a') {
	const gl = box(0.06, 0.12, 0.06, new T.MeshLambertMaterial({ color, transparent: true, opacity: 0.8 }), 0, -0.72, 0.06);
	p.armL.add(gl);
	p.glass = gl;
}
