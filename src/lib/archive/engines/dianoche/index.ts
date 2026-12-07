/**
 * DIA NOCHE: LAST CALL — движок (three.js, вид от первого лица).
 * Правила — в #lib/games/dia-noche/logic.svelte.ts; здесь: сцена, ходьба и столкновения,
 * «на что смотрю» и E, поведение людей (Лиза идёт за игроком, Лукас приходит позже),
 * опьянение (качка, занос, вязкий поворот) и «трава» (цвета, шлейф, замедление), падение в конце.
 * Картинка рисуется в низком разрешении (~420 строк) и растягивается — как на PS2.
 */
import * as T from 'three';
import { audio, audioState } from '#lib/audio/audio.svelte.ts';
import { media } from '#lib/utils/media.ts';
import { bridge } from '#lib/games/dia-noche/bridge.ts';
import { CFG } from '#lib/games/dia-noche/config.ts';
import { breakThing, choose, game, interact, lizaArrived, pause, promptFor, setArea, shout, showEnding, think, tick } from '#lib/games/dia-noche/logic.svelte.ts';
import { type EngineHandle, disposeScene, keys, loop } from '../helpers.ts';
import { type Look, type Person, addCigarette, addGlass, makePerson } from './people.ts';
import { type FX, makePost } from './post.ts';
import { areaAt, buildWorld, type Col } from './world.ts';

const PHOTO = 'media/characters/dia-noche/';

/** Внешность пятерых друзей (лица — фото) и людей вокруг */
const LOOKS: Record<string, Look> = {
	bartender: { skin: '#d9a888', hair: '#151515', top: '#141414', pants: '#222226', style: 'bun', apron: '#3a1a14' },
	yarik: { skin: '#e3b9a0', hair: '#5a4636', top: '#15161a', pants: '#2a2c33', style: 'slick', photo: { src: PHOTO + 'yarik.jpg', crop: [0.19, 0.25, 0.64, 0.56] } },
	masha: { skin: '#efc3aa', hair: '#e2ad84', top: '#e8e8e8', jacket: '#18181c', pants: '#151518', style: 'bob', female: true, photo: { src: PHOTO + 'masha.jpg', crop: [0.25, 0.23, 0.53, 0.58] } },
	artur: { skin: '#d9b49a', hair: '#2a2220', top: '#3a2630', pants: '#23232b', style: 'short', photo: { src: PHOTO + 'arturchik.jpg', crop: [0.15, 0.2, 0.68, 0.74] } },
	liza: { skin: '#eec6b0', hair: '#3b2a22', top: '#121212', pants: '#2d3550', style: 'long', female: true, glassesOnHead: true, photo: { src: PHOTO + 'liza.jpg', crop: [0.14, 0.27, 0.76, 0.62] } },
	lucas: { skin: '#c99a78', hair: '#151515', top: '#e8e8e8', pants: '#3a4a68', style: 'cap', photo: { src: PHOTO + 'lucas.jpg', crop: [0.12, 0.22, 0.78, 0.66] } },
	dj: { skin: '#c49a7a', hair: '#1a1a1a', top: '#2a2a3a', pants: '#1a1a22', style: 'short', headphones: true },
	dancer: { skin: '#e0b090', hair: '#7a4a2a', top: '#e83a8a', pants: '#2a2a4a', style: 'short' },
	couple1: { skin: '#e8c0a0', hair: '#c89a5a', top: '#3a6a8a', pants: '#2a2a2a', style: 'long', female: true },
	couple2: { skin: '#b88a6a', hair: '#151515', top: '#8a8a3a', pants: '#2a2a3a', style: 'short' }
};

interface NPC {
	id: string;
	/** что открывает E (у пары — общее 'couple') */
	act: string;
	p: Person;
	mark: T.Mesh;
	r: number;
}

