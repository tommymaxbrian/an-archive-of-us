/**
 * ROOM KOMBAT — пиксельный файтинг один на один против компьютера, до двух побед в раундах.
 * Управление: ← → (A D) — ходить, ↑ (W, пробел) — прыжок, ↓ (S) — блок, клик — удар
 * (серия: удар, удар, пинок; правая кнопка — пинок), зажать E + клик — ульта (когда шкала полная).
 * Бойцы свои, не из чужих игр:
 *  ANCHOR — якорь на цепи: ульта цепляет противника, притягивает к себе и добивает апперкотом;
 *  METEOR — ульта: прыжок за край неба, тень наводится на противника, удар сверху с ударной волной.
 * Имена и подписи — content/archive/room.json (ps.fighters). На телефоне — экранные кнопки.
 */
import room from '#content/archive/room.json';
import { coarse, keys, loop, pixels, ptext, spr, type EngineHandle } from './helpers.ts';

type Id = 'anchor' | 'meteor';
type Act = 'idle' | 'walk' | 'jump' | 'punch' | 'kick' | 'upper' | 'block' | 'hit' | 'fall' | 'ko' | 'win' | 'ult' | 'pulled';

const H = 180;
const G = 150; // уровень пола
const GRAV = 760;
const FIGHTERS = room.ps.fighters as { id: Id; name: string; ult: string; about: string }[];

const LOOK: Record<Id, Record<string, string>> = {
	anchor: { skin: '#e0a77a', top: '#f2f2f2', stripe: '#1e2a5a', pants: '#2b2b38', hair: '#d62828', beard: '#5a3a1e', boot: '#111', glove: '#e0a77a', meter: '#3ef0ff' },
	meteor: { skin: '#c98a64', top: '#7b5cff', stripe: '#5a3ed6', pants: '#ff8a1e', hair: '#2a1a12', beard: '', boot: '#2a1a12', glove: '#ffd84a', meter: '#ff3ea5' }
};
const HOOK = ['..k..', '.kkk.', '..k..', 'k.k.k', 'kkkkk', '.kkk.'];

interface F {
	id: Id;
	ai: boolean;
	x: number;
	y: number;
	vx: number;
	vy: number;
	face: 1 | -1;
	hp: number;
	meter: number;
	act: Act;
	t: number; // время в текущем действии
	hitDone: boolean;
	combo: number;
	comboT: number;
	wins: number;
	// ульта
	phase: number;
	hook: { x: number; dir: number; back: boolean } | null;
	shadow: number;
	// ИИ
	think: number;
	blockT: number;
	moveDir: number;
}

const DUR: Partial<Record<Act, number>> = { punch: 0.26, kick: 0.38, upper: 0.4, hit: 0.3, fall: 0.8 };

