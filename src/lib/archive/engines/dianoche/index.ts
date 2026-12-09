/**
 * DIA NOCHE: LAST CALL — движок (three.js, вид от первого лица).
 * Правила — в #lib/games/dia-noche/logic.svelte.ts; здесь: сцена, ходьба и столкновения,
 * «на что смотрю» и E, поведение людей (бармен, пятеро друзей, ~12 гостей бара), Лиза идёт за игроком,
 * Лукас приходит позже и сам подходит в финале; опьянение (качка, занос, вязкий поворот)
 * и «трава» (цвета, шлейф, замедление), падение в конце.
 * Картинка — чистая, со сглаживанием, до ~720 строк (стиль GTA III / Vice City, без пикселизации).
 */
import * as T from 'three';
import { audio, audioState } from '#lib/audio/audio.svelte.ts';
import { media } from '#lib/utils/media.ts';
import { bridge } from '#lib/games/dia-noche/bridge.ts';
import { CFG } from '#lib/games/dia-noche/config.ts';
import { breakThing, choose, game, interact, lizaArrived, nearLighter, pause, promptFor, resume, setArea, shout, showEnding, think, tick } from '#lib/games/dia-noche/logic.svelte.ts';
import { type EngineHandle, disposeScene, keys, loop } from '../helpers.ts';
import { type Look, type Person, addBottle, addCigarette, addGlass, makePerson } from './people.ts';
import { type FX, makePost } from './post.ts';
import { PLACES, areaAt, buildWorld, type Col } from './world.ts';

const PHOTO = 'media/characters/dia-noche/';
const TEST = typeof location !== 'undefined' && location.search.includes('dntest');

/**
 * Внешность: пятеро друзей (лица — фото; точки глаз и рта — доли картинки, по ним фото ставится на голову),
 * бармен и гости бара (простые лица, разные фигуры, одежда, причёски).
 */
const LOOKS: Record<string, Look> = {
	bartender: { skin: '#d9a888', hair: '#151515', top: '#141414', pants: '#222226', style: 'bun', apron: '#3a1a14', sleeves: 'short', beard: true, w: 1.05 },
	yarik: { skin: '#e3b9a0', hair: '#5a4636', top: '#15161a', pants: '#2a2c33', style: 'slick', sleeves: 'long', photo: { src: PHOTO + 'yarik.jpg', eyeL: [0.394, 0.488], eyeR: [0.694, 0.491], mouth: [0.544, 0.688] } },
	masha: { skin: '#efc3aa', hair: '#e8b088', top: '#ececec', jacket: '#18181c', pants: '#151518', style: 'bob', female: true, photo: { src: PHOTO + 'masha.jpg', eyeL: [0.372, 0.532], eyeR: [0.563, 0.493], mouth: [0.498, 0.689] } },
	artur: { skin: '#d9b49a', hair: '#2a2220', top: '#3a2630', pants: '#23232b', style: 'short', sleeves: 'long', photo: { src: PHOTO + 'arturchik.jpg', eyeL: [0.379, 0.488], eyeR: [0.610, 0.475], mouth: [0.455, 0.691] } },
	liza: { skin: '#eec6b0', hair: '#3b2a22', top: '#121212', pants: '#2d3550', style: 'long', female: true, glassesOnHead: true, sleeves: 'long', photo: { src: PHOTO + 'liza.jpg', eyeL: [0.257, 0.513], eyeR: [0.634, 0.500], mouth: [0.464, 0.811] } },
	lucas: { skin: '#c99a78', hair: '#151515', top: '#e8e8e8', pants: '#3a4a68', style: 'cap', h: 1.03, photo: { src: PHOTO + 'lucas.jpg', eyeL: [0.426, 0.394], eyeR: [0.807, 0.420], mouth: [0.570, 0.661] } },
	dj: { skin: '#c49a7a', hair: '#1a1a1a', top: '#2a2a3a', pants: '#1a1a22', style: 'bald', headphones: true, beard: true },
	crowd1: { skin: '#e8c0a0', hair: '#c89a5a', top: '#3a6a8a', pants: '#2a2a2a', style: 'long', female: true, h: 0.96 },
	crowd2: { skin: '#b88a6a', hair: '#151515', top: '#8a8a3a', pants: '#2a2a3a', style: 'short', belly: 1.25, w: 1.1 },
	crowd3: { skin: '#f0c8b0', hair: '#7a3a1a', top: '#d8d0c0', jacket: '#6a2a2a', pants: '#20202a', style: 'curly', female: true },
	crowd4: { skin: '#8a5a3a', hair: '#0a0a0a', top: '#e8e8e8', pants: '#4a4a52', style: 'bald', beard: true, h: 1.06, w: 1.08 },
	crowd5: { skin: '#e0b090', hair: '#2a2a2a', top: '#1e6a5a', pants: '#2a2a4a', style: 'cap', h: 0.95 },
	crowd6: { skin: '#e8b898', hair: '#e8d090', top: '#e83a8a', pants: '#1a1a2a', style: 'bob', female: true },
	crowd7: { skin: '#d8a888', hair: '#3a2a1a', top: '#4a4a8a', pants: '#2a2a2a', style: 'slick', sleeves: 'long', h: 1.04 },
	crowd8: { skin: '#f0d0b8', hair: '#a85a2a', top: '#f0e0a0', pants: '#3a5a8a', style: 'bun', female: true, h: 0.94 },
	crowd9: { skin: '#c89070', hair: '#1a1a1a', top: '#8a2a2a', pants: '#1a1a1a', style: 'short', w: 0.95 },
	crowd10: { skin: '#e8c4a8', hair: '#5a3a2a', top: '#2a2a2a', jacket: '#7a6a4a', pants: '#2a3a4a', style: 'short', beard: true, belly: 1.15 },
	crowd11: { skin: '#f2d0b8', hair: '#151515', top: '#5a2a6a', pants: '#151515', style: 'long', female: true },
	crowd13: { skin: '#e0b8a0', hair: '#4a3a2a', top: '#3a8a4a', pants: '#3a3a3a', style: 'slick', sleeves: 'short' }
};

