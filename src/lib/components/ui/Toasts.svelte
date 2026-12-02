<!--
	Системные уведомления в стиле старого компьютера (например, «найдена пасхалка»).
-->
<script lang="ts">
	import { fly } from 'svelte/transition';
	import { toasts } from '#lib/easter-eggs/engine.svelte.ts';
	import { prefersReducedMotion } from '#lib/storage/settings.svelte.ts';
</script>

<div class="toasts" aria-live="polite">
	{#each toasts as t (t.key)}
		<div class="toast" role="status" data-testid="toast" transition:fly={{ y: 20, duration: prefersReducedMotion() ? 0 : 300 }}>
			<div class="bar"><span>✦ {t.title}</span></div>
			<p>{t.text}</p>
		</div>
	{/each}
</div>

<style>
	.toasts {
		position: fixed;
		left: 50%;
		bottom: calc(var(--space-8) + env(safe-area-inset-bottom));
		translate: -50% 0;
		z-index: var(--z-toast);
		display: grid;
		gap: var(--space-2);
		width: min(26rem, calc(100vw - 2rem));
		pointer-events: none;
	}
	.toast {
		background: var(--paper-light);
		color: var(--ink);
		border: var(--border-window);
		box-shadow: var(--shadow-window);
		font-family: var(--font-mono);
		font-size: var(--text-sm);
	}
	.bar {
		background: var(--forest);
		color: var(--paper);
		padding: var(--space-1) var(--space-3);
		font-size: var(--text-xs);
		letter-spacing: var(--tracking-mono);
	}
	p {
		margin: 0;
		padding: var(--space-3);
	}
</style>
