<!--
	Карточка воспоминания. Сама выбирает вид по типу: фото, видео, голосовое, записка…
	<MemoryCard memory={m} tilt={-2} />
-->
<script lang="ts">
	import type { Memory } from '#lib/config/content.ts';
	import { media, archiveDate } from '#lib/utils/media.ts';
	import { audio } from '#lib/audio/audio.svelte.ts';
	import { reveal } from '#lib/animations/actions.ts';

	interface Props {
		memory: Memory;
		/** Наклон карточки в градусах — для «небрежного» scrapbook-вида */
		tilt?: number;
	}
	let { memory, tilt = 0 }: Props = $props();

	const isImage = $derived(['photo', 'screenshot', 'scan', 'artifact'].includes(memory.type) && !!memory.src);
</script>

<article class="card type-{memory.type}" style="--tilt: {tilt}deg" use:reveal data-memory={memory.id}>
	{#if isImage}
		<figure class="photo">
			<img
				src={media(memory.src!)}
				alt={memory.alt ?? memory.title ?? ''}
				loading="lazy"
				decoding="async"
				width={memory.width}
				height={memory.height}
			/>
		</figure>
	{:else if memory.type === 'video' && memory.src}
		<!-- preload="none": видео начнёт загружаться только по нажатию ▶ -->
		<video controls playsinline preload="none" poster={memory.poster ? media(memory.poster) : undefined}>
			<source src={media(memory.src)} type="video/mp4" />
		</video>
	{:else if (memory.type === 'voice' || memory.type === 'audio') && memory.src}
		<button type="button" class="voice" onclick={() => audio.playVoice(memory.src!)}>
			<span aria-hidden="true">▶</span> play {memory.type === 'voice' ? 'voice message' : 'audio'}
			{#if memory.duration}<span class="muted">· {memory.duration}</span>{/if}
		</button>
	{/if}

	<div class="meta">
		{#if memory.date}<time class="label" datetime={memory.date}>{archiveDate(memory.date)}</time>{/if}
		{#if memory.title}<h3>{memory.title}</h3>{/if}
		{#if memory.text}<p class:hand={memory.handwritten}>{memory.text}</p>{/if}
		{#if memory.caption}<p class="mono muted caption">{memory.caption}</p>{/if}
	</div>
</article>

<style>
	.card {
		background: var(--paper-light);
		color: var(--ink);
		padding: var(--space-3);
		box-shadow: var(--shadow-paper);
		rotate: var(--tilt);
		transition:
			rotate var(--dur-base) var(--ease-paper),
			box-shadow var(--dur-base) var(--ease-out);
	}
	@media (hover: hover) {
		.card:hover {
			rotate: 0deg;
			box-shadow: var(--shadow-lifted);
		}
	}
	.card:focus-within {
		rotate: 0deg;
	}
	.photo {
		margin: 0 0 var(--space-3);
		background: var(--dust);
	}
	.photo img {
		width: 100%;
	}
	video {
		width: 100%;
		margin-bottom: var(--space-3);
		background: var(--forest);
	}
	.voice {
		display: inline-flex;
		gap: var(--space-2);
		align-items: center;
		min-height: var(--touch-target);
		padding: 0 var(--space-4);
		margin-bottom: var(--space-3);
		font-family: var(--font-mono);
		font-size: var(--text-sm);
		background: var(--forest);
		color: var(--paper);
		border: 0;
		border-radius: 999px;
	}
	.meta h3 {
		font-size: var(--text-xl);
		margin: var(--space-1) 0 var(--space-2);
	}
	.meta p {
		font-size: var(--text-base);
		margin-bottom: var(--space-2);
	}
	.meta p.hand {
		font-size: var(--text-xl);
	}
	.caption {
		font-size: var(--text-xs);
		margin: 0;
	}
	.type-note {
		background: #f6eec0;
	}
</style>
