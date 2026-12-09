<!--
	ТЕЛЕК в панораме комнаты: пиксельный телевизор, на экране по кругу идут мультсцены (src/lib/cartoon).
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
	<!-- телевизор «как настоящий старый» (D-036): деревянный корпус, выпуклый кинескоп, картинка чёткая, без пикселизации -->

	<div class="tv">
		<div class="ant" aria-hidden="true"><i></i><i></i></div>
		<div class="body">
			<div class="screen-box">
				<div class="pic">
					{#key ep.scene}<CartoonScene id={ep.scene} />{/key}
				</div>
				<div class="scan" aria-hidden="true"></div>
				{#if noise}<div class="noise" aria-hidden="true"></div>{/if}
				<div class="osd" aria-live="polite">{ep.title}</div>
			</div>
			<div class="panel">
				<span class="brand">{room.tv.title}</span>
				<span class="knob" aria-hidden="true"></span><span class="knob" aria-hidden="true"></span>
			</div>
		</div>
		<div class="legs" aria-hidden="true"><i></i><i></i></div>
	</div>

	<div class="ctrl">
		<button class="pxbtn" onclick={off}>{room.tv.exit}</button>
		<span class="ep">{n + 1}/{eps.length}</span>
		<button class="pxbtn acc" data-testid="tv-next" onclick={next}>{room.tv.next}</button>
	</div>
</div>

<style>
	.room-app {
		--tv-shell: #b9a27a;
		--tv-shell-d: #7c6849;
		--tv-ink: #1b140c;
		--tv-acc: #e4ff3a;
		position: absolute;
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
	.tv {
		position: relative;
		width: min(860px, 94vw, calc((100dvh - 150px) * 1.42));
	}
	/* антенна-рожки */
	.ant {
		position: absolute;
		left: 50%;
		bottom: 100%;
		width: 0;
		height: 0;
	}
	.ant i {
		position: absolute;
		bottom: 0;
		width: 6px;
		height: min(70px, 9vh);
		background: var(--tv-ink);
		transform-origin: bottom center;
	}
	.ant i:first-child {
		transform: rotate(-32deg);
	}
	.ant i:last-child {
		transform: rotate(28deg);
	}
	/* корпус со «ступенчатыми» пиксельными углами */
	.body {
		display: grid;
		grid-template-columns: 1fr auto;
		gap: 3%;
		padding: 3.2%;
		border-radius: 22px;
		background:
			repeating-linear-gradient(92deg, rgb(0 0 0 / 0.06) 0 3px, transparent 3px 11px),
			linear-gradient(160deg, #8a5a34, #5b371d 60%, #43280f);
		box-shadow:
			inset 0 2px 0 rgb(255 255 255 / 0.18),
			inset 0 -6px 12px rgb(0 0 0 / 0.45),
			0 24px 50px rgb(0 0 0 / 0.6);
	}
	.screen-box {
		position: relative;
		aspect-ratio: 16 / 9;
		background: #000;
		border-radius: 18px / 26px;
		box-shadow:
			0 0 0 8px #1a1410,
			0 0 0 11px #3a2a1c,
			inset 0 0 40px rgb(0 0 0 / 0.8);
		overflow: hidden;
	}
	.pic {
		position: absolute;
		inset: 0;
		filter: saturate(1.1) contrast(1.05);
	}
	.pic :global(.cartoon) {
		width: 100%;
		height: 100%;
	}
	.scan {
		position: absolute;
		inset: 0;
		pointer-events: none;
		background:
			radial-gradient(ellipse at 30% 20%, rgb(255 255 255 / 0.12), transparent 40%),
			repeating-linear-gradient(0deg, rgba(0, 0, 0, 0.1) 0 1px, transparent 1px 3px),
			radial-gradient(ellipse at center, transparent 60%, rgba(0, 0, 0, 0.6) 100%);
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
		left: 3%;
		top: 4%;
		color: var(--tv-acc);
		font-size: clamp(14px, 2.4vw, 24px);
		text-shadow: 2px 2px 0 #000;
		pointer-events: none;
	}
	.panel {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: flex-end;
		gap: 14px;
		width: clamp(54px, 11vw, 96px);
	}
	.brand {
		writing-mode: vertical-rl;
		color: var(--tv-ink);
		font-size: clamp(12px, 1.6vw, 17px);
		letter-spacing: 2px;
		margin-bottom: auto;
	}
	.knob {
		width: 60%;
		aspect-ratio: 1;
		background: var(--tv-ink);
		box-shadow: inset 4px 4px 0 #4a3b28;
	}
	.legs {
		display: flex;
		justify-content: space-between;
		padding: 0 14%;
	}
	.legs i {
		width: 16px;
		height: 18px;
		background: var(--tv-ink);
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
	/* телефон в портрете: ручки сбоку прячем — экрану нужна вся ширина */
	@media (max-width: 560px) {
		.body {
			grid-template-columns: 1fr;
		}
		.panel {
			display: none;
		}
	}
</style>
