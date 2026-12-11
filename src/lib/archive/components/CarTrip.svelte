<!--
	ПОЕЗДКА С АЛИНОЙ (D-036): полноэкранная 3D-дорога (движок road) с «игровым» интерфейсом в духе старых
	криминальных игр: справа сверху — скорость и сколько осталось, слева снизу — круглая мини-карта с маршрутом,
	вверху при старте — название «радиостанции», внизу — реплики Алины субтитрами. Кнопки для телефона, автопилот
	(«рулит Алина»). Приехала → видеоряд поездки (нарезка car_<маршрут>) → рабочий стол. Данные — game.json → drives.
-->
<script lang="ts">
	import { crash, driveSound, drives, fill } from '../data.ts';
	import { audio } from '#lib/audio/audio.svelte.ts';
	import { openCut, ui } from '../state.svelte.ts';
	import type { EngineHandle } from '../engines/helpers.ts';
	import Engine from './Engine.svelte';
	import AlinaArt from './AlinaArt.svelte';

	let { id }: { id: string } = $props();
	const D = $derived(drives.find((d) => d.id === id) ?? drives[0]);

	// звук из машины (настоящий, с видео Алины) — фоном по кругу, пока едем; кассета радио на это время затихает
	$effect(() => {
		const src = driveSound(D.id);
		if (!src) return;
		void audio.playMusic({ id: 'drive:' + D.id, src, title: D.radio }, { loop: true, fadeMs: 2000 });
		return () => audio.stopMusic();
	});

	let h: EngineHandle | null = null;
	let wrap = $state<HTMLDivElement>();
	let mini = $state<HTMLCanvasElement>();
	let hud = $state({ speed: 0, left: 0, total: 1, road: true });
	let arrived = $state(false);
	let auto = $state(false);
	let line = $state('');
	let showRadio = $state(true);
	let road: number[][] = [];
	let goal: number[] = [0, 0];
	let car = { x: 0, z: 0, hd: 0 };

	// события движка: линия дороги, приборы, приезд
	$effect(() => {
		const el = wrap!;
		const onMap = (e: Event) => {
			const d = (e as CustomEvent).detail;
			road = d.pts;
			goal = d.end;
		};
		const onHud = (e: Event) => {
			const d = (e as CustomEvent).detail;
			hud = { speed: d.speed, left: d.left, total: d.total, road: d.road };
			car = { x: d.x, z: d.z, hd: d.hd };
			drawMini();
		};
		const onArr = () => (arrived = true);
		const onHit = (e: Event) => hit((e as CustomEvent).detail.kind);
		el.addEventListener('road:hit', onHit);
		el.addEventListener('road:map', onMap);
		el.addEventListener('road:hud', onHud);
		el.addEventListener('road:arrived', onArr);
		return () => {
			el.removeEventListener('road:map', onMap);
			el.removeEventListener('road:hud', onHud);
			el.removeEventListener('road:arrived', onArr);
			el.removeEventListener('road:hit', onHit);
		};
	});

	// аварии, как в GTA: большая надпись на секунду, счётчик, Алина комментирует вместо своей реплики
	let hits = $state({ ped: 0, car: 0 });
	let boom = $state<{ t: string; n: number } | null>(null);
	let quip = $state('');
	let boomT: ReturnType<typeof setTimeout> | undefined;
	let quipT: ReturnType<typeof setTimeout> | undefined;
	const any = (l: string[]) => l[Math.floor(Math.random() * l.length)];
	function hit(kind: 'car' | 'ped') {
		hits[kind]++;
		boom = { t: any(kind === 'car' ? crash.car : crash.ped), n: Date.now() };
		clearTimeout(boomT);
		boomT = setTimeout(() => (boom = null), 1100);
		if (!quip) {
			quip = any(kind === 'car' ? crash.alinaCar : crash.alinaPed);
			quipT = setTimeout(() => (quip = ''), 3200);
		}
	}
	$effect(() => () => {
		clearTimeout(boomT);
		clearTimeout(quipT);
	});
	// реплики Алины по ходу пути: по доле пройденного; станция радио — первые секунды
	$effect(() => {
		const t = setTimeout(() => (showRadio = false), 4500);
		return () => clearTimeout(t);
	});
	$effect(() => {
		const done = 1 - hud.left / Math.max(1, hud.total);
		const n = D.lines.length;
		const i = arrived ? n - 1 : Math.min(n - 2, Math.floor(done * (n - 1) + 0.05));
		line = D.lines[Math.max(0, i)] ?? '';
	});

	/** мини-карта: дорога вокруг машины, повёрнута по ходу движения (как радар в старых играх) */
	function drawMini() {
		const c = mini;
		if (!c || !road.length) return;
		const g = c.getContext('2d')!;
		const W = c.width;
		const R = W / 2;
		const sc = 0.32;
		g.clearRect(0, 0, W, W);
		g.save();
		g.beginPath();
		g.arc(R, R, R - 2, 0, Math.PI * 2);
		g.clip();
		g.fillStyle = 'rgba(20, 24, 20, 0.85)';
		g.fillRect(0, 0, W, W);
		g.translate(R, R);
		g.rotate(car.hd + Math.PI);
		const P = (x: number, z: number) => [-(x - car.x) * sc, (z - car.z) * sc] as const;
		g.strokeStyle = '#d8d8d0';
		g.lineWidth = 5;
		g.lineJoin = 'round';
		g.beginPath();
		road.forEach(([x, z], i) => {
			const [px, py] = P(x, z);
			if (i) g.lineTo(px, py);
			else g.moveTo(px, py);
		});
		g.stroke();
		// цель: жёлтая метка (на краю, если далеко)
		let [gx, gy] = P(goal[0], goal[1]);
		const gl = Math.hypot(gx, gy);
		if (gl > R - 10) {
			gx = (gx / gl) * (R - 10);
			gy = (gy / gl) * (R - 10);
		}
		g.fillStyle = '#ffd23a';
		g.fillRect(gx - 5, gy - 5, 10, 10);
		g.restore();
		// машина — стрелка в центре
		g.fillStyle = '#ffffff';
		g.beginPath();
		g.moveTo(R, R - 8);
		g.lineTo(R + 6, R + 6);
		g.lineTo(R, R + 2);
		g.lineTo(R - 6, R + 6);
		g.closePath();
		g.fill();
		g.strokeStyle = '#000';
		g.lineWidth = 3;
		g.beginPath();
		g.arc(R, R, R - 2, 0, Math.PI * 2);
		g.stroke();
	}

	function toggleAuto() {
		auto = !auto;
		if (h) (h.ctl ??= {}).auto = auto;
	}
	const press = (k: string, on: boolean) => {
		if (h) (h.ctl ??= {})[k] = on;
	};
	function finish() {
		ui.mode = 'desk';
		openCut('car_' + id, 'desk');
	}
	function onkey(e: KeyboardEvent) {
		if (e.key === 'Escape') ui.mode = 'map';
	}
	const km = (m: number) => (m >= 1000 ? (m / 1000).toFixed(1) + ' KM' : m + ' M');
