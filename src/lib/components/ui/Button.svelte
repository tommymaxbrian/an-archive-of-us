<!--
	Кнопка архива. Если передан href — становится ссылкой.
	<Button href={resolve('/archive/')}>ENTER</Button>
	<Button variant="ghost" onclick={…}>close</Button>
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { audio } from '#lib/audio/audio.svelte.ts';

	interface Props {
		href?: string;
		variant?: 'solid' | 'ghost' | 'paper';
		type?: 'button' | 'submit';
		disabled?: boolean;
		onclick?: (e: MouseEvent) => void;
		children: Snippet;
		class?: string;
		[key: `data-${string}`]: string | undefined;
	}

	let { href, variant = 'solid', type = 'button', disabled = false, onclick, children, class: cls = '', ...rest }: Props = $props();

	function handle(e: MouseEvent) {
		audio.unlock();
		audio.sfx('click');
		onclick?.(e);
	}
</script>

{#if href}
	<a {href} class="btn {variant} {cls}" onclick={handle} {...rest}>{@render children()}</a>
{:else}
	<button {type} class="btn {variant} {cls}" {disabled} onclick={handle} {...rest}>{@render children()}</button>
{/if}

<style>
	.btn {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: var(--space-2);
		min-height: var(--touch-target);
		padding: var(--space-2) var(--space-5);
		font-family: var(--font-mono);
		font-size: var(--text-sm);
		letter-spacing: var(--tracking-caps);
		text-transform: uppercase;
		text-decoration: none;
		border: 1px solid currentColor;
		border-radius: var(--radius-sm);
		transition:
			transform var(--dur-fast) var(--ease-out),
			background var(--dur-fast) var(--ease-out),
			color var(--dur-fast) var(--ease-out),
			box-shadow var(--dur-fast) var(--ease-out);
	}

	.solid {
		background: var(--forest);
		color: var(--paper);
		border-color: var(--forest);
		box-shadow: 3px 3px 0 var(--rust);
	}
	.paper {
		background: var(--paper);
		color: var(--forest);
		box-shadow: var(--shadow-paper);
	}
	.ghost {
		background: transparent;
		color: inherit;
	}

	/* Наведение мышью и нажатие пальцем дают одинаковую обратную связь */
	@media (hover: hover) {
		.btn:hover {
			transform: translate(-1px, -1px);
		}
		.solid:hover {
			box-shadow: 5px 5px 0 var(--rust);
		}
	}
	.btn:active {
		transform: translate(2px, 2px);
		box-shadow: 0 0 0 var(--rust);
	}
	.btn:disabled {
		opacity: 0.5;
		cursor: not-allowed;
	}
</style>
