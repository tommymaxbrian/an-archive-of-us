/**
 * ИЗМЕРЕНИЕ ГРОМКОСТИ ТРЕКОВ (для выравнивания на радио). Вызывается из scripts/tapes.mjs.
 * Считает «воспринимаемую» громкость по стандарту ITU-R BS.1770 (LUFS: K-фильтр + стробирование)
 * и пиковый уровень. Декодирование — в браузере через Playwright (уже есть в проекте для тестов):
 * сначала Microsoft Edge (умеет m4a/AAC), если его нет — встроенный Chromium (m4a тогда пропускается).
 * Ничего не отправляется в интернет: файлы отдаются браузеру с локального сервера 127.0.0.1.
 */
import http from 'node:http';
import fs from 'node:fs';

/**
 * @param {string[]} files — абсолютные пути
 * @returns {Promise<Record<string, { lufs: number, peak: number } | null>>}
 */
export async function measure(files) {
	const result = {};
	if (!files.length) return result;
	let chromium;
	try {
		({ chromium } = await import('playwright'));
	} catch {
		console.log('[loudness] Playwright не найден — громкость не измерена');
		return result;
	}

	// локальный сервер: /0, /1, … → файлы по порядку
	const server = http.createServer((req, res) => {
		const f = files[Number(req.url?.slice(1))];
		if (!f) return res.writeHead(404).end();
		res.writeHead(200, { 'content-type': 'application/octet-stream', 'access-control-allow-origin': '*' });
		fs.createReadStream(f).pipe(res);
	});
	await new Promise((r) => server.listen(0, '127.0.0.1', () => r(undefined)));
	const port = /** @type {import('node:net').AddressInfo} */ (server.address()).port;

	let browser;
	try {
		browser = await chromium.launch({ channel: 'msedge' });
	} catch {
		browser = await chromium.launch();
	}
	try {
		const page = await browser.newPage();
		for (let i = 0; i < files.length; i++) {
			const t0 = Date.now();
			try {
				result[files[i]] = await page.evaluate(analyse, `http://127.0.0.1:${port}/${i}`);
				const r = result[files[i]];
				console.log(`[loudness] ${files[i].split(/[\\/]/).slice(-2).join('/')}: ${r.lufs.toFixed(1)} LUFS, пик ${r.peak.toFixed(1)} dB (${((Date.now() - t0) / 1000).toFixed(1)} с)`);
			} catch (e) {
				result[files[i]] = null;
				console.log(`[loudness] не удалось измерить ${files[i]}: ${String(e).split('\n')[0]}`);
			}
		}
	} finally {
		await browser.close();
		server.close();
	}
	return result;
}

/** Выполняется в браузере: декодировать, K-фильтр, стробированная громкость (BS.1770-4) */
async function analyse(url) {
	const SR = 48000;
	const buf = await (await fetch(url)).arrayBuffer();
	const audio = await new OfflineAudioContext(2, 1, SR).decodeAudioData(buf);
	const ch = Math.min(2, audio.numberOfChannels);
	let peak = 0;
	for (let c = 0; c < ch; c++) {
		const d = audio.getChannelData(c);
		for (let i = 0; i < d.length; i++) {
			const a = Math.abs(d[i]);
			if (a > peak) peak = a;
		}
	}
	// K-фильтр: «полка» +4 дБ на высоких + срез низа 38 Гц
	const off = new OfflineAudioContext(ch, audio.length, SR);
	const src = off.createBufferSource();
	src.buffer = audio;
	const shelf = off.createBiquadFilter();
	shelf.type = 'highshelf';
	shelf.frequency.value = 1681.97;
	shelf.gain.value = 4;
	const hp = off.createBiquadFilter();
	hp.type = 'highpass';
	hp.frequency.value = 38.13;
	hp.Q.value = 0.5;
	src.connect(shelf).connect(hp).connect(off.destination);
	src.start();
	const k = await off.startRendering();
	// блоки 400 мс с шагом 100 мс
	const block = Math.round(0.4 * SR), step = Math.round(0.1 * SR);
	const data = [];
	for (let c = 0; c < ch; c++) data.push(k.getChannelData(c));
	const powers = [];
	for (let s = 0; s + block <= k.length; s += step) {
		let sum = 0;
		for (let c = 0; c < ch; c++) {
			const d = data[c];
			let acc = 0;
			for (let i = s; i < s + block; i++) acc += d[i] * d[i];
			sum += acc / block;
		}
		if (ch === 1) sum *= 2; // моно звучит из двух колонок
		powers.push(sum);
	}
	const L = (p) => -0.691 + 10 * Math.log10(p);
	const abs = powers.filter((p) => L(p) > -70);
	const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
	const rel = L(mean(abs)) - 10;
	const gated = abs.filter((p) => L(p) > rel);
	return { lufs: L(mean(gated)), peak: 20 * Math.log10(peak || 1e-9) };
}
