/**
 * 3D-ПОЕЗДКА К СОБОРУ (история THE PASSENGER SEAT).
 * Low-poly Южная Испания: серпантин на холм, оливы, кипарисы, белые домики, собор на вершине.
 * Физика: газ/тормоз/задний ход, вязнет вне дороги, гравитация по уклону, руль зависит от скорости.
 * Нарочно низкое разрешение (pixelRatio 0.42) — ретро-вид без пиксель-арта.
 * Перенесено из макета v0.4 без изменений поведения.
 */
import * as T from 'three';
import { ui } from '../state.svelte.ts';
import { type EngineHandle, disposeScene, keys, loop, r3 } from './helpers.ts';

export function run(el: HTMLCanvasElement, h: EngineHandle) {
	const { r, fit } = r3(T, el, h, 0.42);
	const k = keys(el, h);
	const scene = new T.Scene();
	h.cl.push(() => disposeScene(scene));
	scene.background = new T.Color(0xa9c8e0);
	scene.fog = new T.Fog(0xe2cfa8, 140, 560);
	const cam = new T.PerspectiveCamera(62, 1, 0.5, 1600);
	scene.add(new T.HemisphereLight(0xfff2d8, 0x8a6a40, 0.95));
	const sun = new T.DirectionalLight(0xffe0b0, 0.85);
	sun.position.set(-200, 300, 120);
	scene.add(sun);
	const M = (c: number) => new T.MeshLambertMaterial({ color: c, flatShading: true });

	// --- рельеф ---
	const S = 900;
	const N = 120;
	const MX = 160;
	const MZ = -260;
	const base = (x: number, z: number) =>
		14 * Math.sin(x * 0.011 + 0.5) * Math.cos(z * 0.009) +
		7 * Math.sin(x * 0.027 + 1) * Math.sin(z * 0.023 + 2) +
		95 * Math.exp(-((x - MX) ** 2 + (z - MZ) ** 2) / (2 * 110 * 110)) +
		45 * Math.exp(-((x + 300) ** 2 + (z + 250) ** 2) / (2 * 90 * 90)) +
		35 * Math.exp(-((x - 330) ** 2 + (z - 50) ** 2) / (2 * 80 * 80));

	// --- дорога: серпантин от низа к вершине ---
	const P = [[-280, 300], [-200, 250], [-120, 262], [-40, 205], [0, 125], [-22, 45], [40, -8], [120, -22], [200, -62], [232, -140], [172, -172], [92, -170], [70, -232], [112, -292], [162, -302], [178, -262]];
	const curve = new T.CatmullRomCurve3(P.map((p) => new T.Vector3(p[0], 0, p[1])));
	const NS = 640;
	const pts = curve.getSpacedPoints(NS);
	let ys = pts.map((p) => base(p.x, p.z));
	for (let it = 0; it < 6; it++)
		ys = ys.map((_, i) => {
			let s = 0;
			let c = 0;
			for (let j = -7; j <= 7; j++) {
				s += ys[Math.min(NS, Math.max(0, i + j))];
				c++;
			}
			return s / c;
		});
	pts.forEach((p, i) => {
		p.y = ys[i] + 0.3;
	});
	const tanEnd = curve.getTangentAt(1);
	const end = pts[NS];
	const plaza = new T.Vector3(end.x + tanEnd.x * 30, end.y, end.z + tanEnd.z * 30);
	const RW = 5;

	const geo = new T.PlaneGeometry(S, S, N, N);
	geo.rotateX(-Math.PI / 2);
	const pos = geo.attributes.position as T.BufferAttribute;
	const HF = new Float32Array(pos.count);
	const col = new Float32Array(pos.count * 3);
	for (let i = 0; i < pos.count; i++) {
		const x = pos.getX(i);
		const z = pos.getZ(i);
		let y = base(x, z);
		let bd = 1e12;
		let bi = 0;
		for (let j = 0; j <= NS; j += 4) {
			const dx = pts[j].x - x;
			const dz = pts[j].z - z;
			const d = dx * dx + dz * dz;
			if (d < bd) {
				bd = d;
				bi = j;
			}
		}
		for (let j = Math.max(0, bi - 4); j <= Math.min(NS, bi + 4); j++) {
			const dx = pts[j].x - x;
			const dz = pts[j].z - z;
			const d = dx * dx + dz * dz;
			if (d < bd) {
				bd = d;
				bi = j;
			}
		}
		bd = Math.sqrt(bd);
		// рельеф выравнивается под дорогой и вокруг площади у собора
		const kk0 = bd < RW + 2 ? 1 : bd < RW + 30 ? 1 - (bd - RW - 2) / 28 : 0;
		const ks = kk0 * kk0 * (3 - 2 * kk0);
		y = y * (1 - ks) + (pts[bi].y - 0.4) * ks;
		const pd = Math.hypot(x - plaza.x, z - plaza.z);
		if (pd < 58) {
			const q = pd < 44 ? 1 : 1 - (pd - 44) / 14;
			y = y * (1 - q) + (end.y - 0.4) * q;
		}
		pos.setY(i, y);
		HF[i] = y;
		const n1 = Math.sin(x * 0.05) * Math.cos(z * 0.045) + Math.sin(x * 0.013 + z * 0.02);
		let c = [0.78, 0.64, 0.4];
		if (n1 > 0.7) c = [0.52, 0.56, 0.3];
		if (y > 70) c = [0.62, 0.58, 0.52];
		if (ks > 0.5) c = [0.72, 0.62, 0.46];
		const j2 = (Math.random() - 0.5) * 0.05;
		col[i * 3] = c[0] + j2;
		col[i * 3 + 1] = c[1] + j2;
		col[i * 3 + 2] = c[2] + j2;
	}
	geo.setAttribute('color', new T.BufferAttribute(col, 3));
	geo.computeVertexNormals();
	scene.add(new T.Mesh(geo, new T.MeshLambertMaterial({ vertexColors: true, flatShading: true })));

	/** высота рельефа в точке (билинейная выборка) */
	const hf = (x: number, z: number) => {
		let fx = ((x + S / 2) / S) * N;
		let fz = ((z + S / 2) / S) * N;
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
	const ribbon = (w: number, yo: number, color: number, step: number, keep: (i: number) => boolean) => {
		const v: number[] = [];
		const idx: number[] = [];
		let n = 0;
		for (let i = 0; i <= NS; i += step) {
			const tg = curve.getTangentAt(i / NS);
			const nx = -tg.z;
			const nz = tg.x;
			const l = Math.hypot(nx, nz) || 1;
			const p = pts[i];
			v.push(p.x + (nx / l) * w, p.y + yo, p.z + (nz / l) * w, p.x - (nx / l) * w, p.y + yo, p.z - (nz / l) * w);
			if (n > 0 && keep(i)) {
				const a = (n - 1) * 2;
				idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
			}
			n++;
		}
		const g = new T.BufferGeometry();
		g.setAttribute('position', new T.Float32BufferAttribute(v, 3));
		g.setIndex(idx);
		g.computeVertexNormals();
		const m = new T.MeshLambertMaterial({ color, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
		scene.add(new T.Mesh(g, m));
	};
	ribbon(RW, -0.25, 0x4a4a50, 1, () => true);
	ribbon(0.18, -0.2, 0xf2eee4, 2, (i) => i % 12 < 6);
	const roadD = (x: number, z: number) => {
		let bd = 1e12;
		for (let j = 0; j <= NS; j += 5) {
			const dx = pts[j].x - x;
			const dz = pts[j].z - z;
			const d = dx * dx + dz * dz;
			if (d < bd) bd = d;
		}
		return Math.sqrt(bd);
	};
	const add = (mesh: T.Object3D, x: number, z: number, yo = 0) => {
		mesh.position.set(x, hf(x, z) + yo, z);
		scene.add(mesh);
		return mesh;
	};

	// --- окружение ---
	const olive = () => {
		const g = new T.Group();
		const tr = new T.Mesh(new T.CylinderGeometry(0.3, 0.45, 2.2, 5), M(0x6b4f33));
		tr.position.y = 1.1;
		const cn = new T.Mesh(new T.IcosahedronGeometry(2.3, 0), M(0x7d8a4c));
		cn.position.y = 3.2;
		cn.scale.y = 0.75;
		g.add(tr, cn);
		return g;
	};
	const cypress = () => {
		const g = new T.Group();
		const cn = new T.Mesh(new T.ConeGeometry(1.1, 7.5, 6), M(0x2f4a2a));
		cn.position.y = 4;
		g.add(cn);
		return g;
	};
	const house = () => {
		const g = new T.Group();
		const b = new T.Mesh(new T.BoxGeometry(8, 5, 7), M(0xf2eee4));
		b.position.y = 2.5;
		const rf = new T.Mesh(new T.ConeGeometry(6.4, 2.6, 4), M(0xb5532f));
		rf.position.y = 6.3;
		rf.rotation.y = Math.PI / 4;
		rf.scale.z = 0.85;
		g.add(b, rf);
		return g;
	};
	let placed = 0;
	let guard = 0;
	while (placed < 170 && guard++ < 3000) {
		const x = (Math.random() - 0.5) * S * 0.9;
		const z = (Math.random() - 0.5) * S * 0.9;
		if (roadD(x, z) < RW + 5 || Math.hypot(x - plaza.x, z - plaza.z) < 60) continue;
		const o = add(olive(), x, z);
		o.rotation.y = Math.random() * 6;
		o.scale.setScalar(0.8 + Math.random() * 0.6);
		placed++;
	}
	for (let i = 10; i < NS - 20; i += 22) {
		const tg = curve.getTangentAt(i / NS);
		const side = (i / 22) % 2 ? 1 : -1;
		add(cypress(), pts[i].x - tg.z * (RW + 3) * side, pts[i].z + tg.x * (RW + 3) * side);
	}
	for (let i = 30; i < NS * 0.55; i += 34) {
		const tg = curve.getTangentAt(i / NS);
		const side = (i / 34) % 2 ? 1 : -1;
		const hs = add(house(), pts[i].x - tg.z * (RW + 13) * side, pts[i].z + tg.x * (RW + 13) * side, -0.3);
		hs.rotation.y = Math.atan2(tg.x, tg.z);
	}
	for (let i = 0; i < NS; i += 14) {
		const tg = curve.getTangentAt(i / NS);
		for (const sd of [-1, 1]) {
			const pst = new T.Mesh(new T.BoxGeometry(0.25, 0.9, 0.25), M(0xf2f2f2));
			pst.position.set(pts[i].x - tg.z * (RW + 0.7) * sd, pts[i].y + 0.2, pts[i].z + tg.x * (RW + 0.7) * sd);
			scene.add(pst);
		}
	}
	for (let i = 0; i < 26; i++) {
		const a = (i / 26) * Math.PI * 2;
		const rr = 640 + Math.random() * 80;
		const m = new T.Mesh(new T.ConeGeometry(90 + Math.random() * 70, 140 + Math.random() * 140, 5), M(0xa093ad));
		m.position.set(Math.cos(a) * rr, -10, Math.sin(a) * rr);
		scene.add(m);
	}

	// --- собор ---
	const cath = new T.Group();
	const sand = M(0xdcc79e);
	const sand2 = M(0xcbb488);
	const terra = M(0xb5532f);
	const nave = new T.Mesh(new T.BoxGeometry(18, 16, 40), sand);
	nave.position.y = 8;
	const roof = new T.Mesh(new T.CylinderGeometry(11, 11, 40, 3), terra);
	roof.rotation.x = -Math.PI / 2;
	roof.position.y = 21.5;
	const tw1 = new T.Mesh(new T.BoxGeometry(7, 30, 7), sand2);
	tw1.position.set(-7, 15, 20);
	const tw2 = tw1.clone();
	tw2.position.x = 7;
	const sp1 = new T.Mesh(new T.ConeGeometry(4.6, 12, 4), terra);
	sp1.position.set(-7, 36, 20);
	sp1.rotation.y = Math.PI / 4;
	const sp2 = sp1.clone();
	sp2.position.x = 7;
	const dome = new T.Mesh(new T.SphereGeometry(7, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), terra);
	dome.position.set(0, 16, -12);
	const rose = new T.Mesh(new T.CircleGeometry(3.2, 12), new T.MeshBasicMaterial({ color: 0x2f4f7a }));
	rose.position.set(0, 11, 20.05);
	const door = new T.Mesh(new T.BoxGeometry(4, 7, 0.4), M(0x3a2a1e));
	door.position.set(0, 3.5, 20.1);
	cath.add(nave, roof, tw1, tw2, sp1, sp2, dome, rose, door);
	cath.position.set(end.x + tanEnd.x * 52, end.y - 0.4, end.z + tanEnd.z * 52);
	cath.rotation.y = Math.atan2(-tanEnd.x, -tanEnd.z);
	scene.add(cath);

	// --- машина ---
	const car = new T.Group();
	const body = new T.Mesh(new T.BoxGeometry(2.2, 0.8, 4.4), M(0xc0392b));
	body.position.y = 0.85;
	const cab = new T.Mesh(new T.BoxGeometry(1.9, 0.75, 2.2), M(0x22262e));
	cab.position.set(0, 1.6, -0.2);
	const hl = new T.Mesh(new T.BoxGeometry(1.8, 0.2, 0.1), new T.MeshBasicMaterial({ color: 0xfff4c0 }));
	hl.position.set(0, 0.9, 2.22);
	car.add(body, cab, hl);
	const wheels: { piv: T.Group; wm: T.Mesh; front: boolean }[] = [];
	for (const [wx, wz] of [[1.1, 1.4], [-1.1, 1.4], [1.1, -1.4], [-1.1, -1.4]]) {
		const piv = new T.Group();
		piv.position.set(wx, 0.45, wz);
		const wg = new T.CylinderGeometry(0.45, 0.45, 0.4, 8);
		wg.rotateZ(Math.PI / 2);
		const wm = new T.Mesh(wg, M(0x111111));
		piv.add(wm);
		car.add(piv);
		wheels.push({ piv, wm, front: wz > 0 });
	}
	car.rotation.order = 'YXZ';
	scene.add(car);

	let idx = 3;
	let x = pts[3].x;
	let z = pts[3].z;
	let hd = 0;
	let v = 0;
	let arrived = false;
	let hudT = 0;
	let full = 0;
	const resetCar = () => {
		const t0 = curve.getTangentAt(idx / NS);
		x = pts[idx].x;
		z = pts[idx].z;
		hd = Math.atan2(t0.x, t0.z);
		v = 0;
	};
	resetCar();
	h.reset = resetCar;
	h.onKey = (c) => {
		if (c === 'KeyR') resetCar();
	};
	const nearest = (wide: boolean) => {
		let bi = idx;
		let bd = 1e12;
		const lo = wide ? 0 : Math.max(0, idx - 30);
		const hi = wide ? NS : Math.min(NS, idx + 30);
		for (let i = lo; i <= hi; i += wide ? 2 : 1) {
			const dx = pts[i].x - x;
			const dz = pts[i].z - z;
			const d = dx * dx + dz * dz;
			if (d < bd) {
				bd = d;
				bi = i;
			}
		}
		idx = bi;
		return Math.sqrt(bd);
	};
	cam.position.set(x, hf(x, z) + 6, z - 10);

	loop(h, (dt) => {
		fit(cam);
		full += dt;
		const rd = nearest(full > 0.6 ? ((full = 0), true) : false);
		const onRoad = rd < RW + 0.6;
		const thr = k.KeyW || k.ArrowUp ? 1 : 0;
		const brk = k.KeyS || k.ArrowDown ? 1 : 0;
		const st = (k.KeyA || k.ArrowLeft ? 1 : 0) - (k.KeyD || k.ArrowRight ? 1 : 0);
		const maxV = onRoad ? 33 : 12;
		if (thr) v += (v < maxV ? 13 : 0) * dt;
		if (v > maxV) v -= (v - maxV) * 2.2 * dt;
		if (brk) {
			if (v > 0.5) v -= 26 * dt;
			else v = Math.max(-7, v - 7 * dt);
		}
		v *= 1 - (onRoad ? 0.22 : 0.9) * dt;
		const fx = Math.sin(hd);
		const fz = Math.cos(hd);
		const yF = hf(x + fx * 2, z + fz * 2);
		const yB = hf(x - fx * 2, z - fz * 2);
		const grade = (yF - yB) / 4;
		v -= 9.8 * grade * dt * 0.85;
		hd += st * 1.8 * Math.min(1, Math.abs(v) / 7) * (1 - Math.min(0.55, Math.abs(v) / 70)) * (v < 0 ? -1 : 1) * dt;
		x += Math.sin(hd) * v * dt;
		z += Math.cos(hd) * v * dt;
		x = Math.max(-S / 2 + 10, Math.min(S / 2 - 10, x));
		z = Math.max(-S / 2 + 10, Math.min(S / 2 - 10, z));
		const y = hf(x, z) + (onRoad ? 0.15 : 0);
		const rx = Math.cos(hd);
		const rz = -Math.sin(hd);
		const yL = hf(x + rx * 1.2, z + rz * 1.2);
		const yR = hf(x - rx * 1.2, z - rz * 1.2);
		car.position.set(x, y, z);
		car.rotation.y = hd;
		car.rotation.x = -Math.atan(grade);
		car.rotation.z = Math.atan((yL - yR) / 2.4);
		wheels.forEach((w) => {
			w.wm.rotation.x += (v * dt) / 0.45;
			if (w.front) w.piv.rotation.y = st * 0.4;
		});
		const fx2 = Math.sin(hd);
		const fz2 = Math.cos(hd);
		const want = new T.Vector3(x - fx2 * 10, y + 4.2, z - fz2 * 10);
		cam.position.lerp(want, 1 - Math.exp(-dt * 4));
		cam.position.y = Math.max(cam.position.y, hf(cam.position.x, cam.position.z) + 1.5);
		cam.lookAt(x + fx2 * 6, y + 1.6, z + fz2 * 6);
		r.render(scene, cam);
		const dist = Math.hypot(x - plaza.x, z - plaza.z);
		if (!arrived && dist < 22) {
			arrived = true;
			ui.hud.arrived = true;
		}
		hudT += dt;
		if (hudT > 0.15) {
			hudT = 0;
			ui.hud = { speed: Math.round(Math.abs(v) * 3.6), dist: Math.round(dist), road: onRoad, arrived: ui.hud.arrived || arrived };
		}
	});
}
