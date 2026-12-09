<!--
	jarvito — ВАЖНЫЙ ДИАЛОГ (режим B): окно по центру архива, фон приглушён, вид — как терминал первой встречи.
	Для сюжетных событий, выборов и разговоров с вариантами ответа. Если нужен ответ — окно ждёт выбора;
	без вариантов закрывается кнопкой «дальше» (или Esc). Фоновые реплики идут в JarvitoBubble справа внизу.
	Очередь и приоритеты — #lib/jarvito/say.svelte.ts (два больших окна одновременно не бывает: на экране одно сообщение).
-->
<script lang="ts">
	import { mem } from '#lib/jarvito/memory.svelte.ts';
	import { choose, collapse, jv } from '#lib/jarvito/say.svelte.ts';

	const cur = $derived(jv.cur);
	const ask = $derived(!!cur?.choices && !jv.answered);
	let box = $state<HTMLDivElement>();

	// фокус в окно — для клавиатуры и экранного диктора
	$effect(() => {
		if (cur) box?.querySelector<HTMLButtonElement>('button')?.focus();
	});
	function onkey(e: KeyboardEvent) {
		if (e.key === 'Escape' && !ask) collapse();
	}
</script>

<svelte:window onkeydown={onkey} />

<div class="veil" data-testid="jarvito-dialog-veil">
	<div class="dlg" role="dialog" aria-modal="true" aria-label="jarvito" data-testid="jarvito-dialog" bind:this={box}>
		<div class="bar">
			<span class="prompt">jarvito@system:~$</span>
			<span class="sys">priority: high</span>
		</div>
		{#if cur}
			<p class="text" data-testid="jarvito-dialog-text">{cur.text}<span class="cur" aria-hidden="true"></span></p>
			<div class="opts">
				{#if ask}
					{#each cur.choices ?? [] as c, i (i)}
						<button class="opt-t" onclick={() => choose(i)}><span class="me">&gt;</span> {c.label.toLowerCase()}</button>
					{/each}
				{:else}
					<button class="opt-t" data-testid="jarvito-dialog-ok" onclick={collapse}><span class="me">&gt;</span> дальше</button>
				{/if}
			</div>
			<div class="foot">{mem.name ? 'user: ' + mem.name.toLowerCase() : 'user: unknown'}</div>
		{/if}
	</div>
</div>

<style>
	/* цвета терминала первой встречи (JarvitoBoot) — свои переменные окна */
	.veil {
		--t-bg: #050507;
		--t-text: #cfd3cc;
		--t-dim: #6d7270;
		--t-prompt: #7b5cff;
		--t-me: #e4ff3a;
		position: fixed;
		inset: 0;
		z-index: 160;
		display: grid;
		place-items: center;
		padding: 16px;
		background: rgb(0 0 0 / 0.62);
		animation: fade var(--dur-base, 0.3s) ease;
	}
	.dlg {
		width: min(560px, 100%);
		max-height: calc(100dvh - 32px);
		overflow-y: auto;
		background: var(--t-bg);
		color: var(--t-text);
		border: 1px solid #2a2d2c;
		box-shadow: 0 0 0 1px rgb(123 92 255 / 0.25);
		font-family: var(--font-mono);
		font-size: 15px;
		line-height: 1.55;
		padding: 14px 18px 12px;
	}
	.bar {
		display: flex;
		justify-content: space-between;
		gap: 10px;
		font-size: 13px;
		border-bottom: 1px solid #1d201f;
		padding-bottom: 8px;
	}
	.prompt {
		color: var(--t-prompt);
	}
	.sys,
	.foot {
		color: var(--t-dim);
	}
	.text {
		margin: 14px 0;
		white-space: pre-wrap;
	}
	.cur {
		display: inline-block;
		width: 0.55em;
		height: 1.05em;
		vertical-align: -0.18em;
		margin-left: 3px;
		background: var(--t-text);
		animation: blink 1s steps(1) infinite;
	}
	.opts {
		display: flex;
		flex-direction: column;
		gap: 4px;
	}
	.opt-t {
		min-height: 44px;
		text-align: left;
		background: transparent;
		border: 1px solid transparent;
		color: var(--t-text);
		font: inherit;
		padding: 6px 8px;
		cursor: pointer;
	}
	.opt-t:focus-visible {
		outline: 1px solid var(--t-me);
	}
	@media (hover: hover) {
		.opt-t:hover {
			border-color: #2a2d2c;
			color: var(--t-me);
		}
	}
	.me {
		color: var(--t-me);
	}
	.foot {
		margin-top: 10px;
		font-size: 12px;
	}
	@keyframes blink {
		50% {
			opacity: 0;
		}
	}
	@keyframes fade {
		from {
			opacity: 0;
		}
	}
	:global(:root[data-motion='reduced']) .cur,
	:global(:root[data-motion='reduced']) .veil {
		animation: none;
	}
</style>
