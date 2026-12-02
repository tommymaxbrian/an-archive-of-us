<!--
	Общая «обложка» главы: цвета главы, заголовок, содержимое, навигация.
	Каждая глава может использовать её или полностью свою разметку.

	<ChapterShell slug="beginning">
		…уникальное содержимое главы…
	</ChapterShell>

	Если содержимое не передано, показываются воспоминания из content/memories/<slug>.json.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { getChapter } from '#lib/config/chapters.ts';
	import { getMemories } from '#lib/config/content.ts';
	import { site } from '#lib/config/site.ts';
	import MemoryCard from '#lib/components/cards/MemoryCard.svelte';
	import ChapterPager from '#lib/components/navigation/ChapterPager.svelte';
	import { reveal } from '#lib/animations/actions.ts';

	interface Props {
		slug: string;
		children?: Snippet;
	}
	let { slug, children }: Props = $props();

	const chapter = $derived(getChapter(slug));
	const memories = $derived(getMemories(slug));
	// Небрежные наклоны карточек — одинаковые при каждом открытии
	const tilts = [-2.2, 1.4, -0.8, 2.1, -1.6, 0.9];
</script>

<svelte:head>
	<title>{chapter.title} · {site.title}</title>
</svelte:head>

<main
	class="chapter"
	data-chapter={slug}
	style="--chapter-bg: {chapter.theme.bg}; --chapter-text: {chapter.theme.text}; --chapter-accent: {chapter.theme.accent};"
>
	<div class="container">
		<header class="head">
			<p class="label" use:reveal>chapter {chapter.number}</p>
			<h1 use:reveal={{ delay: 0.1 }}>{chapter.title}</h1>
			<p class="quote" use:reveal={{ delay: 0.2 }}>{chapter.subtitle}</p>
		</header>

		{#if children}
			{@render children()}
		{:else if memories.length}
			<section class="memories" aria-label="Memories">
				{#each memories as m, i (m.id)}
					<MemoryCard memory={m} tilt={tilts[i % tilts.length]} />
				{/each}
			</section>
		{:else}
			<p class="mono empty">[ this drawer is still empty ]</p>
		{/if}

		<ChapterPager {slug} />
	</div>
</main>

<style>
	.chapter {
		min-height: 100vh;
		min-height: 100dvh;
		background: var(--chapter-bg);
		color: var(--chapter-text);
		padding-top: calc(var(--space-9) + env(safe-area-inset-top));
		position: relative;
		isolation: isolate;
	}
	.head {
		display: grid;
		gap: var(--space-3);
		margin-bottom: var(--space-8);
	}
	.head .label {
		color: var(--chapter-accent);
	}
	h1 {
		font-size: var(--text-hero);
	}
	.memories {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 16rem), 1fr));
		gap: var(--space-6);
		align-items: start;
	}
	.empty {
		opacity: 0.7;
	}
</style>
