// АРТЕФАКТЫ ПОЛКИ → стилизованные пиксельные PNG-иконки (стиль — docs/STYLE-PROMPT.md: тёмный архив,
// немного пиксельно, но с цветом). Фото автора лежат в content/artifacts/, результат — static/media/artifacts/.
// Как и scripts/cutout.mjs, работает на холсте браузера Chromium из Playwright — без новых библиотек.
//
// Запуск вручную (один раз, после замены фото): node scripts/artifact-icons.mjs
// Рецепт каждой иконки — в списке ITEMS ниже:
//   src     — исходник; cut: true — вырезать белый фон заливкой от краёв; crop — [x, y, w, h] в долях картинки
//   draw    — нарисовать с нуля (флаг, трусы — белое на белом не вырезать)
//   stripe  — для кассет (draw: 'tape'): цвет наклейки, у каждой кассеты свой
//   h       — высота в «пикселях» иконки (чем меньше, тем крупнее пиксель); итог увеличен в SCALE раз без размытия
import { chromium } from 'playwright';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const A = (f) => join(root, 'content/artifacts', f);
const OUT = join(root, 'static/media/artifacts');
const SCALE = 4;

const ITEMS = [
	{ id: 'portrait', src: A('photo_2026-12-06_02-41-12.jpg'), crop: [0.09, 0.27, 0.79, 0.58], h: 36, frame: '#c9b48a' },
	{ id: 'skull', src: A('photo_2026-12-07_03-40-55.jpg'), crop: [0.04, 0.02, 0.92, 0.95], h: 38, frame: '#6b5a3a' },
	{ id: 'sticker', src: A('photo_2026-12-07_03-40-54.jpg'), cut: true, h: 26 },
	{ id: 'vape', src: A('photo_2026-12-07_03-40-54 (3).jpg'), cut: true, h: 46 },
	{ id: 'capybara', src: A('photo_2026-12-07_03-40-55 (2).jpg'), cut: true, h: 40 },
	{ id: 'towel', src: join(root, 'static/media/characters/towel.png'), h: 38 },
	{ id: 'panties', draw: 'panties', h: 26 },
	{ id: 'flag', draw: 'flag', h: 34 },
	{ id: 'tape_trickster', draw: 'tape', stripe: '#ff4b3e', h: 22 },
	{ id: 'tape_postpunk', draw: 'tape', stripe: '#e5e5e2', h: 22 },
	{ id: 'tape_russian', draw: 'tape', stripe: '#3e8bff', h: 22 },
	{ id: 'tape_retro', draw: 'tape', stripe: '#ffcf8f', h: 22 },
	{ id: 'tape_hardtechno', draw: 'tape', stripe: '#c8ff3d', h: 22 }
];

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage();