</script>

<svelte:window onkeydown={onkey} />

<div class="trip" bind:this={wrap} data-testid="car-trip" data-route={id}>
	<Engine kind="road" route={id} label="поездка с алиной: W/S — газ и тормоз, A/D — руль, R — на дорогу" style="position: absolute; inset: 0; width: 100%; height: 100%" onhandle={(x) => (h = x)} />

	{#if showRadio}<div class="radio-name">{D.radio}</div>{/if}

	<div class="hud">
		<div class="spd">{hud.speed}<small>KM/H</small></div>
		<div class="left">{D.dest} · {km(hud.left)}</div>
		{#if !hud.road}<div class="off">OFF ROAD</div>{/if}
		{#if hits.ped || hits.car}<div class="off stat" data-testid="trip-hits">{fill(crash.stat, { p: hits.ped, c: hits.car })}</div>{/if}
	</div>
	{#key boom?.n}{#if boom}<div class="boom" aria-hidden="true">{boom.t}</div>{/if}{/key}

	<canvas class="mini" bind:this={mini} width="150" height="150" aria-hidden="true"></canvas>

	{#if quip || line}
		<!-- реплика с портретом, как звонок в старых играх -->
		<div class="sub" aria-live="polite"><span class="face"><AlinaArt crop="head" /></span><span>{quip || line}</span></div>
	{/if}

	<div class="top">
		<button class="g" onclick={() => (ui.mode = 'map')}>← КАРТА</button>
		<button class="g" class:on={auto} aria-pressed={auto} data-testid="trip-auto" onclick={toggleAuto}>{auto ? 'РУЛИТ АЛИНА ✓' : 'ПУСТЬ РУЛИТ АЛИНА'}</button>
		<button class="g" onclick={() => h?.reset?.()}>↺ НА ДОРОГУ</button>
	</div>

	<!-- кнопки для телефона (на компьютере — клавиши) -->
	<div class="pad" aria-label="управление машиной">
		<div>
			<button aria-label="влево" onpointerdown={() => press('l', true)} onpointerup={() => press('l', false)} onpointerleave={() => press('l', false)}>◀</button>
			<button aria-label="вправо" onpointerdown={() => press('r', true)} onpointerup={() => press('r', false)} onpointerleave={() => press('r', false)}>▶</button>
		</div>
		<div>
			<button aria-label="тормоз" onpointerdown={() => press('brk', true)} onpointerup={() => press('brk', false)} onpointerleave={() => press('brk', false)}>▼</button>
			<button class="gas" aria-label="газ" onpointerdown={() => press('gas', true)} onpointerup={() => press('gas', false)} onpointerleave={() => press('gas', false)}>▲</button>
		</div>
	</div>

	<div class="hint">W/S — газ/тормоз · A/D — руль · R — на дорогу · кликни по сцене, чтобы рулить</div>

	{#if arrived}
		<div class="done" data-testid="trip-arrived">
			<div class="mt">MISSION PASSED</div>
			<div class="ms">{D.title} · приехали</div>
			<button class="go" data-testid="trip-next" onclick={finish}>ДАЛЬШЕ ▸ ВИДЕО</button>
		</div>
	{/if}
</div>

<style>
	.trip {
		--g-yel: #ffd23a;
		--g-pink: #ff5fa8;
		--g-ink: #0a0a0a;
		position: fixed;
		inset: 0;
		z-index: 105;
		background: #000;
		overflow: hidden;
		font-family: 'Arial Black', 'Arial', sans-serif;
		color: #fff;
	}
	/* надписи «как в игре»: жирные, с чёрной обводкой */
	.radio-name,
	.spd,
	.left,
	.off,
	.mt,
	.ms {
		text-shadow:
			2px 2px 0 var(--g-ink),
			-2px -2px 0 var(--g-ink),
			2px -2px 0 var(--g-ink),
			-2px 2px 0 var(--g-ink);
	}
	.radio-name {
		position: absolute;
		top: 64px;
		left: 50%;
		transform: translateX(-50%);
		font-size: clamp(18px, 3vw, 30px);
		color: var(--g-pink);
		letter-spacing: 1px;
		animation: in 0.5s ease-out;
	}
	@keyframes in {
		from {
			opacity: 0;
			transform: translate(-50%, -10px);
		}
	}
	.hud {
		position: absolute;
		top: 14px;
		right: 18px;
		text-align: right;
	}
	.spd {
		font-size: clamp(34px, 5vw, 54px);
		line-height: 1;
		color: var(--g-yel);
	}
	.spd small {
		font-size: 0.35em;
		margin-left: 4px;
	}
	.left {
		font-size: 18px;
		margin-top: 4px;
	}
	.off {
		color: var(--g-pink);
		font-size: 16px;
		margin-top: 2px;
	}
	.stat {
		color: var(--g-yel);
	}
	/* «БАМ!» по центру, как в старых криминальных играх: вылетает и гаснет */
	.boom {
		position: absolute;
		left: 50%;
		top: 32%;
		translate: -50% 0;
		z-index: 6;
		pointer-events: none;
		font-size: clamp(36px, 7vw, 84px);
		color: var(--g-yel);
		-webkit-text-stroke: 3px #000;
		paint-order: stroke fill;
		white-space: nowrap;
		animation: boom 1.1s ease-out forwards;
	}
	@keyframes boom {
		0% { scale: 0.4; opacity: 0; rotate: -8deg; }
		15% { scale: 1.15; opacity: 1; rotate: 3deg; }
		70% { scale: 1; opacity: 1; rotate: 0deg; }
		100% { scale: 1; opacity: 0; }
	}
	:global(:root[data-motion='reduced']) .boom {
		animation: none;
	}
	.mini {
		position: absolute;
		left: 16px;
		bottom: 16px;
		width: 150px;
		height: 150px;
	}
	.sub {
		position: absolute;
		left: 50%;
		bottom: 22px;
		transform: translateX(-50%);
		max-width: min(640px, 70vw);
		padding: 6px 12px;
		background: rgb(0 0 0 / 0.55);
		font-family: var(--font-mono);
		font-size: 16px;
		text-align: left;
		display: flex;
		align-items: center;
		gap: 10px;
	}
	.face {
		flex: none;
		width: 52px;
		height: 52px;
		border: 2px solid #fff;
		background: #ff8a5e;
		overflow: hidden;
	}
	.top {
		position: absolute;
		top: 12px;
		left: 14px;
		display: flex;
		gap: 8px;
		flex-wrap: wrap;
		max-width: 52vw;
	}
	.g {
		min-height: 44px;
		padding: 0 12px;
		background: rgb(0 0 0 / 0.6);
		border: 2px solid #fff;
		color: #fff;
		font: inherit;
		font-size: 13px;
	}
	.g.on {
		background: var(--g-yel);
		color: #000;
	}
	.pad {
		position: absolute;
		right: 16px;
		bottom: 16px;
		display: none;
		flex-direction: column;
		gap: 8px;
	}
	.pad div {
		display: flex;
		gap: 8px;
	}
	.pad button {
		width: 60px;
		height: 60px;
		background: rgb(0 0 0 / 0.5);
		border: 2px solid #fff;
		color: #fff;
		font-size: 22px;
		touch-action: none;
	}
	.pad .gas {
		border-color: var(--g-yel);
		color: var(--g-yel);
	}
	.hint {
		position: absolute;
		right: 18px;
		bottom: 14px;
		font-family: var(--font-mono);
		font-size: 12px;
		color: rgb(255 255 255 / 0.7);
	}
	@media (hover: none), (max-width: 760px) {
		.pad {
			display: flex;
		}
		.hint {
			display: none;
		}
		.sub {
			bottom: 180px;
			font-size: 14px;
		}
		.mini {
			width: 110px;
			height: 110px;
		}
		.top {
			flex-direction: column;
			align-items: flex-start;
			gap: 6px;
		}
		.g {
			min-height: 44px;
			font-size: 11px;
			padding: 0 8px;
		}
		.hud {
			top: 10px;
			right: 10px;
		}
		.left {
			font-size: 13px;
		}
		.radio-name {
			top: 150px;
		}
	}
	.done {
		position: absolute;
		inset: 0;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 10px;
		background: rgb(0 0 0 / 0.35);
	}
	.mt {
		font-size: clamp(36px, 7vw, 72px);
		color: var(--g-yel);
		letter-spacing: 2px;
	}
	.ms {
		font-size: 22px;
	}
	.go {
		margin-top: 12px;
		min-height: 48px;
		padding: 0 22px;
		background: var(--g-yel);
		border: 3px solid #000;
		font: inherit;
		font-size: 18px;
	}
	:global(:root[data-motion='reduced']) .radio-name {
		animation: none;
	}
</style>
