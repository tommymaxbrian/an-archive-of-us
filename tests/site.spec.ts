import { test, expect, chapterSlugs } from './fixtures';
import chaptersData from '../content/chapters/chapters.json' with { type: 'json' };

test.describe('Обложка и навигация', () => {
	test('главная страница открывается', async ({ page }) => {
		await page.goto('./');
		await expect(page).toHaveTitle(/AN ARCHIVE OF US/);
		await expect(page.getByRole('heading', { level: 1 })).toContainText('AN ARCHIVE');
		await expect(page.getByText('A digital collection of shared memories.')).toBeVisible();
		await expect(page.getByTestId('enter')).toBeVisible();
	});

	test('ENTER THE ARCHIVE ведёт на карту архива со всеми главами', async ({ page }) => {
		await page.goto('./');
		await page.getByTestId('enter').click();
		await expect(page).toHaveURL(/\/an-archive-of-us\/archive\/$/);
		await expect(page.getByTestId('chapter-link')).toHaveCount(chaptersData.chapters.filter((c) => !c.hidden).length);
	});

	test('переход из карты в главу и меню INDEX работают', async ({ page }) => {
		await page.goto('archive/');
		await page.getByTestId('chapter-link').first().click();
		await expect(page).toHaveURL(/\/beginning\/$/);
		await expect(page.getByRole('heading', { level: 1 })).toHaveText('The Beginning');

		await page.getByTestId('nav-toggle').click();
		await page.locator('#chapter-menu').getByRole('link', { name: /The Soundtrack/ }).click();
		await expect(page).toHaveURL(/\/soundtrack\/$/);
		await expect(page.getByRole('heading', { level: 1 })).toHaveText('The Soundtrack');
	});

	for (const slug of chapterSlugs) {
		test(`глава /${slug}/ открывается по прямой ссылке`, async ({ page }) => {
			const chapter = chaptersData.chapters.find((c) => c.slug === slug)!;
			const res = await page.goto(`${slug}/`);
			expect(res?.status()).toBe(200);
			await expect(page.getByRole('heading', { level: 1 })).toHaveText(chapter.title);
			await expect(page.getByRole('navigation', { name: 'Chapter navigation' })).toBeVisible();
		});
	}

	test('несуществующий адрес показывает страницу ошибки архива', async ({ page, guard }) => {
		await page.goto('no-such-memory/');
		await expect(page.getByText('This memory could not be found.')).toBeVisible();
		guard.errors.length = 0; // 404 сам по себе пишет ошибку загрузки в консоль — это ожидаемо
	});
});

test.describe('Ресурсы', () => {
	test('шрифты загружаются локально', async ({ page }) => {
		await page.goto('beginning/');
		await page.evaluate(() => document.fonts.ready);
		const loaded = await page.evaluate(() => [
			document.fonts.check('400 20px "Cormorant Garamond"'),
			document.fonts.check('400 12px "IBM Plex Mono"')
		]);
		expect(loaded).toEqual([true, true]);
	});

	test('текстуры, иконка и манифест доступны', async ({ request }) => {
		for (const path of ['textures/grain.svg', 'textures/paper.svg', 'icons/icon.svg', 'manifest.webmanifest']) {
			const res = await request.get(path);
			expect(res.status(), path).toBe(200);
		}
	});
});

test.describe('Системы', () => {
	test('кнопка звука переключается и запоминается', async ({ page }) => {
		await page.goto('archive/');
		const btn = page.getByTestId('sound-toggle');
		await expect(btn).toHaveAttribute('aria-pressed', 'true');
		await btn.click();
		await expect(btn).toHaveAttribute('aria-pressed', 'false');
		await page.reload();
		await expect(page.getByTestId('sound-toggle')).toHaveAttribute('aria-pressed', 'false');
	});

	test('кнопка анимаций переключает режим', async ({ page }) => {
		await page.goto('archive/');
		const before = await page.evaluate(() => document.documentElement.dataset.motion);
		await page.getByTestId('motion-toggle').click();
		const after = await page.evaluate(() => document.documentElement.dataset.motion);
		expect(after).not.toBe(before);
	});

	test('аудиоплеер отображается', async ({ page }) => {
		await page.goto('soundtrack/');
		await expect(page.getByTestId('music-player')).toBeVisible();
		await expect(page.getByLabel('Music volume')).toBeVisible();
	});

	test('мини-игра загружается по кнопке и работает', async ({ page }) => {
		await page.goto('chaos/');
		await page.getByRole('button', { name: /PLAY/ }).click();
		const cards = page.getByRole('grid', { name: 'memory cards' }).getByRole('button');
		await expect(cards).toHaveCount(12);
		await cards.first().click();
		await expect(page.getByText(/moves/)).toBeVisible();
	});

	test('окно можно закрыть и открыть снова', async ({ page }) => {
		await page.goto('little-things/');
		await page.getByRole('button', { name: 'Close object_001.txt' }).click();
		await expect(page.getByRole('dialog', { name: 'object_001.txt' })).toHaveCount(0);
		await page.getByRole('button', { name: /reopen/ }).click();
		await expect(page.getByRole('dialog', { name: 'object_001.txt' })).toBeVisible();
	});
});

test.describe('Пасхалки', () => {
	test('секретное слово открывает пасхалку', async ({ page, isMobile }) => {
		test.skip(isMobile, 'на телефоне нет физической клавиатуры');
		await page.goto('archive/');
		await page.keyboard.type('us');
		await expect(page.getByTestId('toast')).toContainText('The password was always us');
	});

	test('скрытый объект на обложке находится касанием', async ({ page }) => {
		await page.goto('./');
		await page.locator('[data-secret="archive-dust"]').click();
		await expect(page.getByTestId('toast')).toContainText('A very small thing');
	});

	test('пять нажатий на название', async ({ page }) => {
		await page.goto('./');
		const logo = page.locator('[data-secret="home-logo"]');
		for (let i = 0; i < 5; i++) await logo.click();
		await expect(page.getByTestId('toast')).toContainText('Persistence');
	});

	test('кодовый замок: неверный и верный код', async ({ page }) => {
		await page.goto('to-be-continued/');
		const input = page.getByLabel('what will we be?');
		await input.fill('never');
		await page.getByRole('button', { name: 'TRY' }).click();
		await expect(page.getByText('ACCESS DENIED')).toBeVisible();
		await input.fill('always');
		await page.getByRole('button', { name: 'TRY' }).click();
		await expect(page.getByText('ACCESS GRANTED')).toBeVisible();
	});

	test('прогресс пасхалок сохраняется после перезагрузки', async ({ page }) => {
		await page.goto('./');
		await page.locator('[data-secret="archive-dust"]').click();
		await expect(page.getByTestId('toast')).toBeVisible();
		await page.goto('archive/');
		await expect(page.getByText(/1 secrets found/)).toBeVisible();
	});
});
