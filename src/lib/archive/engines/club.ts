/**
 * 3D-КЛУБ: вид от первого лица. WASD — ходить, зажатая мышь — смотреть, стрелки — поворот,
 * E — поговорить (если персонаж рядом и перед тобой). Цель — найти трёх друзей (жёлтые ромбы).
 * Перенесено из макета v0.4 без изменений поведения.
 */
import * as T from 'three';
import { clubKey, ui } from '../state.svelte.ts';
import { npcs } from '../data.ts';
import { type EngineHandle, disposeScene, keys, loop, r3 } from './helpers.ts';

interface Person {
	g: T.Group;
	a1: T.Mesh;
	a2: T.Mesh;
	y0: number;
	id: string | null;
	ph: number;
	sp: number;
	mk?: T.Mesh | null;
}

export function run(el: HTMLCanvasElement, h: EngineHandle) {
	const { r, fit } = r3(T, el, h, 0.55);
	const k = keys(el, h);
	const scene = new T.Scene();
	h.cl.push(() => disposeScene(scene));
	scene.background = new T.Color(0x07060f);
	scene.fog = new T.Fog(0x07060f, 9, 36);
	const cam = new T.PerspectiveCamera(70, 1, 0.1, 100);
	cam.rotation.order = 'YXZ';
	const L = (c: number) => new T.MeshLambertMaterial({ color: c, flatShading: true });
	const Bm = (c: number) => new T.MeshBasicMaterial({ color: c });
	const B = (w: number, hh: number, d: number, m: number | T.Material, x: number, y: number, z: number) => {
		const o = new T.Mesh(new T.BoxGeometry(w, hh, d), typeof m === 'number' ? L(m) : m);
		o.position.set(x, y, z);
		scene.add(o);
		return o;
	};
	// комната и неоновые полосы
	B(24, 0.2, 18, 0x121019, 0, -0.1, 0);
	B(24, 6, 0.3, 0x17142a, 0, 3, -9);
	B(24, 6, 0.3, 0x17142a, 0, 3, 9);
	B(0.3, 6, 18, 0x17142a, -12, 3, 0);
	B(0.3, 6, 18, 0x17142a, 12, 3, 0);
	B(24, 0.2, 18, 0x0b0a12, 0, 6, 0);
	B(22, 0.08, 0.05, Bm(0xff3ea5), 0, 4.5, -8.8);
	B(22, 0.08, 0.05, Bm(0x3ef0ff), 0, 4.5, 8.8);
	B(0.05, 0.08, 16, Bm(0xe4ff3a), -11.8, 4.5, 0);
	B(0.05, 0.08, 16, Bm(0x7b5cff), 11.8, 4.5, 0);
	// танцпол
	const tiles: T.Mesh[] = [];
	for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) tiles.push(B(1.55, 0.05, 1.55, Bm(0x222222), -4 + i * 1.6, 0.03, -4 + j * 1.6));
	// бар
	B(1.2, 1.1, 10, 0x3a2418, 9, 0.55, -1);
	B(1.6, 0.1, 10.3, 0x6b4a2a, 9, 1.15, -1);
	B(0.4, 3, 10, 0x1c1620, 11.6, 1.8, -1);
	const neonCols = [0xff3ea5, 0x3ef0ff, 0xe4ff3a, 0x7b5cff, 0xe0442b];
	for (let i = 0; i < 14; i++) {
		const b = new T.Mesh(new T.CylinderGeometry(0.08, 0.1, 0.45, 6), Bm(neonCols[i % 5]));
		b.position.set(11.3, i < 7 ? 1.55 : 2.35, -5.5 + (i % 7) * 1.4);
		scene.add(b);
	}
	// диджейская будка, колонки, диван
	B(6, 0.6, 3, 0x1a1826, 0, 0.3, -7.3);
	B(3, 1, 1, 0x222233, 0, 1.1, -6.2);
	B(1.2, 2.5, 1.2, 0x0d0d12, -3.6, 1.85, -7.6);
	B(1.2, 2.5, 1.2, 0x0d0d12, 3.6, 1.85, -7.6);
	B(1.2, 0.6, 5, 0x3b1f4a, -11, 0.3, 3);
	B(0.4, 1.3, 5, 0x3b1f4a, -11.6, 0.9, 3);
	B(1.4, 0.5, 1.4, 0x222222, -9.3, 0.25, 3);
	// диско-шар и лучи
	const ball = new T.Mesh(new T.IcosahedronGeometry(0.55, 1), L(0xdddddd));
	ball.position.set(0, 5.2, 0);
	scene.add(ball);
	const beams: T.Mesh[] = [];
	for (let i = 0; i < 4; i++) {
		const m = new T.Mesh(
			new T.ConeGeometry(1.4, 5.5, 10, 1, true),
			new T.MeshBasicMaterial({ color: neonCols[i], transparent: true, opacity: 0.13, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending })
		);
		m.position.set(-3 + i * 2, 3.2, -2 + (i % 2) * 3);
		scene.add(m);
		beams.push(m);
	}
	scene.add(new T.AmbientLight(0x5a5070, 0.9));
	const pls = neonCols.slice(0, 3).map((c) => {
		const p = new T.PointLight(c, 2.2, 16);
		scene.add(p);
		return p;
	});

	// люди
	const person = (shirt: number, x: number, z: number, y0 = 0) => {
		const g = new T.Group();
		const lg = new T.Mesh(new T.CylinderGeometry(0.2, 0.18, 0.85, 5), L(0x1b1b24));
		lg.position.y = 0.42;
		const bd = new T.Mesh(new T.CylinderGeometry(0.27, 0.33, 0.8, 6), L(shirt));
		bd.position.y = 1.25;
		const hd = new T.Mesh(new T.IcosahedronGeometry(0.21, 0), L(0xd9a27e));
		hd.position.y = 1.86;
		const a1 = new T.Mesh(new T.BoxGeometry(0.12, 0.6, 0.12), L(shirt));
		a1.position.set(0.36, 1.3, 0);
		const a2 = a1.clone();
		a2.position.x = -0.36;
		g.add(lg, bd, hd, a1, a2);
		g.position.set(x, y0, z);
		scene.add(g);
		return { g, a1, a2, y0 };
	};
	const shirts = [0x657b91, 0xa65f51, 0x7e9472, 0x5a4c5e, 0x8c826a, 0x2f4f7a, 0x993355];
	const people: Person[] = [];
	for (let i = 0; i < 16; i++) {
		const p = person(shirts[i % 7], -4.2 + Math.random() * 8.4, -4.2 + Math.random() * 8.4);
		people.push({ ...p, id: null, ph: Math.random() * 6, sp: 3 + Math.random() * 3 });
	}
	const talkers: [string, number, number, number][] = [
		['f1', 1.4, 1.2, 0xe4ff3a],
		['f2', -9.4, 4.6, 0xff3ea5],
		['f3', 7.5, 2.5, 0x3ef0ff],
		['bartender', 10.5, -1, 0x222222],
		['dj', 0, -7.4, 0x111111]
	];
	talkers.forEach(([id, x, z, c]) => {
		const p = person(c, x, z, id === 'dj' ? 0.6 : 0);
		let mk: T.Mesh | null = null;
		if (npcs[id]?.friend) {
			mk = new T.Mesh(new T.OctahedronGeometry(0.17), Bm(0xe4ff3a));
			mk.position.set(x, 2.45, z);
			scene.add(mk);
		}
		people.push({ ...p, id, ph: Math.random() * 6, sp: id === 'dj' ? 4 : 1.5, mk });
	});

	let px = 0;
	let pz = 7.2;
	let yaw = 0;
	let pitch = -0.05;
	let drag = false;
	let lx = 0;
	let ly = 0;
	let nearId: string | null = null;
	let tileT = 0;
	const pd = (e: PointerEvent) => {
		drag = true;
		lx = e.clientX;
		ly = e.clientY;
	};
	const pu = () => {
		drag = false;
	};
	const pm = (e: PointerEvent) => {
		if (!drag) return;
		yaw -= (e.clientX - lx) * 0.005;
		pitch = Math.max(-1, Math.min(1, pitch - (e.clientY - ly) * 0.004));
		lx = e.clientX;
		ly = e.clientY;
	};
	el.addEventListener('pointerdown', pd);
	window.addEventListener('pointerup', pu);
	el.addEventListener('pointermove', pm);
	h.cl.push(() => {
		el.removeEventListener('pointerdown', pd);
		window.removeEventListener('pointerup', pu);
		el.removeEventListener('pointermove', pm);
	});
	h.onKey = (c) => {
		if (c === 'KeyE') clubKey(nearId);
	};
	const blocked = (x: number, z: number) => (x > 8.1 && z > -6.4 && z < 4.4) || (z < -5.6 && x > -3.2 && x < 3.2) || (x < -10.2 && z > 0.3 && z < 5.7);

	loop(h, (dt, t) => {
		fit(cam);
		const busy = !!ui.dlg;
		if (!busy) {
			const f = (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0);
			const s = (k.KeyD ? 1 : 0) - (k.KeyA ? 1 : 0);
			if (k.ArrowLeft) yaw += 1.8 * dt;
			if (k.ArrowRight) yaw -= 1.8 * dt;
			const sp = 4 * dt;
			let nx = px + (-Math.sin(yaw) * f + Math.cos(yaw) * s) * sp;
			let nz = pz + (-Math.cos(yaw) * f - Math.sin(yaw) * s) * sp;
			nx = Math.max(-11.4, Math.min(11.4, nx));
			nz = Math.max(-8.4, Math.min(8.4, nz));
			if (!blocked(nx, pz)) px = nx;
			if (!blocked(px, nz)) pz = nz;
			people.forEach((n) => {
				const dx = px - n.g.position.x;
				const dz = pz - n.g.position.z;
				const d = Math.hypot(dx, dz);
				if (d < 0.55 && d > 0) {
					px = n.g.position.x + (dx / d) * 0.55;
					pz = n.g.position.z + (dz / d) * 0.55;
				}
			});
		}
		cam.position.set(px, 1.65 + Math.sin(t * 6) * 0.01, pz);
		cam.rotation.y = yaw;
		cam.rotation.x = pitch;
		people.forEach((n) => {
			const b = Math.abs(Math.sin(t * n.sp + n.ph));
			n.g.position.y = n.y0 + b * (n.id ? 0.05 : 0.16);
			n.g.rotation.y = n.id ? Math.atan2(px - n.g.position.x, pz - n.g.position.z) : Math.sin(t * 0.7 + n.ph) * 0.8;
			if (!n.id) {
				n.a1.rotation.z = -0.4 - b * 1.6;
				n.a2.rotation.z = 0.4 + b * 1.6;
			}
			if (n.mk) {
				n.mk.rotation.y += dt * 2;
				n.mk.position.y = 2.45 + n.y0 + Math.sin(t * 3) * 0.08;
			}
		});
		ball.rotation.y += dt * 0.8;
		beams.forEach((bm, i) => {
			bm.rotation.z = Math.sin(t * 0.9 + i) * 0.45;
			bm.rotation.x = Math.cos(t * 0.7 + i * 2) * 0.35;
		});
		pls.forEach((p, i) => p.position.set(Math.cos(t * 0.6 + i * 2.1) * 6, 4, Math.sin(t * 0.6 + i * 2.1) * 5));
		tileT += dt;
		if (tileT > 0.45) {
			tileT = 0;
			tiles.forEach((tl) => (tl.material as T.MeshBasicMaterial).color.setHex(Math.random() < 0.35 ? neonCols[(Math.random() * 5) | 0] : 0x1a1a22));
		}
		// кто рядом и перед тобой
		const fx = -Math.sin(yaw);
		const fz = -Math.cos(yaw);
		let best: string | null = null;
		let bd = 2.7;
		people.forEach((n) => {
			if (!n.id) return;
			const dx = n.g.position.x - px;
			const dz = n.g.position.z - pz;
			const d = Math.hypot(dx, dz);
			if (d < bd && (dx * fx + dz * fz) / (d || 1) > 0.25) {
				bd = d;
				best = n.id;
			}
		});
		if (best !== nearId) {
			nearId = best;
			ui.near = best;
		}
		r.render(scene, cam);
	});
}
