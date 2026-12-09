/**
 * BED BUG ATTACK — стрелялка снизу вверх. Вместо самолётика — пиксельная голова блондинки в очках
 * (схематично, в духе мультсцен архива), она стреляет сама; сверху волнами нападают постельные клопы,
 * раскачиваются строем, пикируют и плюются. Мышь/палец или ← → (A D) — двигаться. 3 жизни.
 * Каждое попадание — красный укус на лице; проигрыш — GAME OVER и героиня вся в укусах.
 */
import { coarse, keys, loop, pixels, ptext, spr, type EngineHandle } from './helpers.ts';

const BEST = 'aaou:room:bugs';

// голова 16×16: светлые волосы с чёлкой, круглые очки, большие глаза
const HEAD = [
	'....yYYYYYYy....',
	'..yYYYYYYYYYYy..',
	'.yYYYYYYYYYYYYy.',
	'.YYYYYYYYYYYYYY.',
	'yYYSSSSSSSSSSYYy',
	'YYSSSSSSSSSSSSYY',
	'YYKKKKSSSSKKKKYY',
	'YKWWWWKKKKWWWWKY',
	'YKWWKWKSSKWKWWKY',
	'YYKKKKSSSSKKKKYY',
	'YYSSSSSSSSSSSSYY',
	'YYSSSSSRRSSSSSYY',
	'YYYSSSRRRRSSSYYY',
	'YYYYSSSSSSSSYYYY',
	'YYY..SSSSSS..YYY',
	'YY............YY'
];
const HEAD_PAL = { Y: '#ffd84a', y: '#d9a92a', S: '#ffd2a8', K: '#1a1a1a', W: '#ffffff', R: '#b8323c' };
// постельный клоп сверху 15×14: усики, головка с глазками, широкая грудь, плоское овальное брюшко
// с поперечными полосками-сегментами, шесть лапок; два кадра — лапки перебирают
const BUG = [
	['...A.......A...', '....A.....A....', '.....HHHHH.....', '....HeHHHeH....', 'L..PPPPPPPPP..L', '.LPPPPPPPPPPPL.', '..BBBBBBBBBBB..', 'LBbhbbbbbbbbbBL', '.BsssssssssssB.', 'LBbbbbbbbbbbbBL', '.BsssssssssssB.', '..BbbbbbbbbbB..', '...BsssssssB...', '....BBBBBBB....'],
	['..A.........A..', '...A.......A...', '.....HHHHH.....', '....HeHHHeH....', '.L.PPPPPPPPP.L.', 'L.PPPPPPPPPPP.L', '..BBBBBBBBBBB..', '.BbhbbbbbbbbbB.', 'LBsssssssssssBL', '.BbbbbbbbbbbbB.', 'LBsssssssssssBL', '..BbbbbbbbbbB..', '...BsssssssB...', '....BBBBBBB....']
];
const BUG_PAL = { A: '#e8a27a', H: '#6e2614', e: '#000', P: '#7d2c17', B: '#9b3a1e', b: '#c4562e', h: '#f0a070', s: '#5e1f10', L: '#e8a27a' };
// напившийся крови — тёмно-бордовый и толще (3 попадания)
const BIG_PAL = { A: '#ff9cb0', H: '#4a0f1e', e: '#000', P: '#5a1228', B: '#7a1530', b: '#b3203f', h: '#ff8aa0', s: '#3e0a18', L: '#ff9cb0' };
// тело под головой (для экрана GAME OVER): шея, плечи, чёрный топ на бретельках
const BODY = ['.......SSSSSS.......', '.......SSSSSS.......', '...SSSSSKSSKSSSSS...', '..SSSSSSKKKKSSSSSS..', '.SSSSSKKKKKKKKSSSSS.', '.SSSSKKKKKKKKKKSSSS.', 'SSSS.KKKKKKKKKK.SSSS', 'SSS..KKKKKKKKKK..SSS', 'SSS..KKKKKKKKKK..SSS', 'SS...KKKKKKKKKK...SS', 'SS...KKKKKKKKKK...SS', 'SS...KKKKKKKKKK...SS'];
/** все клетки кожи спрайта — сюда садятся укусы */
const skin = (rows: string[], ox = 0, oy = 0) => rows.flatMap((r, y) => [...r].flatMap((c, x) => (c === 'S' ? [[x + ox, y + oy] as [number, number]] : [])));
const HEAD_SKIN = skin(HEAD);
// портрет: тело на 2 клетки левее головы и на 14 ниже
const BODY_SKIN = skin(BODY, -2, 14);

