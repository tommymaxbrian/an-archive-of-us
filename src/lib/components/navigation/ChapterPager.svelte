<!-- Кнопки «предыдущая / следующая глава» внизу главы -->
<script lang="ts">
	import { chapters, getNeighbours } from '#lib/config/chapters.ts';
	import { progress } from '#lib/easter-eggs/engine.svelte.ts';
	import { chapterLink, link } from '#lib/utils/links.ts';

	let { slug }: { slug: string } = $props();

	const visible = $derived(chapters.filter((c) => !c.hidden || progress.unlockedChapters.includes(c.slug)));
	const n = $derived(getNeighbours(slug, visible));
</script>

<nav class="pager" aria-label="Chapter navigation">
	{#if n.prev}
		<a href={chapterLink(n.prev.slug)} rel="prev"><span class="label">← {n.prev.number}</span>{n.prev.title}</a>
	{:else}
		<a href={link('/archive/')}><span class="label">←</span>archive map</a>
	{/if}
	{#if n.next}
		<a href={chapterLink(n.next.slug)} rel="next" class="next"><span class="label">{n.next.number} →</span>{n.next.title}</a>
	{:else}
		<a href={link('/archive/')} class="next"><span class="label">→</span>archive map</a>
	{/if}
</nav>

<style>
	.pager {
		display: flex;
		justify-content: space-between;
		gap: var(--space-4);
		padding-block: var(--space-7);
		border-top: 1px dashed currentColor;
		margin-top: var(--space-8);
	}
	a {
		display: grid;
		gap: var(--space-1);
		min-height: var(--touch-target);
		text-decoration: none;
		font-size: var(--text-xl);
	}
	.next {
		text-align: right;
	}
	.label {
		color: var(--chapter-accent);
	}
</style>
