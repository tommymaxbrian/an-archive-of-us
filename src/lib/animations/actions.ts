/**
 * Готовые анимации-«действия» для разметки.
 *   <div use:reveal>…</div>                  — плавно проявится при прокрутке
 *   <div use:reveal={{ delay: 0.2, y: 30 }}> — с параметрами
 *   <img use:parallax={{ depth: 0.15 }}>     — лёгкий параллакс от курсора/наклона
 * Все анимации отключаются при «уменьшенном движении» и сами убираются.
 */
import { gsap, motionOK } from './gsap';
import { duration, ease } from '#lib/config/motion.ts';

interface RevealOptions {
	delay?: number;
	y?: number;
	rotate?: number;
	duration?: number;
}

export function reveal(node: HTMLElement, opts: RevealOptions = {}) {
	if (!motionOK() || typeof IntersectionObserver === 'undefined') return {};

	gsap.set(node, { opacity: 0, y: opts.y ?? 18, rotate: opts.rotate ?? 0 });
	let tween: gsap.core.Tween | null = null;

	const io = new IntersectionObserver(
		(entries) => {
			for (const e of entries) {
				if (!e.isIntersecting) continue;
				tween = gsap.to(node, {
					opacity: 1,
					y: 0,
					rotate: 0,
					duration: opts.duration ?? duration.slow,
					delay: opts.delay ?? 0,
					ease: ease.out
				});
				io.disconnect();
			}
		},
		{ rootMargin: '0px 0px -8% 0px' }
	);
	io.observe(node);

	return {
		destroy() {
			io.disconnect();
			tween?.kill();
			gsap.set(node, { clearProps: 'opacity,transform' });
		}
	};
}

interface ParallaxOptions {
	/** Насколько сильно смещается элемент (0.05 — едва заметно, 0.3 — сильно) */
	depth?: number;
}

export function parallax(node: HTMLElement, opts: ParallaxOptions = {}) {
	if (!motionOK()) return {};
	const depth = opts.depth ?? 0.1;
	const xTo = gsap.quickTo(node, 'x', { duration: 1.2, ease: 'power3.out' });
	const yTo = gsap.quickTo(node, 'y', { duration: 1.2, ease: 'power3.out' });

	function onMove(e: PointerEvent) {
		const dx = e.clientX / window.innerWidth - 0.5;
		const dy = e.clientY / window.innerHeight - 0.5;
		xTo(dx * depth * 100);
		yTo(dy * depth * 100);
	}
	window.addEventListener('pointermove', onMove, { passive: true });

	return {
		destroy() {
			window.removeEventListener('pointermove', onMove);
			gsap.killTweensOf(node);
		}
	};
}
