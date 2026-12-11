<!--
	«Балкон» поверх архива: камера всплывает окошком, архив за ней затемняется.
	Сама камера — отдельная страница static/balcony/index.html, здесь она в прозрачном iframe (?popup).
	Закрыть: ✕ у камеры, клик мимо камеры, Esc — страница присылает 'balcony:close'.
-->
<script lang="ts">
	import { balconyIcon } from '../data.ts';
	import { audio } from '#lib/audio/audio.svelte.ts';

	// onall — она пролистала все кадры балкона (сюжет: после балкона — ностальгия и сбой, D-036)
	let { onclose, onall }: { onclose: () => void; onall?: () => void } = $props();
	const seen = new Set<string>();

	let frame = $state<HTMLIFrameElement>();
	let leaving = $state(false);

	function close() {
		if (leaving) return;
		leaving = true;
		setTimeout(onclose, 220);
	}

	// у кадров балкона свой звук — радио архива пока молчит
	$effect(() => {
		audio.hush('balcony', true);
		return () => audio.hush('balcony', false);
	});

	$effect(() => {
		const f = frame;
		if (!f) return;
		const onLoad = () => f.contentWindow?.focus(); // клавиши сразу листают кадры
		const onMsg = (e: MessageEvent) => {
			if (e.source !== f.contentWindow || typeof e.data !== 'string') return;
			if (e.data === 'balcony:close') close();
			// кадр балкона: 'balcony:frame:<i>/<N>'
			const m = /^balcony:frame:(\d+)\/(\d+)$/.exec(e.data);
			if (m) {
				seen.add(m[1]);
				if (seen.size >= +m[2]) onall?.();
			}
		};
		const onKey = (e: KeyboardEvent) => {
			if (e.key === 'Escape') close();
		};
		f.addEventListener('load', onLoad);
		addEventListener('message', onMsg);
		addEventListener('keydown', onKey);
		return () => {
			f.removeEventListener('load', onLoad);
			removeEventListener('message', onMsg);
			removeEventListener('keydown', onKey);
		};
	});
</script>

<div class="balc" class:leaving role="dialog" aria-modal="true" aria-label="balcony — camera" data-testid="balcony-pop">
	<div class="dim" aria-hidden="true"></div>
	<iframe bind:this={frame} src={balconyIcon.href + '?popup'} title="balcony — camera playback" data-testid="balcony-frame"></iframe>
</div>

<style>
	.balc {
		position: fixed;
		inset: 0;
		z-index: 160;
		animation: popIn var(--dur-base, 0.3s) ease-out both;
	}
	.balc.leaving {
		animation: popOut 0.22s ease-in both;
	}
	/* архив за камерой: темнее и чуть размыт, чтобы не отвлекал */
	.dim {
		position: absolute;
		inset: 0;
		background: radial-gradient(120% 90% at 50% 50%, rgba(6, 6, 8, 0.72), rgba(0, 0, 0, 0.93));
		backdrop-filter: blur(5px) saturate(0.6);
	}
	iframe {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		border: 0;
		display: block;
		background: transparent;
		color-scheme: normal;
	}
	@keyframes popIn {
		from {
			opacity: 0;
		}
	}
	@keyframes popOut {
		to {
			opacity: 0;
		}
	}
	:global(:root[data-motion='reduced']) .balc {
		animation-duration: 0.01s;
	}
</style>
