/**
 * DIA NOCHE — текстуры, нарисованные кодом на холстах 64–256 px, как в играх PS2/PC начала 2000-х.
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
	else {
		t.minFilter = T.LinearMipmapLinearFilter;
		// анизотропия — пол и стены под углом не «рябят»
		t.anisotropy = 4;
	}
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
	canvasTex(128, 128, (c, w, h) => {
		const g = c.createLinearGradient(0, 0, 0, h * 0.64);
		g.addColorStop(0, '#c2bcc2');
		g.addColorStop(1, '#aea8b0');
		c.fillStyle = g;
		c.fillRect(0, 0, w, h);
		grime(c, w, h * 0.64, 0.06, 500);
		// тёмная панель внизу и светлая планка
		c.fillStyle = '#3a3842';
		c.fillRect(0, h * 0.64, w, h * 0.36);
		c.fillStyle = '#5a5762';
		c.fillRect(0, h * 0.64, w, 3);
		c.fillStyle = 'rgba(0,0,0,.25)';
		for (let x = 0; x < w; x += 32) c.fillRect(x, h * 0.66, 1, h * 0.34);
		grime(c, w, h, 0.05, 300);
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
	canvasTex(128, 128, (c, w, h) => {
		for (let y = 0; y < h; y += 16) {
			const off = (y / 16) % 2 ? 40 : 0;
			for (let x = -off; x < w; x += 80) {
				const l = 72 + rand() * 26;
				c.fillStyle = `rgb(${l + 34},${l + 10},${l - 14})`;
				c.fillRect(x, y, 80, 16);
				// волокна
				c.strokeStyle = 'rgba(40,20,5,.18)';
				for (let k = 0; k < 4; k++) {
					c.beginPath();
					const yy = y + 2 + rand() * 12;
					c.moveTo(x, yy);
					c.bezierCurveTo(x + 25, yy + rand() * 3 - 1.5, x + 50, yy + rand() * 3 - 1.5, x + 80, yy);
					c.stroke();
				}
				c.fillStyle = 'rgba(0,0,0,.4)';
				c.fillRect(x, y, 1, 16);
			}
			c.fillStyle = 'rgba(0,0,0,.45)';
			c.fillRect(0, y, w, 1);
		}
		grime(c, w, h, 0.08, 300);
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
	canvasTex(64, 64, (c, w) => {
		c.fillStyle = '#0b0b0d';
		c.beginPath();
		c.arc(w / 2, w / 2, w / 2, 0, 7);
		c.fill();
		for (let r = 11; r < 31; r += 1.5) {
			c.strokeStyle = r % 3 < 1.5 ? '#202026' : '#141418';
			c.beginPath();
			c.arc(w / 2, w / 2, r, 0, 7);
			c.stroke();
		}
		// блик
		c.strokeStyle = 'rgba(255,255,255,.12)';
		c.lineWidth = 3;
		c.beginPath();
		c.arc(w / 2, w / 2, 22, -0.9, -0.3);
		c.stroke();
		c.fillStyle = label;
		c.beginPath();
		c.arc(w / 2, w / 2, 10, 0, 7);
		c.fill();
		c.fillStyle = '#000';
		c.beginPath();
		c.arc(w / 2, w / 2, 1.5, 0, 7);
		c.fill();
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

/*
 * Лица. Голова — сфера, передняя часть которой получает UV «как маска»:
 * глаза на высоте ~35% картинки сверху, рот ~68%, щёки — по краям. Картинка 128×176 (пропорции лица).
 */
const FW = 128;
const FH = 176;

/** Края лица плавно уходят в цвет кожи — шва с остальной головой не видно */
function feather(c: CanvasRenderingContext2D, skin: string) {
	const edge = (x0: number, y0: number, x1: number, y1: number) => {
		const g = c.createLinearGradient(x0, y0, x1, y1);
		g.addColorStop(0, skin);
		g.addColorStop(1, 'rgba(0,0,0,0)');
		return g;
	};
	const e = 14;
	c.fillStyle = edge(0, 0, e, 0);
	c.fillRect(0, 0, e, FH);
	c.fillStyle = edge(FW, 0, FW - e, 0);
	c.fillRect(FW - e, 0, e, FH);
	c.fillStyle = edge(0, FH, 0, FH - e);
	c.fillRect(0, FH - e, FW, e);
}

