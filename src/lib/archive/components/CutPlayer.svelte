<!--
	ВИДЕОНАРЕЗКА точки карты (и вайб-видео чилла) — D-036. Награда только за просмотр ДО КОНЦА:
	настоящее видео (cuts.<id>.src в content/archive/game.json) — по событию ended; пока видео нет — ЗАГЛУШКА
	в стиле VHS с таймером на sec секунд. После конца — «дальше» → рабочий стол → награды (endCut в state).
	✕ — выйти без награды (вернуться туда, откуда открыли).
-->
<script lang="ts">
	import { cuts } from '../data.ts';
	import { endCut, leaveCut } from '../state.svelte.ts';
	import { media } from '#lib/utils/media.ts';
	import SideJarvito from './SideJarvito.svelte';
	import explainTalk from '#content/jarvito/explain.json';
	import { markSaid, wasSaid } from '#lib/jarvito/memory.svelte.ts';

	// первое видео — jarvito сбоку объясняет правило «досмотреть до конца»
	let jline = $state<{ t: string; n: number } | null>(null);
	$effect(() => {
		if (wasSaid('ex:cut')) return;
		markSaid('ex:cut');
		jline = { t: explainTalk.cut.t, n: 1 };
	});

	let { id }: { id: string } = $props();
	const def = $derived(cuts[id]);
	let t = $state(0);
	let ended = $state(false);

	// заглушка: «плёнка» идёт sec секунд
	$effect(() => {
		if (def.src) return;
		t = 0;
		ended = false;
		const start = performance.now();
		const iv = setInterval(() => {
			t = Math.min(def.sec, (performance.now() - start) / 1000);
			if (t >= def.sec) {
				ended = true;
				clearInterval(iv);
			}
		}, 100);
		return () => clearInterval(iv);
	});
	const tc = (s: number) => `00:00:${String(Math.floor(s)).padStart(2, '0')}`;
	function onkey(e: KeyboardEvent) {
		if (e.key === 'Escape') leaveCut();
	}
</script>

<svelte:window onkeydown={onkey} />

<div class="cut" role="dialog" aria-modal="true" aria-label="видеонарезка {def.title}" data-testid="cut" data-cut={id}>
	<div class="screen">
		{#if def.src}
			<!-- svelte-ignore a11y_media_has_caption -->
			<video src={media(def.src)} controls playsinline autoplay preload="auto" onended={() => (ended = true)}></video>
		{:else}
			<div class="stub">
				<div class="noise" aria-hidden="true"></div>
				<div class="px play">▶ PLAY</div>
				<div class="dot ttl">{def.title}</div>
				<div class="px sub">ВИДЕОНАРЕЗКА · ЗАГЛУШКА</div>
				<div class="px note">{def.note}</div>
				<div class="px tc">{tc(t)} / {tc(def.sec)}</div>
				<div class="line" aria-hidden="true"><span style="width: {(t / def.sec) * 100}%"></span></div>
			</div>
		{/if}
	</div>
	{#if jline}<SideJarvito line={jline} testid="cut-jarvito" />{/if}
	<div class="ctrl">
		<button class="btn-line" onclick={leaveCut}>✕ ВЫЙТИ</button>
		<span class="px hint">{ended ? 'досмотрено' : 'досмотри до конца — потом награды'}</span>
		<button class="btn-acid" data-testid="cut-done" disabled={!ended} onclick={endCut}>ДАЛЬШЕ ▸</button>
	</div>
</div>

<style>
	.cut {
		--vhs: #3ef0ff;
		position: fixed;
		inset: 0;
		z-index: 110;
		display: flex;
		flex-direction: column;
		gap: 12px;
		padding: clamp(10px, 3vw, 28px);
		background: #000;
		color: #e8e8e2;
	}
	.screen {
		position: relative;
		flex: 1;
		min-height: 0;
		display: grid;
		place-items: center;
		border: 1px solid #222;
		overflow: hidden;
	}
	video {
		width: 100%;
		height: 100%;
		object-fit: contain;
		background: #000;
	}
	.stub {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 10px;
		text-align: center;
		padding: 20px;
	}
	.noise {
		position: fixed;
		inset: 0;
		opacity: 0.07;
		background: repeating-linear-gradient(0deg, #fff 0 1px, transparent 1px 3px);
		pointer-events: none;
		animation: roll 0.6s steps(6) infinite;
	}
	@keyframes roll {
		to {
			transform: translateY(6px);
		}
	}
	.play {
		align-self: flex-start;
		color: var(--vhs);
		font-size: 22px;
	}
	.ttl {
		font-size: clamp(36px, 7vw, 80px);
		letter-spacing: 2px;
	}
	.sub {
		font-size: 20px;
		color: #e4ff3a;
	}
	.note {
		font-size: 17px;
		color: #8b8b86;
		max-width: 520px;
	}
	.tc {
		font-size: 20px;
		color: var(--vhs);
	}
	.line {
		width: min(420px, 80vw);
		height: 4px;
		background: #222;
	}
	.line span {
		display: block;
		height: 100%;
		background: var(--vhs);
	}
	.ctrl {
		display: flex;
		align-items: center;
		gap: 14px;
	}
	.hint {
		flex: 1;
		text-align: center;
		color: #8b8b86;
		font-size: 17px;
	}
	.ctrl button {
		min-height: 44px;
		padding: 0 16px;
		font-size: 18px;
	}
	.btn-acid:disabled {
		opacity: 0.35;
	}
	:global(:root[data-motion='reduced']) .noise {
		animation: none;
	}
</style>
