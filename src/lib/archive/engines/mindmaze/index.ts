/**
 * THE MIND MAZE — движок игры (Canvas 2D, пиксели 320×240 → холст 640×480 без сглаживания).
 *
 * Как устроено:
 *  - сцены актов написаны как последовательные «сценарии» (async-функции): wait(), say(), walkTo()…
 *    Все ожидания идут по игровым часам — на паузе время стоит; при перезапуске старые сценарии просто
 *    «засыпают» навсегда (их ожидания больше не выполняются) — без утечек и гонок;
 *  - реплики — из content/games/mind-maze/texts.json, шаги {l|h|n, f} / {wait} / {do: действие};
 *  - музыка актов — через центральную звуковую систему (audio.playMusic с loop), без наложений;
 *  - ACT 01 «Коридор беспокойства»: небольшие комнаты, таблички, интерактивные предметы (зеркало, мониторы,
 *    архив листов, неправильные двери, терминал MIND OS); «нарушение» правил — только реакция предметов, без наказаний;
 *  - погоня: ACEDIA (апатия) заполняет коридоры по расстоянию от двери; поймать и убить не может —
 *    только тускнеет и темнеет экран, глушится музыка и замедляется шаг. Нет game over и потери прогресса.
 *    Реплики погони показываются и исчезают сами (время — по длине), E не нужна;
 *  - финал: Локи исчезает, музыка ACT 04 играет дальше, затемнение, затем в окне архива по очереди появляются
 *    артефакты и достижение — и только после этого музыка плавно затихает.
 * Файлы рядом: art.ts (спрайты, портреты), maps.ts (карты), text.ts (пиксельный текст и окна).
 */
import T from '#content/games/mind-maze/texts.json';
import MUSIC from '#lib/games/mind-maze/music.generated.json';
import { bridge, checkpoint, finish, gifts, mm, type Screen } from '#lib/games/mind-maze/store.svelte.ts';
import { audio, audioState } from '#lib/audio/audio.svelte.ts';
import { prefersReducedMotion } from '#lib/storage/settings.svelte.ts';
import { keys, loop, type EngineHandle } from '../helpers.ts';
import { art, type Dir } from './art.ts';
import { CHASE, MAZE, MEADOW, PAL, TILE, drawTree, hash, hazAt, isSolid, renderMaze, renderMeadow, type Deco, type GameMap, type Rect, type Thing } from './maps.ts';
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
	/** вид окна: обычный диалог, экран терминала MIND OS, лист бумаги (правила) */
	style: Style;
	res: () => void;
}
type Style = 'norm' | 'term' | 'paper';
/** куда смотрит направление */
const DV = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] } as const;
/** предметы на стене (взаимодействие — с клеткой перед героиней); остальные стоят на полу */
const WALL_THINGS = new Set(['mirror', 'crt', 'cam', 'shelf', 'wdoor', 'plaque']);
type Crt = 'live' | 'other' | 'empty' | 'ghost' | 'ahead' | 'off';
/** что показывают три монитора после n-го взаимодействия (иногда — неправильное) */
const CRT_SETS: Crt[][] = [
	['live', 'live', 'other'],
	['ahead', 'live', 'empty'],
	['ghost', 'other', 'live'],
	['off', 'ghost', 'ahead'],
	['empty', 'off', 'ghost']
];
/** состояние предметов ACT 01 (сбрасывается с началом акта) */
const freshObjects = () => ({
	mirror: 0,
	mirrorFx: 0,
	cams: 0,
	camLook: false,
	term: 0,
	sheets: [0, 0, 0, 0],
	shelves: [0, 0],
	r6: 0,
	r7: 0,
	in7: false,
	viol: [false, false, false, false, false],
	ruleFx: 0,
	doorBlink: 0,
	chairBack: false,
	/** след героини — для запаздывающего отражения */
	hist: [] as { x: number; y: number; dir: Dir; walk: number; moving: boolean }[]
});
/** окно-навязчивая мысль в погоне */
interface Pop {
	text: string;
	x: number;
	y: number;
	t: number;
	out: number;
}
/** преграда погони (просьба автора 2026-12-11): окно поперёк коридора или сгусток. Героиня упирается (hit) —
 *  Локи говорит взять огонёк, и только тогда огонёк загорается; пробежала через него (done) — преграда пропадает.
 *  Огонёк у всех преград один и одного цвета */
