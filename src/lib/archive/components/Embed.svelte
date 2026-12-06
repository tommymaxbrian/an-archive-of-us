<!--
	ГОТОВАЯ СТРАНИЦА ИЗ ДРУГОГО ПРОЕКТА во весь экран, без рамок — чтобы выглядела и работала точь-в-точь.
	Страницы копирует scripts/embeds.mjs в static/media/…: панорама комнаты 360° (komnata_360)
	и 3D-кольцо «tausend seelen». Внутрь файлов не вмешиваемся.
-->
<script lang="ts">
	interface Props {
		src: string;
		title: string;
		testid: string;
		/** куда ведёт кнопка выхода */
		back: { label: string; go: () => void };
		/** где кнопка выхода: внизу (панорама) или сверху (у кольца внизу полоска глав) */
		place?: 'bottom' | 'top';
		/** доступ к странице после загрузки (своё поведение снаружи); может вернуть уборку */
		onframe?: (doc: Document) => (() => void) | void;
	}
	let { src, title, testid, back, place = 'bottom', onframe }: Props = $props();

	let frame = $state<HTMLIFrameElement>();
	$effect(() => {
		const f = frame;
		if (!f) return;
		let off: (() => void) | void;
		const onLoad = () => {
			const doc = f.contentDocument;
			if (doc) {
				// Страницы жили внутри просмотрщика claude.ai, чей CSS прячет [hidden]. В самих страницах
				// этого правила нет: у панорамы прозрачный загрузчик (display:grid) оставался поверх
				// и съедал клики по меткам. Добавляем то же правило снаружи, файлы не меняем.
				const s = doc.createElement('style');
				s.textContent = '[hidden]{display:none !important}';
				doc.head.append(s);
				off?.();
				off = onframe?.(doc);
			}
			// фокус внутрь — чтобы сразу работала клавиатура страницы
			f.contentWindow?.focus();
		};
		f.addEventListener('load', onLoad);
		return () => {
			f.removeEventListener('load', onLoad);
			off?.();
		};
	});
</script>

<div class="screen embed">
	<iframe bind:this={frame} {src} {title} data-testid={testid} allow="fullscreen"></iframe>
	<button class="opt btn-line back" class:top={place === 'top'} onclick={back.go}>{back.label}</button>
</div>

<style>
	.embed {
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
	/* кнопка выхода — внизу по центру, чтобы не закрывать интерфейс страницы */
	.back {
		position: absolute;
		left: 50%;
		bottom: 44px;
		transform: translateX(-50%);
		z-index: 95;
	}
	.back.top {
		top: 44px;
		bottom: auto;
	}
	/* на телефоне внизу тесно (у панорамы — параметры, мини-карта, дата) — кнопка выше */
	@media (max-width: 560px) {
		.back:not(.top) {
			bottom: 128px;
		}
		/* у кольца на телефоне заголовок сразу под рамкой — кнопка в самую верхнюю строку (по центру там пусто) */
		.back.top {
			top: 4px;
		}
	}
</style>
