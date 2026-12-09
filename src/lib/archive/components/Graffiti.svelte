<!--
	ГРАФФИТИ (эпизод файла «начало»): ведёшь мышкой или пальцем по стене — как баллончиком.
	Краска ложится облачком точек (разная плотность, разлёт, чуть потёков); внутри скрытого рисунка — яркая,
	мимо — бледный «перепыл». Рисунок проявляется только от движения, сам не дорисовывается.
	Когда закрашено need (content/archive/game.json → start.graffiti) — эпизод засчитан, рисунок «досыхает».
	Рисунок пока — текст-маска (US · VLC); позже можно заменить картинкой автора.
-->
<script lang="ts">
	import { gameStart, img } from '../data.ts';

	let { ondone }: { ondone: () => void } = $props();
	const G = gameStart.graffiti;

	let wrap = $state<HTMLDivElement>();
	let cv = $state<HTMLCanvasElement>();
	let progress = $state(0);
	let done = $state(false);

	$effect(() => {
		const c = cv!;
		const box = wrap!;
		const ctx = c.getContext('2d')!;
		let w = 0;
		let h = 0;
		let mask: Uint8ClampedArray = new Uint8ClampedArray(0);
		// точки проверки покрытия (сетка по рисунку) и какие уже закрашены
		let probes: number[] = [];
		let hit: Uint8Array = new Uint8Array(0);
		let covered = 0;
		const STEP = 6;

		function layout() {
			const r = box.getBoundingClientRect();
			const dpr = Math.min(2, devicePixelRatio || 1);
			w = Math.max(1, Math.round(r.width));
			h = Math.max(1, Math.round(r.height));
			c.width = w * dpr;
			c.height = h * dpr;
			ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
			// маска рисунка во «внутреннем» холсте того же размера
			const m = document.createElement('canvas');
			m.width = w;
			m.height = h;
			const mc = m.getContext('2d')!;
			mc.fillStyle = '#fff';
			mc.textAlign = 'center';
			mc.textBaseline = 'middle';
			const big = Math.min(w * 0.42, h * 0.62);
			mc.font = `900 ${big}px "Doto", "Arial Black", sans-serif`;
			mc.fillText(G.text, w / 2, h * 0.44);
			mc.font = `700 ${big * 0.2}px "IBM Plex Mono", monospace`;
			mc.fillText(G.sub, w / 2, h * 0.44 + big * 0.62);
			mask = mc.getImageData(0, 0, w, h).data;
			probes = [];
			for (let y = 0; y < h; y += STEP) for (let x = 0; x < w; x += STEP) if (mask[(y * w + x) * 4 + 3] > 128) probes.push(y * w + x);
			hit = new Uint8Array(w * h);
			covered = 0;
			progress = 0;
			ctx.clearRect(0, 0, w, h);
		}
		const inMask = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && mask[((y | 0) * w + (x | 0)) * 4 + 3] > 128;

		// облачко краски: точек больше в центре, по краю — редкие крупные капли
		function spray(x: number, y: number, speed: number) {
			const r = 22 + Math.min(18, speed * 0.25);
			const n = 70;
			for (let i = 0; i < n; i++) {
				const a = Math.random() * Math.PI * 2;
				const d = r * Math.pow(Math.random(), 0.65);
				const px = x + Math.cos(a) * d;
				const py = y + Math.sin(a) * d;
				const s = Math.random() < 0.06 ? 1.8 : 0.6 + Math.random() * 0.9;
				if (inMask(px, py)) {
					// цвет рисунка — переход кислотный → розовый по высоте
					const t = py / h;
					ctx.fillStyle = t < 0.45 ? `rgba(228,255,58,${0.55 + Math.random() * 0.4})` : `rgba(255,62,165,${0.55 + Math.random() * 0.4})`;
					const k = (py | 0) * w + (px | 0);
					if (!hit[k]) {
						// отметить ближайшие точки проверки
						for (let oy = -STEP; oy <= STEP; oy += STEP)
							for (let ox = -STEP; ox <= STEP; ox += STEP) {
								const qx = Math.round((px + ox) / STEP) * STEP;
								const qy = Math.round((py + oy) / STEP) * STEP;
								const q = qy * w + qx;
								if (qx >= 0 && qy >= 0 && qx < w && qy < h && !hit[q] && mask[q * 4 + 3] > 128) {
									hit[q] = 1;
									covered++;
								}
							}
					}
				} else ctx.fillStyle = `rgba(190,190,200,${0.04 + Math.random() * 0.06})`; // перепыл мимо рисунка
				ctx.beginPath();
				ctx.arc(px, py, s, 0, Math.PI * 2);
				ctx.fill();
			}
			// иногда — потёк вниз
			if (inMask(x, y) && Math.random() < 0.025) {
				ctx.fillStyle = 'rgba(255,62,165,0.5)';
				ctx.fillRect(x, y, 1.6, 10 + Math.random() * 24);
			}
			progress = probes.length ? Math.min(1, covered / probes.length) : 0;
			if (!done && progress >= G.need) done = true;
		}

		let down = false;
		let lx = 0;
		let ly = 0;
		const pos = (e: PointerEvent) => {
			const r = c.getBoundingClientRect();
			return [e.clientX - r.left, e.clientY - r.top] as const;
		};
		const pd = (e: PointerEvent) => {
			down = true;
			c.setPointerCapture(e.pointerId);
			[lx, ly] = pos(e);
			spray(lx, ly, 0);
		};
		const pm = (e: PointerEvent) => {
			// мышью рисуем и просто ведя по стене (как в ТЗ), пальцем — касанием
			if (!down && e.pointerType !== 'mouse') return;
			const [x, y] = pos(e);
			const dist = Math.hypot(x - lx, y - ly);
			// по пути — несколько облачков, чтобы линия была сплошной
			const steps = Math.max(1, Math.floor(dist / 10));
			for (let i = 1; i <= steps; i++) spray(lx + ((x - lx) * i) / steps, ly + ((y - ly) * i) / steps, dist);
			lx = x;
			ly = y;
		};
		const pu = () => (down = false);
		const enter = (e: PointerEvent) => ([lx, ly] = pos(e));
		layout();
		const ro = new ResizeObserver(() => {
			if (Math.abs(box.clientWidth - w) > 40 || Math.abs(box.clientHeight - h) > 40) layout();
		});
		ro.observe(box);
		c.addEventListener('pointerdown', pd);
		c.addEventListener('pointermove', pm);
		c.addEventListener('pointerup', pu);
		c.addEventListener('pointercancel', pu);
		c.addEventListener('pointerenter', enter);
		return () => {
			ro.disconnect();
			c.removeEventListener('pointerdown', pd);
			c.removeEventListener('pointermove', pm);
			c.removeEventListener('pointerup', pu);
			c.removeEventListener('pointercancel', pu);
			c.removeEventListener('pointerenter', enter);
		};
	});
