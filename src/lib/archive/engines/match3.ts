/**
 * POP POP POP — «три в ряд». Поле 8×8, меняешь соседние штучки местами (клик-клик, свайп
 * или стрелки + пробел); три и больше одинаковых в линию лопаются, сверху падают новые, цепочки — множитель.
 * 25 ходов, потом счёт и «ещё раз».
 */
import { keys, loop, pixels, ptext, spr, type EngineHandle } from './helpers.ts';

const N = 8;
const MOVES = 25;
const BEST = 'aaou:room:match3';

// штучки 9×9: бокал, ракушка, кассета, апельсин (Валенсия!), сердечко, звезда
const P: { rows: string[]; pal: Record<string, string> }[] = [
	{ rows: ['.wwwwwww.', '.wrrrrrw.', '.wrrrrrw.', '..wrrrw..', '...www...', '....w....', '....w....', '...www...', '..wwwww..'], pal: { w: '#dfe7ff', r: '#c0144d' } },
	{ rows: ['....p....', '...ppp...', '..pqpqp..', '.ppqpqpp.', '.pqpqpqp.', 'ppqpqpqpp', 'pqpqpqpqp', '.ppppppp.', '...ppp...'], pal: { p: '#ffb3c7', q: '#e86a8f' } },
	{ rows: ['kkkkkkkkk', 'kyyyyyyyk', 'kyk.y.kyk', 'kykkykkyk', 'kyyyyyyyk', 'kkkkkkkkk', '.k.....k.', '.........', '.........'], pal: { k: '#1d1d2b', y: '#e4ff3a' } },
	{ rows: ['....g....', '...gg....', '..ooooo..', '.ooooooo.', 'oooOooooo', 'ooOoooooo', 'ooooooooo', '.ooooooo.', '..ooooo..'], pal: { g: '#3ec46d', o: '#ff8a1e', O: '#ffd08a' } },
	{ rows: ['.........', '.mm...mm.', 'mmMmmmmmm', 'mMmmmmmmm', 'mmmmmmmmm', '.mmmmmmm.', '..mmmmm..', '...mmm...', '....m....'], pal: { m: '#ff3ea5', M: '#ffc2e2' } },
	{ rows: ['....c....', '....c....', '...ccc...', 'cccccCccc', '.ccccccc.', '..ccccc..', '..cc.cc..', '.cc...cc.', '.c.....c.'], pal: { c: '#3ef0ff', C: '#e6fdff' } }
];

interface Tile {
	k: number;
	x: number; // где нарисована сейчас (в клетках)
	y: number;
	pop: number; // >0 — лопается
}

