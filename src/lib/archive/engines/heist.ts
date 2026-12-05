/**
 * STREET HEIST — машинка по городу, вид сверху (2D canvas 384×216, растянут «пиксельно»).
 * WASD/стрелки — ехать, пробел — занос (ручник). Собирай $: +$100 и +12 секунд. 75 секунд на всё.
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
	const C = 48;
	const GN = 42;
	const WS = C * GN;
	let seed = 11;
	const rnd = () => {
		seed = (seed * 16807) % 2147483647;
		return seed / 2147483647;
	};
	const road = (i: number, j: number) => i % 6 === 0 || j % 6 === 0;
	// город рисуется один раз во «внеэкранный» canvas
	const off = document.createElement('canvas');
	off.width = WS;
	off.height = WS;
	const o = off.getContext('2d')!;
	const solid = new Uint8Array((WS / 8) * (WS / 8));
	const mark = (x: number, y: number, w: number, hh: number) => {
		for (let a = x >> 3; a < (x + w) >> 3; a++) for (let b = y >> 3; b < (y + hh) >> 3; b++) solid[b * (WS / 8) + a] = 1;
	};
	o.fillStyle = '#2b2b31';
	o.fillRect(0, 0, WS, WS);
	for (let i = 0; i < GN; i++)
		for (let j = 0; j < GN; j++) {
			if (!road(i, j)) continue;
			o.fillStyle = '#d8d0a0';
			if (i % 6 === 0 && j % 6 !== 0) for (let y = 0; y < C; y += 16) o.fillRect(i * C + C / 2 - 1, j * C + y, 2, 8);
			if (j % 6 === 0 && i % 6 !== 0) for (let x = 0; x < C; x += 16) o.fillRect(i * C + x, j * C + C / 2 - 1, 8, 2);
		}
	const roofs = ['#b5532f', '#c9b28a', '#6b6f7a', '#e8e2d4', '#4a5a6a', '#8a5a7a'];
	for (let bx = 0; bx < GN / 6; bx++)
		for (let by = 0; by < GN / 6; by++) {
			const x0 = (bx * 6 + 1) * C;
			const y0 = (by * 6 + 1) * C;
			const sz = 5 * C;
			o.fillStyle = '#8c8778';
			o.fillRect(x0, y0, sz, sz);
			const kind = rnd();
			if (kind < 0.15) {
				o.fillStyle = '#4f7a3a';
				o.fillRect(x0 + 8, y0 + 8, sz - 16, sz - 16);
				for (let q = 0; q < 14; q++) {
					o.fillStyle = '#2f5a2a';
					o.beginPath();
					o.arc(x0 + 20 + rnd() * (sz - 40), y0 + 20 + rnd() * (sz - 40), 7 + rnd() * 6, 0, 7);
					o.fill();
				}
			} else {
				const n = 2 + ((rnd() * 3) | 0);
				for (let a = 0; a < n; a++)
					for (let b = 0; b < 2; b++) {
						const w = (sz - 16) / n;
						const hh = (sz - 16) / 2;
						const x = x0 + 8 + a * w;
						const y = y0 + 8 + b * hh;
						o.fillStyle = roofs[(rnd() * roofs.length) | 0];
						o.fillRect(x + 2, y + 2, w - 4, hh - 4);
						o.fillStyle = 'rgba(0,0,0,.25)';
						o.fillRect(x + 2, y + hh - 8, w - 4, 6);
						o.fillStyle = 'rgba(255,255,255,.12)';
						o.fillRect(x + 8, y + 8, 10, 10);
						mark(x + 2, y + 2, w - 4, hh - 4);
					}
			}
		}
	const isSolid = (x: number, y: number) => x < 0 || y < 0 || x >= WS || y >= WS || solid[(y >> 3) * (WS / 8) + (x >> 3)] === 1;
	const roadCell = () => {
		let i: number;
		let j: number;
		do {
			i = (rnd() * GN) | 0;
			j = (rnd() * GN) | 0;
		} while (!road(i, j) || (i % 6 === 0 && j % 6 === 0));
		return { x: i * C + C / 2, y: j * C + C / 2 };
	};

	type Car = { x: number; y: number; dx: number; dy: number; c: string };
	type Ped = { x: number; y: number; a: number; c: string };
	let P = { x: 0, y: 0, a: 0, vx: 0, vy: 0 };
	let npc: Car[] = [];
	let peds: Ped[] = [];
	let mark2 = { x: 0, y: 0 };
	let money = 0;
	let time = 75;
	let over = false;
	let msgT = 2.5;
	const init = () => {
		P = { x: 18 * C + C / 2, y: 9 * C, a: -Math.PI / 2, vx: 0, vy: 0 };
		money = 0;
		time = 75;
		over = false;
		msgT = 2.5;
		mark2 = roadCell();
		npc = Array.from({ length: 14 }, () => {
			const s = roadCell();
			const i = Math.round((s.x - C / 2) / C);
			const vert = i % 6 === 0;
			return { x: s.x, y: s.y, dx: vert ? 0 : rnd() < 0.5 ? 1 : -1, dy: vert ? (rnd() < 0.5 ? 1 : -1) : 0, c: roofs[(rnd() * 6) | 0] };
		});
		peds = Array.from({ length: 60 }, () => {
			let x: number;
			let y: number;
			do {
				x = rnd() * WS;
				y = rnd() * WS;
			} while (isSolid(x | 0, y | 0) || road((x / C) | 0, (y / C) | 0));
			return { x, y, a: rnd() * 6, c: ['#E4FF3A', '#ff3ea5', '#3ef0ff', '#ffffff'][(rnd() * 4) | 0] };
		});
	};
	init();
	h.onKey = (c) => {
		if (over && (c === 'KeyR' || c === 'Space')) init();
	};
	const pdn = () => {
		if (over) init();
	};
	el.addEventListener('pointerdown', pdn);
	h.cl.push(() => el.removeEventListener('pointerdown', pdn));

	const drawCar = (x: number, y: number, a: number, c: string) => {
		ctx.save();
		ctx.translate(x, y);
		ctx.rotate(a);
		ctx.fillStyle = 'rgba(0,0,0,.35)';
		ctx.fillRect(-8, -4, 18, 10);
		ctx.fillStyle = c;
		ctx.fillRect(-9, -5, 18, 10);
		ctx.fillStyle = '#1a1d24';
		ctx.fillRect(1, -4, 4, 8);
		ctx.fillRect(-6, -4, 3, 8);
		ctx.fillStyle = '#fff4c0';
		ctx.fillRect(8, -4, 1, 2);
		ctx.fillRect(8, 2, 1, 2);
		ctx.restore();
	};

	loop(h, (dt, t) => {
		if (!over) {
			time -= dt;
			if (time <= 0) {
				time = 0;
				over = true;
			}
			const fx = Math.cos(P.a);
			const fy = Math.sin(P.a);
			const spd = P.vx * fx + P.vy * fy;
			const thr = k.KeyW || k.ArrowUp;
			const br = k.KeyS || k.ArrowDown;
			const st = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0);
			if (thr) {
				P.vx += fx * 170 * dt;
				P.vy += fy * 170 * dt;
			}
			if (br) {
				const m = spd > 15 ? -260 : -110;
				P.vx += fx * m * dt;
				P.vy += fy * m * dt;
			}
			P.a += st * 2.7 * dt * Math.max(-1, Math.min(1, spd / 60));
			const lat = -P.vx * fy + P.vy * fx;
			const grip = k.Space ? 1.2 : 6.5;
			P.vx -= -fy * lat * Math.min(1, dt * grip);
			P.vy -= fx * lat * Math.min(1, dt * grip);
			P.vx *= 1 - dt * 0.9;
			P.vy *= 1 - dt * 0.9;
			const sp = Math.hypot(P.vx, P.vy);
			if (sp > 230) {
				P.vx *= 230 / sp;
				P.vy *= 230 / sp;
			}
			const nx = P.x + P.vx * dt;
			const ny = P.y + P.vy * dt;
			const hit = [
				[7, 4],
				[7, -4],
				[-7, 4],
				[-7, -4]
			].some(([a, b]) => isSolid((nx + Math.cos(P.a) * a - Math.sin(P.a) * b) | 0, (ny + Math.sin(P.a) * a + Math.cos(P.a) * b) | 0));
			if (hit) {
				P.vx *= -0.35;
				P.vy *= -0.35;
			} else {
				P.x = nx;
				P.y = ny;
			}
			npc.forEach((n) => {
				n.x += n.dx * 70 * dt;
				n.y += n.dy * 70 * dt;
				const ci = (n.x - C / 2) / C;
				const cj = (n.y - C / 2) / C;
				if (Math.abs(ci - Math.round(ci)) < 0.02 && Math.abs(cj - Math.round(cj)) < 0.02 && Math.round(ci) % 6 === 0 && Math.round(cj) % 6 === 0 && rnd() < 0.5) {
					const turn = rnd() < 0.5 ? 1 : -1;
					[n.dx, n.dy] = n.dx ? [0, turn] : [turn, 0];
					n.x = Math.round(ci) * C + C / 2;
					n.y = Math.round(cj) * C + C / 2;
				}
				if (n.x < C / 2) n.dx = 1;
				if (n.x > WS - C / 2) n.dx = -1;
				if (n.y < C / 2) n.dy = 1;
				if (n.y > WS - C / 2) n.dy = -1;
				if (Math.hypot(n.x - P.x, n.y - P.y) < 13) {
					P.vx = (P.x - n.x) * 6;
					P.vy = (P.y - n.y) * 6;
					money = Math.max(0, money - 10);
				}
			});
			peds.forEach((p) => {
				const d = Math.hypot(p.x - P.x, p.y - P.y);
				let s = 8;
				if (d < 40) {
					p.a = Math.atan2(p.y - P.y, p.x - P.x);
					s = 60;
				} else if (rnd() < 0.01) p.a += rnd() - 0.5;
				const nx2 = p.x + Math.cos(p.a) * s * dt;
				const ny2 = p.y + Math.sin(p.a) * s * dt;
				if (!isSolid(nx2 | 0, ny2 | 0) && !road((nx2 / C) | 0, (ny2 / C) | 0)) {
					p.x = nx2;
					p.y = ny2;
				} else p.a += 2;
			});
			if (Math.hypot(mark2.x - P.x, mark2.y - P.y) < 20) {
				money += 100;
				time += 12;
				mark2 = roadCell();
				msgT = 1.5;
			}
		}
		const cx = Math.max(0, Math.min(WS - W, P.x - W / 2));
		const cy = Math.max(0, Math.min(WS - Hh, P.y - Hh / 2));
		ctx.drawImage(off, cx | 0, cy | 0, W, Hh, 0, 0, W, Hh);
		peds.forEach((p) => {
			const sx = p.x - cx;
			const sy = p.y - cy;
			if (sx > -4 && sy > -4 && sx < W + 4 && sy < Hh + 4) {
				ctx.fillStyle = p.c;
				ctx.fillRect(sx | 0, sy | 0, 3, 3);
			}
		});
		const pul = 8 + Math.sin(t * 6) * 3;
		ctx.strokeStyle = '#E4FF3A';
		ctx.lineWidth = 2;
		ctx.beginPath();
		ctx.arc(mark2.x - cx, mark2.y - cy, pul, 0, 7);
		ctx.stroke();
		ctx.fillStyle = '#E4FF3A';
		ctx.font = '16px VT323, monospace';
		ctx.fillText('$', mark2.x - cx - 3, mark2.y - cy + 5);
		npc.forEach((n) => drawCar(n.x - cx, n.y - cy, Math.atan2(n.dy, n.dx), n.c));
		drawCar(P.x - cx, P.y - cy, P.a, '#E0442B');
		const ma = Math.atan2(mark2.y - P.y, mark2.x - P.x);
		const md = Math.hypot(mark2.y - P.y, mark2.x - P.x);
		if (md > 120) {
			ctx.save();
			ctx.translate(W / 2 + Math.cos(ma) * 80, Hh / 2 + Math.sin(ma) * 80);
			ctx.rotate(ma);
			ctx.fillStyle = '#E4FF3A';
			ctx.beginPath();
			ctx.moveTo(8, 0);
			ctx.lineTo(-4, -5);
			ctx.lineTo(-4, 5);
			ctx.fill();
			ctx.restore();
		}
		ctx.fillStyle = 'rgba(0,0,0,.6)';
		ctx.fillRect(0, 0, W, 16);
		ctx.font = '16px VT323, monospace';
		ctx.fillStyle = '#E4FF3A';
		ctx.fillText('$ ' + String(money).padStart(5, '0'), 6, 12);
		ctx.fillStyle = time < 10 ? '#ff3ea5' : '#E8E8E8';
		ctx.fillText('TIME ' + Math.ceil(time), W - 64, 12);
		ctx.fillStyle = '#8a8a8a';
		ctx.fillText('STREET HEIST', W / 2 - 34, 12);
		if (msgT > 0 && !over) {
			msgT -= dt;
			ctx.fillStyle = '#E8E8E8';
			ctx.textAlign = 'center';
			ctx.fillText(money ? '+$100 · +12 SEC' : 'СОБИРАЙ $ · СТРЕЛКА ПОКАЖЕТ ПУТЬ', W / 2, Hh - 10);
			ctx.textAlign = 'left';
		}
		if (over) {
			ctx.fillStyle = 'rgba(0,0,0,.7)';
			ctx.fillRect(0, 0, W, Hh);
			ctx.fillStyle = '#E4FF3A';
			ctx.font = '32px VT323, monospace';
			ctx.fillText('TIME UP', W / 2 - 42, Hh / 2 - 10);
			ctx.font = '18px VT323, monospace';
			ctx.fillStyle = '#E8E8E8';
			ctx.fillText('$ ' + money + ' · R / КЛИК — ЕЩЁ РАЗ', W / 2 - 86, Hh / 2 + 16);
		}
	});
}
