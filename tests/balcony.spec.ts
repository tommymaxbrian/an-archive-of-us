import { test, expect } from '@playwright/test';

/*
 * Отдельная страница «Балкон» (static/balcony/index.html) — обычный HTML вне SvelteKit,
 * поэтому общая фикстура (ждёт data-ready) не подходит: ошибки ловим здесь сами.
 */
test('балкон: открывается, все фото и видео на месте, без ошибок', async ({ page }) => {
	const errors: string[] = [];
	page.on('pageerror', (e) => errors.push(e.message));
	page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
	page.on('response', (r) => r.status() >= 400 && errors.push(`${r.status()} ${r.url()}`));
	page.on('request', (r) => {
		const h = new URL(r.url()).hostname;
		if (!['localhost', '127.0.0.1'].includes(h) && !r.url().startsWith('data:')) errors.push('external ' + r.url());
	});

	await page.goto('./balcony/');
	await expect(page.locator('#intro .title')).toBeVisible();

	// прокрутить до конца, чтобы подгрузились все кадры и видео
	const h = await page.evaluate(() => document.body.scrollHeight);
	for (let y = 0; y < h; y += 900) {
		await page.evaluate((y) => scrollTo(0, y), y);
		await page.waitForTimeout(60);
	}
	await page.waitForTimeout(1500);

	const broken = await page.evaluate(() =>
		[...document.images].filter((i) => i.getAttribute('src') && (!i.complete || i.naturalWidth === 0)).map((i) => i.src)
	);
	expect(broken).toEqual([]);

	// магнитофон: четыре кассеты, переключение работает
	await page.locator('#tapes').scrollIntoViewIfNeeded();
	await expect(page.locator('#tList .tp')).toHaveCount(4);
	await page.locator('#tList .tp').nth(2).click();
	await expect(page.locator('#tList .tp').nth(2)).toHaveAttribute('aria-pressed', 'true');

	expect(errors).toEqual([]);
});
