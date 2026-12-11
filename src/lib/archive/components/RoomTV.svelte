<!--
	ТЕЛЕК в панораме комнаты: современный плоский телевизор (просьба автора 2026-12-11 — в пиксельном мультик
	было не разглядеть), мультсцены (src/lib/cartoon) показываются чётко, без фильтров и полос развёртки.
	NEXT — следующая «серия», OFF — обратно в комнату. Список серий — content/archive/room.json.
-->
<script lang="ts">
	import room from '#content/archive/room.json';
	import CartoonScene from '#lib/cartoon/CartoonScene.svelte';
	import { scenes } from '#lib/cartoon/data.ts';
	import { grant, ui } from '../state.svelte.ts';

	// только серии, для которых есть сцена
	const eps = room.tv.episodes.filter((e) => scenes[e.scene]);
	let n = $state(0);
	const ep = $derived(eps[n % eps.length]);
	// короткая «рябь» при переключении канала
	let noise = $state(false);
	let tm: ReturnType<typeof setTimeout> | undefined;
	function next() {
		n = (n + 1) % eps.length;
		noise = true;
		clearTimeout(tm);
		tm = setTimeout(() => (noise = false), 380);
	}
	$effect(() => () => clearTimeout(tm));
	const off = () => (ui.roomApp = '');
	// какие серии она уже видела: все → папка gang bang (content/archive/game.json → folders → tv:all)
	$effect(() => {
		const id = ep.scene;
		if (!ui.tvSeen.includes(id)) ui.tvSeen.push(id);
		if (eps.every((e) => ui.tvSeen.includes(e.scene))) grant('tv:all');
	});
</script>

<div class="room-app" role="dialog" aria-modal="true" aria-label={room.tv.title} data-testid="room-tv">
	<div class="tv">
		<div class="body">
			<div class="screen-box">
				<div class="pic">
					{#key ep.scene}<CartoonScene id={ep.scene} />{/key}
				</div>
				<div class="glare" aria-hidden="true"></div>
				{#if noise}<div class="noise" aria-hidden="true"></div>{/if}
				<div class="osd" aria-live="polite">{ep.title}</div>
			</div>
			<div class="chin"><span class="brand">{room.tv.title}</span><span class="led" aria-hidden="true"></span></div>
		</div>
		<div class="stand" aria-hidden="true"><i></i><b></b></div>
	</div>

	<div class="ctrl">
		<button class="pxbtn" onclick={off}>{room.tv.exit}</button>
		<span class="ep">{n + 1}/{eps.length}</span>
		<button class="pxbtn acc" data-testid="tv-next" onclick={next}>{room.tv.next}</button>
	</div>
</div>

<style>
	.room-app {
		--tv-frame: #0d0d10;
		--tv-acc: #e4ff3a;
		/* fixed, а не absolute: на телефоне стол — длинная прокручиваемая страница, окно должно быть по центру экрана */
		position: fixed;
		inset: 0;
		z-index: 120;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 14px;
		padding: 16px;
		background: rgba(5, 5, 8, 0.72);
		backdrop-filter: blur(3px);
		font-family: var(--font-px);
		color: #f2ead8;
	}
	/* плоский телевизор: тонкая тёмная рамка, экран — почти во всю ширину окна */
	.tv {
		position: relative;
		width: min(1180px, 96vw, calc((100dvh - 150px) * 1.7));
	}
	.body {
		padding: 1.1% 1.1% 0;
		background: linear-gradient(180deg, #232328, var(--tv-frame));
		border-radius: 10px;
		box-shadow:
			0 0 0 1px #3a3a42,
			0 24px 60px rgba(0, 0, 0, 0.6);
	}
	.screen-box {
		position: relative;
		aspect-ratio: 16 / 9;
		background: #000;
		border-radius: 3px;
		overflow: hidden;
	}
	.pic {
		position: absolute;
		inset: 0;
	}
	.pic :global(.cartoon) {
		width: 100%;
		height: 100%;
	}
	/* лёгкий блик стекла — не мешает картинке */
	.glare {
		position: absolute;
		inset: 0;
		pointer-events: none;
		background: linear-gradient(120deg, rgba(255, 255, 255, 0.06) 0 18%, transparent 34%);
	}
	.noise {
		position: absolute;
		inset: 0;
		background: repeating-linear-gradient(0deg, #ddd 0 2px, #222 2px 3px, #888 3px 5px);
		animation: snow 0.12s steps(3) infinite;
	}
	@keyframes snow {
		to {
			background-position: 0 7px;
		}
	}
	.osd {
		position: absolute;
		left: 2.5%;
		top: 3.5%;
		padding: 2px 10px;
		background: rgba(0, 0, 0, 0.45);
		border-radius: 4px;
		color: #fff;
		font-family: var(--font-mono, monospace);
		font-size: clamp(12px, 1.5vw, 16px);
		pointer-events: none;
		animation: osd 4s forwards;
	}
	@keyframes osd {
		0%,
		80% {
			opacity: 1;
		}
		100% {
			opacity: 0;
		}
	}
	.chin {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
		height: clamp(16px, 2.4vw, 26px);
	}
	.brand {
		color: #8b8b95;
		font-family: var(--font-mono, monospace);
		font-size: clamp(9px, 1vw, 12px);
		letter-spacing: 3px;
	}
	.led {
		position: absolute;
		right: 2%;
		width: 5px;
		height: 5px;
		border-radius: 50%;
		background: var(--tv-acc);
		box-shadow: 0 0 6px var(--tv-acc);
	}
	/* ножка-подставка */
	.stand {
		display: flex;
		flex-direction: column;
		align-items: center;
	}
	.stand i {
		width: 8%;
		height: clamp(10px, 2vh, 22px);
		background: linear-gradient(90deg, #1a1a1e, #2c2c33, #1a1a1e);
	}
	.stand b {
		width: 34%;
		height: 6px;
		border-radius: 3px;
		background: #26262c;
		box-shadow: 0 6px 14px rgba(0, 0, 0, 0.5);
	}
	.ctrl {
		display: flex;
		align-items: center;
		gap: 16px;
	}
	.ep {
		font-size: 20px;
		color: #b9b2a2;
	}
	.pxbtn {
		min-height: var(--touch-target, 44px);
		padding: 4px 18px;
		background: #14110c;
		color: #f2ead8;
		border: 3px solid #f2ead8;
		box-shadow: 4px 4px 0 #000;
		font-family: var(--font-px);
		font-size: 22px;
		cursor: pointer;
	}
	.pxbtn.acc {
		color: var(--tv-acc);
		border-color: var(--tv-acc);
	}
	.pxbtn:focus-visible {
		outline: 2px solid #fff;
		outline-offset: 3px;
	}
	@media (hover: hover) {
		.pxbtn:hover {
			transform: translate(-2px, -2px);
			box-shadow: 6px 6px 0 #000;
		}
	}
	:global(:root[data-motion='reduced']) .noise {
		animation: none;
	}
	:global(:root[data-motion='reduced']) .osd {
		animation: none;
	}
</style>
