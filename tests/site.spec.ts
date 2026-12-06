import { test, expect } from './fixtures';
import type { Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

/*
 * Архив по макету v0.4: одна страница, экраны переключаются внутри неё.
 * Каждый тест начинает с чистого прогресса (новый браузерный контекст = пустой localStorage).
 */

/** Пройти заставку и первую кассету (порт) и вернуться на рабочий стол */
async function passIntro(page: Page) {
	await page.goto('./');
	await page.getByTestId('enter').click();
	await expect(page.getByText('PORT INTRO').first()).toBeVisible();
	for (let i = 0; i < 3; i++) await page.getByTestId('next').click();
	await expect(page.getByRole('dialog', { name: 'END_OF_TAPE.sys' })).toBeVisible();
	await expect(page.getByRole('dialog', { name: 'END_OF_TAPE.sys' })).toContainText('SEASHELL');
	await page.getByTestId('back').click();
}

/** Ответить на вопрос «куда дальше» вариантом, содержащим текст */
async function choosePath(page: Page, label: RegExp) {
	const popup = page.getByTestId('popup');
	await expect(popup.getByRole('button', { name: label })).toBeVisible({ timeout: 5000 });
	await popup.getByRole('button', { name: label }).click();
}

test.describe('Заставка и первая история', () => {
	test('заставка открывается', async ({ page }) => {
		await page.goto('./');
		await expect(page).toHaveTitle(/AN ARCHIVE OF US/);
		await expect(page.getByRole('heading', { level: 1 })).toContainText('AN ARCHIVE');
		await expect(page.getByTestId('enter')).toBeVisible();
	});

	test('кассета порта даёт ракушку и папку, затем вопрос «куда дальше»', async ({ page }) => {
		await passIntro(page);
		await expect(page.locator('[data-art="shell"]')).toBeVisible();
		await expect(page.locator('[data-folder="port"]')).toContainText('00_PORT');
		await expect(page.getByTestId('popup')).toContainText('Where do we go first?');
		// закрыли вопрос — он остаётся наверху
		await page.getByRole('button', { name: 'close message' }).click();
		await page.getByTestId('unread').click();
		await expect(page.getByTestId('popup')).toContainText('Where do we go first?');
	});

	test('тропинка GO OUT открывает карту и клуб', async ({ page }) => {
		await passIntro(page);
		await choosePath(page, /GO OUT/i);
		await expect(page.locator('[data-icon="map"]')).toBeVisible();
		await expect(page.locator('[data-icon="club"]')).toBeVisible();
	});
});

test.describe('Экраны', () => {
	test('карта: история станции даёт билет и возвращает на карту', async ({ page }) => {
		await passIntro(page);
		await choosePath(page, /GO OUT/i);
		await page.locator('[data-icon="map"]').click();
		await expect(page.getByRole('heading', { name: 'JULY IN VALENCIA' })).toBeVisible();
		await page.locator('[data-pin="v_station"]').click();
		await page.getByTestId('next').click();
		await expect(page.getByRole('dialog', { name: 'END_OF_TAPE.sys' })).toContainText('VLC TICKET');
		await page.getByTestId('back').click();
		await expect(page.locator('[data-pin="v_station"]')).toContainText('SEEN');
	});

	test('карта: квартира открывается мультсценой — персонажи, реплика, затем следующий кадр', async ({ page }) => {
		await passIntro(page);
		await choosePath(page, /GO OUT/i);
		await page.locator('[data-icon="map"]').click();
		await page.locator('[data-pin="v_flat"]').click();
		const scene = page.locator('[data-cartoon="party"]');
		await expect(scene).toBeVisible();
		await expect(scene.locator('[data-actor]')).toHaveCount(4);
		// картинки персонажей загрузились
		for (const id of ['c1', 'c2', 'c3', 'towel']) {
			await expect.poll(() => scene.locator(`[data-actor="${id}"] img.base`).evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0)).toBe(true);
		}
		// первая реплика появляется в облачке (сцена идёт)
		await expect(scene.getByText('Okay. Okay okay okay. Joke. Listen.')).toBeVisible({ timeout: 5000 });
		await page.getByTestId('next').click();
		await expect(scene).toHaveCount(0);
	});

	test('карта: пляж, бар и велосипеды — мультсцены с персонажами и репликами', async ({ page }) => {
		await passIntro(page);
		await choosePath(page, /GO OUT/i);
		await page.locator('[data-icon="map"]').click();
		// пляж: трое сидят на полотенце, Полотенце стоит
		await page.locator('[data-pin="v_beach"]').click();
		const beach = page.locator('[data-cartoon="beach"]');
		await expect(beach.locator('[data-actor]')).toHaveCount(4);
		await expect(beach.locator('svg.lap')).toHaveCount(3);
		await expect(beach.getByText('This is so nice. I love you guys.')).toBeVisible({ timeout: 5000 });
		await page.getByRole('button', { name: '← MAP' }).click();
		// бар: вино разбавляют водой, потом (после выбора GO DANCE) — велосипеды
		await page.locator('[data-pin="v_bar"]').click();
		const bar = page.locator('[data-cartoon="bar"]');
		await expect(bar.locator('[data-prop^="glass"]')).toHaveCount(3);
		await expect(bar.getByText('White wine for everyone!')).toBeVisible({ timeout: 5000 });
		await expect(bar.locator('[data-prop="glass2"]')).toHaveAttribute('data-frame', 'spritz', { timeout: 6000 });
		await page.getByTestId('next').click();
		await page.getByRole('button', { name: 'GO DANCE' }).click();
		const bikes = page.locator('[data-cartoon="bikes"]');
		await expect(bikes.locator('svg.bike')).toHaveCount(3);
		await expect(bikes.getByText('Wheee! Summer!')).toBeVisible({ timeout: 5000 });
	});

	test('папка архива: просмотр кадров и видео-заглушки', async ({ page }) => {
		await passIntro(page);
		await page.getByRole('button', { name: 'close message' }).click();
		await page.locator('[data-folder="port"]').click();
		const win = page.getByRole('dialog', { name: 'ARCHIVE.exe' });
		await expect(win).toContainText('THE PORT');
		await win.getByRole('button', { name: 'open file' }).first().click();
		await expect(page.getByText('VIDEO_0001.MOV')).toBeVisible();
		await page.getByRole('button', { name: 'next' }).last().click();
		await expect(page.getByText('IMG_0001.JPG')).toBeVisible();
		await page.getByRole('button', { name: 'close', exact: true }).click();
		// закрытая папка
		await win.getByRole('button', { name: /01_PASSENGER_SEAT/ }).click();
		await expect(win).toContainText('ACCESS DENIED');
	});

	test('приставка: две игры на canvas и файтинг', async ({ page }) => {
		await page.goto('./');
		await page.getByTestId('enter').click();
		await page.getByRole('button', { name: '← ARCHIVE' }).click();
		await page.locator('[data-icon="console"]').click();
		await expect(page.locator('canvas[data-scene="console3d"]')).toBeVisible();

		await page.locator('[data-game="heist"]').click();
		await expect(page.locator('canvas[data-scene="heist"]')).toBeVisible();
		await page.waitForTimeout(500);
		await page.getByRole('button', { name: '← GAMES' }).click();

		await page.locator('[data-game="neon"]').click();
		await expect(page.locator('canvas[data-scene="neon"]')).toBeVisible();
		await page.locator('canvas[data-scene="neon"]').click();
		await page.waitForTimeout(500);
		await page.getByRole('button', { name: '← GAMES' }).click();

		await page.locator('[data-game="fight"]').click();
		await page.getByRole('button', { name: 'PUNCH' }).click();
		await expect(page.getByRole('status').filter({ hasText: 'PUNCH!' })).toBeVisible();
	});

	test('3D-сцены запускаются без ошибок: панорама, поездка, клуб', async ({ page }) => {
		// сразу открываем все кассеты через сохранённый прогресс, чтобы не проходить тропинки
		await page.goto('./');
		await page.evaluate(() => {
			const unlocked = ['archive', 'thoughts', 'console', 'tape_port', 'tape_quiet', 'tape_ride', 'map', 'club'];
			localStorage.setItem('aaou:archive:v1', JSON.stringify({ unlocked }));
		});
		await page.reload();
		await page.locator('html[data-ready="true"]').waitFor({ state: 'attached' });
		await page.getByTestId('enter').click();
		await page.getByRole('button', { name: '← ARCHIVE' }).click();

		await page.locator('[data-icon="tape_quiet"]').click();
		await expect(page.locator('canvas[data-scene="pano"]')).toBeVisible();
		await page.getByRole('button', { name: 'POND' }).click();
		await page.waitForTimeout(800);
		await page.getByRole('button', { name: '← ARCHIVE' }).click();

		await page.locator('[data-icon="tape_ride"]').click();
		await expect(page.locator('canvas[data-scene="drive"]')).toBeVisible();
		await expect(page.getByText('DASHBOARD.sys')).toBeVisible();
		await page.waitForTimeout(800);
		await page.getByRole('button', { name: 'SKIP ▸' }).click();
		await expect(page.locator('canvas[data-scene="drive"]')).toHaveCount(0);
		await page.getByRole('button', { name: '← ARCHIVE' }).click();

		await page.locator('[data-icon="club"]').click();
		await expect(page.locator('canvas[data-scene="club"]')).toBeVisible();
		await expect(page.getByText(/FRIENDS FOUND/)).toBeVisible();
		await page.waitForTimeout(800);
		await page.getByRole('button', { name: '← ARCHIVE' }).click();
		await expect(page.locator('canvas')).toHaveCount(0);
	});
});

