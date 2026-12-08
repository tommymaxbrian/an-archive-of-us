/**
 * THE MIND MAZE — пиксельный текст для диалоговых окон.
 * Своего пиксельного шрифта с кириллицей в проекте нет, поэтому берём локальный IBM Plex Mono
 * и «пикселизуем» его: рисуем строку, затем каждую точку делаем либо полностью цветной, либо прозрачной
 * (без сглаживания). Готовые строки кэшируются. Окна диалогов — чёрные с белой рамкой.
 */

export const FONT = '"IBM Plex Mono", monospace';

/** Дождаться загрузки шрифта с кириллицей (иначе первые строки нарисуются запасным шрифтом) */
export async function loadFont() {
	try {
		await Promise.all([document.fonts.load(`500 18px ${FONT}`, 'АБВ абв ABC'), document.fonts.load(`500 14px ${FONT}`, 'Ж')]);
	} catch {
		/* не загрузился — будет запасной моноширинный */
	}
}

const cache = new Map<string, HTMLCanvasElement>();
let measurer: CanvasRenderingContext2D | null = null;

function mctx(size: number) {
	if (!measurer) measurer = document.createElement('canvas').getContext('2d')!;
	measurer.font = `500 ${size}px ${FONT}`;
	return measurer;
}

export const textWidth = (s: string, size: number) => Math.ceil(mctx(size).measureText(s).width);

/** Строка → чёткая картинка (порог прозрачности, без полутонов) */
export function textImg(s: string, size: number, color: string): HTMLCanvasElement {
	const key = `${size}|${color}|${s}`;
	const hit = cache.get(key);
	if (hit) return hit;
	const w = Math.max(1, textWidth(s, size) + 2);
	const h = Math.ceil(size * 1.4);
	const c = document.createElement('canvas');
	c.width = w;
	c.height = h;
	const g = c.getContext('2d', { willReadFrequently: true })!;
	g.font = `500 ${size}px ${FONT}`;
	g.textBaseline = 'top';
	g.fillStyle = '#fff';
	g.fillText(s, 1, Math.round(size * 0.12));
	const img = g.getImageData(0, 0, w, h);
	const [cr, cg, cb] = hex(color);
	const d = img.data;
	for (let i = 0; i < d.length; i += 4) {
		const on = d[i + 3] > 110;
		d[i] = cr;
		d[i + 1] = cg;
		d[i + 2] = cb;
		d[i + 3] = on ? 255 : 0;
	}
	g.putImageData(img, 0, 0);
	if (cache.size > 600) cache.clear();
	cache.set(key, c);
	return c;
}

function hex(c: string): [number, number, number] {
	const v = parseInt(c.slice(1), 16);
	return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}

/** Перенос по словам под ширину; '\n' — принудительный перенос */
export function wrap(s: string, maxW: number, size: number): string[] {
	const out: string[] = [];
	for (const para of s.split('\n')) {
		let line = '';
		for (const word of para.split(' ')) {
			const next = line ? line + ' ' + word : word;
			if (line && textWidth(next, size) > maxW) {
				out.push(line);
				line = word;
			} else line = next;
		}
		out.push(line);
	}
	return out;
}

/** Нарисовать первые n символов набора строк (эффект печатной машинки) */
export function drawLines(g: CanvasRenderingContext2D, lines: string[], n: number, x: number, y: number, size: number, color: string, lh = Math.round(size * 1.55)) {
	let left = n;
	lines.forEach((ln, i) => {
		if (left <= 0) return;
		const part = left >= ln.length ? ln : ln.slice(0, left);
		left -= ln.length;
		if (part) g.drawImage(textImg(part, size, color), x, y + i * lh);
	});
}

/** Строка по центру */
export function drawCenter(g: CanvasRenderingContext2D, s: string, cx: number, y: number, size: number, color: string) {
	const im = textImg(s, size, color);
	g.drawImage(im, Math.round(cx - im.width / 2), y);
}

/** Окно в духе классических RPG: чёрное, белая рамка */
export function box(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, border = '#ffffff', alpha = 1) {
	g.globalAlpha = alpha;
	g.fillStyle = border;
	g.fillRect(x, y, w, h);
	g.fillStyle = '#000';
	g.fillRect(x + 4, y + 4, w - 8, h - 8);
	g.globalAlpha = 1;
}
