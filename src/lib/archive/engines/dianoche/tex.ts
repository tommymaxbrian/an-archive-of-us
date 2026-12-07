/**
 * DIA NOCHE — текстуры, нарисованные кодом на маленьких холстах (32–128 px), как в играх PS2.
 * Никаких файлов, кроме фото лиц друзей (static/media/characters/dia-noche/).
 * Цвета без перевода в линейное пространство — свет считается «по-старому», как на PS2.
 */
import * as T from 'three';

type Draw = (c: CanvasRenderingContext2D, w: number, h: number) => void;

let seed = 7;
export const rand = () => {
	seed = (seed * 16807) % 2147483647;
	return seed / 2147483647;
};

/** Холст → текстура; rx/ry — повтор по ширине/высоте */
export function canvasTex(w: number, h: number, draw: Draw, rx = 1, ry = 1, nearest = false) {
	const cv = document.createElement('canvas');
	cv.width = w;
	cv.height = h;
	const c = cv.getContext('2d')!;
	draw(c, w, h);
	const t = new T.CanvasTexture(cv);
	t.wrapS = t.wrapT = T.RepeatWrapping;
	t.repeat.set(rx, ry);
	if (nearest) t.magFilter = t.minFilter = T.NearestFilter;
	else t.minFilter = T.LinearMipmapLinearFilter;
	return t;
}

/** Тот же рисунок, другой повтор (картинка общая) */
export function rep(t: T.Texture, rx: number, ry = 1) {
	const c = t.clone();
	c.repeat.set(rx, ry);
	c.needsUpdate = true;
	return c;
}

/** Шум «грязи» поверх заливки — чтобы стены не были пластиковыми */
export function grime(c: CanvasRenderingContext2D, w: number, h: number, a = 0.08, n = 400) {
	for (let i = 0; i < n; i++) {
		const v = rand() < 0.5 ? 0 : 255;
		c.fillStyle = `rgba(${v},${v},${v},${rand() * a})`;
		c.fillRect(rand() * w, rand() * h, 1 + rand() * 2, 1 + rand() * 2);
	}
}

/* ---------- материалы бара ---------- */

/** Стена зала: светло-серая, снизу тёмная панель (как на фото) */
export const wallIn = () =>
	canvasTex(64, 64, (c, w, h) => {
		c.fillStyle = '#b9b3b8';
		c.fillRect(0, 0, w, h);
		c.fillStyle = '#3c3a42';
		c.fillRect(0, h * 0.64, w, h * 0.36);
		c.fillStyle = '#56535c';
		c.fillRect(0, h * 0.64, w, 2);
		grime(c, w, h, 0.1, 300);
	});

/** Полоса красных подтёков под потолком (фишка Dia Noche), с прозрачностью */
export const drips = () =>
	canvasTex(128, 32, (c, w, h) => {
		c.fillStyle = '#c4121c';
		c.fillRect(0, 0, w, 7);
		for (let x = 0; x < w; x += 2) {
			const len = 4 + rand() * (rand() < 0.2 ? h - 6 : 12);
			c.fillRect(x, 0, 2 + (rand() < 0.3 ? 1 : 0), len);
			c.fillStyle = rand() < 0.5 ? '#c4121c' : '#a80d18';
		}
	});

export const floorWood = () =>
	canvasTex(64, 64, (c, w, h) => {
		for (let y = 0; y < h; y += 8) {
			const off = (y / 8) % 2 ? 20 : 0;
			for (let x = -off; x < w; x += 40) {
				const l = 70 + rand() * 25;
				c.fillStyle = `rgb(${l + 30},${l + 8},${l - 12})`;
				c.fillRect(x, y, 40, 8);
				c.fillStyle = 'rgba(0,0,0,.35)';
				c.fillRect(x, y, 1, 8);
			}
			c.fillStyle = 'rgba(0,0,0,.4)';
			c.fillRect(0, y, w, 1);
		}
		grime(c, w, h, 0.1, 200);
	});

export const ceilingTiles = () =>
	canvasTex(32, 32, (c, w, h) => {
		c.fillStyle = '#c9c6cc';
		c.fillRect(0, 0, w, h);
		grime(c, w, h, 0.12, 120);
		c.fillStyle = '#8d8a92';
		c.fillRect(0, 0, w, 1);
		c.fillRect(0, 0, 1, h);
	});

export const paving = () =>
	canvasTex(32, 32, (c, w, h) => {
		c.fillStyle = '#8f8a84';
		c.fillRect(0, 0, w, h);
		grime(c, w, h, 0.15, 200);
		c.fillStyle = '#6d6863';
		for (let i = 0; i < w; i += 16) {
			c.fillRect(i, 0, 1, h);
			c.fillRect(0, i, w, 1);
		}
	});

export const asphalt = () =>
	canvasTex(32, 32, (c, w, h) => {
		c.fillStyle = '#3a3a40';
		c.fillRect(0, 0, w, h);
		grime(c, w, h, 0.2, 260);
	});

