<!-- Всплывающее сообщение-«мысль». Если в нём вопрос — варианты ответа (показываются только на рабочем столе) -->
<script lang="ts">
	import { texts } from '../data.ts';
	import { answer, ui } from '../state.svelte.ts';

	let { pop }: { pop: { id: number; text: string; choice: boolean } } = $props();
	const choices = $derived(pop.choice && ui.pending ? ui.pending.choices : []);
</script>

<div class="pop msg" role="status" aria-live="polite" data-testid="popup">
	<div class="card-strip" style="height: 20px; padding-right: 0">
		<span style="font-size: 15px">message<span class="blink">!!!</span></span>
		<button class="px x" aria-label="close message" onclick={() => (ui.pop = null)}>×</button>
	</div>
	<div style="padding: 14px 14px 6px; font-size: 18px; line-height: 1.25">{pop.text}</div>
	<div style="padding: 6px 14px 14px; display: flex; flex-direction: column; gap: 6px">
		{#each choices as o (o.act + o.label)}
			<button class="opt px opt-q" onclick={() => answer(o)}>&gt; {o.label}</button>
		{/each}
		{#if choices.length}<div class="px" style="font-size: 14px; color: #8a8a8a">{texts.thoughts.keepHint}</div>{/if}
	</div>
</div>

<style>
	.msg {
		position: fixed;
		top: 52px;
		right: 310px;
		z-index: 130;
		width: 340px;
		background: #050505;
		border: 1px solid #e8e8e8;
		box-shadow: 8px 8px 0 #e4ff3a;
		color: #e8e8e8;
		/* один шрифт на главной странице — пиксельный, как «01 / ONE YEAR» */
		font-family: var(--font-px);
		font-size: 17px;
	}
	.x {
		height: 20px;
		width: 30px;
		background: #050505;
		color: #e8e8e8;
		border: 0;
		font-size: 16px;
	}
	.opt-q {
		text-align: left;
		background: transparent;
		color: #e4ff3a;
		border: 1px solid #3a3a3a;
		padding: 4px 10px;
		font-size: 18px;
	}
	@media (max-width: 900px) {
		.msg {
			right: 10px;
			left: 10px;
			width: auto;
			top: 60px;
		}
		.opt-q {
			min-height: 44px;
		}
	}
</style>