/** Простое «игровое» лицо для бармена и людей вокруг: брови, глаза, нос, рот, лёгкие тени */
export const plainFace = (skin: string, hair = '#222', beard = false) =>
	canvasTex(FW, FH, (c, w, h) => {
		c.fillStyle = skin;
		c.fillRect(0, 0, w, h);
		// мягкие тени: глазницы, под скулами, под носом
		const shade = (x: number, y: number, rx: number, ry: number, a: number) => {
			const g = c.createRadialGradient(x, y, 1, x, y, Math.max(rx, ry));
			g.addColorStop(0, `rgba(60,20,10,${a})`);
			g.addColorStop(1, 'rgba(60,20,10,0)');
			c.fillStyle = g;
			c.beginPath();
			c.ellipse(x, y, rx, ry, 0, 0, 7);
			c.fill();
		};
		const ey = h * 0.355;
		shade(w * 0.31, ey, 17, 11, 0.28);
		shade(w * 0.69, ey, 17, 11, 0.28);
		shade(w * 0.5, h * 0.565, 10, 6, 0.3);
		shade(w * 0.2, h * 0.6, 12, 22, 0.12);
		shade(w * 0.8, h * 0.6, 12, 22, 0.12);
		// брови
		c.fillStyle = hair;
		c.fillRect(w * 0.2, ey - 15, 22, 5);
		c.fillRect(w * 0.6, ey - 15, 22, 5);
		// глаза: белок, радужка, блик
		for (const x of [w * 0.31, w * 0.69]) {
			c.fillStyle = '#efe8e0';
			c.beginPath();
			c.ellipse(x, ey, 10, 5, 0, 0, 7);
			c.fill();
			c.fillStyle = '#3a2618';
			c.beginPath();
			c.arc(x, ey, 4.5, 0, 7);
			c.fill();
			c.fillStyle = '#fff';
			c.fillRect(x + 1, ey - 3, 2, 2);
			c.strokeStyle = 'rgba(30,10,5,.7)';
			c.lineWidth = 2;
			c.beginPath();
			c.ellipse(x, ey, 10, 5, 0, Math.PI, 0);
			c.stroke();
		}
		// нос — блик и ноздри
		c.fillStyle = 'rgba(255,240,220,.25)';
		c.fillRect(w * 0.48, h * 0.4, 5, 20);
		c.fillStyle = 'rgba(70,25,15,.5)';
		c.fillRect(w * 0.43, h * 0.55, 5, 3);
		c.fillRect(w * 0.53, h * 0.55, 5, 3);
		// рот
		c.fillStyle = '#8a3a34';
		c.beginPath();
		c.ellipse(w * 0.5, h * 0.68, 15, 4, 0, 0, 7);
		c.fill();
		c.fillStyle = 'rgba(30,5,5,.6)';
		c.fillRect(w * 0.5 - 14, h * 0.68 - 1, 28, 2);
		if (beard) {
			c.fillStyle = hair;
			c.globalAlpha = 0.75;
			c.beginPath();
			c.ellipse(w * 0.5, h * 0.8, w * 0.42, h * 0.17, 0, 0, Math.PI);
			c.fill();
			c.fillRect(w * 0.08, h * 0.62, w * 0.84, h * 0.2);
			c.globalAlpha = 1;
			c.fillStyle = '#8a3a34';
			c.fillRect(w * 0.5 - 12, h * 0.68 - 2, 24, 5);
		}
		grime(c, w, h, 0.05, 160);
	});

/** Точки на фото друга (доли ширины/высоты картинки): центры глаз и рта */
export interface FaceMarks {
	eyeL: [number, number];
	eyeR: [number, number];
	mouth: [number, number];
}