interface NPC {
	id: string;
	/** что открывает E (у гостей — свой id, у друзей — имя) */
	act: string;
	p: Person;
	mark: T.Mesh;
	r: number;
}

export function run(el: HTMLCanvasElement, h: EngineHandle) {
	/* ---------- рендер ---------- */
	const r = new T.WebGLRenderer({ canvas: el, antialias: false, powerPreference: 'high-performance' });
	h.cl.push(() => {
		r.dispose();
		try {
			r.forceContextLoss();
		} catch {
			/* уже потерян */
		}
	});
	const scene = new T.Scene();
	h.cl.push(() => disposeScene(scene));
	scene.background = new T.Color('#0d0b22');
	scene.fog = new T.Fog('#120d26', 18, 60);
	const cam = new T.PerspectiveCamera(70, 1, 0.05, 140);
	cam.rotation.order = 'YXZ';
	scene.add(cam);
	let cw = 0;
	let ch = 0;
	const fit = () => {
		const w = el.clientWidth || 800;
		const hh = el.clientHeight || 500;
		if (w === cw && hh === ch) return;
		cw = w;
		ch = hh;
		// чёткая картинка: родное разрешение экрана, но не больше ~720 строк (держим скорость)
		// в автотестах (?dntest, 3D рисуется без видеокарты) — 300 строк, чтобы тесты шли быстрее
		r.setPixelRatio(Math.min(window.devicePixelRatio || 1, (TEST ? 300 : 720) / hh));
		r.setSize(w, hh, false);
		cam.aspect = w / hh;
		cam.updateProjectionMatrix();
	};
	const post = makePost(r);
	h.cl.push(post.dispose);

	const world = buildWorld(scene);
	const cols: Col[] = world.cols;

	/* ---------- люди ---------- */
	const npcs: NPC[] = [];
	const markMat = new T.MeshBasicMaterial({ color: '#e4ff3a' });
	const add = (id: string, x: number, z: number, rot: number, pose: Person['pose'], seat = 0.46, act = id) => {
		const p = makePerson(LOOKS[id], media);
		p.g.position.set(x, 0, z);
		p.g.rotation.y = rot;
		p.pose = pose;
		p.seat = seat;
		scene.add(p.g);
		const mark = new T.Mesh(new T.OctahedronGeometry(0.09, 0), markMat);
		mark.visible = false;
		scene.add(mark);
		const n: NPC = { id, act, p, mark, r: 0.3 };
		npcs.push(n);
		return n;
	};
	const towards = (x: number, z: number, tx: number, tz: number) => Math.atan2(tx - x, tz - z);
	const E = Math.PI / 2;
	const bartender = add('bartender', 7.25, 2.5, E, 'tend');
	const yarik = add('yarik', 4.55, 11.35, towards(4.55, 11.35, 6.1, 13.3), 'smoke');
	addCigarette(yarik.p);
	const masha = add('masha', 10.0, 9.62, Math.PI, 'sit', 0.43);
	addGlass(masha.p, '#b02040');
	const artur = add('artur', 2.0, 7.92, 0, 'foos');
	const liza = add('liza', 8.92, 3.5, -E + 1.25, 'sit', 0.73);
	addGlass(liza.p, '#c02040');
	const lucas = add('lucas', PLACES.lucasEnter.x, PLACES.lucasEnter.z, -E, 'walk');
	addBottle(lucas.p, '#3a6a2a');
	lucas.p.g.visible = false;
	add('dj', 12.45, 5.4, -E, 'dj');
	// гости бара (12): у стойки, на диванах, у автомата, танцуют, болтают, на террасе, один ходит
	const crowd = (id: string, x: number, z: number, rot: number, pose: Person['pose'], seat = 0.46) => add(id, x, z, rot, pose, seat);
	addGlass(crowd('crowd1', 8.92, 0.8, -E, 'drink', 0.73).p);
	crowd('crowd2', 8.92, 1.7, -E + 0.4, 'sitTalk', 0.73);
	crowd('crowd3', 10.2, 0.62, 0.15, 'sitTalk', 0.43);
	addBottle(crowd('crowd4', 11.4, 0.62, -0.2, 'drink', 0.43).p);
	crowd('crowd5', 11.95, 1.55, E, 'arcade');
	crowd('crowd6', 9.6, 6.5, 0.4, 'dance');
	addGlass(crowd('crowd7', 10.25, 4.7, towards(10.25, 4.7, 10.75, 5.35), 'talk').p, '#e8a02a');
	addGlass(crowd('crowd8', 10.75, 5.35, towards(10.75, 5.35, 10.25, 4.7), 'drink').p, '#d8d0a0');
	crowd('crowd9', 2.0, 9.15, Math.PI, 'foos');
	addGlass(crowd('crowd10', 11.35, 13.55, towards(11.35, 13.55, 11.95, 13.95), 'drink').p);
	crowd('crowd11', 11.95, 13.95, towards(11.95, 13.95, 11.35, 13.55), 'talk');
	const walker = crowd('crowd13', 9.5, 3.4, 0, 'walk');
	addGlass(walker.p);

	/* ---------- то, что в руках ---------- */
	const hand = new T.Group();
	hand.position.set(0.3, -0.32, -0.6);
	cam.add(hand);
	const handMat = (c: string, o = 1) => new T.MeshBasicMaterial({ color: c, depthTest: false, transparent: o < 1, opacity: o });
	const handMesh = (g: T.BufferGeometry, m: T.Material) => {
		const o = new T.Mesh(g, m);
		o.renderOrder = 10;
		o.visible = false;
		hand.add(o);
		return o;
	};
	const hVinyl = handMesh(new T.CylinderGeometry(0.15, 0.15, 0.01, 24), handMat('#111'));
	hVinyl.rotation.set(1.2, 0, 0.3);
	const hLabel = new T.Mesh(new T.CylinderGeometry(0.05, 0.05, 0.012, 16), handMat('#ff8a2a'));
	hLabel.renderOrder = 11;
	hVinyl.add(hLabel);
	const hGlasses = [0, 1, 2, 3].map((i) => {
		const g = handMesh(new T.CylinderGeometry(0.035, 0.028, 0.11, 14), handMat('#9ab8d8', 0.7));
		g.position.set(-0.05 + (i % 2) * 0.075, (i > 1 ? 0.11 : 0) - 0.02, 0);
		return g;
	});
	const hLighter = handMesh(new T.CylinderGeometry(0.016, 0.016, 0.07, 10), handMat('#ff3a2a'));
	const hGlass = handMesh(new T.CylinderGeometry(0.035, 0.028, 0.11, 14), handMat('#e8b04a', 0.85));
	const sipGlass = handMesh(new T.CylinderGeometry(0.045, 0.036, 0.14, 16), handMat('#e8b04a', 0.85));

	/* ---------- игрок ---------- */
	const pl = { x: PLACES.start.x, z: PLACES.start.z, yaw: 0, pitch: 0.02, ty: 0, tp: 0.02, vx: 0, vz: 0, step: 0, bob: 0 };
	const START = { ...pl };
	const k = keys(el, h);
	const crumbs: { x: number; z: number }[] = [];

	/** Круг против прямоугольников: выталкиваем наружу */
	const collide = (o: { x: number; z: number }, rad: number, withNpc: boolean) => {
		for (let it = 0; it < 2; it++) {
			for (const c of cols) {
				const cx = Math.max(c.x0, Math.min(o.x, c.x1));
				const cz = Math.max(c.z0, Math.min(o.z, c.z1));
				const dx = o.x - cx;
				const dz = o.z - cz;
				const d2 = dx * dx + dz * dz;
				if (d2 >= rad * rad) continue;
				if (d2 > 1e-9) {
					const d = Math.sqrt(d2);
					o.x += (dx / d) * (rad - d);
					o.z += (dz / d) * (rad - d);
				} else {
					// центр внутри — выталкиваем по самой короткой стороне
					const opts = [o.x - c.x0, c.x1 - o.x, o.z - c.z0, c.z1 - o.z];
					const m = Math.min(...opts);
					if (m === opts[0]) o.x = c.x0 - rad;
					else if (m === opts[1]) o.x = c.x1 + rad;
					else if (m === opts[2]) o.z = c.z0 - rad;
					else o.z = c.z1 + rad;
				}
			}
			if (withNpc)
				for (const n of npcs) {
					if (!n.p.g.visible) continue;
					const dx = o.x - n.p.g.position.x;
					const dz = o.z - n.p.g.position.z;
					const d = Math.hypot(dx, dz);
					const min = rad + n.r;
					if (d < min && d > 1e-6) {
						o.x += (dx / d) * (min - d);
						o.z += (dz / d) * (min - d);
					}
				}
		}
	};
	/** Свободна ли точка (никаких столкновений) */
	const free = (x: number, z: number, rad: number) => {
		const o = { x, z };
		collide(o, rad, false);
		return Math.hypot(o.x - x, o.z - z) < 1e-3;
	};

	/** Видно ли точку (нет стены между глазом и целью) — проверка по плану сверху */
	const sees = (ax: number, az: number, bx: number, bz: number) => {
		const dx = bx - ax;
		const dz = bz - az;
		for (const c of cols) {
			if (!c.wall) continue;
			let t0 = 0;
			let t1 = 1;
			for (const [p, d, lo, hi] of [
				[ax, dx, c.x0, c.x1],
				[az, dz, c.z0, c.z1]
			]) {
				if (Math.abs(d) < 1e-9) {
					if (p < lo || p > hi) {
						t0 = 2;
						break;
					}
				} else {
					let a = (lo - p) / d;
					let b = (hi - p) / d;
					if (a > b) [a, b] = [b, a];
					t0 = Math.max(t0, a);
					t1 = Math.min(t1, b);
				}
			}
			if (t0 <= t1 && t0 < 0.97) return false;
		}
		return true;
	};

	/* ---------- ввод: мышь (захват), клавиши, касание ---------- */
	let locked = false;
	let quietUnlock = false;
	const requestLock = () => {
		if (locked || !el.requestPointerLock) return;
		try {
			const p = el.requestPointerLock() as unknown as Promise<void> | undefined;
			p?.catch?.(() => {});
		} catch {
			/* захват недоступен — работает обзор перетаскиванием */
		}
	};
	const onLock = () => {
		locked = document.pointerLockElement === el;
		if (!locked && !quietUnlock && (game.mode === 'play' || game.mode === 'dialog')) pause();
		quietUnlock = false;
	};
	const onLockErr = () => {};
	document.addEventListener('pointerlockchange', onLock);
	document.addEventListener('pointerlockerror', onLockErr);
	const onMove = (e: MouseEvent) => {
		if (!locked || game.mode !== 'play') return;
		pl.ty -= e.movementX * 0.0022;
		pl.tp = Math.max(-1.3, Math.min(1.3, pl.tp - e.movementY * 0.0022));
	};
	document.addEventListener('mousemove', onMove);
	h.cl.push(() => {
		document.removeEventListener('pointerlockchange', onLock);
		document.removeEventListener('pointerlockerror', onLockErr);
		document.removeEventListener('mousemove', onMove);
		if (document.pointerLockElement === el) {
			quietUnlock = true;
			document.exitPointerLock?.();
		}
	});

	let target = '';
	const doInteract = () => {
		if (game.mode === 'play' && target) interact(target);
	};
	const dialogMove = (d: number) => {
		const D = game.dialog;
		if (!D || !D.choices.length) return;
		D.sel = (D.sel + d + D.choices.length) % D.choices.length;
	};
	h.onKey = (code) => {
		if (game.mode === 'play') {
			if (code === 'KeyE') doInteract();
			else if (code === 'KeyQ') shout();
			else if (code === 'Escape') pause();
		} else if (game.mode === 'dialog') {
			const n = /^Digit([1-9])$/.exec(code);
			if (n) choose(Number(n[1]) - 1);
			else if (code === 'KeyE' || code === 'Enter' || code === 'Space') choose(game.dialog?.sel ?? 0);
			else if (code === 'ArrowDown' || code === 'KeyS') dialogMove(1);
			else if (code === 'ArrowUp' || code === 'KeyW') dialogMove(-1);
			else if (code === 'Escape') pause();
		} else if (game.mode === 'pause' && code === 'Escape') {
			// второй Esc (фокус на холсте) — обратно в игру
			resume();
			requestLock();
		}
	};
	const onWheel = (e: WheelEvent) => {
		if (game.mode !== 'dialog') return;
		e.preventDefault();
		dialogMove(e.deltaY > 0 ? 1 : -1);
	};
	el.addEventListener('wheel', onWheel, { passive: false });
	// клик: захватить мышь; в захвате — «действие» / выбор в диалоге
	let drag: { id: number; x: number; y: number } | null = null;
	const stick = { x: 0, y: 0, id: -1, ox: 0, oy: 0 };
	// где курсор (без захвата): у края экрана камера продолжает поворачиваться сама
	const hover = { x: 0.5, on: false };
	const onLeave = () => (hover.on = false);
	el.addEventListener('pointerleave', onLeave);
	h.cl.push(() => el.removeEventListener('pointerleave', onLeave));
	const onDown = (e: PointerEvent) => {
		if (game.mode === 'title' || game.mode === 'ending' || game.mode === 'blackout' || game.mode === 'pause') return;
		if (e.pointerType === 'touch') {
			const rc = el.getBoundingClientRect();
			if (e.clientX - rc.left < rc.width * 0.45 && stick.id < 0) {
				stick.id = e.pointerId;
				stick.ox = e.clientX;
				stick.oy = e.clientY;
			} else drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
			return;
		}
		if (locked) {
			if (game.mode === 'play') doInteract();
			else if (game.mode === 'dialog') choose(game.dialog?.sel ?? 0);
			return;
		}
		requestLock();
		drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
	};
	const onPMove = (e: PointerEvent) => {
		if (e.pointerId === stick.id) {
			stick.x = Math.max(-1, Math.min(1, (e.clientX - stick.ox) / 50));
			stick.y = Math.max(-1, Math.min(1, (e.clientY - stick.oy) / 50));
		} else if (e.pointerType === 'mouse' && !locked && !drag && game.mode === 'play') {
			// просьба автора: обзор просто движением мыши, без зажатия и «перетаскивания»
			pl.ty -= e.movementX * 0.0035;
			pl.tp = Math.max(-1.3, Math.min(1.3, pl.tp - e.movementY * 0.0035));
			const rc = el.getBoundingClientRect();
			hover.x = (e.clientX - rc.left) / rc.width;
			hover.on = true;
		} else if (drag && drag.id === e.pointerId && !locked && game.mode === 'play') {
			const s = e.pointerType === 'touch' ? 0.006 : 0.004;
			pl.ty -= (e.clientX - drag.x) * s;
			pl.tp = Math.max(-1.3, Math.min(1.3, pl.tp - (e.clientY - drag.y) * s));
			drag.x = e.clientX;
			drag.y = e.clientY;
		}
	};
	const onUp = (e: PointerEvent) => {
		if (e.pointerId === stick.id) {
			stick.id = -1;
			stick.x = stick.y = 0;
		}
		if (drag?.id === e.pointerId) drag = null;
	};
	el.addEventListener('pointerdown', onDown);
	el.addEventListener('pointermove', onPMove);
	el.addEventListener('pointerup', onUp);
	el.addEventListener('pointercancel', onUp);
	h.cl.push(() => {
		el.removeEventListener('wheel', onWheel);
		el.removeEventListener('pointerdown', onDown);
		el.removeEventListener('pointermove', onPMove);
		el.removeEventListener('pointerup', onUp);
		el.removeEventListener('pointercancel', onUp);
	});
	bridge.lock = () => {
		requestLock();
		el.focus();
	};
	bridge.interact = doInteract;
	bridge.focus = () => el.focus();
	h.cl.push(() => {
		bridge.lock = bridge.interact = bridge.focus = () => {};
	});
	// для автотестов: ?dntest — телепорт, взгляд на точку, позиции людей и мест
	if (TEST)
		(window as unknown as Record<string, unknown>).__dianoche = {
			tp: (x: number, z: number, yaw: number, pitch = 0) => Object.assign(pl, { x, z, yaw, ty: yaw, pitch, tp: pitch, vx: 0, vz: 0 }),
			/** встать в (x, z) и смотреть на точку (tx, ty, tz) */
			look: (x: number, z: number, tx: number, ty: number, tz: number) => {
				const yaw = Math.atan2(-(tx - x), -(tz - z));
				const pitch = Math.atan2(ty - CFG.move.eye, Math.hypot(tx - x, tz - z));
				Object.assign(pl, { x, z, yaw, ty: yaw, pitch, tp: pitch, vx: 0, vz: 0 });
			},
			game,
			places: PLACES,
			me: () => ({ x: pl.x, z: pl.z, yaw: pl.yaw }),
			pos: (id: string) => {
				const n = npcs.find((q) => q.id === id);
				return n ? { x: n.p.g.position.x, z: n.p.g.position.z, rot: n.p.g.rotation.y, pose: n.p.pose, visible: n.p.g.visible, head: n.p.head.getWorldPosition(new T.Vector3()).toArray() } : null;
			},
			npcCount: () => npcs.filter((n) => n.id.startsWith('crowd')).length,
			/** переставить человека (для тестов и снимков) */
			place: (id: string, x: number, z: number) => npcs.find((q) => q.id === id)?.p.g.position.set(x, 0, z)
		};

	/* ---------- состояние мира, которое зависит от правил ---------- */
	const picked = new Set<string>();
	const shards: T.Object3D[] = [];
	let lastDishes = 0;
	let lastT = 0;
	let lastSips = 0;
	let sipT = 0;
	let lucasWalk = 0;
	let lizaHome = 'stool';
	let lizaWander = 0;
	let lizaPause = 0;
	let lagNext = 0;
	let blackT = 0;
	let focusLoss = 0;
	let focusNext = 10;
	let ambNext = 0;
	let walkI = 0;
	let walkPause = 0;
	const lizaPath: [number, number][] = [
		[9.5, 4.0],
		[6.8, 6.6],
		[8.6, 8.0],
		[9.8, 2.0]
	];
	// маршрут гостя, который ходит между стойкой и террасой (по свободным проходам)
	const walkPath: [number, number][] = [
		[9.5, 3.4],
		[9.3, 6.0],
		[6.6, 8.2],
		[6.1, 9.6],
		[6.1, 11.0],
		[7.0, 12.9],
		[6.1, 11.0],
		[6.1, 9.6],
		[6.6, 8.2],
		[9.3, 6.0]
	];

	const resetWorld = () => {
		Object.assign(pl, START);
		picked.clear();
		lastDishes = 0;
		lastSips = 0;
		blackT = 0;
		crumbs.length = 0;
		world.breakables.forEach((b) => (b.obj.visible = true));
		shards.forEach((s) => {
			scene.remove(s);
			(s as T.Mesh).geometry.dispose();
		});
		shards.length = 0;
		lucas.p.g.visible = false;
		lucas.p.g.position.set(PLACES.lucasEnter.x, 0, PLACES.lucasEnter.z);
		lucasWalk = 0;
		liza.p.g.position.set(8.92, 0, 3.5);
		liza.p.g.rotation.y = -E + 1.25;
		lizaHome = 'stool';
		lizaWander = 0;
		yarik.p.pose = 'smoke';
	};

	/** Видимость предметов по флагам правил */
	const syncProps = () => {
		const f = game.f;
		for (const s of world.spots) {
			if (!s.obj) continue;
			if (s.id === 'vinyl') s.obj.visible = !(game.carry === 'vinyl' || f.vinylFixed);
			else if (s.id === 'hook') s.obj.visible = f.vinylFixed;
			else if (s.id === 'lighter') s.obj.visible = !(game.carry === 'lighter' || f.lighterFound);
			else if (s.id === 'toiletGlass') s.obj.visible = !(game.carry === 'glass' || f.glassDone);
			else if (s.id === 'mystery') s.obj.visible = !f.mysteryDrunk;
			else if (s.id.startsWith('glass')) s.obj.visible = !picked.has(s.id);
		}
		world.ghost.visible = game.carry === 'vinyl';
		hVinyl.visible = game.carry === 'vinyl';
		hLighter.visible = game.carry === 'lighter';
		hGlass.visible = game.carry === 'glass';
		hGlasses.forEach((g, i) => (g.visible = game.carry === 'dishes' && i < game.dishes));
	};

	const spotEnabled = (id: string, obj?: T.Object3D) => {
		if (id === 'hook') return game.carry === 'vinyl';
		if (obj) return obj.visible;
		return true;
	};

	const shatter = (x: number, z: number) => {
		for (let i = 0; i < 7; i++) {
			const s = new T.Mesh(new T.TetrahedronGeometry(0.025, 0), new T.MeshPhongMaterial({ color: '#9ab8d8', shininess: 90 }));
			s.position.set(x + (Math.random() - 0.5) * 0.6, 0.01, z + (Math.random() - 0.5) * 0.6);
			s.rotation.set(Math.random() * 3, Math.random() * 3, 0);
			scene.add(s);
			shards.push(s);
		}
	};

	/* ---------- поведение людей ---------- */
	const tmp = new T.Vector3();
	const walkTo = (n: NPC, x: number, z: number, speed: number, dt: number) => {
		const g = n.p.g.position;
		const dx = x - g.x;
		const dz = z - g.z;
		const d = Math.hypot(dx, dz);
		if (d < 0.05) return true;
		const s = Math.min(d, speed * dt);
		g.x += (dx / d) * s;
		g.z += (dz / d) * s;
		const want = Math.atan2(dx, dz);
		let diff = want - n.p.g.rotation.y;
		diff = Math.atan2(Math.sin(diff), Math.cos(diff));
		n.p.g.rotation.y += diff * Math.min(1, dt * 6);
		return false;
	};
	const face = (n: NPC, x: number, z: number, dt: number) => {
		const want = Math.atan2(x - n.p.g.position.x, z - n.p.g.position.z);
		let diff = want - n.p.g.rotation.y;
		diff = Math.atan2(Math.sin(diff), Math.cos(diff));
		n.p.g.rotation.y += diff * Math.min(1, dt * 3);
	};

	/** финал: Лиза и Лукас за стойкой (бармен уходит к другому концу) */
	const BAR_LUCAS = { x: 7.3, z: 3.75 };
	const BAR_LIZA = { x: 7.3, z: 4.5 };

	const people = (dt: number, t: number) => {
		const f = game.f;
		const me = new T.Vector3(pl.x, 1.6, pl.z);
		// бармен ходит за стойкой и подходит, если игрок у стойки
		{
			const near = pl.x > 8.3 && pl.x < 10.6 && pl.z < 5.6;
			// в финале за стойкой стоят Лиза и Лукас — бармен держится ближе к началу стойки
			const zMax = game.f.lucasFinal ? 2.6 : 4.8;
			const tz = near ? Math.max(0.6, Math.min(zMax, pl.z)) : Math.min(zMax, 2.6 + Math.sin(t * 0.15) * 2.0);
			const arrived = walkTo(bartender, 7.25, tz, near ? 1.6 : 0.6, dt);
			bartender.p.pose = arrived || near ? 'tend' : 'walk';
			if (arrived) face(bartender, 9, bartender.p.g.position.z, dt);
		}
		// Ярик: курит; после «травы» — расслабленный
		yarik.p.pose = f.yarikSmoked ? 'relaxed' : 'smoke';
		// гость, который ходит туда-сюда (останавливается, если игрок прямо перед ним)
		{
			const W = walker.p.g.position;
			const blocked = Math.hypot(pl.x - W.x, pl.z - W.z) < 0.9;
			if (walkPause > 0) {
				walkPause -= dt;
				walker.p.pose = 'drink';
			} else if (blocked) walker.p.pose = 'stand';
			else {
				const [x, z] = walkPath[walkI % walkPath.length];
				walker.p.pose = 'walk';
				if (walkTo(walker, x, z, 0.9, dt)) {
					walkI++;
					if (walkI % 5 === 0) walkPause = 6 + Math.random() * 6;
				}
			}
		}
		// Лиза: стул у стойки → бродит пьяная → идёт за игроком → туалет → диван у Маши
		const L = liza.p.g.position;
		if (f.lizaFollow) {
			// идёт по «хлебным крошкам» игрока, чтобы проходить в двери
			const last = crumbs[crumbs.length - 1];
			if (!last || Math.hypot(last.x - pl.x, last.z - pl.z) > 0.4) crumbs.push({ x: pl.x, z: pl.z });
			const dMe = Math.hypot(pl.x - L.x, pl.z - L.z);
			if (dMe > 11) {
				liza.p.pose = 'wasted';
				if (t > lagNext) {
					lagNext = t + 25;
					think('lizaLag', false);
				}
			} else if (dMe > 1.3 && crumbs.length) {
				const c = crumbs[0];
				if (Math.hypot(c.x - L.x, c.z - L.z) < 0.35) crumbs.shift();
				walkTo(liza, c.x + Math.sin(t * 3) * 0.12, c.z, (dMe > 3 ? 2.6 : 1.5) * 0.9, dt);
				const o = { x: L.x, z: L.z };
				collide(o, 0.22, false);
				L.x = o.x;
				L.z = o.z;
				liza.p.pose = 'wasted';
			} else {
				liza.p.pose = 'wasted';
				while (crumbs.length > 1 && Math.hypot(crumbs[0].x - L.x, crumbs[0].z - L.z) < 1.5) crumbs.shift();
			}
			// дошли до туалета
			if (areaAt(pl.x, pl.z) === 'toilet' && dMe < 2.4) {
				lizaArrived();
				// на коленях перед унитазом, лицом к нему
				L.set(0.45, 0, 6.38);
				liza.p.g.rotation.y = Math.PI;
				lizaHome = 'toilet';
			}
		} else if (lizaHome === 'toilet') {
			liza.p.pose = 'kneel';
			// после сценки в туалете садится на диван рядом с Машей
			if (f.lizaHelped && game.mode === 'play') {
				L.set(11.2, 0, 9.62);
				liza.p.g.rotation.y = Math.PI;
				lizaHome = 'sofa';
			}
		} else if (f.lucasFinal && lizaHome !== 'bar') {
			// финал: Лиза уже за стойкой, рядом с Лукасом
			L.set(BAR_LIZA.x, 0, BAR_LIZA.z);
			lizaHome = 'bar';
		} else if (lizaHome === 'bar') {
			liza.p.pose = f.lucasFinal === 'pouring' ? 'talk' : 'stand';
			face(liza, pl.x, pl.z, dt);
		} else if (lizaHome === 'sofa') {
			liza.p.pose = 'sitTalk';
			liza.p.seat = 0.43;
		} else if (f.lizaWasted) {
			crumbs.length = 0;
			liza.p.pose = 'wasted';
			if (lizaPause > 0) lizaPause -= dt;
			else {
				const [x, z] = lizaPath[lizaWander % lizaPath.length];
				if (walkTo(liza, x + Math.sin(t * 2.2) * 0.15, z, 0.55, dt)) {
					lizaWander++;
					lizaPause = 2 + Math.random() * 3;
				}
			}
		} else {
			liza.p.pose = 'sit';
			liza.p.seat = 0.73;
		}
		if (f.lizaFollow && crumbs.length === 0) crumbs.push({ x: pl.x, z: pl.z });
		// Лукас: появляется, когда Ярик рассказал; заходит с улицы через вход с пластинками
		if (f.lucasArrived && !lucas.p.g.visible) {
			lucas.p.g.visible = true;
			lucasWalk = 1;
		}
		if (f.lucasFinal && lucasWalk >= 0) {
			// финал: Лукас за стойкой, наливает
			lucas.p.g.visible = true;
			lucas.p.g.position.set(BAR_LUCAS.x, 0, BAR_LUCAS.z);
			lucasWalk = -1;
		}
		if (lucasWalk === -1) {
			lucas.p.pose = f.lucasFinal === 'bar' ? 'tend' : 'talk';
			face(lucas, pl.x, pl.z, dt);
		} else if (lucasWalk === 1) {
			lucas.p.pose = 'walk';
			if (walkTo(lucas, 13.7, 2.8, 1.1, dt)) lucasWalk = 2;
		} else if (lucasWalk === 2) {
			lucas.p.pose = 'walk';
			if (walkTo(lucas, PLACES.lucasSpot.x, PLACES.lucasSpot.z, 1.1, dt)) lucasWalk = 0;
		} else if (lucas.p.g.visible) {
			lucas.p.pose = f.lucasFinal === 'done' ? 'talk' : Math.hypot(lucas.p.g.position.x - pl.x, lucas.p.g.position.z - pl.z) < 4 ? 'talk' : 'drink';
			face(lucas, pl.x, pl.z, dt);
		}
		// отметки «!»: кому есть что сказать
		const marks: Record<string, boolean> = {
			yarik: f.lucasPending,
			liza: f.lizaWasted && !f.lizaHelped && !f.lizaFollow,
			artur: (!f.arturStarted && game.t > 110) || (game.carry === 'lighter' && !f.arturDone)
		};
		for (const n of npcs) {
			if (!n.p.g.visible) {
				n.mark.visible = false;
				continue;
			}
			const d = Math.hypot(n.p.g.position.x - pl.x, n.p.g.position.z - pl.z);
			// дальних людей анимируем реже — экономим кадр
			if (d > 14 && Math.random() < 0.6) continue;
			n.p.lookAt = d < 3.5 && n.id !== 'dj' && n.id !== 'crowd6' ? me : null;
			n.p.update(dt, t);
			n.mark.visible = !!marks[n.id];
			if (n.mark.visible) {
				n.p.head.getWorldPosition(tmp);
				n.mark.position.set(tmp.x, tmp.y + 0.55 + Math.sin(t * 3) * 0.05, tmp.z);
				n.mark.rotation.y = t * 2;
			}
		}
	};

	/* ---------- эффекты ---------- */
	const fx: FX = { wave: 0, double: 0, blur: 0, chroma: 0, hue: 0, pulse: 0, trail: 0, vignette: 0.22, dark: 0, sat: 1.08 };
	const noise = (t: number) => Math.sin(t * 0.37) * 0.6 + Math.sin(t * 0.91 + 1.3) * 0.3 + Math.sin(t * 1.73 + 2.1) * 0.1;

	/* ---------- главный цикл ---------- */
	let titleT = 0;
	let lastArea = '';
	let stepAcc = 0;
	let lighterNext = 0;
	loop(h, (dtReal, t) => {
		fit();
		const D = (game.drunk / 100) * game.fx;
		const Hh = (game.high / 100) * game.fx;
		// «трава» замедляет время вокруг
		const dt = dtReal * (1 - Hh * 0.3);
		if (game.t < lastT - 0.5) resetWorld();
		lastT = game.t;
		tick(dtReal);
		world.update(t, dt);

		// подобрали стакан — прячем именно его
		if (game.carry === 'dishes' && game.dishes > lastDishes && target.startsWith('glass')) picked.add(target);
		lastDishes = game.dishes;
		syncProps();

		/* --- движение --- */
		const playing = game.mode === 'play';
		let mx = 0;
		let mz = 0;
		if (playing) {
			if (k.KeyW || k.ArrowUp) mz += 1;
			if (k.KeyS || k.ArrowDown) mz -= 1;
			if (k.KeyA) mx -= 1;
			if (k.KeyD) mx += 1;
			if (k.ArrowLeft) pl.ty += dtReal * 2;
			if (k.ArrowRight) pl.ty -= dtReal * 2;
			// курсор у левого/правого края (без захвата мыши) — плавный поворот туда
			if (hover.on && !locked) {
				if (hover.x < 0.1) pl.ty += dtReal * 1.8 * (1 - hover.x / 0.1);
				else if (hover.x > 0.9) pl.ty -= dtReal * 1.8 * ((hover.x - 0.9) / 0.1);
			}
			mx += stick.x;
			mz -= stick.y;
		}
		const len = Math.hypot(mx, mz);
		if (len > 1) {
			mx /= len;
			mz /= len;
		}
		const speed = (k.ShiftLeft || k.ShiftRight ? CFG.move.run : CFG.move.walk) * (1 - Hh * 0.28);
		const fwd = { x: -Math.sin(pl.yaw), z: -Math.cos(pl.yaw) };
		const rgt = { x: Math.cos(pl.yaw), z: -Math.sin(pl.yaw) };
		let wx = (fwd.x * mz + rgt.x * mx) * speed;
		let wz = (fwd.z * mz + rgt.z * mx) * speed;
		// пьяный занос вбок (сильнее на ходу) и «вязкий» отклик
		const drift = noise(t * 0.8) * CFG.fx.drift * D * D * (len > 0.1 ? 1.4 : D > 0.75 ? 0.35 : 0);
		wx += rgt.x * drift;
		wz += rgt.z * drift;
		const resp = 1 - Math.pow(1 - (0.35 - D * 0.22), dtReal * 60);
		pl.vx += (wx - pl.vx) * resp;
		pl.vz += (wz - pl.vz) * resp;
		if (!playing) {
			pl.vx *= 0.8;
			pl.vz *= 0.8;
		}
		const o = { x: pl.x + pl.vx * dtReal, z: pl.z + pl.vz * dtReal };
		collide(o, CFG.move.radius, true);
		const moved = Math.hypot(o.x - pl.x, o.z - pl.z);
		pl.x = o.x;
		pl.z = o.z;
		const sp = moved / Math.max(dtReal, 1e-4);
		pl.step += moved * 6;
		stepAcc += moved;
		if (stepAcc > 0.65) {
			stepAcc = 0;
			void audio.sfx('step');
		}

		/* --- поворот головы с «вязкостью»; в диалоге — смотрим на собеседника --- */
		if (game.mode === 'dialog' && game.dialog) {
			const who = npcs.find((n) => n.p.g.visible && (n.id === game.talkTo || n.act === game.talkTo)) ?? npcs.find((n) => n.p.g.visible && n.act === game.dialog!.who);
			if (who && Math.hypot(who.p.g.position.x - pl.x, who.p.g.position.z - pl.z) < 6) {
				who.p.head.getWorldPosition(tmp);
				pl.ty = Math.atan2(-(tmp.x - pl.x), -(tmp.z - pl.z));
				pl.tp = Math.atan2(tmp.y + 0.1 - CFG.move.eye, Math.hypot(tmp.x - pl.x, tmp.z - pl.z));
			}
		}
		if (game.mode === 'title') {
			titleT += dtReal;
			pl.ty = Math.sin(titleT * 0.15) * 0.5;
			pl.tp = 0.08;
		}
		let dy = pl.ty - pl.yaw;
		dy = Math.atan2(Math.sin(dy), Math.cos(dy));
		const lag = 1 - CFG.fx.turnLag * Math.min(1, D * 1.1);
		const kTurn = game.mode === 'dialog' ? 0.08 : Math.max(0.08, lag);
		pl.yaw += dy * (1 - Math.pow(1 - kTurn, dtReal * 60));
		pl.ty = pl.yaw + Math.atan2(Math.sin(pl.ty - pl.yaw), Math.cos(pl.ty - pl.yaw));
		pl.pitch += (pl.tp - pl.pitch) * (1 - Math.pow(1 - kTurn, dtReal * 60));

		/* --- камера: шаги, качка, падение --- */
		const bob = Math.sin(pl.step) * 0.03 * Math.min(1, sp / 2) * (1 + D);
		const sway = CFG.fx.sway * D * 1.8;
		let eye = CFG.move.eye + bob;
		let roll = Math.sin(t * 0.9) * sway + Math.sin(t * 0.37) * sway * 0.6;
		const yawOff = Math.sin(t * 0.41) * sway * 0.8;
		let pitchOff = Math.sin(t * 0.63) * sway * 0.5;
		if (game.mode === 'blackout' || game.mode === 'ending') {
			blackT += dtReal;
			const q = Math.min(1, blackT / 2.6);
			const e = q * q * (3 - 2 * q);
			eye = CFG.move.eye * (1 - e) + 0.3 * e;
			roll += 1.35 * e;
			pitchOff += 0.5 * e;
			fx.dark = Math.min(1, blackT / 3);
			if (blackT > 3.2) showEnding();
		} else fx.dark = 0;
		cam.position.set(pl.x, eye, pl.z);
		cam.rotation.set(pl.pitch + pitchOff, pl.yaw + yawOff, roll);

		/* --- зона, звук --- */
		const area = areaAt(pl.x, pl.z);
		if (playing) setArea(area);
		if (game.mode !== 'title' && audioState.unlocked && (area !== lastArea || t > ambNext)) {
			lastArea = area;
			ambNext = t + 1;
			// в отключке музыка глохнет
			audio.ambience(game.mode !== 'ending', game.mode === 'blackout' ? 0.9 : area === 'inside' ? 0 : area === 'toilet' ? 0.45 : 0.72);
		}

		/* --- люди --- */
		people(dt, t);

		/* --- жига рядом: голос подсказывает заглянуть под стул --- */
		if (playing && t > lighterNext && Math.hypot(pl.x - PLACES.lighter.x, pl.z - PLACES.lighter.z) < 2.2) {
			lighterNext = t + 1;
			nearLighter();
		}

		/* --- хрупкие вещи: пьяный игрок задевает --- */
		for (const b of world.breakables) {
			if (!b.obj.visible) continue;
			const d = Math.hypot(b.x - pl.x, b.z - pl.z);
			const bb = b as typeof b & { near?: boolean };
			if (d < b.r && !bb.near) {
				bb.near = true;
				if (playing && sp > 0.8 && breakThing(b.id)) {
					b.obj.visible = false;
					shatter(b.x, b.z);
				}
			} else if (d > b.r + 0.3) bb.near = false;
		}

		/* --- на что смотрим --- */
		let best = '';
		if (playing) {
			const oPos = cam.getWorldPosition(new T.Vector3());
			const dir = cam.getWorldDirection(new T.Vector3());
			let bt = CFG.move.reach;
			const test = (id: string, c: T.Vector3, rad: number) => {
				const v = c.clone().sub(oPos);
				const tt = v.dot(dir);
				if (tt < 0 || tt > bt) return;
				if (v.lengthSq() - tt * tt > rad * rad) return;
				if (!sees(oPos.x, oPos.z, c.x, c.z)) return;
				bt = tt;
				best = id;
			};
			for (const s of world.spots) if (spotEnabled(s.id, s.obj)) test(s.id, s.p, s.r);
			for (const n of npcs) {
				if (!n.p.g.visible) continue;
				n.p.head.getWorldPosition(tmp);
				test(n.act, tmp.clone().setY(tmp.y - 0.25), 0.36);
			}
		}
		target = best;
		const pr = best ? promptFor(best) : '';
		if (game.prompt !== pr) game.prompt = pr;

		/* --- в руках: глоток --- */
		if (game.sips !== lastSips) {
			lastSips = game.sips;
			sipT = 1.3;
		}
		if (sipT > 0) {
			sipT -= dtReal;
			const q = 1 - sipT / 1.3;
			const up = Math.sin(Math.min(1, q) * Math.PI);
			sipGlass.visible = true;
			sipGlass.position.set(-0.22 * up, -0.1 + up * 0.3, 0.15 * up);
			sipGlass.rotation.x = up * 1.1;
		} else sipGlass.visible = false;
		hand.position.y = -0.32 + bob * 0.5;

		/* --- эффекты экрана --- */
		if (D > 0.9 && t > focusNext) {
			focusNext = t + 7 + Math.random() * 7;
			focusLoss = 0.7;
		}
		focusLoss = Math.max(0, focusLoss - dtReal);
		fx.wave = Math.max(0, D - 0.3) * 1.5 + Hh * 0.6;
		fx.double = D > CFG.fx.doubleFrom ? (D - CFG.fx.doubleFrom) * 4 : 0;
		fx.blur = (D > CFG.fx.blurFrom ? (D - CFG.fx.blurFrom) * 2.2 : 0) + Hh * 0.45 + focusLoss * 0.8;
		fx.chroma = Hh * 0.006 + D * 0.001;
		fx.hue = Hh * Math.sin(t * 0.25) * 0.7;
		fx.pulse = Hh * 0.16 * Math.pow(Math.max(0, Math.sin(t * 1.9)), 6);
		fx.trail = Math.min(0.78, Hh * 0.85);
		fx.vignette = 0.22 + D * 0.5 + focusLoss * 0.8;
		fx.sat = 1.08 + Hh * 0.5;
		if (game.mode === 'ending') fx.blur = 1;
		post.render(scene, cam, fx, t);

		/* --- для тестов и отладки --- */
		const ds = el.dataset;
		const lv = lucas.p.g.visible ? 'shown' : 'hidden';
		if (ds.mode !== game.mode) ds.mode = game.mode;
		if (ds.area !== area) ds.area = area;
		if (ds.lucas !== lv) ds.lucas = lv;
		if (ds.target !== best) ds.target = best;
	});
}