/** Фасад: кремовая штукатурка, снизу коричневый цоколь */
export const facade = () =>
	canvasTex(64, 64, (c, w, h) => {
		c.fillStyle = '#d8c7a4';
		c.fillRect(0, 0, w, h);
		grime(c, w, h, 0.12, 300);
		c.fillStyle = '#7a5b3e';
		c.fillRect(0, h * 0.62, w, h * 0.38);
		c.fillStyle = '#5c432d';
		c.fillRect(0, h * 0.62, w, 2);
	});

/** Верхние этажи: окна со ставнями, кое-где свет */
export const upperFloors = (lit = 0.35) =>
	canvasTex(64, 64, (c, w, h) => {
		c.fillStyle = '#cdb994';
		c.fillRect(0, 0, w, h);
		grime(c, w, h, 0.12, 200);
		for (let y = 6; y < h; y += 32)
			for (let x = 8; x < w; x += 32) {
				const on = rand() < lit;
				c.fillStyle = on ? '#ffcf7a' : '#1d1d2a';
				c.fillRect(x, y, 14, 20);
				c.fillStyle = '#6a4b33';
				c.fillRect(x - 3, y, 3, 20);
				c.fillRect(x + 14, y, 3, 20);
				c.fillStyle = '#e8dcc0';
				c.fillRect(x - 3, y + 20, 20, 2);
			}
	});

/** Полка бара: бутылки разных цветов в красной подсветке */
export const bottles = () =>
	canvasTex(128, 64, (c, w, h) => {
		c.fillStyle = '#1a0608';
		c.fillRect(0, 0, w, h);
		const cols = ['#e9e2c8', '#3a7a3a', '#7a2a14', '#c98a2a', '#2a3a7a', '#dddddd', '#8a1a2a', '#d4b04a'];
		for (const row of [4, 36]) {
			let x = 2;
			while (x < w - 6) {
				const bw = 4 + Math.floor(rand() * 4);
				const bh = 18 + Math.floor(rand() * 9);
				c.fillStyle = cols[Math.floor(rand() * cols.length)];
				c.fillRect(x, row + 28 - bh, bw, bh);
				c.fillRect(x + bw / 2 - 1, row + 28 - bh - 5, 2, 5);
				c.fillStyle = 'rgba(255,255,255,.35)';
				c.fillRect(x + 1, row + 28 - bh + 3, 1, bh - 6);
				c.fillStyle = 'rgba(255,255,255,.8)';
				c.fillRect(x, row + 28 - bh * 0.55, bw, 4);
				x += bw + 1 + Math.floor(rand() * 2);
			}
			c.fillStyle = '#ff2030';
			c.fillRect(0, row + 28, w, 2);
		}
	});

/** Пластинка: чёрный диск, цветная яблочко-этикетка */
export const vinylTex = (label: string) =>
	canvasTex(32, 32, (c, w) => {
		c.fillStyle = '#0b0b0d';
		c.beginPath();
		c.arc(w / 2, w / 2, w / 2, 0, 7);
		c.fill();
		c.strokeStyle = '#26262c';
		for (let r = 6; r < 15; r += 2) {
			c.beginPath();
			c.arc(w / 2, w / 2, r, 0, 7);
			c.stroke();
		}
		c.fillStyle = label;
		c.beginPath();
		c.arc(w / 2, w / 2, 5, 0, 7);
		c.fill();
		c.fillStyle = '#000';
		c.fillRect(w / 2 - 1, w / 2 - 1, 2, 2);
	});

/** Вывеска: красно-чёрный круг и надпись */
export const logoTex = () =>
	canvasTex(64, 80, (c, w, h) => {
		c.fillStyle = '#f2efe8';
		c.fillRect(0, 0, w, h);
		c.fillStyle = '#d0141c';
		c.beginPath();
		c.arc(w / 2, 26, 18, Math.PI, 0);
		c.fill();
		c.fillStyle = '#111';
		c.beginPath();
		c.arc(w / 2, 26, 18, 0, Math.PI);
		c.fill();
		c.fillStyle = '#f2efe8';
		c.fillRect(8, 25, w - 16, 3);
		c.fillStyle = '#111';
		c.font = 'bold 9px monospace';
		c.textAlign = 'center';
		c.fillText('DIA.NOCHE.', w / 2, 58);
		c.fillText('MUSICA', w / 2, 68);
	});

export const chalkTex = () =>
	canvasTex(48, 64, (c, w, h) => {
		c.fillStyle = '#1c1f1d';
		c.fillRect(0, 0, w, h);
		c.fillStyle = '#e8e8e0';
		c.font = '8px monospace';
		c.fillText('COCTELES', 4, 12);
		c.fillStyle = '#ff6a8a';
		c.fillText('6€', 30, 22);
		c.fillStyle = '#e8e8e0';
		c.fillText('•Apero', 4, 34);
		c.fillText('•Long Isl', 4, 44);
		c.fillText('•Gin', 4, 54);
		c.strokeStyle = '#7a5b3e';
		c.lineWidth = 3;
		c.strokeRect(0, 0, w, h);
	});

