/**
 * ЦЕНТРАЛЬНАЯ СИСТЕМА ПЕРЕХОДОВ МЕЖДУ ГЛАВАМИ.
 * Подключена один раз в +layout.svelte через onNavigate.
 * Используется View Transitions API браузера (если он есть) — это плавная
 * «перелистывающая» смена страниц без библиотек. Если браузер не умеет —
 * страница просто меняется мгновенно, ничего не ломается.
 *
 * Внешний вид перехода настраивается в CSS: ::view-transition-old/new(root)
 * (см. +layout.svelte). Отдельная глава может задать свой переход, указав
 * view-transition-name своим элементам.
 */
import { onNavigate } from '$app/navigation';
import { prefersReducedMotion } from '#lib/storage/settings.svelte.ts';
import { audio } from '#lib/audio/audio.svelte.ts';

export function setupPageTransitions() {
	onNavigate((navigation) => {
		if (navigation.from?.url.pathname === navigation.to?.url.pathname) return;
		audio.sfx('transition');
		if (prefersReducedMotion() || !document.startViewTransition) return;

		return new Promise((resolve) => {
			document.startViewTransition(async () => {
				resolve();
				await navigation.complete;
			});
		});
	});
}
