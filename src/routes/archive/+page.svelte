<!--
	КАРТА АРХИВА — основное пространство после «ENTER THE ARCHIVE».
	Временный вариант: папки глав на «рабочем столе». Позже станет полноценной сценой.
-->
<script lang="ts">
	import { chapters } from '#lib/config/chapters.ts';
	import { progress } from '#lib/easter-eggs/engine.svelte.ts';
	import { chapterLink } from '#lib/utils/links.ts';
	import { site } from '#lib/config/site.ts';
	import { reveal } from '#lib/animations/actions.ts';
	import { audio } from '#lib/audio/audio.svelte.ts';

	const visible = $derived(chapters.filter((c) => !c.hidden || progress.unlockedChapters.includes(c.slug)));
	const found = $derived(Object.keys(progress.found).length);
</script>

<svelte:head>
	<title>Archive map · {site.title}</title>
</svelte:head>

<main class="desk paper-texture">
	<div class="container">
		<header class="head">
			<p class="label">C:\ARCHIVE\</p>
			<h1>The archive</h1>
			<p class="mono muted">{visible.length} folders · {found} secrets found</p>
		</header>

		<ul class="folders">
			{#each visible as c, i (c.slug)}
				<li use:reveal={{ delay: i * 0.06, rotate: i % 2 ? 1.5 : -1.5 }}>
					<a
						href={chapterLink(c.slug)}
						class="folder"
						style="--folder: {c.theme.bg}; --folder-text: {c.theme.text};"
						data-testid="chapter-link"
						onpointerenter={() => audio.sfx('hover')}
					>
						<span class="tab label">{c.number}</span>
						<span class="name">{c.title}</span>
						<span class="desc mono">{c.subtitle}</span>
					</a>
				</li>
			{/each}
		</ul>
	</div>
</main>

<style>
	.desk {
		min-height: 100vh;
		min-height: 100dvh;
		padding-top: calc(var(--space-9) + env(safe-area-inset-top));
		padding-bottom: var(--space-9);
	}
	.head {
		display: grid;
		gap: var(--space-2);
		margin-bottom: var(--space-7);
	}
	.folders {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 15rem), 1fr));
		gap: var(--space-6) var(--space-5);
	}
	.folder {
		position: relative;
		display: grid;
		gap: var(--space-2);
		min-height: 10rem;
		padding: var(--space-6) var(--space-4) var(--space-4);
		background: var(--folder);
		color: var(--folder-text);
		text-decoration: none;
		border: 1px solid rgb(37 55 47 / 0.35);
		box-shadow: var(--shadow-paper);
		transition:
			transform var(--dur-base) var(--ease-paper),
			box-shadow var(--dur-base) var(--ease-out);
	}
	.tab {
		position: absolute;
		top: -1.3rem;
		left: -1px;
		padding: var(--space-1) var(--space-3);
		background: var(--folder);
		border: 1px solid rgb(37 55 47 / 0.35);
		border-bottom: 0;
	}
	.name {
		font-size: var(--text-2xl);
		line-height: var(--leading-tight);
	}
	.desc {
		font-size: var(--text-xs);
		opacity: 0.8;
	}
	@media (hover: hover) {
		.folder:hover {
			transform: translateY(-4px) rotate(-0.6deg);
			box-shadow: var(--shadow-lifted);
		}
	}
	.folder:active {
		transform: scale(0.98);
	}
</style>
