<!-- Заставка «кассета вставлена»: PRESS PLAY запускает первую историю (порт) -->
<script lang="ts">
	import { texts } from '../data.ts';
	import { media } from '#lib/utils/media.ts';
	import { ui } from '../state.svelte.ts';
	import Globe from './Globe.svelte';
	import TextRing from './TextRing.svelte';
	import { site } from '#lib/config/site.ts';
</script>

<div class="screen boot">
	<div class="ht" style="position: absolute; inset: 0"><img src={media('media/videos/clips/start-yacht.poster.jpg')} alt="" class="kb ph bg" /></div>
	<div style="position: absolute; inset: 0; color: #e4ff3a; opacity: 0.45; overflow: hidden"><div class="terrain"></div></div>
	<div class="px corner" style="left: 28px; letter-spacing: 2px">PLAY ▶ <span class="blink" style="color: #ff3ea5">●</span> TAPE_00</div>
	<div class="px corner" style="right: 28px">{texts.boot.date}</div>
	<div class="fade center">
		<div style="position: relative; width: 170px; height: 170px">
			<TextRing text="LOADING MEMORY · 001 / 365 · LOADING MEMORY · " size={170} fontSize={14} color="#E8E8E8" />
			<Globe size={90} left={40} color="#E4FF3A" rx={[22, 36]} />
		</div>
		<h1 class="dot glitch title">{site.name}<span class="px sub">{site.subtitle}</span></h1>
		{#if texts.boot.intro}<p class="intro">{texts.boot.intro}</p>{/if}
		<button class="opt px enter" data-testid="enter" onclick={() => (ui.mode = 'desk')}>▶ PRESS PLAY</button>
		<div class="hand" style="font-size: 20px; color: #e4ff3a">{texts.boot.note}</div>
	</div>
</div>

<style>
	.bg {
		width: 100%;
		height: 100%;
		object-fit: cover;
		opacity: 0.5;
	}
	.corner {
		position: absolute;
		top: 22px;
		z-index: 95;
		font-size: 20px;
	}
	.center {
		position: absolute;
		inset: 0;
		z-index: 95;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 18px;
		text-align: center;
		padding: 24px;
	}
	/* подзаголовок названия — мелко, пиксельным шрифтом, под логотипом */
	.sub {
		display: block;
		margin-top: 14px;
		font-size: clamp(20px, 2.4vw, 34px);
		font-weight: 400;
		letter-spacing: 6px;
		text-transform: uppercase;
		color: #e4ff3a;
	}
	.title {
		margin: 0;
		font-size: clamp(54px, 8vw, 120px);
		line-height: 0.9;
		letter-spacing: 3px;
		font-weight: 900;
	}
	.intro {
		margin: 0;
		max-width: 460px;
		line-height: 1.7;
		color: #c8c8c8;
	}
	.enter {
		margin-top: 10px;
		background: transparent;
		color: #e8e8e8;
		border: 1px solid #e8e8e8;
		padding: 10px 34px;
		font-size: 24px;
		letter-spacing: 4px;
	}
</style>
