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
		const dt = Math.min(0.05, (t - last) / 1000);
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
