/**
 * THE MIND MAZE — движок игры (Canvas 2D, пиксели 320×240 → холст 640×480 без сглаживания).
 *
 * Как устроено:
 *  - сцены актов написаны как последовательные «сценарии» (async-функции): wait(), say(), walkTo()…
 *    Все ожидания идут по игровым часам — на паузе время стоит; при перезапуске старые сценарии просто
 *    «засыпают» навсегда (их ожидания больше не выполняются) — без утечек и гонок;
 *  - реплики — из content/games/mind-maze/texts.json, шаги {l|h|n, f} / {wait} / {do: действие};
 *  - музыка актов — через центральную звуковую систему (audio.playMusic с loop), без наложений;
 *  - погоня: «туман» The Static заполняет коридоры по расстоянию от двери; поймать и убить не может —
 *    только темнеет экран, глушится музыка и замедляется шаг. Нет game over и потери прогресса.
 * Файлы рядом: art.ts (спрайты, портреты), maps.ts (карты), text.ts (пиксельный текст и окна).
 */
import T from '#content/games/mind-maze/texts.json';
import MUSIC from '#lib/games/mind-maze/music.generated.json';
import { bridge, checkpoint, finish, gifts, mm } from '#lib/games/mind-maze/store.svelte.ts';
import { audio, audioState } from '#lib/audio/audio.svelte.ts';
import { prefersReducedMotion } from '#lib/storage/settings.svelte.ts';
import { keys, loop, type EngineHandle } from '../helpers.ts';
import { art, type Dir } from './art.ts';
import { CHASE, MAZE, MEADOW, PAL, TILE, drawTree, hash, hazAt, isSolid, renderMaze, renderMeadow, type GameMap, type Rect } from './maps.ts';
import { media } from '#lib/utils/media.ts';
import { box, drawCenter, drawLines, loadFont, textImg, wrap } from './text.ts';

const W = 320;
const H = 240;
const S = 2; // во сколько раз холст больше «игровых пикселей»

type Who = 'hero' | 'loki' | 'none';
interface Step {
	l?: string;
	h?: string;
	n?: string;
	f?: string;
	wait?: number;
	do?: string;
}
interface Actor {
	x: number;
	y: number;
	/** высота над полом в прыжке (пиксели) */
	z: number;
	dir: Dir;
	walk: number;
	moving: boolean;
	vis: number;
	gesture: number;
	dip: number;
}
interface Dlg {
	who: Who;
	face: string;
	lines: string[];
	full: number;
	n: number;
	hold: number;
	age: number;
	bark: boolean;
	life: number;
	res: () => void;
}
interface Move {
	a: Actor;
	x: number;
	y: number;
	speed: number;
	res: () => void;
}
interface Part {
	x: number;
	y: number;
	vx: number;
	vy: number;
	life: number;
	col: string;
}
interface Flying {
	img: HTMLCanvasElement | HTMLImageElement;
	x0: number;
	y0: number;
	x1: number;
	y1: number;
	t: number;
	dur: number;
	show: number;
}

const actor = (x: number, y: number, dir: Dir = 'down', vis = 1): Actor => ({ x: x * TILE, y: y * TILE, z: 0, dir, walk: 0, moving: false, vis, gesture: 0, dip: 0 });

/** Скорость ходьбы (пикс/с): v2 — на ~17% быстрее; в погоне — бег */
const WALK = 68;
const RUN = 80;
/** Прыжок: длительность (с) и высота (пикс) */
const JUMP_T = 0.5;
const JUMP_H = 11;
/** Музыка актов (номер файла из content/loki): ACT 03 — трек 04, ACT 04 — трек 03 (ТЗ v2) */
const TRACK = { 1: 1, 2: 2, 3: 4, 4: 3 } as const;

