<!--
	Окно в стиле старого интерфейса: заголовок, кнопка закрытия, перетаскивание.
	<ArchiveWindow title="first_message.txt" open={show} onclose={() => (show = false)} draggable>
		…содержимое…
	</ArchiveWindow>
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { scale } from 'svelte/transition';
	import { draggable as drag } from '#lib/interactions/draggable.ts';
	import { audio } from '#lib/audio/audio.svelte.ts';
	import { prefersReducedMotion } from '#lib/storage/settings.svelte.ts';

	interface Props {
		title: string;
		open?: boolean;
		onclose?: () => void;
		draggable?: boolean;
		/** Положение окна (CSS), например "top: 10%; left: 20%" */
		style?: string;
		children: Snippet;
	}

	let { title, open = true, onclose, draggable = false, style = '', children }: Props = $props();

	$effect(() => {
		if (open) audio.sfx('open');
	});

	function close() {
		audio.sfx('close');
		onclose?.();
	}

	function onKey(e: KeyboardEvent) {
		if (e.key === 'Escape' && onclose) close();
	}
</script>

{#if open}
	<div
		class="window"
		{style}
		role="dialog"
		aria-label={title}
		tabindex="-1"
		onkeydown={onKey}
		use:drag={{ handle: '.titlebar', disabled: !draggable }}
		transition:scale={{ start: 0.94, duration: prefersReducedMotion() ? 0 : 220 }}
	>
		<div class="titlebar">
			<span class="title">{title}</span>
			{#if onclose}
				<button type="button" class="close" aria-label="Close {title}" onclick={close}>✕</button>
			{/if}
		</div>
		<div class="body">
			{@render children()}
		</div>
	</div>
{/if}

<style>
	.window {
		background: var(--paper-light);
		color: var(--ink);
		border: var(--border-window);
		box-shadow: var(--shadow-window);
		max-width: min(32rem, 100%);
		display: flex;
		flex-direction: column;
	}
	.titlebar {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-2);
		background: var(--forest);
		color: var(--paper);
		padding: 0 0 0 var(--space-3);
		font-family: var(--font-mono);
		font-size: var(--text-xs);
		letter-spacing: var(--tracking-mono);
		user-select: none;
		min-height: 34px;
	}
	.title {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.close {
		min-width: var(--touch-target);
		min-height: 34px;
		background: none;
		border: 0;
		border-left: 1px solid rgb(233 227 212 / 0.25);
		color: inherit;
	}
	@media (hover: hover) {
		.close:hover {
			background: var(--rust);
		}
	}
	.body {
		padding: var(--space-4);
		overflow: auto;
	}
</style>