interface Gate {
	k: 'pop' | 'clot';
	r: { x: number; y: number; w: number; h: number };
	lx: number;
	ly: number;
	hit: boolean;
	done: boolean;
	fade: number;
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
/** громкость музыки игры относительно общей (0..1) */
const MUSIC_GAIN = 0.4;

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
		scene: 'idle' as 'idle' | 'intro' | 'play' | 'end',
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
		/** предметы ACT 01 */
		o: freshObjects(),
		/** погоня: навязчивые окна (на экране), преграды с огоньком (окно в коридоре, сгусток), подпись ACEDIA */
		pops: [] as Pop[],
		gates: [] as Gate[],
		caption: null as { text: string; t: number } | null,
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
		// музыка игры по умолчанию заметно тише (просьба автора 2026-12-11): ползунок «музыка» в паузе работает поверх
		void audio.playMusic({ id: t.id, src: t.src, title: t.title, gain: MUSIC_GAIN }, { loop: true, fadeMs });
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
	async function say(step: Step, bark = false, style: Style = 'norm'): Promise<void> {
		const ep = G.epoch;
		const who: Who = step.l !== undefined ? 'loki' : step.h !== undefined ? 'hero' : 'none';
		const text = (step.l ?? step.h ?? step.n ?? '') as string;
		const port = who !== 'none';
		const big = style !== 'norm';
		const size = bark ? 16 : style === 'term' ? 15 : style === 'paper' ? 16 : 18;
		const maxW = big ? 520 : bark ? (port ? 470 : 540) : port ? 446 : 530;
		const all = wrap((who === 'none' && !big ? '* ' : '') + text, maxW, size);
		const per = big ? 14 : bark ? 3 : 4;
		mm.line = text;
		if (!bark) mm.hint = false; // подсказка управления не закрывает окно диалога
		for (let i = 0; i < all.length; i += per) {
			const lines = all.slice(i, i + per);
			await new Promise<void>((res) => {
				const d: Dlg = { who, face: step.f ?? (who === 'loki' ? 'smirk' : 'neutral'), lines, full: lines.join('').length, n: 0, hold: 0, age: 0, bark, life: 0, style, res: () => G.epoch === ep && res() };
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
	/** реплики, пока игрок бежит (окно сверху): появляются и исчезают сами, время — по длине текста; E не нужна */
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
	/** дождаться, пока все реплики погони дочитаются */
	async function barksDone() {
		const ep = G.epoch;
		while ((G.bark || G.barkQ.length || G.barking) && G.epoch === ep) await wait(0.1);
	}
	/** сколько реплика погони висит после того, как напечаталась */
	const barkLife = (full: number) => 0.9 + full * 0.035;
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
				d.n = Math.min(d.full, d.n + dt * (G.fast ? 4000 : d.style === 'term' ? 70 : d.bark ? 58 : 34));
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
		} else if (G.fast && d.age > 0.02) close(d); // только в автотесте
		else if (d.bark) {
			// реплики погони закрываются сами, листать не нужно
			d.life += dt;
			if (d.life > barkLife(d.full)) close(d);
		}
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
			// копия правил висит в «знакомом помещении», где стоит Локи
			await walkTo(L(), MAZE.lokiSign.x, MAZE.lokiSign.y, 44);
			face(L(), 'up');
			face(hero(), 'up');
			await wait(0.6);
			faceTo(L(), hero());
		},
		lokiToDoor: async () => {
			// вдвоём идут в последнюю комнату к главной двери; камера снова следует за героиней
			const l = L();
			const hh = hero();
			G.focus = null;
			const a = walkPath(l, MAZE.lokiPath, 46);
			await wait(0.5);
			await walkPath(hh, MAZE.heroPath, 50);
			await a;
			face(l, 'left');
			face(hh, 'up');
			await wait(0.3);
		},
		openDoor: async () => {
			const l = L();
			face(l, 'up');
			l.gesture = 2.2;
			await wait(0.6);
			void audio.sfx('mmDoor');
			stopTrack(1400); // музыка второго акта плавно уходит — без обрыва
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
			faceTo(hero(), l);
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
		// стоящие на полу предметы (стенд правил, терминал, двери без стен) — препятствия
		G.blockers = kind === 'maze' ? MAZE.things.filter((t) => !WALL_THINGS.has(t.k) && t.k !== 'sheet').map(thingBox) : [];
		G.st.on = false;
		G.st.I = 0;
		G.st.fog = 0;
		G.flies = [];
		if (kind === 'meadow')
			for (let i = 0; i < 6; i++) G.flies.push({ x: (6 + Math.random() * 20) * TILE, y: (8 + Math.random() * 11) * TILE, ph: Math.random() * 9, c: ['#fff6d8', '#ffd84a', '#b9a2ff'][i % 3] });
	}

	/** рамка стоящего на полу предмета (пиксели) */
	function thingBox(t: Thing): Rect {
		const w = t.k === 'term' ? 26 : t.k === 'rules' ? 16 : 14;
		return { x: t.x * TILE - w / 2, y: t.y * TILE - 6, w, h: 6 };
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
		G.o = freshObjects();
		G.pops = [];
		G.gates = [];
		G.caption = null;
		G.focus = null;
		G.warp = 0;
		G.jump = { t: 0, air: false, extra: 0 };
		G.f = {};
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

	/* ================= ACT 01. КОРИДОР БЕСПОКОЙСТВА ================= */
	async function act1() {
		reset();
		G.act = 1;
		G.scene = 'intro';
		setMap('maze', 'p1');
		place(MAZE.start.x, MAZE.start.y, 'right');
		G.loki = actor(MAZE.loki.x, MAZE.loki.y, 'up', 0); // Локи пока нет нигде — он появится после попытки открыть дверь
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
		const o = G.o;
		// след героини — для запаздывающего отражения в зеркале
		o.hist.push({ x: hh.x, y: hh.y, dir: hh.dir, walk: hh.walk, moving: hh.moving });
		if (o.hist.length > 90) o.hist.shift();
		// комната, которая замечает: каждый новый приход — новые детали
		const in7 = inRect(MAZE.rooms.r7, tx, ty);
		if (in7 && !o.in7) {
			o.r7++;
			o.chairBack = false;
		}
		o.in7 = in7;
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
		// после попытки открыть дверь Локи уже стоит в «знакомом помещении» — без эффектов появления,
		// просто оказывается там, пока комнату не видно на экране
		if (G.f.doorTried && G.loki.vis === 0) {
			const lx = G.loki.x - G.cam.x;
			const ly = G.loki.y - G.cam.y;
			if (lx < -24 || lx > W + 24 || ly < -40 || ly > H + 24) {
				G.loki.vis = 1;
				face(G.loki, 'up');
			}
		}
		// заметила его — встреча
		if (!G.f.met && G.loki.vis === 1 && inRect(MAZE.meet, tx, ty) && !G.dlg && !G.jump.air) {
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
		// камера задерживается на нём, свет в комнате теплеет
		G.focus = { x: G.loki.x, y: G.loki.y - 10 };
		faceTo(G.hero, G.loki);
		G.img2 = renderMaze(G.map, PAL.p2);
		G.blendMode = 'fade';
		G.blend = 0;
		G.blendV = 0.12;
		await wait(1.6);
		G.focus = { x: (G.hero.x + G.loki.x) / 2, y: (G.hero.y + G.loki.y) / 2 };
		await wait(0.6);
		await walkTo(G.hero, MAZE.hero.x, MAZE.hero.y, 46);
		face(G.hero, 'up');
		G.focus = { x: (MAZE.hero.x * TILE + G.loki.x) / 2, y: (MAZE.hero.y * TILE + G.loki.y) / 2 };
		if (G.epoch !== ep) return;
		await runScript(T.act1.loki as Step[]);
		if (G.epoch !== ep) return;
		await act2(false);
	}

	/* ================= ACT 02. THE UNEXPECTED GUEST ================= */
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
		if (!G.img2) {
			G.img2 = renderMaze(G.map, PAL.p2);
			G.blendMode = 'fade';
			G.blend = 0;
		}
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
		// из двери за спиной выползает ACEDIA
		G.st.on = true;
		G.st.f = -0.5;
		G.st.v = 1.1;
		void audio.sfx('mmStatic');
		G.caption = { text: T.act3.acedia, t: 0 };
		await wait(1.3);
		face(G.hero, 'down');
		face(G.loki, 'down');
		await wait(1.0);
		G.st.v = 0.08; // пока говорят — туман едва ползёт
		// реплики начала — сами по себе, без нажатий; на «Беги» — уже можно бежать
		bark(T.act3.start as Step[]);
		await barksDone();
		face(G.hero, 'up');
		void vanish(G.loki);
		G.freeze = false;
		G.f.chase = true;
		G.f.chaseT = 0;
		addGate('clot', CHASE.clot, CHASE.clotLight);
		bark(T.act3.run as Step[]);
		mm.hint = true; // напомнить про прыжок
		void wait(7).then(() => (mm.hint = false));
	}
	/** преграда с огоньком: пока не пройдена — в коридоре стена */
	function addGate(k: Gate['k'], r: Gate['r'], l: { x: number; y: number }) {
		G.gates.push({ k, r, lx: l.x, ly: l.y, hit: false, done: false, fade: 1 });
		syncBlockers();
	}
	function syncBlockers() {
		G.blockers = G.gates.filter((g) => !g.done).map((g) => ({ x: g.r.x * TILE, y: g.r.y * TILE, w: g.r.w * TILE, h: g.r.h * TILE }));
	}
	/** навязчивые окна: волна на экране + окно поперёк коридора; уходят все разом, когда она пробежит через огонёк */
	function popWave(n: number, gate: Gate['r'], light: { x: number; y: number }) {
		const texts = T.act3.popupTexts;
		const spots = [
			{ x: 24, y: 150 },
			{ x: 386, y: 176 },
			{ x: 50, y: 330 },
			{ x: 372, y: 318 }
		];
		const base = G.pops.length; // до цикла: иначе два окна ложились в одно место и текст наезжал
		for (let i = 0; i < n; i++) {
			const sp = spots[(base + i) % spots.length];
			G.pops.push({ text: texts[(Math.floor(G.t) + i * 2) % texts.length], x: sp.x, y: sp.y, t: -i * 0.5, out: 0 });
		}
		addGate('pop', gate, light);
		void audio.sfx('mmUnlock');
	}
	/** преграды: упёрлась — подсказка Локи и огонёк; пробежала через огонёк — преграды нет */
	function gates(hx: number, hy: number) {
		for (const g of G.gates) {
			if (g.done) continue;
			const near = hx > g.r.x * TILE - 12 && hx < (g.r.x + g.r.w) * TILE + 12 && hy > g.r.y * TILE - 8 && hy < (g.r.y + g.r.h) * TILE + 16;
			if (!g.hit && near) {
				g.hit = true;
				G.shake = 0.25;
				void audio.sfx('mmStatic');
				bark((g.k === 'clot' ? T.act3.clot : T.act3.popHit) as Step[]);
			}
			if (g.hit && Math.hypot(hx - g.lx * TILE, hy - 4 - g.ly * TILE) < 13) {
				g.done = true;
				syncBlockers();
				if (g.k === 'pop') for (const p of G.pops) if (!p.out) p.out = 0.01;
				void audio.sfx('mmSpark');
				sparkle(g.lx * TILE, g.ly * TILE - 4, 14);
				sparkle((g.r.x + g.r.w / 2) * TILE, (g.r.y + g.r.h / 2) * TILE, 30);
			}
		}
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
		// быстрее, чем раньше (просьба автора 2026-12-11: «я бегу — он меня никогда не догонит»): вблизи почти как бег героини,
		// любая заминка (прыжок, лужа, тупик) — и он рядом; накрыл — героиня вязнет (скорость ×0.5), туман ползёт, чтобы вырваться
		let v = st.I > 0.45 ? 2.2 : gap > 10 ? 9 : gap > 5 ? 6.2 * press : 4.7 * press;
		if (calmZone) v = Math.min(v, gap > 8 ? 3 : 0.6);
		if (G.bark) v *= 0.6;
		// пока перед героиней сгусток или открыты окна — туман не наседает (это головоломка, а не наказание)
		if (G.gates.some((g) => g.hit && !g.done)) v = Math.min(v, 1.6);
		if (G.f.cut) v = Math.min(v, 0.4); // развилка: Локи останавливает её — туман ждёт
		gates(hh.x, hh.y);
		st.v = v;
		G.f.calm = calmZone;
		if (gap < 2.2 && (G.f.chaseT as number) > 8 && !G.f.close) {
			G.f.close = true;
			bark(T.act3.close as Step[]);
		}
		// 2) цепочки слов
		if (!G.f.words && inRect(CHASE.zoneWords, tx, ty)) {
			G.f.words = true;
			bark(T.act3.words as Step[]);
		}
		// 3) и 5) навязчивые окна
		if (!G.f.pop1 && inRect(CHASE.pop1, tx, ty)) {
			G.f.pop1 = true;
			popWave(3, CHASE.popGate1, CHASE.popLight1);
			bark(T.act3.popups as Step[]);
		}
		if (!G.f.pop2 && G.gates.every((g) => g.done) && inRect(CHASE.pop2, tx, ty)) {
			G.f.pop2 = true;
			popWave(3, CHASE.popGate2, CHASE.popLight2);
		}
		if (!G.f.close && inRect(CHASE.zoneClose, tx, ty)) {
			G.f.close = true;
			bark(T.act3.close as Step[]);
		}
		// 6) развилка: героиня верит табличке и бежит направо, Локи её останавливает — таблички поменялись местами
		if (!G.f.fork && inRect(CHASE.zoneFork, tx, ty)) {
			G.f.fork = true;
			void fork();
		}
		// Локи у развилки исчезает, когда героиня ушла дальше (в любую сторону)
		if (G.f.fork && !G.f.forkGone && G.loki.vis > 0.9 && (ty < CHASE.rooms.fork.y - 2 || tx > CHASE.rooms.fork.x + CHASE.rooms.fork.w + 1)) {
			G.f.forkGone = true;
			void vanish(G.loki);
		}
		// 7) перед последним отрезком — «Видишь свет?»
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
	/** развилка (просьба автора 2026-12-11): таблички видно (камера чуть выше, реплики сверху их не закрывают);
	 *  «ВЫХОД →» врёт — героиня бежит туда, Локи: «стой», таблички меняются местами, дальше — туда, где теплее */
	async function fork() {
		const ep = G.epoch;
		const hh = G.hero;
		G.freeze = true;
		G.f.cut = true;
		hh.moving = false;
		G.focus = { x: 68.5 * TILE, y: 31.5 * TILE };
		bark(T.act3.forkGo as Step[]);
		await walkTo(hh, 71.5, hh.y / TILE, RUN);
		if (G.epoch !== ep) return;
		G.loki = actor(CHASE.lokiFork.x, CHASE.lokiFork.y, 'down', 0);
		void appear(G.loki).then(() => (G.loki.gesture = 3.5));
		await barksDone();
		bark(T.act3.signs as Step[]);
		await wait(0.6);
		face(hh, 'left');
		await barksDone();
		if (G.epoch !== ep) return;
		// таблички меняются местами — у неё на глазах
		G.f.swapped = true;
		void audio.sfx('mmShine');
		sparkle(CHASE.postUp.x * TILE, CHASE.postUp.y * TILE - 18, 14);
		sparkle(CHASE.postRight.x * TILE, CHASE.postRight.y * TILE - 18, 14);
		bark(T.act3.signs2 as Step[]);
		await wait(1.2);
		if (G.epoch !== ep) return;
		face(hh, 'up');
		G.focus = null;
		G.f.cut = false;
		G.freeze = false;
	}
	async function toMeadow() {
		const ep = G.epoch;
		G.freeze = true;
		G.f.chase = false;
		G.st.v = 0;
		const hh = G.hero;
		void walkTo(hh, hh.x / TILE + 2.5, hh.y / TILE, 70);
		// дошла до света — сразу на поляну (просьба автора): реплики погони больше не ждём;
		// музыка погони с того места, где играла, плавно затихает — без всплеска громкости и без обрыва
		stopTrack(3600);
		G.barkQ = [];
		await fadeOut(0.9, '#fff6d8');
		if (G.epoch !== ep) return;
		reset();
		G.act = 3;
		setMap('meadow');
		place(MEADOW.start.x, MEADOW.start.y, 'right');
		G.loki = actor(0, 0, 'right', 0);
		G.st.fog = 1; // туман остановился у входа и тает
		G.fadeCol = '#fff6d8';
		G.fade = 1;
		fadeIn(1.4);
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

	/* ================= финал: артефакты и достижение ================= */
	/**
	 * Локи исчез → камера остаётся на поляне, музыка ACT 04 играет → медленное затемнение →
	 * в окне архива по очереди: кассета, джойстик, достижение TRICKSTER (mm.reveal 1..3, окно — MindMaze.svelte) →
	 * только после этого музыка плавно затихает → кнопки «В АРХИВ» / «ЕЩЁ РАЗ».
	 */
	async function ending() {
		G.scene = 'end';
		G.freeze = true;
		await wait(3.4);
		await fadeOut(3.2);
		await wait(0.8);
		mm.reveal = 0;
		mm.screen = 'reveal';
		await wait(1.0);
		gifts(); // кассета → радио, зелёный джойстик → полка артефактов (повтор ничего не дублирует)
		mm.reveal = 1;
		void audio.sfx('mmGift');
		await wait(1.7);
		mm.reveal = 2;
		void audio.sfx('mmGift');
		await wait(2.2);
		finish(); // достижение TRICKSTER → коллекция достижений
		mm.reveal = 3;
		void audio.sfx('mmUnlock');
		await wait(3.6);
		stopTrack(4200); // всё показано — теперь музыка мягко затихает
		await wait(4.4);
		mm.reveal = 4;
		mm.screen = 'done';
	}
	function showAwards() {
		reset();
		G.scene = 'idle';
		G.fade = 1;
		G.fadeTo = 1;
		mm.reveal = 4;
		mm.screen = 'awards';
	}

	/* ---------------- взаимодействие ---------------- */
	const inRect = (q: Rect, tx: number, ty: number) => tx >= q.x && tx < q.x + q.w && ty >= q.y && ty < q.y + q.h;
	/** таблички, которые сейчас висят (в комнате дверей — после второго «возвращения»; в R7 текст меняется) */
	function signAt(tx: number, ty: number): string | null {
		const s = MAZE.signs.find((q) => q.x === tx && q.y === ty);
		if (s) return s.key;
		if (G.o.r6 >= 2 && MAZE.r6sign.x === tx && MAZE.r6sign.y === ty) return MAZE.r6sign.key;
		if (MAZE.r7sign.x === tx && MAZE.r7sign.y === ty) return r7key();
		return null;
	}
	const r7key = () => MAZE.r7sign.keys[Math.max(0, G.o.r7 - 1) % MAZE.r7sign.keys.length];
	/** что перед героиней: Локи, дверь, предмет, табличка */
	function facing(): string | null {
		const hh = G.hero;
		const v = DV[hh.dir];
		const px = hh.x + v[0] * 11;
		const py = hh.y - 3 + v[1] * 11;
		const tx = Math.floor(px / TILE);
		const ty = Math.floor(py / TILE);
		if (G.loki.vis > 0.9 && Math.hypot(hh.x - G.loki.x, hh.y - G.loki.y) < 30 && G.f.canTalk4) return 'loki';
		if (G.map.kind !== 'maze' || G.act !== 1) return null;
		if (ty === MAZE.door.y && (tx === MAZE.door.x || tx === MAZE.door.x + 1)) return 'door';
		for (let i = 0; i < MAZE.things.length; i++) {
			const t = MAZE.things[i];
			if (WALL_THINGS.has(t.k) ? t.x === tx && t.y === ty : Math.abs(px - t.x * TILE) < 14 && Math.abs(py - (t.y * TILE - 4)) < 14) return 'thing:' + i;
		}
		const key = signAt(tx, ty);
		return key ? 'sign:' + key : null;
	}
	/** «нарушение» правила n (1..5): правило отмечается на стенде, предметы реагируют — без запретов и наказаний */
	function violate(n: number) {
		const o = G.o;
		o.viol[n - 1] = true;
		o.ruleFx = 1.2;
		void audio.sfx('mmThink');
		if (n === 1) {
			o.doorBlink = 1.4;
			G.warp = calm ? 0 : 0.5; // пространство слегка плывёт
		}
		if (n === 2) o.mirrorFx = 1.4; // рябь по зеркалу
		if (n === 3) o.camLook = true; // камера поворачивается к героине
		if (n === 5) {
			G.warp = calm ? 0 : 0.8;
			o.chairBack = true; // сдвинутый стул в R7 «возвращается» на место
		}
	}
	/** пройти в неправильную дверь: короткое затемнение — и героиня в другом (или в том же, но изменившемся) месте */
	async function throughDoor(key: string) {
		const dest = MAZE.wdoors[key];
		void audio.sfx('mmDoor');
		await fadeOut(0.3);
		if (dest === 'same') {
			G.o.r6++;
			const p = MAZE.sameSpots[G.o.r6 % MAZE.sameSpots.length];
			place(p.x, p.y, 'down');
		} else place(dest.x, dest.y, 'down');
		G.camF = { x: G.hero.x - W / 2, y: G.hero.y - 14 - H / 2 };
		fadeIn(0.45);
		await wait(0.45);
	}
	async function interact(what: string) {
		G.freeze = true;
		G.hero.moving = false;
		const o = G.o;
		const A1 = T.act1;
		if (what === 'loki') {
			if (G.f.canTalk4) void talk4();
			return;
		}
		if (what === 'door') {
			void audio.sfx('deny');
			violate(1);
			await say({ n: A1.door });
			if (!G.f.doorTried) {
				G.f.doorTried = true;
				think(A1.doorThought);
			}
		} else if (what.startsWith('sign:')) {
			await say({ n: A1.signs[what.slice(5) as keyof typeof A1.signs] });
		} else if (what.startsWith('thing:')) {
			const t = MAZE.things[Number(what.slice(6))];
			const v = Number(t.v ?? 0);
			if (t.k === 'rules' || t.k === 'plaque') {
				await say({ n: A1.rules }, false, 'paper');
				G.f.signRead = true;
			} else if (t.k === 'mirror') {
				// 1-й раз — силуэт, 2-й — несовпадение, 3-й и дальше — пустая комната
				o.mirror++;
				violate(2);
				await say({ n: A1.mirror[(o.mirror - 1) % A1.mirror.length] });
			} else if (t.k === 'crt' || t.k === 'cam') {
				o.cams++;
				if (o.cams === 1 || t.k === 'cam') violate(3);
				if (o.cams === 3) violate(4); // всё-таки пытается понять, кто по ту сторону — один экран гаснет
				await say({ n: A1.cams[(o.cams - 1) % A1.cams.length] });
			} else if (t.k === 'shelf') {
				await say({ n: A1.shelves[v][o.shelves[v]++ % 2] });
			} else if (t.k === 'sheet') {
				// первый раз — лицевая сторона, следующий — лист переворачивается
				const s = A1.sheets[v];
				const back = o.sheets[v] % 2 === 1;
				o.sheets[v]++;
				void audio.sfx('mmText');
				await say({ n: back ? s.back : s.front });
			} else if (t.k === 'wdoor' || t.k === 'fdoor') {
				const key = String(t.v);
				await say({ n: '«' + A1.doors[key as keyof typeof A1.doors] + '»' });
				await throughDoor(key);
			} else if (t.k === 'term') {
				const i = o.term++ % A1.term.length;
				void audio.sfx('mmUnlock');
				await say({ n: A1.term[i] }, false, 'term');
				if (i === 2) violate(5); // «попытка исправить вручную»
			}
		}
		G.freeze = false;
	}
	/** E / Enter / касание: листать реплики, посмотреть, заговорить; в погоне — закрыть навязчивое окно */
	function action() {
		if (G.paused) return;
		const d = G.dlg; // реплики погони (barks) листать не нужно — они уходят сами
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
	/** ПРОБЕЛ: в разговоре — листать (как Enter); на ходу — прыжок (реплики погони прыжку не мешают) */
	function space() {
		if (G.paused) return;
		if (G.dlg || G.scene !== 'play' || G.freeze) return action();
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
		// реакции предметов ACT 01 затухают
		const o = G.o;
		o.mirrorFx = Math.max(0, o.mirrorFx - dt);
		o.ruleFx = Math.max(0, o.ruleFx - dt);
		o.doorBlink = Math.max(0, o.doorBlink - dt);
		// навязчивые окна: выезжают, сами уходят через 25 с, закрытые — гаснут
		for (const p of G.pops) {
			p.t += dt;
			if (p.out) p.out += dt;
		}
		G.pops = G.pops.filter((p) => p.out < 0.35);
		for (const g of G.gates) if (g.done && g.fade > 0) g.fade = Math.max(0, g.fade - dt / 1.2);
		if (G.caption) {
			G.caption.t += dt;
			if (G.caption.t > 3.4) G.caption = null;
		}
		G.warp = Math.max(0, G.warp - dt * 0.45);
		for (const b of G.flies) {
			b.ph += dt;
			b.x += Math.cos(b.ph * 0.7) * 10 * dt;
			b.y += Math.sin(b.ph * 1.3) * 6 * dt;
		}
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
		canvas.dataset.loki = G.loki.vis > 0.5 ? '1' : '0';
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
	/* ---------------- ACT 01: таблички, предметы, декор ---------------- */
	/** тёмный силуэт спрайта — для отражения в чёрном зеркале */
	const silCache = new Map<HTMLCanvasElement, HTMLCanvasElement>();
	function silhouette(img: HTMLCanvasElement) {
		let c = silCache.get(img);
		if (c) return c;
		c = document.createElement('canvas');
		c.width = img.width;
		c.height = img.height;
		const g = c.getContext('2d')!;
		g.drawImage(img, 0, 0);
		g.globalCompositeOperation = 'source-in';
		g.fillStyle = '#3a3658';
		g.fillRect(0, 0, c.width, c.height);
		silCache.set(img, c);
		return c;
	}
	const px = (x: number, y: number, w: number, h: number, col: string) => {
		wg.fillStyle = col;
		wg.fillRect(Math.round(x), Math.round(y), w, h);
	};
	/** табличка на стене */
	function drawSign(X: number, Y: number) {
		px(X + 2, Y + 3, 12, 8, '#14121c');
		px(X + 3, Y + 4, 10, 6, '#d9d4c4');
		px(X + 4, Y + 5, 8, 1, '#57525f');
		px(X + 4, Y + 7, 6, 1, '#57525f');
	}
	/** картина: v — сюжет; в комнате дверей переворачивается, в комнате, которая замечает, — поворачивается */
	function drawPaint(X: number, Y: number, v: number | string | undefined) {
		const flip = v === 'flip' || (v === 2 && G.o.r6 % 2 === 1);
		const rot = v === 3 ? Math.max(0, G.o.r7 - 1) % 4 : 0;
		wg.save();
		wg.translate(X + 8, Y + 7);
		wg.rotate((rot * Math.PI) / 2);
		if (flip) wg.scale(1, -1);
		px(-6, -5, 12, 10, '#5a4128');
		px(-5, -4, 10, 8, v === 1 ? '#6fa8dc' : '#c98a5a');
		px(-5, 1, 10, 3, '#3d6e33');
		px(1, -3, 2, 2, '#ffe2a0');
		wg.restore();
	}
	function drawClock(X: number, Y: number, v: string, seed: number) {
		px(X + 4, Y + 2, 8, 10, '#2a2833');
		px(X + 3, Y + 3, 10, 8, '#2a2833');
		px(X + 4, Y + 3, 8, 8, '#d8d3c0');
		if (v === 'none') return; // часы без стрелок
		const back = v === 'back' || (v === 'r7' && G.o.r7 >= 2);
		const a = (back ? -1 : 1) * G.t * 0.7 + seed;
		const cx = X + 8;
		const cy = Y + 7;
		for (let i = 1; i <= 3; i++) px(cx + Math.round(Math.cos(a) * i), cy + Math.round(Math.sin(a) * i), 1, 1, '#1a1820');
		for (let i = 1; i <= 2; i++) px(cx + Math.round(Math.cos(a / 12 + seed) * i), cy + Math.round(Math.sin(a / 12 + seed) * i), 1, 1, '#b8323f');
	}
	/** настенный декор */
	function drawWallDeco(d: Deco, X: number, Y: number) {
		switch (d.k) {
			case 'paint':
				return drawPaint(X, Y, d.v);
			case 'clock':
				return drawClock(X, Y, String(d.v), d.x);
			case 'handle':
				px(X + 6, Y + 8, 4, 2, '#b8963a');
				px(X + 6, Y + 10, 1, 2, '#7a6226');
				return;
			case 'cal':
				px(X + 4, Y + 2, 9, 11, '#e9e4d6');
				px(X + 4, Y + 2, 9, 3, '#b8323f');
				px(X + 6, Y + 7, 2, 4, '#2a2833');
				px(X + 9, Y + 7, 2, 4, '#2a2833');
				return;
			case 'pdoor':
				// нарисованная дверь: плоская, без глубины
				px(X + 3, Y - 4, 10, 19, 'rgba(255,255,255,.07)');
				px(X + 3, Y - 4, 10, 1, '#6a6690');
				px(X + 3, Y - 4, 1, 19, '#6a6690');
				px(X + 12, Y - 4, 1, 19, '#6a6690');
				px(X + 10, Y + 6, 1, 2, '#b8963a');
				return;
			case 'tiny':
				// крошечная дверь под потолком
				px(X + 5, Y - 6, 6, 8, '#14121c');
				px(X + 6, Y - 5, 4, 7, '#4a3a5e');
				px(X + 9, Y - 2, 1, 1, '#b8963a');
				return;
			case 'stairs':
				// лестница упирается в потолок
				for (let i = 0; i < 5; i++) px(X + 1 + i * 2, Y + 13 - i * 4, 15 - i * 2, 2, i % 2 ? '#4b4468' : '#2c2840');
				return;
			case 'cursor':
				// застывший курсор
				for (let r = 0; r < 6; r++) px(X + 6, Y + 3 + r, Math.min(r + 1, 4), 1, '#ffffff');
				px(X + 8, Y + 9, 1, 2, '#ffffff');
				return;
			case 'notif':
				// уведомление без отправителя
				px(X + 1, Y + 2, 14, 9, '#d9d4c4');
				px(X + 1, Y + 2, 14, 2, '#7b5cff');
				px(X + 3, Y + 5, 1, 3, '#b8323f');
				px(X + 3, Y + 9, 1, 1, '#b8323f');
				px(X + 6, Y + 6, 7, 1, '#8f8aa8');
				return;
			case 'load': {
				// окно загрузки, которое никогда не закончится
				px(X + 1, Y + 2, 14, 9, '#0f0e16');
				px(X + 1, Y + 2, 14, 1, '#3ef0ff');
				px(X + 3, Y + 8, 10, 2, '#2e2d3a');
				px(X + 3, Y + 8, 6, 2, '#3ef0ff');
				const a = G.t * 6;
				px(X + 8 + Math.round(Math.cos(a) * 2), Y + 5 + Math.round(Math.sin(a) * 1), 1, 1, '#ffffff');
				return;
			}
			case 'unfin':
				// надпись, которая обрывается
				for (let i = 0; i < 11; i++) {
					wg.globalAlpha = 1 - i / 12;
					px(X + 2 + i, Y + 7 + Math.round(Math.sin(i * 1.7)), 1, 1, '#c9c2ff');
				}
				wg.globalAlpha = 1;
				return;
			case 'persp':
				// коридор с неправильной перспективой: точка схода не там
				px(X + 1, Y - 6, 14, 21, '#120f20');
				px(X + 3, Y - 4, 10, 17, '#2e2a46');
				px(X + 6, Y - 1, 7, 11, '#3d3860');
				px(X + 10, Y + 2, 3, 5, '#4b4578');
				return;
			case 'paintRoom': {
				// картина с этой же комнатой (и героиней в ней)
				px(X + 2, Y + 2, 12, 10, '#5a4128');
				px(X + 3, Y + 3, 10, 8, '#14152a');
				const q = MAZE.rooms.r12;
				const hx = (G.hero.x / TILE - q.x) / q.w;
				const hy = (G.hero.y / TILE - q.y) / q.h;
				if (hx >= 0 && hx <= 1 && hy >= 0 && hy <= 1) px(X + 3 + Math.round(hx * 9), Y + 3 + Math.round(hy * 7), 1, 1, '#ffd84a');
				return;
			}
		}
	}
	/** декор на полу — рисуется по глубине вместе с персонажами */
	function drawFloorDeco(d: Deco, bx: number, by: number) {
		switch (d.k) {
			case 'plant':
				px(bx - 3, by - 5, 6, 5, '#8a4a2e');
				px(bx - 4, by - 11, 3, 6, '#3f8a4a');
				px(bx + 1, by - 12, 3, 7, '#3f8a4a');
				px(bx - 1, by - 14, 2, 6, '#56a85e');
				return;
			case 'chair':
				px(bx - 4, by - 12, 2, 12, '#6a4a30');
				px(bx - 4, by - 6, 9, 2, '#8a6440');
				px(bx + 3, by - 4, 2, 4, '#6a4a30');
				return;
			case 'shadow':
				// длинная тень предмета, которого нет
				px(bx - 4, by - 2, 30, 3, 'rgba(0,0,0,.32)');
				px(bx + 2, by - 3, 20, 1, 'rgba(0,0,0,.25)');
				return;
			case 'hour': {
				// песочные часы: песок сыплется вверх
				const ph = (G.t * 0.08) % 1;
				px(bx - 3, by - 13, 7, 1, '#8a6440');
				px(bx - 3, by - 1, 7, 1, '#8a6440');
				px(bx - 2, by - 12, 5, 11, 'rgba(200,220,255,.18)');
				px(bx - 2, by - 12 + Math.round(5 - ph * 5), 5, Math.round(ph * 5), '#e8c46a');
				px(bx - 2, by - 6, 5, Math.round((1 - ph) * 5), '#e8c46a');
				px(bx, by - 7 - Math.floor((G.t * 8) % 4), 1, 1, '#e8c46a');
				return;
			}
		}
	}
	/** мониторы наблюдения: что сейчас показывает экран v */
	const crtMode = (v: number): Crt => (G.o.cams === 0 ? CRT_SETS[0][v] : CRT_SETS[((G.o.cams - 1) % (CRT_SETS.length - 1)) + 1][v]);
	function drawCrt(X: number, Y: number, v: number) {
		const mode = crtMode(v);
		px(X + 1, Y + 1, 14, 12, '#16151d');
		px(X + 1, Y + 1, 14, 1, '#2a2933');
		px(X + 6, Y + 13, 4, 2, '#0c0b10');
		const sx = X + 2;
		const sy = Y + 3;
		if (mode === 'off') {
			px(sx, sy, 12, 8, '#030304');
			return;
		}
		px(sx, sy, 12, 8, '#04140b');
		const hh = G.hero;
		let ctx0 = Math.floor(hh.x / TILE);
		let cty0 = Math.floor((hh.y - 2) / TILE);
		if (mode === 'other') {
			ctx0 = 21;
			cty0 = 43;
		}
		for (let j = 0; j < 8; j++)
			for (let i = 0; i < 12; i++) if (!isSolid(G.map, ctx0 - 6 + i, cty0 - 4 + j)) px(sx + i, sy + j, 1, 1, '#1d5a3a');
		const blink = Math.floor(G.t * 3) % 2 === 0;
		if (mode !== 'empty' && blink) {
			const v2 = DV[hh.dir];
			const ah = mode === 'ahead' ? 3 : 0;
			px(sx + 6 + v2[0] * ah, sy + 4 + v2[1] * ah, 1, 1, '#bfffd0');
		}
		if (mode === 'ghost') px(sx + 6 + Math.round(Math.sin(G.t * 0.9) * 4), sy + 4 + Math.round(Math.cos(G.t * 0.7) * 2), 1, 1, '#b05cff');
		for (let j = 0; j < 8; j += 2) px(sx, sy + j, 12, 1, 'rgba(0,0,0,.3)');
	}
	/** камера на стене: после «нарушения» правила 3 поворачивается к героине */
	function drawCam(X: number, Y: number) {
		px(X + 11, Y + 1, 2, 3, '#1a1920');
		px(X + 4, Y + 3, 9, 5, '#2d2c36');
		let dx = -0.7;
		let dy = 0.7;
		if (G.o.camLook) {
			const ax = G.hero.x - (X + G.cam.x + 8);
			const ay = G.hero.y - 10 - (Y + G.cam.y + 5);
			const l = Math.hypot(ax, ay) || 1;
			dx = ax / l;
			dy = ay / l;
		}
		px(X + 8 + Math.round(dx * 4), Y + 5 + Math.round(dy * 2), 2, 2, '#0a0a10');
		if (Math.floor(G.t * 2) % 2 === 0) px(X + 11, Y + 4, 1, 1, '#ff3b4a');
	}
	/** чёрное зеркало: силуэт с опозданием → несовпадение → пустая комната; рябь при «нарушении» */
	function drawMirror(X: number, Y: number) {
		const mx = X + 2;
		const my = Y - 11;
		const mw = 28;
		const mh = 26;
		px(mx - 2, my - 2, mw + 4, mh + 4, '#1a1826');
		px(mx - 1, my - 1, mw + 2, 1, '#5b5876');
		px(mx, my, mw, mh, '#020206');
		const o = G.o;
		const hh = G.hero;
		const ccx = X + G.cam.x + 16;
		const ccy = Y + G.cam.y + 18;
		const inRoom = inRect(MAZE.rooms.r3, Math.floor(hh.x / TILE), Math.floor((hh.y - 2) / TILE));
		const near = inRoom ? Math.max(0, Math.min(1, 1 - Math.hypot(hh.x - ccx, hh.y - ccy) / 110)) : 0;
		wg.save();
		wg.beginPath();
		wg.rect(mx, my, mw, mh);
		wg.clip();
		if (o.mirror >= 3) {
			// в отражении — пустая комната, причём другая
			const q = MAZE.rooms.r9;
			wg.globalAlpha = 0.2 + 0.45 * near * (0.75 + 0.25 * Math.sin(G.t * 7));
			wg.drawImage(G.img!, q.x * TILE + 24, q.y * TILE + 8, mw * 2, mh * 2, mx, my, mw, mh);
		} else if (near > 0.02 && o.hist.length) {
			const lag = o.mirror >= 2 ? 0 : Math.min(o.hist.length - 1, 20);
			const s = o.hist[o.hist.length - 1 - lag];
			let dir: Dir = s.dir === 'up' ? 'down' : s.dir === 'down' ? 'up' : s.dir;
			let moving = s.moving;
			let walk = s.walk;
			if (o.mirror >= 2) {
				// несовпадение: смотрит в другую сторону и продолжает идти, когда героиня стоит
				dir = s.dir === 'left' ? 'right' : 'left';
				moving = true;
				walk = G.t;
			}
			const img = A.hero.frames[dir][moving ? [1, 0, 2, 0][Math.floor(walk * 8) % 4] : 0];
			const sil = silhouette(img);
			const rx = Math.round(mx + mw / 2 - 8 + (s.x - ccx) * 0.3 + (o.mirror >= 2 ? Math.sin(G.t * 1.3) * 5 : 0));
			const ry = Math.round(my + mh - img.height + 3 - Math.min(5, Math.max(0, (s.y - ccy) * 0.06)));
			wg.globalAlpha = near * 0.4;
			wg.drawImage(sil, rx - 1, ry);
			wg.drawImage(sil, rx + 1, ry);
			wg.globalAlpha = near * 0.7;
			wg.drawImage(sil, rx, ry);
		}
		wg.globalAlpha = 1;
		px(mx + 3, my + 2, 1, mh - 6, 'rgba(255,255,255,.08)');
		// рябь и цифровые искажения
		const glitch = o.mirrorFx > 0 || (near > 0.3 && hash(Math.floor(G.t * 6), 7, 3) > 0.86);
		if (glitch)
			for (let y = 0; y < mh; y += 2) {
				const off = Math.round(Math.sin(y / 3 + G.t * 18) * (o.mirrorFx > 0 ? 3 * Math.min(1, o.mirrorFx) : 1.5));
				if (off) wg.drawImage(world, mx, my + y, mw, 2, mx + off, my + y, mw, 2);
			}
		wg.restore();
	}
	/** неправильная дверь на стене */
	function drawWrongDoor(X: number, Y: number, key: string) {
		const col = { past: '#4a3a5e', future: '#2e4a5e', whatif: '#5e3a3a', alt: '#3a5e44' }[key] ?? '#3a3550';
		px(X + 1, Y - 7, 14, 23, '#120f1a');
		px(X + 2, Y - 6, 12, 22, col);
		px(X + 3, Y - 5, 10, 1, 'rgba(255,255,255,.15)');
		px(X + 5, Y - 2, 6, 2, '#d9d4c4');
		px(X + 11, Y + 6, 1, 2, '#b8963a');
	}
	/** стоящий на полу предмет — по глубине с персонажами */
	function drawFloorThing(t: Thing, bx: number, by: number) {
		const o = G.o;
		if (t.k === 'rules') {
			px(bx - 1, by - 8, 2, 8, '#3b2b1d');
			px(bx - 9, by - 22, 18, 14, '#1b1410');
			px(bx - 8, by - 21, 16, 12, '#c9b28a');
			for (let i = 0; i < 5; i++) {
				px(bx - 6, by - 19 + i * 2, 9 + (i % 2) * 2, 1, '#5c4a35');
				// нарушенное правило отмечено красным
				if (o.viol[i]) px(bx + 5, by - 19 + i * 2, 2, 1, o.ruleFx > 0 && Math.floor(G.t * 10) % 2 ? '#ffffff' : '#d23a4a');
			}
		} else if (t.k === 'sheet') {
			const v = Number(t.v);
			const bob = Math.round(Math.sin(G.t * 2 + v * 1.7) * 2);
			const flipped = o.sheets[v] > 0 && o.sheets[v] % 2 === 0;
			px(bx - 4, by - 1, 8, 2, 'rgba(0,0,0,.28)');
			px(bx - 4, by - 15 + bob, 8, 10, flipped ? '#8f8778' : '#d9d4c4');
			if (flipped) px(bx - 3, by - 12 + bob, 5, 1, '#3a3550');
			else for (let i = 0; i < 3; i++) px(bx - 3, by - 13 + bob + i * 2, 5 - (i % 2) * 2, 1, '#57525f');
		} else if (t.k === 'fdoor') {
			// дверь без стены посреди комнаты
			px(bx - 8, by - 1, 16, 2, 'rgba(0,0,0,.35)');
			px(bx - 7, by - 27, 14, 27, '#2a2436');
			px(bx - 5, by - 25, 10, 24, t.v === 'start' ? '#1b1d33' : '#0b0a14');
			px(bx - 4, by - 22, 6, 2, '#d9d4c4');
			px(bx + 3, by - 12, 1, 2, '#b8963a');
		} else if (t.k === 'term') {
			px(bx - 13, by - 8, 26, 8, '#2b2a33');
			px(bx - 13, by - 8, 26, 1, '#3d3c48');
			px(bx - 8, by - 22, 16, 13, '#1a1a20');
			px(bx - 7, by - 21, 14, 10, '#06200f');
			for (let i = 0; i < 4; i++) if (hash(i, Math.floor(G.t * 2)) > 0.25) px(bx - 6, by - 20 + i * 2, 4 + Math.floor(hash(i, 3) * 8), 1, '#5dff8a');
			if (Math.floor(G.t * 2) % 2) px(bx + 4, by - 14, 2, 1, '#5dff8a');
		}
	}
	/** главная дверь (последняя комната) */
	function drawMainDoor(cx: number, cy: number) {
		const dx = MAZE.door.x * TILE - cx;
		const dy = (MAZE.door.y - 1) * TILE - cy;
		const o = G.door.open;
		if (G.door.light > 0 || o > 0) {
			px(dx + 2, dy + 2, 28, 30, '#fff6d8');
			px(dx + 6, dy + 6, 20, 26, '#ffd36b');
		} else px(dx + 2, dy + 2, 28, 30, '#05050a');
		const half = (sx: number, sgn: number) => {
			const x = Math.round(dx + sx + sgn * o * 14);
			px(x, dy + 2, 14, 30, '#3a3550');
			px(x + 1, dy + 3, 12, 2, '#4c466a');
			for (let i = 0; i < 4; i++) px(x + 2, dy + 8 + i * 6, 10, 1, '#26223a');
			px(x + (sgn < 0 ? 11 : 2), dy + 17, 1, 3, '#8b86a8');
		};
		wg.save();
		wg.beginPath();
		wg.rect(dx + 2, dy + 2, 28, 30);
		wg.clip();
		half(2, -1);
		half(16, 1);
		wg.restore();
		px(dx, dy, 32, 2, '#16141f');
		px(dx, dy, 2, 32, '#16141f');
		px(dx + 30, dy, 2, 32, '#16141f');
		if (o === 0) {
			// табличка «ДОСТУП ЗАПРЕЩЁН» (мигает, когда пытаешься открыть)
			const blink = G.o.doorBlink > 0 && Math.floor(G.t * 8) % 2 === 0;
			px(dx + 9, dy + 9, 14, 6, blink ? '#ff5d6a' : '#b8323f');
			px(dx + 11, dy + 11, 10, 1, '#f2e9e9');
			px(dx + 11, dy + 13, 7, 1, '#f2e9e9');
		}
	}
	/** всё на стенах ACT 01–02; стоящее на полу возвращается списком для сортировки по глубине */
	function drawMazeObjects(): { y: number; draw: () => void }[] {
		const cx = G.cam.x;
		const cy = G.cam.y;
		const o = G.o;
		const vis = (x: number, y: number) => x > -40 && y > -40 && x < W + 40 && y < H + 40;
		// комната дверей меняет свет после каждого «возвращения»
		if (o.r6 > 0) {
			const q = MAZE.rooms.r6;
			px(q.x * TILE - cx, q.y * TILE - cy, q.w * TILE, q.h * TILE, ['', 'rgba(255,180,80,.10)', 'rgba(80,255,160,.08)', 'rgba(160,90,255,.12)'][o.r6 % 4] || 'rgba(0,0,0,0)');
		}
		for (const s of MAZE.signs) if (vis(s.x * TILE - cx, s.y * TILE - cy)) drawSign(s.x * TILE - cx, s.y * TILE - cy);
		if (o.r6 >= 2) drawSign(MAZE.r6sign.x * TILE - cx, MAZE.r6sign.y * TILE - cy);
		drawSign(MAZE.r7sign.x * TILE - cx, MAZE.r7sign.y * TILE - cy);
		const floor: { y: number; draw: () => void }[] = [];
		for (const d of MAZE.deco) {
			const X = d.x * TILE - cx;
			const Y = d.y * TILE - cy;
			if (!vis(X, Y) || d.k === 'word') continue;
			if (Number.isInteger(d.x) && Number.isInteger(d.y)) drawWallDeco(d, X, Y);
			else {
				// стул в комнате дверей двигается от раза к разу
				let ox = 0;
				let oy = 0;
				if (d.k === 'chair') [ox, oy] = [[0, 0], [2.4, 1.2], [-1.6, 3], [3, -1]][o.r6 % 4];
				floor.push({ y: (d.y + oy) * TILE, draw: () => drawFloorDeco(d, X + ox * TILE, Y + oy * TILE) });
			}
		}
		// комната, которая замечает: стул переезжает, появляются предметы
		if (o.r7 > 0) {
			const spots = [
				[62.6, 25],
				[67.4, 26.6],
				[64, 23.4]
			];
			const [chx, chy] = o.chairBack ? spots[0] : spots[(o.r7 - 1) % 3];
			floor.push({ y: chy * TILE, draw: () => drawFloorDeco({ x: chx, y: chy, k: 'chair' }, chx * TILE - cx, chy * TILE - cy) });
			if (o.r7 >= 2) floor.push({ y: 24.6 * TILE, draw: () => (px(65.5 * TILE - cx - 2, 24.6 * TILE - cy - 5, 4, 4, '#e9e4d6'), px(65.5 * TILE - cx + 2, 24.6 * TILE - cy - 4, 1, 2, '#e9e4d6')) });
			if (o.r7 >= 3) floor.push({ y: 27.4 * TILE, draw: () => px(63.2 * TILE - cx - 2, 27.4 * TILE - cy - 4, 4, 4, '#d23a4a') });
		}
		for (const t of MAZE.things) {
			const X = t.x * TILE - cx;
			const Y = t.y * TILE - cy;
			if (!vis(X, Y)) continue;
			if (t.k === 'mirror') {
				if (t.x === MAZE.things.find((q) => q.k === 'mirror')!.x) drawMirror(X, Y);
			} else if (t.k === 'crt') drawCrt(X, Y, Number(t.v));
			else if (t.k === 'cam') drawCam(X, Y);
			else if (t.k === 'shelf') {
				px(X + 1, Y + 1, 14, 14, '#3b2b1d');
				for (let i = 0; i < 2; i++) {
					px(X + 1, Y + 7 + i * 7, 14, 1, '#1b1410');
					for (let j = 0; j < 4; j++) px(X + 2 + j * 3, Y + 2 + i * 7, 2, 5, ['#c9b28a', '#8f8aa8', '#b8963a', '#6a4a30'][(j + i + Number(t.v)) % 4]);
				}
			} else if (t.k === 'wdoor') drawWrongDoor(X, Y, String(t.v));
			else if (t.k === 'plaque') {
				px(X + 2, Y + 2, 12, 11, '#1b1410');
				px(X + 3, Y + 3, 10, 9, '#c9b28a');
				for (let i = 0; i < 4; i++) px(X + 5, Y + 5 + i * 2, i === 0 ? 6 : 4 + (i % 2) * 2, 1, '#5c4a35');
			} else floor.push({ y: t.y * TILE, draw: () => drawFloorThing(t, X, Y) });
		}
		drawMainDoor(cx, cy);
		return floor;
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
		// преграды погони: сгусток мыслей или окно ACEDIA поперёк коридора; огонёк загорается, когда она упёрлась
		for (const g of G.gates) {
			const a = g.done ? g.fade : 1;
			const C = g.r;
			if (a > 0 && g.k === 'clot') {
				const fr = Math.floor(G.t * 8);
				for (let by = 0; by < C.h * 4 + 2; by++)
					for (let bx = 0; bx < C.w * 4; bx++) {
						if (hash(bx, by, fr) > 0.85 * a) continue;
						px(C.x * TILE - cx + bx * 4, C.y * TILE - cy - 8 + by * 4, 4, 4, hash(bx, by + 3, fr) < 0.2 ? '#7b5cff' : '#0a0716');
					}
			} else if (a > 0) {
				const x = Math.round(C.x * TILE - cx);
				const y = Math.round(C.y * TILE - cy) - 10;
				const w = C.w * TILE;
				const h = C.h * TILE + 10;
				const j = g.hit ? 0 : Math.round(Math.sin(G.t * 9) * 1);
				wg.globalAlpha = a;
				px(x - 1 + j, y - 1, w + 2, h + 2, '#c9c2ff');
				px(x + j, y, w, h, '#0d0b18');
				px(x + j, y, w, 5, '#7b5cff');
				px(x + w - 5 + j, y + 1, 3, 3, '#ffffff');
				for (let i = 0; i < 4; i++) px(x + 4 + j, y + 10 + i * 6, w - 8 - (i % 2) * 6, 2, '#e8e4ff');
				wg.globalAlpha = 1;
			}
			if (g.hit && !g.done) {
				const x = g.lx * TILE - cx;
				const y = g.ly * TILE - cy;
				const r = 2 + Math.round(Math.sin(G.t * 5 + g.lx) + 1);
				px(x - r, y - 6 - r, r * 2, r * 2, '#ffd84a');
				px(x - 1, y - 7, 2, 2, '#ffffff');
			}
		}
		// развилка: таблички на столбиках
		for (const q of [CHASE.postUp, CHASE.postRight]) {
			const x = q.x * TILE - cx;
			const y = q.y * TILE - cy;
			px(x - 1, y - 14, 2, 14, '#4a3a20');
			px(x - 19, y - 23, 38, 10, '#1b1410');
			px(x - 18, y - 22, 36, 8, '#c9b28a');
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
		// свет в конце — далеко видно: большой ореол и мягкая полоса по коридору к нему
		glow(CHASE.light.x * TILE - cx, CHASE.light.y * TILE - cy, 340, 0.55);
		for (let x = CHASE.light.x - 4; x > CHASE.light.x - 34; x -= 4) glow(x * TILE - cx, CHASE.light.y * TILE - cy + 8, 40, 0.16 * (1 - (CHASE.light.x - x) / 36));
		glow(CHASE.warm.x * TILE - cx, CHASE.warm.y * TILE - cy, 46, 0.32 + 0.05 * Math.sin(G.t * 3));
		for (const g of G.gates) if (g.hit && !g.done) glow(g.lx * TILE - cx, g.ly * TILE - cy - 6, 30, 0.4 + 0.08 * Math.sin(G.t * 5));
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
		// персонажи, деревья и стоящие на полу предметы — по глубине
		const list: { y: number; draw: () => void }[] = [
			{ y: G.hero.y, draw: () => sprite(G.hero, 'hero') },
			{ y: G.loki.y, draw: () => sprite(G.loki, 'loki') }
		];
		if (kind === 'maze') list.push(...drawMazeObjects());
		if (kind === 'chase') {
			drawChaseObjects();
			drawStatic(); // туман — под персонажами: героиню всегда видно
		}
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
		// ACEDIA рядом: краски тускнеют, контраст падает, экран темнеет по краям, помехи
		const I = G.st.I;
		if (I > 0.01) {
			wg.save();
			wg.globalCompositeOperation = 'saturation';
			wg.fillStyle = `rgba(128,128,128,${Math.min(1, I * 1.1)})`;
			wg.fillRect(0, 0, W, H);
			wg.restore();
			wg.fillStyle = `rgba(40,36,56,${0.25 * I})`;
			wg.fillRect(0, 0, W, H);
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
		if (d.style !== 'norm') return drawSheet(d);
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
		if (!bark && d.n >= d.full && Math.floor(G.t * 2.5) % 2 === 0) {
			ctx.fillStyle = '#fff';
			ctx.fillRect(x + w - 30, y + hgt - 26, 8, 4);
			ctx.fillRect(x + w - 28, y + hgt - 22, 4, 4);
		}
	}

	/** большое окно: экран терминала MIND OS или лист с правилами */
	function drawSheet(d: Dlg) {
		const term = d.style === 'term';
		const size = term ? 15 : 16;
		const lh = term ? 24 : 26;
		const hgt = 56 + d.lines.length * lh;
		const y = Math.max(20, 240 - hgt / 2 - 30);
		ctx.globalAlpha = 0.6;
		ctx.fillStyle = '#000';
		ctx.fillRect(0, 0, W * S, H * S);
		ctx.globalAlpha = 1;
		if (term) {
			ctx.fillStyle = '#031208';
			ctx.fillRect(36, y, 568, hgt);
			ctx.fillStyle = '#5dff8a';
			ctx.fillRect(36, y, 568, 3);
			ctx.fillRect(36, y + hgt - 3, 568, 3);
			ctx.fillRect(36, y, 3, hgt);
			ctx.fillRect(601, y, 3, hgt);
		} else {
			ctx.fillStyle = '#1b1410';
			ctx.fillRect(40, y, 560, hgt);
			ctx.fillStyle = '#d8c59c';
			ctx.fillRect(46, y + 6, 548, hgt - 12);
		}
		drawLines(ctx, d.lines, Math.floor(d.n), 64, y + 26, size, term ? '#7dff9a' : '#2b2117', lh);
		// мигающий курсор терминала / стрелка «дальше»
		if (Math.floor(G.t * 2.5) % 2 === 0) {
			ctx.fillStyle = term ? '#7dff9a' : '#2b2117';
			if (d.n >= d.full) ctx.fillRect(570, y + hgt - 28, 10, term ? 14 : 4);
		}
		if (term) for (let yy = y; yy < y + hgt; yy += 4) (ctx.fillStyle = 'rgba(0,0,0,.18)'), ctx.fillRect(36, yy, 568, 1);
	}

	/** навязчивые окна погони — в стиле системных окон архива */
	function drawPops() {
		for (const p of G.pops) {
			if (p.t < 0) continue;
			const a = Math.min(1, p.t / 0.25) * (p.out ? Math.max(0, 1 - p.out / 0.35) : 1);
			ctx.globalAlpha = a * 0.94;
			const w = 230;
			const h = 84;
			const x = p.x + Math.round(Math.sin(G.t * 9 + p.x) * (p.t < 0.4 ? 4 : 0));
			ctx.fillStyle = '#0d0b18';
			ctx.fillRect(x, p.y, w, h);
			ctx.fillStyle = '#7b5cff';
			ctx.fillRect(x, p.y, w, 18);
			ctx.drawImage(textImg('ACEDIA.EXE', 11, '#ffffff'), x + 8, p.y + 2);
			ctx.drawImage(textImg('✕', 11, '#ffffff'), x + w - 18, p.y + 2);
			ctx.strokeStyle = '#c9c2ff';
			ctx.lineWidth = 2;
			ctx.strokeRect(x + 1, p.y + 1, w - 2, h - 2);
			drawLines(ctx, wrap(p.text, w - 24, 14), 999, x + 12, p.y + 30, 14, '#e8e4ff', 20);
		}
		ctx.globalAlpha = 1;
	}

	function draw() {
		ctx.imageSmoothingEnabled = false;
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
		// плавающие слова в комнатах ACT 01 («а вдруг…», «надо было…»)
		if (G.map.kind === 'maze' && G.act <= 2 && G.scene !== 'idle')
			for (const d of MAZE.deco) {
				if (d.k !== 'word') continue;
				const x = (d.x * TILE - G.cam.x) * S;
				const y = (d.y * TILE - G.cam.y + Math.sin(G.t * 1.4 + d.x) * 3) * S;
				if (x < -120 || y < -40 || x > W * S + 20 || y > H * S + 20) continue;
				ctx.globalAlpha = (0.35 + 0.15 * Math.sin(G.t * 2 + d.y)) * (1 - G.fade);
				ctx.drawImage(textImg(String(d.v), 13, '#b9b2ff'), Math.round(x - 30), Math.round(y - 30));
			}
		ctx.globalAlpha = 1;
		// погоня: подписи цепочек слов и таблички развилки, которые меняются местами
		if (G.act === 3 && G.map.kind === 'maze') {
			CHASE.chains.forEach(([cx0, cy0, d], i) => {
				const x = ((cx0 + (d === 'v' ? 1 : 0.5)) * TILE - G.cam.x) * S;
				const y = ((cy0 + (d === 'h' ? 1 : 0.5)) * TILE - G.cam.y) * S;
				if (x < -100 || y < -40 || x > W * S + 100 || y > H * S + 40) return;
				ctx.globalAlpha = 0.75 + 0.25 * Math.sin(G.t * 5 + i);
				const im = textImg(words[i % words.length], 12, '#d9ceff');
				ctx.drawImage(im, Math.round(x - im.width / 2), Math.round(y - 52));
			});
			ctx.globalAlpha = 1;
			// сначала таблички врут: «ВЫХОД →» направо; после слов Локи меняются местами (развилка, fork())
			const swap = G.f.swapped ? 0 : 1;
			[CHASE.postUp, CHASE.postRight].forEach((q, i) => {
				const label = T.act3.posts[(i + swap) % 2] + (i === 0 ? ' ↑' : ' →');
				const im = textImg(label, 10, '#2b2117');
				ctx.drawImage(im, Math.round((q.x * TILE - G.cam.x) * S - im.width / 2), Math.round((q.y * TILE - G.cam.y - 21.5) * S));
			});
		}
		drawPops();
		if (G.caption) {
			// имя тумана: проявляется с помехами и тает
			const c = G.caption;
			ctx.globalAlpha = Math.min(1, c.t / 0.5) * Math.max(0, Math.min(1, (3.4 - c.t) / 0.8));
			const jx = Math.random() < 0.15 ? Math.round((Math.random() - 0.5) * 8) : 0;
			drawCenter(ctx, c.text, 320 + jx, 70, 30, '#b49bff');
			ctx.globalAlpha = 1;
		}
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
	}

	/* ---------------- управление, мостик к интерфейсу ---------------- */
	h.onKey = (code) => {
		if (code === 'Escape' || code === 'KeyP') {
			if ((G.scene === 'play' || G.scene === 'intro' || G.scene === 'end') && mm.screen !== 'done') {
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

	/** экран до паузы (игра или окно наград финала) — после паузы вернуться туда же */
	let before: Screen = 'play';
	function pause() {
		if (G.paused) return;
		G.paused = true;
		before = mm.screen === 'pause' ? 'play' : mm.screen;
		mm.screen = 'pause';
		// музыка в меню паузы продолжает играть (просьба автора): останавливается только игра
	}
	function resume() {
		if (!G.paused) return;
		G.paused = false;
		mm.screen = before;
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
			MAZE,
			CHASE,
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
