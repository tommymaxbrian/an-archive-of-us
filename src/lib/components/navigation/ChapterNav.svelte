<!--
	Главное меню архива: кнопка INDEX в углу открывает список глав.
	Скрытые главы появляются здесь, когда их открывает пасхалка.
-->
<script lang="ts">
	import { page } from '$app/state';
	import { chapters } from '#lib/config/chapters.ts';
	import { progress } from '#lib/easter-eggs/engine.svelte.ts';
	import { link, chapterLink } from '#lib/utils/links.ts';
	import { audio } from '#lib/audio/audio.svelte.ts';

	let open = $state(false);

	const visible = $derived(chapters.filter((c) => !c.hidden || progress.unlockedChapters.includes(c.slug)));
	const current = $derived(page.url.pathname);

	function toggle() {
		open = !open;
		audio.unlock();
		audio.sfx(open ? 'open' : 'close');
	}

	function onKey(e: KeyboardEvent) {
		if (e.key === 'Escape' && open) open = false;
	}

	// Закрываем меню после перехода на другую страницу
	$effect(() => {
		void current;
		open = false;
	});
</script>

<svelte:window onkeydown={onKey} />

<nav class="nav" aria-label="Archive chapters">
	<button type="button" class="toggle" aria-expanded={open} aria-controls="chapter-menu" data-testid="nav-toggle" onclick={toggle}>
		<span aria-hidden="true">{open ? '✕' : '☰'}</span> INDEX
	</button>

	{#if open}
		<div id="chapter-menu" class="menu">
			<a class="home" href={link('/archive/')}>◇ archive map</a>
			<ol>
				{#each visible as c (c.slug)}
					{@const href = chapterLink(c.slug)}
					<li>
						<a {href} aria-current={current.endsWith(`/${c.slug}/`) ? 'page' : undefined}>
							<span class="num">{c.number}</span>
							<span class="t">{c.title}</span>
						</a>
					</li>
				{/each}
			</ol>
			<a class="home" href={link('/')}>← back to the cover</a>
		</div>
	{/if}
</nav>

<style>
	.nav {
		position: fixed;
		top: max(var(--space-3), env(safe-area-inset-top));
		left: max(var(--space-3), env(safe-area-inset-left));
		z-index: var(--z-nav);
		font-family: var(--font-mono);
	}
	.toggle {
		min-height: var(--touch-target);
		padding: 0 var(--space-4);
		font-size: var(--text-xs);
		letter-spacing: var(--tracking-caps);
		color: var(--paper);
		background: rgb(37 55 47 / 0.85);
		border: 1px solid rgb(233 227 212 / 0.3);
		border-radius: 999px;
		backdrop-filter: blur(6px);
	}
	.menu {
		margin-top: var(--space-2);
		width: min(20rem, calc(100vw - 2rem));
		background: var(--paper-light);
		color: var(--ink);
		border: var(--border-window);
		box-shadow: var(--shadow-window);
		padding: var(--space-3);
		animation: fade-in var(--dur-fast) var(--ease-out);
	}
	ol {
		list-style: none;
		margin: var(--space-2) 0;
		padding: 0;
	}
	a {
		display: flex;
		gap: var(--space-3);
		align-items: baseline;
		min-height: var(--touch-target);
		align-items: center;
		padding: 0 var(--space-2);
		text-decoration: none;
	}
	a[aria-current='page'] {
		background: var(--forest);
		color: var(--paper);
	}
	@media (hover: hover) {
		a:hover {
			background: var(--dust);
		}
	}
	.num {
		font-size: var(--text-xs);
		color: var(--rust);
	}
	a[aria-current='page'] .num {
		color: var(--dust);
	}
	.t {
		font-family: var(--font-display);
		font-size: var(--text-lg);
	}
	.home {
		font-size: var(--text-xs);
		letter-spacing: var(--tracking-mono);
	}
</style>