test.describe('Готовые страницы: панорама комнаты 360° и 3D-кольцо', () => {
	// они личные и лежат только на этом компьютере (scripts/embeds.mjs) — без них тесты пропускаются
	const embeds = JSON.parse(readFileSync('src/lib/archive/embeds.generated.json', 'utf8')) as { room: boolean; ring: boolean };
	const available = embeds.room;

	test('иконка на столе открывает панораму во весь экран, ← ARCHIVE возвращает', async ({ page }) => {
		test.skip(!available, 'панорамы нет на этом компьютере');
		test.setTimeout(90_000);
		await passIntro(page);
		await page.locator('[data-icon="room"]').dispatchEvent('click');
		const frame = page.frameLocator('[data-testid="room-360"]');
		await expect(frame.locator('canvas#gl')).toBeAttached();
		await expect(frame.getByText('komnata_').first()).toBeVisible();
		// загрузчик после загрузки не мешает кликам (правило [hidden] добавляет архив)
		await expect(frame.locator('#loader')).toBeHidden({ timeout: 60_000 });
		await expect(page.locator('.scanl')).toHaveCount(0); // полосы архива поверх панорамы не кладём
		await page.getByRole('button', { name: '← ARCHIVE' }).click();
		await expect(page.getByTestId('room-360')).toHaveCount(0);
		await expect(page.locator('[data-icon="room"]')).toBeVisible();
	});

	test('кнопка подарка в финале открывает 3D-кольцо, ← BACK возвращает в финал', async ({ page }) => {
		test.skip(!embeds.ring, 'кольца нет на этом компьютере');
		test.setTimeout(120_000);
		// сразу открываем иконку финала (final.tape), не проходя весь архив
		await page.addInitScript(() => {
			if (!localStorage.getItem('aaou:archive:v1')) localStorage.setItem('aaou:archive:v1', JSON.stringify({ unlocked: ['archive', 'thoughts', 'console', 'tape_port', 'ring'] }));
		});
		await passIntro(page);
		await page.locator('[data-icon="ring"]').dispatchEvent('click');
		await page.getByTestId('gift').click();
		const frame = page.frameLocator('[data-testid="ring-3d"]');
		await expect(frame.locator('canvas').first()).toBeAttached({ timeout: 60_000 });
		await expect(page.locator('.scanl')).toHaveCount(0);
		await page.getByRole('button', { name: '← BACK' }).click();
		await expect(page.getByTestId('ring-3d')).toHaveCount(0);
		await expect(page.getByTestId('gift')).toBeVisible();
	});
});

