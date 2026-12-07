import { test, expect } from '@playwright/test';

/*
 * «Балкон» (static/balcony/index.html) — режим просмотра старой цифровой камеры.
 * Обычный HTML вне SvelteKit, поэтому общая фикстура (ждёт data-ready) не подходит: ошибки ловим здесь сами.
 */
test('балкон: камера листает файлы, видео крутится по кругу без звука и без плеера', async ({ page }) => {
	const errors: string[] = [];
	page.on('pageerror', (e) => errors.push(e.message));
	page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
	page.on('response', (r) => r.status() >= 400 && errors.push(`${r.status()} ${r.url()}`));
	page.on('request', (r) => {
		const h = new URL(r.url()).hostname;
		if (!['localhost', '127.0.0.1'].includes(h) && !r.url().startsWith('data:')) errors.push('external ' + r.url());
	});

	await page.goto('./balcony/');
	const cnt = page.locator('#cnt');
	await expect(cnt).toHaveText('1/10');

	// экран натянут на стекло фото камеры (перспектива)
	expect(await page.locator('#lcd').evaluate((e) => getComputedStyle(e).transform.startsWith('matrix3d'))).toBe(true);

	// обычной прокрутки нет, на экране один кадр
	expect(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight + 1)).toBe(true);
	await expect(page.locator('.frame.cur')).toHaveCount(1);

	// первый файл — видео: играет сам, без звука, без элементов плеера
	const vid = page.locator('.frame.cur video');
	await expect.poll(() => vid.evaluate((v: HTMLVideoElement) => !v.paused && v.currentTime > 0), { timeout: 10000 }).toBe(true);

	// листание: колесо (на телефоне — крупная кнопка под камерой), стрелки, Home/End
	const box = await page.locator('.lcd').boundingBox();
	if (box) await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
	if (test.info().project.name === 'mobile') await page.locator('.m-next').click();
	else await page.mouse.wheel(0, 120);
	await expect(cnt).toHaveText('2/10');
	await page.waitForTimeout(700);
	await page.keyboard.press('ArrowRight');
	await expect(cnt).toHaveText('3/10');
	await page.keyboard.press('End');
	await expect(cnt).toHaveText('10/10');
	await page.keyboard.press('ArrowRight'); // по кругу, как на камере
	await expect(cnt).toHaveText('1/10');

	// короткое видео (файл 5, 4 с): через 6 с всё ещё на нём и всё ещё играет
	for (let i = 0; i < 4; i++) { await page.keyboard.press('ArrowRight'); await page.waitForTimeout(250); }
	await expect(cnt).toHaveText('5/10');
	await page.waitForTimeout(6000);
	await expect(cnt).toHaveText('5/10');
	expect(await page.locator('.frame.cur video').evaluate((v: HTMLVideoElement) => !v.paused)).toBe(true);

	const vids = await page.evaluate(() => [...document.querySelectorAll('video')].map((v) => [v.muted, v.controls]));
	for (const [muted, controls] of vids) { expect(muted).toBe(true); expect(controls).toBe(false); }

	const broken = await page.evaluate(() => [...document.images].filter((i) => !i.complete || i.naturalWidth === 0).map((i) => i.src));
	expect(broken).toEqual([]);
	expect(errors).toEqual([]);
});
