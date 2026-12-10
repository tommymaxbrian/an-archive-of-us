<!--
	ГРАФФИТИ (эпизод файла «начало»): ведёшь мышкой или пальцем по стене — как баллончиком.
	Краска ложится облачком точек (разная плотность, разлёт, чуть потёков); внутри скрытого рисунка — яркая,
	мимо — бледный «перепыл». Рисунок проявляется только от движения, сам не дорисовывается.
	Когда закрашено need (content/archive/game.json → start.graffiti) — эпизод засчитан, рисунок «досыхает».
	2026-12-10: фон — фото стены автора (content/media/graffiti.JPG) без рисунка (портрет «WELCOME TO LIMBO» затёрт,
	швы плитки дорисованы — static/media/graffiti/wall.jpg); баллончик проявляет НАСТОЯЩЕЕ фото с портретом (photo.jpg)
	внутри маски reveal.png, а прогресс считается по самому рисунку (stencil.png). В конце фото проявляется целиком.
-->
<script lang="ts">
	import { gameStart } from '../data.ts';
	import { media } from '#lib/utils/media.ts';

	let { ondone }: { ondone: () => void } = $props();
	const G = gameStart.graffiti;

	let wrap = $state<HTMLDivElement>();
	let cv = $state<HTMLCanvasElement>();
	let progress = $state(0);
	let done = $state(false);
	let ready = $state(false);
	// картинки сцены (размер фото 960×1280, маски 480×640 — те же пропорции)
	const SRC = { wall: media('media/graffiti/wall.jpg'), photo: media('media/graffiti/photo.jpg'), reveal: media('media/graffiti/reveal.png'), stencil: media('media/graffiti/stencil.png') };
	const load = (src: string) =>
		new Promise<HTMLImageElement>((ok, no) => {
			const im = new Image();
			im.onload = () => ok(im);
			im.onerror = no;
			im.src = src;
		});

	$effect(() => {
		const c = cv!;
		const box = wrap!;
		const ctx = c.getContext('2d')!;
		let w = 0;
		let h = 0;
		let dpr = 1;
		let mask: Uint8ClampedArray = new Uint8ClampedArray(0);
		/** где рисунок (по нему — прогресс) */
		let art: Uint8ClampedArray = new Uint8ClampedArray(0);
		// слои (быстро даже без видеокарты): ink — где брызнула краска (маска), dust — перепыл мимо, photo — фото с рисунком.
		// На экране: перепыл + фото, вырезанное по маске краски. Склеиваем раз в кадр, а не на каждую каплю.
		const ink = document.createElement('canvas');
		const dust = document.createElement('canvas');
		const photo = document.createElement('canvas');
		const comp = document.createElement('canvas');
		const ic = ink.getContext('2d')!;
		const dc = dust.getContext('2d')!;
		const cc = comp.getContext('2d')!;
		let dirty = false;
		let raf = 0;
		function draw() {
			raf = 0;
			if (!dirty) return;
			dirty = false;
			cc.globalCompositeOperation = 'copy';
			cc.drawImage(ink, 0, 0);
			cc.globalCompositeOperation = 'source-in';
			cc.drawImage(photo, 0, 0);
			ctx.save();
			ctx.setTransform(1, 0, 0, 1, 0, 0);
			ctx.clearRect(0, 0, c.width, c.height);
			ctx.drawImage(dust, 0, 0);
			ctx.drawImage(comp, 0, 0);
			ctx.restore();
		}
		const redraw = () => {
			dirty = true;
			if (!raf) raf = requestAnimationFrame(draw);
		};
		let imgs: { photo: HTMLImageElement; reveal: HTMLImageElement; stencil: HTMLImageElement } | null = null;
		let alive = true;
		/** фото «как фон» (cover): та же раскладка, что у CSS background-size: cover */
		function cover(iw: number, ih: number) {
			const k = Math.max(w / iw, h / ih);
			return { x: (w - iw * k) / 2, y: (h - ih * k) / 2, w: iw * k, h: ih * k };
		}
		function maskOf(im: HTMLImageElement) {
			const m = document.createElement('canvas');
			m.width = w;
			m.height = h;
			const mc = m.getContext('2d', { willReadFrequently: true })!;
			const r = cover(im.naturalWidth, im.naturalHeight);
			mc.drawImage(im, r.x, r.y, r.w, r.h);
			return mc.getImageData(0, 0, w, h).data;
		}
		// точки проверки покрытия (сетка по рисунку) и какие уже закрашены
		let probes: number[] = [];
		let hit: Uint8Array = new Uint8Array(0);
		let covered = 0;
		const STEP = 6;

		function layout() {
			if (!imgs) return;
			const r = box.getBoundingClientRect();
			dpr = Math.min(2, devicePixelRatio || 1);
			w = Math.max(1, Math.round(r.width));
			h = Math.max(1, Math.round(r.height));
			c.width = w * dpr;
			c.height = h * dpr;
			ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
			// маски (чёрно-белые картинки) в размер стены; краска баллончика — настоящее фото с рисунком
			mask = maskOf(imgs.reveal);
			art = maskOf(imgs.stencil);
			for (const cv2 of [ink, dust, photo, comp]) {
				cv2.width = c.width;
				cv2.height = c.height;
			}
			ic.setTransform(dpr, 0, 0, dpr, 0, 0);
			dc.setTransform(dpr, 0, 0, dpr, 0, 0);
			const r2 = cover(imgs.photo.naturalWidth, imgs.photo.naturalHeight);
			photo.getContext('2d')!.drawImage(imgs.photo, r2.x * dpr, r2.y * dpr, r2.w * dpr, r2.h * dpr);
			probes = [];
			for (let y = 0; y < h; y += STEP) for (let x = 0; x < w; x += STEP) if (art[(y * w + x) * 4] > 128) probes.push(y * w + x);
			hit = new Uint8Array(w * h);
			covered = 0;
			progress = 0;
			ctx.clearRect(0, 0, w, h);
		}
		const inMask = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && mask[((y | 0) * w + (x | 0)) * 4] > 128;

		// облачко краски: точек больше в центре, по краю — редкие крупные капли
		function spray(x: number, y: number, speed: number) {
			const r = 22 + Math.min(18, speed * 0.25);
			const n = 60;
			ic.beginPath();
			dc.beginPath();
			for (let i = 0; i < n; i++) {
				const a = Math.random() * Math.PI * 2;
				const d = r * Math.pow(Math.random(), 0.65);
				const px = x + Math.cos(a) * d;
				const py = y + Math.sin(a) * d;
				const s = Math.random() < 0.06 ? 1.8 : 0.6 + Math.random() * 0.9;
				const inside = inMask(px, py);
				// краска — настоящий рисунок с фото (проявляется там, где брызнула); мимо — лёгкий перепыл
				const g = inside ? ic : dc;
				g.moveTo(px + s * 1.6, py);
				g.arc(px, py, s * 1.6, 0, Math.PI * 2);
				if (inside) {
					const k = (py | 0) * w + (px | 0);
					if (!hit[k]) {
						// отметить ближайшие точки проверки
						for (let oy = -STEP; oy <= STEP; oy += STEP)
							for (let ox = -STEP; ox <= STEP; ox += STEP) {
								const qx = Math.round((px + ox) / STEP) * STEP;
								const qy = Math.round((py + oy) / STEP) * STEP;
								const q = qy * w + qx;
								if (qx >= 0 && qy >= 0 && qx < w && qy < h && !hit[q] && art[q * 4] > 128) {
									hit[q] = 1;
									covered++;
								}
							}
					}
				}
			}
			ic.fillStyle = 'rgba(0,0,0,0.85)';
			ic.fill();
			dc.fillStyle = 'rgba(20,20,24,0.08)';
			dc.fill();
			redraw();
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
		// сначала картинки, потом раскладка
		Promise.all([load(SRC.photo), load(SRC.reveal), load(SRC.stencil)])
			.then(([photo, reveal, stencil]) => {
				if (!alive) return;
				imgs = { photo, reveal, stencil };
				layout();
				ready = true;
			})
			.catch(() => {
				/* без картинок стена остаётся пустой — рисовать нечего */
			});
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
			alive = false;
			if (raf) cancelAnimationFrame(raf);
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
	<div class="wall" bind:this={wrap} style="--photo: url({SRC.wall})">
		<canvas bind:this={cv} data-testid="graffiti" aria-label="стена: проведи мышкой или пальцем, чтобы нарисовать граффити" data-progress={progress.toFixed(2)} data-ready={ready}></canvas>
		<!-- нарисовано достаточно — рисунок «досыхает»: фото проявляется целиком -->
		{#if done}<div class="dry" aria-hidden="true" style="--full: url({SRC.photo})"></div>{/if}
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
		/* стена — вертикальное фото 3:4: показываем целиком, без обрезки */
		aspect-ratio: 3 / 4;
		align-self: center;
		max-width: 100%;
		background:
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
		background: var(--full) center / cover;
		animation: dry 2.4s ease-out forwards;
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
