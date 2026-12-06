<!--
	ФИНАЛ «ONE PERSON. MANY SIDES.» — открывается после последнего вопроса.
	Кнопка подарка открывает 3D-кольцо «tausend seelen», если оно есть на этом компьютере;
	иначе — имитация (решение D-015): ничего никуда не отправляет.
-->
<script lang="ts">
	import { ringPage, texts } from '../data.ts';
	import { toArchive, ui } from '../state.svelte.ts';
	import TextRing from './TextRing.svelte';

	// подарок: если 3D-кольцо есть на этом компьютере — открываем его, иначе кнопка-заглушка (D-015)
	function gift() {
		ui.giftSent = true;
		if (ringPage) ui.mode = 'ring';
	}

	const rings = [
		['#E4FF3A', 'solid'],
		['#E8E8E8', 'dashed'],
		['#8a8a8a', 'solid'],
		['#E8E8E8', 'dotted'],
		['#E4FF3A', 'dashed'],
		['#5a5a5a', 'solid']
	];
</script>

<div class="screen final">
	<div style="position: absolute; left: 0; right: 0; bottom: 0; height: 40%; color: #e4ff3a; opacity: 0.3; overflow: hidden"><div class="terrain"></div></div>
	<button class="opt btn-line back" onclick={toArchive}>← ARCHIVE</button>
	<div class="rings">
		<TextRing text={texts.final.ring} size={280} r={68} fontSize={11} color="#E8E8E8" reverse />
		<div class="spin" style="position: absolute; inset: 40px">
			{#each rings as [c, s], i (i)}<div style="position: absolute; inset: {i * 16}px; border-radius: 50%; border: 1px {s} {c}"></div>{/each}
		</div>
	</div>
	<h1 class="dot glitch title">{texts.final.title[0]}<br />{texts.final.title[1]}</h1>
	<p class="text">{texts.final.text}</p>
	<button class="px gift" class:sent={ui.giftSent} data-testid="gift" onclick={gift}>{ui.giftSent && !ringPage ? texts.final.giftSent : texts.final.gift}</button>
	{#if !ringPage}<div class="note" role="status">{ui.giftSent ? texts.final.giftSentNote : texts.final.giftNote}</div>{/if}
</div>

<style>
	.final {
		background: #030303;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 22px;
		text-align: center;
		padding: 20px;
	}
	.back {
		position: absolute;
		top: 20px;
		left: 24px;
		z-index: 95;
	}
	.rings {
		position: relative;
		width: 280px;
		height: 280px;
		flex: none;
		z-index: 95;
	}
	.title {
		margin: 0;
		font-size: clamp(36px, 5vw, 64px);
		line-height: 1;
		font-weight: 900;
		z-index: 95;
	}
	.text {
		margin: 0;
		max-width: 480px;
		line-height: 1.8;
		color: #b8b8b8;
		z-index: 95;
	}
	.gift {
		z-index: 95;
		background: transparent;
		color: #e4ff3a;
		border: 1px solid #e4ff3a;
		padding: 8px 34px;
		font-size: 24px;
		letter-spacing: 3px;
	}
	.gift.sent {
		background: #e4ff3a;
		color: #050505;
	}
	.note {
		z-index: 95;
		font-size: 11px;
		color: #8a8a8a;
		max-width: 460px;
		line-height: 1.6;
	}
	@media (max-height: 700px), (max-width: 600px) {
		.rings {
			transform: scale(0.6);
			margin: -56px;
		}
	}
</style>