for (const it of ITEMS) {
	const url = it.src ? `data:${/\.png$/i.test(it.src) ? 'image/png' : 'image/jpeg'};base64,${readFileSync(it.src).toString('base64')}` : null;
	const png = await page.evaluate(
		async ([url, it, SCALE]) => {
			/* ---------- 1. исходник на холсте ---------- */
			let c = document.createElement('canvas');
			let x = c.getContext('2d', { willReadFrequently: true });
			if (url) {
				const img = new Image();
				img.src = url;
				await img.decode();
				const W = img.naturalWidth, H = img.naturalHeight;
				const [cx, cy, cw, ch] = it.crop ?? [0, 0, 1, 1];
				c.width = Math.round(cw * W);
				c.height = Math.round(ch * H);
				x.drawImage(img, -cx * W, -cy * H);
			} else {
				// рисунки с нуля — на холсте 200×200, потом обрезка по содержимому
				c.width = c.height = 200;
				if (it.draw === 'flag') {
					// флаг Испании на древке, чуть волной: красный — жёлтый (вдвое шире) — красный
					x.fillStyle = '#b9babb';
					x.fillRect(20, 10, 8, 185);
					x.fillStyle = '#e5e5e2';
					x.beginPath(); x.arc(24, 10, 7, 0, 7); x.fill();
					for (let i = 0; i < 150; i++) {
						const yy = 20 + Math.sin(i / 22) * 7;
						const H = 100;
						x.fillStyle = '#d4202a'; x.fillRect(28 + i, yy, 1.5, H / 4);
						x.fillStyle = '#ffc61e'; x.fillRect(28 + i, yy + H / 4, 1.5, H / 2);
						x.fillStyle = '#d4202a'; x.fillRect(28 + i, yy + (3 * H) / 4, 1.5, H / 4);
					}
					// герб — просто тёмно-красное пятнышко слева на жёлтом
					x.fillStyle = '#9b1b1b'; x.fillRect(58, 62, 16, 20);
					x.fillStyle = '#ffcf8f'; x.fillRect(62, 58, 8, 5);
				} else if (it.draw === 'tape') {
					// кассета: тёмный корпус, цветная наклейка, две катушки, окошко, трапеция снизу
					c.height = 130;
					x.fillStyle = '#2a2c2e'; x.beginPath(); x.roundRect(4, 4, 192, 122, 10); x.fill();
					x.fillStyle = it.stripe; x.fillRect(16, 14, 168, 72);
					x.fillStyle = 'rgba(8,9,9,.35)'; x.fillRect(16, 22, 168, 4); x.fillRect(16, 30, 120, 3);
					x.fillStyle = '#111213'; x.beginPath(); x.roundRect(46, 42, 108, 34, 16); x.fill();
					for (const cx of [66, 134]) {
						x.fillStyle = '#e5e5e2'; x.beginPath(); x.arc(cx, 59, 13, 0, 7); x.fill();
						x.fillStyle = '#2a2c2e'; x.beginPath(); x.arc(cx, 59, 6, 0, 7); x.fill();
					}
					x.fillStyle = '#5c3a22'; x.fillRect(82, 50, 36, 18);
					x.fillStyle = '#3a3c3e'; x.beginPath(); x.moveTo(40, 126); x.lineTo(52, 98); x.lineTo(148, 98); x.lineTo(160, 126); x.fill();
					x.fillStyle = '#111213'; for (const hx of [70, 96, 122]) x.fillRect(hx, 108, 8, 8);
				} else if (it.draw === 'panties') {
					// белые стринги с блестящей резинкой (стразы — серебро и пара бликов)
					x.fillStyle = '#f4f2ef';
					x.beginPath();
					x.moveTo(30, 60); x.quadraticCurveTo(100, 78, 170, 60);
					x.lineTo(160, 82); x.quadraticCurveTo(120, 110, 108, 165);
					x.lineTo(92, 165); x.quadraticCurveTo(80, 110, 40, 82);
					x.closePath(); x.fill();
					x.strokeStyle = '#b9babb'; x.lineWidth = 3;
					x.beginPath(); x.moveTo(42, 84); x.quadraticCurveTo(82, 112, 94, 160); x.moveTo(158, 84); x.quadraticCurveTo(118, 112, 106, 160); x.stroke();
					x.fillStyle = '#ffffff'; x.fillRect(60, 62, 80, 10);
					for (const [bx, by, bw] of [[4, 44, 46], [150, 44, 46]]) {
						x.save(); x.translate(bx + bw / 2, by + 10); x.rotate(bx < 100 ? 0.18 : -0.18);
						x.fillStyle = '#85898a'; x.fillRect(-bw / 2, -10, bw, 20);
						x.fillStyle = '#e5e5e2';
						for (let i = 0; i < bw; i += 6) for (let j = 0; j < 20; j += 6) if ((i + j) % 12) x.fillRect(-bw / 2 + i + 1, -10 + j + 1, 3, 3);
						x.restore();
					}
					x.fillStyle = '#ff9cb0'; x.fillRect(96, 70, 8, 6);
				}
			}
			let W = c.width, H = c.height;
			let d = x.getImageData(0, 0, W, H);
			let p = d.data;

			/* ---------- 2. вырезать белый фон (заливка от краёв, как в cutout.mjs) ---------- */
			if (it.cut) {
				const bgLike = (k) => { const i = k * 4; return p[i] > 222 && p[i + 1] > 222 && p[i + 2] > 222 && Math.max(p[i], p[i + 1], p[i + 2]) - Math.min(p[i], p[i + 1], p[i + 2]) < 22; };
				const bg = new Uint8Array(W * H);
				const st = [];
				for (let i = 0; i < W; i++) st.push(i, (H - 1) * W + i);
				for (let j = 0; j < H; j++) st.push(j * W, j * W + W - 1);
				while (st.length) {
					const k = st.pop();
					if (bg[k] || !bgLike(k)) continue;
					bg[k] = 1;
					const xx = k % W, yy = (k / W) | 0;
					if (xx > 0) st.push(k - 1);
					if (xx < W - 1) st.push(k + 1);
					if (yy > 0) st.push(k - W);
					if (yy < H - 1) st.push(k + W);
				}
				for (let k = 0; k < W * H; k++) if (bg[k]) p[k * 4 + 3] = 0;
			}
			x.putImageData(d, 0, 0);

			/* ---------- 4. обрезать по содержимому ---------- */
			let minX = W, minY = H, maxX = -1, maxY = -1;
			for (let k = 0; k < W * H; k++) if (p[k * 4 + 3] > 40) {
				const xx = k % W, yy = (k / W) | 0;
				if (xx < minX) minX = xx; if (xx > maxX) maxX = xx;
				if (yy < minY) minY = yy; if (yy > maxY) maxY = yy;
			}
			const bw = maxX - minX + 1, bh = maxY - minY + 1;

			/* ---------- 5. уменьшить до h «пикселей» (усреднение) ---------- */
			const h = it.h;
			const w = Math.max(1, Math.round((bw / bh) * h));
			const s = document.createElement('canvas');
			s.width = w; s.height = h;
			const sx = s.getContext('2d', { willReadFrequently: true });
			sx.imageSmoothingEnabled = true;
			sx.imageSmoothingQuality = 'high';
			sx.drawImage(c, minX, minY, bw, bh, 0, 0, w, h);
			const sd = sx.getImageData(0, 0, w, h);
			const q = sd.data;

			/* ---------- 6. стилизация: насыщенность, контраст, мало оттенков, чёткий край ---------- */
			const lv = 7; // уровней на канал — «иконка», а не фото
			for (let i = 0; i < q.length; i += 4) {
				if (q[i + 3] < 110) { q[i + 3] = 0; continue; }
				q[i + 3] = 255;
				let [r, g, b] = [q[i], q[i + 1], q[i + 2]];
				const m = (r + g + b) / 3;
				r = m + (r - m) * 1.35; g = m + (g - m) * 1.35; b = m + (b - m) * 1.35; // ярче цвет
				r = (r - 128) * 1.12 + 132; g = (g - 128) * 1.12 + 132; b = (b - 128) * 1.12 + 132; // контраст
				const qz = (v) => Math.round(Math.max(0, Math.min(255, v)) / (255 / (lv - 1))) * (255 / (lv - 1));
				q[i] = qz(r); q[i + 1] = qz(g); q[i + 2] = qz(b);
			}
			/* ---------- 7. рамка картины (портрет, череп) и тонкий светлый контур (чтобы тёмное читалось на чёрном) ---------- */
			const F = it.frame ? 2 : 0;
			const ow = w + 2 + F * 2, oh = h + 2 + F * 2;
			const o = new Uint8ClampedArray(ow * oh * 4);
			const put = (xx, yy, r, g, b) => { const i = (yy * ow + xx) * 4; o[i] = r; o[i + 1] = g; o[i + 2] = b; o[i + 3] = 255; };
			if (F) {
				const fr = [1, 3, 5].map((k) => parseInt(it.frame.slice(k, k + 2), 16));
				for (let yy = 1; yy < oh - 1; yy++) for (let xx = 1; xx < ow - 1; xx++) {
					const edge = xx === 1 || yy === 1 || xx === ow - 2 || yy === oh - 2;
					put(xx, yy, ...(edge ? fr : fr.map((v) => v * 0.55)));
				}
			}
			for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) {
				const i = (yy * w + xx) * 4;
				if (q[i + 3]) put(xx + 1 + F, yy + 1 + F, q[i], q[i + 1], q[i + 2]);
			}
			const alpha = (xx, yy) => xx >= 0 && yy >= 0 && xx < ow && yy < oh && o[(yy * ow + xx) * 4 + 3] === 255;
			const edge = [];
			for (let yy = 0; yy < oh; yy++) for (let xx = 0; xx < ow; xx++)
				if (!alpha(xx, yy) && (alpha(xx - 1, yy) || alpha(xx + 1, yy) || alpha(xx, yy - 1) || alpha(xx, yy + 1))) edge.push([xx, yy]);
			for (const [xx, yy] of edge) { const i = (yy * ow + xx) * 4; o[i] = 92; o[i + 1] = 96; o[i + 2] = 98; o[i + 3] = 255; }

			/* ---------- 8. увеличить без размытия ---------- */
			const big = document.createElement('canvas');
			big.width = ow * SCALE; big.height = oh * SCALE;
			const bx = big.getContext('2d');
			const tmp = document.createElement('canvas');
			tmp.width = ow; tmp.height = oh;
			tmp.getContext('2d').putImageData(new ImageData(o, ow, oh), 0, 0);
			bx.imageSmoothingEnabled = false;
			bx.drawImage(tmp, 0, 0, ow * SCALE, oh * SCALE);
			return big.toDataURL('image/png');
		},
		[url, it, SCALE]
	);
	const file = join(OUT, it.id + '.png');
	writeFileSync(file, Buffer.from(png.split(',')[1], 'base64'));
	console.log('[artifact-icons]', it.id);
}
await browser.close();
