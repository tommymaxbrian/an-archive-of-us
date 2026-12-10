<!--
	ОКНО «ПОЛУЧЕНО» по центру (просьба автора 2026-12-10: радио надо «получить»).
	Сюжет (story.svelte.ts) ставит ui.got = 'radio' — показываем, что выдано; по кнопке окно закрывается,
	и jarvito сразу объясняет, как этим пользоваться (radioTaken). Тексты — content/jarvito/story.json → got.
-->
<script lang="ts">
	import { media } from '#lib/utils/media.ts';
	import { texts } from '../data.ts';
	import { ui } from '../state.svelte.ts';
	import { radioTaken, storyTexts } from '../story.svelte.ts';

	const g = $derived(ui.got ? storyTexts.got[ui.got] : null);
	let btn = $state<HTMLButtonElement>();
	$effect(() => {
		if (g) btn?.focus();
	});
	function take() {
		if (ui.got === 'radio') radioTaken();
		else ui.got = null;
	}
</script>

{#if g}
	<div class="veil" data-testid="got">
		<div class="box" role="dialog" aria-modal="true" aria-label={g.title}>
			<div class="strip px"><span>{g.head}</span><span class="blink">●</span></div>
			<div class="body">
				{#if ui.got === 'radio'}<img class="pic" src={media(texts.radio.image)} alt="" />{/if}
				<div class="px t">{g.title}</div>
				<p class="x">{g.text}</p>
				<button class="px take" bind:this={btn} data-testid="got-take" onclick={take}>{g.button}</button>
			</div>
		</div>
	</div>
{/if}

<style>
	.veil {
		position: fixed;
		inset: 0;
		z-index: 165;
		display: grid;
		place-items: center;
		background: rgb(0 0 0 / 0.55);
		animation: fade 0.3s ease both;
	}
	.box {
		width: min(360px, calc(100vw - 32px));
		background: var(--win);
		color: var(--text);
		border: 1px solid var(--acid);
		box-shadow: 6px 6px 0 var(--acid);
		animation: drop 0.45s steps(5) both;
	}
	.strip {
		display: flex;
		justify-content: space-between;
		padding: 4px 10px;
		background: var(--acid);
		color: #0b0b0b;
		font-size: 16px;
		letter-spacing: 2px;
	}
	.body {
		display: grid;
		justify-items: center;
		gap: 8px;
		padding: 16px 18px 18px;
		text-align: center;
	}
	.pic {
		width: 150px;
		height: auto;
		filter: drop-shadow(0 0 14px rgb(228 255 58 / 0.35));
	}
	.t {
		font-size: 28px;
		letter-spacing: 2px;
	}
	.x {
		margin: 0;
		white-space: pre-line;
		font-family: var(--font-mono);
		font-size: 13px;
		line-height: 1.5;
		color: var(--dim);
	}
	.take {
		min-height: 44px;
		min-width: 160px;
		margin-top: 6px;
		background: var(--acid);
		color: #0b0b0b;
		border: 0;
		font-size: 18px;
	}
	@keyframes fade {
		from {
			opacity: 0;
		}
	}
	@keyframes drop {
		from {
			opacity: 0;
			transform: translateY(-14px) scale(0.96);
		}
	}
	:global(:root[data-motion='reduced']) .veil,
	:global(:root[data-motion='reduced']) .box {
		animation: none;
	}
</style>
