/**
 * NEON DISTRICT — кибер-стрелялка (2D canvas 384×216).
 * WASD — двигаться, мышь — целиться, клик/пробел — огонь. С 3-й волны враги стреляют. 5 HP.
 * Перенесено из макета v0.4 без изменений поведения.
 */
import { type EngineHandle, keys, loop } from './helpers.ts';

export function run(el: HTMLCanvasElement, h: EngineHandle) {
	const W = 384;
	const Hh = 216;
	el.width = W;
	el.height = Hh;
	const ctx = el.getContext('2d')!;
	ctx.imageSmoothingEnabled = false;
	const k = keys(el, h);
	type Bullet = { x: number; y: number; vx: number; vy: number; dead?: boolean };
	type Enemy = { x: number; y: number; hp: number; tank: boolean; sp: number; ft: number; dead?: boolean };
	type Part = { x: number; y: number; vx: number; vy: number; l: number; c: string };
	let P = { x: W / 2, y: Hh / 2, hp: 5, inv: 0 };
	let bul: Bullet[] = [];
	let en: Enemy[] = [];
	let eb: Bullet[] = [];
	let parts: Part[] = [];
	let score = 0;
	let wave = 1;
	let kills = 0;
	let over = false;
	let cool = 0;
	let spawnT = 1;
	let shake = 0;
	let aim = { x: W / 2, y: 0 };
	let firing = false;
	const rain = Array.from({ length: 70 }, () => ({ x: Math.random() * W, y: Math.random() * Hh, s: 120 + Math.random() * 120 }));
	const init = () => {
		P = { x: W / 2, y: Hh / 2, hp: 5, inv: 0 };
		bul = [];
		en = [];
		eb = [];
		parts = [];
		score = 0;
		wave = 1;
		kills = 0;
		over = false;
		cool = 0;
		spawnT = 1;
		shake = 0;
	};
	init();
	const toC = (e: PointerEvent) => {
		const b = el.getBoundingClientRect();
		return { x: ((e.clientX - b.left) / b.width) * W, y: ((e.clientY - b.top) / b.height) * Hh };
	};
	const mv = (e: PointerEvent) => {
		aim = toC(e);
	};
	const dn = (e: PointerEvent) => {
		aim = toC(e);
		if (over) {
			init();
			return;
		}
		firing = true;
	};
	const up = () => {
		firing = false;
	};
	el.addEventListener('pointermove', mv);
	el.addEventListener('pointerdown', dn);
	window.addEventListener('pointerup', up);
	h.cl.push(() => {
		el.removeEventListener('pointermove', mv);
		el.removeEventListener('pointerdown', dn);
		window.removeEventListener('pointerup', up);
	});
	h.onKey = (c) => {
		if (over && c === 'KeyR') init();
	};
	const boom = (x: number, y: number, c: string, n: number) => {
		for (let i = 0; i < n; i++) {
			const a = Math.random() * 7;
			const s = 20 + Math.random() * 90;
			parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, l: 0.4 + Math.random() * 0.4, c });
		}
	};

	loop(h, (dt, t) => {
		if (!over) {
			const mx = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0);
			const my = (k.KeyS || k.ArrowDown ? 1 : 0) - (k.KeyW || k.ArrowUp ? 1 : 0);
			const l = Math.hypot(mx, my) || 1;
			P.x = Math.max(6, Math.min(W - 6, P.x + (mx / l) * 95 * dt));
			P.y = Math.max(22, Math.min(Hh - 6, P.y + (my / l) * 95 * dt));
			P.inv -= dt;
			cool -= dt;
			if ((firing || k.Space) && cool <= 0) {
				cool = 0.11;
				const a = Math.atan2(aim.y - P.y, aim.x - P.x);
				bul.push({ x: P.x, y: P.y, vx: Math.cos(a) * 260, vy: Math.sin(a) * 260 });
			}
			spawnT -= dt;
			if (spawnT <= 0) {
				spawnT = Math.max(0.28, 1.1 - wave * 0.09);
				const side = (Math.random() * 4) | 0;
				const x = side === 0 ? -6 : side === 1 ? W + 6 : Math.random() * W;
				const y = side < 2 ? 20 + Math.random() * (Hh - 20) : side === 2 ? 14 : Hh + 6;
				const tank = wave > 1 && Math.random() < 0.25;
				en.push({ x, y, hp: tank ? 3 : 1, tank, sp: (tank ? 22 : 34) + wave * 4, ft: 1 + Math.random() * 2 });
			}
			bul.forEach((b) => {
				b.x += b.vx * dt;
				b.y += b.vy * dt;
			});
			bul = bul.filter((b) => b.x > -5 && b.x < W + 5 && b.y > -5 && b.y < Hh + 5 && !b.dead);
			en.forEach((e) => {
				const a = Math.atan2(P.y - e.y, P.x - e.x);
				e.x += Math.cos(a) * e.sp * dt;
				e.y += Math.sin(a) * e.sp * dt;
				if (wave >= 3) {
					e.ft -= dt;
					if (e.ft <= 0) {
						e.ft = 2.2;
						eb.push({ x: e.x, y: e.y, vx: Math.cos(a) * 90, vy: Math.sin(a) * 90 });
					}
				}
				bul.forEach((b) => {
					if (!b.dead && Math.abs(b.x - e.x) < 6 && Math.abs(b.y - e.y) < 6) {
						b.dead = true;
						e.hp--;
						boom(b.x, b.y, '#E4FF3A', 3);
						if (e.hp <= 0) {
							e.dead = true;
							score += e.tank ? 30 : 10;
							kills++;
							boom(e.x, e.y, e.tank ? '#7b5cff' : '#ff3ea5', 14);
							if (kills % 12 === 0) wave++;
						}
					}
				});
				if (!e.dead && Math.hypot(e.x - P.x, e.y - P.y) < 8) {
					e.dead = true;
					boom(e.x, e.y, '#ff3ea5', 14);
					if (P.inv <= 0) {
						P.hp--;
						P.inv = 1;
						shake = 0.3;
					}
				}
			});
			en = en.filter((e) => !e.dead);
			eb.forEach((b) => {
				b.x += b.vx * dt;
				b.y += b.vy * dt;
				if (Math.hypot(b.x - P.x, b.y - P.y) < 5 && P.inv <= 0) {
					b.dead = true;
					P.hp--;
					P.inv = 1;
					shake = 0.3;
				}
			});
			eb = eb.filter((b) => !b.dead && b.x > -5 && b.x < W + 5 && b.y > -5 && b.y < Hh + 5);
			if (P.hp <= 0) {
				over = true;
				boom(P.x, P.y, '#3ef0ff', 40);
			}
		}
		parts.forEach((p) => {
			p.x += p.vx * dt;
			p.y += p.vy * dt;
			p.vx *= 0.94;
			p.vy *= 0.94;
			p.l -= dt;
		});
		parts = parts.filter((p) => p.l > 0);
		shake = Math.max(0, shake - dt);
		ctx.save();
		if (shake > 0) ctx.translate((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6);
		ctx.fillStyle = '#07061a';
		ctx.fillRect(-4, -4, W + 8, Hh + 8);
		ctx.strokeStyle = '#1d1748';
		ctx.lineWidth = 1;
		const off2 = (t * 12) % 16;
		for (let x = -16; x < W + 16; x += 16) {
			ctx.beginPath();
			ctx.moveTo(x + off2 + 0.5, 0);
			ctx.lineTo(x + off2 + 0.5, Hh);
			ctx.stroke();
		}
		for (let y = 0; y < Hh; y += 16) {
			ctx.beginPath();
			ctx.moveTo(0, y + 0.5);
			ctx.lineTo(W, y + 0.5);
			ctx.stroke();
		}
		ctx.fillStyle = 'rgba(62,240,255,.25)';
		rain.forEach((r2) => {
			r2.y += r2.s * dt;
			if (r2.y > Hh) {
				r2.y = -6;
				r2.x = Math.random() * W;
			}
			ctx.fillRect(r2.x | 0, r2.y | 0, 1, 5);
		});
		en.forEach((e) => {
			ctx.fillStyle = e.tank ? '#7b5cff' : '#ff3ea5';
			ctx.save();
			ctx.translate(e.x | 0, e.y | 0);
			ctx.rotate(t * 3);
			ctx.fillRect(-4, -4, 8, 8);
			ctx.restore();
			ctx.fillStyle = '#ffffff';
			ctx.fillRect((e.x | 0) - 1, (e.y | 0) - 1, 2, 2);
		});
		ctx.fillStyle = '#E4FF3A';
		bul.forEach((b) => ctx.fillRect(b.x | 0, b.y | 0, 2, 2));
		ctx.fillStyle = '#ff8a3d';
		eb.forEach((b) => ctx.fillRect((b.x | 0) - 1, (b.y | 0) - 1, 3, 3));
		parts.forEach((p) => {
			ctx.fillStyle = p.c;
			ctx.fillRect(p.x | 0, p.y | 0, 2, 2);
		});
		if (!over && (P.inv <= 0 || Math.floor(t * 20) % 2)) {
			const a = Math.atan2(aim.y - P.y, aim.x - P.x);
			ctx.save();
			ctx.translate(P.x, P.y);
			ctx.rotate(a);
			ctx.fillStyle = '#3ef0ff';
			ctx.beginPath();
			ctx.moveTo(7, 0);
			ctx.lineTo(-5, -5);
			ctx.lineTo(-2, 0);
			ctx.lineTo(-5, 5);
			ctx.fill();
			ctx.restore();
		}
		ctx.strokeStyle = '#E8E8E8';
		ctx.strokeRect((aim.x | 0) - 3, (aim.y | 0) - 3, 6, 6);
		ctx.restore();
		ctx.fillStyle = 'rgba(0,0,0,.6)';
		ctx.fillRect(0, 0, W, 16);
		ctx.font = '16px VT323, monospace';
		ctx.fillStyle = '#3ef0ff';
		ctx.fillText('SCORE ' + String(score).padStart(5, '0'), 6, 12);
		ctx.fillStyle = '#E8E8E8';
		ctx.fillText('WAVE ' + wave, W / 2 - 18, 12);
		for (let i = 0; i < 5; i++) {
			ctx.fillStyle = i < P.hp ? '#ff3ea5' : '#33284a';
			ctx.fillRect(W - 60 + i * 11, 4, 8, 8);
		}
		if (t < 3 && !over && score === 0) {
			ctx.fillStyle = '#E8E8E8';
			ctx.fillText('WASD — ДВИЖЕНИЕ · МЫШЬ — ЦЕЛЬ · КЛИК/ПРОБЕЛ — ОГОНЬ', 40, Hh - 8);
		}
		if (over) {
			ctx.fillStyle = 'rgba(0,0,0,.7)';
			ctx.fillRect(0, 0, W, Hh);
			ctx.fillStyle = '#ff3ea5';
			ctx.font = '34px VT323, monospace';
			ctx.fillText('FLATLINED', W / 2 - 58, Hh / 2 - 8);
			ctx.font = '18px VT323, monospace';
			ctx.fillStyle = '#E8E8E8';
			ctx.fillText('SCORE ' + score + ' · КЛИК / R — ЕЩЁ РАЗ', W / 2 - 92, Hh / 2 + 18);
		}
	});
}
