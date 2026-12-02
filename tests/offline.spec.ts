import { test, expect } from '@playwright/test';

// Здесь Service Worker разрешён — проверяем настоящий офлайн-режим.
test.use({ serviceWorkers: 'allow' });

test('после первого посещения сайт открывается без интернета', async ({ page, context, browserName }) => {
	test.skip(browserName !== 'chromium', 'офлайн-эмуляция проверяется в Chromium');

	await page.goto('./');
	// ждём, пока Service Worker установится и сохранит оболочку сайта
	await page.evaluate(async () => {
		const reg = await navigator.serviceWorker.ready;
		return reg.active?.state;
	});
	await page.waitForFunction(async () => (await caches.keys()).some((k) => k.startsWith('aaou-shell-')));

	await context.setOffline(true);
	await page.goto('beginning/');
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('The Beginning');
	await page.goto('archive/');
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('The archive');
	await context.setOffline(false);
});
