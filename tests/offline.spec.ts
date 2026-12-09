import { test, expect } from '@playwright/test';

// Здесь Service Worker разрешён — проверяем настоящий офлайн-режим.
test.use({ serviceWorkers: 'allow' });

test('после первого посещения сайт открывается без интернета', async ({ page, context, browserName }) => {
	test.skip(browserName !== 'chromium', 'офлайн-эмуляция проверяется в Chromium');
	// знакомство с jarvito уже пройдено (иначе терминал первого входа закрывает заставку)
	await page.addInitScript(() => {
		if (!localStorage.getItem('aaou:jarvito:v2')) localStorage.setItem('aaou:jarvito:v2', JSON.stringify({ name: 'тест', intro: true, quiet: true }));
	});

	await page.goto('./');
	// ждём, пока Service Worker установится и сохранит оболочку сайта
	await page.evaluate(async () => {
		const reg = await navigator.serviceWorker.ready;
		return reg.active?.state;
	});
	await page.waitForFunction(async () => (await caches.keys()).some((k) => k.startsWith('aaou-shell-')));

	await context.setOffline(true);
	await page.goto('./');
	// ждём, пока JavaScript подключится (без него кнопка PRESS PLAY не работает)
	await page.locator('html[data-ready="true"]').waitFor({ state: 'attached', timeout: 10_000 });
	// фон заставки (картинка макета) тоже должен быть сохранён
	await expect.poll(() => page.evaluate(() => document.querySelector<HTMLImageElement>('.boot img')?.naturalWidth ?? 0)).toBeGreaterThan(0);
	await page.getByTestId('enter').click();
	await expect(page.getByText('PORT INTRO').first()).toBeVisible();
	await context.setOffline(false);
});
