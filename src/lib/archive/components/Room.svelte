<!--
	ПАНОРАМА КОМНАТЫ 360° (komnata_360). Оригинальная страница из облачной сессии подаётся как есть
	(static/media/room-360/index.html, копирует scripts/room360.mjs) — во весь экран, без рамок,
	чтобы выглядела и работала точь-в-точь. Внутрь страницы не вмешиваемся.
-->
<script lang="ts">
	import { roomIcon } from '../data.ts';
	import { toArchive } from '../state.svelte.ts';

	let frame = $state<HTMLIFrameElement>();
	$effect(() => {
		const f = frame;
		if (!f) return;
		const onLoad = () => {
			const doc = f.contentDocument;
			if (doc) {
				// На claude.ai страница жила внутри просмотрщика, чей CSS прячет [hidden].
				// Сама страница этого правила не имеет: прозрачный загрузчик (display:grid) остаётся
				// поверх и съедает клики по меткам. Добавляем то же правило снаружи, файл не меняем.
				const s = doc.createElement('style');
				s.textContent = '[hidden]{display:none !important}';
				doc.head.append(s);
			}
			// фокус в панораму — чтобы сразу работали стрелки, +/- и f
			f.contentWindow?.focus();
		};
		f.addEventListener('load', onLoad);
		return () => f.removeEventListener('load', onLoad);
	});
</script>

<div class="screen room">
	{#if roomIcon}
		<iframe bind:this={frame} src={roomIcon.src} title="komnata_360 — панорама комнаты" data-testid="room-360" allow="fullscreen"></iframe>
	{/if}
	<button class="opt btn-line back" onclick={toArchive}>← ARCHIVE</button>
</div>

<style>
	.room {
		background: #000;
	}
	iframe {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		border: 0;
		display: block;
	}
	/* кнопка выхода — внизу по центру над подписью capture, чтобы не закрывать интерфейс камеры */
	.back {
		position: absolute;
		left: 50%;
		bottom: 44px;
		transform: translateX(-50%);
		z-index: 95;
	}
	/* на телефоне внизу тесно (параметры, мини-карта, дата) — кнопка выше */
	@media (max-width: 560px) {
		.back {
			bottom: 128px;
		}
	}
</style>
