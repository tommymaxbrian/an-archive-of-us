/**
 * Перетаскивание мышью, пальцем и стилусом (Pointer Events).
 *   <div use:draggable>…</div>
 *   <div use:draggable={{ handle: '.titlebar', bounds: 'parent', onDrop }}>…</div>
 * Клавиатура: элемент с фокусом двигается стрелками (Shift — быстрее).
 */
export interface DraggableOptions {
	/** CSS-селектор «ручки», за которую тянем. По умолчанию — весь элемент. */
	handle?: string;
	/** Ограничение: 'parent' — не выходить за родителя */
	bounds?: 'parent' | null;
	onDragStart?: () => void;
	onDrop?: (pos: { x: number; y: number }) => void;
	disabled?: boolean;
}

export function draggable(node: HTMLElement, options: DraggableOptions = {}) {
	let opts = options;
	let x = 0;
	let y = 0;
	let startX = 0;
	let startY = 0;
	let dragging = false;

	const handle = (opts.handle ? node.querySelector<HTMLElement>(opts.handle) : null) ?? node;
	handle.style.touchAction = 'none'; // чтобы на телефоне перетаскивание не прокручивало страницу
	handle.style.cursor = 'grab';

	function clamp() {
		if (opts.bounds !== 'parent' || !node.parentElement) return;
		const p = node.parentElement.getBoundingClientRect();
		const r = node.getBoundingClientRect();
		const left = r.left - x;
		const top = r.top - y;
		x = Math.min(Math.max(x, p.left - left), p.right - left - r.width);
		y = Math.min(Math.max(y, p.top - top), p.bottom - top - r.height);
	}

	function apply() {
		node.style.translate = `${x}px ${y}px`;
	}

	function down(e: PointerEvent) {
		if (opts.disabled || e.button !== 0) return;
		const target = e.target as HTMLElement;
		if (target.closest('button, a, input, textarea, select, [data-no-drag]')) return;
		dragging = true;
		startX = e.clientX - x;
		startY = e.clientY - y;
		handle.setPointerCapture(e.pointerId);
		handle.style.cursor = 'grabbing';
		opts.onDragStart?.();
	}

	function move(e: PointerEvent) {
		if (!dragging) return;
		x = e.clientX - startX;
		y = e.clientY - startY;
		clamp();
		apply();
	}

	function up(e: PointerEvent) {
		if (!dragging) return;
		dragging = false;
		handle.releasePointerCapture?.(e.pointerId);
		handle.style.cursor = 'grab';
		opts.onDrop?.({ x, y });
	}

	function key(e: KeyboardEvent) {
		if (opts.disabled || e.target !== node) return;
		const step = e.shiftKey ? 40 : 10;
		const moves: Record<string, [number, number]> = {
			ArrowLeft: [-step, 0],
			ArrowRight: [step, 0],
			ArrowUp: [0, -step],
			ArrowDown: [0, step]
		};
		const m = moves[e.key];
		if (!m) return;
		e.preventDefault();
		x += m[0];
		y += m[1];
		clamp();
		apply();
		opts.onDrop?.({ x, y });
	}

	handle.addEventListener('pointerdown', down);
	handle.addEventListener('pointermove', move);
	handle.addEventListener('pointerup', up);
	handle.addEventListener('pointercancel', up);
	node.addEventListener('keydown', key);

	return {
		update(next: DraggableOptions) {
			opts = next;
		},
		destroy() {
			handle.removeEventListener('pointerdown', down);
			handle.removeEventListener('pointermove', move);
			handle.removeEventListener('pointerup', up);
			handle.removeEventListener('pointercancel', up);
			node.removeEventListener('keydown', key);
		}
	};
}
