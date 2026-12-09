<!--
	ВСТРЕЧА С АЛИНОЙ (точка hannya на карте, D-036): карта гаснет, выезжает рисованная «обложка в духе
	криминальной игры» — Алина у своей тёмной киа (AlinaArt.svelte, нарисовано по фото автора), без чужих персонажей и ассетов.
	 jarvito комментирует. Конец: флаг alina → поездки.
-->
<script lang="ts">
	import { prefersReducedMotion } from '#lib/storage/settings.svelte.ts';
	import { storyTexts as T } from '../story.svelte.ts';
	import AlinaArt from './AlinaArt.svelte';

	let { ondone }: { ondone: () => void } = $props();
	let n = $state(0);

	$effect(() => {
		const fast = prefersReducedMotion();
		const timers = T.alina.map((_, i) => setTimeout(() => (n = i + 1), fast ? 0 : 900 + i * 1900));
		return () => timers.forEach(clearTimeout);
	});
</script>

<div class="alina" role="dialog" aria-modal="true" aria-label="алина" data-testid="alina">
	<div class="art" aria-hidden="true">
		<AlinaArt />
		<div class="label">ALINA</div>
	</div>
	<div class="jv">
		{#each T.alina.slice(0, n) as l, i (i)}<p><span class="p">jarvito@system:~$</span> {l}</p>{/each}
		{#if n >= T.alina.length}<button class="btn-acid" data-testid="alina-done" onclick={ondone}>ПОЕХАЛИ ▸</button>{/if}
	</div>
</div>

<style>
	.alina {
		position: absolute;
		inset: 0;
		z-index: 40;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 16px;
		padding: 16px;
		background: rgb(0 0 0 / 0.78);
	}
	.art {
		position: relative;
		width: min(560px, 92vw);
		border: 4px solid #fff;
		box-shadow: 10px 10px 0 #000;
		transform: rotate(-2deg);
		animation: slide 0.6s ease-out both;
	}
	@keyframes slide {
		from {
			transform: translateX(-60px) rotate(-6deg);
			opacity: 0;
		}
	}
	.art :global(svg) {
		aspect-ratio: 4 / 3;
	}
	.label {
		position: absolute;
		left: 14px;
		top: 8px;
		font: 900 italic 44px/1 'Arial Black', sans-serif;
		color: #fff;
		-webkit-text-stroke: 2px #000;
		letter-spacing: 2px;
	}
	.jv {
		width: min(560px, 92vw);
		font-family: var(--font-mono);
		font-size: 15px;
		color: #e8e8e2;
	}
	.jv p {
		margin: 6px 0;
	}
	.p {
		color: #7b5cff;
	}
	.btn-acid {
		margin-top: 8px;
		min-height: 44px;
		padding: 0 18px;
	}
	:global(:root[data-motion='reduced']) .art {
		animation: none;
	}
</style>
