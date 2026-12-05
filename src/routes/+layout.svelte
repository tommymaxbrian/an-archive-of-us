<!--
	ОБЩИЙ КАРКАС САЙТА — оборачивает каждую страницу.
	Здесь один раз подключаются: стили, звук, пасхалки, уведомления.
	Навигация, зерно и кнопки звука старого каркаса убраны: архив по макету v0.4 — одна страница (D-013).
-->
<script lang="ts">
	import '../styles/global.css';
	import type { Snippet } from 'svelte';
	import { onMount } from 'svelte';
	import Toasts from '#lib/components/ui/Toasts.svelte';
	import { audio, audioState } from '#lib/audio/audio.svelte.ts';
	import { eggs } from '#lib/easter-eggs/engine.svelte.ts';
	import { hydrateSettings, prefersReducedMotion, settings } from '#lib/storage/settings.svelte.ts';
	import { setupPageTransitions } from '#lib/animations/page-transition.ts';

	let { children }: { children: Snippet } = $props();

	setupPageTransitions();

	onMount(() => {
		hydrateSettings();
		document.documentElement.dataset.motion = prefersReducedMotion() ? 'reduced' : 'full';

		// Звук разрешается браузером только после первого действия пользователя
		const unlock = () => audio.unlock();
		window.addEventListener('pointerdown', unlock, { once: true });
		window.addEventListener('keydown', unlock, { once: true });

		// Телефон: при сворачивании вкладки музыка ставится на паузу, при возврате — продолжает
		let resumeOnReturn = false;
		const onVisibility = () => {
			if (document.hidden && audioState.musicPlaying) {
				resumeOnReturn = true;
				audio.pauseMusic();
			} else if (!document.hidden && resumeOnReturn) {
				resumeOnReturn = false;
				if (!settings.muted) audio.resumeMusic();
			}
		};
		document.addEventListener('visibilitychange', onVisibility);

		const stopEggs = eggs.init();

		// Метка «страница готова к взаимодействию» — используется автотестами
		document.documentElement.dataset.ready = 'true';

		return () => {
			window.removeEventListener('pointerdown', unlock);
			window.removeEventListener('keydown', unlock);
			document.removeEventListener('visibilitychange', onVisibility);
			stopEggs();
			audio.disposeAll();
		};
	});
</script>

<a class="skip-link" href="#content">Skip to content</a>

<div id="content">
	{@render children()}
</div>

<Toasts />

<style>
	.skip-link {
		position: fixed;
		top: -100px;
		left: 12px;
		z-index: 1000;
		padding: 6px 14px;
		background: var(--acid);
		color: var(--ink);
		font-family: var(--font-px);
		font-size: 18px;
	}
	.skip-link:focus {
		top: 12px;
	}

	/* Переход между страницами (View Transitions): мягкое растворение со сдвигом */
	:global(::view-transition-old(root)) {
		animation: 260ms var(--ease-in-out) both vt-out;
	}
	:global(::view-transition-new(root)) {
		animation: 520ms var(--ease-out) both vt-in;
	}
	@keyframes -global-vt-out {
		to {
			opacity: 0;
			filter: blur(4px);
		}
	}
	@keyframes -global-vt-in {
		from {
			opacity: 0;
			transform: translateY(14px);
			filter: blur(6px);
		}
	}
</style>
