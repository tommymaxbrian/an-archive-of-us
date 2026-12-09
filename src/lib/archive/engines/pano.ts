/**
 * ПАНОРАМА 360° (история QUIET PLACES) — «пруд», чилл-место (просьба автора 2026-12-09).
 * Фон — панорама, склеенная из видео автора (content/panorama/pond → static/media/panorama/pond.jpg).
 * Поверх — нарисованная кодом жизнь в том же ночном свете: утки плавают (с отражением и следом на воде),
 * над водой пролетают цапли и стайки птиц, блик фонаря дрожит на воде, по воде ползёт туман.
 * Взгляд — как голова: положение курсора задаёт поворот (тащить не нужно), на телефоне — проведи пальцем.
 * Колёсико — приблизить. Звук (настоящий звук пруда + сверчки, листья, вода) включает Story через audio.
 */
import * as T from 'three';
import { ui } from '../state.svelte.ts';
import { panoramas } from '../data.ts';
import { type EngineHandle, disposeScene, loop, r3 } from './helpers.ts';

/** направление в панораме по доле ширины u (0..1): так текстура ложится на вывернутую сферу */
const dirU = (u: number) => ({ x: Math.cos(u * Math.PI * 2), z: Math.sin(u * Math.PI * 2) });
/** поворот камеры, чтобы смотреть на долю ширины u */
const yawU = (u: number) => {
	const d = dirU(u);
	return Math.atan2(-d.x, -d.z);
};

