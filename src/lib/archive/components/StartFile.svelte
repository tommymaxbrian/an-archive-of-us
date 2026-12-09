<!--
	ФАЙЛ «НАЧАЛО» (этап B, D-036): интерактивная последовательность первых воспоминаний —
	яхта → выставка → день рождения → граффити (рисование баллончиком). Не галерея и не карточки:
	кадры по одному «проявляются» поверх чёрного экрана со вспышкой цифровой камеры, накладываются,
	чуть наклонены; таймкод REC; jarvito коротко комментирует строкой терминала.
	Фото — пока ЗАГЛУШКИ макета (content/archive/game.json → start.episodes.photos).
	Конец: событие start:done → первые папки (game.json → folders); после дня рождения — start:birthday (портрет на полку).
-->
<script lang="ts">
	import { gameStart, img } from '../data.ts';
	import { media } from '#lib/utils/media.ts';
	import { grant, ui } from '../state.svelte.ts';
	import { prefersReducedMotion } from '#lib/storage/settings.svelte.ts';
	import Graffiti from './Graffiti.svelte';

	const eps = gameStart.episodes;
	let n = $state(0);
	/** сколько кадров эпизода уже проявилось */
	let shown = $state(0);
	let flash = $state(false);
	const ep = $derived(eps[n]);
	const last = $derived(n === eps.length - 1);
	// наклоны и сдвиги кадров — как разложенные на столе отпечатки
	const lay = [
		{ r: -4, x: -18, y: -6 },
		{ r: 3, x: 16, y: 4 },
		{ r: -1.5, x: 2, y: 12 }
	];

	// кадры эпизода проявляются по одному, каждый — со вспышкой
	$effect(() => {
		const e = ep;
		shown = 0;
		if (e.kind === 'graffiti') return;
		// эпизод с видеорядом (ep.video): кнопка «дальше» доступна сразу, смотреть можно сколько хочется
		if ('video' in e && e.video) {
			shown = e.photos.length;
			return;
		}
		const fast = prefersReducedMotion();
		const timers: ReturnType<typeof setTimeout>[] = [];
		e.photos.forEach((_, i) =>
			timers.push(
				setTimeout(
					() => {
						shown = i + 1;
						if (!fast) {
							flash = true;
							timers.push(setTimeout(() => (flash = false), 140));
						}
					},
					fast ? 0 : 350 + i * 900
				)
			)
		);
		return () => timers.forEach(clearTimeout);
	});

	function next() {
		if (ep.id === 'birthday') grant('start:birthday');
		if (last) {
			ui.mode = 'desk';
			grant('start:done');
			return;
		}
		n++;
	}
	function onkey(e: KeyboardEvent) {
		if (e.key === 'Escape') ui.mode = 'desk';
	}
</script>

<svelte:window onkeydown={onkey} />

