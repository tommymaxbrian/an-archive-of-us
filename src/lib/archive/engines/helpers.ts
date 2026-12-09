/**
 * Общие помощники «движков» (3D-сцены и игры приставки).
 * Каждый движок — функция run(canvas, h): рисует в canvas и регистрирует уборку в h.cl.
 * Когда экран закрывается, kill(h) останавливает цикл и снимает все слушатели.
 */
import type * as THREE_NS from 'three';

export interface EngineHandle {
	dead: boolean;
	cl: (() => void)[];
	raf?: number;
	onKey?: (code: string) => void;
	reset?: () => void;
	/** управление с экрана (кнопки на телефоне, автопилот): gas, brk, l, r, auto — читает движок */
	ctl?: Record<string, boolean>;
}

export function createHandle(): EngineHandle {
	return { dead: false, cl: [] };
}

export function kill(h: EngineHandle) {
	h.dead = true;
	h.cl.forEach((f) => {
		try {
			f();
		} catch {
			/* уборка не должна ронять страницу */
		}
	});
	h.cl = [];
}

/** Цикл requestAnimationFrame; dt — секунды с прошлого кадра (не больше 0.05) */
export function loop(h: EngineHandle, fn: (dt: number, t: number) => void) {
	let last = performance.now();
	const f = (t: number) => {
		if (h.dead) return;
		// первый кадр rAF бывает «раньше» performance.now() — время кадра не бывает отрицательным
		const dt = Math.max(0, Math.min(0.05, (t - last) / 1000));
		last = t;
		fn(dt, t / 1000);
		h.raf = requestAnimationFrame(f);
	};
	h.raf = requestAnimationFrame(f);
	h.cl.push(() => cancelAnimationFrame(h.raf!));
}

export type Keys = Record<string, boolean>;

/** Клавиши слушаются ТОЛЬКО на canvas (фокус по клику), без глобальных слушателей */
export function keys(el: HTMLCanvasElement, h: EngineHandle): Keys {
	const k: Keys = {};
	el.tabIndex = 0;
	const game = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyE', 'KeyR', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
	const dn = (e: KeyboardEvent) => {
		k[e.code] = true;
		if (game.includes(e.code)) e.preventDefault();
		h.onKey?.(e.code);
	};
	const up = (e: KeyboardEvent) => {
		k[e.code] = false;
	};
	const bl = () => Object.keys(k).forEach((c) => (k[c] = false));
	const pd = () => el.focus();
	el.addEventListener('keydown', dn);
	el.addEventListener('keyup', up);
	el.addEventListener('blur', bl);
	el.addEventListener('pointerdown', pd);
	const tm = setTimeout(() => {
		if (!h.dead) el.focus();
	}, 80);
	h.cl.push(() => {
		clearTimeout(tm);
		el.removeEventListener('keydown', dn);
		el.removeEventListener('keyup', up);
		el.removeEventListener('blur', bl);
		el.removeEventListener('pointerdown', pd);
	});
	return k;
}

/** WebGL-рендерер на готовом canvas; fit(cam) подгоняет размер под элемент */
export function r3(T: typeof THREE_NS, el: HTMLCanvasElement, h: EngineHandle, pixelRatio: number, alpha = false) {
	const r = new T.WebGLRenderer({ canvas: el, antialias: false, alpha });
	r.setPixelRatio(pixelRatio);
	r.outputEncoding = T.sRGBEncoding;
	h.cl.push(() => {
		r.dispose();
		try {
			r.forceContextLoss();
		} catch {
			/* уже потерян */
		}
	});
	let w = 0;
	let hh = 0;
	const fit = (cam: THREE_NS.PerspectiveCamera) => {
		const cw = el.clientWidth || 800;
		const ch = el.clientHeight || 500;
		if (cw !== w || ch !== hh) {
			w = cw;
			hh = ch;
			r.setSize(cw, ch, false);
			cam.aspect = cw / ch;
			cam.updateProjectionMatrix();
		}
	};
	return { r, fit };
}

/** Освободить геометрии и материалы сцены (чтобы не копилась память видеокарты) */
export function disposeScene(scene: THREE_NS.Object3D) {
	scene.traverse((o) => {
		const m = o as THREE_NS.Mesh;
		m.geometry?.dispose?.();
		const mat = m.material as THREE_NS.Material | THREE_NS.Material[] | undefined;
		if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
		else mat?.dispose?.();
	});
}

/* ---------- 2D-пиксельные игры (плойка в комнате) ---------- */

/**
 * Пиксельный холст: высота в «игровых пикселях» постоянна (H), ширина подстраивается под форму экрана.
 * Браузер растягивает картинку без сглаживания (image-rendering: pixelated у холста).
 * at(e) — координаты указателя в игровых пикселях.
 */
export function pixels(el: HTMLCanvasElement, h: EngineHandle, H: number) {
	const ctx = el.getContext('2d')!;
	const v = { w: 0, h: H };
	const fit = () => {
		const cw = el.clientWidth || 640;
		const ch = el.clientHeight || 360;
		const w = Math.max(120, Math.round((H * cw) / ch));
		if (w !== v.w) {
			v.w = w;
			el.width = w;
			el.height = H;
			ctx.imageSmoothingEnabled = false;
		}
	};
	fit();
	const ro = new ResizeObserver(fit);
	ro.observe(el);
	h.cl.push(() => ro.disconnect());
	const at = (e: { clientX: number; clientY: number }) => {
		const r = el.getBoundingClientRect();
		return { x: ((e.clientX - r.left) / r.width) * v.w, y: ((e.clientY - r.top) / r.height) * H };
	};
	return { ctx, v, at };
}

/** Нарисовать спрайт из строк: символ → цвет по палитре, '.' — прозрачно; flip — зеркально */
export function spr(ctx: CanvasRenderingContext2D, rows: string[], pal: Record<string, string>, x: number, y: number, s = 1, flip = false) {
	const w = rows[0].length;
	for (let r = 0; r < rows.length; r++)
		for (let c = 0; c < w; c++) {
			const col = pal[rows[r][c]];
			if (!col) continue;
			ctx.fillStyle = col;
			ctx.fillRect(Math.round(x + (flip ? w - 1 - c : c) * s), Math.round(y + r * s), s, s);
		}
}

/** Пиксельный текст шрифтом архива (VT323); align — как у canvas */
export function ptext(ctx: CanvasRenderingContext2D, t: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign = 'left') {
	ctx.font = `${size}px VT323, monospace`;
	ctx.textAlign = align;
	ctx.textBaseline = 'top';
	ctx.fillStyle = '#000';
	ctx.fillText(t, Math.round(x) + 1, Math.round(y) + 1);
	ctx.fillStyle = color;
	ctx.fillText(t, Math.round(x), Math.round(y));
}

/** Касание основное (телефон/планшет) — показать экранные кнопки */
export const coarse = () => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