/** Размер текстуры лица из фото — вдвое больше нарисованного, чтобы фото не «мылилось» */
const PW = 256;
const PH = 352;

/**
 * Лицо друга из фото. Фото ставится по точкам: глаза — на линию глаз головы (35,5% сверху, 31% и 69% по ширине),
 * рот — на 68%; наклон головы на фото выравнивается. Вокруг лица — мягкий овал в цвет кожи, поэтому
 * края фото (волосы, фон) не видны и шва с головой нет. Лёгкая резкость — фото в игре не расплывается.
 * onSkin получает цвет кожи с фото — им красится остальная голова, шея и руки.
 */
export function photoFace(src: string, m: FaceMarks, skin: string, onSkin?: (c: string) => void) {
	const cv = document.createElement('canvas');
	cv.width = PW;
	cv.height = PH;
	const c = cv.getContext('2d', { willReadFrequently: true })!;
	c.fillStyle = skin;
	c.fillRect(0, 0, PW, PH);
	const t = new T.CanvasTexture(cv);
	t.minFilter = T.LinearMipmapLinearFilter;
	t.anisotropy = 8;
	const img = new Image();
	img.onload = () => {
		const W = img.width;
		const H = img.height;
		const eL = [m.eyeL[0] * W, m.eyeL[1] * H];
		const eR = [m.eyeR[0] * W, m.eyeR[1] * H];
		const mo = [m.mouth[0] * W, m.mouth[1] * H];
		const mid = [(eL[0] + eR[0]) / 2, (eL[1] + eR[1]) / 2];
		const ang = Math.atan2(eR[1] - eL[1], eR[0] - eL[0]);
		const eyeD = Math.hypot(eR[0] - eL[0], eR[1] - eL[1]);
		// расстояние «глаза → рот» поперёк линии глаз
		const mdy = -(mo[0] - mid[0]) * Math.sin(ang) + (mo[1] - mid[1]) * Math.cos(ang);
		const sx = (0.38 * PW) / eyeD;
		const sy = Math.max(sx * 0.8, Math.min(sx * 1.25, (0.325 * PH) / mdy));
		// фото — на отдельный холст, потом мягкий овал
		const ph = document.createElement('canvas');
		ph.width = PW;
		ph.height = PH;
		const q = ph.getContext('2d', { willReadFrequently: true })!;
		q.imageSmoothingQuality = 'high';
		q.translate(0.5 * PW, 0.355 * PH);
		q.scale(sx, sy);
		q.rotate(-ang);
		q.translate(-mid[0], -mid[1]);
		q.drawImage(img, 0, 0);
		q.setTransform(1, 0, 0, 1, 0, 0);
		sharpen(q, PW, PH, 0.45);
		// цвет кожи: самый светлый из участков щёк и лба (тень, волосы и фон не мешают)
		const avg = (x0: number, y0: number) => {
			const d = q.getImageData(PW * x0, PH * y0, PW * 0.08, PH * 0.05).data;
			const s = [0, 0, 0];
			for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) s[k] += d[i + k];
			return s.map((v) => Math.round(v / (d.length / 4)));
		};
		// две щеки, лоб, нос: убираем самый тёмный (волосы/тень) и самый светлый (блик), остальное усредняем
		const ps = [avg(0.24, 0.52), avg(0.68, 0.52), avg(0.46, 0.2), avg(0.46, 0.5)].sort((p, o) => p[0] + p[1] + p[2] - (o[0] + o[1] + o[2])).slice(1, 3);
		const [r, g, b] = [0, 1, 2].map((k) => Math.round((ps[0][k] + ps[1][k]) / 2));
		const cs = `rgb(${r},${g},${b})`;
		// маска: овал лица непрозрачный, к краям — плавно в прозрачность
		q.globalCompositeOperation = 'destination-in';
		q.save();
		q.translate(0.5 * PW, 0.47 * PH);
		q.scale(1, (0.5 * PH) / (0.47 * PW));
		const gr = q.createRadialGradient(0, 0, 0, 0, 0, 0.47 * PW);
		gr.addColorStop(0, 'rgba(0,0,0,1)');
		gr.addColorStop(0.78, 'rgba(0,0,0,1)');
		gr.addColorStop(1, 'rgba(0,0,0,0)');
		q.fillStyle = gr;
		q.fillRect(-PW, -PH, PW * 2, PH * 2);
		q.restore();
		c.fillStyle = cs;
		c.fillRect(0, 0, PW, PH);
		c.drawImage(ph, 0, 0);
		onSkin?.(cs);
		t.needsUpdate = true;
	};
	img.src = src;
	return t;
}