</script>

<div class="gwrap">
	<div class="wall" bind:this={wrap} style="--photo: url({img('wires')})">
		<canvas bind:this={cv} data-testid="graffiti" aria-label="стена: проведи мышкой или пальцем, чтобы нарисовать граффити" data-progress={progress.toFixed(2)}></canvas>
		{#if done}<div class="dry" aria-hidden="true"></div>{/if}
	</div>
	<div class="bar px">
		<span>SPRAY</span>
		<span class="meter" aria-hidden="true"><span style="width: {Math.round((progress / G.need) * 100)}%"></span></span>
		<span>{Math.min(100, Math.round((progress / G.need) * 100))}%</span>
		{#if done}<button class="btn-acid" data-testid="graffiti-done" onclick={ondone}>ГОТОВО ▸</button>{/if}
	</div>
</div>

<style>
	.gwrap {
		--wall-a: #2a2622;
		--wall-b: #1d1a17;
		display: flex;
		flex-direction: column;
		gap: 10px;
		width: 100%;
		height: 100%;
	}
	/* стена: кирпичная кладка из градиентов + тусклое фото-подложка */
	.wall {
		position: relative;
		flex: 1;
		min-height: 220px;
		background:
			linear-gradient(rgb(0 0 0 / 0.55), rgb(0 0 0 / 0.55)),
			repeating-linear-gradient(0deg, transparent 0 30px, rgb(0 0 0 / 0.5) 30px 32px),
			repeating-linear-gradient(90deg, transparent 0 62px, rgb(0 0 0 / 0.35) 62px 64px),
			var(--photo) center / cover,
			linear-gradient(var(--wall-a), var(--wall-b));
		border: 1px solid var(--line);
		overflow: hidden;
	}
	canvas {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		touch-action: none;
		cursor: crosshair;
	}
	.dry {
		position: absolute;
		inset: 0;
		pointer-events: none;
		background: radial-gradient(ellipse at center, rgb(228 255 58 / 0.12), transparent 60%);
		animation: dry 1.4s ease-out forwards;
	}
	@keyframes dry {
		from {
			opacity: 0;
		}
	}
	.bar {
		display: flex;
		align-items: center;
		gap: 12px;
		font-size: 18px;
		color: var(--dim);
	}
	.meter {
		flex: 1;
		height: 6px;
		border: 1px solid var(--line);
	}
	.meter span {
		display: block;
		height: 100%;
		max-width: 100%;
		background: #e4ff3a;
	}
	.btn-acid {
		min-height: 44px;
	}
</style>