test.describe('Радио', () => {
	// кассеты собираются из папок при сборке (scripts/tapes.mjs); без папок радио пустое — тогда тест пропускается
	const tapes = (JSON.parse(readFileSync('src/lib/archive/tapes.generated.json', 'utf8')) as { tapes: { id: string; name: string; tracks: { title: string; src: string }[] }[] }).tapes;

	test('настоящее радио: кассета, все треки, ◁◁/▷▷, громкость, смена экранов, выброс', async ({ page }) => {
		test.skip(!tapes.length, 'в content/radio/playlist нет подключённых кассет');
		test.setTimeout(90_000);
		const tape = tapes[0];
		const strip = page.locator('.radio .strip');
		const title = page.getByTestId('track-title');
		await passIntro(page);
		await expect(page.locator('.radio .radio-img')).toBeVisible();
		await expect(page.getByTestId('tape-rack')).toContainText(tape.name);
		await expect(page.getByTestId('tape-name')).toContainText('NO TAPE');

		// ▶ без кассеты: вставляется первая кассета и играет первый трек
		await page.getByRole('button', { name: 'play or pause' }).click();
		await expect(page.getByRole('button', { name: 'eject cassette' })).toBeVisible();
		await expect(page.getByTestId('cassette')).toBeHidden(); // скрылась в щели
		await expect(page.getByTestId('tape-name')).toHaveText(tape.name);
		await expect(strip).toContainText('ON AIR', { timeout: 10_000 });

		// перемотка ползунком: на 1:00
		const seek = page.getByRole('slider', { name: 'seek' });
		await expect(seek).toBeEnabled();
		await seek.fill('60');
		await expect(page.getByTestId('time')).toContainText(/^1:0\d/, { timeout: 5000 });
		await expect(strip).toContainText('ON AIR');

		// все треки кассеты по ▷▷ (и по кругу обратно на первый)
		for (let i = 0; i < tape.tracks.length; i++) {
			await expect(title).toHaveAttribute('data-title', tape.tracks[i].title);
			await expect(page.getByTestId('track-no')).toContainText(String(i + 1).padStart(2, '0') + '/');
			await expect(strip, 'трек играет: ' + tape.tracks[i].title).toContainText('ON AIR', { timeout: 10_000 });
			await page.getByRole('button', { name: 'next track' }).click();
		}
		await expect(title).toHaveAttribute('data-title', tape.tracks[0].title);
		await page.getByRole('button', { name: 'previous track' }).click();
		await expect(title).toHaveAttribute('data-title', tape.tracks[tape.tracks.length - 1].title);

		// громкость: по умолчанию 50% (громкие треки уже приглушены выравниванием), меняется и запоминается
		const vol = page.getByRole('slider', { name: 'volume' });
		await expect(vol).toHaveValue('50');
		await vol.fill('35');
		expect(await page.evaluate(() => JSON.parse(localStorage.getItem('aaou:settings') ?? '{}').musicVolume)).toBe(0.35);

		// смена экрана не прерывает музыку (вопрос «куда дальше» закрываем — на телефоне он перекрывает иконки)
		await page.getByRole('button', { name: 'close message' }).click();
		await page.locator('[data-icon="tape_port"]').click();
		await expect(page.getByText('PORT INTRO').first()).toBeVisible();
		await expect(strip).toContainText('ON AIR');
		await page.waitForTimeout(1500);
		await expect(strip).toContainText('ON AIR');
		await page.getByRole('button', { name: '← ARCHIVE' }).click();
		await expect(strip).toContainText('ON AIR');

		// пауза и выброс
		await page.getByRole('button', { name: 'play or pause' }).click();
		await expect(strip).toContainText('OFF');
		await page.getByRole('button', { name: 'eject cassette' }).click();
		await expect(page.getByRole('button', { name: 'eject cassette' })).toBeHidden();
		await expect(page.getByTestId('tape-name')).toContainText('NO TAPE');

		// после перезагрузки громкость сохранена, звук сам не включается
		await page.reload();
		await page.getByTestId('enter').click();
		await page.getByRole('button', { name: '← ARCHIVE' }).click();
		await expect(page.getByRole('slider', { name: 'volume' })).toHaveValue('35');
		await expect(strip).toContainText('OFF');
	});
});