/** Мягкая резкость (unsharp 3×3): маленькие фото после увеличения не выглядят мылом */
function sharpen(c: CanvasRenderingContext2D, w: number, h: number, k: number) {
	const im = c.getImageData(0, 0, w, h);
	const s = im.data;
	const o = new Uint8ClampedArray(s);
	for (let y = 1; y < h - 1; y++)
		for (let x = 1; x < w - 1; x++) {
			const i = (y * w + x) * 4;
			for (let ch = 0; ch < 3; ch++) {
				const n = s[i - 4 + ch] + s[i + 4 + ch] + s[i - w * 4 + ch] + s[i + w * 4 + ch];
				o[i + ch] = s[i + ch] + k * (4 * s[i + ch] - n);
			}
		}
	im.data.set(o);
	c.putImageData(im, 0, 0);
}

/** Табличка с надписью (PRIVADO, WC) */
export const signTex = (text: string, color: string) =>
	canvasTex(128, 48, (c, w, h) => {
		c.fillStyle = '#f2efe8';
		c.fillRect(0, 0, w, h);
		c.strokeStyle = color;
		c.lineWidth = 4;
		c.strokeRect(3, 3, w - 6, h - 6);
		c.fillStyle = color;
		c.font = 'bold 26px sans-serif';
		c.textAlign = 'center';
		c.textBaseline = 'middle';
		c.fillText(text, w / 2, h / 2 + 1);
	});

/** Мишень дартса: сектора чёрный/кремовый, кольца красный/зелёный */
export const dartsTex = () =>
	canvasTex(128, 128, (c, w) => {
		const r = w / 2;
		c.fillStyle = '#111';
		c.fillRect(0, 0, w, w);
		for (let i = 0; i < 20; i++) {
			const a0 = (i / 20) * Math.PI * 2 - Math.PI / 20;
			const a1 = a0 + Math.PI / 10;
			const seg = (r0: number, r1: number, col: string) => {
				c.fillStyle = col;
				c.beginPath();
				c.arc(r, r, r1, a0, a1);
				c.arc(r, r, r0, a1, a0, true);
				c.fill();
			};
			seg(6, 50, i % 2 ? '#e8dcc0' : '#151515');
			seg(46, 50, i % 2 ? '#2a8a3a' : '#c81e24');
			seg(28, 31, i % 2 ? '#2a8a3a' : '#c81e24');
		}
		c.fillStyle = '#2a8a3a';
		c.beginPath();
		c.arc(r, r, 6, 0, 7);
		c.fill();
		c.fillStyle = '#c81e24';
		c.beginPath();
		c.arc(r, r, 3, 0, 7);
		c.fill();
	});

/** Рольставень соседней витрины */
export const shutterTex = () =>
	canvasTex(64, 64, (c, w, h) => {
		c.fillStyle = '#5a5c62';
		c.fillRect(0, 0, w, h);
		for (let y = 0; y < h; y += 4) {
			c.fillStyle = 'rgba(255,255,255,.12)';
			c.fillRect(0, y, w, 1);
			c.fillStyle = 'rgba(0,0,0,.3)';
			c.fillRect(0, y + 3, w, 1);
		}
		grime(c, w, h, 0.12, 200);
	});
