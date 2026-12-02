/**
 * Правила движения для GSAP. Значения совпадают с CSS-переменными
 * в src/styles/variables.css (--dur-*, --ease-*).
 */
export const duration = {
	instant: 0.12,
	fast: 0.22,
	base: 0.42,
	slow: 0.8,
	dream: 1.6
} as const;

export const ease = {
	out: 'power3.out',
	inOut: 'power2.inOut',
	paper: 'back.out(1.6)',
	dream: 'sine.inOut'
} as const;

/** Переход между главами */
export const pageTransition = {
	outDuration: duration.fast,
	inDuration: duration.base,
	offsetY: 14
} as const;
