<!--
	jarvito — история сообщений (компактное окно, не мессенджер): его реплики и её ответы.
	Тут же: пройти тест, «потише» (не начинать разговоры самому), этап знакомства.
-->
<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { mem, saveMemory, stageName } from '#lib/jarvito/memory.svelte.ts';
	import { jv } from '#lib/jarvito/say.svelte.ts';

	// названия этапов знакомства — для подписи (как jarvito сам себя видит)
	const STAGE_RU: Record<string, string> = { stranger: 'незнакомец', familiar: 'привыкает', accomplice: 'соучастник', close: 'свой', late_stage: '???' };
	let list = $state<HTMLDivElement>();
	const close = () => (jv.log = false);
	const time = (at: number) => new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

	onMount(() => {
		tick().then(() => list?.scrollTo({ top: list.scrollHeight }));
		const esc = (e: KeyboardEvent) => e.key === 'Escape' && close();
		window.addEventListener('keydown', esc);
		return () => window.removeEventListener('keydown', esc);
	});
</script>

<div class="back" role="presentation" onclick={(e) => e.target === e.currentTarget && close()}>
	<div class="card log" role="dialog" aria-modal="true" aria-labelledby="jl-title" data-testid="jarvito-log">
		<div class="card-strip">
			<span id="jl-title">jarvito · история</span>
			<button class="x" aria-label="закрыть историю" onclick={close}>×</button>
		</div>
		<div class="meta">статус: {STAGE_RU[stageName()]} · {mem.name.toLowerCase()}</div>
		<div class="list" bind:this={list}>
			{#each mem.log as m, i (i)}
				<div class="m {m.who}">
					<span class="t">{time(m.at)} · {m.who === 'j' ? 'jarvito' : mem.name.toLowerCase()}</span>
					<span>{m.t}</span>
				</div>
			{:else}
				<div class="m j">пока пусто.</div>
			{/each}
		</div>
		<div class="tools">
			<button class="b" onclick={() => ((jv.log = false), (jv.quiz = true))} data-testid="jarvito-open-quiz">тест на айтишника{mem.quiz.best >= 0 ? ` · лучший ${mem.quiz.best}/7` : ''}</button>
			<button class="b" aria-pressed={mem.quiet} onclick={() => ((mem.quiet = !mem.quiet), saveMemory())}>{mem.quiet ? 'можно болтать' : 'потише'}</button>
		</div>
	</div>
</div>

<style>
	.back {
		position: fixed;
		inset: 0;
		z-index: 300;
		display: grid;
		place-items: center;
		padding: 14px;
		background: rgba(0, 0, 0, 0.55);
	}
	.log {
		width: min(480px, 100%);
		height: min(620px, calc(100dvh - 28px));
		display: flex;
		flex-direction: column;
		box-shadow: 8px 8px 0 var(--violet);
	}
	.x {
		width: 44px;
		height: 22px;
		background: transparent;
		border: 0;
		color: inherit;
		font-size: 18px;
	}
	.meta {
		padding: 8px 14px;
		border-bottom: 1px solid #2a2a2a;
		font-family: var(--font-mono);
		font-size: 12px;
		color: #8a8a8a;
	}
	.list {
		flex: 1;
		overflow-y: auto;
		padding: 10px 14px;
		display: flex;
		flex-direction: column;
		gap: 10px;
		font-family: var(--font-mono);
		font-size: 14px;
		line-height: 1.4;
	}
	.m {
		display: flex;
		flex-direction: column;
		gap: 2px;
		max-width: 92%;
		border-left: 2px solid var(--violet);
		padding-left: 9px;
	}
	.m.u {
		align-self: flex-end;
		border-left: 0;
		border-right: 2px solid var(--acid);
		padding: 0 9px 0 0;
		text-align: right;
		color: var(--acid);
	}
	.t {
		font-size: 11px;
		color: #7a7a7a;
	}
	.tools {
		display: flex;
		gap: 8px;
		padding: 10px 14px 14px;
		border-top: 1px solid #2a2a2a;
		flex-wrap: wrap;
	}
	.b {
		min-height: 44px;
		padding: 0 12px;
		background: transparent;
		color: var(--paper);
		border: 1px solid #3a3a3a;
		font-family: var(--font-mono);
		font-size: 13px;
		cursor: pointer;
	}
	.b:focus-visible,
	.x:focus-visible {
		outline: 2px dashed var(--acid);
		outline-offset: 2px;
	}
	@media (hover: hover) {
		.b:hover {
			background: var(--acid);
			color: var(--ink);
		}
	}
</style>
