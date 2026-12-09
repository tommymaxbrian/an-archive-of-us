<!--
	МАЛЕНЬКОЕ ОКОШКО jarvito СБОКУ (просьба автора 2026-12-09): пока она гуляет по карте (или по комнате),
	jarvito комментирует, не закрывая экран. Строка печатается по буквам, старые реплики уходят вверх (видно 3).
	Можно свернуть в значок и развернуть. Что говорить — решает экран: say(text) через проп line (меняется — печатаем).
-->
<script lang="ts">
	import { prefersReducedMotion } from '#lib/storage/settings.svelte.ts';

	let { line, testid = 'side-jarvito' }: { line: { t: string; n: number } | null; testid?: string } = $props();
	let rows = $state<string[]>([]);
	let typing = $state('');
	let small = $state(false);

	$effect(() => {
		const l = line;
		if (!l || !l.t) return;
		const text = l.t;
		if (prefersReducedMotion()) {
			rows = [...rows, text].slice(-3);
			return;
		}
		let i = 0;
		const iv = setInterval(() => {
			i += 2;
			typing = text.slice(0, i);
			if (i >= text.length) {
				clearInterval(iv);
				typing = '';
				rows = [...rows, text].slice(-3);
			}
		}, 22);
		return () => {
			clearInterval(iv);
			if (typing) rows = [...rows, text].slice(-3);
			typing = '';
		};
	});
</script>

{#if small}
	<button class="mini" data-testid={testid} aria-label="развернуть jarvito" onclick={() => (small = false)}>jv ▸</button>
{:else}
	<aside class="side" data-testid={testid} aria-live="polite" aria-label="jarvito комментирует">
		<div class="h"><span>jarvito@map</span><button aria-label="свернуть jarvito" onclick={() => (small = true)}>_</button></div>
		{#each rows as r, i (i + r)}<p class:old={i < rows.length - 1 || !!typing}><span class="p">&gt;</span> {r}</p>{/each}
		{#if typing}<p><span class="p">&gt;</span> {typing}<span class="cur" aria-hidden="true"></span></p>{/if}
	</aside>
{/if}

<style>
	.side {
		--jv-acc: #7b5cff;
		position: absolute;
		left: 16px;
		top: 124px;
		z-index: 110;
		width: min(270px, calc(100vw - 32px));
		padding: 8px 10px 10px;
		background: rgb(8 8 12 / 0.9);
		border: 1px solid var(--jv-acc);
		box-shadow: 4px 4px 0 rgb(0 0 0 / 0.6);
		font-family: var(--font-mono);
		font-size: 13px;
		line-height: 1.45;
		color: #e8e8e2;
		pointer-events: auto;
	}
	.h {
		display: flex;
		justify-content: space-between;
		align-items: center;
		color: var(--jv-acc);
		font-size: 12px;
		margin-bottom: 4px;
	}
	.h button {
		min-width: 32px;
		min-height: 28px;
		background: transparent;
		border: 1px solid #333;
		color: inherit;
	}
	p {
		margin: 4px 0 0;
	}
	.old {
		opacity: 0.5;
	}
	.p {
		color: var(--jv-acc);
	}
	.cur {
		display: inline-block;
		width: 7px;
		height: 1em;
		margin-left: 2px;
		vertical-align: -2px;
		background: #e4ff3a;
		animation: b 1s steps(1) infinite;
	}
	@keyframes b {
		50% {
			opacity: 0;
		}
	}
	.mini {
		position: absolute;
		left: 16px;
		top: 124px;
		z-index: 110;
		min-width: 44px;
		min-height: 44px;
		background: #0a0a0f;
		border: 1px solid #7b5cff;
		color: #7b5cff;
		font-family: var(--font-mono);
	}
	@media (max-width: 600px) {
		.side {
			top: auto;
			bottom: 150px;
			font-size: 12px;
		}
	}
</style>
