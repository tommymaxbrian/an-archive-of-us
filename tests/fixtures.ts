import { test as base, expect } from '@playwright/test';

/**
 * Общая проверка для всех тестов:
 *  - в консоли браузера нет ошибок JavaScript;
 *  - сайт не обращается ни к одному внешнему серверу (только localhost).
 */
export const test = base.extend<{ guard: { errors: string[]; external: string[] } }>({
	guard: [
		async ({ page }, use) => {
			const errors: string[] = [];
			const external: string[] = [];
			// PW_STACK=1 — с местом ошибки в коде (для отладки)
			page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}` + (process.env.PW_STACK ? '\n' + e.stack : '')));
			page.on('console', (m) => {
				// ошибки загрузки файлов фиксируем ниже вместе с адресом — так понятнее, что именно не нашлось
				if (m.type() === 'error' && !m.text().startsWith('Failed to load resource')) errors.push(`console: ${m.text()}`);
			});
			page.on('response', (r) => {
				if (r.status() >= 400) errors.push(`HTTP ${r.status()}: ${r.url()}`);
			});
			page.on('request', (r) => {
				const u = new URL(r.url());
				if (!['localhost', '127.0.0.1'].includes(u.hostname) && !u.protocol.startsWith('data') && !u.protocol.startsWith('blob')) {
					external.push(r.url());
				}
			});
			// jarvito: в обычных тестах знакомство уже пройдено и он «потише» (не болтает сам, не всплывает поверх).
			// Тест знакомства открывает страницу с ?jarvito-fresh — тогда память пустая, как при первом входе.
			await page.addInitScript(() => {
				if (!location.search.includes('jarvito-fresh') && !localStorage.getItem('aaou:jarvito:v2'))
					localStorage.setItem('aaou:jarvito:v2', JSON.stringify({ name: 'тест', intro: true, quiet: true }));
				// режиссёр сюжета (важные диалоги по центру) в обычных тестах молчит, чтобы не закрывать экран; ?story-on — включить
				if (!location.search.includes('story-on')) localStorage.setItem('aaou:story:off', '1');
				else localStorage.removeItem('aaou:story:off');
			});
			// После каждого перехода ждём, пока страница «оживёт» (JavaScript подключится)
			const goto = page.goto.bind(page);
			page.goto = async (url, opts) => {
				const res = await goto(url, opts);
				await page.locator('html[data-ready="true"]').waitFor({ state: 'attached', timeout: 10_000 });
				return res;
			};
			await use({ errors, external });
			expect(errors, 'JavaScript errors in the browser console').toEqual([]);
			expect(external, 'Requests to external servers').toEqual([]);
		},
		{ auto: true }
	]
});

export { expect };
