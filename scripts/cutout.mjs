// Вырезает белый фон у картинок персонажей → прозрачный PNG (и при желании уменьшает).
// Использует уже установленный Chromium из Playwright (холст браузера), без новых библиотек.
// Фон = белые пиксели, связанные с краем картинки (заливка от краёв), поэтому белки глаз
// и белые детали ВНУТРИ персонажа не трогаются. Чисто-белые «карманы» между прядями тоже фон.
// Край на 2 px «отклеивается» от белого (полупрозрачность).
//
// Запуск: node scripts/cutout.mjs <выходная папка> <файл>[=<имя>][:опция...] ...
// Опции (через двоеточие):
//   h600            — уменьшить до высоты 600 px
//   stripes40       — белое, у которого в пределах 40 px сверху И снизу есть синий цвет, — не фон
//                     (белые полоски, сливающиеся с фоном без контура, как у полотенца)
//   keep=x,y,w,h    — прямоугольник (в пикселях исходника, со скруглением) всегда не фон:
//                     белые детали без контура на краю (руки полотенца)
// Пример: node scripts/cutout.mjs static/media/characters "in.jpg=towel:stripes40:keep=28,402,32,163:h600"
import { chromium } from 'playwright';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { basename, extname, join } from 'node:path';

const [outDir, ...inputs] = process.argv.slice(2);
if (!outDir || !inputs.length) {
	console.log('node scripts/cutout.mjs <out-dir> <file>[=<name>][:h600][:stripes40][:keep=x,y,w,h] ...');
	process.exit(1);
}
mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage();

