/**
 * Единая точка подключения GSAP.
 * Всегда импортируйте gsap отсюда, а не напрямую из 'gsap':
 *   import { gsap, motionOK } from '#lib/animations/gsap.ts';
 * Здесь же — глобальные настройки и учёт «уменьшенного движения».
 */
import { gsap } from 'gsap';
import { prefersReducedMotion } from '#lib/storage/settings.svelte.ts';
import { ease } from '#lib/config/motion.ts';

gsap.defaults({ ease: ease.out });

/** true — декоративные анимации разрешены */
export function motionOK(): boolean {
	return !prefersReducedMotion();
}

/**
 * Создать набор анимаций, который автоматически убирается.
 * Возвращает функцию очистки — вызовите её в onDestroy / return из $effect.
 *
 *   $effect(() => scene(root, () => { gsap.from('.title', { y: 20 }) }));
 */
export function scene(scope: Element, build: () => void): () => void {
	const ctx = gsap.context(build, scope);
	return () => ctx.revert();
}

export { gsap };