interface Bug {
	x: number;
	y: number;
	hx: number; // место в строю
	hy: number;
	hp: number;
	big: boolean;
	dive: number; // >0 — пикирует (время)
	vx: number;
	vy: number;
	enter: number; // 0..1 — влетает в строй
}

export function run(el: HTMLCanvasElement, h: EngineHandle) {
	const { ctx, v, at } = pixels(el, h, 150);
	const k = keys(el, h);
	const touch = coarse();
	let px = v.w / 2;
	let target: number | null = null;
	let lives = 3;
	let score = 0;
	let best = Number(localStorage.getItem(BEST) ?? 0) || 0;
	let wave = 0;
	let inv = 0;
	let fireT = 0;
	let over = false;
	let banner = '';
	let bannerT = 0;
	let shake = 0;
	let bugs: Bug[] = [];
	// укусы на героине: клетки кожи головы (во время игры), на экране проигрыша — ещё и по телу
	let bites: [number, number][] = [];
	const bite = (from: [number, number][]) => bites.push(from[Math.floor(Math.random() * from.length)]);
	const shots: { x: number; y: number }[] = [];
	const spit: { x: number; y: number; vx: number; vy: number }[] = [];
	const parts: { x: number; y: number; vx: number; vy: number; t: number; c: string }[] = [];
	// фон-кровать рисуется один раз на ширину поля
	let bedC: HTMLCanvasElement | null = null;
	function bed() {
		if (bedC && bedC.width === v.w) return bedC;
		bedC = document.createElement('canvas');
		bedC.width = v.w;
		bedC.height = v.h;
		const b = bedC.getContext('2d')!;
		const W = v.w;
		const fr = Math.max(6, Math.round(W * 0.06)); // деревянная рама по бокам
		b.fillStyle = '#3a2416';
		b.fillRect(0, 0, W, v.h);
		b.fillStyle = '#5a3a24';
		b.fillRect(2, 0, fr - 4, v.h);
		b.fillRect(W - fr + 2, 0, fr - 4, v.h);
		// простыня в мелкую клетку
		b.fillStyle = '#b9b4d6';
		b.fillRect(fr, 0, W - fr * 2, v.h);
		b.fillStyle = '#aaa4cc';
		for (let y = 0; y < v.h; y += 8) b.fillRect(fr, y, W - fr * 2, 1);
		for (let x = fr; x < W - fr; x += 8) b.fillRect(x, 0, 1, v.h);
		// две подушки сверху
		const pw = Math.round((W - fr * 2) / 2) - 8;
		for (const x of [fr + 4, fr + 4 + pw + 8]) {
			b.fillStyle = '#efeadf';
			b.fillRect(x, 4, pw, 22);
			b.fillStyle = '#d8d1c2';
			b.fillRect(x, 22, pw, 4);
			b.fillRect(x + 4, 12, pw - 8, 1);
		}
		// одеяло снизу со складками
		const by = Math.round(v.h * 0.62);
		b.fillStyle = '#5d4f86';
		b.fillRect(fr, by, W - fr * 2, v.h - by);
		b.fillStyle = '#6e5f9a';
		b.fillRect(fr, by, W - fr * 2, 3);
		b.fillStyle = '#4c4072';
		for (let i = 0; i < 6; i++) {
			const x = fr + 10 + ((i * 53) % Math.max(20, W - fr * 2 - 30));
			b.fillRect(x, by + 8 + ((i * 13) % 30), 18, 1);
		}
		return bedC;
	}

	function nextWave() {
		wave++;
		// пережила 3 волны — победа: событие для архива (RoomPS → grant('game:bugs') → «гроза клопов»). Движок state не знает
		if (wave === 4) el.dispatchEvent(new CustomEvent('archive:game', { bubbles: true, detail: 'game:bugs' }));
		const cols = Math.max(4, Math.min(8, Math.floor((v.w - 20) / 21)));
		const rows = Math.min(5, 2 + Math.floor(wave / 2));
		bugs = [];
		for (let r = 0; r < rows; r++)
			for (let c = 0; c < cols; c++) {
				const big = r === 0 && wave > 1 && c % 3 === 1;
				bugs.push({ x: Math.random() * v.w, y: -20 - r * 14 - Math.random() * 30, hx: (c - (cols - 1) / 2) * 21, hy: 24 + r * 17, hp: big ? 3 : 1, big, dive: 0, vx: 0, vy: 0, enter: 0 });
			}
		banner = wave === 1 ? 'BED BUGS INCOMING!' : `WAVE ${wave}`;
		bannerT = 1.4;
	}
	function restart() {
		lives = 3;
		bites = [];
		score = 0;
		wave = 0;
		over = false;
		inv = 0;
		shots.length = 0;
		spit.length = 0;
		px = v.w / 2;
		nextWave();
	}
	const burst = (x: number, y: number, c: string, n = 8) => {
		for (let i = 0; i < n; i++) parts.push({ x, y, vx: (Math.random() - 0.5) * 120, vy: (Math.random() - 0.5) * 120, t: 0.45, c });
	};

	// управление указателем: голова следует за мышью/пальцем
	const pm = (e: PointerEvent) => {
		if (e.pointerType === 'mouse' || e.buttons) target = at(e).x;
	};
	const pd = (e: PointerEvent) => {
		if (over) return restart();
		target = at(e).x;
	};
	const leave = () => (target = null);
	el.addEventListener('pointermove', pm);
	el.addEventListener('pointerdown', pd);
	el.addEventListener('pointerleave', leave);
	h.cl.push(() => {
		el.removeEventListener('pointermove', pm);
		el.removeEventListener('pointerdown', pd);
		el.removeEventListener('pointerleave', leave);
	});
	h.onKey = (code) => {
		if (over && (code === 'Space' || code === 'Enter')) restart();
		// только при разработке: K — сразу проигрыш (посмотреть экран GAME OVER)
		if (import.meta.env.DEV && code === 'KeyK' && !over) {
			for (let i = 0; i < 6; i++) bite(HEAD_SKIN);
			for (let i = 0; i < 16; i++) bite(BODY_SKIN);
			lives = 0;
			over = true;
		}
	};

	/** укусы: красная точка с розовым ореолом, чуть пульсирует (чешется!) */
	function drawBites(x0: number, y0: number, S: number, t: number) {
		bites.forEach(([bx, by], i) => {
			const x = x0 + bx * S;
			const y = y0 + by * S;
			if (S > 1) {
				ctx.fillStyle = Math.sin(t * 3 + i) > 0 ? 'rgba(255,90,110,.55)' : 'rgba(255,90,110,.35)';
				ctx.fillRect(Math.round(x - S / 2), Math.round(y - S / 2), S * 2, S * 2);
			}
			ctx.fillStyle = '#d0102a';
			ctx.fillRect(Math.round(x), Math.round(y), S > 1 ? S : 1, S > 1 ? S : 1);
		});
	}

	restart();
	loop(h, (dt, t) => {
		const W = v.w;
		const PY = v.h - 26;
		if (!over) {
			// движение игрока
			const kx = (k.ArrowRight || k.KeyD ? 1 : 0) - (k.ArrowLeft || k.KeyA ? 1 : 0);
			if (kx) {
				target = null;
				px += kx * 150 * dt;
			} else if (target != null) px += Math.sign(target - px) * Math.min(Math.abs(target - px), 220 * dt);
			px = Math.max(9, Math.min(W - 9, px));
			// стрельба сама
			fireT -= dt;
			if (fireT <= 0) {
				shots.push({ x: px, y: PY - 2 });
				fireT = 0.2;
			}
			for (let i = shots.length - 1; i >= 0; i--) {
				shots[i].y -= 260 * dt;
				if (shots[i].y < -6) shots.splice(i, 1);
			}
			// клопы: влёт, строй качается, иногда пикируют
			const sway = Math.sin(t * 1.3) * Math.min(30, W / 2 - 80 > 0 ? 30 : 12);
			const diveChance = 0.25 + wave * 0.12;
			for (const b of bugs) {
				const fx = W / 2 + b.hx + sway;
				const fy = b.hy + Math.sin(t * 3 + b.hx) * 2;
				if (b.dive > 0) {
					b.dive += dt;
					b.vx += Math.sign(px - b.x) * 90 * dt;
					b.vx = Math.max(-70, Math.min(70, b.vx));
					b.x += b.vx * dt;
					b.y += b.vy * dt;
					if (b.y > v.h + 12) {
						b.y = -12;
						b.dive = 0;
						b.enter = 0;
					}
				} else if (b.enter < 1) {
					b.enter = Math.min(1, b.enter + dt * 0.9);
					b.x += (fx - b.x) * Math.min(1, dt * 4);
					b.y += (fy - b.y) * Math.min(1, dt * 4);
				} else {
					b.x = fx;
					b.y = fy;
					if (Math.random() < (diveChance / Math.max(1, bugs.length)) * dt * 6) {
						b.dive = 0.001;
						b.vx = 0;
						b.vy = 55 + wave * 8;
					}
				}
				// плевок
				if (b.enter >= 1 && Math.random() < (0.05 + wave * 0.02) * dt * (b.dive ? 4 : 1)) {
					const a = Math.atan2(PY - b.y, px - b.x);
					spit.push({ x: b.x, y: b.y + 5, vx: Math.cos(a) * 70, vy: Math.max(40, Math.sin(a) * 70) });
				}
			}
			// попадания
			for (let i = shots.length - 1; i >= 0; i--) {
				const s = shots[i];
				const b = bugs.find((b) => Math.abs(b.x - s.x) < 8 && Math.abs(b.y - s.y) < 8);
				if (!b) continue;
				shots.splice(i, 1);
				b.hp--;
				if (b.hp <= 0) {
					bugs.splice(bugs.indexOf(b), 1);
					score += (b.big ? 50 : 10) * (b.dive ? 2 : 1);
					burst(b.x, b.y, b.big ? '#a0306a' : '#b5452c');
				} else burst(b.x, b.y, '#fff', 3);
			}
			for (let i = spit.length - 1; i >= 0; i--) {
				const s = spit[i];
				s.x += s.vx * dt;
				s.y += s.vy * dt;
				if (s.y > v.h + 4) spit.splice(i, 1);
			}
			// урон игроку: плевок или клоп вплотную
			inv -= dt;
			if (inv <= 0) {
				const hitSpit = spit.findIndex((s) => Math.abs(s.x - px) < 7 && Math.abs(s.y - PY) < 8);
				const hitBug = bugs.find((b) => Math.abs(b.x - px) < 12 && Math.abs(b.y - PY) < 12);
				if (hitSpit >= 0 || hitBug) {
					if (hitSpit >= 0) spit.splice(hitSpit, 1);
					if (hitBug) {
						bugs.splice(bugs.indexOf(hitBug), 1);
						burst(hitBug.x, hitBug.y, '#b5452c');
					}
					lives--;
					bite(HEAD_SKIN);
					bite(HEAD_SKIN);
					inv = 1.6;
					shake = 0.3;
					burst(px, PY, '#ffd84a', 14);
					if (lives <= 0) {
						over = true;
						for (let i = 0; i < 16; i++) bite(BODY_SKIN);
						for (let i = 0; i < 4; i++) bite(HEAD_SKIN);
						if (score > best) {
							best = score;
							try {
								localStorage.setItem(BEST, String(best));
							} catch {
								/* без рекорда */
							}
						}
					}
				}
			}
			if (!bugs.length) nextWave();
		}
		bannerT -= dt;
		// для автотестов
		el.dataset.score = String(score);
		el.dataset.lives = String(lives);
		shake = Math.max(0, shake - dt);

		// ---- рисуем ----
		ctx.save();
		if (shake > 0) ctx.translate(Math.round((Math.random() - 0.5) * 4), Math.round((Math.random() - 0.5) * 4));
		// клопы поселились в кровати: вид сверху — подушка, простыня в клетку, складки одеяла
		ctx.drawImage(bed(), 0, 0);
		for (const s of shots) {
			ctx.fillStyle = '#ffd84a';
			ctx.fillRect(Math.round(s.x) - 1, Math.round(s.y), 2, 4);
		}
		for (const s of spit) {
			ctx.fillStyle = '#ff3b30';
			ctx.fillRect(Math.round(s.x) - 1, Math.round(s.y) - 1, 3, 3);
		}
		const fr = Math.floor(t * 6) % 2;
		for (const b of bugs) spr(ctx, BUG[fr], b.big ? BIG_PAL : BUG_PAL, b.x - 7, b.y - 7);
		if (!over && (inv <= 0 || Math.floor(t * 12) % 2)) {
			spr(ctx, HEAD, HEAD_PAL, px - 8, PY - 8);
			drawBites(px - 8, PY - 8, 1, t);
		}
		for (let i = parts.length - 1; i >= 0; i--) {
			const p = parts[i];
			p.t -= dt;
			p.x += p.vx * dt;
			p.y += p.vy * dt;
			if (p.t <= 0) parts.splice(i, 1);
			else {
				ctx.fillStyle = p.c;
				ctx.fillRect(Math.round(p.x), Math.round(p.y), 2, 2);
			}
		}
		ctx.restore();
		ptext(ctx, `SCORE ${score}`, 4, 2, 16, '#e4ff3a');
		ptext(ctx, '♥'.repeat(Math.max(0, lives)), W - 4, 2, 16, '#ff3ea5', 'right');
		if (bannerT > 0 && !over) ptext(ctx, banner, W / 2, 60, 26, '#3ef0ff', 'center');
		if (over) {
			// GAME OVER: крупный портрет героини, вся в красных укусах
			ctx.fillStyle = 'rgba(5,8,18,.88)';
			ctx.fillRect(0, 0, W, v.h);
			ptext(ctx, 'GAME OVER', W / 2, 2, 26, '#ff3b30', 'center');
			const S = 3;
			const ox = Math.round(W / 2 - 8 * S);
			const oy = 28;
			spr(ctx, BODY, { S: HEAD_PAL.S, K: '#1a1a1a' }, ox - 2 * S, oy + 14 * S, S);
			spr(ctx, HEAD, HEAD_PAL, ox, oy, S);
			drawBites(ox, oy, S, t);
			ptext(ctx, `SCORE ${score} · BEST ${best}`, W / 2, 116, 16, '#e4ff3a', 'center');
			ptext(ctx, touch ? 'THE BUGS WON · TAP — AGAIN' : 'THE BUGS WON · CLICK — AGAIN', W / 2, 132, 14, '#d8dcff', 'center');
		}
	});
	h.reset = restart;
}