<div class="start" role="dialog" aria-modal="true" aria-label="файл начало" data-testid="start-file" data-ep={ep.id}>
	<div class="top px">
		<span class="rec"><span class="dotr" aria-hidden="true"></span>{ep.tc}</span>
		<span class="file">C:\US\начало\{String(n + 1).padStart(2, '0')}_{ep.title}</span>
		<button class="x" aria-label="закрыть файл" onclick={() => (ui.mode = 'desk')}>✕</button>
	</div>

	<div class="stage">
		{#if ep.kind === 'graffiti'}
			<Graffiti ondone={next} />
		{:else if 'video' in ep && ep.video}
			<!-- видеоряд эпизода 4:3 (смонтирован из видео автора) -->
			<!-- svelte-ignore a11y_media_has_caption -->
			<video class="vid" src={media(ep.video as string)} poster={ep.photos[0] ? img(ep.photos[0]) : undefined} controls playsinline preload="metadata" data-testid="start-video"></video>
			<p class="caption px">{ep.caption}</p>
		{:else}
			<div class="prints">
				{#each ep.photos.slice(0, shown) as p, i (ep.id + p + i)}
					{@const l = lay[i % lay.length]}
					<figure class="print" style="--r: {l.r}deg; --x: {l.x}%; --y: {l.y}px; z-index: {i + 1}">
						<img src={img(p)} alt="" />
						<figcaption class="px">IMG_{String(i + 1).padStart(4, '0')} · {ep.title}</figcaption>
					</figure>
				{/each}
			</div>
			<p class="caption px">{ep.caption}</p>
		{/if}
		{#if flash}<div class="flash" aria-hidden="true"></div>{/if}
	</div>

	<div class="bottom">
		<p class="jv"><span class="p">jarvito@system:~$</span> {ep.jv}</p>
		<div class="nav">
			<span class="px dots" aria-hidden="true">{#each eps as e, i (e.id)}<span class:on={i <= n}>■</span>{/each}</span>
			{#if ep.kind !== 'graffiti'}
				<button class="btn-acid" data-testid="start-next" disabled={shown < ep.photos.length} onclick={next}>{last ? 'ГОТОВО ▸' : 'ДАЛЬШЕ ▸'}</button>
			{/if}
		</div>
	</div>
</div>

<style>
	.start {
		--rec: #ff3b30;
		position: fixed;
		inset: 0;
		z-index: 100;
		display: flex;
		flex-direction: column;
		gap: 12px;
		padding: 14px clamp(12px, 3vw, 36px);
		background: #050505;
		color: #e8e8e2;
	}
	.top {
		display: flex;
		align-items: center;
		gap: 16px;
		font-size: 18px;
	}
	.rec {
		display: flex;
		align-items: center;
		gap: 8px;
		color: var(--rec);
	}
	.dotr {
		width: 10px;
		height: 10px;
		border-radius: 50%;
		background: var(--rec);
		animation: blink 1.2s steps(1) infinite;
	}
	.file {
		flex: 1;
		color: #8b8b86;
		overflow: hidden;
		white-space: nowrap;
		text-overflow: ellipsis;
	}
	.x {
		width: 44px;
		height: 44px;
		background: transparent;
		border: 1px solid #333;
		color: inherit;
		font-size: 18px;
	}
	.stage {
		position: relative;
		flex: 1;
		min-height: 0;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
	}
	.prints {
		position: relative;
		width: min(760px, 92%);
		height: min(62vh, 480px);
	}
	.print {
		position: absolute;
		inset: 8% 14%;
		margin: 0;
		padding: 10px 10px 30px;
		background: #f1efe8;
		box-shadow: 0 18px 40px rgb(0 0 0 / 0.6);
		transform: translate(var(--x), var(--y)) rotate(var(--r));
		animation: develop 1.1s ease-out both;
	}
	.vid {
		width: min(100%, 76vh);
		aspect-ratio: 4 / 3;
		background: #000;
		border: 2px solid var(--line, #444);
		box-shadow: 0 10px 30px rgb(0 0 0 / 0.5);
	}
	.print img {
		width: 100%;
		height: 100%;
		object-fit: cover;
		display: block;
		filter: contrast(1.05) saturate(0.85);
	}
	.print figcaption {
		position: absolute;
		left: 12px;
		bottom: 6px;
		font-size: 14px;
		color: #555;
	}
	/* кадр «проявляется»: из засвета в обычный, как старая фотка */
	@keyframes develop {
		from {
			opacity: 0;
			filter: brightness(2.4) blur(3px);
		}
	}
	.caption {
		margin: 10px 0 0;
		font-size: 18px;
		color: #9a9a94;
	}
	.flash {
		position: fixed;
		inset: 0;
		background: #fff;
		opacity: 0.85;
		pointer-events: none;
	}
	.bottom {
		display: flex;
		align-items: flex-end;
		gap: 16px;
		flex-wrap: wrap;
	}
	.jv {
		flex: 1;
		min-width: 240px;
		margin: 0;
		font-family: var(--font-mono);
		font-size: 14px;
		color: #cfd3cc;
	}
	.jv .p {
		color: #7b5cff;
	}
	.nav {
		display: flex;
		align-items: center;
		gap: 14px;
	}
	.dots {
		display: flex;
		gap: 4px;
		font-size: 14px;
		color: #333;
	}
	.dots .on {
		color: #e4ff3a;
	}
	.btn-acid {
		min-height: 44px;
		padding: 0 18px;
		font-size: 18px;
	}
	.btn-acid:disabled {
		opacity: 0.35;
	}
	@keyframes blink {
		50% {
			opacity: 0;
		}
	}
	:global(:root[data-motion='reduced']) .print,
	:global(:root[data-motion='reduced']) .dotr {
		animation: none;
	}
</style>