test.describe('Настройки и сохранение', () => {
	test('тема и FX переключаются и запоминаются', async ({ page }) => {
		await page.goto('./');
		await page.getByTestId('enter').click();
		await page.getByRole('button', { name: '← ARCHIVE' }).click();
		// на телефоне всплывающая «мысль» может на миг перекрыть верхнюю полоску — нажимаем сами кнопки
		await page.getByRole('button', { name: 'NIGHT', exact: true }).dispatchEvent('click');
		await page.getByRole('button', { name: /FX ON/ }).dispatchEvent('click');
		await expect(page.locator('[data-theme="night"]')).toBeVisible();
		await expect(page.locator('.scanl')).toHaveCount(0);
		await page.reload();
		await page.locator('html[data-ready="true"]').waitFor({ state: 'attached' });
		await expect(page.locator('[data-theme="night"]')).toHaveCount(1);
		await expect(page.getByRole('button', { name: /FX OFF/ })).toHaveCount(1);
	});

	test('найденное сохраняется после перезагрузки, RESTART всё обнуляет', async ({ page }) => {
		await passIntro(page);
		await page.reload();
		await page.locator('html[data-ready="true"]').waitFor({ state: 'attached' });
		await page.getByTestId('enter').click();
		await page.getByRole('button', { name: '← ARCHIVE' }).click();
		await expect(page.locator('[data-art="shell"]')).toBeVisible();
		await page.getByRole('button', { name: '↺ RESTART' }).click();
		await expect(page.getByTestId('enter')).toBeVisible();
		await page.reload();
		await page.locator('html[data-ready="true"]').waitFor({ state: 'attached' });
		await page.getByTestId('enter').click();
		await page.getByRole('button', { name: '← ARCHIVE' }).click();
		await expect(page.locator('[data-art="shell"]')).toHaveCount(0);
	});
});

test.describe('Ресурсы', () => {
	test('шрифты загружаются локально', async ({ page }) => {
		await page.goto('./');
		await page.evaluate(() => document.fonts.ready);
		const loaded = await page.evaluate(async () => {
			await Promise.all(['900 40px Doto', '400 20px VT323', '400 12px "IBM Plex Mono"', '400 20px Caveat'].map((f) => document.fonts.load(f)));
			return [document.fonts.check('900 40px Doto'), document.fonts.check('400 20px VT323'), document.fonts.check('400 12px "IBM Plex Mono"'), document.fonts.check('400 20px Caveat')];
		});
		expect(loaded).toEqual([true, true, true, true]);
	});

	test('иконка и манифест доступны', async ({ request }) => {
		for (const path of ['icons/icon.svg', 'manifest.webmanifest']) {
			const res = await request.get(path);
			expect(res.status(), path).toBe(200);
		}
	});

	test('несуществующий адрес показывает страницу ошибки', async ({ page, guard }) => {
		await page.goto('no-such-memory/');
		await expect(page.getByText('FILE NOT FOUND')).toBeVisible();
		guard.errors.length = 0; // 404 сам по себе пишет ошибку загрузки — это ожидаемо
	});
});