export function run(canvas: HTMLCanvasElement, h: EngineHandle) {
	canvas.width = W * S;
	canvas.height = H * S;
	const ctx = canvas.getContext('2d')!;
	ctx.imageSmoothingEnabled = false;
	const world = document.createElement('canvas');
	world.width = W;
	world.height = H;
	const wg = world.getContext('2d')!;
	wg.imageSmoothingEnabled = false;
	const k = keys(canvas, h);
	const A = art();
	const calm = prefersReducedMotion();
	const words = ['ОПЯТЬ', 'А ЕСЛИ', 'ПОЧЕМУ', 'НЕ ТАК', 'ПОТОМ', 'ЗАЧЕМ', 'ВСЕГДА', 'НИКОГДА'];
	// подарки — готовые картинки артефактов архива (не перерисовываем): кассета и зелёный джойстик Joker
	const pic = (src: string) => {
		const im = new Image();
		im.src = media(src);
		return im;
	};
	const GIFT = { tape: pic('media/artifacts/tape_trickster.png'), joker: pic('media/artifacts/sticker.png') };

	/* ---------------- состояние ---------------- */
	const G = {
		scene: 'idle' as 'idle' | 'intro' | 'play' | 'end' | 'awards',
		act: 0,
		epoch: 0,
		paused: false,
		fast: false,
		map: MAZE.map() as GameMap,
		img: null as HTMLCanvasElement | null,
		img2: null as HTMLCanvasElement | null,
		blend: 0,
		blendV: 0,
		blendMode: 'fade' as 'fade' | 'ripple',
		ripple: { x: 0, y: 0 },
		hero: actor(MAZE.start.x, MAZE.start.y, 'right'),
		loki: actor(MAZE.loki.x, MAZE.loki.y, 'up', 0),
		freeze: true,
		/** прыжок героини: t — сколько прошло, air — в воздухе; safe — последняя точка на твёрдом полу */
		jump: { t: 0, air: false, extra: 0 },
		safe: { x: 0, y: 0 },
		/** камера смотрит не на героиню, а на точку (встреча с Локи) */
		focus: null as { x: number; y: number } | null,
		/** «пространство плывёт» после открытия двери (0..1) */
		warp: 0,
		/** окно «ПОЛУЧЕНЫ АРТЕФАКТЫ»: ждёт нажатия */
		popup: null as { t: number; res: () => void } | null,
		/** бабочки на поляне */
		flies: [] as { x: number; y: number; ph: number; c: string }[],
		/** сколько секунд прошло с последней мысли героини */
		sinceThought: 0,
		cam: { x: 0, y: 0 },
		/** плавная камера (дробная); cam — она же, округлённая до пикселя */
		camF: { x: 0, y: 0 },
		fade: 1,
		fadeTo: 1,
		fadeV: 1,
		fadeCol: '#000',
		shake: 0,
		dlg: null as Dlg | null,
		bark: null as Dlg | null,
		barkQ: [] as Step[][],
		barking: false,
		thought: null as { lines: string[]; n: number; age: number; life: number } | null,
		card: null as { text: string; t: number } | null,
		intro: [] as { text: string; n: number }[],
		introA: 1,
		timers: [] as { t: number; res: () => void }[],
		moves: [] as Move[],
		parts: [] as Part[],
		fly: null as Flying | null,
		blockers: [] as Rect[],
		door: { open: 0, light: 0 },
		f: {} as Record<string, boolean | number>,
		thoughtsShown: 0,
		idle: 0,
		st: { on: false, f: -5, v: 0, I: 0, dist: null as Int32Array | null, duck: 1, words: [] as { s: string; x: number; y: number; life: number }[], shades: [] as { x: number; y: number; life: number }[], spawn: 0, fog: 0 },
		end: [] as { text: string; n: number }[],
		awardT: 0,
		t: 0
	};

	/* ---------------- игровые часы: ожидания, ходьба ---------------- */
	const speedK = () => (G.fast ? 25 : 1);
	function wait(s: number): Promise<void> {
		const ep = G.epoch;
		return new Promise((res) => G.timers.push({ t: s, res: () => G.epoch === ep && res() }));
	}
	function walkTo(a: Actor, tx: number, ty: number, speed = 56): Promise<void> {
		const ep = G.epoch;
		G.moves = G.moves.filter((m) => m.a !== a);
		return new Promise((res) => G.moves.push({ a, x: tx * TILE, y: ty * TILE, speed, res: () => G.epoch === ep && res() }));
	}
	async function walkPath(a: Actor, pts: { x: number; y: number }[], speed = 56) {
		for (const p of pts) await walkTo(a, p.x, p.y, speed);
	}
	const face = (a: Actor, d: Dir) => (a.dir = d);
	const faceTo = (a: Actor, b: Actor) => {
		const dx = b.x - a.x;
		const dy = b.y - a.y;
		a.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
	};

	/* ---------------- музыка актов ---------------- */
	let cur = 0;
	function playTrack(n: number, fadeMs = 1800) {
		const t = MUSIC.tracks[n - 1];
		if (!t) return;
		if (cur === n && audioState.currentTrack?.id === t.id) return;
		cur = n;
		void audio.playMusic({ id: t.id, src: t.src, title: t.title }, { loop: true, fadeMs });
	}
	function stopTrack(ms: number) {
		cur = 0;
		audio.stopMusic(ms);
	}
	/** Сменить трек без наложения: текущий плавно затихает, затем входит новый (по игровым часам) */
	async function switchTrack(n: number, outMs = 1400, inMs = 1800) {
		const t = MUSIC.tracks[n - 1];
		if (!t || (cur === n && audioState.currentTrack?.id === t.id)) return;
		if (cur) {
			stopTrack(outMs);
			await wait((outMs / 1000) * 0.85);
		}
		playTrack(n, inMs);
	}

	/* ---------------- диалоги ---------------- */
	const blip: Record<Who, 'mmLoki' | 'mmHero' | 'mmText'> = { loki: 'mmLoki', hero: 'mmHero', none: 'mmText' };
	async function say(step: Step, bark = false): Promise<void> {
		const ep = G.epoch;
		const who: Who = step.l !== undefined ? 'loki' : step.h !== undefined ? 'hero' : 'none';
		const text = (step.l ?? step.h ?? step.n ?? '') as string;
		const port = who !== 'none';
		const size = bark ? 16 : 18;
		const maxW = bark ? (port ? 470 : 540) : port ? 446 : 530;
		const all = wrap((who === 'none' ? '* ' : '') + text, maxW, size);
		const per = bark ? 3 : 4;
		mm.line = text;
		if (!bark) mm.hint = false; // подсказка управления не закрывает окно диалога
		for (let i = 0; i < all.length; i += per) {
			const lines = all.slice(i, i + per);
			await new Promise<void>((res) => {
				const d: Dlg = { who, face: step.f ?? (who === 'loki' ? 'smirk' : 'neutral'), lines, full: lines.join('').length, n: 0, hold: 0, age: 0, bark, life: 0, res: () => G.epoch === ep && res() };
				if (bark) G.bark = d;
				else G.dlg = d;
			});
			if (G.epoch !== ep) return new Promise(() => {});
		}
	}
	async function runScript(steps: Step[]) {
		const ep = G.epoch;
		for (const s of steps) {
			if (G.epoch !== ep) return;
			if (s.wait) await wait(s.wait);
			else if (s.do) await (acts[s.do]?.() ?? Promise.resolve());
			else await say(s);
		}
	}
	/** реплики, пока игрок бежит (окно сверху, листаются сами) */
	function bark(steps: Step[]) {
		G.barkQ.push(steps);
		if (G.barking) return;
		G.barking = true;
		const ep = G.epoch;
		void (async () => {
			while (G.barkQ.length && G.epoch === ep) {
				const list = G.barkQ.shift()!;
				for (const s of list) {
					if (s.wait) await wait(s.wait);
					else if (!s.do) await say(s, true);
				}
			}
			if (G.epoch === ep) G.barking = false;
		})();
	}
	function think(text: string) {
		G.thought = { lines: wrap(text, 540, 16), n: 0, age: 0, life: 0 };
		G.thoughtsShown++;
		G.idle = 0;
		G.sinceThought = 0;
	}
	/** сколько мысль висит после того, как напечаталась (медленное чтение ≈ 15 знаков/с) */
	const thoughtLife = (full: number) => 3.2 + full * 0.065;
	function updateDlg(d: Dlg, dt: number) {
		d.age += dt;
		if (d.n < d.full) {
			if (d.hold > 0) d.hold -= dt;
			else {
				const before = Math.floor(d.n);
				d.n = Math.min(d.full, d.n + dt * (G.fast ? 4000 : 34));
				const flat = d.lines.join('');
				for (let i = before; i < Math.floor(d.n); i++) {
					const ch = flat[i];
					if (i % 2 === 0 && ch !== ' ') void audio.sfx(blip[d.who]);
					if ('.!?'.includes(ch) && flat[i + 1] !== '.' && i < d.full - 1) {
						d.hold = 0.28;
						d.n = i + 1;
						break;
					}
					if (ch === ',' || ch === ':') {
						d.hold = 0.1;
						d.n = i + 1;
						break;
					}
				}
			}
		} else if (G.fast && d.age > 0.02) close(d); // только в автотесте; игроку — по нажатию
	}
	function close(d: Dlg) {
		if (G.dlg === d) G.dlg = null;
		if (G.bark === d) G.bark = null;
		d.res();
	}

	/* ---------------- действия сценариев ({"do": …} в texts.json) ---------------- */
	const L = () => G.loki;
	const hero = () => G.hero;
	async function vanish(a: Actor) {
		void audio.sfx('mmSpark');
		sparkle(a.x, a.y - 12, 26);
		for (let i = 0; i < 12; i++) {
			a.vis = Math.max(0, 1 - (i + 1) / 12);
			await wait(0.08);
		}
		a.vis = 0;
	}
	async function appear(a: Actor) {
		void audio.sfx('mmSpark');
		sparkle(a.x, a.y - 12, 22);
		for (let i = 0; i < 10; i++) {
			a.vis = (i + 1) / 10;
			await wait(0.06);
		}
	}
	/** Локи протягивает предмет — он перелетает к героине (картинка артефакта, уменьшенная до «игрового» размера) */
	async function gift(img: HTMLImageElement) {
		const l = L();
		const hh = hero();
		L().gesture = 1.6;
		G.fly = { img, x0: l.x + 6, y0: l.y - 16, x1: hh.x, y1: hh.y - 20, t: 0, dur: 1.1, show: 0 };
		void audio.sfx('mmSpark');
		await wait(1.7);
		void audio.sfx('mmGift');
		sparkle(hh.x, hh.y - 30, 18);
		await wait(1.6);
		G.fly = null;
	}
	const acts: Record<string, () => Promise<void>> = {
		lokiTurn: async () => {
			faceTo(L(), hero());
			await wait(0.4);
		},
		lokiBow: async () => {
			L().dip = 0.7;
			await wait(0.7);
		},
		lokiPace: async () => {
			// театрально прохаживается, пока говорит (не ждём)
			const l = L();
			const x0 = l.x / TILE;
			const y0 = l.y / TILE;
			void (async () => {
				await walkTo(l, x0 - 2, y0 + 0.6, 34);
				await walkTo(l, x0, y0, 34);
				faceTo(l, hero());
			})();
		},
		lokiGesture: async () => {
			L().gesture = 1.8;
		},
		lokiToSign: async () => {
			// табличка с правилами висит у главной двери
			await walkTo(L(), MAZE.lokiSign.x, MAZE.lokiSign.y, 44);
			face(L(), 'up');
			face(hero(), 'up');
			await wait(0.6);
			faceTo(L(), hero());
		},
		lokiToDoor: async () => {
			const l = L();
			const hh = hero();
			const a = walkPath(l, MAZE.lokiPath, 46);
			await wait(0.5);
			await walkPath(hh, MAZE.heroPath, 50);
			await a;
			face(l, 'right');
			face(hh, 'up');
			await wait(0.3);
		},
		openDoor: async () => {
			const l = L();
			face(l, 'up');
			l.gesture = 2.2;
			await wait(0.6);
			void audio.sfx('mmDoor');
			stopTrack(350); // музыка второго акта обрывается — акцент
			G.shake = calm ? 0 : 0.8;
			for (let i = 0; i <= 20; i++) {
				G.door.open = i / 20;
				await wait(0.07);
			}
			void audio.sfx('mmShine');
			G.fadeCol = '#fff6d8';
			G.fade = 0.85;
			G.fadeTo = 0;
			G.fadeV = 0.9;
			G.door.light = 1;
			// лабиринт перекрашивается волной от двери и «плывёт»: правила нарушены — пространство меняется
			G.img2 = renderMaze(G.map, PAL.p3);
			G.blendMode = 'ripple';
			G.ripple = { x: (MAZE.door.x + 1) * TILE, y: MAZE.door.y * TILE };
			G.blend = 0;
			G.blendV = 0.38;
			G.warp = calm ? 0 : 1;
			for (let i = 0; i < 40; i++) {
				const a = Math.PI * (0.15 + Math.random() * 0.7);
				const v = 20 + Math.random() * 50;
				G.parts.push({ x: (MAZE.door.x + 1) * TILE, y: MAZE.door.y * TILE + 8, vx: Math.cos(a) * v * (Math.random() < 0.5 ? -1 : 1), vy: Math.sin(a) * v, life: 1.2 + Math.random() * 1.6, col: Math.random() < 0.6 ? '#ffd84a' : '#fff6d8' });
			}
			playTrack(TRACK[3], 2600); // музыка погони начинается вместе с новым пространством
			await wait(2.8);
			await walkTo(l, MAZE.lokiAside.x, MAZE.lokiAside.y, 40);
			faceTo(l, hero());
			face(hero(), 'left');
			await wait(0.6);
		},
		lokiArrive: async () => {
			const l = L();
			l.x = 0.4 * TILE;
			l.y = 13.4 * TILE;
			l.vis = 1;
			await walkTo(l, MEADOW.lokiOut.x, MEADOW.lokiOut.y, 40);
			face(l, 'down');
			// поправляет костюм
			l.dip = 0.5;
			await wait(0.6);
			l.gesture = 0.8;
			await wait(0.9);
			faceTo(l, hero());
			faceTo(hero(), l);
		},
		lokiLook: async () => {
			faceTo(L(), hero());
			await wait(0.8);
		},
		lokiHorizon: async () => {
			face(L(), 'up');
			await wait(1.4);
		},
		lokiTurnBack: async () => {
			faceTo(L(), hero());
			await wait(0.5);
		},
		giftTape: () => gift(GIFT.tape),
		giftJoker: () => gift(GIFT.joker),
		/** окно «ПОЛУЧЕНЫ АРТЕФАКТЫ»; предметы сразу ложатся в архив (без повторов при новом прохождении) */
		giftsPopup: async () => {
			gifts();
			void audio.sfx('mmUnlock');
			await new Promise<void>((res) => {
				const ep = G.epoch;
				G.popup = { t: 0, res: () => G.epoch === ep && res() };
			});
		},
		lokiStepBack: async () => {
			const l = L();
			await walkTo(l, l.x / TILE + 1.6, l.y / TILE + 0.3, 30);
			faceTo(l, hero());
		},
		lokiSmile: async () => {
			L().dip = 0.4;
		},
		lokiVanish: async () => {
			await wait(0.6);
			await vanish(L());
			await wait(1.2);
		}
	};

	/* ---------------- частицы-искры ---------------- */
	function sparkle(x: number, y: number, n: number) {
		for (let i = 0; i < n; i++) {
			const a = Math.random() * Math.PI * 2;
			const v = 10 + Math.random() * 30;
			G.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 18, life: 0.6 + Math.random() * 0.7, col: Math.random() < 0.55 ? '#5dff8a' : '#ffd84a' });
		}
	}

	/* ---------------- загрузка карт ---------------- */
	function setMap(kind: 'maze' | 'chase' | 'meadow', pal: 'p1' | 'p2' | 'p3' = 'p1') {
		G.map = kind === 'maze' ? MAZE.map() : kind === 'chase' ? CHASE.map() : MEADOW.map();
		G.img = kind === 'meadow' ? renderMeadow(G.map) : renderMaze(G.map, PAL[pal]);
		G.img2 = null;
		G.blend = 0;
		G.blendV = 0;
		G.blockers = kind === 'maze' ? [{ x: MAZE.sign.x * TILE + 2, y: MAZE.sign.y * TILE + 6, w: 12, h: 10 }] : [];
		G.st.on = false;
		G.st.I = 0;
		G.st.fog = 0;
		G.flies = [];
		if (kind === 'meadow')
			for (let i = 0; i < 6; i++) G.flies.push({ x: (6 + Math.random() * 20) * TILE, y: (8 + Math.random() * 11) * TILE, ph: Math.random() * 9, c: ['#fff6d8', '#ffd84a', '#b9a2ff'][i % 3] });
	}

	/** Полный сброс перед актом: старые сценарии «засыпают» */
	function reset() {
		G.epoch++;
		G.timers = [];
		G.moves = [];
		G.dlg = null;
		G.bark = null;
		G.barkQ = [];
		G.barking = false;
		G.thought = null;
		G.card = null;
		G.intro = [];
		G.parts = [];
		G.fly = null;
		G.popup = null;
		G.focus = null;
		G.warp = 0;
		G.jump = { t: 0, air: false, extra: 0 };
		G.f = {};
		G.end = [];
		G.freeze = true;
		G.door = { open: 0, light: 0 };
		G.shake = 0;
		G.fadeCol = '#000';
		G.st = { on: false, f: -5, v: 0, I: 0, dist: null, duck: 1, words: [], shades: [], spawn: 0, fog: 0 };
		G.thoughtsShown = 0;
		G.sinceThought = 0;
		G.idle = 0;
		audio.duck(1, 200);
		mm.hint = false;
		mm.line = '';
	}
	function fadeIn(sec: number) {
		G.fadeTo = 0;
		G.fadeV = 1 / sec;
	}
	function fadeOut(sec: number, col = '#000') {
		G.fadeCol = col;
		G.fadeTo = 1;
		G.fadeV = 1 / sec;
		return wait(sec);
	}
	const card = (i: number) => (G.card = { text: T.acts[i - 1], t: 0 });
	/** героиню поставить на место (и запомнить его как «твёрдый пол») */
	function place(x: number, y: number, dir: Dir) {
		G.hero = actor(x, y, dir);
		G.safe = { x: G.hero.x, y: G.hero.y };
	}

	/* ================= ACT 01. THE SPIRAL ================= */
	async function act1() {
		reset();
		G.act = 1;
		G.scene = 'intro';
		setMap('maze', 'p1');
		place(MAZE.start.x, MAZE.start.y, 'right');
		G.loki = actor(MAZE.loki.x, MAZE.loki.y, 'up', 1); // Локи уже в последней комнате, читает правила у двери
		G.fade = 1;
		G.fadeTo = 1;
		await wait(0.9);
		for (const line of T.intro) {
			G.intro.push({ text: line, n: 0 });
			await wait(line.length / 16 + 1.1);
		}
		await wait(1.8);
		for (let i = 0; i < 10; i++) {
			G.introA = 1 - (i + 1) / 10;
			await wait(0.07);
		}
		G.intro = [];
		G.introA = 1;
		G.scene = 'play';
		playTrack(TRACK[1], 2500);
		fadeIn(2.4);
		card(1);
		await wait(3.2); // героиня стоит несколько секунд
		G.freeze = false;
		G.f.roam = true;
		mm.hint = true;
		void wait(10).then(() => (mm.hint = false));
	}

	/** проверки свободной прогулки ACT 01 (каждый кадр) */
	function roam1(dt: number) {
		const hh = G.hero;
		const tx = Math.floor(hh.x / TILE);
		const ty = Math.floor((hh.y - 2) / TILE);
		// мысли — редко и в разных комнатах: по одной на комнату, не чаще раза в 20 с;
		// если долго ничего не происходит (50 с) — одна мысль и в коридоре
		G.sinceThought += dt;
		if (!G.thought && !G.f.met && G.thoughtsShown < T.act1.thoughts.length) {
			const idx = MAZE.thoughts.findIndex((z, i) => !G.f['tz' + i] && inRect(z, tx, ty));
			if ((idx >= 0 && G.sinceThought > 20) || G.sinceThought > 50) {
				if (idx >= 0) G.f['tz' + idx] = true;
				think(T.act1.thoughts[G.thoughtsShown]);
			}
		}
		// последняя комната: у главной двери — Локи
		if (!G.f.met && inRect(MAZE.room, tx, ty) && !G.dlg && !G.jump.air) {
			G.f.met = true;
			void meetLoki();
		}
	}
	/** Встреча: музыка второго акта начинается сразу, камера берёт обоих в кадр, затем разговор */
	async function meetLoki() {
		const ep = G.epoch;
		G.freeze = true;
		G.hero.moving = false;
		G.thought = null;
		checkpoint(2);
		void switchTrack(TRACK[2], 1600, 1800); // первый трек затихает, второй входит — без наложения
		G.focus = { x: (G.hero.x + G.loki.x) / 2, y: (G.hero.y + G.loki.y) / 2 };
		faceTo(G.hero, G.loki);
		await wait(0.8);
		await walkTo(G.hero, MAZE.hero.x, MAZE.hero.y, 46);
		face(G.hero, 'up');
		G.focus = { x: (MAZE.hero.x * TILE + G.loki.x) / 2, y: (MAZE.hero.y * TILE + G.loki.y) / 2 };
		if (G.epoch !== ep) return;
		await runScript(T.act1.loki as Step[]);
		if (G.epoch !== ep) return;
		await act2(false);
	}

	/* ================= ACT 02. THE TRICKSTER ================= */
	async function act2(fresh: boolean) {
		if (fresh) {
			reset();
			setMap('maze', 'p1');
			place(MAZE.hero.x, MAZE.hero.y, 'up');
			G.loki = actor(MAZE.loki.x, MAZE.loki.y, 'up');
			G.focus = { x: (G.hero.x + G.loki.x) / 2, y: (G.hero.y + G.loki.y) / 2 };
			G.fade = 1;
			fadeIn(1.4);
			playTrack(TRACK[2], 1800);
		}
		G.freeze = true;
		G.f.roam = false;
		G.thought = null;
		G.act = 2;
		G.scene = 'play';
		checkpoint(2);
		// комната теплеет: зелёный и золото — пришёл трикстер
		G.img2 = renderMaze(G.map, PAL.p2);
		G.blendMode = 'fade';
		G.blend = 0;
		G.blendV = 0.4;
		card(2);
		await wait(1.2);
		await runScript(T.act2 as Step[]);
		// героиня проходит в открытую дверь
		await walkTo(G.hero, MAZE.door.x + 1, MAZE.door.y + 1.2, 46);
		G.hero.vis = 0.0;
		await fadeOut(1.1, '#fff6d8');
		void act3(false);
	}

	/* ================= ACT 03. THE CHASE ================= */
	function bfs(m: GameMap, ox: number, oy: number) {
		const d = new Int32Array(m.w * m.h).fill(-1);
		const q = [oy * m.w + ox];
		d[q[0]] = 0;
		for (let i = 0; i < q.length; i++) {
			const p = q[i];
			const x = p % m.w;
			const y = (p / m.w) | 0;
			for (const [nx, ny] of [
				[x + 1, y],
				[x - 1, y],
				[x, y + 1],
				[x, y - 1]
			]) {
				if (isSolid(m, nx, ny)) continue;
				const n = ny * m.w + nx;
				if (d[n] >= 0) continue;
				d[n] = d[p] + 1;
				q.push(n);
			}
		}
		return d;
	}
	async function act3(fresh: boolean) {
		reset();
		G.act = 3;
		G.scene = 'play';
		checkpoint(3);
		setMap('chase', 'p3');
		place(CHASE.start.x, CHASE.start.y, 'up');
		G.loki = actor(CHASE.lokiStart.x, CHASE.lokiStart.y, 'up');
		G.st.dist = bfs(G.map, CHASE.origin.x, CHASE.origin.y);
		G.fadeCol = fresh ? '#000' : '#fff6d8';
		G.fade = 1;
		fadeIn(1.6);
		playTrack(TRACK[3], fresh ? 1800 : 2600);
		card(3);
		await wait(2.2);
		// из двери за спиной выползает The Static
		G.st.on = true;
		G.st.f = -0.5;
		G.st.v = 1.1;
		void audio.sfx('mmStatic');
		await wait(1.3);
		face(G.hero, 'down');
		face(G.loki, 'down');
		await wait(1.0);
		G.st.v = 0.08; // пока говорят — туман едва ползёт
		await runScript(T.act3.start as Step[]);
		face(G.hero, 'up');
		void vanish(G.loki);
		G.freeze = false;
		G.f.chase = true;
		G.f.chaseT = 0;
		bark(T.act3.run as Step[]);
		mm.hint = true; // напомнить про прыжок
		void wait(7).then(() => (mm.hint = false));
	}
	function chase(dt: number) {
		const st = G.st;
		const hh = G.hero;
		const m = G.map;
		const tx = Math.floor(hh.x / TILE);
		const ty = Math.floor((hh.y - 2) / TILE);
		const dP = st.dist ? Math.max(0, st.dist[ty * m.w + tx]) : 99;
		const gap = dP - st.f;
		G.f.chaseT = (G.f.chaseT as number) + dt;
		const calmZone = CHASE.safe.some((q) => inRect(q, tx, ty));
		// скорость фронта «резинкой»: отстала — догоняет, накрыл — почти стоит, чтобы можно было вырваться.
		// Чем дальше — тем настойчивее (нарастающая динамика); у ламп — передышка; пока висит реплика — медленнее.
		const press = 1 + Math.min(0.35, dP / 1100);
		let v = st.I > 0.3 ? 1.3 : gap > 12 ? 6.8 : gap > 6 ? 4.6 * press : 3.4 * press;
		if (calmZone) v = Math.min(v, gap > 8 ? 3 : 0.6);
		if (G.bark && G.bark.n >= G.bark.full) v *= 0.6;
		st.v = v;
		G.f.calm = calmZone;
		if (gap < 2.2 && (G.f.chaseT as number) > 8 && !G.f.close) {
			G.f.close = true;
			bark(T.act3.close as Step[]);
		}
		if (!G.f.left && inRect(CHASE.zoneLeft, tx, ty)) {
			G.f.left = true;
			G.loki = actor(CHASE.lokiFork.x, CHASE.lokiFork.y, 'down', 0);
			void appear(G.loki).then(() => (G.loki.gesture = 3.5));
			bark(T.act3.left as Step[]);
		}
		// Локи у развилки исчезает, когда героиня ушла дальше (в любую сторону)
		if (G.f.left && !G.f.leftGone && G.loki.vis > 0.9 && (ty < CHASE.rooms.fork.y - 2 || tx > CHASE.rooms.fork.x + CHASE.rooms.fork.w + 1)) {
			G.f.leftGone = true;
			void vanish(G.loki);
		}
		if (!G.f.close && inRect(CHASE.zoneClose, tx, ty)) {
			G.f.close = true;
			bark(T.act3.close as Step[]);
		}
		if (!G.f.light && inRect(CHASE.zoneLight, tx, ty)) {
			G.f.light = true;
			G.loki = actor(CHASE.lokiLight.x, CHASE.lokiLight.y, 'left', 0);
			void appear(G.loki).then(() => (G.loki.gesture = 2));
			bark(T.act3.light as Step[]);
		}
		if (G.f.light && !G.f.lightGone && G.loki.vis > 0.9 && Math.hypot(hh.x - G.loki.x, hh.y - G.loki.y) < 44) {
			G.f.lightGone = true;
			void vanish(G.loki);
		}
		if (tx >= CHASE.exitX && !G.f.out) {
			G.f.out = true;
			void toMeadow();
		}
	}
	async function toMeadow() {
		const ep = G.epoch;
		G.freeze = true;
		G.f.chase = false;
		G.st.v = 0;
		const hh = G.hero;
		void walkTo(hh, hh.x / TILE + 2.5, hh.y / TILE, 70);
		// реплики не обрываются: сначала дочитать всё, что Локи успел сказать
		while ((G.bark || G.barkQ.length || G.barking) && G.epoch === ep) await wait(0.1);
		if (G.epoch !== ep) return;
		await fadeOut(0.9, '#fff6d8');
		reset();
		G.act = 3;
		setMap('meadow');
		place(MEADOW.start.x, MEADOW.start.y, 'right');
		G.loki = actor(0, 0, 'right', 0);
		G.st.fog = 1; // туман остановился у входа и тает
		G.fadeCol = '#fff6d8';
		G.fade = 1;
		fadeIn(1.4);
		stopTrack(2800); // музыка погони заканчивается
		await walkTo(G.hero, 4.2, 13.6, 64);
		face(G.hero, 'right');
		await wait(0.8);
		face(G.hero, 'left');
		await wait(3.4); // несколько секунд тишины
		await runScript(T.act3.safe as Step[]);
		await wait(0.8);
		void act4(false);
	}

	/* ================= ACT 04. A DIFFERENT PERSPECTIVE ================= */
	async function act4(fresh: boolean) {
		if (fresh) {
			reset();
			setMap('meadow');
			place(4.2, 13.6, 'right');
			G.loki = actor(MEADOW.lokiOut.x, MEADOW.lokiOut.y, 'right');
			G.fade = 1;
			fadeIn(1.4);
		}
		G.act = 4;
		G.scene = 'play';
		checkpoint(4);
		playTrack(TRACK[4], 2400);
		card(4);
		await wait(1.2);
		await walkTo(G.loki, MEADOW.loki.x, MEADOW.loki.y, 34);
		face(G.loki, 'up');
		// поляну можно спокойно обойти: Локи ждёт у обрыва, разговор — когда подойдёшь (E)
		G.freeze = false;
		G.f.canTalk4 = true;
		mm.hint = true;
		void wait(6).then(() => (mm.hint = false));
	}
	async function talk4() {
		G.f.canTalk4 = false;
		G.freeze = true;
		G.hero.moving = false;
		await walkTo(G.hero, MEADOW.hero.x, MEADOW.hero.y, 50);
		face(G.hero, 'up');
		await wait(1.6);
		face(G.hero, 'right');
		await runScript(T.act4 as Step[]);
		await ending();
	}

	/* ================= финал и достижение ================= */
	async function ending() {
		G.scene = 'end';
		await fadeOut(2.6);
		audio.duck(0.55, 2500);
		await wait(1.0);
		G.end.push({ text: T.end[0], n: 0 });
		await wait(2.0);
		G.end.push({ text: T.end[1], n: 0 });
		await wait(3.2);
		G.end = [];
		finish(); // достижение TRICKSTER → коллекция достижений архива (подарки уже на полке)
		audio.duck(1, 2000);
		G.scene = 'awards';
		G.awardT = 0;
		void audio.sfx('mmUnlock');
		void wait(0.5).then(() => audio.sfx('mmShine'));
		await wait(3.6);
		mm.screen = 'done';
	}
	function showAwards() {
		reset();
		G.scene = 'awards';
		G.awardT = 99;
		G.fade = 0;
		G.fadeTo = 0;
		mm.screen = 'awards';
	}

	/* ---------------- взаимодействие ---------------- */
	const inRect = (q: Rect, tx: number, ty: number) => tx >= q.x && tx < q.x + q.w && ty >= q.y && ty < q.y + q.h;
	/** что перед героиней (табличка, дверь, надпись, Локи) */
	function facing() {
		const hh = G.hero;
		const v = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[hh.dir];
		const px = hh.x + v[0] * 11;
		const py = hh.y - 3 + v[1] * 11;
		const tx = Math.floor(px / TILE);
		const ty = Math.floor(py / TILE);
		if (G.loki.vis > 0.9 && Math.hypot(hh.x - G.loki.x, hh.y - G.loki.y) < 30 && G.f.canTalk4) return 'loki';
		if (G.map.kind !== 'maze' || G.act > 2) return null;
		if (Math.abs(px - (MAZE.sign.x + 0.5) * TILE) < 16 && Math.abs(py - (MAZE.sign.y + 0.6) * TILE) < 24) return 'sign';
		if (ty === MAZE.plaque.y && tx === MAZE.plaque.x) return 'sign';
		if (ty === MAZE.door.y && (tx === MAZE.door.x || tx === MAZE.door.x + 1)) return 'door';
		const w = MAZE.walls.find((q) => q.x === tx && q.y === ty);
		return w ? 'wall:' + w.key : null;
	}
	async function interact(what: string) {
		G.freeze = true;
		G.hero.moving = false;
		if (what === 'loki') {
			if (G.f.canTalk4) void talk4();
			return;
		}
		if (what === 'sign') {
			for (const p of T.act1.rules) await say({ n: p });
			G.f.signRead = true;
		} else if (what === 'door') {
			void audio.sfx('deny');
			for (const p of T.act1.door) await say({ n: p });
		} else if (what.startsWith('wall:')) {
			const key = what.slice(5) as keyof typeof T.act1.walls;
			await say({ n: T.act1.walls[key] });
		}
		G.freeze = false;
	}
	/** E / Enter / касание: листать реплики, закрыть окно подарков, посмотреть, заговорить */
	function action() {
		if (G.paused) return;
		if (G.popup) {
			if (G.popup.t > (G.fast ? 0.04 : 0.6)) {
				void audio.sfx('mmText');
				const p = G.popup;
				G.popup = null;
				p.res();
			}
			return;
		}
		const d = G.dlg ?? G.bark;
		if (d) {
			if (d.n < d.full) {
				d.n = d.full;
				d.hold = 0;
			} else if (d.age > 0.15) {
				void audio.sfx('mmText');
				close(d);
			}
			return;
		}
		if (G.freeze || G.scene !== 'play') return;
		const what = facing();
		if (what) void interact(what);
	}
	/** ПРОБЕЛ: в разговоре — листать (как Enter); на ходу — прыжок (реплики погони листаются E/Enter) */
	function space() {
		if (G.paused) return;
		if (G.popup || G.dlg || G.scene !== 'play' || G.freeze) return action();
		jump();
	}
	function jump() {
		if (G.jump.air || G.freeze || G.dlg || G.scene !== 'play') return;
		G.jump = { t: 0, air: true, extra: 0 };
		void audio.sfx('mmJump');
	}

	/* ---------------- движение героини, столкновения ---------------- */
	/** стены всегда; препятствия (трещины, лужи, ящики, камни) — только когда героиня на земле */
	function blocked(x: number, y: number, air = false) {
		const x0 = x - 5;
		const x1 = x + 5;
		const y0 = y - 6;
		const y1 = y - 1;
		for (const [cx, cy] of [
			[x0, y0],
			[x1, y0],
			[x0, y1],
			[x1, y1]
		]) {
			const tx = Math.floor(cx / TILE);
			const ty = Math.floor(cy / TILE);
			if (isSolid(G.map, tx, ty)) return true;
			if (!air && hazAt(G.map, tx, ty)) return true;
		}
		return G.blockers.some((b) => x1 > b.x && x0 < b.x + b.w && y1 > b.y && y0 < b.y + b.h);
	}
	const onHaz = (x: number, y: number) => {
		for (const [cx, cy] of [
			[x - 5, y - 6],
			[x + 5, y - 6],
			[x - 5, y - 1],
			[x + 5, y - 1]
		])
			if (hazAt(G.map, Math.floor(cx / TILE), Math.floor(cy / TILE))) return true;
		return false;
	};
	function moveHero(dt: number) {
		const hh = G.hero;
		const J = G.jump;
		let dx = 0;
		let dy = 0;
		if (k.KeyA || k.ArrowLeft || bridge.vk.left) dx -= 1;
		if (k.KeyD || k.ArrowRight || bridge.vk.right) dx += 1;
		if (k.KeyW || k.ArrowUp || bridge.vk.up) dy -= 1;
		if (k.KeyS || k.ArrowDown || bridge.vk.down) dy += 1;
		const keysOn = dx !== 0 || dy !== 0;
		// в прыжке без стрелок — летим туда, куда смотрим (можно прыгать с места)
		if (J.air && !keysOn) {
			const v = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[hh.dir];
			dx = v[0];
			dy = v[1];
		}
		hh.moving = keysOn && !J.air;
		if (J.air) {
			J.t += dt;
			hh.z = J.t < JUMP_T ? Math.sin((J.t / JUMP_T) * Math.PI) * JUMP_H : 1;
			if (J.t >= JUMP_T) {
				// приземление: если под ногами препятствие — дотягиваем прыжок вперёд, в крайнем случае — назад на твёрдое
				if (onHaz(hh.x, hh.y)) {
					J.extra += dt;
					if (J.extra > 0.45) {
						hh.x = G.safe.x;
						hh.y = G.safe.y;
						land();
					}
				} else land();
			}
		}
		if (!keysOn && !J.air) return;
		if (dx && dy) {
			dx *= Math.SQRT1_2;
			dy *= Math.SQRT1_2;
		}
		if (keysOn) hh.dir = dy < 0 && Math.abs(dy) >= Math.abs(dx) ? 'up' : dy > 0 && Math.abs(dy) >= Math.abs(dx) ? 'down' : dx < 0 ? 'left' : 'right';
		const base = G.act === 3 ? RUN : WALK;
		const sp = base * (1 - 0.5 * G.st.I) * (J.air ? 1.15 : 1);
		if (!J.air) hh.walk += dt * (base / WALK);
		// по осям отдельно и по пикселю — в стенах не застревает и вдоль стен скользит
		const step = (v: number, axis: 'x' | 'y') => {
			const n = Math.abs(v);
			const s = Math.sign(v);
			for (let i = 0; i < Math.ceil(n); i++) {
				const d = Math.min(1, n - i) * s;
				const nx = axis === 'x' ? hh.x + d : hh.x;
				const ny = axis === 'y' ? hh.y + d : hh.y;
				if (blocked(nx, ny, J.air)) return;
				hh.x = nx;
				hh.y = ny;
			}
		};
		step(dx * sp * dt, 'x');
		step(dy * sp * dt, 'y');
		if (!J.air && !onHaz(hh.x, hh.y)) G.safe = { x: hh.x, y: hh.y };
	}
	function land() {
		const hh = G.hero;
		G.jump = { t: 0, air: false, extra: 0 };
		hh.z = 0;
		hh.dip = 0.25; // лёгкое «приседание» при приземлении
		void audio.sfx('mmLand');
		for (let i = 0; i < 7; i++) G.parts.push({ x: hh.x + (Math.random() - 0.5) * 12, y: hh.y - 1, vx: (Math.random() - 0.5) * 30, vy: -8 - Math.random() * 10, life: 0.35 + Math.random() * 0.25, col: '#8f8aa8' });
		G.safe = { x: hh.x, y: hh.y };
	}

	/* ================= обновление ================= */
	function update(dt: number) {
		if (G.paused) return;
		const t = dt * speedK();
		G.t += dt;
		// ожидания сценариев
		for (const tm of G.timers.slice()) {
			tm.t -= t;
			if (tm.t <= 0) {
				G.timers.splice(G.timers.indexOf(tm), 1);
				tm.res();
			}
		}
		if (G.dlg) updateDlg(G.dlg, dt);
		if (G.bark) updateDlg(G.bark, dt);
		if (G.thought) {
			const th = G.thought;
			th.age += dt;
			const full = th.lines.join('').length;
			const before = Math.floor(th.n);
			th.n = Math.min(full, th.n + dt * 26);
			if (Math.floor(th.n) > before && before % 3 === 0) void audio.sfx('mmThink');
			if (th.n >= full) th.life += dt;
			if (th.life > thoughtLife(full)) G.thought = null;
		}
		for (const it of G.intro) it.n = Math.min(it.text.length, it.n + dt * 16);
		for (const it of G.end) it.n = Math.min(it.text.length, it.n + dt * 12);
		if (G.card) {
			G.card.t += dt;
			if (G.card.t > 3.6) G.card = null;
		}
		// скриптовая ходьба
		for (const mv of G.moves.slice()) {
			const a = mv.a;
			const dx = mv.x - a.x;
			const dy = mv.y - a.y;
			const dist = Math.hypot(dx, dy);
			const st = mv.speed * t;
			a.moving = true;
			a.walk += t;
			a.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
			if (dist <= st) {
				a.x = mv.x;
				a.y = mv.y;
				a.moving = false;
				G.moves.splice(G.moves.indexOf(mv), 1);
				mv.res();
			} else {
				a.x += (dx / dist) * st;
				a.y += (dy / dist) * st;
			}
		}
		const scripted = (a: Actor) => G.moves.some((m) => m.a === a);
		if (!G.freeze && !G.dlg && G.scene === 'play') moveHero(dt);
		else {
			if (!scripted(G.hero)) G.hero.moving = false;
			if (G.jump.air) {
				// сцена остановила героиню в прыжке — мягко ставим на пол (на твёрдое место)
				if (onHaz(G.hero.x, G.hero.y)) {
					G.hero.x = G.safe.x;
					G.hero.y = G.safe.y;
				}
				land();
			}
		}
		for (const a of [G.hero, G.loki]) {
			a.gesture = Math.max(0, a.gesture - dt);
			a.dip = Math.max(0, a.dip - dt);
		}
		if (G.f.roam && !G.freeze && G.act === 1) roam1(dt);
		// туман
		const st = G.st;
		if (st.on) {
			st.f += st.v * t;
			if (G.f.chase) chase(dt);
			const m = G.map;
			const tx = Math.floor(G.hero.x / TILE);
			const ty = Math.floor((G.hero.y - 2) / TILE);
			const dP = st.dist ? Math.max(0, st.dist[ty * m.w + tx]) : 99;
			// у ламп помехи уходят быстрее — можно отдышаться
			const target = Math.min(1, Math.max(0, (st.f - dP + 0.4) / 1.4)) * (G.f.calm ? 0.35 : 1);
			st.I += (target - st.I) * Math.min(1, dt * 3);
			const duck = 1 - 0.65 * st.I;
			if (Math.abs(duck - st.duck) > 0.05) {
				st.duck = duck;
				audio.duck(duck, 250);
			}
			st.spawn -= dt;
			if (st.spawn <= 0) {
				st.spawn = calm ? 1.2 : 0.55;
				spawnInFog();
			}
		}
		if (st.fog > 0) st.fog = Math.max(0, st.fog - dt / 4.5);
		for (const w of st.words) w.life -= dt;
		st.words = st.words.filter((w) => w.life > 0);
		for (const s of st.shades) s.life -= dt;
		st.shades = st.shades.filter((s) => s.life > 0);
		// эффекты
		if (G.blendV) G.blend = Math.min(1, G.blend + G.blendV * t);
		if (G.fade !== G.fadeTo) {
			const d = G.fadeV * t;
			G.fade = G.fade < G.fadeTo ? Math.min(G.fadeTo, G.fade + d) : Math.max(G.fadeTo, G.fade - d);
		}
		G.shake = Math.max(0, G.shake - dt);
		for (const p of G.parts) {
			p.x += p.vx * dt;
			p.y += p.vy * dt;
			p.vy += 12 * dt;
			p.life -= dt;
		}
		G.parts = G.parts.filter((p) => p.life > 0);
		if (G.fly) G.fly.t += t;
		if (G.popup) {
			G.popup.t += dt;
			if (G.fast && G.popup.t > 0.05) action(); // автотест не ждёт чтения
		}
		G.warp = Math.max(0, G.warp - dt * 0.45);
		for (const b of G.flies) {
			b.ph += dt;
			b.x += Math.cos(b.ph * 0.7) * 10 * dt;
			b.y += Math.sin(b.ph * 1.3) * 6 * dt;
		}
		if (G.scene === 'awards') G.awardT += dt;
		// камера следует за героиней
		const mw = G.map.w * TILE;
		const mh = G.map.h * TILE;
		const fx = G.focus ? G.focus.x : G.hero.x;
		const fy = G.focus ? G.focus.y : G.hero.y;
		const tx = mw <= W ? (mw - W) / 2 : Math.min(mw - W, Math.max(0, fx - W / 2));
		const ty = mh <= H ? (mh - H) / 2 : Math.min(mh - H, Math.max(0, fy - 14 - H / 2));
		const kk = Math.min(1, dt * (G.focus ? 2.5 : 8)); // на встрече камера плавно «переезжает»
		G.camF.x += (tx - G.camF.x) * kk;
		G.camF.y += (ty - G.camF.y) * kk;
		if (Math.abs(tx - G.camF.x) > 200 || Math.abs(ty - G.camF.y) > 200) {
			G.camF.x = tx;
			G.camF.y = ty;
		}
		G.cam.x = Math.round(G.camF.x);
		G.cam.y = Math.round(G.camF.y);
		canvas.dataset.act = String(G.act);
		canvas.dataset.state = G.scene;
		canvas.dataset.static = G.st.I.toFixed(2);
		canvas.dataset.jump = G.jump.air ? '1' : '0';
	}
	function spawnInFog() {
		const st = G.st;
		const m = G.map;
		if (!st.dist) return;
		for (let i = 0; i < 12; i++) {
			const tx = Math.floor(G.cam.x / TILE + Math.random() * (W / TILE));
			const ty = Math.floor(G.cam.y / TILE + Math.random() * (H / TILE));
			if (isSolid(m, tx, ty)) continue;
			const d = st.dist[ty * m.w + tx];
			if (d < 0 || st.f - d < 1.5) continue;
			if (Math.random() < 0.72) st.words.push({ s: words[Math.floor(Math.random() * words.length)], x: tx * TILE + 2, y: ty * TILE + 4, life: 1.1 });
			else st.shades.push({ x: tx * TILE + 8, y: ty * TILE + 14, life: 1.3 });
			return;
		}
	}

	/* ================= отрисовка ================= */
	function sprite(a: Actor, who: 'hero' | 'loki') {
		if (a.vis <= 0) return;
		const sh = who === 'hero' ? A.hero : A.loki;
		const cyc = [1, 0, 2, 0][Math.floor(a.walk * 8) % 4];
		let img = sh.frames[a.dir][a.z > 0.5 ? 1 : a.moving ? cyc : 0];
		if (who === 'loki' && a.gesture > 0 && !a.moving && a.dir === 'down' && sh.gesture) img = sh.gesture;
		const dip = a.dip > 0 ? Math.round(Math.sin((a.dip / 0.7) * Math.PI) * 2) : 0;
		const x = Math.round(a.x - G.cam.x - 8);
		const y = Math.round(a.y - G.cam.y - img.height + 1 + dip - a.z);
		// тень остаётся на полу и сжимается в прыжке
		const sw = Math.round(10 - a.z * 0.45);
		wg.fillStyle = 'rgba(0,0,0,.28)';
		wg.fillRect(x + 8 - Math.round(sw / 2), Math.round(a.y - G.cam.y) - 1, sw, 2);
		if (a.vis >= 1) {
			wg.drawImage(img, x, y);
			return;
		}
		// растворение / появление по пикселям
		for (let yy = 0; yy < img.height; yy += 1)
			for (let xx = 0; xx < img.width; xx += 1) {
				if (hash(xx, yy, 5) > a.vis) continue;
				wg.drawImage(img, xx, yy, 1, 1, x + xx, y + yy, 1, 1);
			}
	}
	function drawMazeObjects() {
		const cx = G.cam.x;
		const cy = G.cam.y;
		const pal = G.act >= 2 && G.blend > 0.5 ? (G.blendMode === 'ripple' ? PAL.p3 : PAL.p2) : PAL.p1;
		// надписи на стенах — каракули
		for (const w of MAZE.walls) {
			const x = w.x * TILE - cx;
			const y = w.y * TILE - cy;
			if (x < -16 || y < -16 || x > W || y > H) continue;
			wg.fillStyle = pal.ink;
			for (let i = 0; i < 5; i++) wg.fillRect(x + 2 + i * 2 + (hash(w.x, w.y, i) > 0.5 ? 1 : 0), y + 6 + Math.round(hash(w.x, i) * 2), 2, 1);
			wg.fillRect(x + 3, y + 10, 9, 1);
		}
		// главная дверь
		const dx = MAZE.door.x * TILE - cx;
		const dy = (MAZE.door.y - 1) * TILE - cy;
		const o = G.door.open;
		if (G.door.light > 0 || o > 0) {
			wg.fillStyle = '#fff6d8';
			wg.fillRect(dx + 2, dy + 2, 28, 30);
			wg.fillStyle = '#ffd36b';
			wg.fillRect(dx + 6, dy + 6, 20, 26);
		} else {
			wg.fillStyle = '#05050a';
			wg.fillRect(dx + 2, dy + 2, 28, 30);
		}
		const half = (sx: number, sgn: number) => {
			const x = Math.round(dx + sx + sgn * o * 14);
			wg.fillStyle = '#3a3550';
			wg.fillRect(x, dy + 2, 14, 30);
			wg.fillStyle = '#4c466a';
			wg.fillRect(x + 1, dy + 3, 12, 2);
			wg.fillStyle = '#26223a';
			for (let i = 0; i < 4; i++) wg.fillRect(x + 2, dy + 8 + i * 6, 10, 1);
			wg.fillStyle = '#8b86a8';
			wg.fillRect(x + (sgn < 0 ? 11 : 2), dy + 17, 1, 3);
		};
		wg.save();
		wg.beginPath();
		wg.rect(dx + 2, dy + 2, 28, 30);
		wg.clip();
		half(2, -1);
		half(16, 1);
		wg.restore();
		wg.fillStyle = '#16141f';
		wg.fillRect(dx, dy, 32, 2);
		wg.fillRect(dx, dy, 2, 32);
		wg.fillRect(dx + 30, dy, 2, 32);
		if (o === 0) {
			// табличка «ДОСТУП ЗАПРЕЩЁН»
			wg.fillStyle = '#b8323f';
			wg.fillRect(dx + 9, dy + 9, 14, 6);
			wg.fillStyle = '#f2e9e9';
			wg.fillRect(dx + 11, dy + 11, 10, 1);
			wg.fillRect(dx + 11, dy + 13, 7, 1);
		}
		// копия правил на стене у двери
		const qx = MAZE.plaque.x * TILE - cx;
		const qy = MAZE.plaque.y * TILE - cy;
		wg.fillStyle = '#1b1410';
		wg.fillRect(qx + 2, qy + 2, 12, 11);
		wg.fillStyle = '#c9b28a';
		wg.fillRect(qx + 3, qy + 3, 10, 9);
		wg.fillStyle = '#5c4a35';
		for (let i = 0; i < 4; i++) wg.fillRect(qx + 5, qy + 5 + i * 2, i === 0 ? 6 : 4 + (i % 2) * 2, 1);
		// табличка с правилами
		const sx = MAZE.sign.x * TILE - cx;
		const sy = MAZE.sign.y * TILE - cy;
		wg.fillStyle = '#3b2b1d';
		wg.fillRect(sx + 7, sy + 8, 2, 8);
		wg.fillStyle = '#1b1410';
		wg.fillRect(sx + 1, sy - 1, 14, 11);
		wg.fillStyle = '#c9b28a';
		wg.fillRect(sx + 2, sy, 12, 9);
		wg.fillStyle = '#5c4a35';
		for (let i = 0; i < 4; i++) wg.fillRect(sx + 4, sy + 2 + i * 2, i === 0 ? 8 : 6 + (i % 2) * 2, 1);
	}
	function drawChaseObjects() {
		const cx = G.cam.x;
		const cy = G.cam.y;
		// открытая дверь за спиной
		const ox = (CHASE.origin.x - 1) * TILE - cx;
		const oy = CHASE.origin.y * TILE - cy;
		wg.fillStyle = '#ffd36b';
		wg.fillRect(ox + 4, oy + 10, 40, 6);
		// лампы — тёплые источники света
		for (const l of CHASE.lamps) {
			const x = l.x * TILE - cx;
			const y = l.y * TILE - cy;
			if (x < -40 || y < -40 || x > W + 40 || y > H + 40) continue;
			wg.fillStyle = '#4a3a20';
			wg.fillRect(x + 6, y + 4, 4, 2);
			wg.fillStyle = '#ffd36b';
			wg.fillRect(x + 6, y + 6, 4, 4);
			wg.fillStyle = '#fff3c4';
			wg.fillRect(x + 7, y + 7, 2, 2);
		}
		// свет в конце коридора
		const E = CHASE.rooms.exit;
		const ex = CHASE.exitX * TILE - cx;
		const ey = E.y * TILE - cy;
		if (ex < W + 80 && ex > -E.w * TILE) {
			for (let i = 0; i < 6; i++) {
				wg.fillStyle = i % 2 ? '#ffe9a6' : '#fff8e0';
				wg.globalAlpha = 0.2 + i * 0.12;
				wg.fillRect(ex - 24 + i * 10, ey + i * 4, (E.x + E.w) * TILE - cx - (ex - 24 + i * 10), E.h * TILE - i * 8);
			}
			wg.globalAlpha = 1;
		}
	}
	function drawGlow() {
		// лампы и свет — поверх, мягким сложением (единственный «тяжёлый» эффект на экране)
		const cx = G.cam.x;
		const cy = G.cam.y;
		wg.save();
		wg.globalCompositeOperation = 'lighter';
		const glow = (x: number, y: number, r: number, a: number) => {
			const gr = wg.createRadialGradient(x, y, 0, x, y, r);
			gr.addColorStop(0, `rgba(255,200,90,${a})`);
			gr.addColorStop(1, 'rgba(255,200,90,0)');
			wg.fillStyle = gr;
			wg.fillRect(x - r, y - r, r * 2, r * 2);
		};
		for (const l of CHASE.lamps) {
			const x = l.x * TILE - cx + 8;
			const y = l.y * TILE - cy + 10;
			if (x < -50 || y < -50 || x > W + 50 || y > H + 50) continue;
			glow(x, y, 34, 0.22 + 0.04 * Math.sin(G.t * 5 + l.x));
		}
		glow(CHASE.light.x * TILE - cx, CHASE.light.y * TILE - cy, 110, 0.5);
		glow(CHASE.origin.x * TILE - cx + 8, CHASE.origin.y * TILE - cy + 12, 40, 0.3);
		wg.restore();
	}
	function drawStatic() {
		const st = G.st;
		const m = G.map;
		if (!st.dist) return;
		const x0 = Math.floor(G.cam.x / TILE);
		const y0 = Math.floor(G.cam.y / TILE);
		const fr = Math.floor(G.t * (calm ? 4 : 10));
		for (let ty = y0; ty <= y0 + H / TILE + 1; ty++)
			for (let tx = x0; tx <= x0 + W / TILE + 1; tx++) {
				if (tx < 0 || ty < 0 || tx >= m.w || ty >= m.h) continue;
				const d = st.dist[ty * m.w + tx];
				if (d < 0) continue;
				const wob = 0.45 * Math.sin(G.t * 2.6 + tx * 1.7 + ty * 2.3);
				const c = st.f - d + wob;
				if (c <= 0) continue;
				const X = tx * TILE - G.cam.x;
				const Y = ty * TILE - G.cam.y;
				if (c >= 1) {
					wg.fillStyle = '#07050f';
					wg.fillRect(X, Y, TILE, TILE);
					// помехи
					for (let i = 0; i < 4; i++) {
						const hh = hash(tx * 7 + i, ty * 3, fr);
						if (hh > 0.55) continue;
						wg.fillStyle = hh < 0.12 ? '#e8e4ff' : hh < 0.3 ? '#7b5cff' : '#2b2150';
						wg.fillRect(X + Math.floor(hash(tx, ty + i, fr) * 14), Y + Math.floor(hash(ty, tx + i, fr) * 15), 1 + Math.floor(hh * 4), 1);
					}
				} else {
					// рваный край: блоки 4×4
					for (let by = 0; by < 4; by++)
						for (let bx = 0; bx < 4; bx++) {
							if (hash(tx * 4 + bx, ty * 4 + by, fr) > c) continue;
							wg.fillStyle = hash(bx, by, fr + tx) < 0.15 ? '#3a2d6e' : '#07050f';
							wg.fillRect(X + bx * 4, Y + by * 4, 4, 4);
						}
				}
			}
		// силуэты внутри
		for (const s of st.shades) {
			wg.globalAlpha = Math.min(0.5, s.life) * (0.6 + 0.4 * Math.sin(G.t * 30));
			wg.drawImage(A.shade, Math.round(s.x - G.cam.x - 8), Math.round(s.y - G.cam.y - 24));
		}
		wg.globalAlpha = 1;
	}
	function drawArchFog() {
		const a = G.st.fog;
		if (a <= 0) return;
		const fr = Math.floor(G.t * 10);
		for (let ty = 11; ty <= 14; ty++)
			for (let tx = 0; tx <= 2; tx++)
				for (let by = 0; by < 4; by++)
					for (let bx = 0; bx < 4; bx++) {
						const reach = (tx === 2 ? 0.35 : 1) * (ty === 11 || ty === 14 ? 0.4 : 1) * a;
						if (hash(tx * 4 + bx, ty * 4 + by, fr) > reach) continue;
						wg.fillStyle = hash(bx, by, fr) < 0.15 ? '#7b5cff' : '#07050f';
						wg.fillRect(tx * TILE + bx * 4 - G.cam.x, ty * TILE + by * 4 - G.cam.y, 4, 4);
					}
	}
	function drawWorld() {
		wg.fillStyle = '#000';
		wg.fillRect(0, 0, W, H);
		if (!G.img) return;
		// тряска: на время отрисовки сдвигаем камеру целиком (карта и персонажи вместе)
		const sh = G.shake > 0 ? Math.round((Math.random() - 0.5) * 4 * G.shake) : 0;
		G.cam.x += sh;
		drawLayers();
		G.cam.x -= sh;
	}
	function drawLayers() {
		const cx = G.cam.x;
		const cy = G.cam.y;
		wg.drawImage(G.img!, cx, cy, W, H, 0, 0, W, H);
		if (G.img2 && G.blend > 0) {
			if (G.blendMode === 'fade') {
				wg.globalAlpha = G.blend;
				wg.drawImage(G.img2, cx, cy, W, H, 0, 0, W, H);
				wg.globalAlpha = 1;
			} else {
				wg.save();
				wg.beginPath();
				wg.arc(G.ripple.x - cx, G.ripple.y - cy, G.blend * 900, 0, Math.PI * 2);
				wg.clip();
				wg.drawImage(G.img2, cx, cy, W, H, 0, 0, W, H);
				wg.restore();
			}
		}
		const kind = G.map.kind === 'meadow' ? 'meadow' : G.act === 3 ? 'chase' : 'maze';
		if (kind === 'maze') drawMazeObjects();
		if (kind === 'chase') {
			drawChaseObjects();
			drawStatic(); // туман — под персонажами: героиню всегда видно
		}
		// персонажи и деревья — по глубине
		const list: { y: number; draw: () => void }[] = [
			{ y: G.hero.y, draw: () => sprite(G.hero, 'hero') },
			{ y: G.loki.y, draw: () => sprite(G.loki, 'loki') }
		];
		if (kind === 'meadow') for (const t of MEADOW.trees) list.push({ y: (t.y + 1) * TILE, draw: () => drawTree(wg, t.x * TILE - G.cam.x, (t.y + 1) * TILE - G.cam.y) });
		list.sort((a, b) => a.y - b.y).forEach((o) => o.draw());
		// подсказка «можно посмотреть» над предметом перед героиней
		if (!G.freeze && !G.dlg && G.scene === 'play') {
			const what = facing();
			if (what) {
				const hh = G.hero;
				const bob = Math.round(Math.sin(G.t * 6));
				const x = Math.round(hh.x - G.cam.x);
				const y = Math.round(hh.y - G.cam.y - 34 + bob);
				wg.fillStyle = '#000';
				wg.fillRect(x - 3, y - 1, 7, 7);
				wg.fillStyle = '#fff';
				wg.fillRect(x - 1, y, 3, 3);
				wg.fillRect(x, y + 4, 1, 1);
			}
		}
		if (kind === 'chase') drawGlow();
		if (kind === 'meadow') {
			drawArchFog();
			for (const b of G.flies) {
				const wing = Math.sin(G.t * 14 + b.ph) > 0 ? 2 : 1;
				const x = Math.round(b.x - G.cam.x);
				const y = Math.round(b.y - G.cam.y + Math.sin(G.t * 3 + b.ph) * 3);
				wg.fillStyle = b.c;
				wg.fillRect(x - wing, y, wing, 2);
				wg.fillRect(x + 1, y, wing, 2);
				wg.fillStyle = '#3a2d1e';
				wg.fillRect(x, y, 1, 2);
			}
		}
		// летящий подарок
		if (G.fly) {
			const f = G.fly;
			const p = Math.min(1, f.t / f.dur);
			const up = f.t < 0.5;
			const x = up ? f.x0 : f.x0 + (f.x1 - f.x0) * p;
			const y = up ? f.y0 - f.t * 10 : f.y0 + (f.y1 - f.y0) * p - Math.sin(p * Math.PI) * 18;
			const fw = 22;
			const fh = Math.round((f.img.height / Math.max(1, f.img.width)) * fw);
			if (f.t < f.dur + 0.1) wg.drawImage(f.img, Math.round(x - G.cam.x - fw / 2), Math.round(y - G.cam.y - fh / 2), fw, fh);
		}
		for (const p of G.parts) {
			wg.globalAlpha = Math.min(1, p.life * 2);
			wg.fillStyle = p.col;
			wg.fillRect(Math.round(p.x - G.cam.x), Math.round(p.y - G.cam.y), 1 + (p.life > 0.6 ? 1 : 0), 1 + (p.life > 0.6 ? 1 : 0));
		}
		wg.globalAlpha = 1;
		// туман настиг: экран темнеет по краям, помехи
		const I = G.st.I;
		if (I > 0.01) {
			const hx = G.hero.x - G.cam.x;
			const hy = G.hero.y - G.cam.y - 10;
			const gr = wg.createRadialGradient(hx, hy, 20, hx, hy, 190);
			gr.addColorStop(0, `rgba(4,2,10,${0.25 * I})`);
			gr.addColorStop(1, `rgba(4,2,10,${0.92 * I})`);
			wg.fillStyle = gr;
			wg.fillRect(0, 0, W, H);
			const n = Math.floor((calm ? 20 : 70) * I);
			for (let i = 0; i < n; i++) {
				wg.fillStyle = Math.random() < 0.5 ? '#ffffff' : '#7b5cff';
				wg.globalAlpha = 0.25 + Math.random() * 0.4;
				wg.fillRect(Math.floor(Math.random() * W), Math.floor(Math.random() * H), 1 + Math.floor(Math.random() * 6), 1);
			}
			wg.globalAlpha = 1;
		}
	}

	function drawDlg(d: Dlg) {
		const bark = d.bark;
		const x = 24;
		const y = bark ? 16 : 318;
		const w = 592;
		const hgt = bark ? 108 : 144;
		box(ctx, x, y, w, hgt);
		const port = d.who !== 'none';
		let tx = x + 30;
		if (port) {
			const set = d.who === 'hero' ? A.portraits.hero : A.portraits.loki;
			const img = set[d.face] ?? Object.values(set)[0];
			const ps = bark ? 3 : 4;
			// пока печатается — рот «говорит»: каждые 0.12 с мелькает нейтральное выражение
			const talking = d.n < d.full && Math.floor(d.age * 8) % 2 === 1 && set.neutral;
			ctx.drawImage(talking ? set.neutral : img, x + 18, y + (hgt - 24 * ps) / 2, 24 * ps, 24 * ps);
			tx = x + 18 + 24 * ps + 22;
		}
		const col = d.who === 'loki' ? '#e9ffe9' : '#ffffff';
		drawLines(ctx, d.lines, Math.floor(d.n), tx, y + (bark ? 18 : 24), bark ? 16 : 18, col, bark ? 24 : 27);
		if (d.n >= d.full && Math.floor(G.t * 2.5) % 2 === 0) {
			ctx.fillStyle = '#fff';
			ctx.fillRect(x + w - 30, y + hgt - 26, 8, 4);
			ctx.fillRect(x + w - 28, y + hgt - 22, 4, 4);
			// в погоне ПРОБЕЛ — прыжок, поэтому подсказываем клавишу
			if (bark) ctx.drawImage(textImg('E', 12, '#ffffff'), x + w - 48, y + hgt - 30);
		}
	}

	function drawAwards() {
		const t = G.awardT;
		ctx.fillStyle = '#05040a';
		ctx.fillRect(0, 0, W * S, H * S);
		// мерцающие искры фона
		for (let i = 0; i < 40; i++) {
			const a = 0.3 + 0.3 * Math.sin(G.t * 2 + i);
			ctx.globalAlpha = Math.max(0, a);
			ctx.fillStyle = i % 3 ? '#3d8a55' : '#7b5cff';
			ctx.fillRect(Math.floor(hash(i, 1) * 640), Math.floor(hash(i, 2) * 480), 2, 2);
		}
		ctx.globalAlpha = 1;
		const a1 = Math.min(1, t / 0.6);
		ctx.globalAlpha = a1;
		drawCenter(ctx, T.awards.unlocked, 320, 22, 18, '#ffd84a');
		// эмблема TRICKSTER: карта Джокер в ромбе, зелёный и фиолетовый, золото
		const cx = 320;
		const cy = 118;
		const r = 66 + Math.round(Math.sin(G.t * 2) * 2);
		for (let i = r; i > 0; i -= 2) {
			ctx.fillStyle = i > r - 4 ? '#ffd84a' : i % 8 < 4 ? '#1f6e3c' : '#3b2a78';
			ctx.beginPath();
			ctx.moveTo(cx, cy - i);
			ctx.lineTo(cx + i, cy);
			ctx.lineTo(cx, cy + i);
			ctx.lineTo(cx - i, cy);
			ctx.closePath();
			ctx.fill();
		}
		ctx.drawImage(A.joker, cx - 30, cy - 40, 60, 80);
		drawCenter(ctx, T.awards.title, 320, 206, 34, '#ffffff');
		drawCenter(ctx, T.awards.desc, 320, 256, 18, '#c9c2ff');
		ctx.globalAlpha = Math.max(0, Math.min(1, (t - 1.8) / 0.6));
		drawCenter(ctx, T.awards.where, 320, 300, 13, '#8f8aa8');
		ctx.globalAlpha = 1;
	}

	/** окно «ПОЛУЧЕНЫ АРТЕФАКТЫ»: кассета и зелёный джойстик — готовые картинки из архива */
	function drawPopup() {
		const p = G.popup!;
		const a = Math.min(1, p.t / 0.35);
		ctx.globalAlpha = a * 0.7;
		ctx.fillStyle = '#000';
		ctx.fillRect(0, 0, W * S, H * S);
		ctx.globalAlpha = a;
		const y0 = 40 + Math.round((1 - a) * 16);
		box(ctx, 40, y0, 560, 400, '#ffd84a');
		drawCenter(ctx, T.gifts.head, 320, y0 + 22, 20, '#ffd84a');
		const item = (img: HTMLImageElement, x: number, it: { name: string; desc: string }, i: number) => {
			const bob = Math.round(Math.sin(G.t * 2.4 + i * 1.7) * 3);
			const iw = 150;
			const ih = Math.round((img.height / Math.max(1, img.width)) * iw) || 110;
			ctx.fillStyle = '#0b0a12';
			ctx.fillRect(x, y0 + 66, 240, 150);
			if (img.complete && img.naturalWidth) ctx.drawImage(img, x + 120 - iw / 2, y0 + 141 - ih / 2 + bob, iw, ih);
			ctx.drawImage(textImg(it.name, 16, '#ffffff'), x, y0 + 232);
			drawLines(ctx, wrap(it.desc, 240, 13), 999, x, y0 + 262, 13, '#c9c2ff', 20);
		};
		item(GIFT.tape, 64, T.gifts.tape, 0);
		item(GIFT.joker, 336, T.gifts.joker, 1);
		if (p.t > 0.6 && Math.floor(G.t * 2.5) % 2 === 0) drawCenter(ctx, T.gifts.close, 320, y0 + 362, 13, '#ffffff');
		ctx.globalAlpha = 1;
	}

	function draw() {
		ctx.imageSmoothingEnabled = false;
		if (G.scene === 'awards') return drawAwards();
		drawWorld();
		if (G.warp > 0.01) {
			for (let y = 0; y < H; y += 4) {
				const off = Math.round(Math.sin(y / 11 + G.t * 9) * 5 * G.warp);
				ctx.drawImage(world, 0, y, W, 4, off * S, y * S, W * S, 4 * S);
			}
		} else ctx.drawImage(world, 0, 0, W * S, H * S);
		// затемнение / вспышка
		if (G.fade > 0) {
			ctx.globalAlpha = G.fade;
			ctx.fillStyle = G.fadeCol;
			ctx.fillRect(0, 0, W * S, H * S);
			ctx.globalAlpha = 1;
		}
		// туман: обрывки слов (поверх, в масштабе интерфейса)
		for (const w of G.st.words) {
			ctx.globalAlpha = Math.min(0.55, w.life) * (Math.sin(G.t * 40 + w.x) > -0.3 ? 1 : 0.2);
			ctx.drawImage(textImg(w.s, 12, '#8f84c9'), Math.round((w.x - G.cam.x) * S), Math.round((w.y - G.cam.y) * S));
		}
		ctx.globalAlpha = 1;
		// вступление на чёрном
		ctx.globalAlpha = G.introA;
		G.intro.forEach((it, i) => drawCenter(ctx, it.text.slice(0, Math.floor(it.n)), 320, 200 + i * 40, 20, '#ffffff'));
		ctx.globalAlpha = 1;
		G.end.forEach((it, i) => drawCenter(ctx, it.text.slice(0, Math.floor(it.n)), 320, 196 + i * 54, i === 0 ? 30 : 22, i === 0 ? '#ffffff' : '#ffd84a'));
		// название акта
		if (G.card) {
			const ct = G.card.t;
			ctx.globalAlpha = ct < 0.6 ? ct / 0.6 : ct > 2.8 ? Math.max(0, 1 - (ct - 2.8) / 0.8) : 1;
			const col = ['#a9a4e6', '#e6c463', '#ffd36b', '#ffffff'][G.act - 1] ?? '#fff';
			drawCenter(ctx, G.card.text, 320, 34, 18, col);
			ctx.globalAlpha = 1;
		}
		// мысли героини
		if (G.thought) {
			const th = G.thought;
			const full = th.lines.join('').length;
			const a = th.age < 0.3 ? th.age / 0.3 : th.n >= full && th.life > thoughtLife(full) - 0.4 ? Math.max(0, (thoughtLife(full) - th.life) / 0.4) : 1;
			const hgt = 28 + th.lines.length * 24;
			box(ctx, 40, 18, 560, hgt, '#5f5b8c', a * 0.92);
			ctx.globalAlpha = a;
			drawLines(ctx, th.lines, Math.floor(th.n), 60, 30, 16, '#d6d3f5', 24);
			ctx.globalAlpha = 1;
		}
		if (G.fly && G.fly.t > G.fly.dur + 0.15) {
			// показать полученный предмет крупно
			const f = G.fly;
			const a = Math.min(1, (f.t - f.dur - 0.15) / 0.3);
			ctx.globalAlpha = a;
			const iw = 220;
			const ih = Math.round((f.img.height / Math.max(1, f.img.width)) * iw);
			ctx.fillStyle = 'rgba(0,0,0,.55)';
			ctx.fillRect(320 - iw / 2 - 20, 150 - ih / 2 - 20, iw + 40, ih + 40);
			ctx.drawImage(f.img, 320 - iw / 2, 150 - ih / 2, iw, ih);
			ctx.globalAlpha = 1;
		}
		if (G.bark) drawDlg(G.bark);
		if (G.dlg) drawDlg(G.dlg);
		if (G.popup) drawPopup();
	}

	/* ---------------- управление, мостик к интерфейсу ---------------- */
	h.onKey = (code) => {
		if (code === 'Escape' || code === 'KeyP') {
			if (G.scene === 'play' || G.scene === 'intro' || G.scene === 'end') {
				if (G.paused) resume();
				else pause();
			}
			return;
		}
		if (code === 'Space') space();
		else if (['KeyE', 'Enter', 'KeyZ', 'NumpadEnter'].includes(code)) action();
	};
	const tap = (e: PointerEvent) => {
		if (e.pointerType !== 'mouse' || e.button === 0) action();
	};
	canvas.addEventListener('pointerdown', tap);
	h.cl.push(() => canvas.removeEventListener('pointerdown', tap));

	function pause() {
		if (G.paused) return;
		G.paused = true;
		mm.screen = 'pause';
		audio.pauseMusic();
	}
	function resume() {
		if (!G.paused) return;
		G.paused = false;
		mm.screen = 'play';
		audio.resumeMusic();
		canvas.focus();
	}
	function start(n: number) {
		void audio.unlock();
		G.paused = false;
		G.fast = G.fast && test;
		mm.screen = 'play';
		cur = 0;
		audio.stopMusic(500); // новое прохождение: музыка начинается заново, без наложения
		canvas.focus();
		if (n <= 1) void act1();
		else if (n === 2) void act2(true);
		else if (n === 3) void act3(true);
		else void act4(true);
	}
	bridge.start = start;
	bridge.action = action;
	bridge.jump = space;
	bridge.pause = pause;
	bridge.resume = resume;
	bridge.awards = showAwards;
	bridge.focus = () => canvas.focus();
	bridge.stop = () => {
		G.epoch++;
		G.scene = 'idle';
	};
	h.cl.push(() => {
		G.epoch++;
		stopTrack(600);
		audio.duck(1, 0);
		bridge.start = () => {};
		bridge.action = () => {};
		bridge.jump = () => {};
		bridge.vk = { up: false, down: false, left: false, right: false };
	});

	// хук для автотестов: ?mmtest
	const test = typeof location !== 'undefined' && location.search.includes('mmtest');
	if (test) {
		(window as unknown as { __mindmaze: unknown }).__mindmaze = {
			G,
			fast: (on: boolean) => (G.fast = on),
			/** виртуальные клавиши и прыжок — для бота-замера времени прохождения */
			vk: bridge.vk,
			audio,
			audioState,
			space,
			action,
			tp: (x: number, y: number) => {
				G.hero.x = x * TILE;
				G.hero.y = y * TILE;
				G.safe = { x: G.hero.x, y: G.hero.y };
			}
		};
		h.cl.push(() => delete (window as unknown as { __mindmaze?: unknown }).__mindmaze);
	}

	// титульный фон: лабиринт в темноте, пока не нажали «НАЧАТЬ»
	setMap('maze', 'p1');
	G.hero.vis = 0;
	G.cam.x = 0;
	G.cam.y = 8 * TILE;
	G.fade = 0.7;
	G.fadeTo = 0.7;
	void loadFont().then(() => {
		if (!h.dead) mm.ready = true;
	});
	loop(h, (dt) => {
		if (G.scene === 'idle') {
			// медленная панорама по тёмному лабиринту за титулом
			G.t += dt;
			G.cam.x = Math.round(100 + Math.sin(G.t * 0.07) * 160);
			G.cam.y = Math.round(150 + Math.cos(G.t * 0.05) * 60);
		} else update(dt);
		draw();
	});
}