for (const arg of inputs) {
	const [spec, ...opts] = arg.split(':');
	const [file, name] = spec.split('=');
	const o = { height: 0, stripes: 0, keep: [] };
	for (const op of opts) {
		if (/^h\d+$/.test(op)) o.height = Number(op.slice(1));
		else if (/^stripes\d+$/.test(op)) o.stripes = Number(op.slice(7));
		else if (op.startsWith('keep=')) o.keep.push(op.slice(5).split(',').map(Number));
		else throw new Error('Неизвестная опция: ' + op);
	}
	const mime = /\.png$/i.test(file) ? 'image/png' : 'image/jpeg';
	const url = `data:${mime};base64,${readFileSync(file).toString('base64')}`;
	const res = await page.evaluate(async ([src, o]) => {
		const img = new Image();
		img.src = src;
		await img.decode();
		const w = img.naturalWidth, h = img.naturalHeight;
		const c = document.createElement('canvas');
		c.width = w; c.height = h;
		const x = c.getContext('2d');
		x.drawImage(img, 0, 0);
		const d = x.getImageData(0, 0, w, h);
		const p = d.data;
		// «почти белый»: все каналы светлые и почти без цвета (JPG-шум)
		const bgLike = (i) => p[i + 3] < 16 || (p[i] > 228 && p[i + 1] > 228 && p[i + 2] > 228 &&
			Math.max(p[i], p[i + 1], p[i + 2]) - Math.min(p[i], p[i + 1], p[i + 2]) < 18);
		const blue = (k) => { const i = k * 4; return p[i + 2] > p[i] + 25 && p[i + 2] > p[i + 1] + 15 && p[i + 2] < 235; };
		// защищённые пиксели (опции keep и stripes) — заливка через них не идёт
		const keep = new Uint8Array(w * h);
		for (const [kx, ky, kw, kh] of o.keep) {
			const r = Math.min(kw, kh) / 2;
			for (let yy = ky; yy < ky + kh; yy++) for (let xx = kx; xx < kx + kw; xx++) {
				const cx = Math.max(kx + r, Math.min(kx + kw - r, xx)), cy = Math.max(ky + r, Math.min(ky + kh - r, yy));
				if ((xx - cx) ** 2 + (yy - cy) ** 2 <= r * r && xx >= 0 && yy >= 0 && xx < w && yy < h) keep[yy * w + xx] = 1;
			}
		}
		if (o.stripes) {
			const D = o.stripes;
			for (let xx = 0; xx < w; xx++) {
				// для каждого столбца: расстояние до синего сверху и снизу
				const up = new Int32Array(h), dn = new Int32Array(h);
				let last = -1e9;
				for (let yy = 0; yy < h; yy++) { if (blue(yy * w + xx)) last = yy; up[yy] = yy - last; }
				last = 1e9;
				for (let yy = h - 1; yy >= 0; yy--) { if (blue(yy * w + xx)) last = yy; dn[yy] = last - yy; }
				for (let yy = 0; yy < h; yy++) if (up[yy] <= D && dn[yy] <= D) keep[yy * w + xx] = 1;
			}
		}
		const bg = new Uint8Array(w * h);
		const fill = (stack, ok) => {
			while (stack.length) {
				const k = stack.pop();
				if (bg[k] || keep[k] || !ok(k)) continue;
				bg[k] = 1;
				const xx = k % w, yy = (k / w) | 0;
				if (xx > 0) stack.push(k - 1);
				if (xx < w - 1) stack.push(k + 1);
				if (yy > 0) stack.push(k - w);
				if (yy < h - 1) stack.push(k + w);
			}
		};
		const border = [];
		for (let i = 0; i < w; i++) border.push(i, (h - 1) * w + i);
		for (let j = 0; j < h; j++) border.push(j * w, j * w + w - 1);
		fill(border, (k) => bgLike(k * 4));
		// «карманы» фона, запертые между прядями: собираем каждый целиком и считаем фоном,
		// только если он в среднем чисто-белый (белки глаз в среднем ~236, отдельные пиксели бывают ≥250)
		const seen = new Uint8Array(w * h);
		for (let seed = 0; seed < w * h; seed++) {
			const i = seed * 4;
			if (seen[seed] || bg[seed] || keep[seed] || !(p[i] >= 250 && p[i + 1] >= 250 && p[i + 2] >= 250)) continue;
			const comp = [], st = [seed];
			let sum = 0;
			while (st.length) {
				const k = st.pop();
				if (seen[k] || bg[k] || keep[k] || !bgLike(k * 4)) continue;
				seen[k] = 1;
				comp.push(k);
				sum += Math.min(p[k * 4], p[k * 4 + 1], p[k * 4 + 2]);
				const xx = k % w, yy = (k / w) | 0;
				if (xx > 0) st.push(k - 1);
				if (xx < w - 1) st.push(k + 1);
				if (yy > 0) st.push(k - w);
				if (yy < h - 1) st.push(k + w);
			}
			if (comp.length && sum / comp.length >= 249 && !o.stripes) for (const k of comp) bg[k] = 1;
		}
		// полоса края (до 2 px от фона): снять «белую подложку»
		const near = (k) => {
			const xx = k % w, yy = (k / w) | 0;
			for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
				const nx = xx + dx, ny = yy + dy;
				if (nx >= 0 && ny >= 0 && nx < w && ny < h && bg[ny * w + nx]) return true;
			}
			return false;
		};
		let minX = w, minY = h, maxX = 0, maxY = 0;
		for (let k = 0; k < w * h; k++) {
			const i = k * 4;
			if (bg[k]) { p[i + 3] = 0; continue; }
			if (!keep[k] && near(k)) {
				const a = Math.max(255 - p[i], 255 - p[i + 1], 255 - p[i + 2]) / 255;
				const aa = Math.min(1, a * 1.6);
				if (aa < 0.04) { p[i + 3] = 0; continue; }
				for (let ch = 0; ch < 3; ch++) p[i + ch] = Math.max(0, Math.min(255, (p[i + ch] - 255 * (1 - aa)) / aa));
				p[i + 3] = Math.round(aa * 255);
			}
			const xx = k % w, yy = (k / w) | 0;
			if (xx < minX) minX = xx; if (xx > maxX) maxX = xx;
			if (yy < minY) minY = yy; if (yy > maxY) maxY = yy;
		}
		x.putImageData(d, 0, 0);
		// обрезать по содержимому с полем 4 px и при необходимости уменьшить
		const pad = 4;
		minX = Math.max(0, minX - pad); minY = Math.max(0, minY - pad);
		maxX = Math.min(w - 1, maxX + pad); maxY = Math.min(h - 1, maxY + pad);
		const cw = maxX - minX + 1, ch = maxY - minY + 1;
		const s = o.height && o.height < ch ? o.height / ch : 1;
		const out = document.createElement('canvas');
		out.width = Math.round(cw * s); out.height = Math.round(ch * s);
		const ox = out.getContext('2d');
		ox.imageSmoothingQuality = 'high';
		ox.drawImage(c, minX, minY, cw, ch, 0, 0, out.width, out.height);
		return { data: out.toDataURL('image/png'), w: out.width, h: out.height, src: [w, h], crop: [minX, minY], s };
	}, [url, o]);
	const out = join(outDir, (name || basename(file, extname(file))) + '.png');
	writeFileSync(out, Buffer.from(res.data.split(',')[1], 'base64'));
	console.log(`${file} ${res.src.join('x')} → ${out} ${res.w}x${res.h} (обрезка с ${res.crop.join(',')}, масштаб ${res.s.toFixed(3)})`);
}
await browser.close();