export function run(el: HTMLCanvasElement, h: EngineHandle) {
	const { ctx, v, at } = pixels(el, h, H);
	const k = keys(el, h);
	const touch = coarse();
	const tk = { L: false, R: false, D: false };

	let state: 'select' | 'intro' | 'fight' | 'ko' | 'match' = 'select';
	let pick = 0;
	let round = 1;
	let clock = 60;
	let stT = 0;
	let banner = '';
	let bannerT = 0;
	let shake = 0;
	let p!: F;
	let e!: F;
	const parts: { x: number; y: number; vx: number; vy: number; t: number; c: string }[] = [];
	const waves: { x: number; r: number }[] = [];

	const mk = (id: Id, ai: boolean, x: number): F => ({ id, ai, x, y: G, vx: 0, vy: 0, face: ai ? -1 : 1, hp: 100, meter: 0, act: 'idle', t: 0, hitDone: false, combo: 0, comboT: 0, wins: 0, phase: 0, hook: null, shadow: 0, think: 0.5, blockT: 0, moveDir: 0 });
	const nameOf = (f: F) => FIGHTERS.find((x) => x.id === f.id)!;

	function startMatch() {
		const me = FIGHTERS[pick].id;
		p = mk(me, false, v.w * 0.3);
		e = mk(me === 'anchor' ? 'meteor' : 'anchor', true, v.w * 0.7);
		round = 1;
		startRound();
	}
	function startRound() {
		for (const f of [p, e]) Object.assign(f, { y: G, vx: 0, vy: 0, hp: 100, act: 'idle', t: 0, hook: null, phase: 0, combo: 0 });
		p.x = v.w * 0.3;
		e.x = v.w * 0.7;
		clock = 60;
		state = 'intro';
		stT = 0;
	}
	const say = (t: string, d = 1.1) => {
		banner = t;
		bannerT = d;
	};
	const spark = (x: number, y: number, c: string, n = 7) => {
		for (let i = 0; i < n; i++) parts.push({ x, y, vx: (Math.random() - 0.5) * 140, vy: -Math.random() * 120, t: 0.4, c });
	};
	const free = (f: F) => f.act === 'idle' || f.act === 'walk' || f.act === 'block' || (f.act === 'jump' && f.y < G);
	const set = (f: F, a: Act) => {
		f.act = a;
		f.t = 0;
		f.hitDone = false;
	};

	/** удар по противнику; ulta — пробивает блок частично */
	function hurt(v: F, a: F, dmg: number, knock: number, ult = false) {
		// METEOR в небе и в пике неуязвима — иначе ульту сбивает случайный удар
		if (v.act === 'ult' && v.id === 'meteor' && v.phase >= 1) return;
		const blocking = v.act === 'block' && v.face === -a.face;
		if (blocking && !ult) {
			v.hp -= dmg * 0.15;
			v.vx = a.face * 60;
			spark(v.x - v.face * 12, v.y - 60, '#9fb4ff', 4);
			return;
		}
		const d = blocking ? dmg * 0.35 : dmg;
		v.hp = Math.max(0, v.hp - d);
		a.meter = Math.min(100, a.meter + d * 2.2);
		v.meter = Math.min(100, v.meter + d * 1.1);
		v.vx = a.face * knock;
		v.hook = null;
		set(v, knock > 120 || v.hp <= 0 ? 'fall' : 'hit');
		if (knock > 120) v.vy = -160;
		spark(v.x, v.y - 60, '#fff3a0', 9);
		shake = Math.max(shake, ult ? 0.35 : 0.1);
	}
	const inReach = (a: F, b: F, reach: number, hi = 70) => {
		const dx = (b.x - a.x) * a.face;
		return dx > -4 && dx < reach && Math.abs(b.y - a.y) < hi;
	};

	function attack(f: F, kick = false) {
		if (!free(f) || f.act === 'block') return;
		if (f.comboT <= 0) f.combo = 0;
		const a: Act = kick || f.combo >= 2 ? 'kick' : 'punch';
		f.combo = a === 'kick' ? 0 : f.combo + 1;
		f.comboT = 0.6;
		set(f, a);
	}
	function ult(f: F) {
		if (!free(f) && f.act !== 'punch' && f.act !== 'kick') return;
		if (f.meter < 100) {
			if (!f.ai) say(`ULT ${Math.floor(f.meter)}%`, 0.6);
			return;
		}
		f.meter = 0;
		set(f, 'ult');
		f.phase = 0;
		say(nameOf(f).ult, 1);
		if (f.id === 'anchor') f.hook = { x: f.x + f.face * 20, dir: f.face, back: false };
		else {
			f.vy = -660;
			f.shadow = f.x;
		}
	}
	function jump(f: F) {
		if (f.y >= G && free(f) && f.act !== 'jump') {
			set(f, 'jump');
			f.vy = -390;
		}
	}

	// ---- ввод ----
	const BTN = () => {
		const s = 22;
		const y = H - s - 4;
		return {
			L: { x: 4, y, w: s, h: s, t: '◀' },
			R: { x: 4 + s + 4, y, w: s, h: s, t: '▶' },
			U: { x: 4 + (s + 4) * 2, y, w: s, h: s, t: '▲' },
			D: { x: 4 + (s + 4) * 3, y, w: s, h: s, t: '▼' },
			HIT: { x: v.w - 4 - s * 2 - 4, y, w: s + 4, h: s, t: 'HIT' },
			ULT: { x: v.w - 4 - s + 4, y: y - s - 4, w: s - 4, h: s, t: 'E' }
		};
	};
	const held = new Map<number, string>();
	const pd = (ev: PointerEvent) => {
		const q = at(ev);
		if (state === 'select') {
			pick = q.x < v.w / 2 ? 0 : 1;
			return startMatch();
		}
		if (state === 'match') {
			state = 'select';
			return;
		}
		if (state !== 'fight') return;
		if (touch) {
			for (const [id, b] of Object.entries(BTN()))
				if (q.x >= b.x && q.x <= b.x + b.w && q.y >= b.y && q.y <= b.y + b.h) {
					held.set(ev.pointerId, id);
					if (id === 'L' || id === 'R' || id === 'D') tk[id] = true;
					if (id === 'U') jump(p);
					if (id === 'HIT') attack(p);
					if (id === 'ULT') ult(p);
					return;
				}
		}
		if (ev.button === 2) return attack(p, true);
		if (k.KeyE) ult(p);
		else attack(p);
	};
	const pu = (ev: PointerEvent) => {
		const id = held.get(ev.pointerId);
		if (id === 'L' || id === 'R' || id === 'D') tk[id] = false;
		held.delete(ev.pointerId);
	};
	const cm = (ev: Event) => ev.preventDefault();
	el.addEventListener('pointerdown', pd);
	el.addEventListener('pointerup', pu);
	el.addEventListener('pointercancel', pu);
	el.addEventListener('contextmenu', cm);
	h.cl.push(() => {
		el.removeEventListener('pointerdown', pd);
		el.removeEventListener('pointerup', pu);
		el.removeEventListener('pointercancel', pu);
		el.removeEventListener('contextmenu', cm);
	});
	h.onKey = (code) => {
		if (state === 'select') {
			if (code === 'ArrowLeft' || code === 'KeyA') pick = 0;
			if (code === 'ArrowRight' || code === 'KeyD') pick = 1;
			if (code === 'Enter' || code === 'Space') startMatch();
			return;
		}
		if (state === 'match' && (code === 'Enter' || code === 'Space')) state = 'select';
		if (state === 'fight' && (code === 'ArrowUp' || code === 'KeyW' || code === 'Space')) jump(p);
		// только при разработке: U — полная шкала ульты (проверять ульты, не набивая)
		if (import.meta.env.DEV && state === 'fight' && code === 'KeyU') p.meter = 100;
	};

	// ---- ИИ: простая «реакция» раз в 0.1–0.28 с ----
	function brain(f: F, o: F, dt: number) {
		f.think -= dt;
		f.blockT -= dt;
		if (f.act === 'block' && f.blockT <= 0) set(f, 'idle');
		if (f.think > 0 || !free(f)) return;
		f.think = 0.1 + Math.random() * 0.18;
		const dist = Math.abs(o.x - f.x);
		const oAtk = o.act === 'punch' || o.act === 'kick' || o.act === 'upper';
		if (f.meter >= 100 && (f.id === 'meteor' || dist > 90) && Math.random() < 0.6) return ult(f);
		if (oAtk && dist < 64 && Math.random() < 0.6) {
			set(f, 'block');
			f.blockT = 0.45;
			f.moveDir = 0;
			return;
		}
		if (dist > 46) {
			f.moveDir = Math.sign(o.x - f.x);
			if (Math.random() < 0.06) jump(f);
		} else {
			f.moveDir = Math.random() < 0.15 ? -Math.sign(o.x - f.x) : 0;
			if (Math.random() < 0.85) attack(f, Math.random() < 0.3);
		}
	}

	function step(f: F, o: F, dt: number) {
		f.t += dt;
		// цепь оборвалась (того, кто тянул, ударили) — отпускает
		if (f.act === 'pulled' && !o.hook) set(f, 'idle');
		f.comboT -= dt;
		// управление
		let dir = 0;
		if (!f.ai) {
			dir = (k.ArrowRight || k.KeyD || tk.R ? 1 : 0) - (k.ArrowLeft || k.KeyA || tk.L ? 1 : 0);
			const blk = k.ArrowDown || k.KeyS || tk.D;
			if (blk && f.y >= G && (f.act === 'idle' || f.act === 'walk')) set(f, 'block');
			if (!blk && f.act === 'block') set(f, 'idle');
		} else {
			brain(f, o, dt);
			dir = f.moveDir;
		}
		if (f.act === 'idle' || f.act === 'walk') {
			f.vx = dir * 100;
			if (f.act !== (dir ? 'walk' : 'idle')) f.act = dir ? 'walk' : 'idle';
		} else if (f.act === 'jump') f.vx = dir * 100 || f.vx;
		else if (f.act === 'block') f.vx *= 0.8;
		// лицом к противнику
		if (f.act === 'idle' || f.act === 'walk' || f.act === 'block' || (f.act === 'jump' && f.t < 0.05)) f.face = o.x >= f.x ? 1 : -1;

		// атаки: окно попадания
		const act = (a: number, b: number) => f.t >= a && f.t <= b && !f.hitDone;
		if (f.act === 'punch' && act(0.08, 0.15) && inReach(f, o, 48)) {
			f.hitDone = true;
			hurt(o, f, 5, 40);
		}
		if (f.act === 'kick' && act(0.12, 0.22) && inReach(f, o, 56)) {
			f.hitDone = true;
			hurt(o, f, 8, 110);
		}
		if (f.act === 'upper' && act(0.1, 0.22) && inReach(f, o, 48, 100)) {
			f.hitDone = true;
			hurt(o, f, 16, 160, true);
		}
		if (DUR[f.act] && f.t >= DUR[f.act]!) set(f, f.hp <= 0 ? 'ko' : 'idle');

		// ульты
		if (f.act === 'ult' && f.id === 'anchor' && f.hook) {
			const hk = f.hook;
			if (!hk.back) {
				hk.x += hk.dir * 300 * dt;
				if (Math.abs(o.x - hk.x) < 16 && Math.abs(o.y - G) < 60 && o.act !== 'ko') {
					// зацепил — тянем к себе
					hk.back = true;
					set(o, 'pulled');
					o.hook = null;
					spark(o.x, o.y - 56, '#c8c8d0', 8);
					shake = 0.2;
				} else if (Math.abs(hk.x - f.x) > 200 || hk.x < 0 || hk.x > v.w) hk.back = true;
			} else {
				hk.x += (f.x - hk.x) * Math.min(1, dt * 10);
				if (o.act === 'pulled') {
					o.x = hk.x;
					o.vx = 0;
				}
				if (Math.abs(hk.x - f.x) < 30) {
					f.hook = null;
					if (o.act === 'pulled') {
						o.x = f.x + f.face * 32;
						set(o, 'idle');
						set(f, 'upper');
					} else set(f, 'idle');
				}
			}
			f.vx = 0;
		}
		if (f.act === 'ult' && f.id === 'meteor') {
			// 0 — взлёт за край, 1 — тень наводится, 2 — падение
			f.vx = 0;
			if (f.phase === 0 && (f.y < -70 || f.vy >= 0)) {
				f.phase = 1;
				f.t = 0;
				f.vy = 0;
			}
			if (f.phase === 1) {
				f.y = -80;
				f.shadow += (o.x - f.shadow) * Math.min(1, dt * 5);
				if (f.t > 0.55) {
					f.phase = 2;
					f.x = f.shadow;
					f.vy = 640;
				}
			}
		}
		// физика
		if (!(f.act === 'ult' && f.id === 'meteor' && f.phase === 1) && f.act !== 'pulled') {
			f.vy += GRAV * dt;
			f.y += f.vy * dt;
		}
		f.x += f.vx * dt;
		if (f.act === 'hit' || f.act === 'fall' || f.act === 'ko') f.vx *= 1 - Math.min(1, dt * 6);
		if (f.y >= G) {
			const landing = f.vy > 300;
			f.y = G;
			f.vy = 0;
			if (f.act === 'jump') set(f, 'idle');
			if (f.act === 'ult' && f.id === 'meteor' && f.phase === 2 && landing) {
				waves.push({ x: f.x, r: 2 });
				shake = 0.45;
				spark(f.x, G, '#ffd84a', 16);
				if (Math.abs(o.x - f.x) < 60 && o.y >= G - 4) hurt(o, f, 22, 170, true);
				set(f, 'hit'); // короткое восстановление после приземления
				f.t = 0.12;
			}
		}
		f.x = Math.max(16, Math.min(v.w - 16, f.x));
	}

	// ---- фон: ночные крыши, рисуется один раз на ширину ----
	let bg: HTMLCanvasElement | null = null;
	function backdrop() {
		if (bg && bg.width === v.w) return bg;
		bg = document.createElement('canvas');
		bg.width = v.w;
		bg.height = H;
		const b = bg.getContext('2d')!;
		const gr = b.createLinearGradient(0, 0, 0, G);
		gr.addColorStop(0, '#120a2a');
		gr.addColorStop(1, '#3b1a4a');
		b.fillStyle = gr;
		b.fillRect(0, 0, v.w, H);
		b.fillStyle = '#ffe9b0';
		b.fillRect(v.w * 0.86, 40, 14, 14);
		b.fillStyle = '#2e1540';
		b.fillRect(v.w * 0.86 + 4, 38, 12, 12);
		let seed = 7;
		const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
		for (let x = 0; x < v.w; ) {
			const w = 14 + Math.floor(rnd() * 26);
			const hh = 30 + Math.floor(rnd() * 60);
			b.fillStyle = '#1a0f2e';
			b.fillRect(x, G - hh, w, hh);
			b.fillStyle = '#ffcf5a';
			for (let wy = G - hh + 4; wy < G - 6; wy += 6) for (let wx = x + 3; wx < x + w - 3; wx += 5) if (rnd() < 0.25) b.fillRect(wx, wy, 2, 3);
			x += w + 2;
		}
		for (let x = 0; x < v.w; x += 10) {
			b.fillStyle = (x / 10) % 2 ? '#2b1a1e' : '#24161a';
			b.fillRect(x, G, 10, H - G);
		}
		b.fillStyle = '#5a3a30';
		b.fillRect(0, G, v.w, 1);
		return bg;
	}

	// ---- боец из прямоугольников ----
	function drawF(f: F, x0: number, y0: number, t: number) {
		const L = LOOK[f.id];
		const fc = f.face;
		const R = (dx: number, dy: number, w: number, hh: number, c: string) => {
			if (!c) return;
			ctx.fillStyle = c;
			ctx.fillRect(Math.round(fc === 1 ? x0 + dx : x0 - dx - w), Math.round(y0 + dy), w, hh);
		};
		const a = f.act;
		if (a === 'fall' || a === 'ko') {
			// лежит
			const lie = a === 'ko' || f.t > 0.25;
			if (lie) {
				R(-22, -6, 8, 7, L.skin);
				R(-22, -7, 8, 2, L.hair);
				R(-14, -7, 15, 7, L.top);
				R(1, -6, 15, 5, L.pants);
				R(16, -6, 4, 5, L.boot);
				return;
			}
		}
		const b = a === 'idle' ? (Math.sin(t * 4) > 0 ? 1 : 0) : 0;
		const air = f.y < G - 2 && a !== 'pulled';
		const back = a === 'hit' || a === 'pulled' ? -2 : 0;
		// ноги
		if (a === 'kick' && f.t > 0.08 && f.t < 0.28) {
			R(-5, -16, 4, 16, L.pants);
			R(-6, -3, 5, 3, L.boot);
			R(2, -21, 18, 5, L.pants);
			R(20, -22, 4, 6, L.boot);
		} else if (air) {
			R(-5, -14, 4, 8, L.pants);
			R(1, -15, 4, 8, L.pants);
			R(-6, -7, 5, 3, L.boot);
			R(1, -8, 5, 3, L.boot);
		} else {
			const s = a === 'walk' ? (Math.sin(t * 12) > 0 ? 2 : -2) : 0;
			R(-5 - s + back, -16, 4, 16, L.pants);
			R(1 + s, -16, 4, 16, L.pants);
			R(-6 - s + back, -3, 5, 3, L.boot);
			R(1 + s, -3, 5, 3, L.boot);
		}
		const y = air ? -2 : 0;
		// корпус (у ANCHOR — тельняшка)
		R(-5 + back, -32 + b + y, 10, 16, L.top);
		for (let i = 0; i < 5; i++) R(-5 + back, -30 + b + y + i * 3, 10, 1, L.stripe);
		// голова
		R(-4 + back * 2, -41 + b + y, 8, 9, L.skin);
		R(-4 + back * 2, -42 + b + y, 8, 3, L.hair);
		if (f.id === 'meteor') {
			R(-6 + back * 2, -44 + b + y, 3, 3, L.hair); // пучки
			R(3 + back * 2, -44 + b + y, 3, 3, L.hair);
		} else R(-6 + back * 2, -40 + b + y, 2, 4, L.hair); // концы банданы
		R(2 + back * 2, -38 + b + y, 1, 2, '#111');
		if (L.beard) R(-1 + back * 2, -35 + b + y, 5, 3, L.beard);
		// руки
		const arm = (dx: number, dy: number, w: number, hh: number) => R(dx + back, dy + b + y, w, hh, L.skin);
		const fist = (dx: number, dy: number) => R(dx + back, dy + b + y, 4, 4, L.glove);
		if (a === 'punch' && f.t > 0.06 && f.t < 0.2) {
			arm(-6, -30, 3, 9);
			arm(4, -29, 14, 3);
			fist(18, -30);
		} else if (a === 'upper' && f.t > 0.08) {
			arm(-6, -30, 3, 9);
			arm(5, -46, 3, 16);
			fist(4, -50);
		} else if (a === 'block') {
			arm(5, -40, 3, 12);
			arm(8, -38, 3, 12);
			fist(6, -42);
		} else if (a === 'ult' && f.id === 'anchor') {
			arm(-6, -30, 3, 9);
			arm(4, -30, 12, 3);
			fist(15, -31);
		} else if (a === 'ult' && f.id === 'meteor') {
			// кулаки вверх при взлёте, вниз при падении
			if (f.phase === 2) {
				arm(-4, -20, 3, 12);
				arm(2, -20, 3, 12);
				fist(-5, -9);
				fist(1, -9);
			} else {
				arm(-4, -50, 3, 14);
				arm(2, -50, 3, 14);
				fist(-5, -53);
				fist(1, -53);
			}
		} else if (a === 'hit' || a === 'pulled') {
			arm(-8, -30, 3, 9);
			arm(5, -31, 3, 9);
		} else {
			arm(-6, -30, 3, 9);
			arm(4, -30, 3, 6);
			arm(6, -35, 3, 6);
			fist(6, -38);
		}
	}

	function hud() {
		const bw = Math.min(110, v.w / 2 - 30);
		const bar = (x: number, f: F, right: boolean) => {
			ctx.fillStyle = '#000';
			ctx.fillRect(x - 1, 5, bw + 2, 8);
			ctx.fillStyle = '#5a1020';
			ctx.fillRect(x, 6, bw, 6);
			const w = Math.round((bw * f.hp) / 100);
			ctx.fillStyle = f.hp > 30 ? '#e4ff3a' : '#ff3b30';
			ctx.fillRect(right ? x + bw - w : x, 6, w, 6);
			const m = Math.round((bw * f.meter) / 100);
			ctx.fillStyle = '#1a1a2a';
			ctx.fillRect(x, 15, bw, 3);
			ctx.fillStyle = f.meter >= 100 ? (Math.floor(performance.now() / 120) % 2 ? '#fff' : LOOK[f.id].meter) : LOOK[f.id].meter;
			ctx.fillRect(right ? x + bw - m : x, 15, m, 3);
			const nm = nameOf(f).name + (f.ai ? '' : ' · YOU');
			ptext(ctx, nm, right ? x + bw : x, 19, 13, '#d8dcff', right ? 'right' : 'left');
			for (let i = 0; i < f.wins; i++) {
				ctx.fillStyle = '#ffd84a';
				ctx.fillRect(right ? x + bw - 4 - i * 6 : x + i * 6, 32, 4, 4);
			}
		};
		bar(6, p, false);
		bar(v.w - 6 - bw, e, true);
		ptext(ctx, String(Math.ceil(clock)).padStart(2, '0'), v.w / 2, 3, 20, '#fff', 'center');
	}

	function endRound(winner: F | null) {
		state = 'ko';
		stT = 0;
		if (winner) {
			winner.wins++;
			set(winner, 'win');
		}
		say(winner ? (p.hp <= 0 || e.hp <= 0 ? 'K.O.' : 'TIME') : 'DRAW', 1.6);
	}

	loop(h, (dt, t) => {
		stT += dt;
		bannerT -= dt;
		// для автотестов: состояние матча на холсте
		el.dataset.state = state;
		if (p) el.dataset.hp = `${Math.round(p.hp)}/${Math.round(e.hp)}`;
		shake = Math.max(0, shake - dt);
		if (state === 'intro') {
			if (stT < 0.05) say(`ROUND ${round}`, 1.1);
			if (stT > 1.1 && stT - dt <= 1.1) say('FIGHT!', 0.7);
			if (stT > 1.5) state = 'fight';
		}
		if (state === 'fight') {
			clock -= dt;
			step(p, e, dt);
			step(e, p, dt);
			// не проходить друг сквозь друга
			const dx = e.x - p.x;
			if (Math.abs(dx) < 28 && Math.abs(e.y - p.y) < 60 && p.act !== 'pulled' && e.act !== 'pulled') {
				const push = (28 - Math.abs(dx)) / 2;
				const s = Math.sign(dx) || 1;
				p.x -= s * push;
				e.x += s * push;
			}
			if (p.hp <= 0 || e.hp <= 0) endRound(p.hp > e.hp ? p : e.hp > p.hp ? e : null);
			else if (clock <= 0) endRound(p.hp > e.hp ? p : e.hp > p.hp ? e : null);
		} else if (state === 'ko') {
			for (const f of [p, e]) {
				f.t += dt;
				f.vy += GRAV * dt;
				f.y = Math.min(G, f.y + f.vy * dt);
				f.x = Math.max(10, Math.min(v.w - 10, f.x + f.vx * dt));
				f.vx *= 0.9;
				if (f.hp <= 0 && f.act !== 'ko' && f.t > 0.3) set(f, 'ko');
			}
			if (stT > 2.4) {
				if (p.wins >= 2 || e.wins >= 2) {
					state = 'match';
					say(p.wins >= 2 ? 'YOU WIN' : 'YOU LOSE', 999);
				} else {
					round++;
					startRound();
				}
			}
		}

		// ---- рисуем ----
		ctx.save();
		if (shake > 0) ctx.translate(Math.round((Math.random() - 0.5) * 5), Math.round((Math.random() - 0.5) * 4));
		ctx.drawImage(backdrop(), 0, 0);
		if (state === 'select') {
			ctx.restore();
			ptext(ctx, 'CHOOSE YOUR FIGHTER', v.w / 2, 8, 22, '#e4ff3a', 'center');
			FIGHTERS.forEach((fd, i) => {
				const cx = v.w * (i ? 0.72 : 0.28);
				const dummy = mk(fd.id, false, cx);
				dummy.face = i ? -1 : 1;
				dummy.act = 'idle';
				ctx.save();
				ctx.translate(Math.round(cx), 124);
				ctx.scale(2, 2);
				drawF(dummy, 0, 0, t);
				ctx.restore();
				if (pick === i) {
					ctx.strokeStyle = '#e4ff3a';
					ctx.strokeRect(Math.round(cx - 34) + 0.5, 30.5, 68, 100);
				}
				ptext(ctx, fd.name, cx, 134, 20, pick === i ? '#e4ff3a' : '#d8dcff', 'center');
				const words = fd.about.split(' ');
				const half = Math.ceil(words.length / 2);
				ptext(ctx, words.slice(0, half).join(' '), cx, 152, 11, '#7d84b8', 'center');
				ptext(ctx, words.slice(half).join(' '), cx, 162, 11, '#7d84b8', 'center');
			});
			return;
		}
		// тень METEOR, наводящаяся сверху
		for (const f of [p, e])
			if (f.act === 'ult' && f.id === 'meteor' && f.phase >= 1) {
				ctx.fillStyle = 'rgba(0,0,0,.5)';
				const sx = f.phase === 1 ? f.shadow : f.x;
				ctx.fillRect(Math.round(sx - 16), G - 1, 32, 3);
				if (f.phase === 1 && Math.floor(t * 10) % 2) {
					ctx.fillStyle = '#ff3b30';
					ctx.fillRect(Math.round(sx - 1), G - 12, 2, 6);
				}
			}
		for (const w of waves) {
			w.r += dt * 120;
			ctx.fillStyle = `rgba(255,216,74,${Math.max(0, 1 - w.r / 60)})`;
			ctx.fillRect(Math.round(w.x - w.r), G - 2, 3, 3);
			ctx.fillRect(Math.round(w.x + w.r - 3), G - 2, 3, 3);
		}
		for (let i = waves.length - 1; i >= 0; i--) if (waves[i].r > 60) waves.splice(i, 1);
		for (const f of [p, e]) {
			// цепь и якорь
			if (f.hook) {
				ctx.fillStyle = '#9a9aa8';
				const hx = f.x + f.face * 30;
				const y = f.y - 58;
				for (let x = Math.min(hx, f.hook.x); x < Math.max(hx, f.hook.x); x += 3) ctx.fillRect(Math.round(x), Math.round(y), 2, 2);
				spr(ctx, HOOK, { k: '#c8c8d0' }, f.hook.x - 5, y - 5, 2, f.face === -1);
			}
			if (f.act === 'ult' && f.id === 'meteor' && f.phase === 2) {
				ctx.fillStyle = 'rgba(255,138,30,.6)';
				ctx.fillRect(Math.round(f.x - 8), Math.round(f.y - 150), 16, 60);
			}
			if (f.y > -60) {
				// бойцы рисуются вдвое крупнее (вся механика уже в этих размерах)
				ctx.save();
				ctx.translate(Math.round(f.x), Math.round(f.y));
				ctx.scale(2, 2);
				drawF(f, 0, 0, t);
				ctx.restore();
			}
		}
		for (let i = parts.length - 1; i >= 0; i--) {
			const q = parts[i];
			q.t -= dt;
			q.vy += 300 * dt;
			q.x += q.vx * dt;
			q.y += q.vy * dt;
			if (q.t <= 0) parts.splice(i, 1);
			else {
				ctx.fillStyle = q.c;
				ctx.fillRect(Math.round(q.x), Math.round(q.y), 2, 2);
			}
		}
		ctx.restore();
		hud();
		if (bannerT > 0) ptext(ctx, banner, v.w / 2, 62, 34, banner === 'YOU LOSE' ? '#ff3b30' : '#ffd84a', 'center');
		if (state === 'match') ptext(ctx, touch ? 'TAP — NEW MATCH' : 'CLICK — NEW MATCH', v.w / 2, 100, 16, '#d8dcff', 'center');
		if (touch && state === 'fight')
			for (const [id, b] of Object.entries(BTN())) {
				ctx.fillStyle = id === 'ULT' && p.meter >= 100 ? 'rgba(228,255,58,.45)' : 'rgba(255,255,255,.14)';
				ctx.fillRect(b.x, b.y, b.w, b.h);
				ptext(ctx, b.t, b.x + b.w / 2, b.y + 4, 13, '#fff', 'center');
			}
	});
	h.reset = () => (state = 'select');
}
