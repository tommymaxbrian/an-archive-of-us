<!-- Просмотр файла папки на весь экран: фото или видео (с кнопками плеера, без автозвука). Заглушки макета — как раньше. -->
<script lang="ts">
	import { fill, folderMedia, texts } from '../data.ts';
	import { ui } from '../state.svelte.ts';

	let { lb }: { lb: { f: string; i: number } } = $props();

	const all = $derived(folderMedia(lb.f));
	const n = $derived(all.length);
	const i = $derived(Math.max(0, Math.min(n - 1, lb.i)));
	const f = $derived(all[i]);
	const video = $derived(f?.type === 'video');
	const name = $derived(f && !f.stub ? (f.src.split('/').pop() ?? '').replace(/.(jpg|mp4)$/, video ? '.MOV' : '.JPG') : video ? 'VIDEO_0001.MOV' : 'IMG_' + String(i).padStart(4, '0') + '.JPG');
	const close = () => (ui.lb = null);
	const prev = () => (ui.lb = { ...lb, i: (i - 1 + n) % n });
	const next = () => (ui.lb = { ...lb, i: (i + 1) % n });
	// видео (просьба автора 2026-12-11): пробел — пауза/играть, стрелки — мотать на 5 с; клик по кадру — пауза.
	// У фото стрелки листают файлы; у видео листать — кнопками ← → внизу или PageUp/PageDown
	let vid = $state<HTMLVideoElement>();
	const real = $derived(video && !f?.stub);
	function playPause() {
		const v = vid;
		if (!v) return;
		if (v.paused || v.ended) v.play().catch(() => {});
		else v.pause();
	}
	const seek = (s: number) => vid && (vid.currentTime = Math.max(0, Math.min((vid.duration || 0) - 0.1, vid.currentTime + s)));
	const onkey = (e: KeyboardEvent) => {
		if (e.key === 'Escape') return close();
		if (e.key === 'PageUp') return prev();
		if (e.key === 'PageDown') return next();
		if (real) {
			if (e.key === ' ' || e.key === 'k' || e.key === 'K') {
				e.preventDefault();
				playPause();
			} else if (e.key === 'ArrowLeft') {
				e.preventDefault();
				seek(-5);
			} else if (e.key === 'ArrowRight') {
				e.preventDefault();
				seek(5);
			}
			return;
		}
		if (e.key === 'ArrowLeft') prev();
		else if (e.key === 'ArrowRight') next();
	};
</script>

<svelte:window onkeydown={onkey} />

<div class="fade lb" role="dialog" aria-modal="true" aria-label="viewer">
	<div class="card box">
		<div class="card-strip" style="padding-right: 0"><span>{name}</span><div style="flex: 1"></div><button class="px x" aria-label="close" onclick={close}>×</button></div>
		<div class="ht frame" style="position: relative">
			{#key i}
				{#if video && !f.stub}
					<!-- настоящее видео автора: плеер, без автозапуска со звуком; субтитров у домашнего видео нет -->
					<!-- svelte-ignore a11y_media_has_caption -->
					<!-- клавиши ловим сами (окно): у самого плеера фокуса нет, чтобы пробел и стрелки не срабатывали дважды -->
					<video bind:this={vid} src={f.src} poster={f.poster} controls playsinline preload="metadata" tabindex="-1" data-testid="lb-video" onclick={(e) => { e.preventDefault(); playPause(); }}></video>
				{:else}
					<img src={f.src} alt="" class={video ? 'ph kb' : 'ph real'} class:stub={f.stub || false} data-testid="lb-photo" />
				{/if}
			{/key}
			{#if !video || f.stub}<div class="sweep"></div>{/if}
			{#if video && f.stub}
				<div class="px" style="position: absolute; left: 14px; top: 10px; z-index: 6; font-size: 26px; color: #fff">PLAY ▶ <span class="blink" style="color: #ff3ea5">●</span></div>
				<div class="px" style="position: absolute; right: 14px; bottom: 10px; z-index: 6; font-size: 24px; color: #fff">{texts.archive.videoDate}</div>
				<div class="px" style="position: absolute; inset: 0; z-index: 6; display: flex; align-items: center; justify-content: center; font-size: 20px; color: #fff">{texts.archive.videoPlaceholder}</div>
			{/if}
		</div>
		<div class="bar">
			<span class="hand" style="font-size: 24px; flex: 1">{f?.stub ? (video ? texts.archive.videoCaption : fill(texts.archive.photoCaption, { n: i })) : ''}</span>
			{#if real}<span class="px keys">SPACE — PAUSE · ← → — 5 SEC</span>{/if}
			<button class="opt px nav" aria-label="previous" onclick={prev}>←</button>
			<span class="px" style="font-size: 16px; color: #8a8a8a">{i + 1} / {n}</span>
			<button class="opt px nav" aria-label="next" onclick={next}>→</button>
		</div>
	</div>
</div>

<style>
	.lb {
		position: fixed;
		inset: 0;
		z-index: 110;
		background: rgba(0, 0, 0, 0.95);
		display: flex;
		align-items: center;
		justify-content: center;
		color: #e8e8e8;
	}
	.box {
		max-width: 82vw;
	}
	.x {
		height: 22px;
		width: 34px;
		background: #050505;
		color: #e8e8e8;
		border: 0;
		font-size: 18px;
	}
	img,
	video {
		display: block;
		max-width: 80vw;
		max-height: 70vh;
		object-fit: contain;
	}
	/* плеер видео: у него нет своего размера до загрузки — задаём ширину */
	video {
		width: min(80vw, 1100px);
		height: 70vh;
		background: #000;
	}
	/* настоящие фото автора на весь экран — в цвете */
	.real:not(.stub) {
		filter: none;
	}
	.bar {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 8px 10px;
	}
	.keys {
		font-size: 14px;
		color: #8a8a8a;
	}
	.nav {
		width: 44px;
		height: 32px;
		background: transparent;
		color: #e8e8e8;
		border: 1px solid #555;
		font-size: 18px;
	}
	@media (max-width: 900px) {
		.box {
			max-width: 96vw;
		}
		img,
		video {
			max-width: 94vw;
		}
		.nav {
			height: 44px;
		}
	}
</style>
