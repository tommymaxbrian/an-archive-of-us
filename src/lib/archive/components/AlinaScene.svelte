<!--
	ВСТРЕЧА С АЛИНОЙ (точка hannya на карте, D-036): карта гаснет, выезжает рисованная «обложка в духе
	криминальной игры» — девушка и машина. Рисунок СВОЙ (SVG-заглушка), без чужих персонажей, логотипов и ассетов.
	Позже заменить на PNG автора (фото Алины → рисунок). jarvito комментирует. Конец: флаг alina → поездки.
-->
<script lang="ts">
	import { prefersReducedMotion } from '#lib/storage/settings.svelte.ts';
	import { storyTexts as T } from '../story.svelte.ts';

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
		<svg viewBox="0 0 400 300">
			<defs>
				<linearGradient id="al-sky" x1="0" y1="0" x2="0" y2="1">
					<stop offset="0" stop-color="#ff7a3d" />
					<stop offset="1" stop-color="#7b2d6b" />
				</linearGradient>
			</defs>
			<rect width="400" height="300" fill="url(#al-sky)" />
			<circle cx="300" cy="120" r="46" fill="#ffd36b" opacity="0.85" />
			<rect y="200" width="400" height="100" fill="#1c1426" />
			<!-- машина: низкое купе, силуэт -->
			<path d="M40 240 q10-34 60-38 l40-22 h90 q30 4 54 28 l40 6 q14 4 14 18 v12 H40z" fill="#111" stroke="#3ef0ff" stroke-width="2" />
			<circle cx="100" cy="252" r="18" fill="#222" stroke="#3ef0ff" stroke-width="2" />
			<circle cx="276" cy="252" r="18" fill="#222" stroke="#3ef0ff" stroke-width="2" />
			<!-- девушка у машины: силуэт с длинными волосами -->
			<g fill="#0b0710" stroke="#ff3ea5" stroke-width="2">
				<circle cx="340" cy="120" r="16" />
				<path d="M326 118 q-6 30 4 46 M354 118 q6 30 -4 46" fill="none" />
				<path d="M328 138 h24 l8 60 h-40z" />
				<path d="M330 198 l-4 56 h8 l6-50 l6 50 h8 l-4-56z" />
			</g>
		</svg>
		<div class="label">ALINA</div>
		<div class="stub">[рисунок — заглушка · позже фото алины → рисунок]</div>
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
	svg {
		display: block;
		width: 100%;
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
	.stub {
		position: absolute;
		right: 8px;
		bottom: 6px;
		font-size: 11px;
		color: #fff;
		opacity: 0.7;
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
