import { test, expect } from '@playwright/test';

/*
 * Окно «Балкон» (static/balcony/index.html) — обычный HTML вне SvelteKit,
 * поэтому общая фикстура (ждёт data-ready) не подходит: ошибки ловим здесь сами.
 */
test('балкон: окно с листами, колесо и клавиши листают, видео без звука, всё на месте', async ({ page }) => {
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
	await expect(cnt).toHaveText('01/05');
	await expect(page.locator('#s1')).toHaveClass(/on/);

	// обычной прокрутки нет
	expect(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight + 1)).toBe(true);

	// листаем до конца: колесо (на телефоне — кнопка), потом клавиши
	const box = await page.locator('#win').boundingBox();
	if (box) await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
	for (let i = 2; i <= 5; i++) {
		if (test.info().project.name === 'mobile') await page.locator('#next').click();
		else await page.mouse.wheel(0, 120);
		await expect(cnt).toHaveText(`0${i}/05`);
		await page.waitForTimeout(950); // пауза от случайных пропусков
	}
	await page.keyboard.press('ArrowUp');
	await expect(cnt).toHaveText('04/05');
	await page.keyboard.press('Home');
	await expect(cnt).toHaveText('01/05');

	// все видео — без звука и без плеера
	const vids = await page.evaluate(() => [...document.querySelectorAll('video')].map((v) => [v.muted, v.controls]));
	for (const [muted, controls] of vids) { expect(muted).toBe(true); expect(controls).toBe(false); }

	const broken = await page.evaluate(() =>
		[...document.images].filter((i) => !i.complete || i.naturalWidth === 0).map((i) => i.src)
	);
	expect(broken).toEqual([]);
	expect(errors).toEqual([]);
});