/** Психоделическая картина с грибами над стойкой */
export const shroomTex = () =>
	canvasTex(32, 32, (c, w, h) => {
		c.fillStyle = '#2a1a5a';
		c.fillRect(0, 0, w, h);
		const cols = ['#ff3ea5', '#3ef0ff', '#e4ff3a', '#ff8a2a'];
		for (let i = 0; i < 5; i++) {
			const x = 4 + rand() * 24;
			const y = 10 + rand() * 14;
			c.fillStyle = '#f4e8d0';
			c.fillRect(x - 1, y, 3, 8);
			c.fillStyle = cols[i % 4];
			c.beginPath();
			c.arc(x, y, 4 + rand() * 3, Math.PI, 0);
			c.fill();
		}
	});

/** Полосатая красно-белая драпировка на потолке над диджеем */
export const stripes = () =>
	canvasTex(16, 16, (c, w, h) => {
		c.fillStyle = '#e8e2e6';
		c.fillRect(0, 0, w, h);
		c.fillStyle = '#d01828';
		c.fillRect(0, 0, w / 2, h);
	});

export const tiles = () =>
	canvasTex(32, 32, (c, w, h) => {
		c.fillStyle = '#d9dde0';
		c.fillRect(0, 0, w, h);
		c.fillStyle = '#9aa3a8';
		for (let i = 0; i < w; i += 8) {
			c.fillRect(i, 0, 1, h);
			c.fillRect(0, i, w, 1);
		}
		grime(c, w, h, 0.1, 80);
	});

export const crosswalk = () =>
	canvasTex(32, 8, (c, w, h) => {
		c.fillStyle = '#3a3a40';
		c.fillRect(0, 0, w, h);
		c.fillStyle = '#d8d6cc';
		for (let x = 0; x < w; x += 8) c.fillRect(x, 0, 4, h);
	});

/** Экран телевизора — перерисовывается раз в кадр-другой (визуализатор) */
export function screenTex() {
	const cv = document.createElement('canvas');
	cv.width = 48;
	cv.height = 28;
	const c = cv.getContext('2d')!;
	const t = new T.CanvasTexture(cv);
	const draw = (time: number) => {
		c.fillStyle = '#12002a';
		c.fillRect(0, 0, 48, 28);
		for (let i = 0; i < 12; i++) {
			const v = Math.abs(Math.sin(time * 3 + i * 0.7) * Math.sin(time * 1.3 + i)) * 22;
			c.fillStyle = i % 2 ? '#ff3ea5' : '#3ef0ff';
			c.fillRect(2 + i * 3.8, 26 - v, 3, v);
		}
		c.fillStyle = '#ffcf3a';
		c.beginPath();
		c.arc(24 + Math.sin(time) * 10, 9, 4, 0, 7);
		c.fill();
		t.needsUpdate = true;
	};
	draw(0);
	return { t, draw };
}

/** Простое «игровое» лицо для фоновых людей */
export const plainFace = (skin: string, hair = '#222') =>
	canvasTex(
		16,
		16,
		(c, w, h) => {
			c.fillStyle = skin;
			c.fillRect(0, 0, w, h);
			c.fillStyle = hair;
			c.fillRect(0, 0, w, 3);
			c.fillStyle = '#1a1010';
			c.fillRect(4, 6, 2, 2);
			c.fillRect(10, 6, 2, 2);
			c.fillStyle = 'rgba(0,0,0,.35)';
			c.fillRect(4, 5, 3, 1);
			c.fillRect(9, 5, 3, 1);
			c.fillRect(7, 8, 2, 3);
			c.fillStyle = '#7a3030';
			c.fillRect(5, 12, 6, 1);
		},
		1,
		1,
		true
	);

/**
 * Лицо друга из фото: вырезаем лицо (crop — доли картинки), уменьшаем до 64×64
 * и чуть «постеризуем» — получается текстура уровня PS2. Пока фото грузится — простое лицо.
 */
export function photoFace(src: string, crop: [number, number, number, number], skin: string) {
	const cv = document.createElement('canvas');
	cv.width = cv.height = 64;
	const c = cv.getContext('2d')!;
	c.fillStyle = skin;
	c.fillRect(0, 0, 64, 64);
	const t = new T.CanvasTexture(cv);
	const img = new Image();
	img.onload = () => {
		const [x, y, w, h] = crop;
		c.drawImage(img, x * img.width, y * img.height, w * img.width, h * img.height, 0, 0, 64, 64);
		const d = c.getImageData(0, 0, 64, 64);
		for (let i = 0; i < d.data.length; i += 4)
			for (let k = 0; k < 3; k++) d.data[i + k] = Math.min(255, Math.round((d.data[i + k] * 1.08) / 16) * 16);
		c.putImageData(d, 0, 0);
		t.needsUpdate = true;
	};
	img.src = src;
	return t;
}
