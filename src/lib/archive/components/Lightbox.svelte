<!-- Просмотр кадра из папки на весь экран; первая «карточка» папки — видео (пока заглушка) -->
<script lang="ts">
	import { fill, folders, img, texts } from '../data.ts';
	import { ui } from '../state.svelte.ts';

	let { lb }: { lb: { f: string; i: number } } = $props();

	const F = $derived(folders[lb.f]);
	const n = $derived(F.photos.length);
	const video = $derived(lb.i < 0);
	const close = () => (ui.lb = null);
	const prev = () => (ui.lb = { ...lb, i: lb.i <= -1 ? n - 1 : lb.i - 1 });
	const next = () => (ui.lb = { ...lb, i: lb.i >= n - 1 ? -1 : lb.i + 1 });
	const onkey = (e: KeyboardEvent) => {
		if (e.key === 'Escape') close();
		else if (e.key === 'ArrowLeft') prev();
		else if (e.key === 'ArrowRight') next();
	};
</script>

<svelte:window onkeydown={onkey} />

<div class="fade lb" role="dialog" aria-modal="true" aria-label="viewer">
	<div class="card box">
		<div class="card-strip" style="padding-right: 0"><span>{video ? 'VIDEO_0001.MOV' : 'IMG_' + String(lb.i + 1).padStart(4, '0') + '.JPG'}</span><div style="flex: 1"></div><button class="px x" aria-label="close" onclick={close}>×</button></div>
		<div class="ht frame" style="position: relative">
			{#key lb.i}<img src={img(F.photos[Math.max(0, lb.i)])} alt="" class={video ? 'ph kb' : 'ph'} />{/key}
			<div class="sweep"></div>
			{#if video}
				<div class="px" style="position: absolute; left: 14px; top: 10px; z-index: 6; font-size: 26px; color: #fff">PLAY ▶ <span class="blink" style="color: #ff3ea5">●</span></div>
				<div class="px" style="position: absolute; right: 14px; bottom: 10px; z-index: 6; font-size: 24px; color: #fff">{texts.archive.videoDate}</div>
				<div class="px" style="position: absolute; inset: 0; z-index: 6; display: flex; align-items: center; justify-content: center; font-size: 20px; color: #fff">{texts.archive.videoPlaceholder}</div>
			{/if}
		</div>
		<div class="bar">
			<span class="hand" style="font-size: 24px; flex: 1">{video ? texts.archive.videoCaption : fill(texts.archive.photoCaption, { n: lb.i + 1 })}</span>
			<button class="opt px nav" aria-label="previous" onclick={prev}>←</button>
			<span class="px" style="font-size: 16px; color: #8a8a8a">{lb.i + 2} / {n + 1}</span>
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
	img {
		display: block;
		max-width: 80vw;
		max-height: 70vh;
		object-fit: contain;
	}
	.bar {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 8px 10px;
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
		img {
			max-width: 94vw;
		}
		.nav {
			height: 44px;
		}
	}
</style>