export function run(el: HTMLCanvasElement, h: EngineHandle) {
	const { r, fit } = r3(T, el, h, Math.min(2, window.devicePixelRatio || 1));
	const scene = new T.Scene();
	const cam = new T.PerspectiveCamera(62, 1, 0.1, 1200);
	cam.rotation.order = 'YXZ';
	const geo = new T.SphereGeometry(500, 64, 40);
	geo.scale(-1, 1, 1);
	const loader = new T.TextureLoader();
	const tex = panoramas.map((p) => {
		const t = loader.load(p.src);
		t.encoding = T.sRGBEncoding;
		t.anisotropy = Math.min(8, r.capabilities.getMaxAnisotropy());
		return t;
	});
	const mat = new T.MeshBasicMaterial({ map: tex[ui.place], depthWrite: false });
	const sphere = new T.Mesh(geo, mat);
	sphere.renderOrder = -1;
	scene.add(sphere);
	h.cl.push(() => {
		tex.forEach((t) => t.dispose());
		disposeScene(scene);
	});
	const rnd = (a: number, b: number) => a + Math.random() * (b - a);

	/* ---------- рисунки на canvas ---------- */
	const canvasTex = (w: number, hh: number, draw: (c: CanvasRenderingContext2D) => void) => {
		const cv = document.createElement('canvas');
		cv.width = w;
		cv.height = hh;
		draw(cv.getContext('2d')!);
		const t = new T.CanvasTexture(cv);
		t.encoding = T.sRGBEncoding;
		return t;
	};
	/** утка сбоку (смотрит вправо): тёмное тело с тёплыми бликами фонарей, голова, клюв; ночь — без ярких красок */
	const duckTex = (drake: boolean) =>
		canvasTex(128, 64, (c) => {
			c.translate(0, 4);
			// тело — вытянутая капля
			const body = c.createLinearGradient(0, 22, 0, 50);
			body.addColorStop(0, drake ? '#4a4236' : '#5a4630');
			body.addColorStop(0.55, drake ? '#2a251f' : '#3a2c1e');
			body.addColorStop(1, '#141210');
			c.fillStyle = body;
			c.beginPath();
			c.moveTo(14, 36);
			c.bezierCurveTo(16, 22, 50, 20, 82, 26);
			c.bezierCurveTo(96, 29, 100, 40, 94, 46);
			c.bezierCurveTo(80, 54, 30, 54, 18, 46);
			c.lineTo(8, 34);
			c.closePath();
			c.fill();
			// крыло и тёплый блик сверху
			c.strokeStyle = 'rgba(255,200,120,0.35)';
			c.lineWidth = 2;
			c.beginPath();
			c.moveTo(30, 28);
			c.quadraticCurveTo(58, 22, 80, 28);
			c.stroke();
			c.fillStyle = 'rgba(0,0,0,0.25)';
			c.beginPath();
			c.ellipse(52, 36, 22, 6, -0.08, 0, 6.3);
			c.fill();
			// шея и голова
			c.fillStyle = drake ? '#1c2a22' : '#4a3826';
			c.beginPath();
			c.moveTo(80, 30);
			c.quadraticCurveTo(84, 14, 92, 10);
			c.quadraticCurveTo(104, 8, 106, 16);
			c.quadraticCurveTo(104, 24, 94, 26);
			c.lineTo(92, 34);
			c.closePath();
			c.fill();
			if (drake) {
				c.fillStyle = 'rgba(230,220,200,0.55)';
				c.fillRect(84, 26, 9, 2);
			}
			c.fillStyle = 'rgba(255,210,140,0.35)';
			c.beginPath();
			c.ellipse(98, 12, 5, 2, -0.3, 0, 6.3);
			c.fill();
			// клюв
			c.fillStyle = drake ? '#8a7a2a' : '#7a5a2a';
			c.beginPath();
			c.moveTo(104, 15);
			c.lineTo(117, 18);
			c.lineTo(104, 21);
			c.closePath();
			c.fill();
			c.fillStyle = '#050505';
			c.beginPath();
			c.arc(99, 14, 1.4, 0, 6.3);
			c.fill();
		});
	/** силуэт птицы в полёте, кадр взмаха 0..2 (вверх, середина, вниз) */
	const birdTex = (f: number, heron: boolean) =>
		canvasTex(128, 64, (c) => {
			const cy = 32;
			const wy = [-22, -2, 16][f];
			c.fillStyle = heron ? '#2a2620' : '#1a1814';
			c.strokeStyle = c.fillStyle;
			// крылья — две изогнутые лопасти
			for (const s of [-1, 1]) {
				c.beginPath();
				c.moveTo(64, cy);
				c.quadraticCurveTo(64 + s * 22, cy + wy * 0.6 - 6, 64 + s * (heron ? 58 : 50), cy + wy);
				c.quadraticCurveTo(64 + s * 26, cy + wy * 0.4 + 4, 64 + s * 6, cy + 5);
				c.closePath();
				c.fill();
			}
			// тело; у цапли — длинная шея-изгиб и ноги назад
			c.beginPath();
			c.ellipse(64, cy + 2, heron ? 10 : 8, 4, 0, 0, 6.3);
			c.fill();
			c.lineWidth = 2.5;
			c.beginPath();
			c.moveTo(72, cy + 1);
			if (heron) c.quadraticCurveTo(80, cy - 2, 84, cy + 3);
			else c.lineTo(78, cy);
			c.stroke();
			if (heron) {
				c.lineWidth = 1.5;
				c.beginPath();
				c.moveTo(56, cy + 3);
				c.lineTo(36, cy + 6);
				c.stroke();
			}
			// тёплая подсветка снизу от фонарей
			c.fillStyle = 'rgba(255,190,110,0.18)';
			c.beginPath();
			c.ellipse(64, cy + 5, 12, 2, 0, 0, 6.3);
			c.fill();
		});
	const soft = (rgb: string) =>
		canvasTex(64, 64, (c) => {
			const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
			g.addColorStop(0, `rgba(${rgb},1)`);
			g.addColorStop(1, `rgba(${rgb},0)`);
			c.fillStyle = g;
			c.fillRect(0, 0, 64, 64);
		});
	const ringTex = canvasTex(128, 64, (c) => {
		c.strokeStyle = 'rgba(255,210,150,0.5)';
		c.lineWidth = 2;
		c.beginPath();
		c.ellipse(64, 32, 58, 26, 0, 0, 6.3);
		c.stroke();
	});
	const wakeTex = canvasTex(128, 64, (c) => {
		// «усы» следа за уткой: две расходящиеся дуги
		c.strokeStyle = 'rgba(255,210,150,0.45)';
		c.lineWidth = 2;
		for (const s of [-1, 1]) {
			c.beginPath();
			c.moveTo(120, 32);
			c.quadraticCurveTo(70, 32 + s * 6, 6, 32 + s * 26);
			c.stroke();
		}
	});

	/* ---------- жизнь у пруда (только для POND) ---------- */
	const life = new T.Group();
	scene.add(life);
	const EYE = 1.6; // глаза над водой, м
	const WATER = { u0: 0.3, u1: 0.74, r0: 9, r1: 26 };
	const duckT = [duckTex(true), duckTex(false)];
	const wakeM = new T.MeshBasicMaterial({ map: wakeTex, transparent: true, depthWrite: false, opacity: 0.5 });
	const ducks: { g: T.Group; ang: number; rad: number; va: number; vr: number; ph: number; wake: T.Mesh }[] = [];
	for (let i = 0; i < 6; i++) {
		const g = new T.Group();
		const m = new T.SpriteMaterial({ map: duckT[i % 3 === 0 ? 0 : 1], transparent: true, depthWrite: false });
		const sp = new T.Sprite(m);
		sp.scale.set(0.62, 0.31, 1);
		sp.position.y = 0.12;
		sp.center.set(0.5, 0.2);
		// отражение: та же утка вверх ногами, тусклая
		const rf = new T.Sprite(new T.SpriteMaterial({ map: m.map, transparent: true, depthWrite: false, opacity: 0.22 }));
		rf.scale.set(0.62, -0.25, 1);
		rf.center.set(0.5, 0.2);
		rf.position.y = 0.02;
		const wake = new T.Mesh(new T.PlaneGeometry(1.6, 0.8), wakeM);
		wake.rotation.x = -Math.PI / 2;
		wake.position.y = 0.01;
		g.add(rf, wake, sp);
		life.add(g);
		ducks.push({ g, ang: rnd(WATER.u0, WATER.u1), rad: rnd(WATER.r0, WATER.r1), va: rnd(-1, 1) * 0.0016, vr: rnd(-0.12, 0.12), ph: Math.random() * 6, wake });
	}
	// круги на воде (рыба плеснула, утка нырнула)
	const ringM = new T.MeshBasicMaterial({ map: ringTex, transparent: true, depthWrite: false, opacity: 0 });
	const rings = Array.from({ length: 4 }, () => {
		const m = new T.Mesh(new T.PlaneGeometry(1, 1), ringM.clone());
		m.rotation.x = -Math.PI / 2;
		life.add(m);
		return { m, t: rnd(0, 6) };
	});
	// блик фонаря беседки на воде дрожит; тёплые светлячки-отражения
	const glintT = soft('255,215,150');
	const glints = Array.from({ length: 5 }, (_, i) => {
		const sp = new T.Sprite(new T.SpriteMaterial({ map: glintT, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 0.3 }));
		const d = dirU(0.59);
		const rr = 30 - i * 3;
		sp.position.set(d.x * rr + rnd(-0.3, 0.3), -EYE + 0.02, d.z * rr + rnd(-0.3, 0.3));
		sp.scale.set(0.9, 0.25, 1);
		life.add(sp);
		return sp;
	});
	// туман над водой: несколько больших мягких пятен, медленно плывут
	const fogT = soft('190,170,140');
	const fogs = Array.from({ length: 7 }, () => {
		const sp = new T.Sprite(new T.SpriteMaterial({ map: fogT, transparent: true, depthWrite: false, opacity: rnd(0.04, 0.08) }));
		const u = rnd(0.28, 0.76);
		const d = dirU(u);
		const rr = rnd(18, 32);
		sp.position.set(d.x * rr, -EYE + 0.6, d.z * rr);
		sp.scale.set(rnd(14, 22), rnd(1.6, 2.6), 1);
		life.add(sp);
		return { sp, u, rr, v: rnd(-1, 1) * 0.0012 };
	});
	// птицы: цапля низко над водой, стайка повыше; появляются время от времени
	const birdFrames = [0, 1, 2].map((f) => birdTex(f, false));
	const heronFrames = [0, 1, 2].map((f) => birdTex(f, true));
	type Bird = { sp: T.Sprite; u: number; vu: number; rr: number; y: number; ph: number; fr: T.Texture[]; rate: number; wob: number };
	const birds: Bird[] = [];
	let nextFlock = 4;
	const flock = () => {
		const heron = Math.random() < 0.4;
		const n = heron ? 1 : 3 + ((Math.random() * 5) | 0);
		const dir = Math.random() < 0.5 ? 1 : -1;
		const u = dir > 0 ? 0.22 : 0.82;
		const rr = heron ? rnd(22, 34) : rnd(40, 70);
		const y = heron ? rnd(1.5, 4) : rnd(9, 18);
		for (let i = 0; i < n; i++) {
			const fr = heron ? heronFrames : birdFrames;
			const sp = new T.Sprite(new T.SpriteMaterial({ map: fr[0], transparent: true, depthWrite: false }));
			const s = heron ? 1.7 : 0.75;
			sp.scale.set(dir > 0 ? s : -s, s / 2, 1);
			life.add(sp);
			// клин: каждая следующая — чуть позади и в стороне
			birds.push({ sp, u: u - dir * i * 0.008, vu: dir * (heron ? 0.0085 : 0.012) * rnd(0.9, 1.1), rr: rr + i * rnd(-1.5, 1.5), y: y + i * rnd(-0.6, 0.6), ph: Math.random() * 3, fr, rate: heron ? 2.2 : 5.5, wob: rnd(0.2, 0.5) });
		}
	};

	/* ---------- взгляд ---------- */
	let yaw = yawU(0.56);
	let pitch = -0.04;
	let ty = yaw;
	let tp = pitch;
	let fov = 62;
	let cur = -1;
	const PMAX = 0.26;
	let drag: { x: number; y: number } | null = null;
	const mv = (e: PointerEvent) => {
		if (e.pointerType === 'touch') {
			if (!drag) return;
			ty += ((e.clientX - drag.x) / el.clientWidth) * 2.2;
			tp = Math.max(-PMAX, Math.min(PMAX, tp + ((e.clientY - drag.y) / el.clientHeight) * 1.2));
			drag = { x: e.clientX, y: e.clientY };
			return;
		}
		// мышь: просто веди — без нажатия; полный круг на ширину экрана
		const b = el.getBoundingClientRect();
		const mx = (e.clientX - b.left) / b.width;
		const my = (e.clientY - b.top) / b.height;
		ty = yawU(0.56) - (mx - 0.5) * Math.PI * 2.1;
		tp = Math.max(-PMAX, Math.min(PMAX, (0.5 - my) * 0.7 - 0.04));
	};
	const down = (e: PointerEvent) => {
		if (e.pointerType === 'touch') drag = { x: e.clientX, y: e.clientY };
	};
	const up = () => (drag = null);
	const wheel = (e: WheelEvent) => {
		e.preventDefault();
		fov = Math.max(34, Math.min(75, fov + e.deltaY * 0.03));
	};
	el.addEventListener('pointermove', mv);
	el.addEventListener('pointerdown', down);
	el.addEventListener('pointerup', up);
	el.addEventListener('pointercancel', up);
	el.addEventListener('wheel', wheel, { passive: false });
	el.style.touchAction = 'none';
	h.cl.push(() => {
		el.removeEventListener('pointermove', mv);
		el.removeEventListener('pointerdown', down);
		el.removeEventListener('pointerup', up);
		el.removeEventListener('pointercancel', up);
		el.removeEventListener('wheel', wheel);
	});

	loop(h, (dt, t) => {
		fit(cam);
		const pl = ui.place;
		if (pl !== cur) {
			cur = pl;
			mat.map = tex[pl];
			mat.needsUpdate = true;
		}
		life.visible = panoramas[pl]?.label === 'POND';
		const k = 1 - Math.exp(-dt * 3);
		yaw += (ty - yaw) * k;
		pitch += (tp - pitch) * k;
		cam.rotation.y = yaw + Math.sin(t * 0.5) * 0.008;
		cam.rotation.x = pitch + Math.sin(t * 0.8) * 0.004;
		if (Math.abs(cam.fov - fov) > 0.05) {
			cam.fov += (fov - cam.fov) * k;
			cam.updateProjectionMatrix();
		}
		if (life.visible) {
			// утки: медленно плывут, покачиваются, разворачиваются у краёв воды
			for (const d of ducks) {
				d.ang += d.va * dt * 10;
				d.rad += d.vr * dt;
				if (d.ang < WATER.u0 || d.ang > WATER.u1) d.va = -d.va;
				if (d.rad < WATER.r0 || d.rad > WATER.r1) d.vr = -d.vr;
				if (Math.random() < dt * 0.05) d.va = rnd(-1, 1) * 0.0016;
				d.ang = Math.max(WATER.u0, Math.min(WATER.u1, d.ang));
				d.rad = Math.max(WATER.r0, Math.min(WATER.r1, d.rad));
				const p = dirU(d.ang);
				d.g.position.set(p.x * d.rad, -EYE + Math.sin(t * 1.3 + d.ph) * 0.015, p.z * d.rad);
				// куда плывёт утка относительно взгляда: влево/вправо — отражаем рисунок
				const vx = -Math.sin(d.ang * Math.PI * 2) * d.va + Math.cos(d.ang * Math.PI * 2) * d.vr * 0.001;
				const vz = Math.cos(d.ang * Math.PI * 2) * d.va + Math.sin(d.ang * Math.PI * 2) * d.vr * 0.001;
				const right = vx * Math.cos(yaw) - vz * Math.sin(yaw) > 0;
				const [rf, , sp] = d.g.children as T.Sprite[];
				const sx = right ? 0.62 : -0.62;
				sp.scale.x = sx;
				rf.scale.x = sx;
				sp.material.rotation = Math.sin(t * 1.1 + d.ph) * 0.03;
				d.wake.rotation.z = Math.atan2(vz, vx);
				(d.wake.material as T.MeshBasicMaterial).opacity = 0.35 + 0.15 * Math.sin(t * 2 + d.ph);
			}
			for (const rg of rings) {
				rg.t += dt;
				const q = rg.t / 3.5;
				if (q > 1) {
					rg.t = -rnd(1, 6);
					const p = dirU(rnd(WATER.u0, WATER.u1));
					const rr = rnd(WATER.r0, WATER.r1 + 6);
					rg.m.position.set(p.x * rr, -EYE + 0.01, p.z * rr);
				}
				const s = 0.2 + Math.max(0, q) * 2.2;
				rg.m.scale.set(s, s, s);
				(rg.m.material as T.MeshBasicMaterial).opacity = q > 0 ? (1 - q) * 0.6 : 0;
			}
			glints.forEach((g, i) => (g.material.opacity = 0.15 + 0.25 * Math.abs(Math.sin(t * (1.7 + i * 0.6) + i))));
			for (const f of fogs) {
				f.u += f.v * dt;
				const p = dirU(f.u);
				f.sp.position.x = p.x * f.rr;
				f.sp.position.z = p.z * f.rr;
			}
			nextFlock -= dt;
			if (nextFlock < 0) {
				nextFlock = rnd(9, 20);
				flock();
			}
			for (let i = birds.length - 1; i >= 0; i--) {
				const b = birds[i];
				b.u += b.vu * dt;
				const p = dirU(b.u);
				b.sp.position.set(p.x * b.rr, b.y + Math.sin(t * 1.5 + b.ph) * b.wob, p.z * b.rr);
				const fi = Math.floor((t * b.rate + b.ph) % 4);
				b.sp.material.map = b.fr[[0, 1, 2, 1][fi]];
				if (b.u < 0.15 || b.u > 0.9) {
					life.remove(b.sp);
					b.sp.material.dispose();
					birds.splice(i, 1);
				}
			}
		}
		r.render(scene, cam);
	});
}