export function run(el: HTMLCanvasElement, h: EngineHandle) {
	/* ---------- рендер в низком разрешении ---------- */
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
	scene.fog = new T.Fog('#120d26', 16, 55);
	const cam = new T.PerspectiveCamera(72, 1, 0.05, 140);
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
		r.setPixelRatio(Math.min(1, 420 / hh));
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
	const add = (id: string, act: string, x: number, z: number, rot: number, pose: Person['pose'], seat = 0.46) => {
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
	const bartender = add('bartender', 'bartender', 6.2, 0.75, 0, 'tend');
	const yarik = add('yarik', 'yarik', 6.6, 13.5, Math.PI, 'smoke');
	addCigarette(yarik.p);
	const masha = add('masha', 'masha', 12.55, 7.7, -Math.PI / 2, 'sit', 0.45);
	const artur = add('artur', 'artur', 4.7, 6.85, Math.PI, 'foos');
	const liza = add('liza', 'liza', 7.3, 2.45, Math.PI, 'sit', 0.77);
	addGlass(liza.p, '#c02040');
	const lucas = add('lucas', 'lucas', 15.2, -7.6, 0, 'walk');
	lucas.p.g.visible = false;
	add('dj', 'dj', 0.45, 6.5, Math.PI / 2, 'dj');
	add('dancer', 'dancer', 2.4, 6.4, Math.PI / 2, 'dance');
	add('couple1', 'couple', 0.35, 11.8, Math.PI / 2, 'sit');
	add('couple2', 'couple', 1.65, 11.8, -Math.PI / 2, 'sit');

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
	const hVinyl = handMesh(new T.CylinderGeometry(0.15, 0.15, 0.01, 14), handMat('#111'));
	hVinyl.rotation.set(1.2, 0, 0.3);
	const hLabel = new T.Mesh(new T.CylinderGeometry(0.05, 0.05, 0.012, 10), handMat('#ff8a2a'));
	hLabel.renderOrder = 11;
	hVinyl.add(hLabel);
	const hGlasses = [0, 1, 2, 3].map((i) => {
		const g = handMesh(new T.BoxGeometry(0.06, 0.11, 0.06), handMat('#9ab8d8', 0.7));
		g.position.set(-0.05 + (i % 2) * 0.07, (i > 1 ? 0.11 : 0) - 0.02, 0);
		return g;
	});
	const hLighter = handMesh(new T.BoxGeometry(0.03, 0.07, 0.015), handMat('#ff3a2a'));
	const hGlass = handMesh(new T.BoxGeometry(0.06, 0.11, 0.06), handMat('#e8b04a', 0.85));
	const sipGlass = handMesh(new T.BoxGeometry(0.08, 0.14, 0.08), handMat('#e8b04a', 0.85));

	/* ---------- игрок ---------- */
	const pl = { x: 8.2, z: 13.2, yaw: 0, pitch: -0.04, ty: 0, tp: -0.04, vx: 0, vz: 0, step: 0, bob: 0 };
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
		if (!D) return;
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
		}
	};
	const onWheel = (e: WheelEvent) => {
		if (game.mode !== 'dialog') return;
		e.preventDefault();
		dialogMove(e.deltaY > 0 ? 1 : -1);
	};
	el.addEventListener('wheel', onWheel, { passive: false });
	// клик: захватить мышь; в захвате — «действие» / выбор в диалоге
	let drag: { id: number; x: number; y: number; kind: 'look' | 'stick' } | null = null;
	const stick = { x: 0, y: 0, id: -1, ox: 0, oy: 0 };
	const onDown = (e: PointerEvent) => {
		if (game.mode === 'title' || game.mode === 'ending' || game.mode === 'blackout' || game.mode === 'pause') return;
		if (e.pointerType === 'touch') {
			const rc = el.getBoundingClientRect();
			if (e.clientX - rc.left < rc.width * 0.45 && stick.id < 0) {
				stick.id = e.pointerId;
				stick.ox = e.clientX;
				stick.oy = e.clientY;
			} else drag = { id: e.pointerId, x: e.clientX, y: e.clientY, kind: 'look' };
			return;
		}
		if (locked) {
			if (game.mode === 'play') doInteract();
			else if (game.mode === 'dialog') choose(game.dialog?.sel ?? 0);
			return;
		}
		requestLock();
		drag = { id: e.pointerId, x: e.clientX, y: e.clientY, kind: 'look' };
	};
	const onPMove = (e: PointerEvent) => {
		if (e.pointerId === stick.id) {
			stick.x = Math.max(-1, Math.min(1, (e.clientX - stick.ox) / 50));
			stick.y = Math.max(-1, Math.min(1, (e.clientY - stick.oy) / 50));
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
	// для автотестов: ?dntest — телепорт игрока
	if (location.search.includes('dntest'))
		(window as unknown as Record<string, unknown>).__dianoche = {
			tp: (x: number, z: number, yaw: number, pitch = 0) => Object.assign(pl, { x, z, yaw, ty: yaw, pitch, tp: pitch }),
			game,
			me: () => ({ x: pl.x, z: pl.z, yaw: pl.yaw }),
			pos: (id: string) => {
				const n = npcs.find((q) => q.id === id);
				return n ? { x: n.p.g.position.x, z: n.p.g.position.z, visible: n.p.g.visible } : null;
			}
		};

	/* ---------- состояние мира, которое зависит от правил ---------- */
	const picked = new Set<string>();
	const shards: T.Object3D[] = [];
	let lastDishes = 0;
	let lastT = 0;
	let lastSips = 0;
	let sipT = 0;
	let lucasWalk = false;
	let lizaHome = 'stool';
	let lizaWander = 0;
	let lizaPause = 0;
	let lagNext = 0;
	let blackT = 0;
	let focusLoss = 0;
	let focusNext = 10;
	let ambNext = 0;
	const lizaPath: [number, number][] = [
		[7.3, 3.3],
		[5.5, 4.4],
		[7.9, 5.1],
		[9.6, 4.0],
		[6.4, 3.7]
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
		lucas.p.g.position.set(15.2, 0, -7.6);
		lucasWalk = false;
		liza.p.g.position.set(7.3, 0, 2.45);
		liza.p.g.rotation.y = Math.PI;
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
		for (let i = 0; i < 6; i++) {
			const s = new T.Mesh(new T.BoxGeometry(0.05, 0.01, 0.03), new T.MeshLambertMaterial({ color: '#9ab8d8' }));
			s.position.set(x + (Math.random() - 0.5) * 0.6, 0.01, z + (Math.random() - 0.5) * 0.6);
			s.rotation.y = Math.random() * 3;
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

	const people = (dt: number, t: number) => {
		const f = game.f;
		const me = new T.Vector3(pl.x, 1.6, pl.z);
		// бармен ходит вдоль стойки и подходит, если игрок рядом
		{
			const near = pl.z < 3.6 && pl.x > 3 && pl.x < 10;
			const tx = near ? Math.max(4.3, Math.min(8.7, pl.x)) : 6.5 + Math.sin(t * 0.15) * 2.1;
			const arrived = walkTo(bartender, tx, 0.75, near ? 1.6 : 0.6, dt);
			bartender.p.pose = arrived || near ? 'tend' : 'walk';
			if (arrived) face(bartender, bartender.p.g.position.x, 3, dt);
		}
		// Ярик: курит; после «травы» — расслабленный
		yarik.p.pose = f.yarikSmoked ? 'relaxed' : 'smoke';
		// Лиза: стул у стойки → бродит пьяная → идёт за игроком → туалет → стул у окна → к Лукасу
		const L = liza.p.g.position;
		if (f.lucasIntro || lizaHome === 'lucas') {
			if (walkTo(liza, lucas.p.g.position.x - 0.2, lucas.p.g.position.z + 0.85, 1.2, dt)) {
				liza.p.pose = 'stand';
				face(liza, lucas.p.g.position.x, lucas.p.g.position.z, dt);
			} else liza.p.pose = 'walk';
		} else if (f.lizaFollow) {
			// идёт по «хлебным крошкам» игрока, чтобы проходить в двери
			const last = crumbs[crumbs.length - 1];
			if (!last || Math.hypot(last.x - pl.x, last.z - pl.z) > 0.4) crumbs.push({ x: pl.x, z: pl.z });
			const dMe = Math.hypot(pl.x - L.x, pl.z - L.z);
			const drunkWalk = f.lizaFollow === 'toilet';
			if (dMe > 11) {
				liza.p.pose = 'wasted';
				if (t > lagNext) {
					lagNext = t + 25;
					think('lizaLag', false);
				}
			} else if (dMe > 1.3 && crumbs.length) {
				const c = crumbs[0];
				if (Math.hypot(c.x - L.x, c.z - L.z) < 0.35) crumbs.shift();
				walkTo(liza, c.x + Math.sin(t * 3) * (drunkWalk ? 0.12 : 0), c.z, (dMe > 3 ? 2.6 : 1.5) * (drunkWalk ? 0.9 : 1.1), dt);
				const o = { x: L.x, z: L.z };
				collide(o, 0.22, false);
				L.x = o.x;
				L.z = o.z;
				liza.p.pose = drunkWalk ? 'wasted' : 'walk';
			} else {
				liza.p.pose = drunkWalk ? 'wasted' : 'stand';
				while (crumbs.length > 1 && Math.hypot(crumbs[0].x - L.x, crumbs[0].z - L.z) < 1.5) crumbs.shift();
			}
			// дошли?
			if (drunkWalk && areaAt(pl.x, pl.z) === 'toilet' && dMe < 2.4) {
				lizaArrived();
				L.set(1.0, 0, 1.1);
				lizaHome = 'toilet';
			} else if (!drunkWalk && lucas.p.g.visible && Math.hypot(lucas.p.g.position.x - L.x, lucas.p.g.position.z - L.z) < 2.6 && Math.hypot(lucas.p.g.position.x - pl.x, lucas.p.g.position.z - pl.z) < 4) {
				lizaArrived();
				lizaHome = 'lucas';
			}
		} else if (lizaHome === 'toilet') {
			liza.p.pose = 'wasted';
			// после сценки в туалете садится у окна
			if (f.lizaHelped && game.mode === 'play') {
				L.set(8.7, 0, 6.3);
				liza.p.g.rotation.y = Math.PI / 2;
				lizaHome = 'chair';
			}
		} else if (lizaHome === 'chair') {
			liza.p.pose = 'sit';
			liza.p.seat = 0.46;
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
			liza.p.seat = 0.77;
		}
		if (f.lizaFollow && crumbs.length === 0) crumbs.push({ x: pl.x, z: pl.z });
		// Лукас: появляется, только когда Маша рассказала
		if (f.lucasArrived && !lucas.p.g.visible) {
			lucas.p.g.visible = true;
			lucasWalk = true;
		}
		if (lucasWalk) {
			if (walkTo(lucas, 14.45, -2.3, 1.1, dt)) {
				lucasWalk = false;
				lucas.p.pose = 'stand';
			} else lucas.p.pose = 'walk';
		} else if (lucas.p.g.visible && !f.lucasIntro) face(lucas, pl.x, pl.z, dt);
		else if (f.lucasIntro) face(lucas, L.x, L.z, dt);
		// головы к игроку, отметки «!»
		const marks: Record<string, boolean> = {
			masha: f.lucasPending,
			liza: (f.lizaWasted && !f.lizaHelped && !f.lizaFollow) || (f.lucasArrived && !f.lucasIntro && !f.lizaFollow && f.lizaHelped),
			yarik: game.carry === 'lighter',
			lucas: f.lucasIntro && f.lucasDrinks < CFG.friends.lucas
		};
		for (const n of npcs) {
			if (!n.p.g.visible) {
				n.mark.visible = false;
				continue;
			}
			const d = Math.hypot(n.p.g.position.x - pl.x, n.p.g.position.z - pl.z);
			n.p.lookAt = d < 4 && n.id !== 'dj' && n.id !== 'dancer' ? me : null;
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
	const fx: FX = { wave: 0, double: 0, blur: 0, chroma: 0, hue: 0, pulse: 0, trail: 0, vignette: 0.3, dark: 0, sat: 1.12 };
	const noise = (t: number) => Math.sin(t * 0.37) * 0.6 + Math.sin(t * 0.91 + 1.3) * 0.3 + Math.sin(t * 1.73 + 2.1) * 0.1;

	/* ---------- главный цикл ---------- */
	let titleT = 0;
	let lastArea = '';
	let stepAcc = 0;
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

		/* --- поворот головы с «вязкостью» --- */
		if (game.mode === 'dialog' && game.dialog) {
			const who = npcs.find((n) => n.act === game.dialog!.who && n.p.g.visible);
			if (who) {
				who.p.head.getWorldPosition(tmp);
				pl.ty = Math.atan2(-(tmp.x - pl.x), -(tmp.z - pl.z));
				pl.tp = Math.atan2(tmp.y + 0.1 - CFG.move.eye, Math.hypot(tmp.x - pl.x, tmp.z - pl.z));
			}
		}
		if (game.mode === 'title') {
			titleT += dtReal;
			pl.ty = Math.sin(titleT * 0.15) * 0.5;
			pl.tp = 0.05;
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
		let yawOff = Math.sin(t * 0.41) * sway * 0.8;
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
			audio.ambience(game.mode !== 'ending', area === 'inside' ? 0 : area === 'toilet' ? 0.45 : 0.72);
		}

		/* --- люди --- */
		people(dt, t);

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
				test(n.act, tmp.clone().setY(tmp.y - 0.25), 0.5);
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
		fx.wave = Math.max(0, D - 0.25) * 1.5 + Hh * 0.6;
		fx.double = D > CFG.fx.doubleFrom ? (D - CFG.fx.doubleFrom) * 4 : 0;
		fx.blur = (D > CFG.fx.blurFrom ? (D - CFG.fx.blurFrom) * 2.2 : 0) + Hh * 0.45 + focusLoss * 0.8;
		fx.chroma = Hh * 0.006 + D * 0.0012;
		fx.hue = Hh * Math.sin(t * 0.25) * 0.7;
		fx.pulse = Hh * 0.16 * Math.pow(Math.max(0, Math.sin(t * 1.9)), 6);
		fx.trail = Math.min(0.78, Hh * 0.85);
		fx.vignette = 0.3 + D * 0.5 + focusLoss * 0.8;
		fx.sat = 1.12 + Hh * 0.5;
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
