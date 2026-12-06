/**
 * BED BUG ATTACK — стрелялка снизу вверх. Вместо самолётика — пиксельная голова блондинки в очках
 * (схематично, в духе мультсцен архива), она стреляет сама; сверху волнами нападают постельные клопы,
 * раскачиваются строем, пикируют и плюются. Мышь/палец или ← → (A D) — двигаться. 3 жизни.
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
// клоп 11×10, два кадра лапок
const BUG = [
	['.A.......A.', '..A.HHH.A..', '....HHH....', 'L.BBBBBBB.L', '.LBbsbbbBL.', '..BbbbbbB..', 'LLBbbbbbBLL', '..BbbbbbB..', '.LBBBBBBBL.', 'L..BBBBB..L'],
	['A.........A', '.A..HHH..A.', '....HHH....', '.LBBBBBBBL.', 'L.BbsbbbB.L', 'L.BbbbbbB.L', '..BbbbbbB..', 'LLBbbbbbBLL', '..BBBBBBB..', '.L.BBBBB.L.']
];
const BUG_PAL = { A: '#3a120a', H: '#5a1a10', B: '#8a2b1c', b: '#b5452c', s: '#e07a5a', L: '#3a120a' };
const BIG_PAL = { A: '#2a0a20', H: '#4a0f30', B: '#6d1d4a', b: '#a0306a', s: '#ff7ac0', L: '#2a0a20' };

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
	const shots: { x: number; y: number }[] = [];
	const spit: { x: number; y: number; vx: number; vy: number }[] = [];
	const parts: { x: number; y: number; vx: number; vy: number; t: number; c: string }[] = [];
	const stars = Array.from({ length: 60 }, () => ({ x: Math.random(), y: Math.random() * 150, s: 10 + Math.random() * 30 }));

	function nextWave() {
		wave++;
		const cols = Math.max(4, Math.min(8, Math.floor((v.w - 20) / 18)));
		const rows = Math.min(5, 2 + Math.floor(wave / 2));
		bugs = [];
		for (let r = 0; r < rows; r++)
			for (let c = 0; c < cols; c++) {
				const big = r === 0 && wave > 1 && c % 3 === 1;
				bugs.push({ x: Math.random() * v.w, y: -20 - r * 14 - Math.random() * 30, hx: (c - (cols - 1) / 2) * 18, hy: 24 + r * 15, hp: big ? 3 : 1, big, dive: 0, vx: 0, vy: 0, enter: 0 });
			}
		banner = `WAVE ${wave}`;
		bannerT = 1.4;
	}
	function restart() {
		lives = 3;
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
	};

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
				const b = bugs.find((b) => Math.abs(b.x - s.x) < 6 && Math.abs(b.y - s.y) < 6);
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
				const hitBug = bugs.find((b) => Math.abs(b.x - px) < 10 && Math.abs(b.y - PY) < 10);
				if (hitSpit >= 0 || hitBug) {
					if (hitSpit >= 0) spit.splice(hitSpit, 1);
					if (hitBug) {
						bugs.splice(bugs.indexOf(hitBug), 1);
						burst(hitBug.x, hitBug.y, '#b5452c');
					}
					lives--;
					inv = 1.6;
					shake = 0.3;
					burst(px, PY, '#ffd84a', 14);
					if (lives <= 0) {
						over = true;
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
		// спальня ночью: тёмно-синий фон, «звёзды» — пылинки, узор простыни внизу
		ctx.fillStyle = '#0d1426';
		ctx.fillRect(-4, -4, W + 8, v.h + 8);
		for (const s of stars) {
			const y = (s.y + t * s.s) % v.h;
			ctx.fillStyle = s.s > 30 ? '#3c4a78' : '#24305a';
			ctx.fillRect(Math.round(s.x * W), Math.round(y), 1, 1);
		}
		ctx.fillStyle = '#1b2440';
		for (let x = 0; x < W; x += 8) ctx.fillRect(x, v.h - 8 + ((x / 8) % 2) * 2, 4, 8);
		for (const s of shots) {
			ctx.fillStyle = '#ffd84a';
			ctx.fillRect(Math.round(s.x) - 1, Math.round(s.y), 2, 4);
		}
		for (const s of spit) {
			ctx.fillStyle = '#ff3b30';
			ctx.fillRect(Math.round(s.x) - 1, Math.round(s.y) - 1, 3, 3);
		}
		const fr = Math.floor(t * 6) % 2;
		for (const b of bugs) spr(ctx, BUG[fr], b.big ? BIG_PAL : BUG_PAL, b.x - 5, b.y - 5);
		if (!over && (inv <= 0 || Math.floor(t * 12) % 2)) spr(ctx, HEAD, HEAD_PAL, px - 8, PY - 8);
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
			ctx.fillStyle = 'rgba(5,8,18,.8)';
			ctx.fillRect(0, 0, W, v.h);
			ptext(ctx, 'THE BUGS WON', W / 2, 34, 28, '#ff3b30', 'center');
			ptext(ctx, `SCORE ${score}`, W / 2, 62, 26, '#e4ff3a', 'center');
			ptext(ctx, `BEST ${best}`, W / 2, 88, 18, '#3ef0ff', 'center');
			ptext(ctx, touch ? 'TAP — AGAIN' : 'CLICK — AGAIN', W / 2, 110, 18, '#d8dcff', 'center');
		}
	});
	h.reset = restart;
}