export function run(el: HTMLCanvasElement, h: EngineHandle) {
	const { ctx, v, at } = pixels(el, h, 200);
	keys(el, h);
	let g: (Tile | null)[][] = [];
	let phase: 'idle' | 'swap' | 'back' | 'pop' | 'fall' | 'over' = 'idle';
	let sel: [number, number] | null = null;
	let cur: [number, number] = [3, 3];
	let swapA: [number, number] = [0, 0];
	let swapB: [number, number] = [0, 0];
	let score = 0;
	let moves = MOVES;
	let combo = 1;
	let best = Number(localStorage.getItem(BEST) ?? 0) || 0;
	let flash = '';
	let flashT = 0;
	const parts: { x: number; y: number; vx: number; vy: number; t: number; c: string }[] = [];

	const rnd = () => Math.floor(Math.random() * P.length);
	const at3 = (r: number, c: number, k: number) =>
		(c >= 2 && g[r][c - 1]?.k === k && g[r][c - 2]?.k === k) || (r >= 2 && g[r - 1][c]?.k === k && g[r - 2][c]?.k === k);

	function fresh() {
		g = [];
		for (let r = 0; r < N; r++) {
			g.push([]);
			for (let c = 0; c < N; c++) {
				let k = rnd();
				while (at3(r, c, k)) k = rnd();
				g[r].push({ k, x: c, y: r - N - 2, pop: 0 });
			}
		}
		if (!hasMove()) fresh();
		score = 0;
		moves = MOVES;
		combo = 1;
		sel = null;
		phase = 'fall';
	}

	/** все клетки, входящие в линии из 3+ */
	function matches(): Set<number> {
		const m = new Set<number>();
		for (let r = 0; r < N; r++)
			for (let c = 0; c < N; c++) {
				const k = g[r][c]?.k;
				if (k == null) continue;
				if (c <= N - 3 && g[r][c + 1]?.k === k && g[r][c + 2]?.k === k) for (let i = c; i < N && g[r][i]?.k === k; i++) m.add(r * N + i);
				if (r <= N - 3 && g[r + 1][c]?.k === k && g[r + 2][c]?.k === k) for (let i = r; i < N && g[i][c]?.k === k; i++) m.add(i * N + c);
			}
		return m;
	}
	function swap(a: [number, number], b: [number, number]) {
		const t = g[a[0]][a[1]];
		g[a[0]][a[1]] = g[b[0]][b[1]];
		g[b[0]][b[1]] = t;
	}
	function hasMove() {
		for (let r = 0; r < N; r++)
			for (let c = 0; c < N; c++)
				for (const [dr, dc] of [
					[0, 1],
					[1, 0]
				]) {
					const r2 = r + dr;
					const c2 = c + dc;
					if (r2 >= N || c2 >= N) continue;
					swap([r, c], [r2, c2]);
					const ok = matches().size > 0;
					swap([r, c], [r2, c2]);
					if (ok) return true;
				}
		return false;
	}
	function trySwap(a: [number, number], b: [number, number]) {
		if (phase !== 'idle' || Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) !== 1) return;
		swapA = a;
		swapB = b;
		swap(a, b);
		sel = null;
		combo = 1;
		phase = 'swap';
	}
	function settled() {
		for (const row of g) for (const t of row) if (t && (Math.abs(t.x - row.indexOf(t)) > 0.01 || t.pop > 0)) return false;
		for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (g[r][c] && Math.abs(g[r][c]!.y - r) > 0.01) return false;
		return true;
	}
	function popNow(m: Set<number>) {
		for (const i of m) g[Math.floor(i / N)][i % N]!.pop = 0.001;
		score += m.size * 10 * combo;
		if (combo > 1) {
			flash = `COMBO x${combo}`;
			flashT = 0.9;
		}
		phase = 'pop';
	}
	function gravity() {
		for (let c = 0; c < N; c++) {
			const col: Tile[] = [];
			for (let r = N - 1; r >= 0; r--) if (g[r][c]) col.push(g[r][c]!);
			let spawn = -1;
			for (let r = N - 1; r >= 0; r--) {
				const t = col[N - 1 - r] ?? { k: rnd(), x: c, y: spawn--, pop: 0 };
				g[r][c] = t;
			}
		}
		phase = 'fall';
	}

	// поле: геометрия на экране
	const geo = () => {
		const cs = Math.floor(Math.min((v.h - 34) / N, (v.w - 8) / N));
		return { cs, ox: Math.floor((v.w - cs * N) / 2), oy: 28 };
	};
	const cellAt = (p: { x: number; y: number }): [number, number] | null => {
		const { cs, ox, oy } = geo();
		const c = Math.floor((p.x - ox) / cs);
		const r = Math.floor((p.y - oy) / cs);
		return r >= 0 && r < N && c >= 0 && c < N ? [r, c] : null;
	};

	// мышь и касание: клик-клик или свайп
	let down: { p: { x: number; y: number }; cell: [number, number] } | null = null;
	const pd = (e: PointerEvent) => {
		if (phase === 'over') return fresh();
		const p = at(e);
		const cell = cellAt(p);
		if (!cell) return;
		down = { p, cell };
		if (sel && Math.abs(sel[0] - cell[0]) + Math.abs(sel[1] - cell[1]) === 1) trySwap(sel, cell);
		else sel = cell;
		cur = cell;
	};
	const pm = (e: PointerEvent) => {
		if (!down || phase !== 'idle') return;
		const p = at(e);
		const dx = p.x - down.p.x;
		const dy = p.y - down.p.y;
		const { cs } = geo();
		if (Math.max(Math.abs(dx), Math.abs(dy)) < cs * 0.45) return;
		const [r, c] = down.cell;
		const to: [number, number] = Math.abs(dx) > Math.abs(dy) ? [r, c + Math.sign(dx)] : [r + Math.sign(dy), c];
		down = null;
		if (to[0] >= 0 && to[0] < N && to[1] >= 0 && to[1] < N) trySwap([r, c], to);
	};
	const pu = () => (down = null);
	el.addEventListener('pointerdown', pd);
	el.addEventListener('pointermove', pm);
	el.addEventListener('pointerup', pu);
	h.cl.push(() => {
		el.removeEventListener('pointerdown', pd);
		el.removeEventListener('pointermove', pm);
		el.removeEventListener('pointerup', pu);
	});
	// клавиатура: стрелки — курсор, пробел/Enter — выбрать/поменять
	h.onKey = (code) => {
		if (phase === 'over') {
			if (code === 'Space' || code === 'Enter') fresh();
			return;
		}
		const d: Record<string, [number, number]> = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
		if (d[code]) {
			const to: [number, number] = [Math.max(0, Math.min(N - 1, cur[0] + d[code][0])), Math.max(0, Math.min(N - 1, cur[1] + d[code][1]))];
			if (sel) trySwap(sel, to);
			cur = to;
		} else if (code === 'Space' || code === 'Enter') sel = sel ? null : cur;
	};

	fresh();
	loop(h, (dt, t) => {
		// движение штучек к своим клеткам
		const sp = phase === 'fall' ? 11 : 8;
		for (let r = 0; r < N; r++)
			for (let c = 0; c < N; c++) {
				const tl = g[r][c];
				if (!tl) continue;
				tl.x += Math.sign(c - tl.x) * Math.min(Math.abs(c - tl.x), dt * sp);
				tl.y += Math.sign(r - tl.y) * Math.min(Math.abs(r - tl.y), dt * sp);
				if (tl.pop > 0) tl.pop += dt;
			}
		if (phase === 'swap' && settled()) {
			const m = matches();
			if (m.size) {
				moves--;
				popNow(m);
			} else {
				swap(swapA, swapB);
				phase = 'back';
			}
		} else if (phase === 'back' && settled()) phase = 'idle';
		else if (phase === 'pop') {
			let done = true;
			for (const row of g) for (const tl of row) if (tl && tl.pop > 0 && tl.pop < 0.28) done = false;
			if (done) {
				for (let r = 0; r < N; r++)
					for (let c = 0; c < N; c++)
						if (g[r][c] && g[r][c]!.pop > 0) {
							// брызги
							const { cs, ox, oy } = geo();
							for (let i = 0; i < 5; i++) parts.push({ x: ox + (c + 0.5) * cs, y: oy + (r + 0.5) * cs, vx: (Math.random() - 0.5) * 90, vy: -Math.random() * 80, t: 0.5, c: P[g[r][c]!.k].pal[Object.keys(P[g[r][c]!.k].pal)[0]] });
							g[r][c] = null;
						}
				gravity();
			}
		} else if (phase === 'fall' && settled()) {
			const m = matches();
			if (m.size) {
				combo++;
				popNow(m);
			} else if (moves <= 0) {
				phase = 'over';
				if (score > best) {
					best = score;
					try {
						localStorage.setItem(BEST, String(best));
					} catch {
						/* без сохранения рекорда */
					}
				}
			} else if (!hasMove()) {
				flash = 'SHUFFLE';
				flashT = 0.9;
				fresh2();
			} else phase = 'idle';
		}
		flashT -= dt;
		// для автотестов
		el.dataset.score = String(score);
		el.dataset.phase = phase;

		// ---- рисуем ----
		ctx.fillStyle = '#140b26';
		ctx.fillRect(0, 0, v.w, v.h);
		const { cs, ox, oy } = geo();
		for (let r = 0; r < N; r++)
			for (let c = 0; c < N; c++) {
				ctx.fillStyle = (r + c) % 2 ? '#22163d' : '#1b1233';
				ctx.fillRect(ox + c * cs, oy + r * cs, cs, cs);
			}
		const s = Math.max(1, Math.floor(cs / 10));
		ctx.save();
		ctx.beginPath();
		ctx.rect(ox, oy, cs * N, cs * N);
		ctx.clip();
		for (let r = 0; r < N; r++)
			for (let c = 0; c < N; c++) {
				const tl = g[r][c];
				if (!tl) continue;
				const sz = 9 * s;
				const k = tl.pop > 0 ? Math.max(0, 1 - tl.pop / 0.28) : 1;
				if (k <= 0) continue;
				const px = ox + tl.x * cs + (cs - sz) / 2;
				const py = oy + tl.y * cs + (cs - sz) / 2;
				if (tl.pop > 0) {
					ctx.globalAlpha = k;
					const ss = Math.max(1, Math.round(s * (1 + (1 - k))));
					spr(ctx, P[tl.k].rows, P[tl.k].pal, ox + tl.x * cs + (cs - 9 * ss) / 2, oy + tl.y * cs + (cs - 9 * ss) / 2, ss);
					ctx.globalAlpha = 1;
				} else spr(ctx, P[tl.k].rows, P[tl.k].pal, px, py + (sel && sel[0] === r && sel[1] === c ? Math.round(Math.sin(t * 10)) : 0), s);
			}
		ctx.restore();
		// рамки: выбранная и курсор клавиатуры
		if (sel) {
			ctx.strokeStyle = '#e4ff3a';
			ctx.lineWidth = 1;
			ctx.strokeRect(ox + sel[1] * cs + 0.5, oy + sel[0] * cs + 0.5, cs - 1, cs - 1);
		}
		if (document.activeElement === el && !sel) {
			ctx.strokeStyle = 'rgba(62,240,255,.6)';
			ctx.strokeRect(ox + cur[1] * cs + 0.5, oy + cur[0] * cs + 0.5, cs - 1, cs - 1);
		}
		for (let i = parts.length - 1; i >= 0; i--) {
			const p = parts[i];
			p.t -= dt;
			p.vy += 200 * dt;
			p.x += p.vx * dt;
			p.y += p.vy * dt;
			if (p.t <= 0) parts.splice(i, 1);
			else {
				ctx.fillStyle = p.c;
				ctx.fillRect(Math.round(p.x), Math.round(p.y), 2, 2);
			}
		}
		// счёт
		ptext(ctx, `SCORE ${score}`, ox, 6, 18, '#e4ff3a');
		ptext(ctx, `MOVES ${moves}`, ox + cs * N, 6, 18, '#3ef0ff', 'right');
		if (flashT > 0) ptext(ctx, flash, v.w / 2, oy + (cs * N) / 2 - 10, 26, '#ff3ea5', 'center');
		if (phase === 'over') {
			ctx.fillStyle = 'rgba(10,5,20,.82)';
			ctx.fillRect(0, 0, v.w, v.h);
			ptext(ctx, 'NO MOVES LEFT', v.w / 2, 58, 26, '#ff3ea5', 'center');
			ptext(ctx, `SCORE ${score}`, v.w / 2, 86, 30, '#e4ff3a', 'center');
			ptext(ctx, `BEST ${best}`, v.w / 2, 116, 18, '#3ef0ff', 'center');
			ptext(ctx, 'CLICK — PLAY AGAIN', v.w / 2, 146, 18, '#d8dcff', 'center');
		}
	});

	/** перемешать без сброса счёта (когда ходов на поле не осталось) */
	function fresh2() {
		const s0 = score;
		const m0 = moves;
		fresh();
		score = s0;
		moves = m0;
	}
	h.reset = fresh;
}
